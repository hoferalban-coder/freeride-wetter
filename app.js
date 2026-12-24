{
const $ = i => document.getElementById(i), SPEICHER = "freeride-wetter-3", ruhig = matchMedia("(prefers-reduced-motion:reduce)").matches;
const MESS = "https://static.avalanche.report/weather_stations/stations.geojson";
const ORTE = {
  schlick: {name: "Schlick", ort: "Sennjoch, 2230 m", schnee: "Schlicker Alm, 1645 m", hoehen: [["FSEE2", "Schlicker Alm, 1645 m"]]},
  elfer: {name: "Elfer", ort: "Elferspitze, 2440 m", schnee: "Gallreideschrofen, 2180 m", hoehen: [["GGAL2", "Gallreideschrofen, 2180 m"], ["NELF2", "Elferspitze, stark vom Wind verblasen"]]},
  gletscher: {name: "Gletscher", ort: "Eissee, 2620 m", schnee: "Eissee, 2620 m", hoehen: [["NSGE2", "Eissee, 2620 m"], ["NDAU2", "Daunferner"]], oben: ["NSGS1", "Schaufeljoch, 3160 m"]}};
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const merke = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch {} };
const heute = () => new Date().toLocaleDateString("sv", {timeZone: "Europe/Vienna"});
const uhr = (ms, o = {hour: "2-digit", minute: "2-digit"}) => new Date(ms).toLocaleString("de-AT", {timeZone: "Europe/Vienna", ...o});
const z = (x, m = 1) => x == null ? "–" : String(Math.round(x * m) || 0).replace("-", "−"), kmh = x => z(x, 3.6);
const cm1 = x => x < .05 ? "0" : x < 9.95 ? x.toFixed(1).replace(".", ",") : z(x);
let stand = lies(SPEICHER), gebiet = lies(SPEICHER + "-gebiet"), tag = 0, stunde = null, laeuft = false, fehler = "", offen = {schnee: true};
if (!ORTE[gebiet]) gebiet = "schlick";

const versatz = () => { const n = stand ? Math.round((Date.parse(heute()) - Date.parse(stand.heute)) / 864e5) : 0; return n > 0 && n < TAGE ? n : 0; };
const veraltet = () => stand && (Date.now() - stand.zeit > 12 * H || stand.heute !== heute());
function art(s) {
  const nacht = sonnenhoehe(s.ms) < -1 ? "-n" : "";
  if (s.nass) return s.temp > 1 ? "regen" : s.cm >= 1.5 ? "schnee-stark" : "schnee";
  return s.wolken < 25 ? "klar" + nacht : s.wolken < 70 ? "teils" + nacht : "wolkig";
}
const WORT = {klar: "Sonnig", "klar-n": "Klare Nacht", teils: "Teils bewölkt", "teils-n": "Teils bewölkt", wolkig: "Bewölkt", schnee: "Schneefall", "schnee-stark": "Starker Schneefall", regen: "Regen"};
function tagesart(l) {
  const t = l.slice(8, 17), m = k => t.reduce((a, s) => a + s[k], 0) / t.length, nass = t.filter(s => s.nass).length >= 4;
  return art({ms: t[4].ms, nass, temp: m("temp"), cm: m("cm"), wolken: m("wolken")});
}
const wert = (st, g, n) => stand.werte[`${st}|${g}|${n}`];
const tagesstunden = n => stand.stunden[gebiet].slice(n * 24, n * 24 + 24);
const mess = st => { const m = stand.mess?.[st]; return m && Date.now() - m.ms < 24 * H ? m : null; };
const wtag = (n, o) => new Date(Date.parse(stand.heute + "T12:00Z") + n * 864e5).toLocaleDateString("de-AT", {timeZone: "UTC", ...o});

function spruch(n, s, morgen, boe, istNacht) {
  const cm = morgen?.wert ?? 0;
  if (cm >= 15 && boe >= 60) return `Viel Schnee, viel Wind: ${kmh(boe / 3.6)} km/h Böen. Lagebericht lesen!`;
  if (cm >= 25) return "Da kommt richtig was runter!";
  if (cm >= 10) return "Schaut nach Powder aus.";
  if (boe >= 70) return `Oben pfeift's gscheid: Böen bis ${kmh(boe / 3.6)} km/h.`;
  if (s.nass) return s.temp > 1 ? "Regen. Heut wird's nass." : "Es schneit ein bissl.";
  if (istNacht) return "Stirnlampe an, Ski sind gwachselt.";
  if (s.wolken < 25) return cm >= 3 ? "Bissl Neuschnee und Sonne. Schön!" : "Blauer Himmel, wenig Neues.";
  return cm >= 3 ? "Ein bissl Neuschnee geht sich aus." : "Kein Neuschnee in Sicht.";
}

