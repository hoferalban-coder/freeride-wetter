// Wetterkarte: Wolken und Niederschlag aus einem Modellgitter, mit Zeitregler. Wolkenformen sind gezeichnet, ihre Menge kommt aus dem Modell.
const KARTE = {lo: [10.45, 12.25], la: [47.57, 46.72], nx: 15, ny: 11, std: 61, b: 216, h: 150};
const KORTE = [["Innsbruck", 47.268, 11.393], ["Landeck", 47.14, 10.567], ["Garmisch", 47.492, 11.096], ["Brenner", 47.003, 11.506], ["Mayrhofen", 47.167, 11.865], ["Sterzing", 46.897, 11.43]];
const KGEBIET = {schlick: [47.138, 11.296], elfer: [47.083, 11.314], gletscher: [46.985, 11.115], serles: [47.146, 11.392]};
const kartePos = (la, lo) => [(lo - KARTE.lo[0]) / (KARTE.lo[1] - KARTE.lo[0]), (la - KARTE.la[0]) / (KARTE.la[1] - KARTE.la[0])];
function karteAdresse() {
  const {lo, la, nx, ny} = KARTE, a = [], b = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { a.push((la[0] + (la[1] - la[0]) * j / (ny - 1)).toFixed(3)); b.push((lo[0] + (lo[1] - lo[0]) * i / (nx - 1)).toFixed(3)); }
  return `https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${b}&elevation=${a.map(() => 2000)}&hourly=cloud_cover,precipitation,temperature_2m&models=icon_seamless&timezone=UTC&forecast_hours=${KARTE.std}`;
}
// Wolkenrauschen, nahtlos wiederholbar, auf Ränge umgerechnet: bei 40 % Bewölkung sind genau 40 % der Fläche bedeckt
const RN = 256, rauschen = (() => {
  let s = 7; const zuf = () => (s = s * 16807 % 2147483647) / 2147483647, n = new Float32Array(RN * RN);
  for (let o = 0, k = 7, g = 1; o < 5; o++, k *= 2, g *= .52) {
    const w = Float32Array.from({length: k * k}, zuf), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < RN; y++) for (let x = 0; x < RN; x++) { const u = x / RN * k, v = y / RN * k, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), i1 = (i + 1) % k, j1 = (j + 1) % k;
      n[y * RN + x] += g * ((w[j * k + i] * (1 - a) + w[j * k + i1] * a) * (1 - b) + (w[j1 * k + i] * (1 - a) + w[j1 * k + i1] * a) * b); }
  }
  const r = new Float32Array(RN * RN); [...n.keys()].sort((a, b) => n[a] - n[b]).forEach((k, i) => r[k] = i / (RN * RN)); return r;
});
let rFeld = null;
class Wetterkarte {
  constructor(el, {ruhig}) {
    this.el = el; this.ruhig = ruhig; this.t = 0; this.daten = null; this.gebiet = "schlick";
    const pz = ([n, la, lo]) => { const [x, y] = kartePos(la, lo); return `<span class="kort${x < .12 ? " links" : ""}" style="left:${x * 100}%;top:${y * 100}%">${n}</span>`; };
    el.innerHTML = `<h2>Wetterkarte</h2><div class="kbild"><img src="relief.webp" alt=""><canvas width="${KARTE.b}" height="${KARTE.h}"></canvas>${KORTE.map(pz).join("")}<span class="kich"></span><p class="kinfo" role="status">Karte lädt …</p></div>
     <div class="kregler"><button class="kplay" aria-label="Abspielen" disabled><svg viewBox="0 0 24 24"><path class="p" d="M8 5l11 7-11 7z"/><path class="s" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button><div><output></output><input type="range" min="0" max="${KARTE.std - 1}" step="0.1" value="0" aria-label="Uhrzeit" disabled><div class="ktage"></div></div></div>
     <p class="klegende"><i style="background:#eef3f8;border:1px solid #9fb0c2"></i>Wolken <i style="background:#2876e8"></i>Regen <i style="background:#ac72f0"></i>Schnee auf 2000 m</p>
     <p class="klein">Bewölkung und Niederschlag kommen vom Modell ICON des Deutschen Wetterdienstes, in einem Raster von rund 10 km. Die Form der einzelnen Wolken ist gezeichnet.</p>`;
    this.regler = el.querySelector("input"); this.knopf = el.querySelector(".kplay"); this.g = el.querySelector("canvas").getContext("2d");
    this.regler.oninput = () => { this.stopp(); this.t = +this.regler.value; this.zeichne(); };
    this.knopf.onclick = () => this.lauf ? this.stopp() : this.spiele();
  }
  setze(d, lage, heute) {  // d: {ms, c, p, s}, je Stunde ein Feld mit nx*ny Werten
    this.daten = d; this.t = Math.min(KARTE.std - 1, Math.max(0, (Date.now() - d.ms) / 36e5)); this.regler.min = this.t; this.t0 = this.t;
    const o = [[0, 0]], px = KARTE.b / 137, start = Date.parse(heute + "T00:00Z") - 36e5;  // 137 km Kartenbreite
    for (let i = 0; i < KARTE.std; i++) { const k = Math.round((d.ms - start) / 36e5) + i, w = lage?.w?.[k] ?? 25, r = (lage?.r?.[k] ?? 290) * Math.PI / 180, [x, y] = o[i]; o.push([x - Math.sin(r) * w * px * .6, y + Math.cos(r) * w * px * .6]); }
    this.drift = o; this.regler.disabled = this.knopf.disabled = false; this.el.querySelector(".kinfo").textContent = "";
    const tage = []; for (let i = Math.ceil(this.t); i < KARTE.std; i++) { const m = d.ms + i * 36e5; if (kUhr(m, {hour: "2-digit"}).startsWith("12")) tage.push(`<span style="left:${(i - this.t) / (KARTE.std - 1 - this.t) * 100}%">${kUhr(m, {weekday: "short"})} 12 Uhr</span>`); }
    this.el.querySelector(".ktage").innerHTML = tage.join(""); this.regler.value = this.t; this.zeichne();
  }
  meldung(t) { if (!this.daten) this.el.querySelector(".kinfo").textContent = t; }
  ort(g, name) { this.gebiet = g; this.name = name; const [x, y] = kartePos(...KGEBIET[g]), m = this.el.querySelector(".kich"); m.style.left = x * 100 + "%"; m.style.top = y * 100 + "%"; m.textContent = name; if (this.daten) this.zeichne(); }
  spiele() { if (this.t >= KARTE.std - 1.2) this.t = this.t0; this.knopf.classList.add("an"); this.knopf.setAttribute("aria-label", "Anhalten"); let v = 0; const f = t => { if (document.hidden) return this.stopp(); if (v && t - v < 40) return this.lauf = requestAnimationFrame(f); this.t += v ? Math.min(.25, (t - v) / 420) : 0; v = t; if (this.t >= KARTE.std - 1) { this.t = KARTE.std - 1; this.stopp(); } this.regler.value = this.t; this.zeichne(); if (this.lauf) this.lauf = requestAnimationFrame(f); }; this.lauf = requestAnimationFrame(f); }
  stopp() { cancelAnimationFrame(this.lauf); this.lauf = 0; this.knopf.classList.remove("an"); this.knopf.setAttribute("aria-label", "Abspielen"); }
  wert(k, u, v) {  // u, v in Gittereinheiten, zeitlich und räumlich gemittelt
    const {nx, ny, std} = KARTE, t0 = Math.min(std - 1, this.t | 0), t1 = Math.min(std - 1, t0 + 1), q = this.t - t0, i = Math.min(nx - 2, u | 0), j = Math.min(ny - 2, v | 0), a = u - i, b = v - j, n = j * nx + i;
    const f = F => (F[n] * (1 - a) + F[n + 1] * a) * (1 - b) + (F[n + nx] * (1 - a) + F[n + nx + 1] * a) * b; return f(this.daten[k][t0]) * (1 - q) + f(this.daten[k][t1]) * q;
  }
  zeichne() {
    if (!this.daten) return; rFeld ||= rauschen();
    const {b, h, nx, ny} = KARTE, bild = this.bild ||= this.g.createImageData(b, h), D = bild.data, ti = this.t | 0, q = this.t - ti, o0 = this.drift[ti], o1 = this.drift[ti + 1] ?? o0, ox = o0[0] + (o1[0] - o0[0]) * q, oy = o0[1] + (o1[1] - o0[1]) * q;
    const mod = x => ((x % RN) + RN) % RN, ms = this.daten.ms + this.t * 36e5, dunkel = Math.min(1, Math.max(0, (4 - sonnenhoehe(ms)) / 12)) * .3;
    const fx = mod(-ox), fy = mod(-oy), ax = fx % 1, ay = fy % 1, X0 = fx | 0, Y0 = fy | 0, N = (x, y) => { const x0 = (x + X0) % RN, y0 = (y + Y0) % RN, x1 = (x0 + 1) % RN, y1 = (y0 + 1) % RN; return (rFeld[y0 * RN + x0] * (1 - ax) + rFeld[y0 * RN + x1] * ax) * (1 - ay) + (rFeld[y1 * RN + x0] * (1 - ax) + rFeld[y1 * RN + x1] * ax) * ay; };
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
      const u = x / (b - 1) * (nx - 1), v = y / (h - 1) * (ny - 1), c = this.wert("c", u, v) / 100, n = N(x, y), k = (y * b + x) * 4;
      let e = (n - (1 - c)) / .34 + .5; e = c < .03 ? 0 : e < 0 ? 0 : e > 1 ? 1 : e; const wa = e * e * (3 - 2 * e) * (.5 + .38 * c), hell = 255 - 50 * Math.max(0, c - .55) * (1.3 - n) - 26 * (1 - N(x + 2, y + 2)) * e;
      let R = hell - 6, G = hell - 1, B = hell + 4, A = wa;
      const p = this.wert("p", u, v);
      if (p > .08) { const s = Math.min(1, Math.max(0, 1.5 - this.wert("s", u, v))), m = Math.min(.85, .12 + .36 * Math.log10(p / .08)) * (.72 + .28 * n) * Math.min(1, (p - .08) / .12), r = 40 + 132 * s, g = 118 - 4 * s, bl = 232 + 8 * s; const A2 = m + A * (1 - m); R = (r * m + R * A * (1 - m)) / A2; G = (g * m + G * A * (1 - m)) / A2; B = (bl * m + B * A * (1 - m)) / A2; A = A2; }
      if (dunkel) { const A2 = dunkel + A * (1 - dunkel); R = (12 * dunkel + R * A * (1 - dunkel)) / A2; G = (22 * dunkel + G * A * (1 - dunkel)) / A2; B = (52 * dunkel + B * A * (1 - dunkel)) / A2; A = A2; }
      D[k] = R; D[k + 1] = G; D[k + 2] = B; D[k + 3] = A * 255;
    }
    this.g.putImageData(bild, 0, 0);
    const [x, y] = kartePos(...KGEBIET[this.gebiet]), u = x * (nx - 1), v = y * (ny - 1), p = this.wert("p", u, v), sn = this.wert("s", u, v) <= 1;
    this.el.querySelector("output").innerHTML = `<b>${this.t - this.t0 < .05 ? "Jetzt" : kUhr(Math.round(ms / 9e5) * 9e5, {weekday: "short", hour: "2-digit", minute: "2-digit"})}</b>${this.name}: ${Math.round(this.wert("c", u, v) / 10) * 10} % Wolken${p > .08 ? `, ${p.toFixed(1).replace(".", ",")} mm/h ${sn ? "Schnee" : "Regen"}` : ""}`;
  }
}
const kUhr = (ms, o) => new Date(ms).toLocaleString("de-AT", {timeZone: "Europe/Vienna", ...o});
// Antwort verkleinern. s = Temperatur auf 2000 m, bis +1 °C zählt Niederschlag als Schnee wie in der Vorhersage.
function karteKurz(a) {
  const t = a[0].hourly.time, f = (k, r) => t.map((_, i) => a.map(p => Math.round((p.hourly[k][i] ?? 0) * r) / r)); if (a.length !== KARTE.nx * KARTE.ny || t.length < KARTE.std) throw new Error("Karte unvollständig");
  return {geladen: Date.now(), ms: Date.parse(t[0] + "Z"), c: f("cloud_cover", 1), p: f("precipitation", 100), s: f("temperature_2m", 10)};
}
