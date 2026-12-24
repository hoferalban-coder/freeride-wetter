// Skitag in 3D, Teil 2: Gelände laden, bewegen, zeichnen. Alle Längen in Metern: x Ost, y Höhe, z Süd.
{
const {mal, sicht, linse, norm, kreuz, misch, stufe, kurve, gestirne} = BERG, PI = Math.PI, W = 3584, N = 1024;
const zufall = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
const FERNMITTE = [4413500, 2662000];
const ORT = {
  schlick: {mitte: [4419200, 2671000], fels: [.47, .44, .4], basis: [3350, 2620], ziel: [-150, 2080, 250], blick: {yaw: 2.42, pitch: .2, dist: 3300}, cam: "Sennjochhütte", camYaw: -.62, camPitch: -.02, licht: 1},
  elfer: {mitte: [4421000, 2665100], fels: [.42, .4, .37], basis: [3300, 2560], ziel: [-150, 1960, -450], blick: {yaw: -2.75, pitch: .24, dist: 3500}, cam: "Elferhütte", camYaw: -.42, camPitch: -.1, licht: 1},
  gletscher: {mitte: [4406500, 2653500], fels: [.3, .265, .235], basis: [4050, 3230], ziel: [-700, 2780, 200], blick: {yaw: 2.55, pitch: .21, dist: 3900}, cam: "Eisgrat Panoramarestaurant", camYaw: 2.9, camPitch: .04, licht: 0}};
const JACKEN = [0xd2342c, 0x1f6fc4, 0xf0a21c, 0x2f8f4e, 0x7c3fa0, 0xe8e4da, 0x20242c, 0xe2568a, 0x18a0b0, 0xf26b21, 0x44566c, 0xc8d63a], HOSEN = [0x1b1d22, 0x2b3440, 0x4a4436, 0x26323a, 0x6a6f74, 0x20304a];

// Kleine Formen aus Quadern ---------------------------------------------------------
class Form {
  constructor() { this.v = []; }
  flaeche(a, b, c, d, f) { const n = norm(kreuz([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])); for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) this.v.push(...p, f, ...n); return this; }
  // Quader zwischen zwei Punkten, Breite w (quer), Tiefe t
  stab(a, b, w, t, f) {
    const l = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), q = Math.abs(l[0]) > .9 ? [0, 0, 1] : [1, 0, 0], v = norm(kreuz(l, q)), u = kreuz(v, l);
    const e = (p, i, j) => p.map((x, k) => x + u[k] * i * w / 2 + v[k] * j * t / 2), A = [e(a, -1, -1), e(a, 1, -1), e(a, 1, 1), e(a, -1, 1)], B = [e(b, -1, -1), e(b, 1, -1), e(b, 1, 1), e(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.flaeche(A[i], A[j], B[j], B[i], f); } return this.flaeche(B[0], B[1], B[2], B[3], f).flaeche(A[3], A[2], A[1], A[0], f);
  }
  // Runde Glieder mit weichem Licht: Kegelstumpf mit Kugelenden
  rohr(a, b, r1, r2, f, n = 9, platt = 1) {
    const l = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), q = Math.abs(l[0]) > .9 ? [0, 0, 1] : [1, 0, 0], v = norm(kreuz(l, q)), u = kreuz(v, l), ring = [[a, r1 * .1, -r1 * .75, -1], [a, r1 * .72, -r1 * .5, -.7], [a, r1, 0, -.1], [b, r2, 0, .1], [b, r2 * .72, r2 * .5, .7], [b, r2 * .1, r2 * .75, 1]];
    const p = (k, i) => { const [m, r, s, h] = ring[k], w = i / n * 2 * PI, c = Math.cos(w), d = Math.sin(w) * platt, e = Math.sqrt(1 - h * h * .98); return [m.map((x, j) => x + l[j] * s + (u[j] * c + v[j] * d) * r), norm(l.map((x, j) => x * h + (u[j] * c + v[j] * d) * e))]; };
    const put = ([o, nn]) => this.v.push(...o, f, ...nn); for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) { const A = p(k, i), B = p(k, i + 1), C = p(k + 1, i + 1), D = p(k + 1, i); put(A); put(B); put(C); put(A); put(C); put(D); } return this;
  }
  kiste(x, y, z, w, h, t, f) { return this.stab([x, y, z], [x, y + h, z], w, t, f); }
}
function formen() {
  // n: Seiten je Glied, baggy: Hosenweite
  const mensch = (F, sitz, A, B, brille, dy = 0, dx = 0, n = 5, baggy = 1) => { const p = (x, y, z) => [x + dx, y + dy, z];
    for (const s of [-.17, .17]) { if (!sitz) { F.stab(p(s, .04, -.8), p(s, .04, .85), .115, .035, 3).stab(p(s, .045, .84), p(s, .12, 1), .11, .03, 3).stab(p(s, .045, -.79), p(s, .09, -.92), .11, .03, 3); if (n > 6) F.stab(p(s, .062, .35), p(s, .062, .75), .07, .012, 1).stab(p(s, .06, -.3), p(s, .1, .3), .07, .05, 2); }
      const kz = sitz ? .36 : .27, kn = p(s * (sitz ? 1 : 1.12), sitz ? .56 : .52, kz), hu = p(s * .62, sitz ? .62 : .86, -.12); F.rohr(p(s, .12, -.04), p(s, .3, .05), .085, .095, 2, n).rohr(p(s, .26, .02), kn, .105 * baggy, .11 * baggy, B, n).rohr(kn, hu, .11 * baggy, .135 * baggy, B, n);
      const sc = p(s * 1.35, sitz ? 1.12 : 1.36, .1), el = p(s * 2.15, sitz ? .88 : 1.1, .26), ha = p(s * 1.95, sitz ? .82 : 1.06, .54); F.rohr(sc, el, .1, .085, A, n).rohr(el, ha, .085, .07, A, n).rohr(ha, p(s * 1.9, sitz ? .82 : 1.05, .62), .06, .055, 2, n); if (!sitz) F.stab(p(s * 1.95, 1.14, .62), p(s * 2.7, .1, -.2), .022, .022, 3); }
    const h = sitz ? .6 : .86, m = p(0, h + .26, -.04); F.rohr(p(0, h, -.13), m, .17, .19, A, n + 2, .8).rohr(m, p(0, h + .5, .08), .19, .17, A, n + 2, .85); if (n > 6) for (const t of [.1, .2, .3, .4]) F.rohr(p(0, h + t, -.12 + t * .4), p(0, h + t + .02, -.11 + t * .4), .197, .197, A, n + 2, .87);
    return F.rohr(p(0, h + .56, .12), p(0, h + .66, .16), .08, .09, 4, n).rohr(p(0, h + .74, .16), p(0, h + .82, .17), .135, .14, 2, n + 2).stab(p(0, h + .72, .295), p(0, h + .82, .305), .2, .05, brille); };
  const haus = new Form().kiste(0, 0, 0, 11, 4.6, 9, 0).kiste(0, 2.5, 0, 11.3, 2.2, 9.3, 5);
  haus.flaeche([-6.4, 4.4, -5.4], [-6.4, 4.4, 5.4], [0, 7.6, 5.4], [0, 7.6, -5.4], 6).flaeche([6.4, 4.4, 5.4], [6.4, 4.4, -5.4], [0, 7.6, -5.4], [0, 7.6, 5.4], 6).flaeche([-5.6, 4.6, 4.6], [5.6, 4.6, 4.6], [0, 7.4, 4.6], null, 5).flaeche([5.6, 4.6, -4.6], [-5.6, 4.6, -4.6], [0, 7.4, -4.6], null, 5).kiste(2.4, 5, 1, 1, 3.4, 1, 0);
  for (const s of [-1, 1]) for (const x of [-3.4, 0, 3.4]) haus.kiste(x, 1.2, s * 4.6, 1.5, 1.3, .3, 7).kiste(x, 3.1, s * 4.75, 1.3, 1, .3, 7);
  for (const s of [-1, 1]) for (const z of [-2.2, 2.2]) haus.kiste(s * 5.6, 1.2, z, .3, 1.3, 1.5, 7);
  const schirm = new Form(); for (let i = -4; i < 4; i++) { const p = k => [k * 1.35, 7.4 - k * k * .16, 0], a = p(i), b = p(i + 1), q = (o, z, y) => [o[0], o[1] + y, z]; schirm.flaeche(q(a, 1.3, 0), q(b, 1.3, 0), q(b, -1.4, -.25), q(a, -1.4, -.25), i & 1 ? 0 : 1).flaeche(q(a, -1.4, -.3), q(b, -1.4, -.3), q(b, 1.3, -.1), q(a, 1.3, -.1), i & 1 ? 0 : 1); }
  schirm.kiste(0, 0, 0, .5, 1.1, .8, 2); for (const s of [-1, 1]) schirm.stab([s * .2, .9, 0], [s * 3.6, 6.2, 0], .05, .05, 2).stab([s * .15, .9, 0], [s * 1.4, 7, 0], .05, .05, 2);
  const gondel = new Form().stab([0, 0, 0], [0, -1.5, 0], .12, .12, 2).kiste(0, -1.75, 0, 1.7, .22, 2, 0).kiste(0, -2.7, 0, 1.75, 1, 2.05, 2).kiste(0, -3.8, 0, 1.8, 1.1, 2.1, 0).kiste(0, -3.3, 0, 1.86, .16, 2.16, 1);
  const sessel = (F, k) => { F.stab([0, 0, 0], [0, -2.1, 0], .1, .1, 2).stab([-1.3, -2.1, -.1], [1.3, -2.1, -.1], .1, .1, 2).kiste(0, -3.1, .1, 2.6, .12, .6, 2).kiste(0, -3, -.25, 2.6, .75, .1, 2); if (k) for (const [x, a, b] of [[-.8, 0, 1], [0, 1, 0], [.8, 0, 1]]) mensch(F, true, a, 2, 4, -3.55, x); return F; };
  const raupe = new Form().kiste(-1.6, 0, 0, 1.1, 1, 5.4, 2).kiste(1.6, 0, 0, 1.1, 1, 5.4, 2).kiste(0, .7, -.7, 2.6, 1, 4, 0).kiste(0, 1.5, .9, 2.1, 1.4, 1.9, 2).kiste(0, 2.9, .8, 2.2, .15, 2, 0).stab([-2.4, .1, 3.7], [2.4, .1, 3.7], .2, 1.2, 0).stab([-2.4, .2, -3.8], [2.4, .2, -3.8], .4, .9, 2).stab([-.8, .8, 2.4], [-.8, .4, 3.6], .2, .2, 2).stab([.8, .8, 2.4], [.8, .4, 3.6], .2, .2, 2);
  const vogel = y => new Form().stab([0, 0, -.35], [0, 0, .4], .12, .1, 2).flaeche([0, 0, .2], [.9, y, 0], [0, 0, -.2], null, 2).flaeche([0, 0, -.2], [-.9, y, 0], [0, 0, .2], null, 2).flaeche([0, 0, -.2], [.9, y, 0], [0, 0, .2], null, 2).flaeche([0, 0, .2], [-.9, y, 0], [0, 0, -.2], null, 2);
  return {fahrer: mensch(new Form(), false, 0, 1, 4), alban: mensch(new Form(), false, 0, 2, 1, 0, 0, 12, 1.28), haus, gondel, sessel: sessel(new Form(), 0), voll: sessel(new Form(), 1), raupe, schirm, vogel1: vogel(.45), vogel2: vogel(-.25),
    station: new Form().kiste(0, 0, 0, 9, 5, 13, 0).kiste(0, 5, 0, 10, .9, 14, 6).kiste(0, 1, 6.4, 5, 2.6, .5, 7).kiste(0, 1, -6.4, 5, 2.6, .5, 7)};
}

