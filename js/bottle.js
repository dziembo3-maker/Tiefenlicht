// bottle.js – das Flaschenschiff des Kapitäns. Am Ende der Probefahrt, kurz unter der Oberfläche, schwebt es vor dem Bug im Wasser;
// geborgen steht es danach in der Kabine auf einer kleinen Konsole unter der Seekarte.
// Eine Galeone mit drei Masten, Rahsegeln, Besan und Klüvern auf einem kleinen Meer, das in der Flasche leise Wellen schlägt;
// das Schiff schaukelt mit. Grünliche Flasche mit Korken und Siegellack. Gebaut für eine Flasche von 1 m Länge
// (x entlang der Flasche, Hals bei +x, y nach oben, Innenradius gut 0,12), danach verkleinert.
import { T, Geo, glowTexture } from './util.js';
import { U, uni, COMMON } from './gfx.js';
import { box, tube, disc, lathe } from './build.js';

const WOOD = -1, MET = 1;
const HULL = [0.36, 0.13, 0.07], WALE = [0.09, 0.07, 0.06], STRIPE = [0.82, 0.66, 0.34], DECK = [0.66, 0.5, 0.31], SAIL = [0.94, 0.9, 0.79], SAIL2 = [0.88, 0.82, 0.69], ROPE = [0.28, 0.21, 0.14],
  SPAR = [0.38, 0.26, 0.15], CORK = [0.55, 0.38, 0.22], GOLD = [0.86, 0.66, 0.3], RED = [0.66, 0.12, 0.08], WIN = [0.98, 0.82, 0.48];
const WL = -0.066;   // Wasserlinie in der Flasche
const PIV = [-0.06, WL, 0];   // um diesen Punkt schaukelt das Schiff

