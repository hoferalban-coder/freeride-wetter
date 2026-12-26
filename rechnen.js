// Gleiche Rechnung wie vorhersage.py im Wetter-Tool: Modelle korrigieren, mischen, Bereich bestimmen.
const STATIONEN = {FSEE1: [47.1377, 11.2961, 2230], FSEE2: [47.1544, 11.3032, 1645], NELF1: [47.0827, 11.3135, 2440],
  GGAL2: [47.0523, 11.3355, 2180], NSGE2: [46.9948, 11.1198, 2620], NSGS1: [46.9772, 11.1109, 3160], SERL: [47.1493, 11.3939, 1606]};
// SERL: Koppeneck in den Serlesbahnen. Dort gibt es keine Messung zum Lernen, darum gelten Schnee und Temperatur der gleich hohen Schlicker Alm (7 km entfernt).
const VAR = {temp: "temperature_2m", wind: "wind_speed_10m", boeen: "wind_gusts_10m", regen: "precipitation", wolken: "cloud_cover", richtung: "wind_direction_10m"};
const H = 36e5, TAGE = 6;
const VORLAUF = [1, 1, 2, 3, 5, 5];  // mit welchem gelernten Vorlauf jeder Tag gerechnet wird
// Chance je Stunde aus Anteil der Modelle und mittlerer Menge, geeicht mit Messungen in Neustift/Milders (regenchance.py im Wetter-Tool)
const REGEN = {1: [-2.471, 3.724, .964], 2: [-2.12, 3.059, .978], 3: [-2.558, 3.203, .659], 5: [-2.156, 2.526, .567]};
const GEBIETE = {  // Hauptstation für Temperatur und Wind, Schneestation für Neuschnee
  schlick: {haupt: "FSEE1", schnee: "FSEE2"}, elfer: {haupt: "NELF1", schnee: "GGAL2"}, gletscher: {haupt: "NSGE2", schnee: "NSGE2"}, serles: {haupt: "SERL", schnee: "SERL"}};
// Wie viel Schnee je mm Niederschlag zählt, je nach Temperatur (wie schneeteil in ranking.py, dort an fremden Wintern getestet)
const WEICH = {GGAL2: [0, .5], NSGE2: [1, .4]};
const schneeteil = (st, t) => WEICH[st] ? 100 / (67.92 + 51.25 * Math.exp(Math.min(t, 1.5) / 2.59)) / (1 + Math.exp((t - WEICH[st][0]) / WEICH[st][1])) : t <= 1 ? 1 : 0;

function adresse(lern) {
  const modelle = [...new Set(Object.values(lern).flatMap(l => Object.keys(l.modelle)))], s = Object.values(STATIONEN);
  return "https://api.open-meteo.com/v1/forecast?latitude=" + s.map(x => x[0]) + "&longitude=" + s.map(x => x[1]) + "&elevation=" + s.map(x => x[2]) +
    "&hourly=" + Object.values(VAR) + "&models=" + modelle + "&wind_speed_unit=ms&timezone=UTC&past_days=4&forecast_days=7";
}

// h: Stundenwerte einer Station, tag: "2026-12-24". Alle Uhrzeiten in MEZ (UTC+1), wie beim Lernen.
function tageswert(h, modell, groesse, tag, st) {
  const start = Date.parse(tag + "T00:00Z") - H, i0 = Math.round((start - Date.parse(h.time[0] + "Z")) / H);
  const reihe = (v, von, bis) => { const r = h[VAR[v] + "_" + modell]; return r ? Array.from({length: bis - von}, (_, i) => r[i0 + von + i] ?? null) : [null]; };
  if (groesse === "schnee") {  // 24 Stunden bis 7 Uhr
    const p = reihe("regen", -16, 8), t = reihe("temp", -16, 8);
    if (p.includes(null) || t.includes(null)) return null;
    return p.reduce((s, x, i) => s + x * schneeteil(st, t[i]), 0);
  }
  const w = reihe(groesse, 8, 16);
  if (w.includes(null)) return null;
  return groesse === "boeen" ? Math.max(...w) : w.reduce((a, b) => a + b) / 8;
}

function perzentil(x, p) {
  const s = [...x].sort((a, b) => a - b), k = (s.length - 1) * p, u = Math.floor(k);
  return s[u] + (k - u) * ((s[u + 1] ?? s[u]) - s[u]);
}

function spanne(wert, l, groesse, mod) {
  if (!l.f.length) return {von: perzentil(mod, .1), bis: perzentil(mod, .9), ab10: 0, streu: true};  // nichts zum Lernen: Streuung der Modelle
  const {i, aehnlich, ab10} = aehnliche(wert, l, groesse), x = aehnlich(i);
  return {von: perzentil(x, .1), bis: perzentil(x, .9), ab10};
}
// Die ähnlichsten früheren Vorhersagen und was dann gemessen wurde
function aehnliche(wert, l, groesse) {
  let i = l.f.map((f, k) => [Math.abs(f - wert), k]).sort((a, b) => a[0] - b[0]).slice(0, 60).map(x => x[1]);
  const aehnlich = i => i.map(k => groesse === "temp" ? l.m[k] + wert - l.f[k] : wert >= 3 ? l.m[k] * wert / Math.max(l.f[k], 1) : l.m[k]);
  const a = aehnlich(i), ab10 = a.filter(x => x >= 10).length / a.length;
  if (groesse !== "temp" && wert >= 3) i = i.slice(0, Math.max(20, i.filter(k => l.f[k] >= wert / 2).length));
  return {i, aehnlich, ab10};
}