// Laden -------------------------------------------------------------------------------
const vorrat = {};
async function entpackt(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); }
const bild = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return createImageBitmap(await r.blob(), {colorSpaceConversion: "none", premultiplyAlpha: "none"}); };
function hoehenAus(b, ab, n, faktor, basis) { const o = new Float32Array(n * n), m = n * n; for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) { let d = b[ab + i] << 8 | b[ab + m + i]; if (d > 32767) d -= 65536; o[i] = d + (k ? o[i - 1] : j ? o[i - n] : 0); } for (let i = 0; i < m; i++) o[i] = o[i] * faktor + basis; return o; }
async function ladeGebiet(g, melde) {
  const teile = [entpackt(`berg/${g}.bin`), bild(`berg/${g}-fein.webp`), bild(`berg/${g}-fels.webp`), bild(`berg/${g}-maske.webp`), vorrat.fern ?? entpackt("berg/fern.bin"), vorrat.wolken ?? entpackt("berg/wolken.bin")]; let fertig = 0;
  teile.forEach(t => Promise.resolve(t).then(() => melde?.(++fertig / teile.length), () => {}));
  const [b, fein, fels, maske, fern, wolken] = await Promise.all(teile); vorrat.fern = fern; vorrat.wolken = wolken;
  const l = new DataView(b.buffer).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + l))), n = 4 + l, h = hoehenAus(b, n, N, .25, info.basis), bn = info.baum, k = n + 2 * N * N;
  const u16 = a => new Uint16Array(b.slice(a, a + bn * 2).buffer), bx = u16(k), bz = u16(k + bn * 2), bh = b.subarray(k + bn * 4, k + bn * 5);
  return {g, info, h, bx, bz, bh, fein, fels, maske, fern: hoehenAus(fern, 0, 512, 4, 0), wolken};
}

