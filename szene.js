// Alle Zeichnungen: Wettersymbole, Berge, Freerider. Selbst gezeichnet, ohne fremde Bilder oder Logos.
const F = {jacke: "#1f4b4a", jackeHell: "#2f6664", jackeDunkel: "#143534", hose: "#1a1b1f", hoseHell: "#34363d", schwarz: "#0e0f12", rand: "#35c46a", flachs: "#c9bd8e", haut: "#e0a986"};

const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="v-sonne" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc93c"/><stop offset="1" stop-color="#f98f1d"/></linearGradient>
<linearGradient id="v-wolke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e8ee"/><stop offset="1" stop-color="#a7b0bd"/></linearGradient>
<linearGradient id="v-dunkel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c1cc"/><stop offset="1" stop-color="#7d8897"/></linearGradient>
<linearGradient id="v-mond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe6fb"/><stop offset="1" stop-color="#93a5dc"/></linearGradient>
<linearGradient id="v-glas" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4048"/><stop offset=".45" stop-color="#101115"/><stop offset="1" stop-color="#050506"/></linearGradient>
<linearGradient id="v-jacke" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${F.jackeDunkel}"/><stop offset=".5" stop-color="${F.jackeHell}"/><stop offset="1" stop-color="${F.jacke}"/></linearGradient>
<linearGradient id="v-hose" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#101114"/><stop offset=".55" stop-color="#2a2c32"/><stop offset="1" stop-color="#17181c"/></linearGradient>
<pattern id="m-ski" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="4" height="4" fill="#121316"/><rect width="1.1" height="4" fill="#e9e9e6"/></pattern>
<path id="wolke" d="M9 26a7 7 0 0 1-.6-13.9A9.5 9.5 0 0 1 26.6 10 8 8 0 0 1 27 26z"/>
<g id="flocke" stroke="#5a93e8" stroke-width="1.5" stroke-linecap="round"><path d="M0-3v6M-2.6-1.5l5.2 3M-2.6 1.5l5.2-3"/></g>
<symbol id="i-klar" viewBox="0 0 36 36"><circle cx="18" cy="18" r="10" fill="url(#v-sonne)"/><g stroke="#fba72a" stroke-width="2.4" stroke-linecap="round"><path d="M18 2.5v2.8M18 30.700v2.800M2.500 18h2.800M30.700 18h2.800M7 7l2 2M27 27l2 2M29 7l-2 2M9 27l-2 2"/></g></symbol>
<symbol id="i-klar-n" viewBox="0 0 36 36"><path d="M27.500 22.500A11.500 11.500 0 0 1 14 7.200a11.500 11.500 0 1 0 13.500 15.300z" fill="url(#v-mond)"/><circle cx="26" cy="9" r="1.300" fill="#b9c6ee"/><circle cx="31" cy="15" r=".9" fill="#b9c6ee"/></symbol>
<symbol id="i-teils" viewBox="0 0 36 36"><circle cx="14" cy="13" r="8.500" fill="url(#v-sonne)"/><use href="#wolke" transform="translate(5 8) scale(.86)" fill="url(#v-wolke)"/></symbol>
<symbol id="i-teils-n" viewBox="0 0 36 36"><path d="M22 15A8.500 8.500 0 0 1 12 4a8.500 8.500 0 1 0 10 11z" fill="url(#v-mond)"/><use href="#wolke" transform="translate(5 8) scale(.86)" fill="url(#v-wolke)"/></symbol>
<symbol id="i-wolkig" viewBox="0 0 36 36"><use href="#wolke" transform="translate(6 1) scale(.85)" fill="url(#v-dunkel)"/><use href="#wolke" transform="translate(0 6)" fill="url(#v-wolke)"/></symbol>
<symbol id="i-schnee" viewBox="0 0 36 36"><use href="#wolke" transform="translate(0 -3)" fill="url(#v-wolke)"/><use href="#flocke" x="12" y="29"/><use href="#flocke" x="23" y="30"/></symbol>
<symbol id="i-schnee-stark" viewBox="0 0 36 36"><use href="#wolke" transform="translate(0 -4)" fill="url(#v-dunkel)"/><use href="#flocke" x="9" y="27"/><use href="#flocke" x="18" y="31"/><use href="#flocke" x="27" y="27"/></symbol>
<symbol id="i-regen" viewBox="0 0 36 36"><use href="#wolke" transform="translate(0 -3)" fill="url(#v-dunkel)"/><g stroke="#3f7fe0" stroke-width="2.300" stroke-linecap="round"><path d="M12 27l-2 5M19 27l-2 5M26 27l-2 5"/></g></symbol>
<symbol id="i-kopf" viewBox="-26 -30 52 56">
 <path d="M-13 4q0 17 13 18q13-1 13-18z" fill="${F.haut}"/><path d="M-14 13q14 8 28 0l1 8q-15 9-30 0z" fill="#202127"/>
 <path d="M-20 6q-4-34 20-34t20 34l-4 5-3-9h-26l-3 9z" fill="${F.schwarz}"/><path d="M-13-20q5-6 14-6" stroke="#4b4f58" stroke-width="2.200" fill="none" stroke-linecap="round"/>
 <g fill="#3a3d45"><rect x="-8" y="-20" width="4" height="7" rx="2"/><rect x="-2" y="-21" width="4" height="7" rx="2"/><rect x="4" y="-20" width="4" height="7" rx="2"/></g>
 <path d="M-20-6h40v7h-40z" fill="#23252b"/><path d="M-16-9q16-5 32 0q3 9-2 16q-6 3-11-1q-3-2-6 0q-5 4-11 1q-5-7-2-16z" fill="url(#v-glas)" stroke="${F.rand}" stroke-width="2.600"/>
 <path d="M-12-6q6-3 12-2l-9 10q-4-3-3-8z" fill="#fff" opacity=".16"/><path d="M-4 16q4 2.500 8 0" stroke="#8a5038" stroke-width="1.500" fill="none" stroke-linecap="round"/></symbol>