function zeige() {
  $("gebiete").innerHTML = Object.entries(ORTE).map(([k, o]) => `<button data-g="${k}" aria-pressed="${k === gebiet}">${o.name}</button>`).join("");
  const s = $("stand"), alt = veraltet();
  s.className = !laeuft && (fehler || alt) ? "alt" : "";
  s.innerHTML = `<span>${stand ? "Stand " + uhr(stand.zeit, {weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}) : ""}${laeuft ? (stand ? ", lädt neu …" : "Lade Wettermodelle …") : fehler ? (stand ? ". " : "") + fehler : alt ? ", veraltet" : ""}</span><button id="neu">Neu laden</button>`;
  if (!stand) return zeigeSzene(null);
  const v = versatz(), o = ORTE[gebiet], {haupt, schnee} = GEBIETE[gebiet]; if (tag < v || tag >= TAGE) tag = v;
  const l = tagesstunden(tag), jetztI = Math.floor((Date.now() - l[0].ms) / H), istHeute = tag === v && jetztI >= 0 && jetztI < 24;
  const ab = istHeute ? jetztI : 0, i = stunde ?? (istHeute ? jetztI : 12), h = l[i], a = art(h), live = stunde === null && istHeute ? mess(haupt) : null, frisch = live && Date.now() - live.ms < 2 * H && live.LT != null;
  const lt = l.map(x => x.temp).filter(x => x != null), boeen = l.slice(8, 17).map(x => x.boeen * 3.6), boe = Math.max(...boeen);
  // Heute zählt nach 7 Uhr der Schnee bis morgen früh, sonst der Schnee bis zum gewählten Morgen
  const n7 = istHeute && jetztI >= 7 && tag + 1 < TAGE ? tag + 1 : tag, neu = wert(schnee, "schnee", n7), bis = `bis ${wtag(n7, {weekday: "short"})} 7 Uhr`;

  $("jetzt").innerHTML = `<div><div class="wann">${stunde === null && istHeute ? "Jetzt" : (istHeute ? "Heute" : wtag(tag, {weekday: "long"})) + ", " + uhr(h.ms)}</div><div class="gross"><b>${z(frisch ? live.LT : h.temp)}°</b>${symbol(a)}</div><small>${o.ort}${frisch ? `<br>gemessen um ${uhr(live.ms)}` : ""}</small></div>
    <div class="rechts"><b>${WORT[a]}</b>Neuschnee ${neu ? z(neu.wert) + " cm" : "–"}<small>${bis}</small>Böen ${kmh(h.boeen)} km/h</div>`;
  const st = $("stunden"), weg = st.scrollLeft, schl = gebiet + tag;
  st.innerHTML = l.slice(ab).map((x, k) => `<button data-h="${k + ab}" aria-pressed="${k + ab === i}" aria-label="${uhr(x.ms)}, ${z(x.temp)} Grad, ${WORT[art(x)]}">${z(x.temp)}°<em>${x.chance >= .1 ? Math.round(x.chance * 10) * 10 + " %" : ""}</em>${symbol(art(x))}<small>${istHeute && k === 0 ? "Jetzt" : uhr(x.ms)}</small></button>`).join("");
  st.scrollLeft = st.dataset.s === schl ? weg : istHeute ? 0 : 7 * 58; st.dataset.s = schl;

  const tg = $("tage"), tw = tg.scrollLeft;
  tg.innerHTML = Array.from({length: TAGE - v}, (_, k) => { const n = k + v, d = tagesstunden(n), t = d.map(x => x.temp).filter(x => x != null), sn = wert(schnee, "schnee", n);
    return `<button data-t="${n}" aria-pressed="${n === tag}"${n <= 3 && bluebird(stand, gebiet, n) ? ' class="blue"' : ""}><b>${k === 0 && stand.heute <= heute() ? "Heute" : wtag(n, {weekday: "short"})}</b>${symbol(tagesart(d))}<span>${z(Math.max(...t))}°/${z(Math.min(...t))}°</span><i${sn?.wert >= .5 ? "" : ' class="null"'}>${sn ? z(sn.wert) + " cm" : "–"}</i></button>`; }).join("");
  tg.scrollLeft = tw;

  const bt = [0, 1, 2, 3].find(n => n >= v && bluebird(stand, gebiet, n));
  $("bluebird").innerHTML = bt === undefined ? "" : `<button data-b="${bt}"><span><b>Bluebird ${bt === v ? "heute" : "am " + wtag(bt, {weekday: "long"})}!</b>${z(bluebird(stand, gebiet, bt))} cm frisch in zwei Tagen, dann Sonne</span><i>Feiern</i></button>`;
  const bd = `<button data-film="1" style="background-image:url(berg/${gebiet}-bild.webp)"><span><b>Skitag in 3D</b>${{schlick: "Ein ganzer Tag am Sennjoch", elfer: "Ein ganzer Tag am Elfer", gletscher: "Ein ganzer Tag am Gletscher"}[gebiet]} in einer Minute</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></i></button>`; if ($("tag3d").dataset.g !== gebiet) { $("tag3d").innerHTML = bd; $("tag3d").dataset.g = gebiet; }
  const bereich = (w, f, e) => w ? `${f(w.von)} bis ${f(w.bis)} ${e}` : "–", ti = wert(haupt, "temp", tag), wi = wert(haupt, "wind", tag), bo = wert(haupt, "boeen", tag);
  const sab = Math.max(0, n7 * 24 - 16, v * 24 + (istHeute ? jetztI : 0)), voll = n7 ? stand.stunden[gebiet].slice(n7 * 24 - 16, n7 * 24 + 8).reduce((x, y) => x + y.cm, 0) : 0,
    mal = voll > .5 && neu ? neu.wert / voll : 1, fenster = stand.stunden[gebiet].slice(sab, n7 * 24 + 8).map(x => ({ms: x.ms, cm: x.cm * mal})), max = Math.max(2, ...fenster.map(x => x.cm)), sp = l.slice(ab).map(x => [x, uhr(x.ms, {hour: "2-digit"})]);
  const oben = (g, f, e) => { const w = o.oben && wert(o.oben[0], g, tag); return w ? `<p>${o.oben[1]}: <b>${f(w.wert)} ${e}</b> (${f(w.von)} bis ${f(w.bis)})</p>` : ""; };
  const weit = tag >= 4 ? `<p class="klein">So weit voraus ist das nur eine grobe Tendenz.</p>` : "";
  const hm = o.hoehen.map(([k, n]) => [n, mess(k)]), h0 = hm[0][1];
  const zeile = (k, sym, name, w, drin) => `<details data-k="${k}"${offen[k] ? " open" : ""}><summary><span class="sym"><svg viewBox="0 0 24 24" aria-hidden="true">${sym}</svg></span><span class="name">${name} <span>· ${w}</span></span></summary><div class="drin">${drin}</div></details>`;
  $("zeilen").innerHTML =
    zeile("schnee", '<path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>', "Neuschnee", neu ? `${z(neu.wert)} cm ${bis}` : "–",
      `<p>8 von 10: <b>${bereich(neu, z, "cm")}</b>. Chance auf 10 cm: <b>${neu ? (neu.ab10 > .6 ? "über 60" : Math.round(neu.ab10 * 20) * 5) + " %" : "–"}</b></p>${weit}
       <p class="klein">${o.schnee}. So fällt er ${istHeute && n7 > tag ? "ab jetzt" : "in den 24 Stunden davor"}, in cm je Stunde:</p>
       <div class="leiste">${fenster.map(x => [x, uhr(x.ms, {hour: "2-digit"})]).map(([x, u]) => `<div class="sp"><small class="b">${cm1(x.cm)}</small><div class="saeule"><i style="height:${x.cm < .05 ? 0 : Math.max(3, x.cm / max * 58)}px"></i></div><small>${u}</small></div>`).join("")}</div>`) +
    zeile("hoehe", '<path d="M3 20h18M5 20c0-5 3-7 7-7s7 2 7 7M12 3v7M9.500 7.500L12 10l2.500-2.500"/>', "Schneehöhe", h0?.HS != null ? z(h0.HS) + " cm gemessen" : "keine Messung",
      hm.map(([n, m]) => `<div class="mess"><div>${n}<small>${m?.HS != null ? `Messung ${uhr(m.ms, {weekday: "short", hour: "2-digit", minute: "2-digit"})}` : "Gerade keine aktuelle Messung"}</small></div>${m?.HS != null ? `<div style="text-align:right"><b>${z(m.HS)} cm</b>${m.HSD24 != null ? `<small${m.HSD24 >= .5 ? ' class="auf"' : ""}>${m.HSD24 >= .5 ? "+" : ""}${z(m.HSD24)} cm in 24 h</small>` : ""}</div>` : ""}</div>`).join("") + `<p class="klein">So viel Schnee liegt dort jetzt am Messfeld. Im Gelände kann es deutlich mehr oder weniger sein.</p>`) +
    zeile("wind", '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2"/>', "Wind", wi ? `${kmh(wi.wert)} km/h, Böen ${kmh(bo?.wert)}` : "–",
      `<p>8 von 10: Wind <b>${bereich(wi, kmh, "km/h")}</b>, Böen <b>${bereich(bo, kmh, "km/h")}</b></p>${oben("boeen", kmh, "km/h Böen")}${weit}
       <p class="klein">${o.ort}, 8 bis 16 Uhr. Unten je Stunde: Wind, Richtung, Böen in km/h.</p>
       <div class="leiste">${sp.map(([x, u]) => `<div class="sp">${kmh(x.wind)}<svg class="pfeil" viewBox="0 0 20 20" style="transform:rotate(${Math.round(x.richtung + 180)}deg)" aria-hidden="true"><path d="M10 1l6 17-6-4-6 4z"/></svg><small class="b">${kmh(x.boeen)}</small><small>${u}</small></div>`).join("")}</div>`) +
    zeile("temp", '<path d="M14 14.500V5a2 2 0 1 0-4 0v9.500a4 4 0 1 0 4 0zM12 9v8"/>', "Temperatur", `${z(Math.max(...lt))}° / ${z(Math.min(...lt))}°`,
      `<p>${o.ort}, 8 bis 16 Uhr im Mittel: <b>${ti ? z(ti.wert) : "–"} °C</b>. 8 von 10: ${bereich(ti, z, "°C")}</p>${oben("temp", z, "°C")}${weit}`);
  zeigeSzene(h, a, live, neu, boe);
}

