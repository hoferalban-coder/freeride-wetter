// Abendtermine: Die Night of Colours ist nur ein Hinweis mit Link zur Schlick 2000, das Nachtrodeln hat eine Szene in 3D. Termine Winter 2026/27 von den Seiten der Veranstalter, Stand 25.12.2026.
const Abend = (() => {
  const SHOW = ["2026-12-26", "2027-01-02", "2027-01-27", "2027-02-03", "2027-02-10", "2027-02-17", "2027-02-24", "2027-03-03"], tag = 864e5;
  const ART = {
    show: {g: "schlick", name: "Night of Colours", wo: "Schlick 2000, Mittelstation Froneben", von: 20.5, zeit: "Beginn 20:30, Bahn ab 19:30 Uhr", satz: "Ski-Nightshow an der Mittelstation Froneben.", h: 1360, link: "https://www.stubai.at/skigebiete/schlick2000/winter/veranstaltungen/night-of-colours/", knopf: "Zur Schlick"},
    rodelS: {g: "schlick", name: "Nachtrodeln in der Schlick", wo: "Froneben bis ins Tal, 3 km beleuchtet", von: 19.5, zeit: "ab 19:30 Uhr", satz: "Mit der Gondel hinauf und auf der beleuchteten Bahn hinunter.", h: 1300, link: "https://www.stubai.at/skigebiete/schlick2000/winter/nachtrodeln/", knopf: "Mitrodeln"},
    rodelE: {g: "elfer", name: "Nachtrodeln am Elfer", wo: "Neustift, 8 km Rodelbahn", von: 19.5, zeit: "Bahn 19:30 bis 21:00, Licht bis 1:00", satz: "Acht Kilometer beleuchtet, vom Elfer bis nach Neustift.", h: 1500, link: "https://www.stubai.at/skigebiete/elferbahnen/winter/rodeln/", knopf: "Mitrodeln"}};
  const termine = []; for (const d of SHOW) termine.push({d, art: "show"});
  for (let t = Date.parse("2027-01-06"); t <= Date.parse("2027-03-03"); t += 7 * tag) { const d = new Date(t).toISOString().slice(0, 10); if (!SHOW.includes(d)) termine.push({d, art: "rodelS"}); }
  termine.push({d: "2026-12-30", art: "rodelE"}, {d: "2027-01-01", art: "rodelE"}); for (let t = Date.parse("2027-01-06"); t <= Date.parse("2027-03-05"); t += tag) if ([3, 5].includes(new Date(t).getUTCDay())) termine.push({d: new Date(t).toISOString().slice(0, 10), art: "rodelE"});
  termine.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.art === "show" ? -1 : 1);
  const naechste = (heute, std) => termine.filter(t => t.d > heute || t.d === heute && std < 23);

  // o: {termin, wann, wetter, stunden, ruhig, lade(): lädt die 3D-Maschine}
  async function zeige(o) {
    const t = ART[o.termin.art], d = document.createElement("dialog"); d.id = "abend"; d.setAttribute("aria-label", t.name);
    d.innerHTML = `<canvas></canvas><div class="afall" aria-hidden="true"></div><div class="aoben"><div><p class="awann">${o.wann}</p><h2>${t.name}</h2><p>${t.wo}</p></div><button class="frund" data-a="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
     <div class="aunten"><div role="status"><p class="asatz">${t.satz}</p></div><p class="azeit"><b>${t.zeit}</b><br>${o.wetter}</p><div class="aknopf"><a href="${t.link}" target="_blank" rel="noopener">Zum Veranstalter</a></div><p class="aklein">Findet je nach Schnee und Wetter statt. Bilder nachgestellt.</p></div>`;
    document.body.append(d); d.showModal(); document.documentElement.style.overflow = "hidden"; let lauf = 0, b = null; const zu = () => d.close();
    d.addEventListener("close", () => { cancelAnimationFrame(lauf); if (b) { b.beiVerlust = null; b.gl.getExtension("WEBGL_lose_context")?.loseContext(); } document.documentElement.style.overflow = ""; d.remove(); });
    d.addEventListener("click", e => { const k = e.target.closest("[data-a]"); if (!k) return; if (k.dataset.a === "zu") return zu(); });
    try {
      await o.lade(); if (!d.open) return; b = new BERG.Berg(d.querySelector("canvas")); b.beiVerlust = () => { cancelAnimationFrame(lauf); d.classList.add("ohne"); }; const daten = await BERG.ladeGebiet(t.g); if (!d.open) return; b.setzeGebiet(daten); if (!daten.info.rodel) throw new Error("ohne Bahn"); b.abendAn();
      const s = o.stunden, w = s.wetter, nass = w.nass ? Math.min(1, .3 + w.cm * .5) : 0, r = ((w.richtung ?? 300) + 180) * Math.PI / 180, W = {ms: s.ms, wolken: Math.max(Math.min(w.wolken, 88), nass * 92), schneit: nass, cm: w.cm, nassRegen: s.t > 1.8, neu: s.neu, wind: w.wind, boe: w.boeen, wx: Math.sin(r), wz: -Math.cos(r), temp: s.t, grenze: 850, spur: .4, baum: Math.min(1, .45 + s.neu / 20), lift: 1, garage: false, voll: .6, leute: 0, figuren: 0, ich: false, raupen: false, schirme: 0, voegel: false, rauch: .8, wach: 1, zeitraffer: 3, flocken: nass * 3200, abend: 1};
      let davor = 0; if (o.ruhig) { for (let i = 0; i < 110; i++) b.bild(.033, W); d.classList.add("da"); return; }
      const takt = z => { if (!d.isConnected) return; lauf = requestAnimationFrame(takt); if (document.hidden) { davor = 0; return; } const dt = davor ? Math.min(.1, (z - davor) / 1000) : .016; davor = z; try { b.bild(dt, W); } catch (x) { console.warn(x); cancelAnimationFrame(lauf); d.classList.add("ohne"); } }; lauf = requestAnimationFrame(takt); d.classList.add("da");
    } catch (x) { console.warn(x); d.classList.add("ohne"); }
  }
  return {ART, termine, naechste, zeige};
})();