class Berg {
  constructor(canvas) {
    this.c = canvas; const gl = this.gl = canvas.getContext("webgl2", {antialias: false, alpha: false, powerPreference: "high-performance"}); if (!gl) throw new Error("kein WebGL 2");
    this.fein = 1; this.prog = {}; this.zeit = 0; this.drift = [0, 0, 0]; this.fall = [0, 0, 0]; this.nr = 0; this.mittel = 16; this.schild = [];
    this.kam = {yaw: 0, pitch: .3, dist: 3000, ziel: [0, 2000, 0]}; this.art = "flug"; this.auge = [0, 3000, 3000]; this.vor = [0, 0, -1]; this.wechsel = 0; this.ruheBis = 0;
    for (const [k, [v, f]] of Object.entries(BERG.P)) this.prog[k] = this.programm(k, v, f); this.formen();
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.verloren = true; this.beiVerlust?.(); });
  }
  programm(name, v, f) {
    const gl = this.gl, p = gl.createProgram(); for (const [t, q] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); gl.attachShader(p, s); s.q = name; }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ": " + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(" ") + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace("[0]", ""); u[n] = [gl.getUniformLocation(p, a.name), a.type]; } return {p, u};
  }
  nimm(name, extra = {}) {
    const gl = this.gl, {p, u} = this.prog[name]; gl.useProgram(p); let t = 0;
    for (const [n, [o, art]] of Object.entries(u)) { const w = extra[n] ?? this.u[n]; if (w === undefined) throw new Error(name + " braucht " + n);
      if (art === gl.SAMPLER_2D || art === gl.SAMPLER_3D) { gl.activeTexture(gl.TEXTURE0 + t); gl.bindTexture(art === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, w); gl.uniform1i(o, t++); }
      else if (art === gl.FLOAT) gl.uniform1f(o, w); else if (art === gl.INT) gl.uniform1i(o, w); else if (art === gl.FLOAT_VEC2) gl.uniform2fv(o, w); else if (art === gl.FLOAT_VEC3) gl.uniform3fv(o, w); else if (art === gl.FLOAT_VEC4) gl.uniform4fv(o, w); else gl.uniformMatrix4fv(o, false, w); }
  }
  tex(intern, w, h, format, typ, daten, {linear = true, mip = false, rand = "CLAMP_TO_EDGE"} = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (daten instanceof ImageBitmap) gl.texImage2D(gl.TEXTURE_2D, 0, intern, format, typ, daten); else gl.texImage2D(gl.TEXTURE_2D, 0, intern, w, h, 0, format, typ, daten);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[rand]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[rand]);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return t;
  }
  // Feld: [[Puffer, Platz, Größe, Schritt, Versatz, jeInstanz], ...]
  feld(teile, index) { const gl = this.gl, a = gl.createVertexArray(); gl.bindVertexArray(a); for (const [b, ort, n, schritt, ab, inst] of teile) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(ort); gl.vertexAttribPointer(ort, n, gl.FLOAT, false, schritt * 4, ab * 4); gl.vertexAttribDivisor(ort, inst ? 1 : 0); } if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return a; }
  puffer(d, art, wie) { const gl = this.gl, b = gl.createBuffer(), z = art ?? gl.ARRAY_BUFFER; gl.bindBuffer(z, b); gl.bufferData(z, d, wie ?? gl.STATIC_DRAW); return b; }
  formen() {
    const gl = this.gl; gl.bindVertexArray(null); this.leer = gl.createVertexArray(); this.dinge = {};
    for (const [k, f] of Object.entries(formen())) { const max = {haus: 1700, gondel: 700, sessel: 700, voll: 700, fahrer: 700}[k] ?? 60, d = new Float32Array(max * 8), b = this.puffer(new Float32Array(f.v)), i = this.puffer(d, undefined, gl.DYNAMIC_DRAW); this.dinge[k] = {n: f.v.length / 7, d, i, max, z: 0, vao: this.feld([[b, 0, 4, 7, 0], [b, 1, 3, 7, 4], [i, 2, 4, 8, 0, 1], [i, 3, 4, 8, 4, 1]])}; }
    // Kacheln in drei Feinheiten mit Schürze
    this.kachel = [64, 32, 16, 8].map(n => { const v = [], x = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(i / n, j / n, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; x.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      const rand = []; for (let i = 0; i < n; i++) rand.push([i, i + 1], [(n + 1) * n + i + 1, (n + 1) * n + i], [(i + 1) * (n + 1), i * (n + 1)], [i * (n + 1) + n, (i + 1) * (n + 1) + n]);
      for (const [a, b] of rand) { const s = v.length / 3; v.push(v[a * 3], v[a * 3 + 1], 1, v[b * 3], v[b * 3 + 1], 1); x.push(a, b, s, b, s + 1, s); } const inst = this.puffer(new Float32Array(256 * 3), undefined, gl.DYNAMIC_DRAW), vb = this.puffer(new Float32Array(v)), ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(x), gl.STATIC_DRAW); return {n: x.length, inst, vao: this.feld([[vb, 0, 3, 3, 0], [inst, 1, 3, 3, 0, 1]], ib)}; });
    const fn = 320, fv = new Float32Array((fn + 1) ** 2 * 2), fi = new Uint32Array(fn * fn * 6); for (let j = 0, k = 0; j <= fn; j++) for (let i = 0; i <= fn; i++) { fv[k++] = i / fn; fv[k++] = j / fn; } for (let j = 0, k = 0; j < fn; j++) for (let i = 0; i < fn; i++) { const a = j * (fn + 1) + i; fi.set([a, a + fn + 1, a + 1, a + 1, a + fn + 1, a + fn + 2], k); k += 6; }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, fi, gl.STATIC_DRAW); this.fernNetz = {n: fi.length, vao: this.feld([[this.puffer(fv), 0, 2, 2, 0]], ib)};
    const b = [], ring = (r, y0, y1, s, sp) => { for (let i = 0; i < s; i++) { const a = i / s * 2 * PI, c = (i + 1) / s * 2 * PI; b.push(Math.cos(a) * r, y0, Math.sin(a) * r, .25, 0, y1, 0, 1, Math.cos(c) * r, y0, Math.sin(c) * r, .25); } }; ring(1, .1, .62, 6); ring(.74, .36, .84, 5); ring(.46, .62, 1, 5); this.baumForm = this.puffer(new Float32Array(b)); this.baumN = b.length / 4;
    this.eck = this.puffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); this.strichEck = this.puffer(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]));
    this.sD = new Float32Array(2600 * 8); this.sB = this.puffer(this.sD, undefined, gl.DYNAMIC_DRAW); this.sN = 0; this.staubFeld = this.feld([[this.eck, 0, 2, 2, 0], [this.sB, 1, 4, 8, 0, 1], [this.sB, 2, 4, 8, 4, 1]]);
  }
  setzeGebiet(d) {
    const gl = this.gl, o = this.ort = ORT[d.g]; this.d = d; this.g = d.g; this.h = d.h; for (const t of this.alt ?? []) gl.deleteTexture(t); for (const v of this.altB ?? []) gl.deleteBuffer(v); this.altB = [];
    const norN = new Uint8Array(N * N * 4), h = d.h; for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const x = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)], z = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i], l = 1 / Math.hypot(x, 14, z); norN[k] = 127.5 - x * l * 127.5; norN[k + 1] = 127.5 + 14 * l * 127.5; norN[k + 2] = 127.5 - z * l * 127.5; norN[k + 3] = 255; }
    const M = {mip: true}; this.t = {uHoehe: this.tex(gl.R32F, N, N, gl.RED, gl.FLOAT, h, {linear: false}), uFern: this.tex(gl.R32F, 512, 512, gl.RED, gl.FLOAT, d.fern, {linear: false}), uNorm: this.tex(gl.RGBA8, N, N, gl.RGBA, gl.UNSIGNED_BYTE, norN, M),
      uFein: this.tex(gl.RGBA8, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.fein, M), uFels: this.tex(gl.RGBA8, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.fels, M), uMaske: this.tex(gl.RGBA8, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.maske, M), uEreignis: this.tex(gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255]))}; this.alt = Object.values(this.t);
    if (!this.rausch) { const t = this.rausch = gl.createTexture(), n = 64 ** 3, a = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = d.wolken[i]; a[i * 2 + 1] = d.wolken[n + i]; } gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, 64, 64, 64, 0, gl.RG, gl.UNSIGNED_BYTE, a); for (const [k, v] of [["MAG_FILTER", "LINEAR"], ["MIN_FILTER", "LINEAR"], ["WRAP_S", "REPEAT"], ["WRAP_T", "REPEAT"], ["WRAP_R", "REPEAT"]]) gl.texParameteri(gl.TEXTURE_3D, gl["TEXTURE_" + k], gl[v]);
      this.sT = this.tex(gl.RGBA8, 768, 768, gl.RGBA, gl.UNSIGNED_BYTE, null); this.sF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sT, 0); }
    this.fernV = [FERNMITTE[0] - o.mitte[0], o.mitte[1] - FERNMITTE[1]];
    // Kacheln mit kleinster und größter Höhe
    this.kacheln = []; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { let a = 1e9, b = 0; for (let y = 0; y <= 64; y += 4) for (let x = 0; x <= 64; x += 4) { const q = h[Math.min(N - 1, j * 64 + y) * N + Math.min(N - 1, i * 64 + x)]; a = Math.min(a, q); b = Math.max(b, q); } this.kacheln.push([-W + i * 448, -W + j * 448, a, b]); }
    // Bäume nach 16 x 16 Feldern sortiert
    const f = Array.from({length: 256}, () => []); for (let i = 0; i < d.bx.length; i++) { const x = d.bx[i] / 8 - W, z = d.bz[i] / 8 - W; f[klemm((z + W) / 448 | 0, 0, 15) * 16 + klemm((x + W) / 448 | 0, 0, 15)].push(x, z, d.bh[i] / 4); }
    const bd = new Float32Array(d.bx.length * 3); let k = 0; this.baumFeld = f.map(a => { const s = k / 3; bd.set(a, k); k += a.length; return [s, a.length / 3]; }); const bb = this.puffer(bd); this.altB.push(bb); this.baumVao = this.feld([[this.baumForm, 0, 4, 4, 0], [bb, 1, 3, 3, 0, 1]]); this.baumPuffer = bb;
    this.lifte(); this.leute(); this.haeuser(); this.wahl = null; this.law = null; this.schattenAlt = null; this.sicht0(); this.schilder();
  }
  hoehe(x, z) { const h = this.h, u = klemm((x + W) / 7 - .5, 0, 1022.99), v = klemm((z + W) / 7 - .5, 0, 1022.99), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b; }
  linie(p) { const o = {p, l: new Float32Array(p.length)}; for (let i = 1; i < p.length; i++) o.l[i] = o.l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][p[i].length - 1] - p[i - 1][p[i].length - 1]); o.lang = o.l[p.length - 1]; return o; }
  auf(o, s, r) { const l = o.l; let a = 0, b = l.length - 1; while (b - a > 1) { const m = a + b >> 1; if (l[m] <= s) a = m; else b = m; } const t = klemm((s - l[a]) / (l[b] - l[a] || 1), 0, 1), p = o.p[a], q = o.p[b], n = p.length - 1; r.x = p[0] + (q[0] - p[0]) * t; r.z = p[n] + (q[n] - p[n]) * t; if (n > 1) r.y = p[1] + (q[1] - p[1]) * t; r.dx = q[0] - p[0]; r.dz = q[n] - p[n]; const w = Math.hypot(r.dx, r.dz) || 1; r.dx /= w; r.dz /= w; return r; }
  lifte() {
    const s = []; const strich = (a, b, w, hell) => s.push(...a, w, ...b, hell);
    this.lift = this.d.info.lifte.map((l, nr) => {
      const hm = {g: 13, s: 8.5, t: 5.5}[l.art], seit = {g: 2.9, s: 2.7, t: 1.5}[l.art]; let st = [l.p[0]]; for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], e = Math.hypot(b[0] - a[0], b[1] - a[1]), n = l.sitze > 20 ? 1 : Math.max(1, Math.round(e / 210)); for (let k = 1; k <= n; k++) st.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      const p = []; st.forEach((q, i) => { const ende = i === 0 || i === st.length - 1, y = this.hoehe(...q) + (ende ? 4.5 : hm * (l.sitze > 20 ? 2.4 : 1)); if (i) { const a = p[p.length - 1], e = Math.hypot(q[0] - a[0], q[1] - a[2]), n = Math.max(2, Math.round(e / 26)); for (let k = 1; k < n; k++) { const t = k / n, x = a[0] + (q[0] - a[0]) * t, z = a[2] + (q[1] - a[2]) * t; p.push([x, Math.max(this.hoehe(x, z) + 4.6, a[1] + (y - a[1]) * t - e * .022 * 4 * t * (1 - t)), z]); } } p.push([q[0], y, q[1]]);
        if (!ende) { const v = st[i + 1], w = norm([v[0] - q[0], 0, v[1] - q[1]]), n = [-w[2], w[0]], g = this.hoehe(...q); strich([q[0], g - 1, q[1]], [q[0], y + .3, q[1]], l.art === "g" ? 1 : .7, .11); strich([q[0] - n[0] * (seit + .5), y + .25, q[1] - n[1] * (seit + .5)], [q[0] + n[0] * (seit + .5), y + .25, q[1] + n[1] * (seit + .5)], .5, .11); } });
      const o = this.linie(p), r = {}; o.seit = seit; for (const v of [-1, 1]) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], w = norm([b[0] - a[0], 0, b[2] - a[2]]), n = [-w[2] * seit * v, w[0] * seit * v]; strich([a[0] + n[0], a[1], a[2] + n[1]], [b[0] + n[0], b[1], b[2] + n[1]], .07, .04); }
      const v = {g: 6, s: 4.6, t: 3}[l.art]; Object.assign(o, l, {p, v, abst: klemm(v * 3600 * l.sitze / l.kap, l.art === "t" ? 24 : 42, 420), lauf: nr * 17, farbe: [0xd8dde2, 0xc62f2b, 0x2f6fb0, 0xe0a020][nr % 4], abfahrt: l.runs.map(q => { const z = this.linie(q); z.steil = (this.hoehe(...q[0]) - this.hoehe(...q[q.length - 1])) / z.lang; return z; })}); return o; });
    const gl = this.gl, b = this.puffer(new Float32Array(s)); this.altB.push(b); this.strichN = s.length / 8; this.strichVao = this.feld([[this.strichEck, 0, 2, 2, 0], [b, 1, 4, 8, 0, 1], [b, 2, 4, 8, 4, 1]]);
  }
  leute() {
    const r = this.r = zufall(11), mit = this.lift.filter(l => l.abfahrt.length), sum = mit.reduce((a, l) => a + l.kap * Math.sqrt(l.abfahrt[0].lang), 0);
    this.neueAbfahrt = f => { let w = r() * sum, l = mit[0]; for (const m of mit) { w -= m.kap * Math.sqrt(m.abfahrt[0].lang); l = m; if (w <= 0) break; } f.weg = l.abfahrt[r() * l.abfahrt.length | 0]; f.s = 0; };
    this.fahrer = Array.from({length: 320}, (_, i) => { const f = {j: JACKEN[r() * JACKEN.length | 0], h: HOSEN[r() * HOSEN.length | 0], v: 8 + r() * 8, br: 5 + r() * 9, wl: 45 + r() * 50, ph: r() * 6.28, kind: r() < .14}; this.neueAbfahrt(f); f.s = r() * f.weg.lang; return f; });
    // Eigene Linie: die längste Abfahrt vom höchsten Punkt
    const alle = mit.flatMap(l => l.abfahrt).map(a => [a, this.hoehe(...a.p[0]) - this.hoehe(...a.p[a.p.length - 1])]).sort((a, b) => b[1] - a[1]); this.ich = {weg: alle[0][0], s: 0, v: 15, br: 9, wl: 95, ph: 0}; this.ichWege = alle.slice(0, 4).map(a => a[0]);
    this.raupen = mit.filter(l => l.art !== "t" || mit.length < 4).slice(0, 5).map((l, i) => ({weg: l.abfahrt[0], s: l.abfahrt[0].lang * (.2 + .17 * i), r: i & 1 ? 1 : -1}));
    this.schirme = Array.from({length: 9}, (_, i) => ({t: r() * 1, f: JACKEN[i % 12], f2: JACKEN[(i * 5 + 3) % 12], q: r() * 6.28, r: 90 + r() * 170, d: r() < .5 ? 1 : -1}));
    const start = this.g === "elfer" ? this.punkt("Elferhütte") : this.g === "schlick" ? this.punkt("Kreuzjoch") : null; this.start = start;
    this.gipfel = this.d.info.namen.filter(n => n[1] === "g").sort((a, b) => b[4] - a[4]).slice(0, 14).map(n => { let b = [n[2], n[3]], m = 0; for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) { const q = this.hoehe(n[2] + x * 7, n[3] + z * 7); if (q > m) { m = q; b = [n[2] + x * 7, n[3] + z * 7]; } } return [b[0], m, b[1]]; });
  }
  punkt(name) { const n = this.d.info.namen.find(q => q[0] === name); return n ? [n[2], this.hoehe(n[2], n[3]), n[3]] : null; }
  haeuser() {
    const D = this.dinge.haus, r = zufall(5); D.z = 0; this.huetten = []; const da = [];
    for (const n of this.d.info.namen) if (n[1] === "h" && !da.some(q => Math.hypot(q[0] - n[2], q[1] - n[3]) < 45)) { da.push([n[2], n[3]]); const y = this.hoehe(n[2], n[3]); if (y > (this.g === "gletscher" ? 2200 : 1280)) { this.huetten.push([n[2], y, n[3]]); this.ding("haus", n[2], y - 1, n[3], r() * 6.28, 0, 1.5, 0xd9cfbd, 0); } }
    this.lichter = []; for (const [x, z] of this.d.info.haus) { if (da.some(q => Math.hypot(q[0] - x, q[1] - z) < 25)) continue; const y = this.hoehe(x, z), s = .75 + r() * .75; this.ding("haus", x, y - 1, z, r() * 6.28, 0, s, [0xe8e2d4, 0xf0ece2, 0xd8c8a8, 0xc9b28c][r() * 4 | 0], 0); this.lichter.push([x, y + 3, z, r()]); }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, D.i); this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, D.d, 0, D.z * 8);
  }
  ding(k, x, y, z, yaw, roll, s, a, b) { const D = this.dinge[k]; if (D.z >= D.max) return; D.d.set([x, y, z, yaw, roll, s, a, b], D.z++ * 8); }
  staub(x, y, z, r, a, art = 0, z0 = .5, l = 0) { if (this.sN >= 2600 || a < .004) return; this.sD.set([x, y, z, r, a, art, z0, l], this.sN++ * 8); }

  // Lawine: viele Teilchen rutschen über das echte Gelände, daraus entstehen Staubwolke und Spur ---------
  simuliere(l) {
    const r = zufall(3), n = 1300, T = 110, dt = .5, x = new Float32Array(n), z = new Float32Array(n), vx = new Float32Array(n), vz = new Float32Array(n), B = new Float32Array(n * T * 3); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const an = l.a.map(q => [q[0], q[1], this.hoehe(...q)]), hoch = Math.max(...an.map(q => q[2])), tief = Math.min(...an.map(q => q[2])), ab = new Float32Array(n);
    for (let i = 0; i < n; i++) { const q = an[r() * an.length | 0]; x[i] = q[0] + (r() - .5) * 26; z[i] = q[1] + (r() - .5) * 26; ab[i] = r() * 2 + (this.hoehe(x[i], z[i]) - tief) / (hoch - tief + 1) * 2.5; }
    for (let t = 0; t < T; t++) for (let i = 0; i < n; i++) { if (t * dt > ab[i]) { const e = 8, gx = (this.hoehe(x[i] + e, z[i]) - this.hoehe(x[i] - e, z[i])) / (2 * e), gz = (this.hoehe(x[i], z[i] + e) - this.hoehe(x[i], z[i] - e)) / (2 * e), c = 1 / (1 + gx * gx + gz * gz), v = Math.hypot(vx[i], vz[i]);
        const br = 9.81 * .27 * Math.sqrt(c) + v * v * .0042; vx[i] += (-9.81 * gx * c) * dt + (r() - .5) * 1.6; vz[i] += (-9.81 * gz * c) * dt + (r() - .5) * 1.6; const w = Math.hypot(vx[i], vz[i]), k = w > br * dt ? (w - br * dt) / w : 0; vx[i] *= k; vz[i] *= k; x[i] = klemm(x[i] + vx[i] * dt, -W + 30, W - 30); z[i] = klemm(z[i] + vz[i] * dt, -W + 30, W - 30); }
      const o = (t * n + i) * 3; B[o] = x[i]; B[o + 1] = z[i]; B[o + 2] = Math.hypot(vx[i], vz[i]); x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); z0 = Math.min(z0, z[i]); z1 = Math.max(z1, z[i]); }
    x0 -= 50; z0 -= 50; const br = Math.max(x1 - x0, z1 - z0) + 50, m = 256, an1 = new Float32Array(m * m).fill(1), di = new Float32Array(m * m), zo = new Float32Array(m * m), q = br / m;
    const tupf = (f, px, pz, rad, w, min) => { const R = Math.ceil(rad / q), cx = (px - x0) / q | 0, cz = (pz - z0) / q | 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const u = cx + a, v = cz + b, d = Math.hypot(a, b) / R; if (d <= 1 && u >= 0 && v >= 0 && u < m && v < m) { const k = v * m + u; if (min !== undefined) an1[k] = Math.min(an1[k], min + d * .02); f[k] += w * (1 - d); } } };
    for (let t = 0; t < T; t++) for (let i = 0; i < n; i += 2) { const o = (t * n + i) * 3; if (B[o + 2] > .5) tupf(di, B[o], B[o + 1], 11, .05, t / T); } for (let i = 0; i < n; i += 1) { const o = ((T - 1) * n + i) * 3; tupf(di, B[o], B[o + 1], 14, .09); } for (const a of an) tupf(zo, a[0], a[1], 30, .3); for (let g = 0; g < 2; g++) { const k = zo.slice(); for (let i = m * 2; i < m * m - m * 2; i++) zo[i] = Math.min(1, (k[i] * 2 + k[i - 1] + k[i + 1] + k[i - m] + k[i + m] + k[i - 2] + k[i + 2] + k[i - 2 * m] + k[i + 2 * m]) / 10); }
    const px = new Uint8Array(m * m * 4); for (let i = 0; i < m * m; i++) px.set([an1[i] * 255, Math.min(1, di[i]) * 255, Math.min(1, zo[i]) * 255, 255], i * 4);
    this.gl.deleteTexture(this.t.uEreignis); this.t.uEreignis = this.tex(this.gl.RGBA8, m, m, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px); this.alt = Object.values(this.t);
    let tie = [0, 0, 0]; for (let i = 0; i < n; i++) { const o = ((T - 1) * n + i) * 3; tie[0] += B[o] / n; tie[2] += B[o + 1] / n; } tie[1] = this.hoehe(tie[0], tie[2]); const ob = [an.reduce((a, b) => a + b[0], 0) / an.length, 0, an.reduce((a, b) => a + b[1], 0) / an.length]; ob[1] = this.hoehe(ob[0], ob[2]);
    this.law = {B, n, T, t: -1, box: [x0, z0, br, br], ob, tie, l}; return this.law;
  }
  lawineBlick() { const {ob, tie} = this.law, m = [(ob[0] + tie[0]) / 2, (ob[1] + tie[1]) / 2, (ob[2] + tie[2]) / 2], d = Math.hypot(ob[0] - tie[0], ob[1] - tie[1], ob[2] - tie[2]), w = Math.atan2(tie[0] - ob[0], tie[2] - ob[2]); let best = null;
    // Standort suchen, von dem man Anriss und Auslauf frei sieht
    for (let k = 0; k < 14; k++) for (const e of [.95, 1.25, 1.65]) { const a = w + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .22, x = klemm(m[0] + Math.sin(a) * d * e, -W + 60, W - 60), z = klemm(m[2] + Math.cos(a) * d * e, -W + 60, W - 60), y = Math.max(this.hoehe(x, z) + 70, m[1] + d * .16), p = [x, y, z], s = (this.frei(p, ob) ? 0 : 3) + (this.frei(p, m) ? 0 : 2) + (this.frei(p, tie) ? 0 : 1) + Math.abs(e - 1.2) * .5 + k * .05; if (!best || s < best[0]) best = [s, p]; }
    return {auge: best[1], ziel: [m[0], m[1] + d * .02, m[2]]}; }
  frei(a, b) { for (let i = 1; i < 40; i++) { const t = i / 40; if (a[1] + (b[1] + 12 - a[1]) * t < this.hoehe(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)) return false; } return true; }

  // Kamera ---------------------------------------------------------------------------------
  sicht0() { const o = this.ort; this.kam = {...o.blick, ziel: [...o.ziel]}; this.cam = {yaw: o.camYaw, pitch: o.camPitch}; this.sprungKam = true; }
  waehle(art) { if (art === this.art) return; this.art = art; this.von = [this.auge.slice(), this.vor.slice()]; this.wechsel = 1; if (art === "mit") { this.ich.s = 0; this.ich.gl = null; } }
  ziehe(dx, dy) { const k = .0052; this.ruheBis = this.zeit + 6; if (this.art === "flug") { this.kam.yaw -= dx * k; this.kam.pitch = klemm(this.kam.pitch + dy * k, .04, 1.35); } else if (this.art === "cam") { this.cam.yaw += dx * k * .7; this.cam.pitch = klemm(this.cam.pitch + dy * k * .6, -.7, .6); } else this.umsehen = klemm((this.umsehen ?? 0) - dx * k, -2.6, 2.6); }
  zoome(f) { this.ruheBis = this.zeit + 6; if (this.art === "flug") this.kam.dist = klemm(this.kam.dist * f, 260, 7500); else this.weit = klemm((this.weit ?? 1) * f, .35, 1.35); }
  kamera(dt) {
    let e, v, k = this.kam, tief = this.g === "gletscher" ? 60 : 45;
    if (this.fest) { e = this.fest.auge.slice(); v = norm(this.fest.ziel.map((x, i) => x - e[i])); this.fest.t += dt; e[0] += Math.sin(this.fest.t * .12) * 40; e[1] += Math.sin(this.fest.t * .1) * 14; }
    else if (this.art === "cam") { const p = this.punkt(this.ort.cam) ?? this.ort.ziel, y = this.cam.yaw + Math.sin(this.zeit * .05) * (this.zeit > this.ruheBis ? .1 : 0); e = [p[0], p[1] + 19, p[2]]; v = [Math.sin(y) * Math.cos(this.cam.pitch), Math.sin(this.cam.pitch), -Math.cos(y) * Math.cos(this.cam.pitch)]; }
    else if (this.art === "mit") { const i = this.ich, a = {}, b = {}; this.auf(i.weg, i.s, a); this.auf(i.weg, Math.min(i.weg.lang, i.s + 45), b); const w = Math.atan2(b.x - i.x || a.dx, b.z - i.z || a.dz) + (this.umsehen ?? 0); if (this.zeit > this.ruheBis) this.umsehen = (this.umsehen ?? 0) * Math.exp(-dt * 1.2); const ab = 11 * (this.weit ?? 1);
      const zielE = [i.x - Math.sin(w) * ab, 0, i.z - Math.cos(w) * ab]; zielE[1] = Math.max(this.hoehe(zielE[0], zielE[2]) + 2.4, i.y + 3.6 * (this.weit ?? 1)); if (!i.gl) i.gl = zielE.slice(); const q = 1 - Math.exp(-dt * 4.5); i.gl = i.gl.map((x, j) => x + (zielE[j] - x) * q); e = i.gl.slice(); v = norm([i.x + Math.sin(w) * 7 - e[0], i.y + 1.5 - e[1], i.z + Math.cos(w) * 7 - e[2]]); i.vor = i.vor ? norm(i.vor.map((x, j) => x + (v[j] - x) * (1 - Math.exp(-dt * 6)))) : v; v = i.vor; tief = 2.2; }
    else { if (this.zeit > this.ruheBis && !this.still) k.yaw += dt * .021; e = [k.ziel[0] + Math.sin(k.yaw) * Math.cos(k.pitch) * k.dist, k.ziel[1] + Math.sin(k.pitch) * k.dist, k.ziel[2] + Math.cos(k.yaw) * Math.cos(k.pitch) * k.dist]; v = null; }
    e[0] = klemm(e[0], -9000, 9000); e[2] = klemm(e[2], -9000, 9000); if (Math.abs(e[0]) < W && Math.abs(e[2]) < W) { let m = 0; for (const [a, b] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) m = Math.max(m, this.hoehe(e[0] + (tief > 5 ? a : 0), e[2] + (tief > 5 ? b : 0))); const boden = m + tief; if (v === null) { this.heb = (this.heb ?? 0) + (Math.max(0, boden - e[1]) - (this.heb ?? 0)) * Math.min(1, dt * 1.5); e[1] = Math.max(e[1] + this.heb, m + 25); } else e[1] = Math.max(e[1], boden); }
    if (v === null) v = norm(k.ziel.map((x, i) => x - e[i]));
    if (this.wechsel > 0 && !this.sprungKam) { this.wechsel = Math.max(0, this.wechsel - dt / 2.2); const t = stufe(0, 1, 1 - this.wechsel), a = this.von[0], b = this.von[1], w = Math.hypot(e[0] - a[0], e[2] - a[2]); e = misch(a, e, t); e[1] += Math.sin(t * PI) * Math.min(500, w * .12); if (Math.abs(e[0]) < W && Math.abs(e[2]) < W) e[1] = Math.max(e[1], this.hoehe(e[0], e[2]) + 2.2 + 25 * Math.sin(t * PI)); v = norm(misch(b, v, t)); }
    this.sprungKam = false; this.auge = e; this.vor = v;
  }
  aufLawine(an) { const f = an ? {...this.lawineBlick(), t: 0} : null; this.von = [this.auge.slice(), this.vor.slice()]; this.wechsel = 1; this.fest = f; }

  // Wetter in Licht und Farben übersetzen ----------------------------------------------------------
  licht(w) {
    const o = gestirne(w.ms, this.d.info.mitte[1], this.d.info.mitte[0]), e = Math.asin(o.sonne[1]) * 180 / PI, c = klemm(w.wolken / 100, 0, 1), s = klemm(w.schneit, 0, 1), dick = c * c * (.55 + .45 * s); this.sonne = o.sonne; this.sonneH = e;
    const F = {zen: [[-15, [.0022, .0042, .013]], [-8, [.012, .026, .085]], [-3, [.045, .1, .27]], [2, [.085, .185, .44]], [10, [.09, .24, .6]], [30, [.085, .24, .64]]], hor: [[-15, [.01, .017, .038]], [-8, [.075, .085, .15]], [-3, [.3, .25, .3]], [2, [.52, .42, .42]], [10, [.52, .6, .72]], [30, [.46, .62, .82]]], glut: [[-12, [0, 0, 0]], [-6, [.42, .14, .05]], [-1, [1, .38, .12]], [4, [.95, .5, .22]], [12, [.62, .5, .36]], [30, [.45, .43, .38]]],
      li: [[-1.5, [0, 0, 0]], [0, [1.1, .3, .1]], [3, [2.3, .98, .42]], [8, [2.9, 1.95, 1.2]], [16, [3.1, 2.65, 2.1]], [30, [3.2, 2.95, 2.6]]], amb: [[-15, [.014, .021, .045]], [-8, [.04, .055, .11]], [-3, [.13, .15, .25]], [2, [.29, .33, .47]], [10, [.35, .45, .62]], [30, [.36, .47, .66]]]};
    let zen = kurve(F.zen, e), hor = kurve(F.hor, e), glut = kurve(F.glut, e), li = kurve(F.li, e), amb = kurve(F.amb, e); const hell = stufe(-9, 8, e), grau = [.6, .64, .7].map(x => x * (.03 + .97 * hell));
    zen = misch(zen, grau.map(x => x * .72), dick * .85); hor = misch(hor, grau, dick * .92); glut = glut.map(x => x * (1 - .95 * dick)); amb = misch(amb, grau.map(x => x * .92), dick * .8);
    let dir = o.sonne, nacht = stufe(-3, -11, e); if (e < -4) { dir = o.mond[1] > .03 ? o.mond : [0, 1, 0]; const m = .13 * o.voll * stufe(.03, .25, o.mond[1]) * (1 - .8 * dick) * stufe(-4, -9, e); li = [m * .75, m * .88, m * 1.15]; } li = li.map(x => x * (1 - .55 * dick));
    const B = this.ort.basis, oben = this.art === "flug" && this.auge, tief = misch(B[0], B[1], Math.max(s, stufe(.85, 1, c) * .55)), basis = oben ? misch(tief, Math.max(tief, this.auge[1] + 260), Math.max(s, stufe(.8, .95, c))) : tief, sicht = 1 / misch(misch(62000, 21000, dick), (oben ? 9500 : 4600) - (oben ? 3000 : 1500) * klemm(w.cm / 3, 0, 1), s);
    Object.assign(this.u, {uSonne: o.sonne, uLichtR: norm(dir), uLichtF: li, uZenit: zen, uHorizont: hor, uGlut: glut, uAmbient: amb, uNacht: nacht * (1 - .9 * dick), uNebel: sicht, uNebelH: this.d.info.basis + 500, uBel: .58 + 1.7 * nacht, uMond: o.mond, uMondL: o.voll * (1 - dick) * stufe(-.03, .06, o.mond[1]), uCirrus: klemm(.25 + c * .8, 0, 1) * (1 - s), uWolken: c < .06 ? 0 : klemm(c * .94 + s * .1, 0, 1), uBasis: basis, uDicke: misch(850, 1500, Math.max(s, c * .5)), uDicht: misch(.75, 1.1, s),
      uNeu: klemm(w.neu / 25, 0, 1), uFrisch: klemm(w.neu / 10, 0, 1), uGrenze: w.grenze, uSpur: w.spur, uBaumS: klemm(w.baum, 0, 1), uSturm: klemm(w.wind / 18, 0, 1.4), uFelsF: this.ort.fels, uCDrift: [this.drift[0] / 60000, this.drift[2] / 60000]});
  }

  bewege(dt, w) {
    const D = this.dinge, a = this.auge, r = {}, sch = Math.min(dt, .1), blick = this.vor, nahe = (x, y, z) => { const d = Math.hypot(x - a[0], y - a[1], z - a[2]); return (x - a[0]) * blick[0] + (y - a[1]) * blick[1] + (z - a[2]) * blick[2] < -60 ? -1 : d; };
    for (const k in D) if (k !== "haus") D[k].z = 0; this.sN = 0; const gross = (d, m) => klemm(d / 150, 1, m), mitN = this.art === "mit" && !this.fest;
    // Lifte
    const tempo = w.lift * (mitN ? 1 : 2.2);
    for (const [ln, l] of this.lift.entries()) { l.lauf += l.v * tempo * sch; const n = Math.floor(l.lang / l.abst); if (w.garage && l.art !== "t") continue;
      for (const seite of [1, -1]) for (let i = 0; i < n; i++) { const s = (((i * l.abst + l.lauf) % l.lang) + l.lang) % l.lang; this.auf(l, seite > 0 ? s : l.lang - s, r); const x = r.x - r.dz * l.seit * seite, z = r.z + r.dx * l.seit * seite, d = nahe(x, r.y, z); if (d < 0 || d > (l.art === "t" ? 2600 : 6500)) continue; const g = gross(d, l.art === "t" ? 5 : 2.6), yaw = Math.atan2(r.dx * seite, r.dz * seite), voll = seite > 0 && ((i * 7919 + ln * 31) % 100) / 100 < w.voll;
        if (l.art === "g") this.ding("gondel", x, r.y, z, yaw, Math.sin(this.zeit * 1.1 + i) * .012 * w.wind, l.sitze > 20 ? g * 1.6 : g, l.farbe, 0x22262b); else if (l.art === "s") this.ding(voll ? "voll" : "sessel", x, r.y, z, yaw, Math.sin(this.zeit * 1.3 + i) * .014 * w.wind, g, JACKEN[(i * 5 + ln) % 12], JACKEN[(i * 7 + 3) % 12]); else if (voll) this.ding("fahrer", x, this.hoehe(x, z), z, yaw, 0, gross(d, 6), JACKEN[(i * 3 + ln) % 12], HOSEN[i % 6]); } }
    // Skifahrer
    const zahl = Math.min(this.fahrer.length, Math.round(w.figuren)), v2 = mitN ? 1.05 : 2.1;
    for (let i = 0; i < this.fahrer.length; i++) { const f = this.fahrer[i]; f.an = (f.an ?? 0) + ((i < zahl ? 1 : 0) - (f.an ?? 0)) * Math.min(1, sch * 1.5); if (i >= zahl && f.an < .03) continue; f.s += f.v * v2 * sch * (.75 + .25 * Math.sin(this.zeit * .3 + f.ph)); if (f.s >= f.weg.lang) this.neueAbfahrt(f); this.fahre(f, r); const d = nahe(f.x, f.y, f.z); if (d < 0 || d > 6500) continue; this.ding("fahrer", f.x, f.y, f.z, f.yaw, f.neig, gross(d, 7) * f.an * (f.kind ? .72 : 1), f.j, f.h);
      if (d < 420 && Math.abs(f.neig) > .22) this.staub(f.x - Math.sin(f.yaw) * .9, f.y + .35, f.z - Math.cos(f.yaw) * .9, .9 + Math.random() * .7, .2 * Math.abs(f.neig), 0, Math.random()); }
    // Ich
    const ich = this.ich; if (w.ich || mitN) { ich.s += ich.v * (mitN ? 1 : 1.8) * sch * klemm(.55 + ich.s / 60, .55, 1); if (ich.s >= ich.weg.lang - 4) { ich.weg = this.ichWege[(this.ichWege.indexOf(ich.weg) + 1) % this.ichWege.length]; ich.s = 0; ich.gl = ich.vor = null; ich.zug = []; ich.spur = []; if (mitN) this.blende = 1; } this.fahre(ich, r); const d = nahe(ich.x, ich.y, ich.z); if (d > 0) { this.ding("alban", ich.x, ich.y, ich.z, ich.yaw, ich.neig, gross(d, 9) * 1.04, 0x1d4b50, 0x3f8a86); ich.spur ??= []; ich.spur.push([ich.x, ich.y, ich.z, this.zeit, ich.neig]); while (ich.spur.length && (this.zeit - ich.spur[0][3] > 1.5 || ich.spur.length > 90)) ich.spur.shift(); if (d < 300) for (const q of ich.spur) { const t = (this.zeit - q[3]) / 1.5; this.staub(q[0] + (q[4] > 0 ? 1 : -1) * r.dz * t, q[1] + .25 + t * .9, q[2], .45 + t * 1.9, (.1 + Math.abs(q[4]) * .55) * (1 - t) * (.6 + this.u.uFrisch * .6), 0, (q[3] * 7) % 1); } } }
    // Pistenraupen mit Scheinwerfern
    const lampen = new Float32Array(24); if (w.raupen) for (const [i, q] of this.raupen.entries()) { q.s += q.r * sch * 7; if (q.s > q.weg.lang - 20 || q.s < 20) { q.r *= -1; q.s = klemm(q.s, 21, q.weg.lang - 21); } this.auf(q.weg, q.s, r); const y = this.hoehe(r.x, r.z), yaw = Math.atan2(r.dx * q.r, r.dz * q.r), vx = Math.sin(yaw), vz = Math.cos(yaw), d = Math.hypot(r.x - a[0], y - a[1], r.z - a[2]), g = gross(d, 2.5); this.ding("raupe", r.x, y, r.z, yaw, 0, g, 0xc4262a, 0); const dun = 1 - stufe(-6, 4, this.sonneH); lampen.set([r.x + vx * 16, y + 5, r.z + vz * 16, dun * 2.4], i * 4); for (const s of [-1, 1]) this.staub(r.x + vx * 3 * g + vz * s * g, y + 3 * g, r.z + vz * 3 * g - vx * s * g, 5 + d * .012, .55 * dun + .05, 3); }
    this.u.uLampe = lampen;
    // Schatten der nächsten Figuren und eigene Spur im Schnee
    const fig = new Float32Array(32), F = D.fahrer, nah = []; for (let i = 0; i < F.z; i++) { const o = i * 8, d = Math.hypot(F.d[o] - a[0], F.d[o + 1] - a[1], F.d[o + 2] - a[2]); if (d < 700) nah.push([d, o]); } nah.sort((x, y) => x[0] - y[0]).slice(0, 7).forEach(([, o], i) => fig.set([F.d[o], F.d[o + 1], F.d[o + 2], F.d[o + 5]], i * 4)); if (D.alban.z) fig.set([ich.x, ich.y, ich.z, D.alban.d[5]], 28); this.u.uFig = fig;
    const zug = new Float32Array(112), zp = ich.zug ??= [], zl = zp[zp.length - 1]; if (ich.x !== undefined) { if (!zl || Math.hypot(zl[0] - ich.x, zl[1] - ich.z) > 2.2) zp.push([ich.x, ich.z]); if (zp.length > 26) zp.shift(); zp.forEach((q, i) => zug.set([q[0], q[1], Math.min(1, i / 8), 0], i * 4)); zug.set([ich.x, ich.z, 1, 0], zp.length * 4); } this.u.uZug = zug;
    // Gleitschirme und Dohlen, nur bei brauchbarem Wetter
    if (this.start && w.schirme) for (let i = 0; i < Math.min(w.schirme, 9); i++) { const q = this.schirme[i]; q.t += sch / 75; const t = q.t % 1, k = q.q + q.t * 34 * q.d, m = this.start, tal = this.g === "elfer" ? [-900, -1900] : [1700, 1100], x = m[0] + tal[0] * t + Math.cos(k) * q.r * Math.min(1, t * 5), z = m[2] + tal[1] * t + Math.sin(k) * q.r * Math.min(1, t * 5), y = Math.max(this.hoehe(x, z) + 25 + 200 * t * (1 - t), m[1] + 45 + 160 * Math.sin(t * PI) - 620 * t * t), d = nahe(x, y, z); if (d > 0) this.ding("schirm", x, y, z, Math.atan2(-Math.sin(k) * q.d, Math.cos(k) * q.d), -.32 * q.d, gross(d, 3.4), q.f, q.f2); }
    const hu = this.punkt(this.ort.cam); if (hu && w.voegel) for (let i = 0; i < 9; i++) { const k = this.zeit * (.35 + i % 3 * .09) + i * 2.1, R = 34 + i * 9 + Math.sin(k * .7) * 14; this.ding(Math.sin(this.zeit * 9 + i * 2) > -.2 || i % 4 === 0 ? "vogel1" : "vogel2", hu[0] + Math.cos(k) * R, hu[1] + 26 + i * 4 + Math.sin(k * 1.3 + i) * 9, hu[2] + Math.sin(k) * R, -k, .35, 1.3, 0, 0); }
    // Schneefahnen an den Gipfeln
    const stark = klemm((w.wind - 7) / 12, 0, 1) * klemm(.25 + w.neu / 10, 0, 1) * (1 - .6 * w.schneit); if (stark > .02) for (const [k, p] of this.gipfel.entries()) for (let i = 0; i < 12; i++) { const t = (this.zeit * .16 + i / 12 + k * .37) % 1, l = t * (160 + 260 * stark); this.staub(p[0] + w.wx * l + Math.sin(i * 9 + k) * 14, p[1] + 4 + Math.sin(t * 5 + i) * 10 - t * 26, p[2] + w.wz * l + Math.cos(i * 7) * 14, 16 + t * 62, stark * .34 * Math.sin(PI * Math.min(1, t * 1.15 + .04)), 0, (i * .37 + k * .11) % 1); }
    // Rauch aus den Hütten
    if (w.rauch > .02) for (const [k, p] of this.huetten.entries()) for (let i = 0; i < 9; i++) { const t = (this.zeit * .12 + i / 9 + k * .3) % 1; this.staub(p[0] + 3 + w.wx * t * t * (12 + w.wind * 6), p[1] + 12 + t * 24 / (1 + w.wind * .1), p[2] + w.wz * t * t * (12 + w.wind * 6), 1.6 + t * 8, w.rauch * .24 * (1 - t) * Math.min(1, t * 8), 1, (i * .31 + k * .2) % 1); }
    // Lichter im Tal
    const dun = 1 - stufe(-7, -1, this.sonneH); if (dun > .02) { const spaet = klemm(w.wach, 0, 1); for (const q of this.lichter) if (q[3] < spaet && this.sN < 1500) { const d = nahe(q[0], q[1], q[2]); if (d > 0) this.staub(q[0], q[1] + 2, q[2], 5 + d * .0032, dun * .6 * (.6 + q[3]), q[3] * 7 % 1 < .8 ? 2 : 3); } for (const p of this.huetten) { const d = nahe(...p); if (d > 0) this.staub(p[0], p[1] + 7, p[2], 9 + d * .006, dun * .8, 2); } }
    // Sprengung am Morgen
    if (this.knall !== undefined) { this.knall += sch; const t = this.knall; for (const [i, p] of this.d.info.spreng.entries()) { const z0 = t - i * .7; if (z0 < 0 || z0 > 5) continue; const y = this.hoehe(...p) + 4; if (z0 < .25) this.staub(p[0], y, p[1], 60, 1.6 * (1 - z0 / .25), 4); for (let k = 0; k < 16; k++) this.staub(p[0] + Math.cos(k * 2.4) * z0 * (6 + k % 5 * 3) + w.wx * z0 * 7, y + z0 * (5 + k % 4 * 4) * Math.exp(-z0 * .25), p[1] + Math.sin(k * 2.4) * z0 * (6 + k % 5 * 3) + w.wz * z0 * 7, 7 + z0 * 9, .5 * (1 - z0 / 5), 0, k * .13 % 1); } if (t > 8) this.knall = undefined; }
    // Staublawine
    const L = this.law; if (L && L.t >= 0) { L.t = Math.min(1.5, L.t + dt / 15); const q = Math.min(L.T - 1.001, L.t * L.T), i0 = q | 0, f = q - i0, aus = 1 - stufe(1, 1.45, L.t); if (aus > 0) for (let i = 0; i < L.n; i += 2) { const o = (i0 * L.n + i) * 3, p = o + L.n * 3, x = L.B[o] + (L.B[p] - L.B[o]) * f, z = L.B[o + 1] + (L.B[p + 1] - L.B[o + 1]) * f, v = L.B[o + 2], y = this.hoehe(x, z), s = stufe(1, 24, v), rest = stufe(.12, .5, L.t); if (s < .02 && rest < .02) continue; const kr = 9 + s * 24 + L.t * 26 * (i % 7) / 7; this.staub(x + w.wx * L.t * 12, y + kr * (.25 + (i % 11) / 11 * (.6 + s * 1.3)), z + w.wz * L.t * 12, kr, (.16 + .42 * s + .1 * rest) * aus, 0, i * .618 % 1); } }
    this.u.uEZeit = L && L.t >= 0 ? Math.max(.0045, L.t) : 0; this.u.uEBox = L ? L.box : [0, 0, 1, 1];
    const gl = this.gl; for (const k in D) if (k !== "haus" && D[k].z) { gl.bindBuffer(gl.ARRAY_BUFFER, D[k].i); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D[k].d, 0, D[k].z * 8); }
    if (this.sN) { // von hinten nach vorne
      const S = this.sD, n = this.sN, idx = Array.from({length: n}, (_, i) => i), t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = (S[i * 8] - a[0]) * blick[0] + (S[i * 8 + 1] - a[1]) * blick[1] + (S[i * 8 + 2] - a[2]) * blick[2]; idx.sort((x, y) => t[y] - t[x]); const o = this.sO ??= new Float32Array(2600 * 8); idx.forEach((i, k) => o.set(S.subarray(i * 8, i * 8 + 8), k * 8)); gl.bindBuffer(gl.ARRAY_BUFFER, this.sB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o, 0, n * 8); }
  }
  fahre(f, r) { this.auf(f.weg, f.s, r); const p = f.s / f.wl * 2 * PI + f.ph, ein = Math.min(1, f.s / 40, (f.weg.lang - f.s) / 40), q = Math.sin(p) * f.br * ein, sl = Math.cos(p) * f.br * ein * 2 * PI / f.wl; f.x = r.x - r.dz * q; f.z = r.z + r.dx * q; f.y = this.hoehe(f.x, f.z) + .04; const zx = r.dx - r.dz * sl, zz = r.dz + r.dx * sl; f.yaw = Math.atan2(zx, zz); f.neig = Math.sin(p) * .5 * ein * -1; }

  groesse() {
    const gl = this.gl, q = this.c.getBoundingClientRect(), p = Math.min(2, devicePixelRatio || 1) * this.fein, b = Math.max(2, Math.round(q.width * p)), h = Math.max(2, Math.round(q.height * p)); if (b === this.b && h === this.hh) return; this.b = b; this.hh = h; this.c.width = b; this.c.height = h;
    for (const t of this.zt ?? []) gl.deleteTexture(t); const farbe = this.tex(gl.RGBA8, b, h, gl.RGBA, gl.UNSIGNED_BYTE, null), tiefe = this.tex(gl.DEPTH_COMPONENT24, b, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, {linear: false}); this.wb = Math.ceil(b * .5); this.wh = Math.ceil(h * .5); const wk = this.tex(gl.RGBA8, this.wb, this.wh, gl.RGBA, gl.UNSIGNED_BYTE, null); this.zt = [farbe, tiefe, wk];
    this.fb ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, farbe, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tiefe, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Bildspeicher");
    this.wf ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.wf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wk, 0);
  }
  // w: Wetter und Betrieb dieses Augenblicks, siehe tagesfilm.js
  bild(dt, w) {
    if (this.verloren || !this.d) return; const gl = this.gl; this.nr++; this.zeit += dt; this.groesse(); this.u ??= {};
    const zr = w.zeitraffer; this.drift[0] -= w.wx * (6 + w.wind) * dt * zr; this.drift[2] -= w.wz * (6 + w.wind) * dt * zr; this.drift[1] -= dt * 9 * Math.min(zr, 12); const fw = klemm(w.wind, 0, 22) * .55; this.fall[0] += w.wx * fw * dt; this.fall[1] -= (w.nassRegen ? 14 : 2.1) * dt; this.fall[2] += w.wz * fw * dt;
    this.licht(w); this.kamera(Math.min(dt, .1)); Object.assign(this.u, this.t, {uAug: this.auge, uZeit: this.zeit % 1000, uSchatten: this.sT, uRausch: this.rausch, uDrift: this.drift, uFernV: this.fernV, uFarbe: new Float32Array([.012, .013, .016, .05, .06, .075, .55, .32, .22, .16, .085, .04, .8, .85, .9, .1, .13, .17])});
    this.bewege(dt, w);
    const v = this.vor, r = norm(kreuz(v, [0, 1, 0])), u = kreuz(r, v), hf = Math.tan((this.b > this.hh ? .36 : .5) * (this.fest ? .85 : 1) * (this.art === "cam" ? (this.weit ?? 1) : 1)), tx = hf * this.b / this.hh, nf = [this.art === "mit" ? .8 : 5, 75000], VP = mal(linse(tx, hf, ...nf), sicht(this.auge, v, u, r)); this.VP = VP;
    Object.assign(this.u, {uVP: VP, uR: r, uU: u, uV: v, uTan: [tx, hf], uNF: nf, uBild: [this.b, this.hh], uTiefe: this.zt[1], uWolk: this.zt[2], uBild1: this.zt[0]});
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const lr = this.u.uLichtR, sa = this.schattenAlt; gl.bindVertexArray(this.leer);
    if (!sa || Math.abs(sa[0] - lr[0]) + Math.abs(sa[1] - lr[1]) + Math.abs(sa[2] - lr[2]) > .0035) { this.schattenAlt = lr.slice(); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sF); gl.viewport(0, 0, 768, 768); this.nimm("schatten"); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.b, this.hh); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    // Sichtbare Kacheln
    const sicht1 = (x, z, q, y0, y1) => { const e = [0, 0, 0, 0, 0]; for (let i = 0; i < 8; i++) { const X = x + (i & 1) * q, Y = i & 2 ? y1 : y0, Z = z + (i >> 2) * q, cx = VP[0] * X + VP[4] * Y + VP[8] * Z + VP[12], cy = VP[1] * X + VP[5] * Y + VP[9] * Z + VP[13], cw = VP[3] * X + VP[7] * Y + VP[11] * Z + VP[15]; if (cx < -cw) e[0]++; if (cx > cw) e[1]++; if (cy < -cw) e[2]++; if (cy > cw) e[3]++; if (cw < 0) e[4]++; } return !e.includes(8); };
    const lod = [[], [], [], []], da = []; this.kacheln.forEach(([x, z, y0, y1], i) => { if (!sicht1(x, z, 448, y0 - 60, y1 + 45)) return; const d = Math.hypot(Math.max(x - this.auge[0], 0, this.auge[0] - x - 448), Math.max(y0 - this.auge[1], 0, this.auge[1] - y1), Math.max(z - this.auge[2], 0, this.auge[2] - z - 448)); lod[d < 1900 ? 0 : d < 4200 ? 1 : 2].push(x, z, 448); da.push([i, d]); });
    this.nimm("boden", {uTeil: 0}); lod.forEach((l, i) => { if (!l.length) return; const k = this.kachel[i]; gl.bindBuffer(gl.ARRAY_BUFFER, k.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(l)); gl.bindVertexArray(k.vao); gl.drawElementsInstanced(gl.TRIANGLES, k.n, gl.UNSIGNED_SHORT, 0, l.length / 3); });
    this.nimm("ferne"); gl.bindVertexArray(this.fernNetz.vao); gl.drawElements(gl.TRIANGLES, this.fernNetz.n, gl.UNSIGNED_INT, 0);
    this.nimm("baum"); gl.bindVertexArray(this.baumVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.baumPuffer); for (const [i, d] of da) { const [s, n] = this.baumFeld[i]; const m = Math.round(n * (d < 2400 ? 1 : d < 4000 ? .75 : .4)); if (!m) continue; gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, s * 12); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.baumN, m); }
    this.nimm("ding"); for (const D of Object.values(this.dinge)) if (D.z) { gl.bindVertexArray(D.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, D.n, D.z); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.nimm("strich"); gl.bindVertexArray(this.strichVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.strichN); gl.disable(gl.BLEND);
    this.nimm("himmel"); gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.sN) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.nimm("staub"); gl.bindVertexArray(this.staubFeld); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.sN); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.leer); gl.bindFramebuffer(gl.FRAMEBUFFER, this.wf); gl.viewport(0, 0, this.wb, this.wh); if (this.u.uWolken > 0) { this.nimm("wolken", {uSchritte: this.fein > .8 ? 34 : 24}); gl.drawArrays(gl.TRIANGLES, 0, 3); } else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.b, this.hh); const so = this.u.uSonne, ps = this.punktBild(this.auge.map((x, i) => x + so[i] * 40000)); this.blende = Math.max(0, (this.blende ?? 0) - dt * 1.6);
    this.nimm("fertig", {uPix: [1 / this.b, 1 / this.hh], uWPix: [1 / this.wb, 1 / this.wh], uSonneB: ps ? [ps[0], 1 - ps[1]] : [0, 0], uSonneS: ps && this.sonneH > -1.5 ? stufe(-1.5, 2, this.sonneH) : 0, uGlutF: this.u.uGlut.map(x => x * .5 + .12), uSeite: this.hh / this.b, uAuf: (1 - this.blende) * (w.auf ?? 1), uBlitz: this.knall < .2 ? .05 : 0}); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (w.flocken > 5) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.nimm("flocke", {uFall: this.fall, uGross: this.hh, uMenge: Math.min(5200, w.flocken), uHell: .12 + .83 * stufe(-9, 6, this.sonneH)}); gl.drawArrays(gl.POINTS, 0, Math.min(5200, w.flocken) | 0); gl.disable(gl.BLEND); }
    // Auflösung an das Gerät anpassen
    if (dt < .2) this.mittel += (dt * 1000 - this.mittel) * .04; if (this.nr % 45 === 0 && !this.festeFeinheit) { if (this.mittel > 27 && this.fein > .5) { this.fein = Math.max(.5, this.fein - .12); this.mittel = 20; } else if (this.mittel < 17.5 && this.fein < 1 && this.nr > 400 && !this.hochVersucht) { this.fein = Math.min(1, this.fein + .1); this.hochVersucht = this.nr; } }
    if (this.nr % 3 === 0) this.schilderZeigen();
  }
  punktBild(p) { const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w <= 0) return null; const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w; return Math.abs(x) > 1.6 || Math.abs(y) > 1.6 ? null : [x * .5 + .5, .5 - y * .5, w]; }
  // Namen der Gipfel und Hütten
  schilder() { if (!this.schildBox) return; const n = this.d.info.namen, wahl = [...n.filter(q => q[1] === "g").sort((a, b) => b[4] - a[4]).slice(0, 16), ...n.filter(q => q[1] === "h" && q[4] > (this.g === "gletscher" ? 2250 : 1750)), ...n.filter(q => /^(Sennjoch|Kreuzjoch|Eisjoch|Zwölfernieder)$/.test(q[0]))];
    this.schild = wahl.filter((q, i) => wahl.findIndex(m => m[0] === q[0]) === i).map(q => { const e = document.createElement("span"); e.className = "sch " + q[1]; e.textContent = q[0].replace(/ - .*/, ""); if (q[1] === "g") { const s = document.createElement("small"); s.textContent = q[4] + " m"; e.append(s); } return {e, p: [q[2], this.hoehe(q[2], q[3]) + (q[1] === "g" ? 12 : 16), q[3]]}; }); const i = document.createElement("span"); i.className = "sch ich"; i.textContent = "Alban"; this.ichSchild = i; this.schildBox.replaceChildren(...this.schild.map(s => s.e), i); }
  schilderZeigen() { if (!this.schildBox) return; const belegt = [], q = this.c.clientWidth, h = this.c.clientHeight, nebel = 1.3 / this.u.uNebel; const zeig = (e, p, d0, immer) => { const b = this.punktBild(p); let gut = b && b[0] > .03 && b[0] < .97 && b[1] > .1 && b[1] < .72 && b[2] > 40 && (immer || b[2] < Math.min(d0, nebel)); if (gut) { const x = b[0] * q, y = b[1] * h; gut = (q < 700 ? y > 200 : x > 300 || y > 210) && !belegt.some(o => Math.abs(o[0] - x) < 74 && Math.abs(o[1] - y) < 30) && this.frei(this.auge, p); if (gut) { belegt.push([x, y]); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; } } e.classList.toggle("da", !!gut && !this.ohneSchild); };
    zeig(this.ichSchild, [this.ich.x, this.ich.y + 6, this.ich.z], 4500, true); if (!this.ichDa || this.art === "mit") this.ichSchild.classList.remove("da"); for (const s of this.schild) zeig(s.e, s.p, 7000); }
}
Object.assign(BERG, {Berg, ladeGebiet, ORT});
}
