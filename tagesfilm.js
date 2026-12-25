// Skitag in 3D, Teil 3: ein Tag im Zeitraffer, gesteuert von der Vorhersage der App.
{
const {Berg, ladeGebiet, gestirne, stufe} = BERG, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), T0 = 5.5, T1 = 20, H1 = 36e5;
// max: Gäste an einem Spitzentag (Schätzung). Gletscher: rund 1 Mio. Gäste im Jahr laut Betreiber. Schlick: Zubringer schaffen etwa 2000 Personen je Stunde. Elfer: drei Lifte. Serles: Gondel mit 900 Personen je Stunde, viele Familien und Rodler.
const BETRIEB = {schlick: {auf: 8.5, zu: 16, max: 2800}, elfer: {auf: 9, zu: 16, max: 450}, gletscher: {auf: 8, zu: 16, max: 7500}, serles: {auf: 9, zu: 16, max: 900}};
const FARBE = Lage.FARBE, SEK = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

// Wie viel ist an diesem Kalendertag üblicherweise los? 1 = Spitzentag
function andrang(datum) {
  const md = datum.slice(5), wt = new Date(datum + "T12:00Z").getUTCDay(), z = {"12-24": .35, "12-25": .5, "12-26": .85, "12-31": .8, "01-01": .65}[md]; if (z) return z;
  if (md >= "12-27" || md <= "01-06") return 1; const ferien = [["2027-02-01", "2027-02-06", .85], ["2027-02-08", "2027-02-13", .95], ["2027-02-15", "2027-02-20", 1], ["2027-03-20", "2027-03-29", .75]].find(f => datum >= f[0] && datum <= f[1]);
  return ferien ? ferien[2] : wt === 0 ? .7 : wt === 6 ? .65 : .32;
}
// Alles, was sich über einen Tag aus der Vorhersage ergibt
class Tag {
  constructor(c, g, n) {
    const o = BETRIEB[g]; this.g = g; this.n = n; this.o = o; this.l = c.stunden(g).slice(n * 24, n * 24 + 24); this.alle = c.stunden(g); this.datum = new Date(Date.parse(c.heute + "T12:00Z") + n * 864e5).toISOString().slice(0, 10); this.ms0 = this.l[0].ms; this.mal = c.schneeMal(g, n); this.vor = n ? 0 : c.mess(g)?.HSD24 ?? 0; this.hs = c.mess(g)?.HS;
    const t = this.l.slice(9, 16), m = k => t.reduce((a, s) => a + (s[k] ?? 0), 0) / t.length, sonne = 1 - m("wolken") / 100, cm = t.reduce((a, s) => a + s.cm, 0) * this.mal, boe = Math.max(...t.map(s => s.boeen ?? 0)) * 3.6, frisch = this.neu(9);
    this.boe = boe; this.gaeste = o.max * andrang(this.datum) * klemm((.72 + .28 * sonne) * (1 - klemm(cm / 14, 0, .4)) * (1 - klemm((boe - 55) / 60, 0, .6)) * (frisch > 12 && sonne > .5 ? 1.15 : 1) * (m("temp") < -15 ? .8 : 1), .08, 1.1); this.pulver = frisch >= 10;
    this.kurve = Array.from({length: 97}, (_, i) => this.leute(i / 4)); this.spitze = this.kurve.indexOf(Math.max(...this.kurve)) / 4;
    this.lawT = this.heikel(); this.ereignisse = this.texte();
  }
  // Zwischenwerte zwischen zwei vollen Stunden
  w(k, t) { const i = klemm(Math.floor(t), 0, 23), a = this.l[i][k] ?? 0, b = (this.l[i + 1] ?? this.l[i])[k] ?? a; return a + (b - a) * klemm(t - i, 0, 1); }
  cm(t) { return this.w("cm", t) * this.mal; }
  // Neuschnee der letzten 30 Stunden
  neu(t) { const j = this.n * 24 + t; let s = 0; for (let i = Math.max(0, Math.floor(j) - 30); i < j && i < this.alle.length; i++) s += this.alle[i].cm * Math.min(1, j - i) * (this.mal || 1); return s + this.vor * klemm(1 - t / 30, 0, 1); }
  seit0(t) { let s = 0; for (let i = 0; i < t && i < 24; i++) s += this.l[i].cm * Math.min(1, t - i); return s * this.mal; }
  leute(t) { const o = this.o, fr = this.pulver ? .35 : 0, an = x => 1 / (1 + Math.exp(-(x - (o.auf + 1.25 - fr)) * 2.3)), ab = x => 1 / (1 + Math.exp(-(x - (o.zu - 1.15)) * 1.9)); return t < o.auf - .15 || t > o.zu + 1 ? 0 : this.gaeste * Math.max(0, an(t) - ab(t)) * stufe(o.auf - .15, o.auf + .4, t) * (1 - stufe(o.zu + .2, o.zu + 1, t)); }
  heikel() { let b = [0, 11]; for (let i = 9; i <= 15; i++) { const s = (this.l[i].cm + (this.l[i - 1]?.cm ?? 0) + (this.l[i - 2]?.cm ?? 0)) * this.mal * (1 + (this.l[i].boeen ?? 0) / 15); if (s > b[0] + .3) b = [s, i]; } this.lawGrund = b[0] > 1.5 ? "schnee" : "mitte"; return b[1] + .25; }
  sonne(t) { return gestirne(this.ms0 + t * H1, 47.1, 11.25).sonne[1]; }
  lift(t) { return t > this.o.auf - .4 && t < this.o.zu + .4 ? (this.w("boeen", t) > 23 ? 0 : 1) : 0; }
  texte() {
    const o = this.o, e = [], hier = {schlick: "Sennjoch", elfer: "Elfer", gletscher: "Gletscher", serles: "Koppeneck"}[this.g], rein = (t, s) => e.push([t, s]), cm = Array.from({length: 24}, (_, i) => this.cm(i)), rund = x => x >= 1000 ? Math.round(x / 100) * 100 : x >= 200 ? Math.round(x / 50) * 50 : Math.round(x / 10) * 10; this.rund = rund;
    let auf = 0, unter = 0; for (let t = 4; t < 22; t += .05) { if (this.sonne(t) < 0 && this.sonne(t + .05) >= 0) auf = t; if (this.sonne(t) >= 0 && this.sonne(t + .05) < 0) unter = t; } this.auf = auf; this.unter = unter; const klar = t => this.w("wolken", t) < 60;
    rein(5.5, "Alle schlafen noch, nur die Pistenraupen fahren."); if (auf) rein(auf - .1, klar(auf) ? "Die ersten Gipfel leuchten." : "Es wird hell, aber die Sonne bleibt versteckt.");
    rein(o.auf - .1, `Die Lifte sperren auf.${this.pulver ? ` ${Math.round(this.neu(o.auf))} cm frisch!` : ""}`); if (this.pulver && this.w("boeen", o.auf) < 20) rein(o.auf + .6, "Jetzt ist noch wenig los. Vor der ersten Spur den Lagebericht lesen!"); if (o.auf + 1.5 < this.spitze - .4) rein(o.auf + 1.5, "Jetzt füllt es sich.");
    if (this.gaeste > 15) rein(this.spitze, `Am meisten los: rund ${rund(this.leute(this.spitze)).toLocaleString("de-AT")} Leute.`); rein(12.4, "Mittagspause. In der Hütte raucht der Kamin.");
    const s = cm.indexOf(Math.max(...cm.slice(7, 17)), 7); if (cm[s] >= .8) rein(s + .02, `Stärkster Schneefall: ${cm[s].toFixed(1).replace(".", ",")} cm in der Stunde.`);
    const bo = this.l.map(x => (x.boeen ?? 0) * 3.6), b = bo.indexOf(Math.max(...bo.slice(8, 17)), 8); if (bo[b] >= 55) rein(b + .04, `Stärkste Böen: ${Math.round(bo[b])} km/h.${bo[b] > 80 ? " Da stehen Lifte oft still." : ""}`);
    let frei = 0; for (let t = 9; t < 16; t++) if (this.l[t - 1].wolken > 80 && this.l[t].wolken < 50 && !this.l[t].nass) frei = t; if (frei) rein(frei + .1, "Es reißt auf!");
    rein(o.zu, "Letzte Bergfahrt."); if (unter) rein(unter - .15, klar(unter) ? "Die Sonne geht unter, die Gipfel glühen." : "Es wird finster."); rein(17.4, "Die Pistenraupen fahren wieder."); rein(18.6, klar(18.6) ? `Sterne über dem ${hier}. Gute Nacht!` : "Gute Nacht!");
    return e.sort((a, b) => a[0] - b[0]);
  }
  wetter(t, zr) {
    const nassA = this.l[klemm(Math.floor(t), 0, 23)].nass ? 1 : 0, nassB = this.l[klemm(Math.floor(t) + 1, 0, 23)].nass ? 1 : 0, f = t - Math.floor(t), temp = this.w("temp", t), cm = this.cm(t), nass = nassA + (nassB - nassA) * f, s = klemm(nass * (.3 + cm * .55), 0, 1), wind = this.w("wind", t), i = this.l[klemm(Math.floor(t), 0, 23)], r = ((i.richtung ?? 300) + 180) * Math.PI / 180, B = this.leute(t), hell = this.sonne(t) > -.03, boe = this.w("boeen", t), o = this.o;
    return {ms: this.ms0 + t * H1, wolken: Math.max(this.w("wolken", t), s * 97), schneit: s, cm, nassRegen: temp > 1.8, neu: this.neu(t), wind, boe, wx: Math.sin(r), wz: -Math.cos(r), temp, grenze: this.g === "gletscher" ? 1500 : klemm(this.hs == null ? 1250 : 1700 - this.hs * 9, 850, 1650), spur: klemm((t - o.auf) / 6 * Math.min(1, this.gaeste / o.max * 1.6), 0, 1) * (1 - s * .5), baum: klemm(.2 + this.neu(t) / 14 - wind / 45 - Math.max(0, temp) * .08, .08, 1),
      lift: this.lift(t), garage: t < o.auf - .8 || t > o.zu + 1, voll: klemm(B / o.max * 1.4, 0, .92), leute: B, figuren: 300 * (1 - Math.exp(-B * .35 / 350)), ich: t > o.auf && t < o.zu + .3, raupen: t < o.auf - .7 || t > o.zu + 1, schirme: t > 9.7 && t < 15.2 && boe < 9.5 && s < .02 && this.w("wolken", t) < 85 ? Math.round(9 * Math.sin(Math.PI * (t - 9.6) / 5.8)) : 0, voegel: hell && boe < 16 && s < .3, rauch: stufe(8.5, 11, t) * (1 - stufe(15.5, 18, t) * .7), wach: t < 7 ? .15 + (t - 5.5) * .4 : 1, zeitraffer: zr, flocken: s * 5200 * klemm(.35 + cm / 2.5, .25, 1)};
  }
}

