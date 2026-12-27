// Skispiel, Teil 1: feine Schneeoberfläche, Fahrphysik, Skifahrer aus Gliedern, Spuren im Schnee
{
const {vs, kopf, hoch, wolk} = BERG.bau, {norm, kreuz, misch, stufe, Berg} = BERG, PI = Math.PI, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), N = 1024, W = 3584, G = 9.81;
const zufall = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wink = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };

// Oberfläche ------------------------------------------------------------------------------------------
// Grafikkarte und Physik rechnen dieselbe Formel: weiche Kurvenfläche durch das Geländeraster, dazu Wellen im Tiefschnee,
// Rippen auf der Piste, Buckel auf schwarzen Pisten und Schanzen
const KACHEL = 64, FEIN = 256, SMAX = 8;
const HSP = `
uniform sampler2D uPiste,uWellen,uSpielM;uniform highp sampler2D uDetail;uniform vec3 uRelief;uniform vec4 uSchA[${SMAX}],uSchB[${SMAX}];
// Laserscan mit 1,75 m: weiche Fläche aus vier gefilterten Zugriffen
float feinH(vec2 p){vec2 t=(p+3584.)/1.75-.5,i=floor(t),f=t-i,s=1.-f,a=s*s*s/6.,b=(3.*f*f*f-6.*f*f+4.)/6.,d=f*f*f/6.,c=1.-a-b-d,g0=a+b,g1=c+d,k0=(i-.5+b/g0)/4096.,k1=(i+1.5+d/g1)/4096.;
  return g0.y*(g0.x*textureLod(uDetail,k0,0.).r+g1.x*textureLod(uDetail,vec2(k1.x,k0.y),0.).r)+g1.y*(g0.x*textureLod(uDetail,vec2(k0.x,k1.y),0.).r+g1.x*textureLod(uDetail,k1,0.).r);}
float hSp(vec2 p){vec2 u=clamp((p+3584.)/7.-.5,vec2(1.),vec2(1021.999));ivec2 i=ivec2(u);vec2 t=u-vec2(i),s=1.-t;
  vec4 wx=vec4(s.x*s.x*s.x,3.*t.x*t.x*t.x-6.*t.x*t.x+4.,3.*s.x*s.x*s.x-6.*s.x*s.x+4.,t.x*t.x*t.x)/6.,wy=vec4(s.y*s.y*s.y,3.*t.y*t.y*t.y-6.*t.y*t.y+4.,3.*s.y*s.y*s.y-6.*s.y*s.y+4.,t.y*t.y*t.y)/6.;float h=0.;
  for(int j=0;j<4;j++){ivec2 k=i+ivec2(-1,j-1);h+=wy[j]*dot(wx,vec4(texelFetch(uHoehe,k,0).r,texelFetch(uHoehe,k+ivec2(1,0),0).r,texelFetch(uHoehe,k+ivec2(2,0),0).r,texelFetch(uHoehe,k+ivec2(3,0),0).r));}
  float pi=smoothstep(-2.5,1.5,(textureLod(uPiste,(p+3584.)/7168.,0.).g*255.-128.)/3.);vec3 w=textureLod(uWellen,p/${KACHEL}.,0.).rgb;float bu=textureLod(uSpielM,(p+3584.)/7168.,0.).r;
  h+=feinH(p)+mix(w.r*uRelief.x,w.g*uRelief.y,pi)+w.b*uRelief.z*bu;
  for(int j=0;j<${SMAX};j++){vec4 A=uSchA[j],B=uSchB[j];if(B.y<=0.)continue;vec2 d=p-A.xy;float a=dot(d,A.zw),b=abs(d.x*A.w-d.y*A.z);if(a<-1.||a>B.x+B.w+16.||b>B.z+2.)continue;
    float y=a<B.x?pow(max(a,0.)/B.x,1.7):a<B.x+B.w?mix(1.,.5,smoothstep(0.,.55,a-B.x)):.5*(1.-smoothstep(0.,15.,a-B.x-B.w));h+=B.y*y*smoothstep(B.z+1.4,B.z-.2,b);}
  return h;}
`;
const bspl = t => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6]; };
const glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Feines Gelände: 8 Bit mit Wurzelkennlinie, nahe null millimetergenau, außen bis 6 m
const LUT = Float32Array.from({length: 256}, (_, i) => { const e = (i - 128) / 127; return Math.sign(e) * e * e * 6; }), halb = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return Uint16Array.from(LUT, x => { f[0] = x; const b = u[0], e = (b >> 23 & 255) - 112; return e < 1 ? b >> 16 & 0x8000 : b >> 16 & 0x8000 | e << 10 | b >> 13 & 1023; }); })();
async function ladeFein(g) {
  const r = await fetch(`berg/${g}-spiel.webp`); if (!r.ok) throw new Error("Spielgelände " + r.status); const bm = await createImageBitmap(await r.blob(), {colorSpaceConversion: "none", premultiplyAlpha: "none"}), o = new Uint8Array(4096 * 4096), c = document.createElement("canvas"); c.width = 4096; c.height = 512; const k = c.getContext("2d", {willReadFrequently: true});
  for (let s = 0; s < 8; s++) { k.drawImage(bm, 0, -s * 512); const d = k.getImageData(0, 0, 4096, 512).data; for (let i = 0, q = s * 512 * 4096; i < 4096 * 512; i++) o[q + i] = d[i * 4]; await new Promise(r => setTimeout(r)); } bm.close(); c.width = c.height = 0; return o;
}
// Neigung des ganzen Geländes in eine Textur rechnen, damit auch ferne Hänge jede Mulde zeigen
BERG.P.gelN = [`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`, `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D uHoehe,uDetail;out vec4 o;
float d(ivec2 p){return texelFetch(uDetail,clamp(p,ivec2(0),ivec2(4095)),0).r;}
void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 u=clamp((vec2(P)+.5)*.25-.5,vec2(1.),vec2(1021.999));ivec2 i=ivec2(u);vec2 t=u-vec2(i),s=1.-t;
  vec4 wx=vec4(s.x*s.x*s.x,3.*t.x*t.x*t.x-6.*t.x*t.x+4.,3.*s.x*s.x*s.x-6.*s.x*s.x+4.,t.x*t.x*t.x)/6.,wy=vec4(s.y*s.y*s.y,3.*t.y*t.y*t.y-6.*t.y*t.y+4.,3.*s.y*s.y*s.y-6.*s.y*s.y+4.,t.y*t.y*t.y)/6.,ax=vec4(-s.x*s.x,3.*t.x*t.x-4.*t.x,-3.*s.x*s.x+4.*s.x,t.x*t.x)*.5,ay=vec4(-s.y*s.y,3.*t.y*t.y-4.*t.y,-3.*s.y*s.y+4.*s.y,t.y*t.y)*.5;vec2 g=vec2(0.);
  for(int j=0;j<4;j++){ivec2 k=i+ivec2(-1,j-1);vec4 h=vec4(texelFetch(uHoehe,k,0).r,texelFetch(uHoehe,k+ivec2(1,0),0).r,texelFetch(uHoehe,k+ivec2(2,0),0).r,texelFetch(uHoehe,k+ivec2(3,0),0).r);g+=vec2(wy[j]*dot(ax,h),ay[j]*dot(wx,h));}g/=7.;
  float a=d(P+ivec2(-1,-1)),b=d(P+ivec2(0,-1)),c=d(P+ivec2(1,-1)),e=d(P+ivec2(-1,0)),f=d(P+ivec2(1,0)),k=d(P+ivec2(-1,1)),l=d(P+ivec2(0,1)),m=d(P+ivec2(1,1));g+=vec2(3.*(c+m-a-k)+10.*(f-e),3.*(k+m-a-c)+10.*(l-b))/(32.*1.75);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o=vec4(n.xz*.5+.5+r/255.,0.,1.);}`];