const karte = new Wetterkarte($("karte"), {ruhig}); let kLaedt = false, kSichtbar = false;
// Die Karte lädt erst, wenn man zu ihr scrollt, und höchstens alle 2 Stunden neu
async function ladeKarte() {
  if (kLaedt || !kSichtbar) return; kLaedt = true;
  const alt = lies(SPEICHER + "-karte"), brauchbar = alt && Date.now() - alt.ms < 40 * H, los = d => karte.setze(d, stand?.lage, stand?.heute ?? heute());
  if (brauchbar && !karte.daten) los(alt);
  if (!brauchbar || Date.now() - alt.geladen > 2 * H) try {
    const r = await fetch(karteAdresse(), {signal: AbortSignal.timeout(40000)}); if (!r.ok) throw new Error(r.status);
    const d = karteKurz(await r.json()); merke(SPEICHER + "-karte", d); if (!karte.lauf) los(d);
  } catch (x) { console.warn(x); karte.meldung("Karte konnte nicht geladen werden"); }
  kLaedt = false;
}
new IntersectionObserver(e => { kSichtbar = e[0].isIntersecting; if (kSichtbar) ladeKarte(); else karte.stopp(); }, {rootMargin: "150px"}).observe($("karte"));
let szeneVon = "", figurArt = "", flocken = {menge: 0, wind: 0};
function zeigeSzene(h, a, live, neu, boe) {
  karte.ort(gebiet, ORTE[gebiet].name);
  if (szeneVon !== gebiet) { $("szene").innerHTML = szene(gebiet); szeneVon = gebiet; figurArt = ""; }
  const k = $("kopf");
  if (!h) { k.className = "wolkig"; return figur("steht"); }
  const hoch = sonnenhoehe(h.ms), nacht = hoch < -5, basis = a.startsWith("schnee") || a === "regen" ? "schnee" : a.startsWith("klar") || a.startsWith("teils") ? "klar" : "wolkig";
  k.className = nacht ? "nacht " + basis : hoch < 5 && basis === "klar" ? "daemmer klar" : basis + "";
  if (a.startsWith("teils")) k.classList.add("teils");
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(k).getPropertyValue("--h1").trim();
  const std = ((h.ms / H + 1) % 24 + 24) % 24, x = 40 + (std - 7) / 10 * 320;
  $("sonne").setAttribute("transform", `translate(${Math.min(320, Math.max(80, x))} ${Math.max(40, 96 - hoch * 3)})`); $("sonne").style.opacity = hoch > -5 ? 1 : 0;
  $("spruch").innerHTML = `${bluebird(stand, gebiet, tag) && !nacht && stunde === null ? "Bluebird! Frischer Schnee und Sonne." : spruch(tag, h, neu, boe, nacht)}<u>Warum?</u>`;
  figur((boe >= 70 && (neu?.wert ?? 0) < 5) || (basis === "wolkig" && (neu?.wert ?? 0) < 3) ? "steht" : "faehrt");
  flocken = {menge: basis === "schnee" && a !== "regen" ? Math.min(150, 45 + h.cm * 45) : 0, wind: Math.sin((h.richtung + 180) * Math.PI / 180) * Math.min(4, (h.wind ?? 0) * .4)};
  schneien();
}
function figur(wie) {
  if (figurArt === wie) return; figurArt = wie;
  const staub = Array.from({length: 11}, (_, i) => `<circle cx="${-40 - i * 5 % 27}" cy="${2 - i * 7 % 13}" r="${2.5 + i % 4}" style="animation-delay:-${i * .13}s"/>`).join("");
  $("figur").innerHTML = wie === "steht" ? `<g transform="translate(276 214) scale(.78)"><g class="dreh">${STEHT}</g></g>`
    : `<g transform="translate(266 196) rotate(9) scale(.84)"><g class="dreh"><g class="gleiten"><g class="staub">${staub}</g>${FAHRER}</g></g></g>`;
}
function springe() { const d = document.querySelector("#figur .dreh"); if (!d || ruhig) return; d.classList.remove("sprung"); d.getBoundingClientRect(); d.classList.add("sprung"); }

