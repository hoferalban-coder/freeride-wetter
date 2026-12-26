// Gemessene Werte der letzten drei Tage vom Lawinenwarndienst Tirol (stündliches Archiv), damit Sturm und Wärme der Tage davor zählen
const Verlauf = (() => {
  const H = 36e5, KEY = "freeride-verlauf-1", WER = /^(FSEE1|FSEE2|NELF1|GGAL2|NSGE2|NSGS1)$/, rund = (x, k = 1) => x == null ? null : Math.round(x * 10 ** k) / 10 ** k;
  const name = ms => { const d = new Date(ms).toISOString(); return `${d.slice(0, 10)}_${d.slice(11, 13)}-00`; };
  let daten = null; try { daten = JSON.parse(localStorage.getItem(KEY)); } catch {} daten ??= {};
  // daten[volle Stunde in ms] = {Station: [Temperatur, Wind m/s, Böe m/s, Schneehöhe]}
  const kurz = d => Object.fromEntries(d.features.map(f => f.properties).filter(p => WER.test(p["LWD-Nummer"])).map(p => [p["LWD-Nummer"], [rund(p.LT), rund(p.WG / 3.6 || (p.WG === 0 ? 0 : null)), rund(p.WG_BOE / 3.6 || (p.WG_BOE === 0 ? 0 : null)), rund(p.HS)]]));
  let lauf = null;
  // stunden: welche Zeitpunkte gebraucht werden. Was schon da ist, wird nicht nochmal geladen
  async function hole(zeiten) {
    const fehlt = zeiten.filter(t => !daten[t]); const einer = async () => { while (fehlt.length) { const t = fehlt.shift(); try { const r = await fetch(`https://static.avalanche.report/weather_stations/${name(t)}_stations.geojson`, {signal: AbortSignal.timeout(15000)}); if (r.ok) daten[t] = kurz(await r.json()); } catch {} } };
    if (fehlt.length) { await Promise.all([1, 2, 3, 4, 5].map(einer)); const alt = Date.now() - 100 * H; for (const k in daten) if (+k < alt) delete daten[k]; try { localStorage.setItem(KEY, JSON.stringify(daten)); } catch {} } return daten;
  }
  // Alle drei Stunden über 72 Stunden: genug, um einen Sturm sicher zu sehen
  const drei = () => lauf ??= (async () => { const j = Math.floor((Date.now() - .5 * H) / H) * H, l = [j]; for (let t = Math.floor(j / (3 * H)) * 3 * H; t > j - 73 * H; t -= 3 * H) if (t !== j) l.push(t); await hole(l); return daten; })().finally(() => { lauf = null; });
  const bei = (st, ms, spiel = 1.6 * H) => { let best = null, b = spiel; for (const k in daten) { const d = Math.abs(+k - ms), w = daten[k][st]; if (d <= b && w && w[0] != null) { b = d; best = w; } } return best; };
  const reihe = (st, von, bis) => Object.keys(daten).map(Number).filter(k => k >= von && k <= bis && daten[k][st]).sort((a, b) => a - b).map(k => [k, ...daten[k][st]]);
  return {drei, hole, bei, reihe};
})();
if (typeof module !== "undefined") module.exports = {Verlauf};
