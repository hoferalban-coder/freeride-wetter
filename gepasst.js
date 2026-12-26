// Hat es gestern gepasst? Vorhersage vom Tag davor (Open-Meteo, frühere Modellläufe) gegen die Messung vom Lawinenwarndienst
const Gepasst = (() => {
  const $ = i => document.getElementById(i), H = 36e5, NAME = "freeride-gepasst-2", GR = {temp: ["Temperatur", "°C", 1, 2, "Schnitt 8 bis 16 Uhr"], wind: ["Wind", "km/h", 3.6, 10, "Schnitt 8 bis 16 Uhr"], boeen: ["Böen", "km/h", 3.6, 15, "stärkste 8 bis 16 Uhr"], schnee: ["Neuschnee", "cm", 1, 5, "24 h bis 7 Uhr früh"]};
  const datum = ms => new Date(ms).toISOString().slice(0, 10), z = x => String(Math.round(x) || 0).replace("-", "−"); let da = null, heute = "", orte = {}, lauf = null;
  async function hole() {
    const tag = datum(Date.parse(heute) - 864e5); try { const a = JSON.parse(localStorage.getItem(NAME)); if (a?.tag === tag) return a; } catch {}
    const lern = await (await fetch("lernwerte.json")).json(), u = adresse(lern).replace("api.open-meteo.com", "previous-runs-api.open-meteo.com").replace(/&hourly=[^&]*/, "&hourly=" + ["temperature_2m", "wind_speed_10m", "wind_gusts_10m", "precipitation"].map(x => x + "_previous_day1")).replace(/&past_days=\d+&forecast_days=\d+/, `&start_date=${datum(Date.parse(tag) - 2 * 864e5)}&end_date=${tag}`);
    const r = await fetch(u, {signal: AbortSignal.timeout(40000)}); if (!r.ok) throw new Error(r.status); const roh = await r.json(); for (const o of roh) for (const k of Object.keys(o.hourly)) if (k.includes("_previous_day1")) o.hourly[k.replace("_previous_day1", "")] = o.hourly[k];
    const v = rechne(roh, lern, tag), t0 = Date.parse(tag + "T00:00Z") - H, zeiten = [t0 + 7 * H, ...Array.from({length: 8}, (_, i) => t0 + (8 + i) * H)], d = await Verlauf.hole(zeiten), aus = {tag, w: {}};
    for (const g in orte) { if (orte[g].fremd) continue; const {haupt, schnee} = GEBIETE[g]; aus.w[g] = [];
      for (const k in GR) { const st = k === "schnee" ? schnee : haupt, p = v[`${st}|${k}|0`]; if (!p) continue; let m = null; if (k === "schnee") { const a = Verlauf.bei(st, t0 + 7 * H, H), b = Verlauf.bei(st, t0 - 17 * H, 2 * H); if (a?.[3] != null && b?.[3] != null) m = Math.max(0, a[3] - b[3]); } else { const l = zeiten.slice(1).map(t => d[t]?.[st]?.[{temp: 0, wind: 1, boeen: 2}[k]]).filter(x => x != null); if (l.length >= 6) m = k === "boeen" ? Math.max(...l) : l.reduce((a, b) => a + b) / l.length; } if (m != null) aus.w[g].push([k, p.wert, m]); } }
    if (Object.values(aus.w).some(l => l.length)) try { localStorage.setItem(NAME, JSON.stringify(aus)); } catch {} return aus;
  }
  function zeige() {
    const el = $("gepasst"), g = GEWAEHLT(), l = da?.w[g]; if (!l?.length) { el.innerHTML = ""; return; } const gut = l.filter(([k, v, m]) => Math.abs(v - m) * GR[k][2] <= GR[k][3]).length;
    el.innerHTML = `<h2>Hat es gestern gepasst?</h2><div class="vkarte"><p><b>${gut === l.length ? "Ja, alles." : gut === 0 ? "Nein, gar nicht." : `${gut} von ${l.length} Werten.`}</b> So lag die Vorhersage vom Tag davor neben der Messung.</p><table><tr><th></th><th>Vorhersage</th><th>Gemessen</th><th></th></tr>${l.map(([k, v, m]) => { const [n, e, f, tol, was] = GR[k], ok = Math.abs(v - m) * f <= tol; return `<tr><td>${n}<small>${was}</small></td><td>${z(v * f)}</td><td>${z(m * f)} ${e}</td><td class="${ok ? "ja" : "nein"}">${ok ? "passt" : v > m ? "zu hoch" : "zu tief"}</td></tr>`; }).join("")}</table><p class="klein">Passt heißt: höchstens 2 °C, 10 km/h Wind, 15 km/h Böen oder 5 cm daneben. Beim Neuschnee zählt, um wie viel die Schneehöhe gewachsen ist. Wind und Setzen drücken sie.</p></div>`;
  }
  let GEWAEHLT = () => { try { return JSON.parse(localStorage.getItem("freeride-wetter-3-gebiet")) ?? "schlick"; } catch { return "schlick"; } };
  // Erst laden, wenn man hinscrollt
  function neu(h, o) { orte = o; if (h !== heute) { heute = h; da = null; } const el = $("gepasst"); if (da || lauf) return; const los = () => { lauf ??= hole().then(x => { da = x; zeige(); }).catch(x => console.warn(x)).finally(() => { lauf = null; }); }; if (!("IntersectionObserver" in window)) return los(); neu.b?.disconnect(); neu.b = new IntersectionObserver(e => { if (e[0].isIntersecting) { neu.b.disconnect(); los(); } }, {rootMargin: "900px"}); neu.b.observe(el); }
  return {neu, zeige};
})();