function warum() {
  const o = ORTE[gebiet], {haupt, schnee} = GEBIETE[gebiet], v = versatz(), jetztI = Math.floor((Date.now() - tagesstunden(tag)[0].ms) / H), n7 = tag === v && jetztI >= 7 && jetztI < 24 && tag + 1 < TAGE ? tag + 1 : tag;
  const neu = wert(schnee, "schnee", n7), ti = wert(haupt, "temp", tag), s = neu && neu.wert >= 2, w = s ? neu : ti, e = s ? "cm" : "°C"; if (!w) return;
  const von = s ? Math.max(0, n7 * 24 - 16) : tag * 24 + 8, bis = s ? n7 * 24 + 8 : tag * 24 + 16, l = wetterlage(stand.lage, von, bis, s || stand.stunden[gebiet].slice(von, bis).filter(x => x.nass).length >= 3);
  const m = [...w.mod].sort((a, b) => a[1] - b[1]), a = m[0], b = m[m.length - 1], weit = s ? b[1] - a[1] > Math.max(6, w.wert) : b[1] - a[1] > 5, d = w.wert - w.roh, klein = Math.abs(d) < (s ? 1 : .5);
  $("grund").innerHTML = `<h2>Warum ${s ? z(w.wert) + " cm Neuschnee" : z(w.wert) + " °C"}?</h2><p class="klein">${s ? `${o.schnee}, 24 Stunden bis ${wtag(n7, {weekday: "long"})} 7 Uhr` : `${o.ort}, ${tag === v ? "heute" : wtag(tag, {weekday: "long"})} 8 bis 16 Uhr`}</p>
   ${l ? `<h3>Das Wetter</h3><p>${l.text}${l.nullgrad != null ? ` Null Grad hat es auf etwa ${Math.round(l.nullgrad / 100) * 100} m.` : ""}</p>` : ""}
   <h3>Die Modelle</h3><p>${m.length} Wettermodelle, ${weit ? "und sie sind sich nicht einig" : "ziemlich einig"}: ${NAMEN[a[0]] ?? a[0]} sagt ${z(a[1])}, ${NAMEN[b[0]] ?? b[0]} sagt ${z(b[1])} ${e}.</p>${punkte(m, w.wert, e, z)}
   <h3>Die Erfahrung</h3><p>${klein ? "Die Korrektur für diesen Ort ändert dieses Mal fast nichts." : `Ohne Korrektur wären es ${z(w.roh)} ${e}. An diesem Ort rechnen die Modelle meistens ${s ? (d > 0 ? "zu wenig Schnee" : "zu viel Schnee") : (d > 0 ? "zu kalt" : "zu warm")}, darum ${s ? z(w.wert) + " cm" : z(w.wert) + " °C"}.`}</p>
   ${weit || tag >= 4 ? `<p class="klein">Darum ist die Zahl unsicher. Realistisch sind ${z(w.von)} bis ${z(w.bis)} ${e}.</p>` : ""}<button class="zu" data-zu>Alles klar</button>`;
  $("grund").tabIndex = -1; $("grund").showModal(); $("grund").focus();
}
function feiern(n) {
  const cm = bluebird(stand, gebiet, n); if (!cm) return;
  tag = n; stunde = null; zeige(); feier(ORTE[gebiet].name, n === versatz() ? "Heute" : wtag(n, {weekday: "long"}), z(cm), ruhig);
}
// Von selbst nur einmal je Bluebird-Tag
function vielleichtFeiern() {
  if (!stand || veraltet() || document.hidden || document.querySelector("dialog[open]")) return; const v = versatz();
  for (const g of [gebiet, ...Object.keys(ORTE)]) for (let n = v; n <= 3; n++) if (bluebird(stand, g, n)) {
    const d = wtag(n, {day: "numeric", month: "numeric", year: "numeric"}); if (lies(SPEICHER + "-feier") === d) return;
    merke(SPEICHER + "-feier", d); gebiet = g; setTimeout(() => { if (!document.querySelector("dialog[open]")) feiern(n); }, 900); return;
  }
}