Berg.prototype.feinTextur = function (d) {
  const gl = this.gl, t = gl.createTexture(), z = 512; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); const par = (a, b, c) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, a); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, 4096, 4096); par(gl.LINEAR); const b = new Uint16Array(4096 * z); for (let y = 0; y < 4096; y += z) { for (let i = 0, q = y * 4096; i < b.length; i++) b[i] = halb[d[q + i]]; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, 4096, z, gl.RED, gl.HALF_FLOAT, b); }
  const n = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, n); gl.texStorage2D(gl.TEXTURE_2D, 13, gl.RG8, 4096, 4096); par(gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, n, 0); gl.viewport(0, 0, 4096, 4096); this.nimm("gelN", {uHoehe: this.t.uHoehe, uDetail: t}); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < 4096; y += 512) { gl.scissor(0, y, 4096, 512); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); } gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.bindTexture(gl.TEXTURE_2D, n); gl.generateMipmap(gl.TEXTURE_2D); return [t, n];
};
// Kachelbares Rauschen für die Wellen, einmal berechnet
function wellen() {
  const n = FEIN, o = new Float32Array(n * n * 4), lage = (f, saat) => { const r = zufall(saat), g = Array.from({length: f * f}, () => r()); return (x, y) => { x *= f / n; y *= f / n; const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (p, k) => g[(k % f + f) % f * f + (p % f + f) % f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v - .5; }; };
  const a = lage(5, 1), b = lage(11, 2), c = lage(23, 3), d = lage(53, 4), e = lage(17, 5), f = lage(41, 6);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { o[k] = a(x, y) * 1.1 + b(x, y) * .62 + c(x, y) * .26 + d(x, y) * .07; o[k + 1] = e(x, y) * .7 + f(x, y) * .4; const m = Math.sin(x / n * 2 * PI * 13) * Math.sin(y / n * 2 * PI * 13), q = Math.sign(m) * Math.pow(Math.abs(m), .8); o[k + 2] = q * .5 + a(y, x) * .3; o[k + 3] = 0; }
  return o;
}
// Welt des Spiels: Höhe, Schneeart, Hindernisse
class Welt {
  constructor(b) {
    this.b = b; this.d = b.d; this.hr = b.h; this.rnd = b.d.rand; this.wel = Welt.w ??= wellen(); this.relief = [.3, .03, 0]; this.schanzen = []; this.rails = []; this.nah = []; this.wetter({neu: 5, temp: -5, spur: .3});
    // Schwarze Pisten bekommen Buckel, aber nicht am Rand
    const m = this.maske = new Uint8Array(N * N); for (const w of b.d.wege.piste) if (w.s === "s") for (const [x, z] of BERG.rund(w.p)) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const X = x + i * 7, Z = z + j * 7, r = Math.hypot(i, j) * 7, k = klemm((Z + W) / 7 | 0, 0, N - 1) * N + klemm((X + W) / 7 | 0, 0, N - 1), s = (this.rnd[k] - 128) / 3; m[k] = Math.max(m[k], 255 * glatt(2, 9, s) * glatt(26, 14, r)); }
    // Bäume und feste Dinge in Feldern zu 14 m
    const f = this.feld = new Map(), rein = (x, z, r, hoch, art) => { const k = (Math.floor((z + W) / 14) << 10) + Math.floor((x + W) / 14); let l = f.get(k); if (!l) f.set(k, l = []); l.push([x, z, r, hoch, art]); };
    for (let i = 0; i < b.d.bx.length; i++) { const x = b.d.bx[i] / 8 - W, z = b.d.bz[i] / 8 - W; if (b.rand(x, z) > -1.5) continue; const h = b.d.bh[i] / 4; rein(x, z, .16 + h * .014, h, "baum"); }
    const H = b.dinge.haus; for (let i = 0; i < H.z; i++) { const o = i * 8; const hs = H.d[o + 5], hc = Math.cos(H.d[o + 3]), hn = Math.sin(H.d[o + 3]); for (const [u, v, k] of [[0, 0, 4.75], [0, 1.6, 4.1], [2.9, .4, 3.05], [-2.9, .4, 3.05], [3.1, 2.8, 2.95], [-3.1, 2.8, 2.95], [3.1, -2.1, 2.95], [-3.1, -2.1, 2.95]]) rein(H.d[o] + (u * hc + v * hn) * hs, H.d[o + 2] + (v * hc - u * hn) * hs, k * hs, 9, "haus"); } const T = b.dinge.station; for (let i = 0; i < T.z; i++) { const o = i * 8; rein(T.d[o], T.d[o + 2], 5 * T.d[o + 5], 9, "haus"); }
    for (const l of b.lift) for (const q of l.stuetzen ?? []) rein(q[0], q[1], .55, 14, "stuetze");
  }
  // neu: Neuschnee in cm, temp in Grad, spur: wie zerfahren (0 bis 1)
  wetter(w) { this.w = w; const t = w.temp; this.tief = klemm(w.neu / 45, .12, 1); this.eis = klemm((-t - 3) / 9, 0, 1) * klemm(1 - w.neu / 6, 0, 1) * (.35 + .65 * w.spur); this.sulz = klemm((t - .5) / 5, 0, 1); this.relief = [(.06 + .2 * this.tief) * (this.d.detail ? 1 : 1.8), .012 + .06 * w.spur * w.spur, .55]; }
  bspline(x, z) { const h = this.hr, u = klemm((x + W) / 7 - .5, 1, 1021.999), v = klemm((z + W) / 7 - .5, 1, 1021.999), i = u | 0, j = v | 0, a = bspl(u - i), b = bspl(v - j); let s = 0; for (let q = 0; q < 4; q++) { const k = (j + q - 1) * N + i - 1; s += b[q] * (h[k] * a[0] + h[k + 1] * a[1] + h[k + 2] * a[2] + h[k + 3] * a[3]); } return s; }
  zw(f, x, z) { const u = klemm((x + W) / 7 - .5, 0, 1022.99), v = klemm((z + W) / 7 - .5, 0, 1022.99), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; }
  rand(x, z) { return (this.zw(this.rnd, x, z) - 128) / 3; }
  // Rest aus dem Laserscan, dieselbe weiche Fläche wie auf der Grafikkarte
  fein(x, z) { const D = this.d.detail; if (!D) return 0; const u = klemm((x + W) / 1.75 - .5, 1, 4093.99), v = klemm((z + W) / 1.75 - .5, 1, 4093.99), i = u | 0, j = v | 0, a = bspl(u - i), b = bspl(v - j); let s = 0; for (let q = 0; q < 4; q++) { const k = (j + q - 1) * 4096 + i - 1; s += b[q] * (LUT[D[k]] * a[0] + LUT[D[k + 1]] * a[1] + LUT[D[k + 2]] * a[2] + LUT[D[k + 3]] * a[3]); } return s; }
  h(x, z) {
    let y = this.bspline(x, z) + this.fein(x, z); const pi = glatt(-2.5, 1.5, this.rand(x, z)), n = FEIN, u = (x / KACHEL * n - .5), v = (z / KACHEL * n - .5), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = this.wel, q = (p, k) => ((k & 255) * n + (p & 255)) * 4, k0 = q(i, j), k1 = q(i + 1, j), k2 = q(i, j + 1), k3 = q(i + 1, j + 1), c = o => (w[k0 + o] * (1 - a) + w[k1 + o] * a) * (1 - b) + (w[k2 + o] * (1 - a) + w[k3 + o] * a) * b, bu = this.zw(this.maske, x, z) / 255;
    y += pi < 1 ? c(0) * this.relief[0] * (1 - pi) : 0; if (pi > 0) y += c(1) * this.relief[1] * pi; if (bu > .003) y += c(2) * this.relief[2] * bu;
    for (const s of this.nah) y += this.schanze(s, x, z); return y;
  }
  // Schanze: x, z Anfang, dx, dz Richtung, l Anlauf, h Höhe, b halbe Breite, t Tischlänge
  schanze(s, x, z) { const X = x - s.x, Z = z - s.z, a = X * s.dx + Z * s.dz, b = Math.abs(X * s.dz - Z * s.dx); if (a < -1 || a > s.l + s.t + 16 || b > s.b + 2) return 0; const y = a < s.l ? Math.pow(Math.max(a, 0) / s.l, 1.7) : a < s.l + s.t ? 1 - .5 * glatt(0, .55, a - s.l) : .5 * (1 - glatt(0, 15, a - s.l - s.t)); return s.h * y * glatt(s.b + 1.4, s.b - .2, b); }
  naheSchanzen(x, z) { if (!this.schanzen.length) { this.nah = []; return; } this.nah = this.schanzen.map(s => [Math.hypot(s.x - x, s.z - z), s]).sort((a, b) => a[0] - b[0]).slice(0, SMAX).map(a => a[1]); }
  normale(x, z, e = .6) { const a = this.h(x + e, z) - this.h(x - e, z), b = this.h(x, z + e) - this.h(x, z - e), l = 1 / Math.hypot(a, 2 * e, b); return [-a * l, 2 * e * l, -b * l]; }
  // Schneeart an dieser Stelle. halt: seitlicher Halt in m/s², reib: Gleitreibung, zieh: Widerstand mit dem Quadrat des Tempos
  schnee(x, z, ny) {
    const p = glatt(-1.5, 1, this.rand(x, z)), t = this.tief, e = this.eis, s = this.sulz, o = this.so ??= {};
    o.piste = p; o.tief = (1 - p) * t; o.fels = ny < .6 ? klemm((.6 - ny) / .06, 0, 1) * (1 - p) * (1 - t * .5) : 0; o.eis = p * e; o.sulz = s;
    o.halt = misch(9.2 - 1.2 * s, 12.4 - 5 * e - 3 * s, p); o.reib = misch(.045 + .035 * t + .05 * s, .032 - .012 * e + .04 * s, p) + o.fels * .5; o.zieh = misch(.0012 + .0032 * t, 0, p); o.art = o.fels > .4 ? "Fels" : p < .5 ? (s > .4 ? "Sulz" : t > .35 ? "Pulver" : "Gelände") : e > .45 ? "Eisig" : s > .4 ? "Sulzig" : "Piste"; return o;
  }
  // Hindernisse im Umkreis r
  um(x, z, r, f) { const a = Math.floor((x - r + W) / 14), b = Math.floor((x + r + W) / 14), c = Math.floor((z - r + W) / 14), d = Math.floor((z + r + W) / 14); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.feld.get((j << 10) + i); if (l) for (const q of l) { const e = Math.hypot(q[0] - x, q[1] - z) - q[2]; if (e < r) f(q, e); } } }
}