// Geräusche: Wind und Grollen aus Rauschen, nichts wird geladen
class Klang {
  constructor() { const a = this.a = new (window.AudioContext ?? window.webkitAudioContext)(), n = a.sampleRate * 4, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let x = 0; for (let i = 0; i < n; i++) { x = x * .985 + (Math.random() * 2 - 1) * .12; d[i] = x; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000);
    const zweig = (art, f, q) => { const s = a.createBufferSource(), k = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; s.loop = true; s.loopEnd = 4 - 4000 / a.sampleRate; k.type = art; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(a.destination); s.start(); return {k, g}; }; this.wind = zweig("bandpass", 420, .7); this.tief = zweig("lowpass", 95, .5); this.t = 0; }
  setze(dt, w, law) { this.t += dt; const t = this.a.currentTime, b = .5 + .5 * Math.sin(this.t * .7) * Math.sin(this.t * .23 + 1); this.wind.g.gain.setTargetAtTime(klemm(w.wind / 20, .03, 1) * (.18 + .3 * b), t, .4); this.wind.k.frequency.setTargetAtTime(260 + w.wind * 26 + b * 260, t, .5); this.tief.g.gain.setTargetAtTime(law, t, .25); }
  knall() { const t = this.a.currentTime, g = this.tief.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(2.6, t); g.setTargetAtTime(0, t + .05, .5); }
  aus() { this.a.close(); }
}