function rechne(antwort, lern, heute) {
  const aus = {};
  Object.keys(STATIONEN).forEach((st, s) => {
    for (const g of ["schnee", "temp", "wind", "boeen"]) for (let n = 0; n < TAGE; n++) {
      const l = lern[`${st}|${g}|${VORLAUF[n]}`]; if (!l) continue;
      const tag = new Date(Date.parse(heute + "T00:00Z") + n * 24 * H).toISOString().slice(0, 10);
      let summe = 0, gew = 0, anzahl = 0, roh = 0; const mod = [];
      for (const [mo, [korr, w]] of Object.entries(l.modelle)) {
        const v = tageswert(antwort[s].hourly, mo, g, tag, st);
        if (v === null) continue;
        const k = g === "temp" ? v + korr : v * korr;
        summe += k * w; gew += w; anzahl++; roh += v; mod.push([mo, +k.toFixed(1), +v.toFixed(1), +w.toFixed(3)]);
      }
      if (anzahl >= 4) aus[`${st}|${g}|${n}`] = {wert: summe / gew, anzahl, roh: roh / anzahl, mod, ...spanne(summe / gew, l, g, mod.map(m => m[1]))};
    }
  });
  return aus;
}
// Stundenverlauf eines Gebiets ab heute 0 Uhr MEZ, mit denselben Korrekturen und Gewichten. davor: stattdessen so viele Stunden vor heute
function stunden(antwort, lern, heute, gebiet, davor = 0) {
  const {haupt, schnee} = GEBIETE[gebiet], st = Object.keys(STATIONEN), a = antwort[st.indexOf(haupt)].hourly, b = antwort[st.indexOf(schnee)].hourly;
  const start = Date.parse(heute + "T00:00Z") - H, i0 = Math.round((start - Date.parse(a.time[0] + "Z")) / H), aus = [];
  for (let i = -davor; i < (davor ? 0 : TAGE * 24); i++) {
    const v = VORLAUF[Math.max(0, Math.floor(i / 24))], k = i0 + i, hol = (h, g, mo) => h[VAR[g] + "_" + mo]?.[k] ?? null;
    const misch = (g) => {
      let s = 0, w = 0;
      for (const [mo, [korr, gew]] of Object.entries(lern[`${haupt}|${g}|${v}`].modelle)) {
        const x = hol(a, g, mo); if (x !== null) { s += (g === "temp" ? x + korr : x * korr) * gew; w += gew; }
      }
      return w ? s / w : null;
    };
    let n = 0, ts = 0, nass = 0, cm = 0, mm = 0, wolken = 0, nw = 0, x = 0, y = 0;
    for (const [mo, [korr]] of Object.entries(lern[`${schnee}|schnee|${v}`].modelle)) {
      const p = hol(b, "regen", mo), t = hol(b, "temp", mo), c = hol(a, "wolken", mo), d = hol(a, "richtung", mo), f = hol(a, "wind", mo);
      if (p !== null && t !== null) { n++; if (p >= .1) nass++; mm += p; ts += t; cm += p * korr * schneeteil(schnee, t); }
      if (c !== null) { wolken += c; nw++; }
      if (d !== null && f !== null) { x += f * Math.sin(d * Math.PI / 180); y += f * Math.cos(d * Math.PI / 180); }
    }
    const wind = misch("wind"), boe = misch("boeen"), [r0, r1, r2] = REGEN[v], chance = n ? 1 / (1 + Math.exp(-(r0 + r1 * nass / n + r2 * Math.log(mm / n + .05)))) : 0;
    aus.push({ms: start + i * H, temp: misch("temp"), wind, boeen: boe === null ? null : Math.max(boe, wind), chance, nass: chance >= (v === 5 ? .3 : .4) ? 1 : 0,
      ts: n ? ts / n : null, cm: n ? cm / n : 0, mm: n ? mm / n : 0, wolken: nw ? wolken / nw : 50, richtung: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360});
  }
  return aus;
}

// Sonnenhöhe in Grad für das Stubaital (Näherung, auf etwa 1 Grad genau)
function sonnenhoehe(ms) {
  const tag = ms / 864e5 - 10957.5, r = Math.PI / 180, L = 280.46 + .9856474 * tag, g = (357.528 + .9856003 * tag) * r;
  const lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, eps = 23.439 * r, dek = Math.asin(Math.sin(eps) * Math.sin(lam));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), stw = (280.46062 + 360.98564737 * tag + 11.3) * r - ra;
  return Math.asin(Math.sin(47.1 * r) * Math.sin(dek) + Math.cos(47.1 * r) * Math.cos(dek) * Math.cos(stw)) / r;
}
if (typeof module !== "undefined") module.exports = {aehnliche, schneeteil, adresse, rechne, stunden, sonnenhoehe};