// Fahrphysik ------------------------------------------------------------------------------------------
// e: lenk -1 bis 1 (rechts positiv), hock 0 bis 1, brems 0 bis 1, sprung gedrückt oder nicht, griff in der Luft
class Fahrer {
  constructor(welt) { this.welt = welt; this.leicht = true; this.ereignis = []; this.setze(0, 0, 0); }
  setze(x, z, yaw, v = 0) {
    this.p = [x, this.welt.h(x, z), z]; const n = this.n = this.welt.normale(x, z); this.yaw = yaw; const f = this.richtung(); this.v = f.map(q => q * v); this.boden = true; this.steht = v < .5; this.kante = 0; this.neig = 0; this.tief = .3; this.quer = 0; this.dreh = 0; this.dreht = 0; this.rail = null; this.sw = false; this.grab = 0; this.grabs = new Set(); this.sturz = 0; this.auf = 0; this.lade = 0; this.luft = 0; this.flip = 0; this.flipV = 0; this.spin = 0; this.spinV = 0; this.griff = 0; this.griffZeit = 0; this.last = 1; this.rutsch = 0; this.stoss = 0; this.stossV = 0; this.wackel = 0; this.schub = 0; this.weg = 0; this.gut = [[x, z, yaw]]; this.gutT = 0; this.absprung = null; this.sprungAlt = false; this.zeit = 0; this.ereignis.length = 0; this.s = this.welt.schnee(x, z, n[1]); return this;
  }
  get tempo() { return Math.hypot(...this.v); }
  // Fahrtrichtung in der Hangebene
  richtung() { const n = this.n, sx = Math.sin(this.yaw), cz = Math.cos(this.yaw), y = -(n[0] * sx + n[2] * cz) / Math.max(n[1], .2), l = 1 / Math.hypot(sx, y, cz); return [sx * l, y * l, cz * l]; }
  // Auf dem Rail: in seiner Richtung weiter, mit links und rechts quer stellen, Springen zum Abheben
  aufRail(r, a) { this.rail = r; this.railA = a; this.railM = 0; this.railQ = 0; this.boden = true; this.last = 1; const w = this.v[0] * r.d3[0] + this.v[1] * r.d3[1] + this.v[2] * r.d3[2]; this.railV = Math.max(2, w); this.railSpin = Math.round(Math.abs(this.spin) / PI) * 180; this.flip = this.flipV = this.spin = this.spinV = 0; this.griff = 0; this.dreh = 0; this.stossV -= 1.6; this.melde("rail auf", {}); }
  rutschen(dt, e) {
    const r = this.rail, los = !e.sprung && this.sprungAlt; this.sprungAlt = e.sprung; this.railV += (-G * r.d3[1] - .35 * Math.sign(this.railV)) * dt; this.railA += this.railV * dt; this.railM += this.railV * dt; const a = this.railA; this.p = [r.x + r.d3[0] * a, r.y + r.d3[1] * a, r.z + r.d3[2] * a]; this.v = r.d3.map(q => q * this.railV); this.yaw += wink(Math.atan2(r.dx, r.dz) - this.yaw) * Math.min(1, dt * 14); this.n = norm([-r.d3[0] * r.d3[1], 1 - r.d3[1] * r.d3[1], -r.d3[2] * r.d3[1]]);
    this.quer += (e.lenk * 1.5 - this.quer) * Math.min(1, dt * 8); this.railQ = Math.max(this.railQ, Math.abs(this.quer)); this.neig *= 1 - Math.min(1, dt * 8); this.kante = 0; this.rutsch = 0; if (e.sprung) this.lade = Math.min(1, this.lade + dt / .55); this.tief += ((e.sprung ? .55 + .4 * this.lade : .42) - this.tief) * Math.min(1, dt * 9); this.stossV += (-this.stoss * 130 - this.stossV * 15) * dt; this.stoss += this.stossV * dt;
    if (los || a > r.l || a < -.2) { if (los) { this.v[1] += 2 + 1.5 * this.lade; } this.rail = null; this.boden = false; this.luft = 0; this.lade = 0; this.vorFrei = this.zurFrei = false; this.griffZeit = 0; this.grabs = new Set(); this.sw = false; this.absprung = {p: this.p.slice(), v: this.railV, y: this.p[1]}; this.pitch0 = this.pitchL = Math.asin(klemm(r.d3[1], -1, 1)); this.melde("rail", {m: this.railM, quer: this.railQ > .9, spin: this.railSpin}); }
  }
  melde(art, o = {}) { this.ereignis.push({art, ...o}); }
  schritt(dt, e) {
    this.zeit += dt; const W0 = this.welt, p = this.p, v = this.v; let v0 = Math.hypot(v[0], v[1], v[2]);
    if (this.sturz > 0) return this.fallen(dt, e);
    if (this.rail) return this.rutschen(dt, e);
    const druck = e.sprung && !this.sprungAlt, los = !e.sprung && this.sprungAlt; this.sprungAlt = e.sprung;
    if (this.boden) {
      const e0 = .55 + Math.min(v0, 30) * .018, zr = v0 > 3 ? e0 / v0 : 0, n = this.n = W0.normale(p[0] - v[0] * zr, p[2] - v[2] * zr, e0), s = this.s = W0.schnee(p[0], p[2], n[1]); let f = this.richtung(); const q = kreuz(n, f); // q zeigt nach links vom Fahrer aus gesehen: rechts ist -q
      const vf = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], hang = Math.hypot(n[0], n[2]) / n[1], gf = -G * f[1];
      if (this.steht) { this.kante *= .9; this.neig *= .9; this.quer += ((e.brems > .3 ? 0 : 0) - this.quer) * .05; this.tief += (.22 - this.tief) * dt * 5; if (e.lenk || e.hock > .3 || los) { this.steht = false; } else { v[0] = v[1] = v[2] = 0; this.last = 1; return; } }
      // Lenken: aufkanten und auf dem Radius des Skis fahren. Mehr Druck auf den Stick als der Schnee hält: der Ski driftet
      const halt = s.halt * (this.leicht ? 1.12 : 1) * klemm(this.last, .35, 1.7), st = Math.sign(e.lenk) * Math.pow(Math.abs(e.lenk), 1.25); this.kante += (st - this.kante) * (1 - Math.exp(-dt * (s.piste > .5 ? 8.5 : 6.5)));
      const k = this.kante, R = misch(15.5, 13, s.piste), carve = vf * Math.sin(Math.abs(k) * 1.08) / R, dreh = 1.75 * Math.abs(k) * Math.exp(-Math.abs(vf) / 13) + (e.brems > .2 ? .5 * Math.abs(k) : 0), grenz = halt * (.94 + .34 * glatt(.72, 1, Math.abs(k))) / Math.max(Math.abs(vf), 1), om = Math.sign(k) * Math.min(carve + dreh, Math.max(grenz, .18), 2.6);
      this.yaw -= om * dt; this.omega = om;
      // Fast im Stand am Hang: Ski drehen von selbst talwärts, wenn nicht gebremst wird
      if (v0 < 2.2 && hang > .07 && e.brems < .2 && Math.abs(e.lenk) < .25 && !(e.hock > .3)) { const tal = Math.atan2(n[0], n[2]); this.yaw += klemm(wink(tal - this.yaw), -1, 1) * dt * 1.1; }
      f = this.richtung(); const q2 = kreuz(n, f), g = [G * n[1] * n[0], G * (n[1] * n[1] - 1), G * n[1] * n[2]]; // Schwerkraft entlang der Hangebene
      v[0] += g[0] * dt; v[1] += g[1] * dt; v[2] += g[2] * dt;
      const vq = v[0] * q2[0] + v[1] * q2[1] + v[2] * q2[2], hs = Math.min(Math.abs(vq), halt * dt * (e.brems > .3 ? .6 : 1)); for (let i = 0; i < 3; i++) v[i] -= q2[i] * Math.sign(vq) * hs; this.rutsch += ((Math.abs(vq) > .25 ? Math.abs(vq) : 0) - this.rutsch) * Math.min(1, dt * 9);
      // Widerstände
      v0 = Math.hypot(...v); const hocke = e.hock * (1 - e.brems), luftw = misch(.0036, .0016, hocke) + s.zieh, quer = Math.min(1, this.rutsch / 6), bremse = e.brems * (6.2 + .28 * s.halt) * (s.piste > .5 ? 1 - .4 * s.eis : .85), ab = Math.min(v0, (G * n[1] * this.last * (s.reib + quer * .06) + v0 * v0 * luftw + bremse) * dt); if (v0 > 1e-4) for (let i = 0; i < 3; i++) v[i] *= 1 - ab / v0;
      // Im Flachen anschieben
      const vs = e.hock > .4 ? 7.6 : 5.6; if (v0 < vs && e.brems < .2 && gf < .9 && gf > -2.6) { const a = 3 * (1 - v0 / (vs + .2)) + Math.max(0, -gf) * .7; for (let i = 0; i < 3; i++) v[i] += f[i] * a * dt; this.schub = Math.min(1, this.schub + dt * 4); } else this.schub = Math.max(0, this.schub - dt * 3);
      // Bergauf im Grätenschritt: nach vorne drücken. Rückwärts wegrutschen gibt es nicht, die Kanten halten
      const vl = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], steig = e.hock > .3 && gf < -.8 && hang < 2; if (gf < -.3 && vl < (steig ? 3.2 : 0)) { const a = ((steig ? 3.2 : 0) - vl) * Math.min(1, dt * 9); for (let i = 0; i < 3; i++) v[i] += f[i] * a; if (steig) this.schub = Math.min(1, this.schub + dt * 7); }
      if (e.brems > .5 && v0 < .7) { v[0] = v[1] = v[2] = 0; this.steht = true; this.melde("steht"); return; }
      // Haltung
      const ziel = klemm(Math.atan2(vf * om, G * 1.05), -1.08, 1.08); this.neig += (ziel - this.neig) * (1 - Math.exp(-dt * 9)); const qz = e.brems > .15 ? (Math.abs(this.neig) > .05 ? Math.sign(this.neig) : this.querS ?? 1) * 1.2 * e.brems * glatt(.6, 3, v0) : klemm(this.rutsch * .07, 0, .5) * Math.sign(om); if (Math.abs(this.neig) > .1) this.querS = Math.sign(this.neig); this.quer += (qz - this.quer) * (1 - Math.exp(-dt * 7));
      if (e.sprung) this.lade = Math.min(1, this.lade + dt / .55); const tz = e.sprung ? .55 + .4 * this.lade : Math.max(.2 + Math.abs(this.neig) * .45, hocke * (steig ? .3 : .95), e.brems * .55) + (s.piste < .5 ? .06 : 0); this.tief += (tz - this.tief) * (1 - Math.exp(-dt * 9));
      if (this.dreh) { this.dreht += dt; if (this.dreht > 7 || e.brems > .5) { this.dreh -= Math.sign(this.dreh) * Math.min(Math.abs(this.dreh), dt * 5); } }
      // Bewegen. Beine schlucken kleine Wellen, bei Kanten und Schanzen geht es in die Luft
      const altVy = v[1]; p[0] += v[0] * dt; p[2] += v[2] * dt; const y1 = p[1] + v[1] * dt, h = W0.h(p[0], p[2]); this.weg += v0 * dt; let ab2 = false;
      if (los) { const kr = 2.1 + 1.6 * this.lade; v[0] += n[0] * kr; v[1] += n[1] * kr + .3; v[2] += n[2] * kr; this.lade = 0; ab2 = true; this.pop = true; } else if (y1 - h > .035 + .11 * (1 - this.tief) && v0 > 5) { ab2 = true; this.pop = false; }
      if (ab2) { p[1] = Math.max(y1, h + .01); this.boden = false; this.luft = 0; this.flip = 0; this.flipV = 0; this.vorFrei = this.zurFrei = false; this.spin = 0; this.spinV = this.pop ? -om * .5 : 0; this.griffZeit = 0; this.grabs = new Set(); this.sw = Math.abs(this.dreh) > 2; this.lade = 0; this.absprung = {p: p.slice(), v: v0, y: p[1]}; this.last = 0; this.pitch0 = Math.asin(klemm(f[1], -1, 1)); this.pitchL = this.pitch0; this.stehF = f; return; }
      p[1] = h; const n1 = W0.normale(p[0] - v[0] * zr, p[2] - v[2] * zr, e0), vn = v[0] * n1[0] + v[1] * n1[1] + v[2] * n1[2]; for (let i = 0; i < 3; i++) v[i] -= n1[i] * vn;
      const druckN = klemm(n[1] - vn / dt / G * .5 + Math.abs(vf * om) / G * .5, 0, 3); this.last += (druckN - this.last) * Math.min(1, dt * 10); void altVy;
      if (s.fels > .5 && v0 > 6) { if ((this.felsT = (this.felsT ?? 0) + dt * v0) > 26) { this.felsT = 0; this.umfallen("Felsen erwischt", v0); return; } if (Math.random() < dt * 8) this.melde("fels"); } else this.felsT = Math.max(0, (this.felsT ?? 0) - dt * 10);
      this.gutT += dt; if (this.gutT > .5 && s.fels < .1) { this.gutT = 0; this.gut.push([p[0], p[2], this.yaw]); if (this.gut.length > 12) this.gut.shift(); }
    } else {
      // In der Luft: drehen mit links und rechts, Salto mit vor und zurück
      this.luft += dt; const k = v0 * .0022 * dt; v[0] -= v[0] * k; v[1] -= v[1] * k + G * dt; v[2] -= v[2] * k; for (let i = 0; i < 3; i++) p[i] += v[i] * dt; this.weg += v0 * dt;
      const h = W0.h(p[0], p[2]), hoehe = p[1] - h, zl = -e.lenk * 5.6, sink = this.luft > dt * 1.5 ? ((this.hoeheAlt ?? hoehe) - hoehe) / dt : 0, bald = sink > 0 ? hoehe / Math.max(1, sink) : 9, hilf = this.leicht && this.luft > .35 && bald < .42; this.hoeheAlt = hoehe;
      const haelt = e.griff && this.luft > .15; // Im Griff läuft die Drehung einfach weiter, der Stick wählt den Griff
      if (haelt) { if (!this.hielt) this.grab = 0; const g = e.lenk < -.5 ? 1 : e.lenk > .5 ? 2 : e.hock > .55 && this.vorFrei ? 3 : e.brems > .55 ? 4 : 0; if (g) this.grab = g; if (this.griff > .75) this.grabs.add(this.grab); } this.hielt = haelt;
      // Fahrhilfe: kurz vor der Landung zur nächsten passenden Drehung ausrichten
      if (hilf) { const z = Math.round((this.spin + this.spinV * .16) / PI) * PI; this.spinV += (klemm((z - this.spin) * 9, -8, 8) - this.spinV) * Math.min(1, dt * 14); } else if (haelt) ; else if (Math.abs(e.lenk) > .25) this.spinV += (zl - this.spinV) * Math.min(1, dt * 4.5); else { // loslassen: auslaufen und zur nächsten halben Drehung ausrichten
        const z = Math.round((this.spin + this.spinV * .12) / PI) * PI; this.spinV += (klemm((z - this.spin) * (this.leicht ? 6 : 3.5), -5, 5) - this.spinV) * Math.min(1, dt * 7); }
      if (e.hock < .3) this.vorFrei = true; if (e.brems < .3) this.zurFrei = true; // Wer schon in der Hocke abhebt, will keinen Salto: erst loslassen, dann neu drücken
      const fw = e.hock > .55 && this.vorFrei ? 1 : e.brems > .55 && this.zurFrei ? -1 : 0; if (hilf && Math.abs(this.flip) > .02) { const z = Math.round((this.flip + this.flipV * .2) / (2 * PI)) * 2 * PI; this.flipV += (klemm((z - this.flip) * 7, -9, 9) - this.flipV) * Math.min(1, dt * 12); } else if (haelt) ; else if (fw && this.luft > .12 && (hoehe > .8 || Math.abs(this.flip) > .3)) this.flipV += (fw * 7 - this.flipV) * Math.min(1, dt * 6); else { const z = Math.round((this.flip + this.flipV * .15) / (2 * PI)) * 2 * PI; this.flipV += (klemm((z - this.flip) * (this.leicht ? 5.5 : 3), -5, 5) - this.flipV) * Math.min(1, dt * 6); }
      this.spin += this.spinV * dt; this.flip += this.flipV * dt; const gr = e.griff && this.luft > .15 ? 1 : 0; this.griff += (gr - this.griff) * Math.min(1, dt * 9); if (this.griff > .6) this.griffZeit += dt; this.neig += (klemm(-this.spinV * .06, -.4, .4) - this.neig) * Math.min(1, dt * 4); this.kante *= 1 - Math.min(1, dt * 3); this.tief += ((fw || gr ? .95 : bald < .3 ? .2 : .55) - this.tief) * Math.min(1, dt * 7); this.quer *= 1 - Math.min(1, dt * 6); this.rutsch = 0;
      const lage = Math.atan2(v[1], Math.hypot(v[0], v[2])); this.pitchL += (klemm(lage, -.9, .5) - this.pitchL) * Math.min(1, dt * 1.6);
      for (const r of W0.rails) { const X = p[0] - r.x, Z = p[2] - r.z, a = X * r.dx + Z * r.dz; const q = X * r.dz - Z * r.dx, y = r.y + r.d3[1] * a; if (a < -5 || a > r.l - .6 || Math.abs(q) > 1.5 || Math.abs(p[1] - y) > 3) continue; { const k = Math.min(1, dt * 7); p[0] -= r.dz * q * k; p[2] += r.dx * q * k; } if (a < -.1 || Math.abs(q) > .75) continue; if (p[1] < y + .06 && p[1] > y - .7 && v[1] < 2 && Math.abs(wink(this.flip)) < 1) { this.aufRail(r, a); return; } }
      if (hoehe <= 0) { const m = W0.normale(p[0], p[2], .8); if (this.luft < .1 && v[0] * m[0] + v[1] * m[1] + v[2] * m[2] > .2) p[1] = h + .01; else this.landen(h); }
    }
    // Hindernisse
    if (this.sturz <= 0) W0.um(p[0], p[2], 1.5, (q, d) => { if (p[1] - W0.h(q[0], q[1]) > q[3] * .92 || this.sturz > 0) return; const nx = (p[0] - q[0]), nz = (p[2] - q[1]), l = Math.hypot(nx, nz) || 1; if (d < .3) { const rein = -(v[0] * nx + v[2] * nz) / l; if (rein > 4.5) { this.umfallen(q[4] === "baum" ? "Baum getroffen" : q[4] === "haus" ? "Hauswand getroffen" : "Stütze getroffen", v0, [nx / l, nz / l]); } else if (rein > 0) { v[0] += nx / l * rein * 1.25; v[2] += nz / l * rein * 1.25; if (this.boden && v0 < 5) { const s = Math.sin(this.yaw) * nz - Math.cos(this.yaw) * nx > 0 ? 1 : -1; this.yaw += klemm(wink(Math.atan2(nz * s, -nx * s) - this.yaw), -1, 1) * Math.min(1, dt * 5); } } const w = .3 - d; p[0] += nx / l * w; p[2] += nz / l * w; } else if (q[4] === "baum" && v0 > 6 && (this.ast ??= new Map()).get(q) !== true) { this.ast.set(q, true); if (this.ast.size > 60) this.ast.delete(this.ast.keys().next().value); this.melde("ast", {p: [q[0], this.p[1] + 1.6, q[1]], h: q[3]}); } });
    if (Math.abs(p[0]) > 3500 || Math.abs(p[2]) > 3500) this.melde("rand");
    // Federn der Beine nach der Landung
    this.stossV += (-this.stoss * 130 - this.stossV * 15) * dt; this.stoss += this.stossV * dt; this.wackel = Math.max(0, this.wackel - dt);
  }
  landen(h) {
    const p = this.p, v = this.v; p[1] = h; const n = this.n = this.welt.normale(p[0], p[2], .8), s = this.s = this.welt.schnee(p[0], p[2], n[1]), vn = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]), v0 = Math.hypot(...v); for (let i = 0; i < 3; i++) v[i] += n[i] * vn;
    const weich = s.tief * 5 + s.sulz * 1.5 + (this.leicht ? 2.5 : 0), rest = Math.abs(wink(this.flip)), fahrt = Math.hypot(v[0], v[2]), vy = fahrt > 2 ? Math.atan2(v[0], v[2]) : this.yaw, dy = wink(this.yaw + (this.sw ? PI : 0) + this.spin - vy), halb = Math.abs(dy) > PI / 2, schief = halb ? PI - Math.abs(dy) : Math.abs(dy), tol = this.leicht ? 1.25 : 1; this.boden = true; this.melde("auf", {vn, v: v0, pulver: s.tief});
    const o = {luft: this.luft, weite: Math.hypot(p[0] - this.absprung.p[0], p[2] - this.absprung.p[2]), tief: this.absprung.y - p[1], spin: Math.round(Math.abs(this.spin) / PI) * 180, links: this.spin > 0, flip: Math.round(this.flip / (2 * PI)), griff: this.griffZeit, grabs: [...this.grabs], sw: this.sw, vn, rueck: halb, ab: this.absprung};
    if (rest > 1.05 * tol && this.luft > .3) return this.umfallen("Salto nicht fertig gedreht", v0); if (schief > .98 * tol && fahrt > 6) return this.umfallen("Quer gelandet", v0); if (vn > (this.leicht ? 13.8 : 13.9) + weich) return this.umfallen("Zu hart gelandet", v0);
    this.yaw = vy; this.dreh = halb ? PI : 0; this.dreht = 0; const wack = rest > .55 * tol || schief > .5 * tol || vn > (this.leicht ? 11.5 : 10.8) + weich; if (wack) { this.wackel = .9; for (let i = 0; i < 3; i++) v[i] *= .78; } o.sauber = !wack;
    this.stossV -= klemm(vn * .55, .4, 5.5); this.last = klemm(1 + vn * .3, 1, 3); this.flip = this.spin = this.spinV = this.flipV = 0; this.griff = 0; this.tief = Math.min(1, this.tief + vn * .06); this.melde("landung", o); this.luft = 0;
  }
  umfallen(grund, v0, ab) {
    if (this.sturz > 0) return; this.sturz = .001; this.boden = true; this.sturzV = v0; this.wurf = (Math.random() < .5 ? -1 : 1); const v = this.v; if (ab) { const r = -(v[0] * ab[0] + v[2] * ab[1]); v[0] = v[0] * .25 + ab[0] * r * .3; v[2] = v[2] * .25 + ab[1] * r * .3; v[1] = 1.5; }
    this.rolle = 0; this.rolleV = klemm(v0 * .55, 3, 11); this.lade = 0; this.dreh = 0; this.sy = Math.min(3, v0 * .1); this.syh = 0; this.melde("sturz", {grund, v: v0});
  }
  fallen(dt, e) {
    const p = this.p, v = this.v, W0 = this.welt; this.sturz += dt; const n = this.n = W0.normale(p[0], p[2], 1), s = this.s = W0.schnee(p[0], p[2], n[1]), vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; for (let i = 0; i < 3; i++) v[i] -= n[i] * vn; v[0] += G * n[1] * n[0] * dt; v[1] += G * (n[1] * n[1] - 1) * dt; v[2] += G * n[1] * n[2] * dt;
    let t = Math.hypot(...v); const br = Math.min(t, (6.8 + 2.5 * s.tief + (this.sturz > 2 ? 6 : 0) + t * t * .004) * dt); if (t > 0) for (let i = 0; i < 3; i++) v[i] *= 1 - br / t; t -= br; p[0] += v[0] * dt; p[2] += v[2] * dt; this.syh += this.sy * dt; this.sy -= G * dt; if (this.syh < 0) { this.syh = 0; if (this.sy < -1.2) this.melde("plumps", {v: -this.sy}); this.sy = this.sy < -1.6 ? -this.sy * .35 : 0; } p[1] = W0.h(p[0], p[2]) + this.syh;
    this.rolleV += (Math.min(t * .7, 10) - this.rolleV) * Math.min(1, dt * 2.5); this.rolle += this.rolleV * dt; this.weg += t * dt; W0.um(p[0], p[2], .8, (q, d) => { if (d < .2) { const x = p[0] - q[0], z = p[2] - q[1], l = Math.hypot(x, z) || 1; p[0] += x / l * (.2 - d); p[2] += z / l * (.2 - d); v[0] *= .4; v[2] *= .4; } });
    if (this.sturz > 1.3 && t < 1.2 || this.sturz > 5.5) { this.auf += dt * ((e.sprung || e.lenk) ? 1.8 : 1.1); if (this.auf >= 1) { this.sturz = 0; this.auf = 0; const tal = Math.atan2(n[0], n[2]); if (Math.hypot(n[0], n[2]) > .05) this.yaw = wink(tal + klemm(wink(this.yaw - tal), -.8, .8));
      // Steht etwas im Weg, dreht er sich daran vorbei und rückt ein Stück ab
      for (let k = 0; k < 3; k++) { let nah = null; W0.um(p[0], p[2], 3.5, (q, d) => { const x = q[0] - p[0], z = q[1] - p[2], l = Math.hypot(x, z) || 1; if ((Math.sin(this.yaw) * x + Math.cos(this.yaw) * z) / l > .25 && (!nah || d < nah[0])) nah = [d, x / l, z / l]; }); if (!nah) break; const [d, x, z] = nah, a = Math.atan2(z, -x), b = Math.atan2(-z, x); this.yaw = Math.abs(wink(a - this.yaw)) < Math.abs(wink(b - this.yaw)) ? a : b; const w = Math.max(0, 1.2 - d); p[0] -= x * w; p[2] -= z * w; p[1] = W0.h(p[0], p[2]); }
      const f = this.richtung(); this.v = f.map(q => q * 1.5); this.steht = false; this.flip = this.spin = 0; this.neig = 0; this.kante = 0; this.quer = 0; this.last = 1; this.sprungAlt = e.sprung; this.melde("steht wieder"); } }
  }
}