// Skitag in 3D: wird erst beim Antippen geladen
const skript = u => new Promise((ja, nein) => { const s = document.createElement("script"); s.src = u; s.onload = ja; s.onerror = () => { s.remove(); nein(new Error(u)); }; document.head.append(s); }); let filmDa = null;
async function zeigeFilm() {
  if (!stand) return; const k = $("tag3d").querySelector("button"); k.classList.add("laedt");
  try { filmDa ??= (async () => { for (const u of ["berg-licht.js", "berg.js", "tagesfilm.js"]) await skript(u); })(); await filmDa; } catch (x) { console.warn(x); filmDa = null; k.classList.remove("laedt"); k.querySelector("span").lastChild.textContent = "Konnte nicht geladen werden. Bitte nochmal antippen."; return; }
  k.classList.remove("laedt"); karte.stopp(); cancelAnimationFrame(bildLauf); const v = versatz();
  BERG.film({gebiet, tag, ruhig, heute: stand.heute, orte: ORTE, stunden: g => stand.stunden[g], mess: g => mess(GEBIETE[g].schnee),
    // Schneemenge je Stunde so strecken, dass sie zur korrigierten Tagessumme passt
    schneeMal: (g, n) => { const m = Math.min(TAGE - 1, n + 1), s = stand.stunden[g].slice(m * 24 - 16, m * 24 + 8).reduce((a, x) => a + x.cm, 0), w = wert(GEBIETE[g].schnee, "schnee", m); return s > .5 && w ? w.wert / s : 1; },
    tage: Array.from({length: TAGE - v}, (_, i) => [i + v, i === 0 ? "Heute" : wtag(i + v, {weekday: "short"})]), zu: (g, n) => { gebiet = g; tag = n; stunde = null; merke(SPEICHER + "-gebiet", g); zeige(); $("tag3d").querySelector("button")?.focus({preventScroll: true}); }});
}