</defs></svg>`;
const symbol = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const ski = (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-64-6q5 6 16 6h92q14 0 24-13" stroke="${F.flachs}" stroke-width="7.500"/><path d="M-62-5q4 5 14 5h92q12 0 21-10" stroke="#121316" stroke-width="5"/><path d="M-46 0h90q8-.500 14-5" stroke="#ececea" stroke-width="2.400" stroke-dasharray="1 2.600" stroke-linecap="butt"/></g>`;

// Im Tiefschnee, Blick nach rechts, Nullpunkt = Ski unter der Bindung
const FAHRER = `<g class="fahrer">
 <g transform="translate(-7 -8)">${ski(0, 0)}<path d="M-9-3h19l-2-13h-14z" fill="#26282e"/></g>
 <path d="M-24-83q-15 9-21-1" stroke="${F.jackeDunkel}" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(16 3)"/><path d="M-31-86l-33 48" stroke="#4a4d55" stroke-width="1.900" stroke-linecap="round"/><circle cx="-31" cy="-85" r="6" fill="${F.schwarz}"/>
 <path d="M-10-20q14-8 13-18q-3-9-14-15" stroke="#0f1013" stroke-width="19" fill="none" stroke-linejoin="round"/>
 ${ski(0, 0)}<path d="M-9-3h21l-3-14h-15z" fill="#2d3037"/><path d="M-7-9h16" stroke="#585c66" stroke-width="1.800"/>
 <path d="M-12-11q2-9 7-14q3-6-2-10q-10-4-17-10l3-18l30-1q15 11 19 22q2 10-8 20q-5 5-9 13z" fill="url(#v-hose)"/>
 <path d="M-1-36q10 2 18-6M4-24q8 1 14-5M-8-14q10 4 19 1M-14-50q8 5 19 5" stroke="${F.hoseHell}" stroke-width="1.500" fill="none" stroke-linecap="round"/>
 <path d="M-27-51q-5-22 11-38q12-10 26-3q9 7 5 21q-3 13-12 24q-15 5-30-4z" fill="url(#v-jacke)"/>
 <g stroke="${F.jackeDunkel}" stroke-width="1.500" fill="none"><path d="M-28-58q14 9 32 4M-28-66q15 9 37 3M-25-74q15 9 40 2M-19-83q14 8 36 2"/></g>
 <g stroke="#4b8683" stroke-width=".9" fill="none" opacity=".7"><path d="M-27-60q14 8 32 4M-27-68q15 8 36 3M-24-76q15 8 38 2"/></g>
 <path d="M50-76l-14 58" stroke="#565a63" stroke-width="2" stroke-linecap="round"/>
 <path d="M4-82q7 16 21 15q11-1 21-9" stroke="${F.jackeDunkel}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4-82q7 16 21 15q11-1 21-9" stroke="${F.jacke}" stroke-width="12.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M3-70l12-7M13-61l8-10M25-60l1-13M35-63l-3-12M44-68l-5-11" stroke="${F.jackeDunkel}" stroke-width="1.400"/><circle cx="50" cy="-79" r="6.500" fill="${F.schwarz}"/><path d="M46-82q4-2 8 1" stroke="#474a52" stroke-width="1.300" fill="none"/>
 <path d="M0-92q8-7 18-1l2 8q-10 6-20 1z" fill="#202127"/>
 <g transform="translate(16 -106) rotate(8)"><path d="M0 11q9 5 14-1l1-10h-13z" fill="${F.haut}"/><path d="M-1 7q8 6 15 1l-1 6q-8 4-14-1z" fill="#202127"/>
  <path d="M-15 1q-2-19 14-20q16 0 18 15l-2 3h-13l-2 13q-13 1-15-11z" fill="${F.schwarz}"/><path d="M-9-11q4-5 10-5" stroke="#50545d" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-14-4l16-1v6l-15 1z" fill="#2a2c33"/>
  <path d="M2-7q9-2 15 1q2 7-1 12q-7 2-13-1q-2-6-1-12z" fill="url(#v-glas)" stroke="${F.rand}" stroke-width="2.300"/><path d="M6-4l5-.500-4 6z" fill="#fff" opacity=".25"/></g>
 <polygon class="lampe" points="34,-112 190,-88 190,-6" fill="#fff4c9"/>
</g>`;

