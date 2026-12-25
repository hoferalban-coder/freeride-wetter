// Abendtermine (Nachtshow, Nachtrodeln): Meldung in der App und Vollbild-Szene in 3D. Termine Winter 2026/27 von den Seiten der Veranstalter, Stand 25.12.2026.
const Abend = (() => {
  const SHOW = ["2026-12-26", "2027-01-02", "2027-01-27", "2027-02-03", "2027-02-10", "2027-02-17", "2027-02-24", "2027-03-03"], tag = 864e5;
  const ART = {
    show: {g: "schlick", name: "Night of Colours", wo: "Schlick 2000, Mittelstation Froneben", von: 20.5, zeit: "20:30 Uhr, Bahn ab 19:30", satz: "Skisprünge, Lichtershow und Feuerwerk. Danach Nachtrodeln ins Tal.", h: 1360, link: "https://www.schischule-stubai.at/de/nightshow-2.html", knopf: "Show ansehen"},
    rodelS: {g: "schlick", name: "Nachtrodeln in der Schlick", wo: "Froneben bis ins Tal, 3 km beleuchtet", von: 19.5, zeit: "ab 19:30 Uhr", satz: "Mit der Gondel hinauf und auf der beleuchteten Bahn hinunter.", h: 1300, link: "https://www.schlick2000.at/", knopf: "Mitrodeln"},
    rodelE: {g: "elfer", name: "Nachtrodeln am Elfer", wo: "Neustift, 8 km Rodelbahn", von: 19.5, zeit: "Bahn 19:30 bis 21:00, Licht bis 1:00", satz: "Acht Kilometer beleuchtet, vom Elfer bis nach Neustift.", h: 1500, link: "https://www.elfer.at/", knopf: "Mitrodeln"}};
  const termine = []; for (const d of SHOW) termine.push({d, art: "show"});
  for (let t = Date.parse("2027-01-06"); t <= Date.parse("2027-03-03"); t += 7 * tag) { const d = new Date(t).toISOString().slice(0, 10); if (!SHOW.includes(d)) termine.push({d, art: "rodelS"}); }
  termine.push({d: "2026-12-30", art: "rodelE"}, {d: "2027-01-01", art: "rodelE"}); for (let t = Date.parse("2027-01-06"); t <= Date.parse("2027-03-05"); t += tag) if ([3, 5].includes(new Date(t).getUTCDay())) termine.push({d: new Date(t).toISOString().slice(0, 10), art: "rodelE"});
  termine.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.art === "show" ? -1 : 1);
  const naechste = (heute, std) => termine.filter(t => t.d > heute || t.d === heute && std < 23);

  const teil = () => { const a = new (window.AudioContext ?? window.webkitAudioContext)(), n = a.sampleRate, b = a.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const stoss = (f, laut, dauer, spaet) => { const s = a.createBufferSource(), k = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + spaet; s.buffer = b; k.type = "lowpass"; k.frequency.value = f; g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.001, t + dauer); s.connect(k).connect(g).connect(a.destination); s.start(t); s.stop(t + dauer); };
    const s = a.createBufferSource(), k = a.createBiquadFilter(), g = a.createGain(), r = a.createBuffer(1, n * 2, n), e = r.getChannelData(0); let x = 0; for (let i = 0; i < n * 2; i++) { x = x * .97 + (Math.random() * 2 - 1) * .1; e[i] = x; } s.buffer = r; s.loop = true; k.type = "bandpass"; k.frequency.value = 900; g.gain.value = 0; s.connect(k).connect(g).connect(a.destination); s.start();
    return {knall: () => { stoss(140, 1.3, .9, .18); stoss(2600, .2, .5, .25); for (let i = 0; i < 9; i++) stoss(6000, .07, .05, .6 + Math.random() * .8); }, rutsch: () => { g.gain.value = .35; }, aus: () => a.close()}; };

  // o: {termin, wann, wetter, stunden, ruhig, lade(): lädt die 3D-Maschine}
  async function zeige(o) {
    const t = ART[o.termin.art], show = o.termin.art === "show", d = document.createElement("dialog"); d.id = "abend"; d.setAttribute("aria-label", t.name);
    d.innerHTML = `<canvas></canvas><div class="afall" aria-hidden="true"></div><div class="aoben"><div><p class="awann">${o.wann}</p><h2>${show ? [...t.name].map((c, i) => `<span style="--i:${i}">${c === " " ? "&nbsp;" : c}</span>`).join("") : t.name}</h2><p>${t.wo}</p></div><button class="frund" data-a="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
     <div class="aunten"><p class="asatz">${t.satz}</p><p><b>${t.zeit}</b><br>${o.wetter}</p><p class="aklein">Je nach Schneelage und Wetter. Vorher beim Veranstalter nachschauen, ob es stattfindet. Die Szene ist nachgestellt.</p><div><button data-a="ton" aria-pressed="false">Ton an</button><a href="${t.link}" target="_blank" rel="noopener">Zum Veranstalter</a></div></div>`;
    document.body.append(d); d.showModal(); document.documentElement.style.overflow = "hidden"; let ton = null, lauf = 0, b = null; const zu = () => d.close();
    d.addEventListener("close", () => { cancelAnimationFrame(lauf); ton?.aus(); if (b) { b.beiVerlust = null; b.gl.getExtension("WEBGL_lose_context")?.loseContext(); } document.documentElement.style.overflow = ""; d.remove(); });
    d.addEventListener("click", e => { const k = e.target.closest("[data-a]"); if (!k) return; if (k.dataset.a === "zu") return zu(); if (ton) { ton.aus(); ton = null; } else try { ton = teil(); if (!show) ton.rutsch(); } catch {} k.setAttribute("aria-pressed", !!ton); k.textContent = ton ? "Ton aus" : "Ton an"; });
    try {
      await o.lade(); if (!d.open) return; b = new BERG.Berg(d.querySelector("canvas")); b.beiVerlust = () => { cancelAnimationFrame(lauf); d.classList.add("ohne"); }; const daten = await BERG.ladeGebiet(t.g); if (!d.open) return; b.setzeGebiet(daten); if (!daten.info.rodel) throw new Error("ohne Bahn"); b.abendAn(show ? "show" : "rodel"); b.beiKnall = () => ton?.knall();
      const s = o.stunden, w = s.wetter, nass = w.nass ? Math.min(1, .3 + w.cm * .5) : 0, r = ((w.richtung ?? 300) + 180) * Math.PI / 180, W = {ms: s.ms, wolken: Math.max(Math.min(w.wolken, 88), nass * 92), schneit: nass, cm: w.cm, nassRegen: s.t > 1.8, neu: s.neu, wind: w.wind, boe: w.boeen, wx: Math.sin(r), wz: -Math.cos(r), temp: s.t, grenze: 850, spur: .4, baum: Math.min(1, .45 + s.neu / 20), lift: 1, garage: false, voll: .6, leute: 0, figuren: 0, ich: false, raupen: false, schirme: 0, voegel: false, rauch: .8, wach: 1, zeitraffer: 3, flocken: nass * 3200, abend: 1};
      let davor = 0; if (o.ruhig) { for (let i = 0; i < 90; i++) b.bild(.033, W); d.classList.add("da"); return; }
      const takt = z => { if (!d.isConnected) return; lauf = requestAnimationFrame(takt); if (document.hidden) { davor = 0; return; } const dt = davor ? Math.min(.1, (z - davor) / 1000) : .016; davor = z; try { b.bild(dt, W); } catch (x) { console.warn(x); cancelAnimationFrame(lauf); d.classList.add("ohne"); } }; lauf = requestAnimationFrame(takt); d.classList.add("da");
    } catch (x) { console.warn(x); d.classList.add("ohne"); }
  }
  return {ART, termine, naechste, zeige};
})();
