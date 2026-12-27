{
const $ = i => document.getElementById(i), SPEICHER = "freeride-wetter-3", ruhig = matchMedia("(prefers-reduced-motion:reduce)").matches;
const MESS = "https://static.avalanche.report/weather_stations/stations.geojson";
const ORTE = {
  schlick: {name: "Schlick", ort: "Sennjoch, 2230 m", schnee: "Schlicker Alm, 1645 m", hoehen: [["FSEE2", "Schlicker Alm, 1645 m"]]},
  elfer: {name: "Elfer", ort: "Elferspitze, 2440 m", schnee: "Gallreideschrofen, 2180 m", hoehen: [["GGAL2", "Gallreideschrofen, 2180 m"], ["NELF2", "Elferspitze, stark vom Wind verblasen"]]},
  gletscher: {name: "Gletscher", ort: "Eissee, 2620 m", schnee: "Eissee, 2620 m", hoehen: [["NSGE2", "Eissee, 2620 m"], ["NDAU2", "Daunferner"]], oben: ["NSGS1", "Schaufeljoch, 3160 m"]},
  serles: {name: "Serles", ort: "Koppeneck, 1606 m", schnee: "Koppeneck, 1606 m", fremd: "FSEE2", hoehen: [["FSEE2", "Schlicker Alm, 1645 m (7 km entfernt)"]]}};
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
  zeigeAbend(); if (!stand) return zeigeSzene(null);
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
  $("bluebird").innerHTML = bt === undefined ? "" : `<button data-b="${bt}"><span><b>Bluebird ${bt === v ? "heute" : "am " + wtag(bt, {weekday: "long"})}!</b>${z(bluebird(stand, gebiet, bt))} cm frisch in zwei Tagen, dann Sonne${bt - v <= 1 && stand.law?.[gebiet] >= 3 ? `. Aber Lawinenstufe ${stand.law[gebiet]}!` : ""}</span><i>Feiern</i></button>`;
  const bd = `<button data-film="1" style="background-image:url(berg/${gebiet}-bild.webp)"><span><b>Skitag in 3D</b>${{schlick: "Ein ganzer Tag am Sennjoch", elfer: "Ein ganzer Tag am Elfer", gletscher: "Ein ganzer Tag am Gletscher", serles: "Ein ganzer Tag unter der Serles"}[gebiet]} in einer Minute</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></i></button>`; if ($("tag3d").dataset.g !== gebiet) { $("tag3d").innerHTML = bd + `<button data-spiel="1" class="spielk" style="background-image:url(berg/${gebiet}-bild.webp)"><span><b>Selbst fahren</b>Skispiel mit allen Pisten und Liften</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></i></button>`; $("tag3d").dataset.g = gebiet; }
  const bereich = (w, f, e) => w ? `${f(w.von)} bis ${f(w.bis)} ${e}` : "–", ti = wert(haupt, "temp", tag), wi = wert(haupt, "wind", tag), bo = wert(haupt, "boeen", tag);
  const sab = Math.max(0, n7 * 24 - 16, v * 24 + (istHeute ? jetztI : 0)), voll = n7 ? stand.stunden[gebiet].slice(n7 * 24 - 16, n7 * 24 + 8).reduce((x, y) => x + y.cm, 0) : 0,
    mal = voll > .5 && neu ? neu.wert / voll : 1, fenster = stand.stunden[gebiet].slice(sab, n7 * 24 + 8).map(x => ({ms: x.ms, cm: x.cm * mal})), max = Math.max(2, ...fenster.map(x => x.cm)), sp = l.slice(ab).map(x => [x, uhr(x.ms, {hour: "2-digit"})]);
  const oben = (g, f, e) => { const w = o.oben && wert(o.oben[0], g, tag); return w ? `<p>${o.oben[1]}: <b>${f(w.wert)} ${e}</b> (${f(w.von)} bis ${f(w.bis)})</p>` : ""; };
  const weit = tag >= 4 ? `<p class="klein">So weit voraus ist das nur eine grobe Tendenz.</p>` : "";
  const wieso = g => wert(g === "schnee" ? schnee : haupt, g, g === "schnee" ? n7 : tag) ? `<button class="wieso" data-warum="${g}">Wie kommt die App darauf?</button>` : "";
  const hm = o.hoehen.map(([k, n]) => [n, mess(k)]), h0 = hm[0][1];
  const zeile = (k, sym, name, w, drin) => `<details data-k="${k}"${offen[k] ? " open" : ""}><summary><span class="sym"><svg viewBox="0 0 24 24" aria-hidden="true">${sym}</svg></span><span class="name">${name} <span>· ${w}</span></span></summary><div class="drin">${drin}</div></details>`;
  $("zeilen").innerHTML =
    zeile("schnee", '<path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>', "Neuschnee", neu ? `${z(neu.wert)} cm ${bis}` : "–",
      `<p>8 von 10: <b>${bereich(neu, z, "cm")}</b>. Chance auf 10 cm: <b>${neu ? (neu.ab10 > .6 ? "über 60" : Math.round(neu.ab10 * 20) * 5) + " %" : "–"}</b></p>${weit}${wieso("schnee")}
       <p class="klein">${o.schnee}. So fällt er ${istHeute && n7 > tag ? "ab jetzt" : "in den 24 Stunden davor"}, in cm je Stunde:</p>
       <div class="leiste">${fenster.map(x => [x, uhr(x.ms, {hour: "2-digit"})]).map(([x, u]) => `<div class="sp"><small class="b">${cm1(x.cm)}</small><div class="saeule"><i style="height:${x.cm < .05 ? 0 : Math.max(3, x.cm / max * 58)}px"></i></div><small>${u}</small></div>`).join("")}</div>`) +
    zeile("hoehe", '<path d="M3 20h18M5 20c0-5 3-7 7-7s7 2 7 7M12 3v7M9.500 7.500L12 10l2.500-2.500"/>', "Schneehöhe", h0?.HS != null ? z(h0.HS) + " cm gemessen" : "keine Messung",
      hm.map(([n, m]) => `<div class="mess"><div>${n}<small>${m?.HS != null ? `Messung ${uhr(m.ms, {weekday: "short", hour: "2-digit", minute: "2-digit"})}` : "Gerade keine aktuelle Messung"}</small></div>${m?.HS != null ? `<div style="text-align:right"><b>${z(m.HS)} cm</b>${m.HSD24 != null ? `<small${m.HSD24 >= .5 ? ' class="auf"' : ""}>${m.HSD24 >= .5 ? "+" : ""}${z(m.HSD24)} cm in 24 h</small>` : ""}</div>` : ""}</div>`).join("") + `<p class="klein">So viel Schnee liegt dort jetzt am Messfeld. Im Gelände kann es deutlich mehr oder weniger sein.</p>`) +
    zeile("wind", '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2"/>', "Wind", wi ? `${kmh(wi.wert)} km/h, Böen ${kmh(bo?.wert)}` : "–",
      `<p>8 von 10: Wind <b>${bereich(wi, kmh, "km/h")}</b>, Böen <b>${bereich(bo, kmh, "km/h")}</b></p>${oben("boeen", kmh, "km/h Böen")}${weit}${wieso("boeen")}
       <p class="klein">${o.ort}, 8 bis 16 Uhr. Unten je Stunde: Wind, Richtung, Böen in km/h.</p>
       <div class="leiste">${sp.map(([x, u]) => `<div class="sp">${kmh(x.wind)}<svg class="pfeil" viewBox="0 0 20 20" style="transform:rotate(${Math.round(x.richtung + 180)}deg)" aria-hidden="true"><path d="M10 1l6 17-6-4-6 4z"/></svg><small class="b">${kmh(x.boeen)}</small><small>${u}</small></div>`).join("")}</div>`) +
    zeile("temp", '<path d="M14 14.500V5a2 2 0 1 0-4 0v9.500a4 4 0 1 0 4 0zM12 9v8"/>', "Temperatur", `${z(Math.max(...lt))}° / ${z(Math.min(...lt))}°`,
      `<p>${o.ort}, 8 bis 16 Uhr im Mittel: <b>${ti ? z(ti.wert) : "–"} °C</b>. 8 von 10: ${bereich(ti, z, "°C")}</p>${oben("temp", z, "°C")}${weit}${wieso("temp")}`);
  zeigeSchnee(); Gepasst.zeige(); if ($("gebiet").dataset.g !== gebiet) { $("gebiet").dataset.g = gebiet; $("gebiet").innerHTML = Gebiet.html(gebiet); }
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
  const k = $("kopf"), ls = tag - versatz() <= 1 ? stand?.law?.[gebiet] ?? 0 : 0;
  if (!h) { k.className = "wolkig"; return figur("steht"); }
  const hoch = sonnenhoehe(h.ms), nacht = hoch < -5, basis = a.startsWith("schnee") || a === "regen" ? "schnee" : a.startsWith("klar") || a.startsWith("teils") ? "klar" : "wolkig";
  k.className = nacht ? "nacht " + basis : hoch < 5 && basis === "klar" ? "daemmer klar" : basis + "";
  if (a.startsWith("teils")) k.classList.add("teils");
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(k).getPropertyValue("--h1").trim();
  const std = ((h.ms / H + 1) % 24 + 24) % 24, x = 40 + (std - 7) / 10 * 320;
  $("sonne").setAttribute("transform", `translate(${Math.min(320, Math.max(80, x))} ${Math.max(40, 96 - hoch * 3)})`); $("sonne").style.opacity = hoch > -5 ? 1 : 0;
  $("spruch").innerHTML = `${ls >= 4 && (neu?.wert ?? 0) >= 5 ? `Viel Schnee, aber Lawinenstufe ${ls}. Bleib auf der Piste!` : bluebird(stand, gebiet, tag) && !nacht && stunde === null ? "Bluebird! Frischer Schnee und Sonne." : spruch(tag, h, neu, boe, nacht)}<u>Warum?</u>`;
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

// Nach 7 Uhr zählt heute der Schnee bis morgen früh
const schneeTag = () => { const j = Math.floor((Date.now() - tagesstunden(tag)[0].ms) / H); return tag === versatz() && j >= 7 && j < 24 && tag + 1 < TAGE ? tag + 1 : tag; };
function warum(groesse) {
  const o = ORTE[gebiet], {haupt, schnee} = GEBIETE[gebiet], v = versatz(), n7 = schneeTag(), st = g => g === "schnee" ? schnee : haupt, hol = g => wert(st(g), g, g === "schnee" ? n7 : tag), neu = hol("schnee"), boe = hol("boeen");
  groesse ??= neu?.wert >= 2 && !(boe?.wert * 3.6 >= 70 && neu.wert < 10) ? "schnee" : boe?.wert * 3.6 >= 60 ? "boeen" : "temp"; if (!hol(groesse)) return;
  Gruende.zeige({groesse, tag, ruhig, heute: stand.heute, wert: hol, fremd: !!o.fremd, schluessel: g => `${st(g)}|${g}|${VORLAUF[g === "schnee" ? n7 : tag]}`,
    wo: g => g === "schnee" ? `${o.schnee}, 24 Stunden bis ${wtag(n7, {weekday: "long"})} 7 Uhr` : `${o.ort}, ${tag === v ? "heute" : wtag(tag, {weekday: "long"})} 8 bis 16 Uhr`,
    lage: g => { const s = g === "schnee", von = s ? Math.max(0, n7 * 24 - 16) : tag * 24 + 8, bis = s ? n7 * 24 + 8 : tag * 24 + 16, nass = s && neu.wert >= 2 || stand.stunden[gebiet].slice(von, bis).filter(x => x.nass).length >= 3, l = wetterlage(stand.lage, von, bis, nass); return l && {...l, nass}; },
    pruef: g => o.fremd ? (g === "boeen" ? null : "FSEE2") : st(g), pruefName: g => o.fremd ? "Schlicker Alm" : (g === "schnee" ? o.schnee : o.ort).split(",")[0]});
}
function feiern(n) {
  const cm = bluebird(stand, gebiet, n); if (!cm) return;
  tag = n; stunde = null; zeige(); feier(ORTE[gebiet].name, n === versatz() ? "Heute" : wtag(n, {weekday: "long"}), z(cm), ruhig, n - versatz() <= 1 ? stand.law?.[gebiet] ?? 0 : 0);
}
// Von selbst nur einmal je Bluebird-Tag
function vielleichtFeiern() {
  if (!stand || veraltet() || document.hidden || document.querySelector("dialog[open]")) return; const v = versatz();
  for (const g of [gebiet, ...Object.keys(ORTE)]) for (let n = v; n <= 3; n++) if (bluebird(stand, g, n)) {
    const d = wtag(n, {day: "numeric", month: "numeric", year: "numeric"}); if (lies(SPEICHER + "-feier") === d) return;
    merke(SPEICHER + "-feier", d); gebiet = g; setTimeout(() => { if (!document.querySelector("dialog[open]")) feiern(n); }, 900); return;
  }
}

// Abendtermine: Meldung ab zwei Tage vorher
function zeigeAbend() {
  const jetzt = heute(), std = +new Date().toLocaleString("sv", {timeZone: "Europe/Vienna", hour: "2-digit"}).slice(0, 2), l = Abend.naechste(jetzt, std), nah = stand ? l.filter(t => Date.parse(t.d) - Date.parse(jetzt) <= 2 * 864e5).slice(0, 2) : [], tagW = (d, o) => new Date(d + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", ...o}), wann = d => d === jetzt ? "Heute Abend" : Date.parse(d) - Date.parse(jetzt) === 864e5 ? "Morgen Abend" : tagW(d, {weekday: "long"}) + "abend";
  $("events").innerHTML = nah.map(t => { const a = Abend.ART[t.art], w = abendWetter(t); const show = t.art === "show"; return `<${show ? `a href="${a.link}" target="_blank" rel="noopener" class="event show"` : `button class="event rodel" data-ev="${t.d} ${t.art}"`}><i class="kette" aria-hidden="true">${Array.from({length: 13}, (_, i) => `<u style="--i:${i}"></u>`).join("")}</i><span><small>${wann(t.d)}${show ? ", " + tagW(t.d, {day: "numeric", month: "long"}) : ""}</small><b>${a.name}</b>${a.satz}<br>${a.zeit}${w ? `<br>${w.kurz}` : ""}</span><em>${a.knopf}</em></${show ? "a" : "button"}>`; }).join("") +
    (l.length ? `<details class="info"><summary>Alle Abendtermine</summary><ul>${l.slice(0, 12).map(t => `<li><b>${tagW(t.d, {weekday: "short", day: "numeric", month: "numeric"})}</b> ${Abend.ART[t.art].name}</li>`).join("")}</ul><p>Je nach Schneelage. Quellen: Schlick 2000 (<a href="${Abend.ART.show.link}">Night of Colours</a>, <a href="${Abend.ART.rodelS.link}">Nachtrodeln</a>), <a href="${Abend.ART.rodelE.link}">Elfer</a>.</p></details>` : "");
}
function abendWetter(t) {
  const a = Abend.ART[t.art], n = Math.round((Date.parse(t.d) - Date.parse(stand.heute)) / 864e5), s = stand.stunden[a.g], i = n * 24 + Math.round(a.von), x = s[i]; if (n < 0 || !x) return null;
  const [, , hs] = STATIONEN[GEBIETE[a.g].schnee], T = Number.isFinite(x.ts) ? x.ts + (hs - a.h) * .005 : x.temp + ((a.g === "elfer" ? 2440 : 2230) - a.h) * .005, boe = x.boeen * 3.6, nass = s.slice(i - 1, i + 3).some(q => q.nass), was = nass ? (T > 1.2 ? "Regen möglich" : "Schneefall möglich") : x.wolken < 40 ? "klarer Himmel" : "trocken";
  return {t: T, ms: x.ms, wetter: x, neu: s.slice(Math.max(0, i - 40), i).reduce((q, y) => q + y.cm, 0), kurz: `${z(T)}°, ${was}${boe > 45 ? `, oben Böen bis ${z(boe)} km/h` : ""}`};
}
function abendAuf(k) {
  const [d, art] = k.split(" "), t = {d, art}, w = abendWetter(t); if (!w) return; karte.stopp(); cancelAnimationFrame(bildLauf);
  Abend.zeige({termin: t, ruhig, wann: new Date(d + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", weekday: "long", day: "numeric", month: "long"}), wetter: `Wetter am Abend: ${w.kurz}`, stunden: w, lade: ladeBerg});
}

// Skitag in 3D: wird erst beim Antippen geladen
const skript = u => new Promise((ja, nein) => { const s = document.createElement("script"); s.src = u; s.onload = ja; s.onerror = () => { s.remove(); nein(new Error(u)); }; document.head.append(s); }); let filmDa = null;
const ladeBerg = () => (filmDa ??= (async () => { for (const u of ["berg-licht.js", "berg.js", "leben.js", "zeigen.js", "tagesfilm.js"]) await skript(u); })()).catch(x => { filmDa = null; throw x; });
let spielDa = null; const ladeSpiel = () => (spielDa ??= (async () => { await ladeBerg(); const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "spiel.css"; await new Promise((r, x) => { l.onload = r; l.onerror = x; document.head.append(l); }); await skript("fahren.js"); await skript("figur.js"); await skript("wald.js"); await skript("spiel.js"); })()).catch(x => { spielDa = null; throw x; });
let hangDa = null; const ladeHang = () => (hangDa ??= skript("hang.js")).catch(x => { hangDa = null; throw x; });
// Schneemenge je Stunde so strecken, dass sie zur korrigierten Tagessumme passt
const schneeMal = (g, n) => { const m = Math.min(TAGE - 1, n + 1), s = stand.stunden[g].slice(m * 24 - 16, m * 24 + 8).reduce((a, x) => a + x.cm, 0), w = wert(GEBIETE[g].schnee, "schnee", m); return s > .5 && w ? w.wert / s : 1; };
async function zeigeSpiel() {
  if (!stand) return; const k = $("tag3d").querySelector(".spielk"); k.classList.add("laedt");
  try { await ladeSpiel(); } catch (x) { console.warn(x); k.classList.remove("laedt"); k.querySelector("span").lastChild.textContent = "Konnte nicht geladen werden. Bitte nochmal antippen."; return; }
  k.classList.remove("laedt"); karte.stopp(); cancelAnimationFrame(bildLauf);
  BERG.spiel({gebiet, tag: versatz(), ruhig, orte: ORTE, stunden: g => stand.stunden[g], mess: g => mess(ORTE[g].fremd ?? GEBIETE[g].schnee), schneeMal, law: g => stand.law?.[g] ?? 0, heute: stand.heute,
    zu: g => { gebiet = g; stunde = null; merke(SPEICHER + "-gebiet", g); zeige(); $("tag3d").querySelector(".spielk")?.focus({preventScroll: true}); }});
}
async function zeigeFilm(rot) {
  if (!stand) return; const k = $("tag3d").querySelector("button"); k.classList.add("laedt");
  try { await ladeBerg(); } catch (x) { console.warn(x); k.classList.remove("laedt"); k.querySelector("span").lastChild.textContent = "Konnte nicht geladen werden. Bitte nochmal antippen."; return; }
  k.classList.remove("laedt"); karte.stopp(); cancelAnimationFrame(bildLauf); const v = versatz();
  BERG.film({gebiet, tag: rot === true && rotTag !== null ? rotTag : tag, ruhig, rot: rot === true, haenge: Schnee.HAENGE, gruende: (g, n, l) => Schnee.warum(l, Schnee.schichten(l, mess(ORTE[g].fremd ?? GEBIETE[g].schnee), "pulver")), heute: stand.heute, orte: ORTE, stunden: g => stand.stunden[g], mess: g => mess(ORTE[g].fremd ?? GEBIETE[g].schnee),
    schneeMal,
    tage: Array.from({length: TAGE - v}, (_, i) => [i + v, i === 0 ? "Heute" : wtag(i + v, {weekday: "short"})]), zu: (g, n) => { gebiet = g; tag = n; stunde = null; merke(SPEICHER + "-gebiet", g); zeige(); $("tag3d").querySelector("button")?.focus({preventScroll: true}); }});
}

// Schneequalität und Schneedecke für den gewählten Tag
let rotTag = null, schnittDa = null, schneeVon = "", hoeheWahl = null, schneeWo = "piste";
async function zeigeSchnee() {
  const el = $("schnee"), g = gebiet, n = tag, m = mess(ORTE[g].fremd ?? GEBIETE[g].schnee), schl = [g, n, stand.zeit, m?.ms].join(); if (schneeVon === schl) return; schneeVon = schl; schnittDa?.aus(); schnittDa = null;
  const uhr = n === versatz() ? Math.max(11, Math.min(15, Math.floor((Date.now() - tagesstunden(n)[0].ms) / H))) : 11, a = Schnee.alle(stand.stunden[g], g, n, m, uhr), pis = [...Schnee.HOEHEN[g]].reverse().map(h => Schnee.piste(stand.stunden[g], g, n, h, m, uhr)), stufe = n - versatz() <= 1 ? stand.law?.[g] ?? 0 : 0, wann = n === versatz() ? "heute" : "am " + wtag(n, {weekday: "long"}); hoeheWahl ??= 0;
  el.innerHTML = `<h2>Wie fährt sich der Schnee ${wann}?</h2><div class="qkarte"><div class="qwo" role="group" aria-label="Piste oder Gelände"><button data-wo="piste">Piste</button><button data-wo="gelaende">Gelände</button></div><canvas class="qski" role="img" aria-label="Ski in diesem Schnee"></canvas><div class="qtext" role="status"></div><div class="qhoch" role="group" aria-label="Höhe"></div></div><p class="klein">Geschätzt für ${uhr} Uhr aus Temperatur, Schneefall und Wind der letzten drei Tage, soweit möglich mit Messwerten vom Lawinenwarndienst. In Sonnenhängen wird der Schnee früher weich, im Schatten bleibt er länger hart. Wie gut präpariert ist, wissen wir nicht.</p>
    <h2 class="sh">Was liegt da unter dir?</h2><div class="skarte"><p class="warte">Hole den Lagebericht …</p></div>`;
  const q = i => { hoeheWahl = i; const li = schneeWo === "piste" ? pis : a, x = li[i], t = Schnee.ART[x.a]; el.querySelectorAll("[data-wo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.wo === schneeWo)); el.querySelector(".qhoch").innerHTML = li.map((x, k) => `<button data-q="${k}" aria-pressed="${k === i}"><b>${x.h} m</b><span><i style="background:${Schnee.ART[x.a][1]}"></i>${Schnee.ART[x.a][0]}</span><small>${z(x.t)}°</small></button>`).join("");
    el.querySelector(".qtext").innerHTML = `<b style="--f:${t[1]}">${t[0]}</b><p>${x.a === "schwer" && x.dichte < 85 ? "Locker gefallen, aber fast null Grad. Er wird jetzt schnell dichter." : t[2]} ${schneeWo === "gelaende" && stufe >= 4 ? `Bei Lawinenstufe ${stufe} bleibst du aber auf der Piste.` : t[3]}${(x.a === "nass" || x.a === "schwer") && x.dichte >= 85 ? ` Ein Kubikmeter wiegt beim Fallen rund ${Math.round(x.dichte / 10) * 10} kg, bei Pulver sind es 70.` : ""}</p>${schneeWo === "gelaende" && Schnee.beleg(x) ? `<p class="qbeleg">${Schnee.beleg(x)}</p>` : ""}`; Schnee.ski(el.querySelector(".qski"), x.a, ruhig); };
  q(hoeheWahl); el.onclick = e => { const b = e.target.closest("button"); if (b?.dataset.wo) { schneeWo = b.dataset.wo; q(hoeheWahl); } if (b?.dataset.q) { const i = +b.dataset.q; q(i); el.querySelectorAll("[data-q]")[i].focus({preventScroll: true}); } };
  const datum = new Date(Date.parse(stand.heute + "T12:00Z") + n * 864e5).toISOString().slice(0, 10); let b = await Lage.hole(datum), von = datum; if (b.fehlt && datum > heute()) { b = await Lage.hole(heute()); von = heute(); } rotTag = von === datum ? null : versatz();
  if (schneeVon !== schl) return; const l = Lage.fuer(b, g), k = el.querySelector(".skarte"), tagName = new Date(von + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", weekday: "long"}); if (!l) { k.innerHTML = `<p class="warte">${b.netz ? "Der Lagebericht konnte nicht geladen werden." : "Noch kein Lagebericht da."} <a href="https://lawinen.report/">Selbst nachschauen</a></p>`; schneeVon = b.netz ? "" : schl; return; }
  const d = Schnee.schichten(l, m, a[0].a), bekannt = l.stufe >= 3 ? Schnee.HAENGE[g] : null, HALT = {very_poor: "Es reicht oft ganz wenig, manche Lawinen gehen sogar von selbst ab.", poor: "Ein einzelner Skifahrer kann reichen.", fair: "Meistens braucht es mehr, zum Beispiel eine ganze Gruppe."};
  k.innerHTML = `<div class="sstufe" style="--f:${Lage.FARBE[l.stufe]}"><i>${l.stufe}</i><div><b>Lawinengefahr ${l.wort}</b><small>${tagName}${l.wo ? ", " + l.wo : ""}</small></div></div>
    ${von !== datum ? `<p class="klein">Der Bericht für ${new Date(datum + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", weekday: "long"})} kommt am Vortag gegen 17 Uhr. Das hier ist der von heute.</p>` : ""}${bekannt || l.stufe >= 4 ? `<div class="swarn"><b>${l.stufe >= 4 ? "Heute nicht ins freie Gelände!" : "Diese Hänge heute auslassen"}</b>${bekannt ? `<ul>${bekannt.map(x => `<li><b>${x[0]}.</b> ${x[1]}</li>`).join("")}</ul><small>Dort gehen bekanntlich oft Lawinen ab. Andere Hänge sind deshalb nicht sicher.</small>` : `<p>Bleib auf offenen Pisten.</p>`}</div>`.replace("Heute nicht", von === heute() ? "Heute nicht" : `Am ${tagName} nicht`).replace("Hänge heute", von === heute() ? "Hänge heute" : `Hänge am ${tagName}`) : ""}
    <div class="sbild"><canvas role="img" aria-label="Schnitt durch die Schneedecke"></canvas><div class="snamen" role="group" aria-label="Schichten von oben nach unten"></div></div><div class="sinfo" role="status"><p>${d.haupt ? `<b>Rot ist die Schwachstelle.</b> ${d.haupt.t}` : "Der Lagebericht nennt für heute keine besondere Schwachschicht."} Tipp auf eine Schicht.</p></div>
    <div class="sknopf">${d.haupt ? `<button class="sbruch">So bricht die Schicht</button>` : ""}<button class="sfahr">Was passiert, wenn ich drauffahre? <small>in 3D</small></button></div>
    ${l.stufe >= 2 ? `<details class="info sgrund"><summary>Warum heute Lawinen abgehen können</summary><ol>${Schnee.warum(l, d).map(x => `<li><b>${x[0]}</b> ${x[1]}</li>`).join("")}</ol></details>`.replace("Warum heute", von === heute() ? "Warum heute" : `Warum am ${tagName}`) : ""}
    ${l.probleme.map(p => `<div class="sprob">${p.seiten.length ? Schnee.rose(p.seiten) : ""}<div><b>${p.name}</b> <span>${p.wo}</span><p>${HALT[p.halt] ?? ""}</p></div></div>`).join("")}
    ${l.stufe >= 2 ? `<button class="srot">Heikle Hänge in 3D zeigen</button>` : ""}
    <div class="squelle"><b>Woher kommen die Daten?</b><p>Vom Lawinenwarndienst Tirol. Gefahrenstufe, Schwachschicht und Probleme stehen im Lagebericht für ${new Date(von + "T12:00Z").toLocaleDateString("de-AT", {timeZone: "UTC", weekday: "long", day: "numeric", month: "long"})}. ${m?.HS != null ? `Gemessen hat die Station ${ORTE[g].fremd ? "Schlicker Alm" : ORTE[g].schnee.split(",")[0]}: ${z(m.HS)} cm Schnee.` : "Eine Messung der Schneehöhe fehlt gerade, sie ist geschätzt."}</p><p>Wie dick die einzelnen Schichten sind, leiten wir daraus ab. Es ist kein gegrabenes Profil, und am Hang kann es ganz anders aussehen.</p></div>
    <p class="slink"><a href="https://lawinen.report/bulletin/${von}">Ganzen Lagebericht lesen</a><a href="https://lawinen.report/snowpack">Echte Schneeprofile</a></p>`;
  const info = k.querySelector(".sinfo"), bruch = k.querySelector(".sbruch"), fahr = k.querySelector(".sfahr"), sag = h => { info.innerHTML = h; }, SATZ = () => ["<p><b>Gewicht kommt dazu.</b> Neuer Schnee, Wind oder ein Skifahrer drückt auf die Schwachstelle. In der Lupe siehst du die Körner, die alles tragen.</p>", "<p><b>Die Körner knicken um.</b> Das kippt die nächsten um, wie bei Dominosteinen. So läuft der Bruch durch den Hang.</p>", "<p><b>Oben reißt die Platte ab.</b> Auf der gebrochenen Schicht rutscht sie weg. Was darüber liegt, geht mit.</p>"];
  schnittDa = new Schnee.Schnitt(k.querySelector("canvas"), d, {ruhig, stufe: l.stufe, satz: i => sag(SATZ()[i]), wahl: i => { const x = d.l[i], [w, h] = Schnee.kunde(x, d); sag(`<p><b>${x.n}.</b> ${x.t}</p><p><b>Warum?</b> ${w}</p><p><b>Für dich:</b> ${h}${x.p?.wo ? ` Betrifft vor allem Hänge ${x.p.wo}.` : ""}</p>`); },
    fertig: () => { sag(`<p><b>Übrig bleibt eine glatte Fläche.</b> Links ist die Platte weg, rechts steht die Kante. Bei Stufe ${l.stufe} ist das in steilen Hängen ${{very_poor: "sehr wahrscheinlich", poor: "gut möglich", fair: "möglich"}[d.haupt.p.halt] ?? "eher selten"}.</p>`); bruch.disabled = false; bruch.textContent = "Nochmal"; }});
  if (bruch) bruch.onclick = () => { bruch.disabled = true; schnittDa.los(); };
  fahr.onclick = async () => { fahr.disabled = true; try { await ladeHang(); Hang.zeige({gebiet: g, ort: {schlick: "in der Schlick", elfer: "am Elfer", serles: "an der Serles", gletscher: "am Gletscher"}[g], stufe: l.stufe, d, gruende: Schnee.warum(l, d), ruhig, ms: tagesstunden(n)[0].ms + 11 * H, lade: ladeBerg}); } catch (x) { console.warn(x); sag("<p>Konnte nicht geladen werden. Bitte nochmal antippen.</p>"); } fahr.disabled = false; };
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
  const holLaw = Lage.hole(heute());
  const holLage = fetch(LAGE, {signal: AbortSignal.timeout(20000)}).then(r => r.ok ? r.json() : Promise.reject()).then(d => lageKurz(d, heute())).catch(() => null);
  try {
    const lern = await (await fetch("lernwerte.json")).json(), a = await fetch(adresse(lern), {cache: "no-store", signal: AbortSignal.timeout(40000)});
    if (!a.ok) throw new Error(a.status);
    const h = heute(), roh = await a.json(), werte = rechne(roh, lern, h); if (!Object.keys(werte).length) throw new Error("leer");
    const st = Object.fromEntries(Object.keys(ORTE).map(g => [g, stunden(roh, lern, h, g).map(s => Object.fromEntries(Object.entries(s).map(([k, x]) => [k, k === "ms" || x === null ? x : +x.toFixed(2)])))]));
    const runden = l => l.map(s => Object.fromEntries(Object.entries(s).map(([k, x]) => [k, k === "ms" || x === null ? x : +x.toFixed(2)]))), vor = Object.fromEntries(Object.keys(ORTE).map(g => [g, runden(stunden(roh, lern, h, g, 72)).filter(x => x.temp != null)]));
    const lb = await holLaw, tr = g => { const l = Lage.fuer(lb, g), p = l?.probleme.find(q => q.art === "wind_slab") ?? (/triebschnee/i.test(`${l?.decke} ${l?.text}`) ? l.probleme.find(q => q.art === "new_snow") : null); return p ? p.ab : null; }; stand = {vor, trieb: lb.bulletins ? Object.fromEntries(Object.keys(ORTE).map(g => [g, tr(g)])) : {}, zeit: Date.now(), heute: h, law: lb.bulletins ? Object.fromEntries(Object.keys(ORTE).map(g => [g, Lage.fuer(lb, g)?.stufe ?? 0])) : {}, werte, stunden: st, mess: await holMess ?? stand?.mess, lage: await holLage}; tag = 0; stunde = null; merke(SPEICHER, stand);
  } catch (x) { console.warn(x); fehler = navigator.onLine === false ? "Kein Internet" : "Neue Daten konnten nicht geladen werden"; const m = await holMess; if (m && stand) { stand.mess = m; merke(SPEICHER, stand); } }
  laeuft = false; vorher(); zeige(); if (!fehler) vielleichtFeiern();
}
// Rückblick an die Schneebeurteilung geben, Messwerte der letzten drei Tage nachladen
function vorher() { if (!stand) return; Gepasst.neu(heute(), ORTE); for (const g in ORTE) Schnee.setze(g, {vor: stand.vor?.[g] ?? [], trieb: stand.trieb?.[g] ?? null}); Verlauf.drei().then(() => { schneeVon = ""; zeige(); }).catch(() => {}); }
const auffrischen = () => { if (!stand || stand.heute !== heute() || Date.now() - stand.zeit > H) lade(); else { zeige(); vielleichtFeiern(); } };

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (b?.closest("#grund") && !("zu" in b.dataset) || b?.closest("#schnee")) return b?.classList.contains("srot") ? zeigeFilm(true) : undefined; if (e.target.closest("#figur")) return springe(); if (e.target.id === "grund") return $("grund").close(); if (!b || b.id === "fzu") return;
  if (b.closest("#film,#hang,#abend,#spiel")) return; if (b.dataset.spiel) return zeigeSpiel(); if (b.dataset.film) return zeigeFilm(); if (b.dataset.ev) return abendAuf(b.dataset.ev); if (b.id === "spruch") return warum(); if (b.dataset.warum) return warum(b.dataset.warum); if ("zu" in b.dataset) return $("grund").close(); if (b.dataset.b) return feiern(+b.dataset.b);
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
vorher(); zeige(); auffrischen();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
