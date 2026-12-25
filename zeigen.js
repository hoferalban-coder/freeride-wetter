// Skitag in 3D, Teil 5: Pisten, Lifte und Hütten einblenden, antippen, hinzoomen
{
const {vs, kopf} = BERG.bau, {norm, kreuz, misch, stufe, Berg} = BERG, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), W = 3584;
// Bunte Linien am Boden. Der helle Strich läuft bei Pisten bergab, bei Liften bergauf
BERG.P.band = [vs(`layout(location=0) in vec2 aG;layout(location=1) in vec4 aA;layout(location=2) in vec4 aB;layout(location=3) in vec4 aC;uniform mat4 uVP;uniform vec2 uBild;uniform float uBreit;out vec4 vC;out vec2 vU;out vec3 vP;
void main(){vec4 a=uVP*vec4(aA.xyz,1.),b=uVP*vec4(aB.xyz,1.),p=aG.y<.5?a:b;vec2 d=(b.xy/max(b.w,.1)-a.xy/max(a.w,.1))*uBild;float l=max(length(d),1e-3);d/=l;float w=clamp(5200./max(p.w,1.),1.6,3.8)*uBreit*(aC.w>1.5?1.7:1.);
  p.xy+=(vec2(-d.y,d.x)*aG.x+d*(aG.y*2.-1.)*.35)*w/uBild*p.w;p.z-=.0006*p.w;vC=aC;vU=vec2(aG.x,mix(aA.w,aB.w,aG.y));vP=aG.y<.5?aA.xyz:aB.xyz;gl_Position=a.w<.5||b.w<.5?vec4(2,2,2,1):p;}`), kopf + `in vec4 vC;in vec2 vU;in vec3 vP;out vec4 o;uniform float uAlpha,uLauf;
void main(){float r=abs(vU.x),k=smoothstep(1.,.72,r);vec3 c=mix(vec3(1.),vC.rgb,smoothstep(.82,.6,r));float s=fract(vU.y/90.-uLauf*.55),f=smoothstep(.0,.55,s)*smoothstep(1.,.93,s);c=mix(c,vec3(1.),f*.5*smoothstep(.7,.1,r));o=vec4(c,k*uAlpha*(vC.w>1.5?1.:.9));}`];
const FARBE = {b: [.05, .36, .86], r: [.83, .1, .09], s: [.06, .07, .09], lift: [.98, .62, .06]};
Object.assign(Berg.prototype, {
  zeigeAn: {piste: false, lift: false, huette: true, gipfel: true},
  bandDaten() {
    const s = [], lege = (p, hoch, f, wahl, um) => { let l = 0, alt = null; const q = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14)) : 1; for (let k = i ? 1 : 0; k <= (i ? n : 0); k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, y = this.hoehe(x, z) + hoch; if (alt) l += Math.hypot(x - alt[0], z - alt[2]); alt = [x, y, z]; q.push([x, y, z, l]); } } if (um) q.reverse().forEach(e => { e[3] = l - e[3]; }); for (let i = 1; i < q.length; i++) s.push(...q[i - 1], ...q[i], ...f, wahl ? 2 : 1); };
    for (const w of this.d.wege.piste) if (this.zeigeAn.piste || this.auswahl === w) lege(BERG.rund(w.p), 1.6, FARBE[w.s], this.auswahl === w);
    for (const [i, w] of this.d.wege.lift.entries()) if (this.zeigeAn.lift || this.auswahl === w) lege(w.p, 9, FARBE.lift, this.auswahl === w);
    const gl = this.gl, d = new Float32Array(s); this.bandN = s.length / 12; if (!this.bandB) this.bandB = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.bandB); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); this.bandV ??= this.feld([[this.strichEck, 0, 2, 2, 0], [this.bandB, 1, 4, 12, 0, 1], [this.bandB, 2, 4, 12, 4, 1], [this.bandB, 3, 4, 12, 8, 1]]);
  },
  zeichneBand() { if (!this.bandN || this.art === "mit" || this.hangS || this.ab) return; const gl = this.gl, u = {uBreit: Math.max(1, this.hh / 900), uLauf: this.still ? 0 : this.zeit % 1000}; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.bandV); gl.depthFunc(gl.GREATER); this.nimm("band", {...u, uAlpha: .22}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bandN); gl.depthFunc(gl.LEQUAL); this.nimm("band", {...u, uAlpha: .95}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bandN); gl.depthMask(true); gl.disable(gl.BLEND); },
  zeigen(k, an) { this.zeigeAn = {...this.zeigeAn, [k]: an}; this.bandDaten(); },
  waehleWeg(w) { this.auswahl = w; this.bandDaten(); },
  // Punkt im Gelände unter dem Finger
  strahl(px, py) {
    const q = this.c.getBoundingClientRect(), sx = (px - q.left) / q.width * 2 - 1, sy = 1 - (py - q.top) / q.height * 2, [tx, ty] = this.u.uTan, {uR: r, uU: u, uV: v} = this.u, d = norm([0, 1, 2].map(i => v[i] + r[i] * sx * tx + u[i] * sy * ty)), a = this.auge; let t = 5, alt = 5;
    for (let i = 0; i < 700 && t < 14000; i++) { const x = a[0] + d[0] * t, y = a[1] + d[1] * t, z = a[2] + d[2] * t; if (Math.abs(x) < W - 8 && Math.abs(z) < W - 8) { const h = y - this.hoehe(x, z); if (h < 0) { let lo = alt, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (a[1] + d[1] * m < this.hoehe(a[0] + d[0] * m, a[2] + d[2] * m)) hi = m; else lo = m; } const e = [a[0] + d[0] * hi, 0, a[2] + d[2] * hi]; e[1] = this.hoehe(e[0], e[2]); return e; } alt = t; t += Math.max(3, h * .5); } else { alt = t; t += 40; } }
    return null;
  },
  setzZiel(x, z) { const k = this.kam; x = klemm(x, -W + 60, W - 60); z = klemm(z, -W + 60, W - 60); k.ziel = [x, misch([k.ziel[1]], [this.hoehe(x, z) + 6], stufe(3200, 900, k.dist))[0], z]; },
  // Ziel verschieben: der Boden folgt dem Finger
  schiebe(dx, dy) { if (this.hangS || this.art !== "flug") return; const k = this.kam, m = k.dist * 2 * this.u.uTan[1] / this.c.clientHeight, s = Math.sin(k.yaw), c = Math.cos(k.yaw), t = 1 / Math.max(.35, Math.sin(k.pitch)); this.ruheBis = this.zeit + 6; this.setzZiel(k.ziel[0] - (c * dx + s * dy * t) * m, k.ziel[2] - (-s * dx + c * dy * t) * m); },
  // Hinzoomen auf die Stelle unter den Fingern
  zoomeAuf(f, x, y) { if (this.hangS || this.art !== "flug") return this.zoome(f); const k = this.kam, vor = k.dist; this.zoome(f); const t = 1 - k.dist / vor; if (t > 0 && x !== undefined) { const p = this.strahl(x, y); if (p) { this.setzZiel(k.ziel[0] + (p[0] - k.ziel[0]) * t, k.ziel[2] + (p[2] - k.ziel[2]) * t); return; } } this.setzZiel(k.ziel[0], k.ziel[2]); },
  hin(x, z, dist = 330, pitch = .42) {
    if (this.art !== "flug") this.waehle("flug"); this.umschalten(); this.ruheBis = this.zeit + 4; const y = this.hoehe(x, z) + 8, z0 = [x, y, z]; let b = null; for (let i = 0; i < 24; i++) { const w = this.kam.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, e = [x + Math.sin(w) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(w) * Math.cos(pitch) * dist], drin = Math.abs(e[0]) < W - 60 && Math.abs(e[2]) < W - 60, s = (drin && this.frei(e, z0) && e[1] > this.hoehe(e[0], e[2]) + 25 ? 0 : 5) + i * .09; if (!b || s < b[0]) b = [s, w]; }
    this.kam = {ziel: z0, yaw: b[1], pitch, dist};
  },
  // Ganze Piste oder ganzen Lift ins Bild holen
  hinWeg(w) { const p = w.p, x = p.map(q => q[0]), z = p.map(q => q[1]), mx = (Math.min(...x) + Math.max(...x)) / 2, mz = (Math.min(...z) + Math.max(...z)) / 2, gr = Math.hypot(Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)), a = p[0], b = p[p.length - 1], ab = this.hoehe(...a) > this.hoehe(...b) ? [b[0] - a[0], b[1] - a[1]] : [a[0] - b[0], a[1] - b[1]]; this.kam.yaw = Math.atan2(ab[0], ab[1]) + .35; this.hin(mx, mz, klemm(gr * 1.75, 420, 4200), .5); },
  // Was liegt nahe am angetippten Punkt?
  naheWeg(p) { let b = null; const r = klemm(this.kam.dist * .035, 18, 60); for (const w of this.d.wege.piste) { if (!w.n && !w.r) continue; for (let i = 1; i < w.p.length; i++) { const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i], dx = bx - ax, dz = bz - az, t = klemm(((p[0] - ax) * dx + (p[2] - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(p[0] - ax - dx * t, p[2] - az - dz * t); if (d < r && (!b || d < b[0])) b = [d, w]; } } return b?.[1]; }
});
BERG.ORTE = {schlick: [["Mittelstation Froneben", 2939, -1341], ["Kreuzjoch", 1018, -60], ["Sennjoch", 160, 740], ["Schlickerboden", 640, -1040], ["Galtbergbahn oben", 1983, -651]], elfer: [["Bergstation", 520, -800], ["Elferhütte", 253, -406], ["Hölltal", 757, -1300], ["Talstation", -300, -2140]], serles: [["Koppeneck", 540, -760], ["Ochsenhütte", 1069, -651], ["Talstation Mieders", -570, -2290]], gletscher: [["Eisgrat", -590, 245], ["Gamsgarten", -260, -800], ["Mittelstation Fernau", 1330, -890], ["Schaufeljoch", -911, 1350], ["Daunjoch", -1701, -1375], ["Talstation Mutterberg", 2900, -2690]]};
}
{
const {norm, misch, stufe, Berg} = BERG, klemm = (x, a, b) => Math.min(b, Math.max(a, x));
// Ecken abrunden, damit Linien und Fahrt weich laufen
const rund = p => { for (let r = 0; r < 3; r++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); p = q; } return p; };
BERG.rund = rund;
Object.assign(Berg.prototype, {
  // Schöne lange Abfahrten: eher blau, mit gleichmäßigem Gefälle
  fahrtWege() { const l = this.d.wege.piste.filter(q => q.l > 350 && (q.n || q.r)).map(q => [q, q.l * Math.exp(-((((q.o - q.u) / q.l - .19) / .07) ** 2)) * (q.s === "b" ? 1.4 : q.s === "r" ? 1 : .4)]).sort((a, b) => b[1] - a[1]); return (l.length ? l : this.d.wege.piste.map(q => [q])).slice(0, 5).map(q => this.fahrtWeg(q[0])); },
  fahrtWeg(q) { const w = this.linie(rund(q.p)); w.info = q; return w; },
  // Eine bestimmte Piste fahren
  fahrePiste(q) { const w = this.fahrtWeg(q); this.ichWege = [w]; this.ichNeu(w); },
  ichNeu(w) { const i = this.ich; i.weg = w; i.s = Math.min(30, w.lang * .15); i.v = 6; i.gl = i.vor = null; i.zug = []; i.spur = []; i.platz = undefined; i.neig = 0; this.rolle = 0; const q = this.auf(w, i.s, {}); i.x = q.x; i.z = q.z; i.y = this.hoehe(q.x, q.z); i.yaw = Math.atan2(q.dx, q.dz); },
  // Kamera beim Mitfahren: weich hinterher, legt sich leicht mit in die Kurve. Oder aus Sicht der Helmkamera
  fahrtKamera(dt) {
    const i = this.ich, a = {}, b = {}; this.auf(i.weg, i.s, a); this.auf(i.weg, Math.min(i.weg.lang, i.s + 38), b); if (this.zeit > this.ruheBis) this.umsehen = (this.umsehen ?? 0) * Math.exp(-dt * 1.2); const um = this.umsehen ?? 0, n = i.neig ?? 0; this.rolle = (this.rolle ?? 0) + (n * (this.helm ? .42 : .16) - (this.rolle ?? 0)) * (1 - Math.exp(-dt * 5));
    if (this.helm) { const w = i.yaw + um, e = [i.x - Math.cos(i.yaw) * n * .5 - Math.sin(i.yaw) * .55, i.y + 1.68, i.z + Math.sin(i.yaw) * n * .5 - Math.cos(i.yaw) * .55], k = 6, z = [i.x + Math.sin(w) * k, 0, i.z + Math.cos(w) * k]; z[1] = this.hoehe(z[0], z[2]) + .25; const v = norm(z.map((x, j) => x - e[j])); i.vor = i.vor ? norm(i.vor.map((x, j) => x + (v[j] - x) * (1 - Math.exp(-dt * 7)))) : v; return [e, i.vor]; }
    const richt = Math.atan2(b.x - i.x || a.dx, b.z - i.z || a.dz) + um, quer = this.b > this.hh, weit = (this.weit ?? 1) * (quer ? 1.5 : 1), ab = (4.9 + (i.v ?? 12) * .07) * weit, z = [i.x - Math.sin(richt) * ab, 0, i.z - Math.cos(richt) * ab]; z[1] = Math.max(this.hoehe(z[0], z[2]) + 1.7, i.y + 2.15 * weit); if (!i.gl) i.gl = z.slice(); const q = 1 - Math.exp(-dt * 5); i.gl = i.gl.map((x, j) => x + (z[j] - x) * q);
    const e = i.gl.slice(), v = norm([i.x + Math.sin(richt) * 9 - e[0], i.y + (quer ? -.1 : .75) - e[1], i.z + Math.cos(richt) * 9 - e[2]]); i.vor = i.vor ? norm(i.vor.map((x, j) => x + (v[j] - x) * (1 - Math.exp(-dt * 6)))) : v; return [e, i.vor];
  },
  // Skifahrer aus der Nähe: bewegt sich mit, Kanten werfen Schnee auf
  skiNah(f, o, dt) {
    this.teileAn();
    const n = f.neig, kraft = Math.abs(n), frisch = this.u.uFrisch, seite = n > 0 ? -1 : 1, sx = Math.sin(f.yaw), cz = Math.cos(f.yaw);
    this.figur([f.x, f.y - .02, f.z], f.yaw, {art: "ski", ski: true, neig: n * 1.15, tief: .28 + kraft * .75 + .05 * Math.sin(this.zeit * 9 + f.ph), t: this.zeit, ph: f.ph, ...o});
    if (kraft > .1) for (let k = 0; k < (o.ich ? 5 : 2); k++) { const z = Math.random() * 1.3 - .75, q = seite * (.25 + Math.random() * .25); this.staub(f.x + sx * z + cz * q, f.y + .06 + Math.random() * .16, f.z + cz * z - sx * q, .14 + Math.random() * .34, kraft * .62, 0, Math.random()); }
    if (o.ich && kraft > .16 && this.sprueh?.length < 240) for (let k = 0; k < 3; k++) this.sprueh.push({x: f.x - sx * .5 + cz * seite * .3, y: f.y + .08, z: f.z - cz * .5 - sx * seite * .3, vx: cz * seite * (1.5 + Math.random() * 3.4) + sx * 4, vy: .8 + Math.random() * 2.6 * kraft, vz: -sx * seite * (1.5 + Math.random() * 3.4) + cz * 4, r: .05 + Math.random() * .16, l: 1, w: .8 + Math.random() * .9, q: Math.random(), a: .3 + .5 * kraft});
  },
  spruehTakt(dt) { const l = this.sprueh ??= []; for (const p of l) { p.vy -= 5 * dt; p.x += p.vx * dt; p.y = Math.max(p.y + p.vy * dt, this.hoehe(p.x, p.z) + .03); p.z += p.vz * dt; p.vx *= Math.exp(-dt * 1.4); p.vz *= Math.exp(-dt * 1.4); p.r += dt * .85; p.l -= dt * p.w; if (p.l > 0) this.staub(p.x, p.y, p.z, p.r, p.a * p.l, 0, p.q); } this.sprueh = l.filter(p => p.l > 0); }
});
}