let offen = null;
class Film {
  constructor(c) {
    this.c = c; this.ruhig = c.ruhig; const d = this.d = document.createElement("dialog"); d.id = "film"; d.setAttribute("aria-label", "Skitag in 3D");
    d.innerHTML = `<div class="fbild"><canvas class="f3d"></canvas><div class="fsch" aria-hidden="true"></div></div>
      <div class="fkopf"><div class="fgeb" role="group" aria-label="Skigebiet"></div><button class="frund" data-f="ton" aria-pressed="false" aria-label="Ton"></button><button class="frund" data-f="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="finfo"><b class="fuhr"></b><span class="fwet"></span><span class="fleu"></span></div><button class="flaw" data-f="law" hidden></button><button class="frot" data-f="rot" aria-pressed="false" hidden>Heikle Hänge</button><button class="fauge" data-z="auf" aria-expanded="false"><svg viewBox="0 0 24 24"><path d="M12 4l9 5-9 5-9-5zM3 14l9 5 9-5"/></svg>Anzeigen</button>
      <p class="fsatz" role="status"></p><div class="flawi" hidden><b role="status"></b><small></small><div><button data-f="hin"></button><button data-f="grund">Warum?</button></div></div>
      <div class="ffuss"><div class="ffahrt" hidden><div><b></b><small></small></div><button data-z="helm" aria-pressed="false">Helmkamera</button><button data-z="weiter">Nächste</button></div><div class="fart" role="group" aria-label="Ansicht"><button data-a="flug">Rundflug</button><button data-a="mit">Mitfahren</button><a class="fcam" target="_blank" rel="noopener">Webcam <svg viewBox="0 0 24 24" aria-label="öffnet die Website"><path d="M8 5h11v11M19 5L6 18"/></svg></a></div>
      <div class="fzeit"><button class="fplay" data-f="play" aria-label="Abspielen"></button><div class="fband"><canvas></canvas><input type="range" min="${T0}" max="${T1}" step="0.05" aria-label="Uhrzeit"></div></div><div class="ftage leiste" role="group" aria-label="Tag"></div></div>
      <div class="fblatt" hidden></div><div class="fzeig" role="region" aria-label="Anzeigen" hidden></div><div class="flade"><b>Skitag in 3D</b><span>Lade das Gelände …</span><i><u></u></i></div>`;
    document.body.append(d); this.q = s => d.querySelector(s); this.g = c.gebiet; this.n = c.tag; this.rot = !!c.rot; this.zeigt = {piste: false, lift: false, huette: true, gipfel: true}; this.t = 7; this.laeuft = false; this.klick = this.klick.bind(this); d.addEventListener("click", this.klick); d.addEventListener("close", () => this.ende()); d.showModal(); document.documentElement.style.overflow = "hidden";
    const r = this.q("input"); r.addEventListener("input", () => { this.pause(); this.springe(+r.value); }); this.finger(); this.sicht = () => { if (document.hidden) { this.klang?.a.suspend(); } else { this.davor = 0; this.klang?.a.resume(); } }; document.addEventListener("visibilitychange", this.sicht); this.leiste(); this.lade();
  }
  async lade() {
    const nr = this.nr = (this.nr ?? 0) + 1, l = this.q(".flade"); l.hidden = false; l.classList.remove("weg", "aus"); l.querySelector("span").textContent = "Lade das Gelände …"; this.bereit = false;
    try { if (!this.b) { this.b = new Berg(this.q(".f3d")); this.b.schildBox = this.q(".fsch"); this.b.beiVerlust = () => this.fehler("Die 3D-Ansicht wurde vom Handy beendet. Bitte schließen und neu öffnen."); }
      const d = await ladeGebiet(this.g, x => { if (nr === this.nr) l.querySelector("u").style.width = x * 100 + "%"; }); if (nr !== this.nr || !this.d.open) return; await new Promise(r => setTimeout(r, 30)); this.b.zeigeAn = this.zeigt; this.b.setzeGebiet(d); this.bereit = true; this.b.beiUnten = () => { this.b.auswahl = null; }; this.neuerTag(); if (this.ruhig) { this.b.still = true; this.t = 10; } this.springe(this.ruhig ? 10 : this.startzeit()); this.davor = 0; if (!this.lauf) this.takt = this.takt.bind(this), this.lauf = requestAnimationFrame(this.takt); l.classList.add("weg"); setTimeout(() => { if (nr === this.nr) l.hidden = true; }, 900); if (!this.ruhig) this.los();
    } catch (x) { console.warn(x); this.fehler(/WebGL/.test(x.message) || !window.DecompressionStream ? "Dein Browser kann diese 3D-Ansicht nicht zeigen." : navigator.onLine === false ? "Dafür brauchst du beim ersten Mal Internet." : "Das Gelände konnte nicht geladen werden."); }
  }
  fehler(t) { const l = this.q(".flade"); l.hidden = false; l.classList.remove("weg"); l.classList.add("aus"); l.querySelector("span").textContent = t; this.bereit = false; }
  startzeit() { return Math.max(T0, this.tag.auf - .75); }
  async neuerTag() {
    const t = this.tag = new Tag(this.c, this.g, this.n), nr = this.tagNr = (this.tagNr ?? 0) + 1; this.law = null; this.lawFertig = false; this.q(".frot").hidden = true; this.b.rot = 0; this.b.law = null; this.b.fest = null; this.b.knall = undefined; this.lawEnde(true); this.band(); this.leiste(); this.pille(undefined);
    const b = await Lage.hole(t.datum); if (nr !== this.tagNr) return; this.lage = b; this.law = b.bulletins ? Lage.fuer(b, this.g) : null; this.pille(b); this.band(); this.haenge();
    if (this.law) for (const e of t.ereignisse) if (e[1].includes("ersten Spur")) e[1] = this.law.stufe >= 3 ? `Lawinenstufe ${this.law.stufe}: Heute ist es abseits der Pisten gefährlich.` : `Noch wenig los, Lawinenstufe ${this.law.stufe}. Die beste Zeit für die erste Spur.`;
  }
  // Heikle Hänge rot: vorab berechnete Hänge nahe am Skigebiet, je höher die Stufe, desto mehr. Bis Stufe 2 nur die, die Einheimische immer meiden
  haenge() {
    const st = this.law?.stufe ?? 0, bek = this.c.haenge[this.g] ?? [], p = (this.law?.probleme ?? []).filter(x => x.seiten.length).slice(0, 4), h = new Float32Array(16); p.forEach((x, i) => h.set([x.ab, x.bis, x.seiten.reduce((a, s) => a | 1 << SEK.indexOf(s), 0), 0], i * 4)); this.b.heikel = h; const k = this.q(".frot"), an = this.rot && st > 0; this.b.rotAb = st >= 5 ? .22 : st === 4 ? .42 : st === 3 ? .6 : .86; k.hidden = !st; k.setAttribute("aria-pressed", an); this.b.rot = an ? 1 : 0; this.b.warnschild(an ? bek : []);
    const alt = this.q(".frotinfo"); alt?.remove(); if (an) { const e = document.createElement("p"); e.className = "frotinfo"; e.textContent = (st >= 3 ? `Rot: steile Hänge nahe am Skigebiet, die bei Stufe ${st} besonders heikel sind.` : bek.length ? `Stufe ${st}: Rot ist nur, wo Einheimische nie hineinfahren.` : `Stufe ${st}: Hier ist nichts eigens markiert.`) + (this.g === "serles" && st >= 3 ? " An der Serles liegt neben den Pisten fast nur Wald." : "") + " Eigene Berechnung. Nicht rot heißt nicht sicher!"; this.d.append(e); }
  }
  pille(b) { const p = this.q(".flaw"), l = this.law; p.hidden = b === undefined; if (l) p.innerHTML = `<i style="background:${FARBE[l.stufe]}">${l.stufe}</i><span>Lawinengefahr <b>${l.wort}</b><small>laut Lagebericht</small></span>`; else p.innerHTML = `<i>?</i><span>Lawinengefahr<small>${b?.netz ? "konnte nicht geladen werden" : "noch kein Lagebericht"}</small></span>`; }
  // Hang für das Lawinenbeispiel: passend zu Hangrichtung und Höhe im Lagebericht, mit gutem Licht
  hang() {
    const p = (this.law?.probleme ?? []).filter(x => x.seiten.length), s = gestirne(this.tag.ms0 + this.tag.lawT * H1, 47.1, 11.25).sonne;
    const note = l => { const a = l.e * Math.PI / 4, n = [Math.sin(a) * .62, .78, -Math.cos(a) * .62], li = n[0] * s[0] + n[1] * s[1] + n[2] * s[2]; return l.wert * (li > .75 ? .35 : li > .5 ? .7 : 1) * (Math.hypot(...l.p[0]) > 3300 ? .6 : 1) * (.15 + l.a.filter(q => this.b.heikelWert(...q) >= .4).length / l.a.length); };
    const alle = this.b.d.info.law.filter(l => l.fall < 950 && l.fall > 230), gut = alle.filter(l => !p.length || p.some(x => x.seiten.includes(SEK[l.e]) && l.ho >= x.ab && l.ho <= x.bis)); return (gut.length ? gut : alle).sort((x, y) => note(y) - note(x))[0];
  }
  lawineStart(hand) {
    const l = this.hang(); if (!l) return; if (this.lawSzene) this.lawEnde(true); this.lawFertig = true; if (hand && this.tag.sonne(this.t) < .06) this.springe(11);
    this.b.simuliere(l); this.lawSzene = {t: 0, hin: false}; this.text(""); this.lawChip(); if (hand) this.hinschauen();
  }
  // Kleiner Hinweis statt Zwang: Die Kamera bleibt frei, wer will, schaut hin
  lawChip() {
    const s = this.lawSzene, c = this.q(".flawi"); c.hidden = !s; this.q(".frotinfo")?.classList.toggle("leise", !!s); if (!s) return; const vorbei = this.b.law?.t >= 1.05, k = c.querySelector('[data-f="hin"]');
    c.querySelector("b").textContent = vorbei ? "Lawine abgegangen" : "Da geht eine Lawine ab"; c.querySelector("small").textContent = "Nur ein Beispiel. Wo wirklich eine abgeht, weiß niemand vorher."; k.textContent = s.hin ? "Zurück" : "Hinschauen";
  }
  hinschauen() { const s = this.lawSzene, b = this.b; if (!s) return; if (s.hin) { s.hin = false; b.kam = s.kam; if (s.art !== "flug") b.waehle(s.art); else b.umschalten(); } else { s.hin = true; s.kam = {...b.kam, ziel: [...b.kam.ziel]}; s.art = b.art; const l = b.lawineBlick(), d = l.auge.map((x, i) => x - l.ziel[i]), w = Math.hypot(...d); b.umschalten(); b.art = "flug"; b.kam = {ziel: l.ziel, yaw: Math.atan2(d[0], d[2]), pitch: klemm(Math.asin(d[1] / w), .06, 1.2), dist: w}; if (b.law.t > .6) b.law.t = 0; } this.arten(); this.lawChip(); }
  text(a, b = "") { const p = this.q(".fsatz"), s = a + b; if (this.letzter === s) return; this.letzter = s; p.classList.remove("da"); void p.offsetWidth; p.textContent = a; if (b) { const k = document.createElement("small"); k.textContent = b; p.append(k); } if (a) p.classList.add("da"); }
  los() { if (!this.bereit) return; if (this.t >= T1 - .05) { this.springe(this.startzeit()); this.lawFertig = false; } this.laeuft = true; this.knopf(); }
  pause() { this.laeuft = false; this.knopf(); }
  knopf() { const p = this.q(".fplay"); p.setAttribute("aria-label", this.laeuft ? "Anhalten" : "Abspielen"); p.innerHTML = `<svg viewBox="0 0 24 24">${this.laeuft ? '<path d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/>' : '<path d="M8 5l11 7-11 7z"/>'}</svg>`; }
  springe(t) { const alt = this.t; this.t = klemm(t, T0, T1); if (this.b?.law && this.t < this.tag.lawT - .02 && alt > this.t) { this.lawEnde(true); this.b.law = null; this.lawFertig = false; } this.gesprengt = this.t > this.sprengT(); }
  sprengT() { return this.tag.o.auf - .75; }
  lawEnde(gleich) { if (gleich && this.lawSzene?.hin) this.hinschauen(); this.lawSzene = null; this.lawChip(); this.letzter = null; }
  takt(jetzt) {
    if (!this.d.isConnected) return; this.lauf = requestAnimationFrame(this.takt); if (!this.bereit || document.hidden) return;
    const dt = this.davor ? Math.min(.25, (jetzt - this.davor) / 1000) : .016; this.davor = jetzt; const s = this.lawSzene;
    try {
      if (s) { s.t += dt; if (s.t > (s.hin ? 1.8 : .5) && this.b.law.t < 0) this.b.law.t = 0; if (this.b.law.t >= 1.05 && !s.vorbei) { s.vorbei = true; this.lawChip(); } if (s.vorbei && !s.hin && s.t > 24) this.lawEnde(); }
      if (this.laeuft) { const a = this.t; this.t += dt * (s?.hin ? .03 : this.b.art === "mit" ? .02 : .215); if (this.t >= T1) { this.t = T1; this.pause(); }
        if (!this.gesprengt && this.t > this.sprengT()) { this.gesprengt = true; if (this.g === "schlick" && this.law?.stufe >= 3 && this.tag.neu(this.t) > 5) { this.b.knall = 0; this.klang?.knall(); this.sprengText = this.t + .55; } }
        if (this.law?.stufe >= 3 && !this.lawFertig && a <= this.tag.lawT && this.t > this.tag.lawT) this.lawineStart(false); }
      const w = this.tag.wetter(this.t, s?.hin ? 4 : this.b.art === "mit" ? 6 : this.laeuft ? 42 : 5); this.b.ichDa = w.ich; this.b.bild(this.ruhig && !this.laeuft && !s ? .0001 + (this.b.nr < 5 ? .016 : 0) : dt, w); this.klang?.setze(dt, w, s && this.b.law.t > 0 ? 1.5 * Math.sin(Math.PI * klemm(this.b.law.t, 0, 1)) + .1 : 0);
      if (this.b.nr % 4 === 0) { this.anzeige(w); this.fahrt(); }
    } catch (x) { console.warn(x); cancelAnimationFrame(this.lauf); this.lauf = 0; this.fehler("Die 3D-Ansicht ist abgestürzt. Bitte schließen und neu öffnen."); }
  }
  anzeige(w) {
    const t = this.tag, setz = (s, x) => { const e = this.q(s); if (e.textContent !== x) e.textContent = x; }; setz(".fuhr", new Date(w.ms).toLocaleTimeString("de-AT", {timeZone: "Europe/Vienna", hour: "2-digit", minute: "2-digit"})); const cm = t.seit0(this.t);
    setz(".fwet", `${String(Math.round(w.temp)).replace("-", "−")}°, Böen ${Math.round(w.boe * 3.6)} km/h${cm >= .5 ? `, ${Math.round(cm)} cm seit Mitternacht` : ""}`); setz(".fleu", w.leute < 3 ? (this.t < t.o.auf ? "Noch zu" : this.t > t.o.zu ? "Schon zu" : "Fast niemand da") : `rund ${Math.max(10, t.rund(w.leute)).toLocaleString("de-AT")} Leute (geschätzt)`);
    const r = this.q("input"); if (document.activeElement !== r || this.laeuft) r.value = this.t; r.setAttribute("aria-valuetext", this.q(".fuhr").textContent); this.q(".fband").style.setProperty("--x", (this.t - T0) / (T1 - T0));
    if (!this.lawSzene) { if (this.t < this.sprengText && this.t > this.sprengText - .6) this.text("Rumms! Vor dem Aufsperren wird oft gesprengt, damit der Schnee kontrolliert abgeht."); else { const e = t.ereignisse.filter(x => x[0] <= this.t).pop(); this.text(e && this.t - e[0] < .75 ? e[1] : ""); } }
  }
  // Zeitleiste: Himmel, Besucher als Fläche, Schneefall als Balken
  band() {
    const c = this.q(".fband canvas"), q = c.getBoundingClientRect(), p = Math.min(3, devicePixelRatio || 1); if (!q.width) return; c.width = q.width * p; c.height = q.height * p; const g = c.getContext("2d"), t = this.tag, X = h => (h - T0) / (T1 - T0) * q.width, h = q.height; g.scale(p, p);
    const v = g.createLinearGradient(0, 0, q.width, 0); for (let i = 0; i <= 28; i++) { const x = T0 + (T1 - T0) * i / 28, e = Math.asin(t.sonne(x)) * 57.3, w = t.w("wolken", x) / 100, a = BERG.kurve([[-12, [16, 26, 54]], [-4, [70, 74, 120]], [1, [232, 150, 104]], [7, [122, 170, 218]], [18, [92, 152, 214]]], e), b = BERG.kurve([[-12, [18, 24, 40]], [0, [108, 114, 130]], [8, [146, 156, 170]]], e); v.addColorStop(i / 28, `rgb(${BERG.misch(a, b, w * .85).map(Math.round)})`); } g.fillStyle = v; g.fillRect(0, 0, q.width, h);
    const mx = Math.max(...t.kurve, t.o.max * .25), fl = () => { g.beginPath(); g.moveTo(X(T0), h); for (let x = T0; x <= T1; x += .1) g.lineTo(X(x), h - t.leute(x) / mx * (h - 13)); }; fl(); g.lineTo(X(T1), h); g.fillStyle = "#ffffff70"; g.fill(); fl(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = "#e8f2ff"; for (let i = 5; i < 20; i++) { const y = Math.min(1, t.cm(i) / 3.5) * (h - 12); if (y > .8) { g.globalAlpha = .95; g.fillRect(X(Math.max(T0, i)) + 2, 0, 3.5, y + 2); g.globalAlpha = 1; } }
    if (this.law?.stufe >= 3) { const x = X(t.lawT); g.fillStyle = FARBE[this.law.stufe]; g.strokeStyle = "#000a"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, h - 13); g.lineTo(x + 7, h - 1); g.lineTo(x - 7, h - 1); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = "#fff"; g.font = "600 10.5px system-ui,sans-serif"; g.textAlign = "center"; g.shadowColor = "#0009"; g.shadowBlur = 3; for (const x of [8, 10, 12, 14, 16, 18]) g.fillText(x, X(x), 11);
  }
  leiste() { const c = this.c; this.q(".fgeb").innerHTML = Object.entries(c.orte).map(([k, o]) => `<button data-g="${k}" aria-pressed="${k === this.g}">${o.name}</button>`).join(""); this.q(".ftage").innerHTML = c.tage.map(([n, s]) => `<button data-n="${n}" aria-pressed="${n === this.n}">${s}</button>`).join(""); this.arten(); this.knopf(); this.tonKnopf(); const w = Gebiet.D[this.g]; this.q(".fcam").href = w.web + w.l.cam; }
  arten() { this.d.classList.toggle("mit", this.b?.art === "mit"); for (const b of this.d.querySelectorAll("[data-a]")) b.setAttribute("aria-pressed", b.dataset.a === (this.b?.art ?? "flug")); }
  tonKnopf() { const b = this.q('[data-f="ton"]'); b.setAttribute("aria-pressed", !!this.klang); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${this.klang ? '<path d="M15 9a4 4 0 0 1 0 6M17.500 6.500a7.500 7.500 0 0 1 0 11"/>' : '<path d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>'}</svg>`; }
  blatt() {
    const l = this.law, b = this.q(".fblatt"), t = this.tag, tag = new Date(t.datum + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", weekday: "long", day: "numeric", month: "long"}), e = (k, s) => { const x = document.createElement(k); x.textContent = s; return x; }; this.pause(); b.replaceChildren(e("h2", l ? `Lawinengefahr: Stufe ${l.stufe}, ${l.wort}` : "Lawinengefahr"));
    if (l) { b.append(e("p", `${tag}${l.wo ? ", " + l.wo : ""}.${l.kurz ? " " + l.kurz : ""}`)); if (l.probleme.length) b.append(e("p", "Problem: " + l.probleme.map(p => p.name).join(", ") + ".")); } else b.append(e("p", this.lage?.netz ? "Der Lagebericht konnte nicht geladen werden." : `Für ${tag} gibt es noch keinen Lagebericht. Er erscheint meistens am Vortag um 17 Uhr.`));
    if (l?.stufe >= 2 && this.c.gruende) { const g = this.c.gruende(this.g, this.n, l); if (g) { b.append(e("h3", `Warum bei Stufe ${l.stufe} etwas abgehen kann`)); const ol = document.createElement("ol"); for (const [a, t] of g) { const li = document.createElement("li"), f = document.createElement("b"); f.textContent = a + " "; li.append(f, t); ol.append(li); } b.append(ol); } }
    b.append(e("p", `Das 3D-Bild ist keine Lawinenvorhersage. ${l?.stufe >= 3 ? (t.lawGrund === "schnee" ? "Die Beispiel-Lawine kommt in der Stunde mit dem meisten Schnee und Wind" : "Die Beispiel-Lawine kommt zu einer gewählten Uhrzeit") + ", auf einem Hang, der laut Lagebericht gefährdet sein kann. " : ""}Auch wenn hier nichts abgeht, heißt das nicht, dass es sicher ist.`)); const a = e("a", "Ganzen Lagebericht lesen"); a.href = "https://lawinen.report/bulletin/" + (l ? t.datum : "latest"); a.target = "_blank"; a.rel = "noopener"; const z = document.createElement("div"), k1 = e("button", this.lawSzene ? "Lawine ansehen" : "Beispiel ansehen"), k2 = e("button", "Schließen"); k1.dataset.f = "beispiel"; k2.dataset.f = "blattzu"; z.append(k1, k2); b.append(a, z); b.hidden = false; k2.focus();
  }
  klick(e) {
    const b = e.target.closest("button"); if (!b) return; const f = b.dataset.f; if (b.dataset.z) return this.bereit && this.zKlick(b);
    if (f === "zu") return this.d.close(); if (f === "play") return this.laeuft ? this.pause() : this.los(); if (f === "blattzu") { this.q(".fblatt").hidden = true; return; } if (f === "law") return this.q(".fblatt").hidden ? this.blatt() : (this.q(".fblatt").hidden = true);
    if (f === "rot") { this.rot = !this.rot; return this.haenge(); }
    if (f === "beispiel") { this.q(".fblatt").hidden = true; if (this.bereit) { if (this.lawSzene) { if (!this.lawSzene.hin) this.hinschauen(); } else this.lawineStart(true); if (!this.ruhig) this.los(); } return; }
    if (f === "hin") return this.bereit && this.hinschauen(); if (f === "grund") return this.blatt();
    if (f === "ton") { if (this.klang) { this.klang.aus(); this.klang = null; } else try { this.klang = new Klang(); this.klang.a.resume(); } catch {} return this.tonKnopf(); }
    if (!this.bereit) return; if (b.dataset.a) { if (this.lawSzene?.hin) this.hinschauen(); this.b.weit = 1; this.blattZu(); this.b.waehle(b.dataset.a); if (b.dataset.a === "mit") { this.b.ichWege = this.b.fahrtWege(); this.zeitZumFahren(); } this.arten(); }
    if (b.dataset.g && b.dataset.g !== this.g) { this.q(".fblatt").hidden = true; this.g = b.dataset.g; this.pause(); this.lawEnde(true); this.blattZu(); this.b.art = "flug"; this.leiste(); this.lade(); }
    if (b.dataset.n && +b.dataset.n !== this.n) { this.q(".fblatt").hidden = true; this.n = +b.dataset.n; this.neuerTag(); this.springe(this.startzeit()); if (!this.ruhig) this.los(); }
  }
  // Anzeigen: Ebenen ein und aus, Orte zum Hinfliegen, Infos zu Piste, Lift und Hütte
  blattZu() { this.q(".fzeig").hidden = true; this.d.classList.remove("blatt"); this.q(".fauge").setAttribute("aria-expanded", "false"); if (this.b?.auswahl) this.b.waehleWeg(null); }
  zeigBlatt(html, w) { const e = this.q(".fzeig"); e.innerHTML = `<button class="fzu2" data-z="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` + html; e.hidden = false; e.scrollTop = 0; this.d.classList.add("blatt"); this.q(".fauge").setAttribute("aria-expanded", String(!w)); }
  ebenen() {
    const w = this.b.d.wege, da = new Set(), l = w.piste.map((q, i) => [q, i]).sort((a, b) => b[0].l - a[0].l).filter(([q]) => { const k = q.r + q.n; return k && !da.has(k) && da.add(k); }).sort((a, b) => (a[0].r || "z").localeCompare(b[0].r || "z", "de", {numeric: true}) || a[0].n.localeCompare(b[0].n, "de")), txt = q => (q.r && q.n ? q.r + " " + q.n : q.n || "Piste " + q.r).replace(/[<>&"]/g, "");
    this.zeigBlatt(`<h2>Was willst du sehen?</h2><div class="fchips">${[["piste", "Pisten"], ["lift", "Lifte"], ["huette", "Hütten"], ["gipfel", "Gipfel"]].map(([k, n]) => `<button data-z="ebene" data-k="${k}" aria-pressed="${!!this.zeigt[k]}"><i class="p-${k}"></i>${n}</button>`).join("")}</div><h3>Hinfliegen</h3><div class="fchips forte">${BERG.ORTE[this.g].map(([n], i) => `<button data-z="ort" data-k="${i}">${n}</button>`).join("")}</div><label>Piste aussuchen<select><option value="">${l.length} Pisten</option>${l.map(([q, i]) => `<option value="${i}">${txt(q)}</option>`).join("")}</select></label><p class="klein">Zwei Finger: zoomen und verschieben. Doppelt tippen: hinfliegen. Piste, Lift oder Hütte antippen: Infos.</p>`); this.q(".fzeig select").onchange = e => { if (e.target.value !== "") this.weg(w.piste[+e.target.value], true); };
  }
  weg(w, hin) {
    const b = this.b, W = b.d.wege, z = x => Math.round(x).toLocaleString("de-AT"), sag = s => String(s).replace(/[<>&"]/g, ""), dl = l => `<dl>${l.filter(Boolean).map(([a, x]) => `<div><dt>${a}</dt><dd>${x}</dd></div>`).join("")}</dl>`, fuss = `<p class="klein">Daten: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, Höhen aus dem Geländemodell. Was offen ist, sagt nur <a href="${Gebiet.D[this.g].web + Gebiet.D[this.g].l.offen}" target="_blank" rel="noopener">das Skigebiet</a>.</p>`; if (b.art !== "flug") { b.waehle("flug"); this.arten(); } this.offen = w; this.q(".fblatt").hidden = true;
    if (W.piste.includes(w)) { const p = Schnee.piste(this.tag.alle, this.g, this.n, (w.o + w.u) / 2, this.c.mess(this.g), klemm(Math.round(this.t), 8, 16)), teile = W.piste.filter(q => q.r + q.n === w.r + w.n).length, zu = {griffig: "griffig", hart: "hart", eisig: "eisig", weich: "weich, frischer Schnee", sulzig: "sulzig"}[p.a] ?? p.a;
      b.waehleWeg(w); if (hin) b.hinWeg(w); this.zeigBlatt(`<h2><i class="nr ${w.s}">${sag(w.r || "•")}</i>${sag(w.n || "Piste " + w.r)}</h2><p>${{b: "Blaue Piste, leicht.", r: "Rote Piste, mittelschwer.", s: "Schwarze Piste, schwer."}[w.s]}${teile > 1 ? " Du siehst hier einen Abschnitt davon." : ""}</p>${dl([["Länge", w.l >= 1000 ? (w.l / 1000).toFixed(1).replace(".", ",") + " km" : z(w.l / 10) * 10 + " m"], ["Höhenmeter", z(w.o - w.u) + " m"], ["Steilste Stelle", "rund " + Math.round(w.st / 5) * 5 + " %"], ["Schnee", zu + " (Rechnung)"]])}<div class="fzwei"><button class="stark" data-z="fahr">Hier mitfahren</button><button data-z="gross">Näher ran</button></div>${fuss}`, w); }
    else if (W.lift.includes(w)) { b.waehleWeg(w); if (hin) b.hinWeg(w); this.zeigBlatt(`<h2>${sag(w.n)}</h2><p>${sag(w.a)}${w.teil ? ", unterer Teil" : ""}.</p>${dl([w.l && ["Länge", w.l >= 1000 ? (w.l / 1000).toFixed(1).replace(".", ",") + " km" : Math.round(w.l / 10) * 10 + " m"], ["Von", z(w.u) + " m"], ["Bis", z(w.o) + " m"], w.min && !w.teil && ["Fahrzeit", "rund " + Math.max(1, Math.round(w.min)) + " Minuten"], w.kap && ["Schafft", z(w.kap) + " Leute je Stunde"]])}<div class="fzwei"><button data-z="unten">Unten</button><button data-z="oben">Oben</button></div>${fuss}`, w); }
    else { b.waehleWeg(null); b.hin(...w.p, 210, .38); this.zeigBlatt(`<h2>${sag(w.n)}</h2><p>${w.a} auf ${z(w.h)} m.</p>${/^https:/.test(w.w ?? "") ? `<div class="fzwei"><a class="stark" href="${sag(w.w)}" target="_blank" rel="noopener">Website der Hütte</a></div>` : ""}<p class="klein">Daten: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Ob offen ist, bitte bei der Hütte nachfragen.</p>`, w); }
  }
  zKlick(k) {
    const z = k.dataset.z, b = this.b, w = this.offen; if (z === "zu") return this.blattZu(); if (z === "auf") { if (k.getAttribute("aria-expanded") === "true") return this.blattZu(); this.q(".fblatt").hidden = true; b.waehleWeg(null); return this.ebenen(); }
    if (z === "ebene") { const n = k.dataset.k, an = !this.zeigt[n]; this.zeigt = {...this.zeigt, [n]: an}; b.zeigen(n, an); k.setAttribute("aria-pressed", an); if (an && (n === "piste" || n === "lift") && b.art === "mit") { b.waehle("flug"); this.arten(); } return; }
    if (this.lawSzene?.hin) this.hinschauen(); if (z === "ort") { const o = BERG.ORTE[this.g][k.dataset.k]; b.hin(o[1], o[2]); this.blattZu(); return this.arten(); } const p = w?.p;
    if (z === "gross") { const m = p[p.length >> 1]; return b.hin(...m, 240, .4); } if (z === "unten" || z === "oben") { const tief = b.hoehe(...p[0]) < b.hoehe(...p[p.length - 1]), e = (z === "unten") === tief ? p[0] : p[p.length - 1]; return b.hin(...e, 230, .38); }
    if (z === "fahr") { this.blattZu(); b.weit = 1; b.fahrePiste(w); b.waehle("mit"); this.zeitZumFahren(); return this.arten(); }
    if (z === "helm") { b.helm = !b.helm; b.umschalten(); b.ich.vor = null; return k.setAttribute("aria-pressed", b.helm); } if (z === "weiter") { const l = b.fahrtWege(), n = l.findIndex(q => q.info === b.ich.weg.info); b.ichWege = l; b.blende = 1; b.ichNeu(l[(n + 1) % l.length]); }
  }
  zeitZumFahren() { if (!this.tag.wetter(this.t, 1).ich || this.tag.sonne(this.t) < .12) this.springe(Math.max(10.5, this.tag.o.auf + 1)); }
  fahrt() { const e = this.q(".ffahrt"), b = this.b, an = b.art === "mit"; if (e.hidden === an) e.hidden = !an; if (!an) return; const i = b.ich, q = i.weg.info, n = q ? [q.r, q.n].filter(Boolean).join(" ") || "Piste" : "Piste", x = `${Math.round(i.v * 3.6 / 5) * 5} km/h, ${Math.round(i.y / 5) * 5} m Höhe`, [a, c] = e.firstChild.children; if (a.textContent !== n) { a.textContent = n; a.className = q?.s ?? ""; } if (c.textContent !== x) c.textContent = x; }
  // Kurz angetippt: Schild oder Linie in der Nähe suchen
  tipp(x, y) {
    if (this.b.art !== "flug" || this.lawSzene?.hin) return; let best = null; for (const s of this.b.schild) { if (!s.weg || !s.e.classList.contains("da")) continue; const r = s.e.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < 16 && (!best || d < best[0])) best = [d, s.weg]; } if (best) return this.weg(best[1]);
    const p = this.b.strahl(x, y), w = p && (this.zeigt.piste || this.b.kam.dist < 700) && this.b.naheWeg(p); if (w) this.weg(w); else if (!this.q(".fzeig").hidden) this.blattZu();
  }
  finger() {
    const c = this.q(".fbild"), p = new Map(); let ab = 0, mitte = null, start = null, letzt = null, warte = 0; const mi = (x, y) => [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2];
    c.addEventListener("contextmenu", e => e.preventDefault());
    c.addEventListener("pointerdown", e => { c.setPointerCapture(e.pointerId); p.set(e.pointerId, [e.clientX, e.clientY]); ab = 0; mitte = null; start = p.size === 1 ? [e.clientX, e.clientY, performance.now(), e.button === 2 || e.shiftKey] : null; });
    c.addEventListener("pointermove", e => { const a = p.get(e.pointerId); if (!a || !this.bereit) return; const n = [e.clientX, e.clientY]; if (start && Math.hypot(n[0] - start[0], n[1] - start[1]) > 8) start[2] = 0; if (p.size === 1) { if (start?.[3]) this.b.schiebe(n[0] - a[0], n[1] - a[1]); else this.b.ziehe(n[0] - a[0], n[1] - a[1]); } p.set(e.pointerId, n); if (p.size === 2) { const [x, y] = [...p.values()], d = Math.hypot(x[0] - y[0], x[1] - y[1]), m = mi(x, y); if (ab) { this.b.zoomeAuf(ab / d, ...m); this.b.schiebe(m[0] - mitte[0], m[1] - mitte[1]); } ab = d; mitte = m; } });
    for (const k of ["pointerup", "pointercancel"]) c.addEventListener(k, e => { p.delete(e.pointerId); ab = 0; const s = start; start = null; if (k !== "pointerup" || !s?.[2] || !this.bereit || performance.now() - s[2] > 400) return; const [x, y] = s, j = performance.now(); clearTimeout(warte); if (letzt && j - letzt[2] < 330 && Math.hypot(letzt[0] - x, letzt[1] - y) < 30) { letzt = null; const q = this.b.art === "flug" && this.b.strahl(x, y); if (q) this.b.hin(q[0], q[2], Math.max(160, Math.min(1400, this.b.kam.dist * .35)), klemm(this.b.kam.pitch, .3, .7)); return; } letzt = [x, y, j]; warte = setTimeout(() => { if (this.d.isConnected && this.bereit) this.tipp(x, y); }, 340); });
    c.addEventListener("wheel", e => { e.preventDefault(); if (this.bereit) this.b.zoomeAuf(Math.exp(klemm(e.deltaY, -160, 160) * .0014), e.clientX, e.clientY); }, {passive: false}); this.d.addEventListener("keydown", e => { if (!this.bereit || /SELECT|INPUT/.test(e.target.tagName)) return; if (e.key === "+") this.b.zoomeAuf(.8); if (e.key === "-") this.b.zoomeAuf(1.25); }); this.gross = () => { if (this.tag) this.band(); }; addEventListener("resize", this.gross);
  }
  ende() { cancelAnimationFrame(this.lauf); this.nr++; this.klang?.aus(); document.removeEventListener("visibilitychange", this.sicht); removeEventListener("resize", this.gross); if (this.b) { this.b.beiVerlust = null; this.b.gl.getExtension("WEBGL_lose_context")?.loseContext(); } this.d.remove(); document.documentElement.style.overflow = ""; offen = null; this.c.zu?.(this.g, this.n); }
}
BERG.film = c => offen ??= new Film(c); BERG.Tag = Tag; BERG.offen = () => offen;
}