let bildLauf = 0;
function schneien() {
  cancelAnimationFrame(bildLauf); const c = $("flocken"), r = c.getBoundingClientRect(), p = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d");
  c.width = r.width * p; c.height = r.height * p; if (!flocken.menge || !r.width) return;
  const f = Array.from({length: flocken.menge}, () => ({x: Math.random() * r.width, y: Math.random() * r.height, r: .8 + Math.random() * 2.2})); let davor = 0;
  const mal = t => {
    const d = Math.min(3, (t - davor) / 16.7 || 1); davor = t; g.setTransform(p, 0, 0, p, 0, 0); g.clearRect(0, 0, r.width, r.height); g.fillStyle = "#fff"; g.globalAlpha = .9;
    for (const q of f) { q.y += (.5 + q.r * .45) * d; q.x += (flocken.wind * .7 + Math.sin(q.y / 30 + q.r * 9) * .3) * d; if (q.y > r.height) q.y = -4; q.x = (q.x + r.width) % r.width; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.fill(); }
    if (!ruhig && !document.hidden) bildLauf = requestAnimationFrame(mal);
  }; bildLauf = requestAnimationFrame(mal);
}

async function lade() {
  if (laeuft) return; laeuft = true; fehler = ""; zeige();
  const holMess = fetch(MESS, {signal: AbortSignal.timeout(20000)}).then(r => r.ok ? r.json() : Promise.reject()).then(d => Object.fromEntries(d.features.map(f => f.properties).filter(p => /^(FSEE|NELF|GGAL|NSG|NDAU)/.test(p["LWD-Nummer"]))
    .map(p => [p["LWD-Nummer"], {ms: Date.parse(p.date), LT: p.LT, HS: p.HS, HSD24: p.HSD24, HSD48: p.HSD48}]))).catch(() => null);
  const holLage = fetch(LAGE, {signal: AbortSignal.timeout(20000)}).then(r => r.ok ? r.json() : Promise.reject()).then(d => lageKurz(d, heute())).catch(() => null);
  try {
    const lern = await (await fetch("lernwerte.json")).json(), a = await fetch(adresse(lern), {cache: "no-store", signal: AbortSignal.timeout(40000)});
    if (!a.ok) throw new Error(a.status);
    const h = heute(), roh = await a.json(), werte = rechne(roh, lern, h); if (!Object.keys(werte).length) throw new Error("leer");
    const st = Object.fromEntries(Object.keys(ORTE).map(g => [g, stunden(roh, lern, h, g).map(s => Object.fromEntries(Object.entries(s).map(([k, x]) => [k, k === "ms" || x === null ? x : +x.toFixed(2)])))]));
    stand = {zeit: Date.now(), heute: h, werte, stunden: st, mess: await holMess ?? stand?.mess, lage: await holLage}; tag = 0; stunde = null; merke(SPEICHER, stand);
  } catch (x) { console.warn(x); fehler = navigator.onLine === false ? "Kein Internet" : "Neue Daten konnten nicht geladen werden"; const m = await holMess; if (m && stand) { stand.mess = m; merke(SPEICHER, stand); } }
  laeuft = false; zeige(); if (!fehler) vielleichtFeiern();
}
const auffrischen = () => { if (!stand || stand.heute !== heute() || Date.now() - stand.zeit > H) lade(); else { zeige(); vielleichtFeiern(); } };

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (e.target.closest("#figur")) return springe(); if (e.target.id === "grund") return $("grund").close(); if (!b || b.id === "fzu") return;
  if (b.closest("#film")) return; if (b.dataset.film) return zeigeFilm(); if (b.id === "spruch") return warum(); if ("zu" in b.dataset) return $("grund").close(); if (b.dataset.b) return feiern(+b.dataset.b);
  if (b.id === "neu") return lade();
  if (b.dataset.g) { gebiet = b.dataset.g; stunde = null; merke(SPEICHER + "-gebiet", gebiet); }
  else if (b.dataset.t) { tag = +b.dataset.t; stunde = null; }
  else if (b.dataset.h) stunde = +b.dataset.h;
  zeige();
});
document.addEventListener("keydown", e => { if (e.target.id === "figur" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); springe(); } });
$("zeilen").addEventListener("toggle", e => { offen[e.target.dataset.k] = e.target.open; }, true);
document.addEventListener("visibilitychange", () => { if (!document.hidden) auffrischen(); });
addEventListener("resize", schneien);

document.body.insertAdjacentHTML("afterbegin", DEFS);
$("setup").innerHTML = `<svg class="grat" viewBox="0 0 340 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120V70l40-34 26 22 44-50 40 46 34-22 46 44 36-30 74 52v22z"/></svg><svg class="ich" viewBox="-60 -170 125 172" aria-hidden="true">${STEHT}</svg><div><h2>Stubai Local</h2>${UNTERSCHRIFT}</div>`;
zeige(); auffrischen();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
