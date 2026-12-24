// Gleiche Rechnung wie vorhersage.py im Wetter-Tool: Modelle korrigieren, mischen, Bereich bestimmen.
const STATIONEN = {FSEE1: [47.1377, 11.2961, 2230], FSEE2: [47.1544, 11.3032, 1645], NELF1: [47.0827, 11.3135, 2440],
  GGAL2: [47.0523, 11.3355, 2180], NSGE2: [46.9948, 11.1198, 2620], NSGS1: [46.9772, 11.1109, 3160]};
const VAR = {temp: "temperature_2m", wind: "wind_speed_10m", boeen: "wind_gusts_10m", regen: "precipitation"};
const H = 36e5;

function adresse(lern) {
  const modelle = [...new Set(Object.values(lern).flatMap(l => Object.keys(l.modelle)))], s = Object.values(STATIONEN);
  return "https://api.open-meteo.com/v1/forecast?latitude=" + s.map(x => x[0]) + "&longitude=" + s.map(x => x[1]) + "&elevation=" + s.map(x => x[2]) +
    "&hourly=" + Object.values(VAR) + "&models=" + modelle + "&wind_speed_unit=ms&timezone=UTC&past_days=2&forecast_days=5";
}

// h: Stundenwerte einer Station, tag: "2026-12-24". Alle Uhrzeiten in MEZ (UTC+1), wie beim Lernen.
function tageswert(h, modell, groesse, tag) {
  const start = Date.parse(tag + "T00:00Z") - H, i0 = Math.round((start - Date.parse(h.time[0] + "Z")) / H);
  const reihe = (v, von, bis) => { const r = h[VAR[v] + "_" + modell]; return r ? Array.from({length: bis - von}, (_, i) => r[i0 + von + i] ?? null) : [null]; };
  if (groesse === "schnee") {  // 24 Stunden bis 7 Uhr, Niederschlag zählt bis +1 °C als Schnee
    const p = reihe("regen", -16, 8), t = reihe("temp", -16, 8);
    if (p.includes(null) || t.includes(null)) return null;
    return p.reduce((s, x, i) => s + (t[i] <= 1 ? x : 0), 0);
  }
  const w = reihe(groesse, 8, 16);
  if (w.includes(null)) return null;
  return groesse === "boeen" ? Math.max(...w) : w.reduce((a, b) => a + b) / 8;
}

function perzentil(x, p) {
  const s = [...x].sort((a, b) => a - b), k = (s.length - 1) * p, u = Math.floor(k);
  return s[u] + (k - u) * ((s[u + 1] ?? s[u]) - s[u]);
}

function spanne(wert, l, groesse) {
  let i = l.f.map((f, k) => [Math.abs(f - wert), k]).sort((a, b) => a[0] - b[0]).slice(0, 60).map(x => x[1]);
  const aehnlich = i => i.map(k => groesse === "temp" ? l.m[k] + wert - l.f[k] : wert >= 3 ? l.m[k] * wert / Math.max(l.f[k], 1) : l.m[k]);
  const a = aehnlich(i), ab10 = a.filter(x => x >= 10).length / a.length;
  if (groesse !== "temp" && wert >= 3) i = i.slice(0, Math.max(20, i.filter(k => l.f[k] >= wert / 2).length));
  const x = aehnlich(i);
  return {von: perzentil(x, .1), bis: perzentil(x, .9), ab10};
}

function rechne(antwort, lern, heute) {
  const aus = {};
  Object.keys(STATIONEN).forEach((st, s) => {
    for (const g of ["schnee", "temp", "wind", "boeen"]) for (let n = 0; n < 4; n++) {
      const l = lern[`${st}|${g}|${Math.max(n, 1)}`]; if (!l) continue;
      const tag = new Date(Date.parse(heute + "T00:00Z") + n * 24 * H).toISOString().slice(0, 10);
      let summe = 0, gew = 0, anzahl = 0;
      for (const [mo, [korr, w]] of Object.entries(l.modelle)) {
        const v = tageswert(antwort[s].hourly, mo, g, tag);
        if (v === null) continue;
        summe += (g === "temp" ? v + korr : v * korr) * w; gew += w; anzahl++;
      }
      if (anzahl >= 4) aus[`${st}|${g}|${n}`] = {wert: summe / gew, anzahl, ...spanne(summe / gew, l, g)};
    }
  });
  return aus;
}
if (typeof module !== "undefined") module.exports = {adresse, rechne};