/** das Schiff (ohne Korken), um PIV verschoben, damit es dort schaukeln kann */
function shipGeo() {
  const g = new Geo();
  const x0 = -0.34, x1 = 0.17, NU = 30, NV = 14;
  const uOf = (x) => (x - x0) / (x1 - x0);
  const sheer = (u) => 0.012 * Math.pow(Math.abs(2 * u - 1), 2.4) + (u < 0.18 ? 0.01 * (0.18 - u) / 0.18 : 0);   // Deck steigt zu Bug und Heck an, achtern noch etwas mehr
  const deckY = (u) => -0.036 + sheer(u);
  const wAt = (u) => 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 0.55) * (1 - 0.42 * Math.pow(u, 3));
  const dAt = (u) => 0.044 * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.03)));
  const sec = (u, th) => { const w = wAt(u), d = dAt(u), y = deckY(u) - Math.sin(th) * d, z = Math.cos(th) * w * (0.9 + 0.1 * Math.sin(th)); return [x0 + (x1 - x0) * u, y, z]; };
  // Rumpf: oben schwarzes Barkholz, darunter ein ockerfarbenes Band mit Stückpforten, unten rotbraun
  { const b = g.count;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, th = j / NV * Math.PI, p = sec(u, th), yy = (p[1] - deckY(u)) / dAt(u), col = yy > -0.2 ? WALE : yy > -0.42 ? STRIPE : yy > -0.47 ? WALE : HULL;
      g.v(p[0], p[1], p[2], Math.cos(th) * 0.85, -Math.sin(th), (u - 0.5) * 0.2, col, 0); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = b + i * (NV + 1) + j, c = a + NV + 1; g.tri(a, a + 1, c); g.tri(a + 1, c + 1, c); }
    // Spiegel (Heckwand): geschlossen, dunkles Holz
    const c0 = g.count, cy = deckY(0) - dAt(0) * 0.45; g.v(x0 - 0.002, cy, 0, -1, 0, 0, [0.2, 0.11, 0.06], WOOD);
    for (let j = 0; j <= NV; j++) { const p = sec(0, j / NV * Math.PI); g.v(p[0] - 0.001, p[1], p[2], -1, 0, 0, [0.2, 0.11, 0.06], WOOD); }
    for (let j = 0; j < NV; j++) g.tri(c0, c0 + 1 + j, c0 + 2 + j);
  }
  // Deck: Planken zwischen den Bordkanten
  { const d0 = g.count; for (let i = 0; i <= NU; i++) { const u = i / NU, x = x0 + (x1 - x0) * u, w = wAt(u) * 0.9, y = deckY(u) - 0.003; g.v(x, y, -w, 0, 1, 0, DECK, WOOD); g.v(x, y, w, 0, 1, 0, DECK, WOOD); }
    for (let i = 0; i < NU; i++) { const a = d0 + i * 2; g.tri(a, a + 2, a + 1); g.tri(a + 1, a + 2, a + 3); } }
  // Reling auf beiden Seiten, Stückpforten im Band
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 1; i < NU; i++) { const u = i / NU; pts.push([x0 + (x1 - x0) * u, deckY(u) + 0.007, s * wAt(u) * 0.9]); } tube(g, pts, 0.0018, 0.0018, 4, WALE, 0, WOOD);
    for (let u = 0.24; u < 0.82; u += 0.075) { const p = sec(u, s > 0 ? 0.55 : Math.PI - 0.55); box(g, [p[0], p[1], p[2] + s * 0.0012], [0.009, 0.0075, 0.003], 0, [0.05, 0.03, 0.02]); }
  }
  // Achterkastell mit Heckgalerie (warm erleuchtete Fensterchen) und Back am Bug
  { const xa = x0 + 0.045, ya = deckY(0.08) + 0.009, w = wAt(0.08) * 1.6; box(g, [xa, ya, 0], [0.08, 0.018, w], 0, [0.3, 0.17, 0.09], 0, 0, WOOD); box(g, [xa, ya + 0.0093, 0], [0.078, 0.0015, w - 0.004], 0, DECK, 0, 0, WOOD); for (const s2 of [-1, 1]) box(g, [xa, ya + 0.004, s2 * (w / 2 + 0.0008)], [0.08, 0.0025, 0.0015], 0, GOLD, 0, 0, MET);
    for (let k = -2; k <= 2; k++) box(g, [x0 - 0.002, ya - 0.002, k * 0.0105], [0.003, 0.007, 0.006], 0, WIN, 0.7);
    box(g, [x0 - 0.002, ya - 0.012, 0], [0.003, 0.002, 0.06], 0, GOLD, 0, 0, MET);
    const xb = x1 - 0.045, yb = deckY(0.92) + 0.005; box(g, [xb, yb, 0], [0.05, 0.01, wAt(0.92) * 1.7], 0, [0.3, 0.17, 0.09], 0, 0, WOOD); }
  // Galionsfigur, Bugspriet mit Klüverbaum
  tube(g, [[x1 - 0.004, deckY(1) - 0.012, 0], [x1 + 0.016, deckY(1) - 0.004, 0]], 0.0035, 0.002, 5, GOLD, 0, MET);
  const bs0 = [x1 - 0.01, deckY(1) + 0.004, 0], bs1 = [x1 + 0.11, deckY(1) + 0.036, 0]; tube(g, [bs0, bs1], 0.0028, 0.0018, 5, SPAR, 0, WOOD);
  // Masten (Fock, Groß, Besan), Marsen, Rahen, Rahsegel leicht gebläht
  const MASTS = [[0.075, 0.118], [-0.06, 0.132], [-0.19, 0.104]];
  // Rahen und Segel sind angebrasst (schräg zum Rumpf), wie bei Wind von schräg achtern: so sieht man sie auch von der Seite
  const BR = 0.62, cB = Math.cos(BR), sB = Math.sin(BR), brace = (x, n, t) => [x + n * cB - t * sB, n * sB + t * cB];
  const sail = (x, yTop, h, wTop, wBot, bulge, col) => { const b = g.count; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5; j++) { const u = i / 5, v = j / 5, w = wTop + (wBot - wTop) * u, t = (v - 0.5) * w, yy = yTop - u * h, n = 0.003 + bulge * Math.sin(Math.PI * (0.15 + 0.85 * u)) * (1 - Math.pow(2 * v - 1, 2)), [px, pz] = brace(x, n, t); g.v(px, yy, pz, cB, 0, sB, col, 0); }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const a = b + i * 6 + j; g.tri(a, a + 6, a + 1); g.tri(a + 1, a + 6, a + 7); } };
  const tops = [];
  MASTS.forEach(([x, h], mi) => {
    const u = uOf(x), y0 = deckY(u) - 0.004, yT = y0 + h; tops.push([x, yT]);
    tube(g, [[x, y0, 0], [x, yT, 0]], 0.0042, 0.0022, 6, SPAR, 0, WOOD);
    disc(g, [x, y0 + h * 0.56, 0], [0, 1, 0], 0.011, [0.28, 0.18, 0.1], 0, 8, WOOD);   // Mars (Plattform)
    const lv = [[0.5, 0.11, 0.28, 0.022], [0.78, 0.085, 0.24, 0.016], [0.96, 0.06, 0.15, 0.011]];   // Höhe am Mast, Rahenbreite, Segelhöhe (Anteil), Bauch
    lv.forEach(([f, wd, sh, bu], k) => { const y = y0 + h * f, w = wd * (mi === 1 ? 1.08 : mi === 2 ? 0.86 : 1); { const [ax, az] = brace(x, 0.002, -w / 2), [bx2, bz2] = brace(x, 0.002, w / 2); tube(g, [[ax, y, az], [bx2, y, bz2]], 0.0019, 0.0019, 5, SPAR, 0, WOOD); }
      if (mi === 2 && k === 0) return;   // am Besan unten statt Rahsegel das Gaffelsegel
      sail(x, y - 0.002, h * sh * (k === 0 ? 1.05 : 1), w * 0.94, w * (k === 0 ? 1.02 : 1.12), bu, k === 0 ? SAIL2 : SAIL); });
    // Wanten: von der Bordwand hinauf zum Mars
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { const xd = x + k * 0.012, ud = uOf(xd); tube(g, [[xd, deckY(ud) + 0.006, s * wAt(ud) * 0.92], [x, y0 + h * 0.56, s * 0.005]], 0.0007, 0.0007, 3, ROPE, 0, 0); }
    tube(g, [[x, yT, 0], [x - 0.028, yT - 0.004, 0.002], [x - 0.045, yT - 0.01, 0.006]], 0.0016, 0.0006, 4, RED, 0, 0);   // Wimpel
  });
  // Besan: Gaffelsegel nach achtern
  { const [x, yT] = tops[2], y0 = yT - MASTS[2][1], b = g.count, P = [[x - 0.002, y0 + 0.016], [x - 0.002, y0 + 0.075], [x - 0.08, y0 + 0.058], [x - 0.095, y0 + 0.016]];
    for (const [px, py] of P) g.v(px, py, 0.001, 0, 0, 1, SAIL, 0); g.tri(b, b + 1, b + 2); g.tri(b, b + 2, b + 3);
    tube(g, [[x, y0 + 0.076, 0], [x - 0.085, y0 + 0.058, 0]], 0.0016, 0.0013, 4, SPAR, 0, WOOD); tube(g, [[x, y0 + 0.017, 0], [x - 0.1, y0 + 0.016, 0]], 0.0016, 0.0013, 4, SPAR, 0, WOOD); }
  // Klüver: zwei Dreiecke vom Bugspriet zur Fockmast-Spitze
  { const [fx, fT] = tops[0]; for (const [a, c] of [[bs1, 0.9], [[x1 + 0.06, deckY(1) + 0.02, 0], 0.72]]) { const b = g.count, top = [fx + 0.004, fT - (1 - c) * 0.12, 0]; g.v(a[0], a[1] + 0.001, 0.0015, 0, 0, 1, SAIL, 0); g.v(top[0], top[1], 0.0015, 0, 0, 1, SAIL, 0); g.v(fx + 0.02, deckY(uOf(fx + 0.02)) + 0.012, 0.0015, 0, 0, 1, SAIL, 0); g.tri(b, b + 1, b + 2); tube(g, [a, top], 0.0008, 0.0008, 3, ROPE, 0, 0); } }
  // Stage zwischen den Masttoppen, Flagge am Heck
  tube(g, [[tops[2][0], tops[2][1] - 0.002, 0], [tops[1][0], tops[1][1] - 0.004, 0]], 0.0008, 0.0008, 3, ROPE, 0, 0); tube(g, [[tops[1][0], tops[1][1] - 0.004, 0], [tops[0][0], tops[0][1] - 0.004, 0]], 0.0008, 0.0008, 3, ROPE, 0, 0);
  { const sx = x0 + 0.004, sy = deckY(0) + 0.012; tube(g, [[sx, sy, 0], [sx - 0.012, sy + 0.035, 0]], 0.0012, 0.001, 4, SPAR, 0, WOOD);
    const b = g.count, fy = sy + 0.035; for (const [px, py, c] of [[sx - 0.012, fy, RED], [sx - 0.012, fy - 0.014, RED], [sx - 0.036, fy - 0.004, [0.9, 0.86, 0.76]], [sx - 0.034, fy - 0.018, [0.9, 0.86, 0.76]]]) g.v(px, py, 0, 0, 0, 1, c, 0); g.tri(b, b + 1, b + 2); g.tri(b + 1, b + 3, b + 2); }
  // um den Drehpunkt verschieben
  for (let i = 0; i < g.p.length; i += 3) { g.p[i] -= PIV[0]; g.p[i + 1] -= PIV[1]; g.p[i + 2] -= PIV[2]; }
  return g;
}
/** Korken mit Siegellack (fest, schaukelt nicht) */
function corkGeo(g = new Geo()) {
  lathe(g, [0.495, 0, 0], 'x', [[-0.07, 0.0], [-0.07, 0.036], [0.0, 0.041], [0.05, 0.045], [0.05, 0.0]], 12, CORK, 0, WOOD);
  lathe(g, [0.545, 0, 0], 'x', [[0, 0.0], [0, 0.05], [0.012, 0.052], [0.022, 0.03], [0.024, 0.0]], 12, [0.5, 0.08, 0.06], 0, MET);
  return g;
}
/** Glas: Bauch, Schulter, Hals, Lippe */
function glassGeo() {
  const g = new Geo(); lathe(g, [0, 0, 0], 'x', [[-0.5, 0.0], [-0.5, 0.11], [-0.485, 0.128], [0.15, 0.13], [0.24, 0.112], [0.31, 0.065], [0.36, 0.05], [0.47, 0.048], [0.48, 0.056], [0.52, 0.056], [0.525, 0.046]], 28, [1, 1, 1], 0, 0);
  return g.build();
}
/** Wasser in der Flasche: Oberfläche (wird im Shader bewegt) und der Wasserkörper darunter bis an das Glas */
const RIN = 0.122;
function waterGeo() {
  const P = [], I = [], A = [], NU = 56, NV = 18, xa = -0.485, xb = 0.15, hw = Math.sqrt(RIN * RIN - WL * WL);
  // Oberfläche: aSurf = 1 (bewegt sich); am Glas fest
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const x = xa + (xb - xa) * i / NU, v = j / NV, z = (v - 0.5) * 2 * hw; P.push(x, WL, z); A.push(1 - Math.pow(Math.abs(2 * v - 1), 6)); }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, c = a + NV + 1; I.push(a, a + 1, c, a + 1, c + 1, c); }
  // Wasserkörper: Kreissegment unter der Oberfläche, entlang der Flasche, an beiden Enden zu
  const b = P.length / 3, NA = 20, s0 = Math.asin(WL / RIN), f0 = Math.PI - s0, fs = Math.PI + 2 * s0;
  for (let i = 0; i <= 1; i++) { const x = i ? xb : xa; for (let k = 0; k <= NA; k++) { const f = f0 + fs * k / NA; P.push(x, RIN * Math.sin(f), RIN * Math.cos(f)); A.push(0); } }
  for (let k = 0; k < NA; k++) { const a = b + k, c = b + NA + 1 + k; I.push(a, c, a + 1, a + 1, c, c + 1); }
  for (let i = 0; i <= 1; i++) { const c0 = P.length / 3; P.push(i ? xb : xa, (WL - RIN) / 2, 0); A.push(0); for (let k = 0; k < NA; k++) I.push(c0, b + i * (NA + 1) + k, b + i * (NA + 1) + k + 1); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('aSurf', new T.BufferAttribute(new Float32Array(A), 1)); geo.setIndex(I); return geo;
}
const WAVE = /* glsl */ `
float wv(vec2 p, float t){ return sin(p.x * 62.0 - t * 1.9 + p.y * 14.0) * 0.55 + sin(p.x * 37.0 + p.y * 61.0 + t * 1.35) * 0.3 + sin(p.x * 101.0 - p.y * 27.0 - t * 2.6) * 0.15; }`;
const WVS = `uniform float uTime; attribute float aSurf; varying vec3 vW, vN; varying float vH, vS; ${WAVE}
void main(){ vec3 p = position; float t = uTime, amp = 0.0042 * aSurf, h = wv(p.xz, t);
  float e = 0.002, hx = (wv(p.xz + vec2(e, 0.0), t) - h) / e, hz = (wv(p.xz + vec2(0.0, e), t) - h) / e;
  p.y += h * amp; vec3 n = aSurf > 0.001 ? normalize(vec3(-hx * amp, 1.0, -hz * amp)) : normalize(vec3(0.0, p.y, p.z));
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vH = h; vS = aSurf; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Wasser: draußen mit dem Licht und Nebel des Spiels, in der Kabine warm vom Lampenlicht */
function waterMat(inside, lampU) {
  const body = `vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N;
    float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0), foam = smoothstep(0.55, 0.95, vH) * vS;
    vec3 deep = vec3(0.03, 0.15, 0.21), shallow = vec3(0.08, 0.32, 0.38), base = mix(deep, shallow, 0.5 + 0.5 * N.y * vS);
    base = mix(base, vec3(0.86, 0.92, 0.9), foam * 0.7);`;
  const fs = inside
    ? `precision highp float; uniform float uLamp; varying vec3 vW, vN; varying float vH, vS; void main(){ ${body}
      vec3 L = normalize(vec3(0.3, 1.0, 0.2)); float lk = 0.25 + 0.75 * uLamp, sp = pow(max(dot(reflect(-V, N), L), 0.0), 40.0);
      vec3 c = base * (0.35 + 0.75 * max(dot(N, L), 0.0)) * vec3(1.0, 0.86, 0.66) * lk + vec3(1.0, 0.8, 0.5) * (sp * 0.9 + fr * 0.25) * lk;
      gl_FragColor = vec4(c, 0.92); }`
    : `precision highp float; ${COMMON} varying vec3 vW, vN; varying float vH, vS; void main(){ ${body}
      float sp = pow(max(dot(reflect(-V, N), normalize(uSunDir)), 0.0), 40.0);
      vec3 c = shade(base, N, vW) * 0.85 + vec3(0.8, 1.0, 1.0) * (sp * 0.6 + fr * 0.12);
      gl_FragColor = vec4(fog(c, vW), 0.92); }`;
  const u = inside ? { uTime: U.uTime, uLamp: lampU || { value: 1 } } : uni();
  return new T.ShaderMaterial({ uniforms: u, vertexShader: WVS, fragmentShader: fs, transparent: true, side: T.DoubleSide });
}
/** das Schaukeln: langsam, etwas Krängen um die Längsachse, wenig Stampfen, ein Hauch Auf und Ab */
function rock(o, t) { o.rotation.set(Math.sin(t * 1.15) * 0.04 + Math.sin(t * 0.53) * 0.02, 0, Math.sin(t * 0.9 + 1.1) * 0.022); o.position.y = o.userData.y0 + Math.sin(t * 1.3 + 0.4) * 0.0012; }

// ---------- draußen: schwebende Flasche ----------
export function createBottle(scene) {
  const SC = 0.85;
  const shipMat = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vW, vN, vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; ${COMMON} varying vec3 vW, vN, vC; void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; gl_FragColor = vec4(fog(shade(vC, N, vW) * 1.35 + vC * 0.1, vW), 1.0); }` });
  const glassMat = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; ${COMMON} varying vec3 vW, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N;
      float fr = pow(1.0 - max(dot(N, V), 0.0), 2.2), sp = pow(max(dot(reflect(-V, N), normalize(uSunDir)), 0.0), 36.0);
      vec3 c = shade(vec3(0.45, 0.7, 0.6), N, vW) * 0.5 + vec3(0.8, 1.0, 0.95) * fr * 0.5 + vec3(1.0) * sp * 0.9;
      gl_FragColor = vec4(fog(c, vW), 0.1 + 0.55 * fr + sp * 0.5); }` });
  const grp = new T.Group(), rocker = new T.Group(), ship = new T.Mesh(shipGeo().build(), shipMat), cork = new T.Mesh(corkGeo().build(), shipMat), water = new T.Mesh(waterGeo(), waterMat(false)), glass = new T.Mesh(glassGeo(), glassMat);
  rocker.position.set(...PIV); rocker.userData.y0 = PIV[1]; rocker.add(ship); water.renderOrder = 6; glass.renderOrder = 7;
  for (const o of [rocker, cork, water, glass]) grp.add(o); for (const m of [ship, cork, water, glass]) m.frustumCulled = false;
  grp.scale.setScalar(SC); grp.visible = false; scene.add(grp);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: new T.Color(0.85, 0.95, 1.0), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(2.4, 2.4, 1); sp.renderOrder = 9; sp.visible = false; scene.add(sp);
  const B = { on: false, x: 0, y: 0, z: 0, y0: 0, t: 0, yaw: 0 };
  return {
    get on() { return B.on; }, get pos() { return B; },
    /** erscheint gut 10 m vor dem Bug, auf der Höhe des Boots, und bleibt dort schweben */
    drop(S) { B.on = true; B.x = S.x + Math.sin(S.h) * 10.5 + Math.cos(S.h) * 1.5; B.z = S.z + Math.cos(S.h) * 10.5 - Math.sin(S.h) * 1.5; B.y0 = Math.min(-2.5, S.y + 0.6); B.y = B.y0; B.t = 0; B.yaw = S.h + 1.2; grp.visible = sp.visible = true; },
    hide() { B.on = false; grp.visible = sp.visible = false; },
    dist(S) { return B.on ? Math.hypot(B.x - S.x, B.y - S.y, B.z - S.z) : 1e9; },
    update(dt, time) {
      if (!B.on) return; B.t += dt;
      B.y = B.y0 + Math.sin(time * 0.6) * 0.12;   // schwebt, hebt und senkt sich ganz leicht
      grp.position.set(B.x, B.y, B.z); grp.rotation.set(Math.sin(time * 0.5) * 0.06, B.yaw + Math.sin(time * 0.21) * 0.25, Math.sin(time * 0.43 + 1) * 0.08);
      rock(rocker, time);
      sp.position.set(B.x, B.y + 0.1, B.z); sp.material.opacity = 0.35 + 0.25 * Math.max(0, Math.sin(time * 2.3)) + 0.25 * Math.max(0, Math.sin(time * 5.1 + 1)) * Math.max(0, Math.sin(time * 1.3));
    },
  };
}

// ---------- in der Kabine: auf einer Konsole unter der Seekarte ----------
export function addBottleShip(cabin) {
  const inner = cabin.group.children[0]; let mat = null;
  inner.traverse((o) => { const m = o.material; if (!o.isMesh || !m || !m.uniforms || !m.uniforms.uWood || m.transparent) return; mat = mat || m; });
  const RC = 1.45, CY = 0.75, wallX = (y, inset = 0) => Math.sqrt(Math.max(0, (RC - inset) ** 2 - (y - CY) ** 2));
  const y0 = 1.1, xw = -wallX(y0, 0.03), C = [xw + 0.125, y0, -0.3], L = 0.36;
  // Konsole: Brett mit Profilkante auf zwei Messingwinkeln, darauf zwei Holzböcke mit Mulde
  const g = new Geo(), WD = [0.3, 0.18, 0.1];
  box(g, [xw + 0.12, y0 - 0.01, C[2]], [0.22, 0.022, 0.46], 0, WD, 0, 0, WOOD); box(g, [xw + 0.235, y0 - 0.016, C[2]], [0.012, 0.03, 0.46], 0, [0.26, 0.15, 0.08], 0, 0, WOOD);
  for (const dz of [-0.18, 0.18]) { tube(g, [[xw + 0.01, y0 - 0.13, C[2] + dz], [xw + 0.18, y0 - 0.025, C[2] + dz]], 0.006, 0.006, 5, [0.78, 0.56, 0.24], 0, MET); box(g, [xw + 0.012, y0 - 0.075, C[2] + dz], [0.008, 0.12, 0.03], 0, [0.78, 0.56, 0.24], 0, 0, MET); }
  const yb = y0 + 0.001 + 0.13 * L + 0.003;   // Mitte der Flasche über dem Brett
  for (const dz of [-0.09, 0.1]) { box(g, [C[0], y0 + 0.012, C[2] + dz], [0.08, 0.024, 0.03], 0, [0.22, 0.13, 0.07], 0, 0, WOOD); }
  box(g, [xw + 0.2425, y0 - 0.016, C[2]], [0.003, 0.018, 0.07], 0, [0.78, 0.56, 0.24], 0, 0, MET);   // kleines Messingschild
  // Flasche liegt entlang z (Hals nach vorn, zum Bug des Boots hin): Bottle-Koordinaten -> Kabine
  const m = new T.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new T.Matrix4().makeScale(L, L, L)).premultiply(new T.Matrix4().makeTranslation(C[0], yb, C[2]));
  const cg = corkGeo().build(); cg.applyMatrix4(m);
  const merge = (a, b) => { const out = new T.BufferGeometry(), na = a.attributes.position.count; for (const k of ['position', 'normal', 'color', 'aWind', 'aShade']) { const A = a.attributes[k], Bb = b.attributes[k], arr = new A.array.constructor(A.array.length + Bb.array.length); arr.set(A.array); arr.set(Bb.array, A.array.length); out.setAttribute(k, new T.BufferAttribute(arr, A.itemSize, A.normalized)); }
    const ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na; out.setIndex(new T.BufferAttribute(idx, 1)); return out; };
  const n0 = g.count, prep = (geo, aoK) => { const cnt = geo.attributes.position.count, uv = new Float32Array(cnt * 3), ao = new Float32Array(cnt), nn = geo.attributes.normal.array; for (let i = 0; i < cnt; i++) { uv[i * 3 + 2] = -1; ao[i] = aoK(i, nn[i * 3 + 1]); } geo.setAttribute('aUV', new T.BufferAttribute(uv, 3)); geo.setAttribute('aAO', new T.BufferAttribute(ao, 1)); return geo; };
  const fixed = prep(merge(g.build(), cg), (i, ny) => (i < n0 ? 0.8 + 0.2 * (ny * 0.5 + 0.5) : 0.9));
  const mesh = new T.Mesh(fixed, mat); mesh.frustumCulled = false; mesh.visible = false; inner.add(mesh);
  // Schiff: Drehung und Größe fest eingebaut, das Schaukeln macht eine Gruppe um den Drehpunkt
  const sg = shipGeo().build(); sg.applyMatrix4(new T.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new T.Matrix4().makeScale(L, L, L))); prep(sg, () => 0.92);
  const piv = new T.Vector3(...PIV).applyMatrix4(m), rocker = new T.Group(); rocker.position.copy(piv); rocker.userData.y0 = piv.y; rocker.visible = false; inner.add(rocker);
  const ship = new T.Mesh(sg, mat); ship.frustumCulled = false; rocker.add(ship);
  // Wasser: eigene Bewegung, Licht folgt dem Lichtschalter der Kabine
  const wg = waterGeo(), water = new T.Mesh(wg, waterMat(true, mat.uniforms.uLamp)); water.matrixAutoUpdate = false; water.matrix.copy(m); water.frustumCulled = false; water.visible = false; water.renderOrder = 7; inner.add(water);
  // das Schaukeln um die Längsachse der Flasche: in der Kabine liegt die Flasche entlang z, also Drehung um z statt x
  ship.onBeforeRender = () => { const t = U.uTime.value; rocker.rotation.set(Math.sin(t * 0.9 + 1.1) * 0.022, 0, -(Math.sin(t * 1.15) * 0.04 + Math.sin(t * 0.53) * 0.02)); rocker.position.y = rocker.userData.y0 + Math.sin(t * 1.3 + 0.4) * 0.0012 * L; rocker.updateMatrixWorld(true); };   // läuft vor dem Zeichnen; die Matrix gilt schon für dieses Bild
  // Glas: warme Spiegelung der Lampen, sonst fast durchsichtig
  const gg = glassGeo(); gg.applyMatrix4(m);
  const gm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; varying vec3 vW, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float fr = pow(1.0 - max(dot(N, V), 0.0), 2.0), sp = pow(max(dot(reflect(-V, N), normalize(vec3(0.3, 1.0, 0.2))), 0.0), 30.0); vec3 c = vec3(0.12, 0.2, 0.14) + vec3(1.0, 0.78, 0.5) * (fr * 0.45 + sp * 0.9); gl_FragColor = vec4(c, 0.08 + 0.5 * fr + sp * 0.6); }' });
  const gmesh = new T.Mesh(gg, gm); gmesh.frustumCulled = false; gmesh.visible = false; gmesh.renderOrder = 8; inner.add(gmesh);
  return { set visible(v) { mesh.visible = gmesh.visible = rocker.visible = water.visible = v; } };
}