const skiHoch = (x, y, h) => `<g transform="translate(${x} ${y})"><path d="M-6 0v-${h - 12}q0-12 6-12t6 12v${h - 12}z" fill="${F.flachs}"/><path d="M-4 0v-${h - 13}q0-9 4-9t4 9v${h - 13}z" fill="url(#m-ski)"/></g>`;
// Steht neben seinen Ski, Nullpunkt = zwischen den Füßen
const STEHT = `<g class="fahrer">
 ${skiHoch(37, 2, 150)}${skiHoch(50, 3, 150)}<rect x="31" y="-62" width="12" height="9" rx="2" fill="#33363d"/><rect x="44" y="-61" width="12" height="9" rx="2" fill="#33363d"/>
 <path d="M-26-1q0-9 8-10h8q5 1 5 10zM5-1q0-9 5-10h8q8 1 8 10z" fill="#2d3037"/>
 <path d="M-22-68h44q7 28 8 60q-13 5-25 0l-5-36-5 36q-12 5-25 0q1-32 8-60z" fill="url(#v-hose)"/><path d="M-24-22q8 5 17 2M8-20q10 4 19-1M-21-38q7 4 14 1M8-36q8 3 15-2M-24-12q9 4 18 1M7-11q10 4 21 0" stroke="${F.hoseHell}" stroke-width="1.500" fill="none" stroke-linecap="round"/>
 <path d="M20-104q15 4 18 21l3 9" stroke="${F.jackeDunkel}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20-104q15 4 18 21l3 9" stroke="${F.jacke}" stroke-width="13.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M-20-104q-14 6-15 22q0 10 6 18" stroke="${F.jackeDunkel}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M-20-104q-14 6-15 22q0 10 6 18" stroke="${F.jacke}" stroke-width="13.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M-25-62q-3-30 0-44q8-9 25-9t25 9q3 14 0 44q-25 7-50 0z" fill="url(#v-jacke)"/>
 <g stroke="${F.jackeDunkel}" stroke-width="1.500" fill="none"><path d="M-26-70q26 7 52 0M-27-79q27 7 54 0M-27-88q27 7 54 0M-26-97q26 7 52 0M-24-106q24 6 48 0M-42-90l13 3M-42-79l13-1M-37-69l11-5M30-95l10-6M32-85l13-3"/></g>
 <path d="M0-114v55" stroke="${F.schwarz}" stroke-width="1.800"/><path d="M-11-113q11-9 22 0l-1 7q-10 5-20 0z" fill="${F.jackeDunkel}"/>
 <circle cx="42" cy="-71" r="7" fill="${F.schwarz}"/><circle cx="-28" cy="-62" r="7" fill="${F.schwarz}"/>
 <svg x="-23" y="-160" width="46" height="50"><use href="#i-kopf"/></svg></g>`;

const GRATE = {
  schlick: [0,120, 14,104, 24,112, 38,86, 46,97, 55,72, 63,86, 72,62, 81,80, 90,54, 100,74, 109,60, 119,84, 131,70, 142,88, 158,78, 172,96, 190,88, 206,66, 217,76, 233,40, 243,54, 252,47, 268,76, 281,64, 292,82, 305,58, 316,74, 326,66, 340,92, 356,80, 372,98, 386,88, 400,102],
  elfer: [0,96, 22,82, 46,60, 70,34, 88,58, 104,72, 126,92, 150,84, 172,98, 196,92, 214,70, 220,82, 226,54, 233,76, 240,44, 247,72, 254,50, 261,78, 268,62, 276,86, 296,80, 318,98, 344,88, 370,104, 400,94],
  gletscher: [0,92, 30,80, 62,86, 92,64, 118,72, 146,58, 172,70, 200,30, 232,68, 262,60, 292,74, 322,50, 352,68, 380,62, 400,72]};