// Fahrer am Computer: folgt einer Linie, bremst vor engen Stellen. Für Richtzeiten, Geister und die Bilder im Menü
class Lotse {
  constructor(f, linie, o = {}) { this.f = f; this.l = linie; this.s = 0; this.mut = o.mut ?? 1; this.max = o.max ?? 40; this.r = {}; }
  eingabe(b, dt) {
    const f = this.f, l = this.l, p = f.p, v = f.tempo; let best = 1e9, bs = this.s; for (let s = this.s; s < Math.min(l.lang, this.s + 14 + v * .2); s += 1) { b.auf(l, s, this.r); const d = (this.r.x - p[0]) ** 2 + (this.r.z - p[2]) ** 2; if (d < best) { best = d; bs = s; } } this.s = bs;
    const vor = 4 + v * .72; b.auf(l, Math.min(l.lang, bs + vor), this.r); const w = wink(Math.atan2(this.r.x - p[0], this.r.z - p[2]) - f.yaw); let lenk = klemm(-w * 2.1, -1, 1); if (Math.abs(lenk) < .05) lenk = 0;
    // Engste Kurve voraus bestimmt das Tempo
    let vm = this.max; const a = {}, c = {}; for (let d = 6; d < 20 + v * 2.2; d += 7) { if (bs + d + 9 > l.lang) break; b.auf(l, bs + d - 4, a); b.auf(l, bs + d + 9, c); const kr = Math.abs(wink(Math.atan2(a.dx, a.dz) - Math.atan2(c.dx, c.dz))) / 13, vk = Math.sqrt(9.4 * this.mut / Math.max(kr, .004)); vm = Math.min(vm, Math.sqrt(vk * vk + 2 * 4 * Math.max(0, d - 4))); }
    const zu = v - vm; if (!f.boden) return {lenk: 0, hock: 0, brems: 0, sprung: false, griff: false}; return {lenk, hock: zu < -4 && (Math.abs(lenk) < .3 || v < 3) ? 1 : 0, brems: zu > .5 ? klemm(zu / 3, .2, 1) : 0, sprung: false, griff: false};
  }
}

