// Zusatzteile: Begründung einer Vorhersage und die Bluebird-Feier.
const NAMEN = {dmi_harmonie_arome_europe: "Dänemark", ecmwf_aifs025_single: "Europa (KI)", ecmwf_ifs: "Europa fein", ecmwf_ifs025: "Europa", gem_global: "Kanada", gfs_global: "USA", icon_d2: "Deutschland fein", icon_eu: "Deutschland Europa", icon_global: "Deutschland global",
  italia_meteo_arpae_icon_2i: "Italien", knmi_harmonie_arome_europe: "Niederlande", meteofrance_arome_france: "Frankreich fein", meteofrance_arpege_europe: "Frankreich", meteoswiss_icon_ch2: "Schweiz", ukmo_global_deterministic_10km: "Großbritannien"};
const LAGE = "https://api.open-meteo.com/v1/forecast?latitude=47.07&longitude=11.28&hourly=pressure_msl,wind_speed_700hPa,wind_direction_700hPa,relative_humidity_700hPa,freezing_level_height&models=icon_seamless&wind_speed_unit=kmh&timezone=UTC&past_days=1&forecast_days=7";
function lageKurz(d, heute) {
  const h = d.hourly, i = Math.round((Date.parse(heute + "T00:00Z") - 36e5 - Date.parse(h.time[0] + "Z")) / 36e5), n = k => h[k].slice(i, i + TAGE * 24);
  return {p: n("pressure_msl"), w: n("wind_speed_700hPa"), r: n("wind_direction_700hPa"), f: n("relative_humidity_700hPa"), n: n("freezing_level_height")};
}
const schnitt = l => { const x = l.filter(y => y != null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };

// von/bis: Stunden ab heute 0 Uhr, nass: gibt es Niederschlag?
function wetterlage(l, von, bis, nass) {
  if (!l) return null;
  const t = k => l[k].slice(von, bis), w = t("w"), r = t("r"), f = schnitt(t("f")), p = schnitt(t("p")), nullgrad = schnitt(t("n"));
  if (f == null || p == null || !w.some(x => x != null)) return null;
  let x = 0, y = 0; w.forEach((v, i) => { if (v != null && r[i] != null) { x += v * Math.sin(r[i] * Math.PI / 180); y += v * Math.cos(r[i] * Math.PI / 180); } });
  const aus = (Math.atan2(x, y) * 180 / Math.PI + 360) % 360, v = schnitt(w), wort = ["Nord", "Nordost", "Ost", "Südost", "Süd", "Südwest", "West", "Nordwest"][Math.round(aus / 45) % 8];
  let text;
  if (nass) text = aus >= 285 || aus <= 45 ? `Feuchte Luft kommt aus ${wort} und staut sich an den Alpen.` : aus >= 135 && aus <= 235 ? `Feuchte Luft kommt aus ${wort} über den Alpenhauptkamm.` : `Mit Wind aus ${wort} zieht feuchte Luft durch.`;
  else if (aus >= 135 && aus <= 225 && v >= 40) text = "Kräftiger Südwind in der Höhe. Das kann Föhn bringen.";
  else if (p >= 1024) text = `Ein Hoch sorgt für ruhiges Wetter${f < 55 ? " und trockene Luft" : ""}.`;
  else if (f < 50) text = `Die Luft in der Höhe ist trocken, es kommt aus ${wort} wenig nach.`;
  else text = `Es kommt aus ${wort} etwas feuchte Luft, aber zu wenig für viel Niederschlag.`;
  return {text, nullgrad};
}

function punkte(mod, wert, einheit, f) {
  const w = mod.map(m => m[1]), a = Math.min(...w, wert), b = Math.max(...w, wert), lo = einheit === "cm" ? 0 : a - 1, hi = Math.max(b, lo + 1), X = v => 12 + (v - lo) / (hi - lo) * 276;
  return `<svg class="punkte" viewBox="0 0 300 62" role="img" aria-label="Modelle von ${f(a)} bis ${f(b)} ${einheit}, App ${f(wert)} ${einheit}"><path d="M8 38h284" class="achse"/>${w.map(v => `<circle cx="${X(v).toFixed(1)}" cy="38" r="5"/>`).join("")}
  <path class="ich" d="M${X(wert).toFixed(1)} 27v22"/><text class="fett" x="${Math.min(262, Math.max(38, X(wert)))}" y="18" text-anchor="middle">App: ${f(wert)} ${einheit}</text></svg>`;
}

// Ist Tag n ein Bluebird-Tag? Viel frischer Schnee der letzten zwei Tage, dann Sonne und wenig Wind.
function bluebird(stand, gebiet, n) {
  const st = GEBIETE[gebiet].schnee, w = k => stand.werte[`${st}|schnee|${k}`]?.wert ?? 0, tag = stand.stunden[gebiet].slice(n * 24 + 9, n * 24 + 16);
  const cm = n ? Math.round(w(n)) + Math.round(w(n - 1)) : Math.max(w(0), stand.mess?.[st]?.HSD48 ?? 0);
  return cm >= 20 && tag.length === 7 && schnitt(tag.map(s => s.wolken)) < 50 && !tag.some(s => s.nass) && Math.max(...tag.map(s => s.boeen ?? 0)) * 3.6 < 60 ? cm : 0;
}

function feier(wo, wann, cm, ruhig, danach) {
  document.getElementById("feier")?.remove();
  const d = document.createElement("dialog"); d.id = "feier"; d.setAttribute("aria-label", "Bluebird-Tag");
  d.innerHTML = `<div class="strahlen"></div><div class="scheibe"></div><svg class="fberge" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 200V96l34-40 22 26 40-62 38 54 26-24 44 66 38-58 30 34 42-72 36 50 50-20v150z" fill="#cfe2f6"/><path d="M96 20l38 54-20 30-14-34zM314 20l36 50-22 34-10-36zM204 116l38-58 30 34-30 10z" fill="#9fc0e4"/><path d="M0 146q110-44 210-6t190-8v68H0z" fill="#fff"/></svg>
   <canvas></canvas><svg class="flug" viewBox="-90 -150 180 170" aria-hidden="true">${FAHRER}</svg>
   <div class="ftext"><p class="gross2">${[..."Bluebird!"].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</p><p class="wann2">${wann}, ${wo}</p><p class="zahl">${cm} cm</p><p>frisch in zwei Tagen, und dann kommt die Sonne.</p></div>
   <div class="funten"><p>Nach so viel Neuschnee ist die Lawinengefahr oft hoch.</p><a href="https://lawinen.report/">Lagebericht lesen</a><button id="fzu">Geil, passt!</button></div>`;
  d.tabIndex = -1; document.body.append(d); d.showModal(); d.focus();
  const c = d.querySelector("canvas"), g = c.getContext("2d"), p = Math.min(2, devicePixelRatio || 1), B = d.clientWidth, Hh = d.clientHeight; c.width = B * p; c.height = Hh * p; g.scale(p, p);
  let teile = [], lauf = 0, start = 0, wurf = 0; const farben = ["#fff", "#fff", "#ffd34d", "#ffb020", "#5fd3c9", "#e8f4ff"];
  const stoss = (x, y, n, kraft, weiss) => { for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), v = kraft * (.3 + Math.random()); teile.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.25, r: weiss ? 3 + Math.random() * 9 : 3 + Math.random() * 4, f: weiss ? "#fff" : farben[i % 6], d: Math.random() * 6, w: (Math.random() - .5) * .3, l: 1, weiss}); } };
  const mal = t => {
    start ||= t; const s = t - start; g.clearRect(0, 0, B, Hh);
    if (wurf === 0 && s > 1500) { wurf = 1; stoss(B / 2, Hh * .72, 150, 11, true); stoss(B / 2, Hh * .7, 90, 14); }
    if (wurf > 0 && wurf < 6 && s > 1700 + wurf * 550) { wurf++; stoss(wurf % 2 ? B * .08 : B * .92, Hh * .75, 46, 15); }
    for (const q of teile) { q.x += q.vx; q.y += q.vy; q.vy += q.weiss ? .16 : .24; q.vx *= .985; q.d += q.w; q.l -= q.weiss ? .014 : .0055;
      if (q.l <= 0) continue; g.globalAlpha = Math.min(1, q.l * 1.6) * (q.weiss ? .85 : 1); g.fillStyle = q.f; g.save(); g.translate(q.x, q.y); g.rotate(q.d); g.beginPath(); if (q.weiss) g.arc(0, 0, q.r, 0, 7); else g.rect(-q.r, -q.r / 2, q.r * 2, q.r); g.fill(); g.restore(); }
    teile = teile.filter(q => q.l > 0 && q.y < Hh + 30); if (d.open && (s < 6000 || teile.length)) lauf = requestAnimationFrame(mal);
  };
  if (!ruhig) lauf = requestAnimationFrame(mal);
  d.addEventListener("close", () => { cancelAnimationFrame(lauf); d.remove(); danach?.(); });
  d.querySelector("#fzu").onclick = () => d.close();
}