function berge(g) {
  const p = []; for (let i = 0; i < GRATE[g].length; i += 2) p.push([GRATE[g][i], GRATE[g][i + 1]]);
  const zug = (l, dy = 0) => l.map(q => q[0] + "," + (q[1] + dy)).join(" "), eis = g === "gletscher";
  const schatten = p.slice(0, -1).map((a, i) => p[i + 1][1] > a[1] ? `<polygon points="${a} ${p[i + 1]} ${a[0] + (p[i + 1][0] - a[0]) * .25},${p[i + 1][1] + 26} ${a[0] - 2},${a[1] + 16}"/>` : "").join("");
  const fels = eis ? "" : p.slice(1, -1).map((a, i) => a[1] < p[i][1] && a[1] < p[i + 2][1] ? `<path d="M${a[0] - 5} ${a[1] + 20}l4-12 3 9 3-6 4 16-5 14-5-9z"/>` : "").join("");
  const tannen = (x0, x1, n, y) => Array.from({length: n}, (_, i) => { const x = x0 + (x1 - x0) * i / (n - 1), h = 24 + (i * 37 % 13), b = y(x) + i * 5 % 4;
    return `<path d="M${x} ${b - h}l${h * .24} ${h * .42}h-${h * .08}l${h * .16} ${h * .5}h-${h * .64}l${h * .16}-${h * .5}h-${h * .08}z"/><path class="ts" d="M${x} ${b - h}l${h * .16} ${h * .24}l-${h * .1}-${h * .05}l-${h * .06} ${h * .08}l-${h * .07}-${h * .07}l-${h * .09} ${h * .04}z"/>`; }).join("");
  return `<g class="fern"><polygon points="0,170 ${zug(p.map(q => [400 - q[0], q[1] * .55 + 52]).reverse())} 400,170"/></g>
  <g class="nah"><polygon class="wand" points="0,190 ${zug(p)} 400,190"/><g class="fels">${fels}</g><g class="schatten">${schatten}</g>${eis ? '<path class="spalten" d="M176 78q26 12 52 2M168 92q34 14 70 3M156 108q42 16 90 4M300 78q20 9 42 2M290 92q30 12 62 2"/>' : ""}</g>
  <path class="mitte" d="M0 142q60-26 130-8t150-4 120-10v90H0z"/>
  <g class="lift"><path d="M-10 118L410 60"/><g class="gondel"><path d="M0 0v7"/><rect x="-6" y="7" width="12" height="11" rx="3"/><path class="fenster" d="M-4 10h8v4h-8z"/></g></g>
  ${eis ? "" : `<g class="tannen">${tannen(6, 104, 7, x => 150 - x * .1)}${tannen(308, 396, 6, x => 128 + (x - 300) * .08)}</g>`}`;
}

function szene(g) {
  return `<svg class="bild" viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--h1)"/><stop offset=".72" stop-color="var(--h2)"/></linearGradient>
  <linearGradient id="blende" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".3" stop-color="#fff"/></linearGradient><mask id="weich"><rect width="400" height="230" fill="url(#blende)"/></mask>
  <radialGradient id="schein"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient></defs>
  <g mask="url(#weich)"><rect width="400" height="230" fill="url(#himmel)"/>
  <g class="sterne">${Array.from({length: 34}, (_, i) => `<circle cx="${i * 97 % 400}" cy="${8 + i * 53 % 88}" r="${.6 + i % 3 * .4}"/>`).join("")}</g>
  <g id="sonne"><circle r="85" fill="url(#schein)"/></g>
  <g class="wolken"><use href="#wolke" transform="translate(20 34) scale(2.600 1.700)"/><use href="#wolke" transform="translate(170 18) scale(3.300 1.900)"/><use href="#wolke" transform="translate(300 40) scale(2.700 1.700)"/><use href="#wolke" transform="translate(-70 14) scale(3 1.800)"/></g></g>
  ${berge(g)}
  <path class="hang" d="M0 164q90-24 190 8t210 24v44H0z"/><path class="spur" d="M-4 172q50-18 66-2t52 4 46 14"/><path class="spur" d="M-4 180q46-18 62-3t50 6 48 13"/>
  <rect class="nacht" width="400" height="230"/>
  <g id="figur" role="button" tabindex="0" aria-label="Freerider springen lassen"></g></svg><canvas id="flocken"></canvas>`;
}