// Skifahrer zeichnen ----------------------------------------------------------------------------------
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sk = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mal = (a, k) => [a[0] * k, a[1] * k, a[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const drehUm = (v, a, w) => { const c = Math.cos(w), s = Math.sin(w), k = kreuz(a, v), d = sk(a, v) * (1 - c); return [v[0] * c + k[0] * s + a[0] * d, v[1] * c + k[1] * s + a[1] * d, v[2] * c + k[2] * s + a[2] * d]; };
// Knie oder Ellbogen: zwei gleich lange Glieder zwischen a und b, Knick in Richtung pol
const gelenk = (a, b, l1, l2, pol) => { const d = sub(b, a), L = Math.min(Math.hypot(...d), l1 + l2 - .004), u = norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), q = norm(sub(pol, mal(u, sk(pol, u)))); return add(add(a, u, x), q, h); };
const GEWAND = {jacke: 0x1f7f83, jacke2: 0x15585c, hose: 0x23272e, helm: 0x1a1d21, brille: 0x35b07a, ski: 0x3f8a86, ski2: 0xf2f4f5, schuh: 0xeef1f4, rucksack: 0x22262b};
Object.assign(Berg.prototype, {
  // z: {p, f Skirichtung, n Schneenormale, neig, tief, quer, luft 0..1, griff, hocke, stock, schub, zeit, oben}
  skifahrer(z, k = GEWAND) {
    this.teileAn(); const {p, n, zeit: t} = z, f = z.f, r = kreuz(f, n).map(x => x), S = Math.sin, C = Math.cos, tief = klemm(z.tief, 0, 1), neig = z.neig, qa = z.quer ?? 0, gl = z.glanz ?? 0, E = (m, rx, ry, rz, X, Y, Z, farbe) => this.teil("kugel", m, mal(X, rx), mal(Y, ry), mal(Z, rz), farbe, gl), Q = (m, a, b, c, X, Y, Z, farbe) => this.teil("quader", m, mal(X, a), mal(Y, b), mal(Z, c), farbe, gl);
    // Ski: quer beim Bremsen, aufgekantet in der Kurve
    const sf = drehUm(f, n, -qa), sr = kreuz(sf, n), auf = n, breit = .13 + .07 * Math.abs(neig) + (z.schub ?? 0) * .05, schieb = z.schub ? S(t * 5.2) * z.schub : 0, kant = klemm(neig * 1.02 + (Math.abs(qa) > .5 ? Math.sign(qa) * .35 : 0), -1.1, 1.1), fuss = [], voraus = -Math.sign(neig) * Math.abs(neig) * .12;
    const hang = z.luft ?? 0;
    for (const s of [-1, 1]) { const X = drehUm(sr, sf, kant), Y = kreuz(X, sf), y0 = Math.abs(S(kant)) * .055 + (hang ? (z.kreuz ?? 0) * s * .1 : 0); let sF = sf, m = add(add(add(p, sr, s * breit), sf, s * voraus), auf, y0 + .02), Z = sf; if (schieb) { Z = sF = drehUm(sf, n, -s * .32 * z.schub); m = add(add(m, sr, s * Math.max(0, s * schieb) * .16), sf, -Math.max(0, s * schieb) * .25); m = add(m, auf, Math.max(0, -s * schieb) * .06); }
      if (hang && z.griff) { const g = z.grab ?? 0, q = z.griff; Z = drehUm(sf, n, s * [.16, -.24, .1, .06, .05][g] * q); m = add(m, auf, [.05, .1 + s * .03, .12, .06, .06][g] * q); const kipp = g === 3 ? .34 : g === 4 && s === 1 ? -.62 : g === 2 ? -.3 : 0; if (kipp) Z = drehUm(Z, X, kipp * q); }
      const X2 = norm(kreuz(Z, Y)); if (hang && z.griff) Y.splice(0, 3, ...kreuz(X2, Z)); Q(m, .1, .02, 1.16, X2, Y, Z, k.ski); Q(add(m, Y, .012), .045, .004, .9, X2, Y, Z, k.ski2); for (const [a, b, h, w] of [[.68, .24, .022, .16], [.86, .17, .068, .38], [-.68, .24, .016, -.1]]) { const Zz = drehUm(Z, X2, w), Yy = drehUm(Y, X2, w); Q(add(add(m, Z, a), Y, h), .108, .018, b, X2, Yy, Zz, a > .8 ? k.ski2 : k.ski); }
      // Bindung und Schuh
      Q(add(add(m, Z, .17), Y, .035), .07, .045, .09, X2, Y, Z, 0x24282d); Q(add(add(m, Z, -.17), Y, .04), .07, .06, .08, X2, Y, Z, 0x24282d); const b = add(add(m, Y, .085), Z, .0); Q(b, .1, .1, .3, X2, Y, Z, k.schuh); E(add(b, Z, .12), .052, .05, .075, X2, Y, Z, k.schuh); fuss.push({m: b, X: X2, Y, Z}); }
    // Becken: über den Ski, in die Kurve gelegt. Der Oberkörper bleibt aufrechter
    const oben = z.oben ?? misch(n, [0, 1, 0], hang ? 0 : .45), up = norm(oben), hoch = .94 - .4 * tief + (z.stoss ?? 0) * .35, achse = drehUm(up, f, neig), vorn = norm(sub(f, mal(up, sk(f, up)))), rechts = kreuz(vorn, up); let huefte = add(add(p, achse, hoch), vorn, -.08 - .17 * tief + (hang ? .05 : 0)); if (z.schub) huefte = add(huefte, rechts, schieb * .08);
    const ang = drehUm(up, f, neig * .42), beug = z.sitz ? .12 : .3 + .78 * tief + (z.hocke ?? 0) * .32 - hang * .15, rumpf = drehUm(ang, rechts, -beug), rv = norm(sub(vorn, mal(rumpf, sk(vorn, rumpf)))), rr0 = kreuz(rv, rumpf), gegen = qa * .75 + neig * .12, rr = drehUm(rr0, rumpf, gegen), rf = kreuz(rumpf, rr).map(q => q), brust = add(huefte, rumpf, .37), hals = add(huefte, rumpf, .55), kv = norm(add(vorn, up, -.12 - .1 * (z.blick ?? 0))), kr = norm(kreuz(kv, up)), ku = kreuz(kr, kv), kopfM = add(add(hals, misch(rumpf, up, .6), .135), kv, .045);
    // Rumpf aus weichen Formen, Kragen, Rucksack
    E(huefte, .168, .135, .145, rr, rumpf, rf, k.hose); E(add(huefte, rumpf, .11), .162, .17, .132, rr, rumpf, rf, k.jacke2); E(add(huefte, rumpf, .24), .178, .2, .14, rr, rumpf, rf, k.jacke); E(brust, .2, .19, .146, rr, rumpf, rf, k.jacke); E(add(hals, rumpf, -.05), .15, .09, .115, rr, rumpf, rf, k.jacke2); if (k.rucksack && !z.sitz) { const m = add(add(huefte, rumpf, .27), rf, -.175); E(m, .135, .22, .085, rr, rumpf, rf, k.rucksack); E(add(m, rumpf, .1), .12, .1, .095, rr, rumpf, rf, k.ski); }
    // Kopf: Helm, Brille, Gesicht
    E(add(kopfM, ku, -.035), .083, .1, .092, kr, ku, kv, 0xc99a7e); E(add(kopfM, ku, .02), .122, .122, .138, kr, ku, kv, k.helm); E(add(add(kopfM, kv, .082), ku, .0), .094, .05, .055, kr, ku, kv, k.brille); Q(add(add(kopfM, kv, -.01), ku, .004), .247, .03, .2, kr, ku, kv, 0x0c0e10);
    // Beine
    for (const [i, s] of [-1, 1].entries()) { const u = fuss[i], hu = add(add(huefte, rr, s * .092), rumpf, -.05), kn0 = add(add(u.m, u.Y, .3), u.Z, .1), knie = gelenk(hu, add(u.m, u.Y, .2), .43, .33, add(add(u.Z, u.X, s * .06), up, .1)); void kn0; this.glied(hu, knie, .098, k.hose, gl); E(knie, .078, .078, .078, rr, up, rf, k.hose); E(hu, .105, .105, .105, rr, up, rf, k.hose); const sch = add(add(u.m, u.Y, .2), u.Z, .02); this.glied(knie, add(sch, u.Y, -.03), .084, k.hose, gl); this.glied(add(u.m, u.Y, .02), add(sch, u.Y, .04), .072, k.schuh, gl); Q(add(add(u.m, u.Y, .12), u.Z, .068), .09, .016, .05, u.X, u.Y, u.Z, 0x30353c); Q(add(add(u.m, u.Y, .05), u.Z, .09), .1, .016, .07, u.X, u.Y, u.Z, 0x30353c); }
    // Arme und Stöcke
    const hk = z.hocke ?? 0, stock = z.stock ?? 0, tr = z.arme ?? 0;
    for (const [i, s] of [-1, 1].entries()) {
      const sch = add(add(brust, rr, s * .195), rumpf, .085); let hand = add(add(add(sch, vorn, .4), rechts, s * (.17 - .1 * hk)), up, -.24 + .16 * hk);
      if (z.schub) hand = add(add(hand, vorn, -.3 * (.5 + .5 * S(t * 5.2 * 2))), up, -.12 * (.5 + .5 * S(t * 5.2 * 2))); if (hk > .02) hand = misch(hand, add(add(add(kopfM, vorn, .24), rechts, s * .085), up, -.14), hk); if (stock * s > 0) hand = add(add(hand, vorn, .16 * Math.abs(stock)), up, .1 * Math.abs(stock)); hand = add(hand, up, neig * s * -.14);
      if (hang) hand = misch(hand, add(add(sch, rechts, s * (.42 + .05 * S(t * 7 + i))), up, .02 + .2 * tr + .06 * S(t * 6 + i * 2)), hang * (1 - hk) * .85); if (z.griff && i === 1) { const [b, x, l] = [[1, .1, .24], [0, .02, .34], [0, .05, -.26], [1, .02, .66], [1, .03, -.62]][z.grab ?? 0], u = fuss[b]; hand = misch(hand, add(add(u.m, u.X, x), u.Z, l), z.griff); } if (tr && !hang) hand = misch(hand, add(add(sch, rechts, s * .3), up, .5), tr);
      const d = Math.hypot(...sub(hand, sch)); const arm = z.griff && i === 1 ? .66 : .58; if (d > arm) hand = add(sch, norm(sub(hand, sch)), arm); const elb = gelenk(sch, hand, .3, .285, add(add(mal(up, -1), rechts, s * .75), vorn, -.35)); this.glied(sch, elb, .067, k.jacke, gl); E(sch, .082, .082, .082, rr, rumpf, rf, k.jacke); E(elb, .06, .06, .06, rr, rumpf, rf, k.jacke); this.glied(elb, hand, .056, k.jacke, gl); E(hand, .054, .054, .054, rr, rumpf, rf, 0x15181c);
      const unten = norm(add(add(mal(up, -.8 + hk * .62), vorn, -.62 - hk * .5 + Math.max(0, stock * s) * 1.25 - (z.schub ? .3 : 0)), rechts, s * (.12 + hang * .2 - hk * .06))), sp = add(hand, unten, 1.02); this.glied(add(hand, unten, -.1), sp, .0095, 0xc4cbd2, gl); const te = add(hand, unten, .94), tx = norm(kreuz(unten, vorn)), ty = kreuz(tx, unten); this.teil("zyl", te, mal(tx, .042), mal(unten, .012), mal(ty, .042), 0x24282d, gl);
    }
    return {huefte, kopf: kopfM, brust};
  },
  // Sturz: der Körper purzelt, die Ski liegen getrennt
  purzler(p, w, wild, k = GEWAND, t = 0) { const S = Math.sin, a = norm([S(w * .37), .2, Math.cos(w * .53)]), T = q => add(add(p, drehUm(sub(q, [0, .5, 0]), a, w), 1), [0, .42, 0]); this.teileAn(); const G2 = (x, y, r, f) => this.glied(T(x), T(y), r, f), K = (x, r, f) => this.kugel(T(x), r, f), s = x => S(t * 7 + x) * wild, h = [0, .5, 0], b = [0, .92, .06 + .1 * s(0)], c = [.02, 1.16, .12]; G2(h, b, .165, k.jacke); K(h, .16, k.hose); K(b, .185, k.jacke); K(c, .13, k.helm); K([.02, 1.16, .2], .075, k.brille); if (k.rucksack) K([0, .75, -.15], .15, k.rucksack);
    for (const v of [-1, 1]) { const kn = [v * .2, .28, .28 + .16 * s(v)], fu = [v * .28, -.02, .12 + .25 * s(v * 2)], el = [v * .42, .86 + .2 * s(v + 3), .14], ha = [v * .58, .92 + .3 * s(v + 4), .3]; G2([v * .1, .47, 0], kn, .1, k.hose); G2(kn, fu, .09, k.hose); K(kn, .09, k.hose); K(fu, .1, k.schuh); K([fu[0], fu[1] - .02, fu[2] + .1], .075, k.schuh); G2([v * .18, .95, .06], el, .068, k.jacke); G2(el, ha, .06, k.jacke); K(el, .06, k.jacke); K(ha, .06, 0x15181c); } },
  loserSki(p, f, u, k = GEWAND) { const r = kreuz(f, u); this.teil("quader", p, mal(r, .1), mal(u, .022), mal(f, 1.6), k.ski, 0); this.teil("quader", add(add(p, f, .84), u, .045), mal(r, .1), mal(drehUm(u, r, .35), .02), mal(drehUm(f, r, .35), .2), k.ski2, 0); },
  // Spuren im Schnee: Bänder, die hinter jedem Ski liegen bleiben
  spurAn() { if (this.spurP) return; const gl = this.gl; this.spurMax = 48000; this.spurD = new Float32Array(this.spurMax * 7); this.spurB = this.puffer(this.spurD, undefined, gl.DYNAMIC_DRAW); this.spurV = this.feld([[this.spurB, 0, 3, 7, 0], [this.spurB, 1, 4, 7, 3]]); this.spurP = true; this.spurZ = 0; this.spurN = 0; },
  // l, r: linker und rechter Rand eines Bandstücks. neu: Band beginnt hier
  spurDazu(a, b, seite) { this.spurAn(); const gl = this.gl, D = this.spurD, w = this.spurW ??= new Float32Array(42); let k = 0; const e = (q, u) => { w[k++] = q[0]; w[k++] = q[1]; w[k++] = q[2]; w[k++] = u; w[k++] = q[3]; w[k++] = seite[0]; w[k++] = seite[1]; }; e(a[0], -1); e(a[1], 1); e(b[0], -1); e(b[0], -1); e(a[1], 1); e(b[1], 1); D.set(w, this.spurZ * 7); gl.bindBuffer(gl.ARRAY_BUFFER, this.spurB); gl.bufferSubData(gl.ARRAY_BUFFER, this.spurZ * 28, w); this.spurZ = (this.spurZ + 6) % this.spurMax; this.spurN = Math.min(this.spurMax, this.spurN + 6); },
  spurWeg() { this.spurZ = this.spurN = 0; },
  zeichneSpur() { if (!this.spurN) return; const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.nimm("spur"); gl.bindVertexArray(this.spurV); gl.drawArrays(gl.TRIANGLES, 0, this.spurN); gl.depthMask(true); gl.disable(gl.BLEND); }
});
// vU: -1 bis 1 quer, Stärke, Richtung nach rechts. Die Rinne ist auf einer Seite hell, auf der anderen dunkel
BERG.P.spur = [vs(`layout(location=0) in vec3 aP;layout(location=1) in vec4 aU;uniform mat4 uVP;out vec3 vP;out vec4 vU;void main(){vP=aP;vU=aU;gl_Position=uVP*vec4(aP,1.);gl_Position.z-=.0035*gl_Position.w*min(1.,30./gl_Position.w);}`), kopf + wolk + `in vec3 vP;in vec4 vU;out vec4 o;uniform sampler2D uSchatten,uNorm,uMaske;
void main(){vec2 u=(vP.xz+3584.)/7168.;float ao=texture(uMaske,u).b;ao=mix(ao*ao*.75+.25*ao,1.,.3);vec3 n0=normalize(texture(uNorm,u).xyz*2.-1.);float D=distance(vP,uAug),r=vU.x,rand=smoothstep(1.,.78,abs(r));vec3 s=vec3(vU.z,0.,vU.w);float tl=-r*1.15*smoothstep(1.,.55,abs(r))-sign(r)*smoothstep(.45,.95,abs(r))*.5;
  vec3 n=normalize(n0+s*tl*(.35+.65*vU.y)+(rau(vP.xz*9.)-.5)*.16);float sch=texture(uSchatten,u).r*wolkenschatten(vP);vec3 l=uLichtF*max(dot(n,uLichtR),0.)*sch+uAmbient*ao*(.62+.38*n.y)*(1.05-.3*vU.y*smoothstep(.9,.2,abs(r)));l+=(uLichtF*.055+uAmbient*.12)*max(uLichtR.y+.1,0.);
  o=vec4(aus(dunst(mix(vec3(.86,.9,.95),vec3(.6,.69,.82),smoothstep(.85,.15,abs(r))*(.35+.5*vU.y))*l,vP)),rand*(.35+.6*vU.y)*smoothstep(420.,120.,D));}`];
// Gelände fürs Spiel: Boden und Bäume mit der feinen Oberfläche
{ const [v, f] = BERG.P.boden, tausch = (s, a, b) => { if (!s.includes(a)) throw new Error("Spielboden: " + a.slice(0, 40)); return s.replace(a, b); };
  let V = tausch(v, "layout(location=0)", HSP + "out vec3 vN;layout(location=0)"); V = tausch(V, "float h=uTeil<.5?hNah(p):0.;", "float e=max(.45,aK.z/46.),h=hSp(p);vN=vec3(hSp(p-vec2(e,0))-hSp(p+vec2(e,0)),2.*e,hSp(p-vec2(0,e))-hSp(p+vec2(0,e)));"); V = tausch(V, "p=clamp(p,vec2(-3580.),vec2(3580.));", "p=clamp(p,vec2(-3580.),vec2(3580.));if(uTeil>9.)p+=0.;"); V = tausch(V, "h-aG.z*60.", "h-aG.z*min(60.,aK.z*.4)");
  let F = tausch(f, "in vec3 vP;out vec4 o;", "in vec3 vP;in vec3 vN;out vec4 o;uniform sampler2D uWellen,uGelN;uniform vec3 uRelief;"); F = tausch(F, "n0=normalize(n0);", "vec2 gn=texture(uGelN,u).rg*2.-1.;gn-=.004;n0=vec3(gn.x,sqrt(max(1.-dot(gn,gn),.02)),gn.y);n0=normalize(mix(normalize(vN),n0,smoothstep(25.,110.,D)));"); F = tausch(F, "if(D<160.){float t=0.;for(int i=0;i<27;", "if(false){float t=0.;for(int i=0;i<27;");
  // Das Relief steckt schon im Laserscan, nicht doppelt rechnen
  F = tausch(F, "mix(1.55,.35,smoothstep(260.,40.,D))", "0.");
  // Glitzer: Kristalle bleiben auf dem Bildschirm gleich klein, egal wie nah
  F = tausch(F, "vec2 g=floor(q*16.);", "float gz=exp2(floor(log2(clamp(560./D,8.,300.))));vec2 g=floor(q*gz);"); F = tausch(F, "length(fract(q*16.)-.5)", "length(fract(q*gz)-.5)"); F = tausch(F, "t*5.*smoothstep(70.,12.,D)", "t*3.6*smoothstep(70.,12.,D)");
  // Abstand zur Pistenmitte ganz nah von Hand mitteln: die Grafikkarte rastert sonst die Rillen in Treppen
  F = tausch(F, "la=(pk.b*255.-128.)/3.;float piste=", "la=(pk.b*255.-128.)/3.;if(D<220.){vec2 m=vec2(textureSize(uPiste,0)),w=u*m-.5,t=fract(w);ivec2 i=ivec2(w);la=mix(la,(mix(mix(texelFetch(uPiste,i,0).b,texelFetch(uPiste,i+ivec2(1,0),0).b,t.x),mix(texelFetch(uPiste,i+ivec2(0,1),0).b,texelFetch(uPiste,i+ivec2(1,1),0).b,t.x),t.y)*255.-128.)/3.,smoothstep(220.,160.,D));}float piste=");
  // Rillen der Pistenraupe: fein aus der Nähe, gröber in der Ferne, sonst flimmern sie
  F = tausch(F, "float ri=cos(la*18.)*smoothstep(75.,14.,D)*(1.-uSpur*.85);", "float rn=fwidth(la),r1=smoothstep(.034,.012,rn),r2=smoothstep(.085,.03,rn)*(1.-r1*.8);float ri=(cos(la*83.8)*r1*1.35+cos(la*41.9)*r2*.8)*(1.-uSpur*.85);"); F = tausch(F, "alb*=1.-.1*smoothstep(nw*2.,0.,na)", "alb*=1.-.045*smoothstep(nw*2.,0.,na)"); F = tausch(F, "smoothstep(nw*3.,0.,na)*.28", "smoothstep(nw*3.,0.,na)*.13"); F = tausch(F, "alb*=1.-.045*(.5+.5*sin(la*18.))*smoothstep(75.,14.,D)*(1.-uSpur*.85)*gut;", "alb*=1.-(.055*(.5+.5*sin(la*83.8))*r1+.03*(.5+.5*sin(la*41.9))*r2)*(1.-uSpur*.85)*gut;");
  // Körnung ganz nah, damit man Tempo spürt
  F = tausch(F, "float fw=smoothstep(.9,.62,n0.y)", "if(D<38.){float s=.09;vec2 g=q*3.7;float a=rau(g)+.5*rau(g*2.9),b=rau(g+vec2(s*3.7,0))+.5*rau((g+vec2(s*3.7,0))*2.9),c=rau(g+vec2(0,s*3.7))+.5*rau((g+vec2(0,s*3.7))*2.9);n=normalize(n+vec3(a-b,0,a-c)*mix(.34,.12+.2*uSpur,piste)*smoothstep(38.,6.,D));}\n  float fw=smoothstep(.9,.62,n0.y)"); 
  // Fels aus der Nähe: Schichtung, Risse, Kanten
  F = tausch(F, "void main(){", "uniform sampler2D uStein;vec3 stein3(vec3 p,vec3 w,out vec3 h){vec3 a=texture(uStein,p.zy*vec2(1,-1)).rgb,b=texture(uStein,p.xy*vec2(1,-1)+.31).rgb,c=texture(uStein,p.xz+.57).rgb;h=vec3(a.b*w.x+b.b*w.z+c.b*w.y);a.rg=a.rg*2.-1.;b.rg=b.rg*2.-1.;c.rg=c.rg*2.-1.;return vec3(0,-a.g,a.r)*w.x+vec3(b.r,-b.g,0)*w.z+vec3(c.r,0,c.g)*w.y;}\nvoid main(){");
  F = tausch(F, "  float steil=n0.y+", "  float ri3=0.,hoehl=1.;if(fw>.01){vec3 W0=abs(n0);W0=pow(W0,vec3(4.));W0/=W0.x+W0.y+W0.z;vec3 hw;vec3 bw=stein3(vP*.0043+.21,W0,hw);float kw=smoothstep(180.,700.,D)*smoothstep(7000.,3500.,D);n=normalize(n+bw*fw*.85*kw);ri3=(hw.x-.5)*.75*kw;hoehl=mix(1.,.5+.95*smoothstep(.15,.85,hw.x),fw*kw);if(D<1500.){float k=smoothstep(1500.,500.,D),k2=smoothstep(420.,120.,D),k3=smoothstep(70.,15.,D);vec3 W=abs(n0);W=pow(W,vec3(4.));W/=W.x+W.y+W.z;vec3 h1,h2,h3x=vec3(.5);vec3 bb=stein3(vP*.0171,W,h1)*1.1*k+stein3(vP.zyx*.071+.37,W.zyx,h2).zyx*.8*k2;if(k3>0.)bb+=stein3(vP*.31+.7,W,h3x)*.6*k3;n=normalize(n+bb*fw*1.25);float h0=mix(.5,h1.x,k)+(h2.x-.55)*.7*k2+(h3x.x-.55)*.5*k3;hoehl*=mix(1.,.38+1.15*smoothstep(.2,.85,h0),fw*k);ri3+=(h0-.5)*k;}}\n  float steil=ri3*.42*fw+n.y*.0+n0.y+"); F = tausch(F, "*mix(1.,.55+.9*kl,fw);", "*mix(1.,.55+.9*kl,fw)*hoehl*mix(vec3(1),mix(vec3(1.12,1.,.86),vec3(.86,.95,1.08),smoothstep(.3,.7,r3(vP*.06))),fw);stein=mix(vec3(dot(stein,vec3(.3,.5,.2))),stein,.6);");
  F = tausch(F, "m.r*smoothstep(500.,2600.,D)*.9+m.r*.25", "min(1.,m.r*(smoothstep(500.,2600.,D)*1.05+.06))");
  // Bergschatten: weicher, unregelmäßiger Rand statt eckiger Stufen
  // Feine Schneeoberfläche ganz nah: Körnung und kleine Windwellen
  F = tausch(F, "  float fw=smoothstep(.9,.62,n0.y)", "  if(D<46.){float k1=smoothstep(46.,10.,D),k2=smoothstep(13.,3.,D);vec2 w=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6),g1=w*vec2(1.7,4.6)+rau(q*.7)*1.5,g2=q*23.;const vec2 e1=vec2(.4,0),e2=vec2(.5,0);float a1=rau(g1),a2=rau(g2);vec2 d1=vec2(a1-rau(g1+e1.xy),a1-rau(g1+e1.yx)),d2=vec2(a2-rau(g2+e2.xy),a2-rau(g2+e2.yx));d1=vec2(d1.x*.8-d1.y*.6,d1.x*.6+d1.y*.8);float pi=1.-.8*piste;n=normalize(n+vec3(d1.x,0,d1.y)*.17*k1*pi+vec3(d2.x,0,d2.y)*.16*k2*(1.-.45*piste));}\n  float fw=smoothstep(.9,.62,n0.y)");
  F = tausch(F, "vec4 sh=texture(uSchatten,u);", "vec2 su=u+(vec2(rau(q*.11),rau(q*.11+37.))-.5)*9./7168.;const float sr=5./7168.;vec4 sh=(texture(uSchatten,su+vec2(sr,sr*.4))+texture(uSchatten,su+vec2(-sr*.4,sr))+texture(uSchatten,su-vec2(sr,sr*.4))+texture(uSchatten,su+vec2(sr*.4,-sr)))*.25;");
  // Unter der Schneegrenze: Gras mit Schneeresten statt einer grauen Fläche
  F = tausch(F, "  vec3 alb=mix(stein,schnee,s);", "  if(grenze<.99){float gr=mix(.5,rau(q*.9),smoothstep(420.,120.,D))*.5+mix(.5,rau(q*2.3),smoothstep(170.,50.,D))*.3+rau(q*.13)*.4;vec3 gras=mix(vec3(.27,.19,.06),vec3(.15,.155,.035),rau(q*.06))*(.55+.6*gr);stein=mix(stein,gras,(1.-grenze)*smoothstep(.62,.8,n0.y));float rest=smoothstep(.56,.86,rau(q*.05)*.55+rau(q*.21)*.3+gr*.22+grenze*.5+.06*smoothstep(.2,-.2,n0.z));s=max(s,rest*.94*smoothstep(uGrenze-700.,uGrenze-100.,vP.y));}\n  vec3 alb=mix(stein,schnee,s);");
  F = tausch(F, "uAmbient*ao*(.62+.38*n.y)*1.05", "uAmbient*mix(vec3(ao),mix(vec3(ao),vec3(.97,1.,1.06),.3),s)*(.62+.38*n.y+.42*dot(n.xz-n0.xz*.35,normalize(uLichtR.xz+1e-4)))*1.05");
  // Felsgrenze aus der Nähe: scharfe Kanten und Schnee in den Ritzen statt verschmierter Übergänge
  F = tausch(F, "  float s=smoothstep(.50-.07*uNeu,.72-.08*uNeu,steil+", "  float kz=smoothstep(420.,40.,D),ks=mix(.11,.03,kz);if(kz>.01&&fw>.01)steil+=((r3(vP*.55)-.5)*.2+(r3(vP*1.9)-.5)*.13*smoothstep(130.,30.,D)+(r3(vP*6.3)-.5)*.07*smoothstep(40.,8.,D))*kz*fw;\n  float s=smoothstep(.61-.075*uNeu-ks,.61-.075*uNeu+ks,steil+");
  F = tausch(F, "vec3 t=vP*vec3(.22,.12,.22);", "vec3 t=vP*vec3(.22,.2,.22);");
  BERG.P.bodenS = [V, F];
  // Aufgewirbelter Schnee liegt im selben Schatten wie der Hang
  const [sv, sf] = BERG.P.staub; BERG.P.staubS = [tausch(tausch(sv, "out vec3 vP;", "out vec3 vP;uniform sampler2D uSchatten;out float vS;"), "vP=p;", "vP=p;vS=texture(uSchatten,(aP.xz+3584.)/7168.).r;"), tausch(tausch(tausch(sf, "in vec3 vP;", "in vec3 vP;in float vS;"), "(uLichtF*l*(1.-vQ.w)+", "(uLichtF*l*vS*(1.-vQ.w)+"), "a*(lf*l*.95+", "a*(lf*l*.95*vS+")];
  const [bv, bf] = BERG.P.baum; BERG.P.baumS = [tausch(tausch(bv, "layout(location=0)", HSP + "layout(location=0)"), "float y=hNah(b);", "float y=hSp(b);h*=smoothstep(3.,8.,distance(uAug,vec3(b.x,min(max(uAug.y,y),y+h),b.y)));"), bf]; }
Object.assign(BERG, {ladeFein, Welt, Fahrer, Lotse, GEWAND, SMAX, zufall, wink, drehUm, FEIN});
}
