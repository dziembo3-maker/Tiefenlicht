// kap2.js – Kapitel 2 „Die alte Karte“: der Weg in das Atlantis-Gebiet. Wird geladen, sobald Kapitel 2 begonnen hat.
//   a1  Mit der alten Karte aus dem Flaschenschiff zur umgestürzten Säule. Das Sonar kennt das Ziel nicht: Man zieht auf der Karte
//       einen Strich vom Boot zum Ziel, liest Kurs und Entfernung ab und überträgt den Kurs ins Sonar. An der Säule paust man die
//       Gravuren auf der Bronzeplatte durch (zweites Kartenblatt und Sternenkarte); daneben liegt eine Kassette.
//   a2  Mit dem zweiten Blatt zum Observatorium. Im Anzug hinein, aufs Podest, durchs Okular: den Himmel drehen, bis das helle
//       Sternbild der Karte zu sehen ist, Kurs notieren (er steht dann im Sonar). Die leuchtende Linse des Okulars nimmt man mit:
//       Vor dem Scheinwerfer lässt sie die Runensteine auf dem Weg zur Stadt aufleuchten.
// Danach führt der Kurs zum leeren Becken, in dem später die Stadt steht.
import { T, clamp, smooth, noise } from './util.js';
import { U, uni, COMMON } from './gfx.js';
import { floorH } from './terrain.js';
import { rock2D, atlK, forestK, OBSV, CITY } from './atlantis.js';
import { SC as OSC } from './obs.js';
import { CAVE } from './cave.js';

const PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
const wrapD = (a) => ((a % 360) + 540) % 360 - 180;   // Unterschied zweier Winkel in Grad, −180..180
/** Kompasskurs von a nach b in Grad: Norden = +z, Osten = −x (wie DIR8 in main.js) */
export const bearing = (ax, az, bx, bz) => ((Math.atan2(-(bx - ax), bz - az) / D2R) + 360) % 360;
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

// ---------- Orte ----------
const B0 = { x: OBSV.x, y: OBSV.top + 0.1, z: OBSV.z };
/** Okular des Teleskops und Mitte des Podests (aus obs.js: Bauteile im Baumaß, mal SC) */
const EYE = { x: B0.x, y: B0.y + 4.68 * OSC, z: B0.z - 0.94 * OSC }, PODIUM = { x: B0.x, y: B0.y + 3.9 * OSC, z: B0.z - 0.8 * OSC };
/** die umgestürzte Säule: auf einer freien Sandfläche zwischen den Tangwäldern, nahe einem Felsfeld; Richtung so, dass sie nirgends im Fels liegt */
export const PILLAR = (() => {
  let best = null;
  for (let dx = -12; dx <= 12; dx += 4) for (let dz = -12; dz <= 12; dz += 4) for (let k = 0; k < 12; k++) {
    const x = -786 + dx, z = 168 + dz, yaw = k / 12 * PI, ca = Math.sin(yaw), sa = Math.cos(yaw); let clear = 1e9, lo = 1e9, hi = -1e9;
    for (let s = -15; s <= 10; s += 1.5) { const px = x + ca * s, pz = z + sa * s; clear = Math.min(clear, rock2D(px, pz) - forestK(px, pz) * 30); const h = floorH(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const score = Math.min(clear, 12) - (hi - lo) * 2.5 - Math.hypot(dx, dz) * 0.05; if (!best || score > best.score) best = { x, z, yaw, score };
  }
  return { x: best.x, z: best.z, yaw: best.yaw, y: floorH(best.x, best.z) };
})();
/** Punkt entlang der Säule: s = Meter entlang der Achse (Sockel bei −12, Kapitell bei +7), q = Meter quer */
const pAt = (s, q = 0) => ({ x: PILLAR.x + Math.sin(PILLAR.yaw) * s + Math.cos(PILLAR.yaw) * q, z: PILLAR.z + Math.cos(PILLAR.yaw) * s - Math.sin(PILLAR.yaw) * q });
const PK = 1.3;   // Maßstab der Säule
const PLATE = (() => { const p = pAt(-9.2 * PK); return { x: p.x, z: p.z, y: floorH(p.x, p.z) + 1.95 * PK }; })();   // Bronzeplatte oben auf dem Sockel
/** Runensteine zwischen Observatorium und Becken: alle gut 170 m einer, etwas neben der Linie, nie im Fels */
const STELES = (() => {
  const out = [], R = rnd(77), n = 7;
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / (n + 1), lx = OBSV.x + (CITY.x - OBSV.x) * f, lz = OBSV.z + (CITY.z - OBSV.z) * f; let p = null;
    for (let tr = 0; tr < 60 && !p; tr++) { const a = R() * TAU, d = 6 + R() * (10 + tr * 2), x = lx + Math.cos(a) * d, z = lz + Math.sin(a) * d; if (rock2D(x, z) > 4 && atlK(x, z) > 0.5 && (forestK(x, z) < 0.3 || tr > 45)) p = { x, z }; }
    if (!p) p = { x: lx, z: lz };
    out.push({ x: p.x, z: p.z, y: floorH(p.x, p.z), yaw: Math.atan2(OBSV.x - p.x, OBSV.z - p.z) + (R() - 0.5) * 0.5, lean: (R() - 0.5) * 0.12, k: 0 });
  }
  return out;
})();

// ---------- Kartenblätter ----------
// Ausschnitt (Mitte, Seitenlänge in Metern), Route als Wegpunkte (die Karte ist alt: das Kreuz liegt etwa zwölf Meter neben der Säule).
const XA = { x: PILLAR.x + 9, z: PILLAR.z - 8 }, XB = { x: OBSV.x - 6, z: OBSV.z + 10 };
const SHEETS = [
  { key: 'a', cx: -505, cz: 350, span: 780, route: [[-262, 548], [-400, 470], [-560, 360], [-700, 240], [XA.x, XA.z]], x: XA, mark: 'pillar', title: 'map_t_a' },
  { key: 'b', cx: -770, cz: -185, span: 980, route: [[PILLAR.x, PILLAR.z], [-775, 10], [-752, -240], [-746, -410], [XB.x, XB.z]], x: XB, mark: 'dome', title: 'map_t_b' },
  { key: 'c', stars: true, title: 'map_t_c' },
];
/** das Sternbild „Der Leuchtturm“: Richtung vom Observatorium zur Stadt; Sterne (Azimut-Versatz, Höhe in Grad, Helligkeit) und Linien */
const LH_AZ = bearing(OBSV.x, OBSV.z, CITY.x, CITY.z);
const LH = { stars: [[0, 47, 1.0], [-3.2, 40, 0.75], [3.2, 40, 0.75], [-3.6, 31, 0.7], [3.6, 31, 0.7], [-4.2, 22, 0.8], [4.2, 22, 0.8], [-9, 47, 0.55], [9, 47, 0.55]], lines: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [1, 2], [0, 7], [0, 8]] };

export function createKap2(scene, ctx) {
  const MS = ctx.MS, S = ctx.S, c2 = MS.c2;
  const spheres = [];
  // ---------- Material: Stein mit Licht und Nebel des Spiels; leuchtende Runen (additiv) ----------
  const stoneMat = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vW, vN, vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; ${COMMON} varying vec3 vW, vN, vC;
      void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec4 n = texture2D(uNoise, vW.xz * 0.37 + vW.y * 0.21), m = texture2D(uNoise, vW.zy * 1.3 + vW.x * 0.7);
        vec3 c = vC * (0.8 + 0.3 * n.r) * (0.92 + 0.14 * m.g);
        gl_FragColor = vec4(fog(shade(c, N, vW) * 1.3 + c * 0.04, vW), 1.0); }` });
  const runeTex = (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'), R = rnd(5); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let x = 18; x < 500; x += 54) { g.lineWidth = 5; g.beginPath(); const n = 2 + Math.floor(R() * 3); g.moveTo(x + 8 + R() * 20, 16); g.lineTo(x + 8 + R() * 20, 112); for (let k = 0; k < n; k++) { const y = 24 + R() * 80; g.moveTo(x + R() * 36, y); g.lineTo(x + R() * 36, y + (R() - 0.5) * 40); } g.stroke(); }
    const t = new T.CanvasTexture(cv); t.wrapS = T.RepeatWrapping; return t; })();
  const glowMat = (k0) => new T.ShaderMaterial({ uniforms: uni({ uTex: { value: runeTex }, uK: { value: k0 } }), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; uniform sampler2D uTex; uniform float uK, uTime; varying vec2 vU; varying vec3 vW; void main(){ float t = texture2D(uTex, vU).r, d = length(vW - cameraPosition); float a = t * uK * (0.8 + 0.2 * sin(uTime * 1.7 + vU.x * 9.0)) * exp(-d * 0.011); gl_FragColor = vec4(vec3(0.15, 0.95, 0.85) * a, 1.0); }' });

  // ---------- kleiner Baukasten: Ecken mit Farbe, Netze aus Funktionen ----------
  class G {
    constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.n = 0; }
    v(p, nrm, c) { this.P.push(p[0], p[1], p[2]); this.N.push(nrm[0], nrm[1], nrm[2]); this.C.push(c[0], c[1], c[2]); return this.n++; }
    /** Netz (nu × nv) aus pos(u, v) → [x, y, z]; Farbe col(p, n); Normalen aus den Nachbarn */
    grid(nu, nv, pos, col, wrapV) {
      const b = this.n, pts = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pts.push(pos(i / nu, j / nv));
      const at = (i, j) => { i = clamp(i, 0, nu); j = wrapV ? ((j % nv) + nv) % nv : clamp(j, 0, nv); return pts[i * (nv + 1) + j]; };
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = at(i + 1, j), c = at(i - 1, j), d = at(i, j + 1), e = at(i, j - 1), p = pts[i * (nv + 1) + j];
        const ux = a[0] - c[0], uy = a[1] - c[1], uz = a[2] - c[2], vx = d[0] - e[0], vy = d[1] - e[1], vz = d[2] - e[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l; this.v(p, [nx, ny, nz], col(p, [nx, ny, nz])); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; this.I.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    mesh(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.frustumCulled = true; return m; }
  }
  const stoneCol = (moss, tint = 1) => (p, n) => { const k = noise(p[0] * 0.6 + 3.1, p[2] * 0.6 - p[1] * 0.4), g = smooth(0.35, 0.8, n[1]) * smooth(0.45, 0.62, noise(p[0] * 0.9 - 1.3, p[2] * 0.9 + p[1])) * moss, sand = 1 - smooth(-0.2, 0.6, p[1] - floorH(p[0], p[2]));
    const c = [(0.72 + 0.1 * k) * tint, (0.69 + 0.08 * k) * tint, (0.6 + 0.05 * k) * tint * 1.05]; return [c[0] * (1 - g) + 0.2 * g - sand * 0.12, c[1] * (1 - g) + 0.33 * g - sand * 0.1, c[2] * (1 - g) + 0.13 * g - sand * 0.1]; };
  /** liegende, kannelierte Trommel von s0 bis s1 entlang der Säulenachse; Bruchkanten an den Enden */
  function drum(g, s0, s1, r, sink, twist, tilt, R) {
    const mid = pAt((s0 + s1) / 2), y0 = floorH(mid.x, mid.z) + r - sink, len = s1 - s0, ax = [Math.sin(PILLAR.yaw + twist), 0, Math.cos(PILLAR.yaw + twist)], up = [0, 1, 0], side = [ax[2], 0, -ax[0]];
    const br = [R() * 9, R() * 9], at = (u, a, rr) => { const c = Math.cos(a), sn = Math.sin(a); const along = (u - 0.5) * len, h = along * tilt; return [mid.x + ax[0] * along + side[0] * c * rr, y0 + sn * rr + h, mid.z + ax[2] * along + side[2] * c * rr]; };
    const rad = (u, a) => r * (1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 10)), 0.7)) * (1 - 0.05 * Math.max(0, noise(a * 3 + br[0], u * 4) - 0.55) * 4);
    const endOff = (end, a) => (noise(a * 2.2 + br[end], end * 5.3) - 0.5) * 0.5;
    g.grid(16, 48, (u, v) => { const a = v * TAU, uu = u === 0 ? endOff(0, a) / len : u === 1 ? 1 + endOff(1, a) / len : u; return at(uu, a, rad(u, a)); }, stoneCol(1), true);
    for (const end of [0, 1]) g.grid(4, 48, (u, v) => { const a = v * TAU, rr = rad(end, a) * (1 - u), off = endOff(end, a) * (1 - u) + (noise(u * 5 + a, end + br[end]) - 0.5) * 0.15 * u * (1 - u) * 4; return at(end + off / len, a, rr); }, stoneCol(0.3), true);
    return { a: at(0, 0, 0), b: at(1, 0, 0), r };
  }
  /** Kasten (gedreht um yaw, gekippt um tilt) aus einem Netz pro Seite, mit leicht unruhiger Oberfläche */
  function block(g, c, sx, sy, sz, yaw, tilt, roll, moss, tint = 1) {
    const cy = Math.cos(yaw), sy0 = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
    const P = (x, y, z) => { const y1 = y * ct - z * st, z1 = y * st + z * ct, x2 = x * cr - y1 * sr, y2 = x * sr + y1 * cr; return [c[0] + x2 * cy + z1 * sy0, c[1] + y2, c[2] - x2 * sy0 + z1 * cy]; };
    const j = (p) => [p[0] + (noise(p[0] * 3.1, p[2] * 3.1 + p[1]) - 0.5) * 0.06, p[1] + (noise(p[2] * 2.7 + 5, p[0] * 2.7) - 0.5) * 0.05, p[2] + (noise(p[1] * 3.3 + 2, p[0] * 3.3) - 0.5) * 0.06];
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    for (const [o, u, v] of [[[0, hy, 0], [hx, 0, 0], [0, 0, -hz]], [[0, -hy, 0], [hx, 0, 0], [0, 0, hz]], [[hx, 0, 0], [0, 0, -hz], [0, hy, 0]], [[-hx, 0, 0], [0, 0, hz], [0, hy, 0]], [[0, 0, hz], [hx, 0, 0], [0, hy, 0]], [[0, 0, -hz], [-hx, 0, 0], [0, hy, 0]]])
      g.grid(6, 6, (a, b) => { const k = 0.96 + 0.04 * Math.min(1, 4 * Math.min(a, 1 - a, b, 1 - b) + 0.2); const x = (o[0] + u[0] * (a * 2 - 1) + v[0] * (b * 2 - 1)), y = (o[1] + u[1] * (a * 2 - 1) + v[1] * (b * 2 - 1)), z = (o[2] + u[2] * (a * 2 - 1) + v[2] * (b * 2 - 1)); return j(P(x * k, y * k, z * k)); }, stoneCol(moss, tint), false);
  }
  function blob(g, c, rx, ry, rz, col, R) {
    const ph = R() * 9; g.grid(6, 10, (u, v) => { const a = v * TAU, f = u * PI, b = 1 + 0.18 * (noise(Math.cos(a) * 2 + ph, f * 2) - 0.5); return [c[0] + Math.sin(f) * Math.cos(a) * rx * b, c[1] + Math.cos(f) * ry * b, c[2] + Math.sin(f) * Math.sin(a) * rz * b]; }, (p, n) => { const k = 0.6 + 0.5 * Math.max(0, n[1]); return [col[0] * k, col[1] * k, col[2] * k]; }, true);
  }

  // ---------- die Säule ----------
  const pillarGroup = new T.Group(); scene.add(pillarGroup); const caps = [];
  {
    const g = new G(), R = rnd(31), K = PK, r0 = 1.05 * K, sink = 0.38 * K;
    // Sockel: großer Block, schräg im Sand, darauf der Rest der Basis und die Bronzeplatte
    const pc = pAt(-9.2 * K), py = floorH(pc.x, pc.z); block(g, [pc.x, py + 0.45 * K, pc.z], 3.3 * K, 2.0 * K, 3.3 * K, PILLAR.yaw + 0.12, 0.05, -0.04, 0.8);
    { const lat = new T.LatheGeometry([[1.45, 0], [1.45, 0.12], [1.3, 0.22], [1.25, 0.38], [1.12, 0.46], [1.12, 0.52]].map(([r, y]) => new T.Vector2(r * K, y * K)), 40); lat.translate(pc.x, py + 1.43 * K, pc.z);
      const P = lat.attributes.position, Nn = lat.attributes.normal; lat.computeVertexNormals(); for (let i = 0; i < P.count; i++) g.v([P.getX(i), P.getY(i), P.getZ(i)], [Nn.getX(i), Nn.getY(i), Nn.getZ(i)], stoneCol(1)([P.getX(i), P.getY(i), P.getZ(i)], [Nn.getX(i), Nn.getY(i), Nn.getZ(i)]));
      const ix = lat.index.array, b = g.n - P.count; for (let k = 0; k < ix.length; k++) g.I.push(b + ix[k]); }
    caps.push({ a: [pc.x, py - 0.6, pc.z], b: [pc.x, py + 1.45 * K, pc.z], r: 2.0 * K });
    // drei Trommeln, die beim Sturz auseinandergerollt sind, dann das Kapitell
    for (const [s0, s1, tw, tl] of [[-7.2, -4.0, 0.04, 0.02], [-3.5, -0.3, -0.08, -0.015], [0.4, 3.6, 0.1, 0.03]]) { const d = drum(g, s0 * K, s1 * K, r0, sink, tw, tl, R); caps.push({ a: d.a, b: d.b, r: d.r }); }
    { const c = pAt(5.1 * K, 0.6 * K), y = floorH(c.x, c.z); block(g, [c.x, y + 0.35 * K, c.z], 2.5 * K, 0.55 * K, 2.5 * K, PILLAR.yaw + 0.5, 0.35, 0.12, 1); block(g, [c.x - 0.1, y + 0.62 * K, c.z + 0.1], 1.6 * K, 0.6 * K, 1.6 * K, PILLAR.yaw + 0.48, 0.32, 0.1, 1);
      caps.push({ a: [c.x, y - 0.2, c.z], b: [c.x, y + 0.9 * K, c.z], r: 1.5 * K }); }
    // Brocken und Splitter rundum; Moospolster oben auf den Trommeln (rundlich, hell- bis dunkelgrün)
    for (let i = 0; i < 30; i++) { const s = (R() * 16 - 9) * K, q = (R() - 0.5) * 7 * K, p = pAt(s, q), y = floorH(p.x, p.z), sz = 0.15 + R() * 0.5; block(g, [p.x, y + sz * 0.2, p.z], sz * (1 + R()), sz * 0.7, sz * (1 + R() * 0.8), R() * 6, (R() - 0.5) * 0.6, (R() - 0.5) * 0.6, 0.6); }
    for (let i = 0; i < 34; i++) { const s = (R() * 14 - 7.5) * K, q = (R() - 0.5) * 1.1, p = pAt(s, q), top = floorH(p.x, p.z) + 2 * r0 - sink - 0.06 - q * q * 0.3; if (Math.abs(s + 3.75 * K) < 0.5 || Math.abs(s - 0.05 * K) < 0.5 || Math.abs(s - 3.95 * K) < 0.6) continue;
      const k = R(); blob(g, [p.x, top, p.z], 0.22 + R() * 0.3, 0.12 + R() * 0.1, 0.22 + R() * 0.26, [0.2 + k * 0.1, 0.36 + k * 0.12, 0.13 + k * 0.04], R); }
    pillarGroup.add(g.mesh(stoneMat));
    // Bronzeplatte mit Gravuren: Scheibe, darauf ein leuchtender Runenring
    { const top = py + 1.95 * K, rr = 0.95 * K; const disc = new T.CylinderGeometry(rr, rr * 1.03, 0.08, 40); disc.translate(PLATE.x, top + 0.03, PLATE.z); const col = []; for (let i = 0; i < disc.attributes.position.count; i++) col.push(0.32, 0.5, 0.42); disc.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(disc, stoneMat); pillarGroup.add(m);
      const ring = new T.RingGeometry(rr * 0.58, rr * 0.93, 48, 1); ring.rotateX(-PI / 2); ring.translate(PLATE.x, top + 0.08, PLATE.z); const uv = ring.attributes.uv, P = ring.attributes.position;
      for (let i = 0; i < uv.count; i++) { const dx = P.getX(i) - PLATE.x, dz = P.getZ(i) - PLATE.z; uv.setXY(i, (Math.atan2(dz, dx) / TAU + 0.5) * 3, (Math.hypot(dx, dz) - rr * 0.58) / (rr * 0.35)); }
      const rm = new T.Mesh(ring, glowMat(0.7)); rm.renderOrder = 5; pillarGroup.add(rm); pillarGroup.userData.glow = rm; }
  }
  const pillarLight = { x: PLATE.x, y: PLATE.y + 1.5, z: PLATE.z, col: [0.3, 0.95, 0.9], power: 1.4, size: 2.5 };

  // ---------- Runensteine ----------
  const steleGroup = new T.Group(); scene.add(steleGroup);
  for (const s of STELES) { const g = new G(), R = rnd(Math.round(s.x * 7 + s.z));
    block(g, [s.x, s.y + 0.9, s.z], 0.95, 2.4, 0.5, s.yaw, s.lean, (R() - 0.5) * 0.08, 0.5, 0.38); blob(g, [s.x, s.y + 2.12, s.z], 0.4, 0.1, 0.25, [0.18, 0.31, 0.12], R);
    steleGroup.add(g.mesh(stoneMat));
    const pl = new T.PlaneGeometry(0.62, 1.5); const uv = pl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35 + R() * 0.6, uv.getY(i));
    pl.rotateX(-s.lean); pl.translate(0, 1.05, 0.262); pl.rotateY(s.yaw); pl.translate(s.x, s.y, s.z); const m = new T.Mesh(pl, glowMat(0)); m.renderOrder = 5; steleGroup.add(m); s.mesh = m;
    s.light = { x: s.x + Math.sin(s.yaw) * 1.2, y: s.y + 1.6, z: s.z + Math.cos(s.yaw) * 1.2, col: [0.3, 0.95, 0.9], power: 0, size: 2.2 }; }

  // Taucher: an der Säule nicht hindurchgehen (Kapseln aus Sockel, Trommeln, Kapitell); oben drauf kann man stehen
  { const cd = CAVE.diver, tmp = [0, 0, 0];
    CAVE.diver = (D, EY, RAD) => {
      const r = cd(D, EY, RAD); if (Math.hypot(D.x - PILLAR.x, D.z - PILLAR.z) > 22) return r;
      for (const c of caps) for (const hy of [D.y - EY + 0.25, D.y - EY * 0.5]) {
        const abx = c.b[0] - c.a[0], aby = c.b[1] - c.a[1], abz = c.b[2] - c.a[2], l2 = abx * abx + aby * aby + abz * abz || 1, t = clamp(((D.x - c.a[0]) * abx + (hy - c.a[1]) * aby + (D.z - c.a[2]) * abz) / l2, 0, 1);
        tmp[0] = D.x - (c.a[0] + abx * t); tmp[1] = hy - (c.a[1] + aby * t); tmp[2] = D.z - (c.a[2] + abz * t); const d = Math.hypot(tmp[0], tmp[1], tmp[2]), need = c.r + RAD * 0.6;
        if (d >= need || d < 1e-4) continue; const k = (need - d) / d; D.x += tmp[0] * k; D.y += tmp[1] * k; D.z += tmp[2] * k;
        if (tmp[1] / d > 0.55) { if (D.vy < 0) D.vy = 0; D.ground = true; } else { const ln = Math.hypot(tmp[0], tmp[2]) || 1, vn = (D.vx * tmp[0] + D.vz * tmp[2]) / ln; if (vn < 0) { D.vx -= tmp[0] / ln * vn; D.vz -= tmp[2] / ln * vn; } }
      }
      return r;
    }; }

  // ---------- Bedienoberfläche: Karte und Teleskop ----------
  const css = document.createElement('style'); css.textContent = `
    #k2map, #k2sky { position: fixed; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgba(12, 8, 3, 0.84); pointer-events: auto; z-index: 4; touch-action: none; }
    #k2map.open, #k2sky.open { display: flex; }
    #k2mapCv { width: min(94vw, 74vh); height: min(94vw, 74vh); touch-action: none; box-shadow: 0 10px 40px rgba(0,0,0,0.75); border-radius: 3px; cursor: crosshair; }
    #k2skyCv { width: min(88vw, 70vh); height: min(88vw, 70vh); border-radius: 50%; touch-action: none; box-shadow: 0 0 0 5px #3a2a14, 0 0 0 9px #9a7638, 0 0 0 12px #2a1e0e, 0 8px 30px rgba(0,0,0,0.7); cursor: ew-resize; }
    .k2info { font: 13px/1.6 ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.1em; color: rgba(255, 224, 170, 0.95); text-align: center; white-space: pre-line; min-height: 1.6em; max-width: 92vw; }
    .k2row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; max-width: 96vw; }
    .k2row .pill { position: static; display: inline-block; cursor: pointer; } .k2row .pill.off { opacity: 0.35; pointer-events: none; } .k2row .pill.sel { background: rgba(201, 162, 90, 0.35); border-color: rgba(255, 220, 150, 0.8); }
    #k2skySl { width: min(84vw, 380px); height: 44px; margin: 0; accent-color: #c9a25a; touch-action: none; } body.pc #k2skySl { display: none; }
    #mapBtn { position: fixed; top: calc(114px + env(safe-area-inset-top)); padding: 7px 12px; display: none; }
    #mapBtn svg { width: 17px; height: 15px; fill: none; stroke: rgba(225, 245, 248, 0.9); stroke-width: 1.5; vertical-align: -3px; }
    @media (orientation: landscape) and (max-height: 520px) { #k2map, #k2sky { flex-direction: row; gap: 18px; } .k2side { display: flex; flex-direction: column; gap: 10px; align-items: center; max-width: 36vw; } #k2mapCv { width: 86vh; height: 86vh; } #k2skyCv { width: 80vh; height: 80vh; } }`;
  document.head.appendChild(css);
  const ui = document.getElementById('ui') || document.body, el = (tag, attrs, parent) => { const e = document.createElement(tag); Object.assign(e, attrs); if (parent) parent.appendChild(e); return e; };
  const pill = (label, parent, fn) => { const b = el('div', { className: 'pill', textContent: label }, parent); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); return b; };
  // Kartenknopf neben Kamera und Scheinwerfer
  const mapBtn = el('div', { id: 'mapBtn', className: 'pill' }, ui); mapBtn.innerHTML = '<svg viewBox="0 0 17 15"><path d="M1 3l5-2 5 2 5-2v11l-5 2-5-2-5 2z"/><path d="M6 1v11M11 3v11"/></svg><kbd>M</kbd>';
  mapBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); api.openMap(); });
  // Karte
  const mapEl = el('div', { id: 'k2map' }, ui), mapCv = el('canvas', { id: 'k2mapCv', width: 1024, height: 1024 }, mapEl), mapSide = el('div', { className: 'k2side' }, mapEl);
  const mapTabs = el('div', { className: 'k2row' }, mapSide), mapInfo = el('div', { className: 'k2info' }, mapSide), mapBtns = el('div', { className: 'k2row' }, mapSide);
  const sendBtn = pill('', mapBtns, () => sendCourse()), closeBtn = pill('', mapBtns, () => api.closeMap());
  const mg = mapCv.getContext('2d');
  // Teleskop
  const skyEl = el('div', { id: 'k2sky' }, ui), skyCv = el('canvas', { id: 'k2skyCv', width: 720, height: 720 }, skyEl), skySide = el('div', { className: 'k2side' }, skyEl);
  const skySl = el('input', { id: 'k2skySl', type: 'range', min: -180, max: 180, step: 1, value: 0 }, skySide), skyInfo = el('div', { className: 'k2info' }, skySide), skyBtns = el('div', { className: 'k2row' }, skySide);
  const noteBtn = pill('', skyBtns, () => noteCourse()), skyClose = pill('', skyBtns, () => api.closeSky());
  const sg = skyCv.getContext('2d');
  // am Sonartisch: Knopf zur alten Karte
  const tb = document.getElementById('tableBtns'); const tableMap = tb ? pill('', tb, () => api.openMap()) : null; if (tableMap) tableMap.style.display = 'none';
  const tx = (k, v) => ctx.t(k, v);
  const texts = () => { sendBtn.textContent = tx('map_send'); closeBtn.textContent = tx('map_close'); noteBtn.textContent = tx('sky_note'); skyClose.textContent = tx('map_close'); if (tableMap) tableMap.textContent = tx('map_open'); };

  // ---------- Karte: Zeichnen ----------
  const MAP = { open: false, sheet: 0, tgt: null, drag: false, base: [], job: null };
  const owned = () => (MS.done.includes('m8') ? 1 : 0) + (MS.done.includes('a1') || (MS.active === 'a1' && MS.stage === 'done') ? 2 : 0);
  const sheetsOwned = () => { const o = owned(); return o >= 3 ? [0, 1, 2] : o >= 1 ? [0] : []; };
  const W = 1024, toMap = (sh, x, z) => [W / 2 + (sh.cx - x) / sh.span * W, W / 2 - (z - sh.cz) / sh.span * W], toWorld = (sh, mx, my) => [sh.cx - (mx - W / 2) / W * sh.span, sh.cz - (my - W / 2) / W * sh.span];
  /** Pergament: warmer Grund, dunklere Ränder, Flecken, zwei Falzlinien */
  function parchment(g, seed) {
    const R = rnd(seed), gr = g.createRadialGradient(W / 2, W / 2, W * 0.2, W / 2, W / 2, W * 0.75); gr.addColorStop(0, '#e9d6a6'); gr.addColorStop(0.7, '#d6bb80'); gr.addColorStop(1, '#9e7a44'); g.fillStyle = gr; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${90 + R() * 40},${60 + R() * 30},${20 + R() * 20},${0.02 + R() * 0.05})`; g.beginPath(); g.arc(R() * W, R() * W, 4 + R() * 40, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(80,55,25,0.18)'; g.lineWidth = 3; for (const f of [0.5]) { g.beginPath(); g.moveTo(W * f, 0); g.lineTo(W * f + 6, W); g.stroke(); g.beginPath(); g.moveTo(0, W * f); g.lineTo(W, W * f - 5); g.stroke(); }
    g.strokeStyle = 'rgba(70,45,20,0.75)'; g.lineWidth = 6; g.strokeRect(22, 22, W - 44, W - 44); g.lineWidth = 1.5; g.strokeRect(34, 34, W - 68, W - 68);
  }
  /** Grund und Fels eines Blatts, zeilenweise (ein paar Zeilen pro Bild): Tiefe als Lasur, Fels schraffiert mit Tuschekante, Höhenlinien */
  function* drawSheet(i) {
    const sh = SHEETS[i], cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'); parchment(g, 11 + i);
    const N = 150, cell = W / N, H = new Float32Array((N + 1) * (N + 1)), Rk = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) { for (let k = 0; k <= N; k++) { const [x, z] = toWorld(sh, k * cell, j * cell); H[j * (N + 1) + k] = floorH(x, z); Rk[j * (N + 1) + k] = x < -360 ? rock2D(x, z) : 99; } if (j % 6 === 5) yield; }
    const at = (A, k, j) => A[clamp(j, 0, N) * (N + 1) + clamp(k, 0, N)];
    // Tiefe: je tiefer, desto dunkler und kühler die Lasur; der große Abgrund fast braun
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const h = at(H, k, j), d = clamp((-h - 40) / 420, 0, 1); g.fillStyle = `rgba(${70 - d * 30},${60 - d * 25},${40 - d * 10},${0.05 + d * 0.42})`; g.fillRect(k * cell, j * cell, cell + 0.6, cell + 0.6); }
    yield;
    // Höhenlinien alle 40 m als Punkte
    g.fillStyle = 'rgba(70,45,20,0.45)';
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const a = Math.floor(at(H, k, j) / 40), b = Math.floor(at(H, k + 1, j) / 40), c = Math.floor(at(H, k, j + 1) / 40); if (a !== b || a !== c) { g.beginPath(); g.arc(k * cell + cell / 2, j * cell + cell / 2, 1.3, 0, TAU); g.fill(); } }
    yield;
    // Fels: Schraffur (schräge Federstriche), dann eine unruhige Tuschekante
    const hatch = document.createElement('canvas'); hatch.width = hatch.height = W; const hg = hatch.getContext('2d'); hg.strokeStyle = 'rgba(55,35,15,0.8)'; hg.lineWidth = 1.6; const R = rnd(3 + i);
    for (let s = -W; s < W * 2; s += 7) { hg.beginPath(); hg.moveTo(s + R() * 2, 0); hg.lineTo(s - W * 0.6 + R() * 4, W); hg.stroke(); }
    const mask = document.createElement('canvas'); mask.width = mask.height = W; const mk = mask.getContext('2d'); mk.fillStyle = '#000';
    for (let j = 0; j <= N; j++) for (let k = 0; k <= N; k++) if (at(Rk, k, j) < 0.5) { mk.beginPath(); mk.arc(k * cell, j * cell, cell * 0.85, 0, TAU); mk.fill(); }
    hg.globalCompositeOperation = 'destination-in'; hg.drawImage(mask, 0, 0); g.globalAlpha = 0.85; g.drawImage(hatch, 0, 0); g.globalAlpha = 1;
    yield;
    g.fillStyle = 'rgba(45,28,12,0.9)';
    for (let j = 0; j <= N; j++) for (let k = 0; k <= N; k++) { const r = at(Rk, k, j); if (r < 0.5 && (at(Rk, k + 1, j) >= 0.5 || at(Rk, k - 1, j) >= 0.5 || at(Rk, k, j + 1) >= 0.5 || at(Rk, k, j - 1) >= 0.5)) { g.beginPath(); g.arc(k * cell + (R() - 0.5) * 2, j * cell + (R() - 0.5) * 2, 1.6 + R() * 1.2, 0, TAU); g.fill(); } }
    yield;
    decorate(g, sh, i);
    MAP.base[i] = cv;
  }
  /** Windrose, Maßstab, Titel, Route mit Kreuz und kleinen Zeichnungen */
  function decorate(g, sh, i) {
    const ink = 'rgba(55,32,12,0.92)'; g.strokeStyle = ink; g.fillStyle = ink;
    // Windrose oben rechts
    { const cx = W - 140, cy = 150, r = 74; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, r - 8, 0, TAU); g.stroke();
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 - PI / 2, l = k % 2 ? r * 0.55 : r * 0.95, w = k % 2 ? 7 : 11; g.beginPath(); g.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.lineTo(cx + Math.cos(a + PI / 2) * w, cy + Math.sin(a + PI / 2) * w); g.lineTo(cx, cy); g.closePath(); g.fill(); g.beginPath(); g.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.lineTo(cx + Math.cos(a - PI / 2) * w, cy + Math.sin(a - PI / 2) * w); g.lineTo(cx, cy); g.closePath(); g.stroke(); }
      const D = ctx.t('dirs'); g.font = 'italic bold 22px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(D[0], cx, cy - r - 16); g.fillText(D[4], cx, cy + r + 16); g.fillText(D[2], cx + r + 18, cy); g.fillText(D[6], cx - r - 18, cy); }
    // Maßstab unten links: 0 – 100 – 200 m
    { const px = 100 / sh.span * W, x0 = 70, y0 = W - 78; g.lineWidth = 2; for (let k = 0; k < 2; k++) { g.fillStyle = k ? 'rgba(240,225,190,0.9)' : ink; g.fillRect(x0 + k * px, y0, px, 9); g.strokeRect(x0 + k * px, y0, px, 9); } g.fillStyle = ink;
      g.font = 'italic 18px Georgia, serif'; g.textAlign = 'center'; for (let k = 0; k <= 2; k++) g.fillText(String(k * 100), x0 + k * px, y0 - 14); g.textAlign = 'left'; g.fillText('m', x0 + 2 * px + 12, y0 + 6); }
    // Titel in einer Kartusche oben links
    { const tt = ctx.t(sh.title); g.font = 'italic 30px Georgia, serif'; const w = g.measureText(tt).width + 60; g.fillStyle = 'rgba(236,220,180,0.85)'; g.fillRect(60, 56, w, 56); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(60, 56, w, 56); g.strokeRect(66, 62, w - 12, 44); g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tt, 90, 85); }
    // Route: gestrichelt, kleine Pfeilspitzen, am Ende das Kreuz
    { const P = sh.route.map(([x, z]) => toMap(sh, x, z)), path = () => { g.beginPath(); P.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(236,222,186,0.9)'; g.lineWidth = 13; path(); g.stroke();   // heller Saum, damit die Route über der Schraffur lesbar bleibt
      g.setLineDash([16, 11]); g.lineWidth = 4.5; g.strokeStyle = 'rgba(130,28,18,0.95)'; path(); g.stroke(); g.setLineDash([]);
      for (let k = 1; k < P.length - 1; k++) { g.beginPath(); g.arc(P[k][0], P[k][1], 4, 0, TAU); g.fillStyle = 'rgba(120,30,20,0.85)'; g.fill(); }
      const e = P[P.length - 1]; g.fillStyle = 'rgba(236,222,186,0.92)'; g.beginPath(); g.arc(e[0], e[1], 26, 0, TAU); g.fill(); g.strokeStyle = 'rgba(130,28,18,0.95)'; g.lineWidth = 6; g.beginPath(); g.moveTo(e[0] - 14, e[1] - 14); g.lineTo(e[0] + 14, e[1] + 14); g.moveTo(e[0] + 14, e[1] - 14); g.lineTo(e[0] - 14, e[1] + 14); g.stroke();
      g.fillStyle = ink; g.font = 'italic 24px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      const halo = (x, y, w, h) => { g.fillStyle = 'rgba(236,222,186,0.88)'; g.fillRect(x, y, w, h); g.fillStyle = ink; };
      if (sh.mark === 'pillar') { // kleine Zeichnung: liegende Säule
        const x = e[0] + 26, y = e[1] - 34; halo(x - 8, y - 12, 96, 70); g.lineWidth = 2; g.strokeStyle = ink; g.strokeRect(x, y, 56, 16); for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 11, y); g.lineTo(x + k * 11, y + 16); g.stroke(); } g.strokeRect(x + 58, y - 4, 12, 24); g.fillText(ctx.t('map_l_pillar'), x, y + 40); }
      else { const x = e[0] + 30, y = e[1] - 10; halo(x - 8, y - 66, 150, 96); g.lineWidth = 2; g.strokeStyle = ink; g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x + 6, y - 24); g.lineTo(x + 34, y - 24); g.lineTo(x + 40, y + 20); g.stroke(); g.beginPath(); g.arc(x + 20, y - 24, 16, PI, 0); g.stroke(); g.beginPath(); g.moveTo(x + 22, y - 36); g.lineTo(x + 36, y - 58); g.stroke(); g.fillText(ctx.t('map_l_dome'), x + 48, y); }
      const s0 = P[0]; halo(s0[0] + 8, s0[1] + 10, 92, 28); g.font = 'italic 20px Georgia, serif'; g.fillText(ctx.t(sh.key === 'a' ? 'map_l_start_a' : 'map_l_start_b'), s0[0] + 14, s0[1] + 24); }
    // Notiz am Rand
    g.font = 'italic 19px Georgia, serif'; g.fillStyle = 'rgba(55,32,12,0.8)'; g.textAlign = 'left'; const lines = String(ctx.t(sh.key === 'a' ? 'map_note_a' : 'map_note_b')).split('\n'); lines.forEach((l, k) => g.fillText(l, 70, W - 150 - (lines.length - 1 - k) * 24));
  }
  /** Sternenkarte: Himmelskreis mit vielen kleinen Sternen, das Sternbild kräftig, darunter die Kuppel mit dem Rohr */
  function drawStarSheet() {
    const cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'); parchment(g, 41); const ink = 'rgba(55,32,12,0.92)', R = rnd(9), cx = W / 2, cy = W * 0.44, r = W * 0.33;
    g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r - 10, 0, TAU); g.stroke();
    for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke(); }
    g.fillStyle = ink; for (let k = 0; k < 220; k++) { const a = R() * TAU, d = Math.sqrt(R()) * (r - 20); g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.8 + R() * 1.6, 0, TAU); g.fill(); }
    const sc = 7.5, pos = LH.stars.map(([da, alt]) => [cx + da * sc * 1.5, cy + r * 0.15 - (alt - 34) * sc]);
    g.lineWidth = 2.5; g.beginPath(); for (const [a, b] of LH.lines) { g.moveTo(pos[a][0], pos[a][1]); g.lineTo(pos[b][0], pos[b][1]); } g.stroke();
    LH.stars.forEach(([, , m], k) => { const [x, y] = pos[k], rr = 5 + m * 7; g.beginPath(); for (let q = 0; q < 10; q++) { const a = q / 10 * TAU - PI / 2, l = q % 2 ? rr * 0.42 : rr; g[q ? 'lineTo' : 'moveTo'](x + Math.cos(a) * l, y + Math.sin(a) * l); } g.closePath(); g.fill(); });
    g.font = 'italic 30px Georgia, serif'; g.textAlign = 'center'; g.fillText(ctx.t('map_l_lh'), cx, cy - r * 0.72);
    // unten: Kuppel mit Teleskop, gestrichelte Linie hinauf zum Sternbild
    { const x = cx, y = W * 0.86; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 60, PI, 0); g.stroke(); g.beginPath(); g.moveTo(x - 80, y); g.lineTo(x + 80, y); g.stroke(); g.beginPath(); g.moveTo(x + 4, y - 40); g.lineTo(x + 18, y - 120); g.stroke();
      g.setLineDash([10, 9]); g.beginPath(); g.moveTo(x + 18, y - 124); g.lineTo(pos[0][0], pos[0][1] + 30); g.stroke(); g.setLineDash([]); }
    g.font = 'italic 21px Georgia, serif'; g.textAlign = 'center'; String(ctx.t('map_note_c')).split('\n').forEach((l, k) => g.fillText(l, cx, W * 0.93 + k * 24 - 10));
    g.strokeStyle = 'rgba(70,45,20,0.75)'; g.lineWidth = 6; g.strokeRect(22, 22, W - 44, W - 44);
    MAP.base[2] = cv;
  }
  /** Bild der offenen Karte: Blatt, Boot als Bleistiftzeichen, gezogener Kurs mit Zirkel */
  function renderMap() {
    const sh = SHEETS[MAP.sheet]; mg.clearRect(0, 0, W, W);
    if (!MAP.base[MAP.sheet]) { mg.fillStyle = '#d9c08a'; mg.fillRect(0, 0, W, W); mg.fillStyle = 'rgba(60,40,15,0.8)'; mg.font = 'italic 34px Georgia, serif'; mg.textAlign = 'center'; mg.fillText(ctx.t('map_drawing'), W / 2, W / 2); return; }
    mg.drawImage(MAP.base[MAP.sheet], 0, 0); if (sh.stars) return;
    // das Boot: kleiner Bleistiftumriss in Fahrtrichtung; liegt es außerhalb des Blatts, zeigt ein Pfeil am Rand dorthin
    const [bx, by] = toMap(sh, S.x, S.z), inside = bx > 40 && bx < W - 40 && by > 40 && by < W - 40, hx = -Math.sin(S.h), hy = -Math.cos(S.h);
    mg.strokeStyle = 'rgba(40,40,45,0.95)'; mg.fillStyle = 'rgba(40,40,45,0.25)'; mg.lineWidth = 2.5;
    if (inside) { mg.fillStyle = 'rgba(236,222,186,0.85)'; mg.beginPath(); mg.arc(bx, by, 24, 0, TAU); mg.fill(); mg.fillStyle = 'rgba(40,40,45,0.25)'; const px = -hy, py = hx; mg.beginPath(); mg.moveTo(bx + hx * 18, by + hy * 18); mg.lineTo(bx - hx * 12 + px * 8, by - hy * 12 + py * 8); mg.lineTo(bx - hx * 8, by - hy * 8); mg.lineTo(bx - hx * 12 - px * 8, by - hy * 12 - py * 8); mg.closePath(); mg.fill(); mg.stroke();
      mg.font = 'italic 18px Georgia, serif'; mg.fillStyle = 'rgba(40,40,45,0.9)'; mg.textAlign = 'left'; mg.fillText(ctx.t('map_boat'), bx + 16, by + 26); }
    else { const dx = bx - W / 2, dy = by - W / 2, k = Math.min((W / 2 - 50) / Math.abs(dx || 1e-6), (W / 2 - 50) / Math.abs(dy || 1e-6)), ex = W / 2 + dx * k, ey = W / 2 + dy * k, a = Math.atan2(dy, dx);
      mg.beginPath(); mg.moveTo(ex + Math.cos(a) * 20, ey + Math.sin(a) * 20); mg.lineTo(ex + Math.cos(a + 2.5) * 16, ey + Math.sin(a + 2.5) * 16); mg.lineTo(ex + Math.cos(a - 2.5) * 16, ey + Math.sin(a - 2.5) * 16); mg.closePath(); mg.fill(); mg.stroke(); }
    // Kurs im Sonar (schon übertragen): feiner Bleistiftkreis
    if (ctx.nav.course) { const [cx2, cy2] = toMap(sh, ctx.nav.course.x, ctx.nav.course.z); mg.setLineDash([4, 6]); mg.lineWidth = 1.5; mg.beginPath(); mg.arc(cx2, cy2, 12, 0, TAU); mg.stroke(); mg.setLineDash([]); }
    // gezogener Kurs: Bleistiftlinie vom Boot, Zirkel mit zwei Spitzen, Gradzahl und Entfernung
    if (MAP.tgt) { const [tx2, ty2] = toMap(sh, MAP.tgt.x, MAP.tgt.z); mg.strokeStyle = 'rgba(35,35,40,0.9)'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(bx, by); mg.lineTo(tx2, ty2); mg.stroke();
      const mx = (bx + tx2) / 2, my = (by + ty2) / 2, nx = -(ty2 - by), ny = tx2 - bx, nl = Math.hypot(nx, ny) || 1, hk = Math.min(90, nl * 0.35);
      mg.strokeStyle = 'rgba(150,115,60,0.95)'; mg.lineWidth = 4; mg.beginPath(); mg.moveTo(bx, by); mg.lineTo(mx + nx / nl * hk, my + ny / nl * hk); mg.lineTo(tx2, ty2); mg.stroke();
      mg.fillStyle = 'rgba(150,115,60,1)'; mg.beginPath(); mg.arc(mx + nx / nl * hk, my + ny / nl * hk, 7, 0, TAU); mg.fill();
      mg.fillStyle = 'rgba(35,35,40,0.95)'; mg.beginPath(); mg.arc(tx2, ty2, 5, 0, TAU); mg.fill(); }
  }
  function mapInfoText() {
    const sh = SHEETS[MAP.sheet]; if (sh.stars) return ctx.t('map_info_c');
    if (!MAP.tgt) return ctx.t(MS.active === 'a1' || MS.active === 'a2' ? 'map_info_hint' : 'map_info_hint2');
    const d = Math.hypot(MAP.tgt.x - S.x, MAP.tgt.z - S.z), b = bearing(S.x, S.z, MAP.tgt.x, MAP.tgt.z);
    return ctx.t('map_info', { b: String(Math.round(b)).padStart(3, '0'), dir: ctx.t('dirs')[Math.round(b / 45) % 8], d: Math.round(d / 5) * 5 });
  }
  function fillTabs() { mapTabs.innerHTML = ''; for (const k of sheetsOwned()) { const b = pill(ctx.t(SHEETS[k].title), mapTabs, () => { MAP.sheet = k; MAP.tgt = null; fillTabs(); }); if (k === MAP.sheet) b.classList.add('sel'); } }
  const mapXY = (e) => { const r = mapCv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * W]; };
  mapCv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (SHEETS[MAP.sheet].stars) return; MAP.drag = true; try { mapCv.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } const [mx, my] = mapXY(e), [x, z] = toWorld(SHEETS[MAP.sheet], mx, my); MAP.tgt = { x, z }; });
  mapCv.addEventListener('pointermove', (e) => { if (!MAP.drag) return; const [mx, my] = mapXY(e), [x, z] = toWorld(SHEETS[MAP.sheet], clamp(mx, 30, W - 30), clamp(my, 30, W - 30)); MAP.tgt = { x, z }; });
  const endDrag = () => { MAP.drag = false; }; mapCv.addEventListener('pointerup', endDrag); mapCv.addEventListener('pointercancel', endDrag);
  function sendCourse() { if (!MAP.tgt) return; ctx.setCourse(MAP.tgt.x, MAP.tgt.z); ctx.audio.click(0.8); const b = bearing(S.x, S.z, MAP.tgt.x, MAP.tgt.z); ctx.note(ctx.t('map_sent', { b: String(Math.round(b)).padStart(3, '0') })); MAP.tgt = null; api.closeMap(); }

  // ---------- Teleskop: Sternenhimmel ----------
  const SKY = { open: false, az: 0, drag: null, keys: { l: false, r: false }, found: 0, done: false };
  const skyStars = (() => { const R = rnd(123), out = []; for (let i = 0; i < 1400; i++) { const az = R() * 360, alt = 8 + Math.asin(R()) / (PI / 2) * 74, m = Math.pow(R(), 3.2); out.push([az, alt, m, R() * TAU]); } return out; })();
  function renderSky(time) {
    const Wc = 720, c = Wc / 2, F = 46, k = Wc / F;   // Sichtfeld 46°: Mitte bei 34° Höhe
    const gr = sg.createRadialGradient(c, c * 1.4, 40, c, c, Wc * 0.75); gr.addColorStop(0, '#0c1830'); gr.addColorStop(1, '#02050d'); sg.fillStyle = gr; sg.fillRect(0, 0, Wc, Wc);
    const P = (az, alt) => [c + wrapD(az - SKY.az) * k, c - (alt - 34) * k];
    // Milchstraße: schwaches Band
    for (let a = -30; a <= 30; a += 2) { const [x, y] = P(SKY.az + a, 34 + Math.sin((SKY.az + a) * D2R * 2) * 14); const g2 = sg.createRadialGradient(x, y, 0, x, y, 90); g2.addColorStop(0, 'rgba(120,140,190,0.035)'); g2.addColorStop(1, 'rgba(120,140,190,0)'); sg.fillStyle = g2; sg.fillRect(x - 90, y - 90, 180, 180); }
    for (const [az, alt, m, ph] of skyStars) { const [x, y] = P(az, alt); if (x < -5 || x > Wc + 5 || y < -5 || y > Wc + 5) continue; const tw = 0.75 + 0.25 * Math.sin(time * 3 + ph); sg.fillStyle = `rgba(225,232,255,${(0.25 + m * 0.6) * tw})`; sg.beginPath(); sg.arc(x, y, 0.6 + m * 1.6, 0, TAU); sg.fill(); }
    // das Sternbild: deutlich heller, leicht bläulich, mit Schein
    const off = Math.abs(wrapD(LH_AZ - SKY.az)); SKY.found = off < 5 ? Math.min(1, SKY.found + 0.04) : Math.max(0, SKY.found - 0.06);
    const pts = LH.stars.map(([da, alt]) => P(LH_AZ + da, alt));
    if (SKY.found > 0) { sg.strokeStyle = `rgba(190,220,255,${0.55 * SKY.found})`; sg.lineWidth = 1.6; sg.beginPath(); for (const [a, b] of LH.lines) { sg.moveTo(pts[a][0], pts[a][1]); sg.lineTo(pts[b][0], pts[b][1]); } sg.stroke(); }
    LH.stars.forEach(([, , m], i) => { const [x, y] = pts[i]; if (x < -40 || x > Wc + 40) return; const tw = 0.85 + 0.15 * Math.sin(time * 2.3 + i), rr = 3 + m * 4.5; const g2 = sg.createRadialGradient(x, y, 0, x, y, rr * 5); g2.addColorStop(0, `rgba(210,230,255,${0.75 * tw})`); g2.addColorStop(0.25, `rgba(160,200,255,${0.25 * tw})`); g2.addColorStop(1, 'rgba(160,200,255,0)'); sg.fillStyle = g2; sg.fillRect(x - rr * 5, y - rr * 5, rr * 10, rr * 10); sg.fillStyle = '#f4f8ff'; sg.beginPath(); sg.arc(x, y, rr * 0.55, 0, TAU); sg.fill(); });
    // Fadenkreuz und Kompassring des Okulars
    sg.strokeStyle = 'rgba(255,220,160,0.35)'; sg.lineWidth = 1; sg.beginPath(); sg.moveTo(c, c - 40); sg.lineTo(c, c + 40); sg.moveTo(c - 40, c); sg.lineTo(c + 40, c); sg.stroke();
    // Kompassring unten im Okular (innerhalb des runden Ausschnitts): Striche alle 5°, Himmelsrichtungen alle 45°
    const y0 = Wc * 0.8, y1 = Wc * 0.93; sg.fillStyle = 'rgba(30,20,8,0.82)'; sg.fillRect(0, y0, Wc, y1 - y0); sg.strokeStyle = 'rgba(255,220,160,0.8)'; sg.fillStyle = 'rgba(255,220,160,0.95)'; sg.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    for (let d = -40; d <= 40; d += 5) { const a = Math.round((SKY.az + d) / 5) * 5, x = c + wrapD(a - SKY.az) * k * 0.4; if (Math.abs(x - c) > Wc * 0.3) continue; const big = ((a % 45) + 45) % 45 === 0; sg.beginPath(); sg.moveTo(x, y0); sg.lineTo(x, y0 + (big ? 16 : 8)); sg.stroke(); if (big) { const D = ctx.t('dirs'); sg.fillText(D[Math.round((((a % 360) + 360) % 360) / 45) % 8], x, y0 + 36); } }
    sg.beginPath(); sg.moveTo(c, y0); sg.lineTo(c - 8, y0 - 12); sg.lineTo(c + 8, y0 - 12); sg.closePath(); sg.fill();
  }
  function skyInfoText() { const a = ((SKY.az % 360) + 360) % 360; return ctx.t('sky_info', { b: String(Math.round(a)).padStart(3, '0'), dir: ctx.t('dirs')[Math.round(a / 45) % 8] }) + '\n' + ctx.t(SKY.found > 0.6 ? 'sky_found' : 'sky_tip'); }
  skyCv.addEventListener('pointerdown', (e) => { e.preventDefault(); SKY.drag = { x: e.clientX, az: SKY.az }; try { skyCv.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } });
  skyCv.addEventListener('pointermove', (e) => { if (!SKY.drag) return; const r = skyCv.getBoundingClientRect(); SKY.az = SKY.drag.az - (e.clientX - SKY.drag.x) / r.width * 46; });
  const endSky = () => { SKY.drag = null; }; skyCv.addEventListener('pointerup', endSky); skyCv.addEventListener('pointercancel', endSky);
  skySl.addEventListener('input', () => { SKY.az = +skySl.value; });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyA' || e.code === 'ArrowLeft') SKY.keys.l = false; if (e.code === 'KeyD' || e.code === 'ArrowRight') SKY.keys.r = false; });
  function noteCourse() { if (SKY.found < 0.6 || !(MS.active === 'a2' && MS.stage === 'stars')) return; ctx.setCourse(CITY.x, CITY.z); c2.city = true; ctx.audio.page ? ctx.audio.page() : ctx.audio.click(0.8);
    setStage('lens'); setTimeout(() => { api.closeSky(); ctx.banner(ctx.t('a2_course_h'), ctx.t('a2_course')); }, 900); setTimeout(() => ctx.banner(ctx.t('a2_lens_h'), ctx.t('a2_lens')), 7500); }

  // ---------- Ablauf ----------
  const active = (id) => MS.active === id, stage = () => MS.stage;
  const setStage = (s, bh, bt) => { MS.stage = s; ctx.sync(); if (bh) ctx.banner(ctx.t(bh), ctx.t(bt)); ctx.save(); };
  const dH = (p) => Math.hypot(p.x - S.x, p.z - S.z);
  const diverAt = (p, r, dy) => { const D = ctx.diver; return ctx.V.mode === 'dive' && Math.hypot(D.x - p.x, D.z - p.z) < r && Math.abs(D.y - p.y) < dy; };
  const nearPillarBoat = () => { let best = 1e9; for (const s of [-12, -7, -2, 3, 7]) { const p = pAt(s); best = Math.min(best, Math.hypot(p.x - S.x, p.z - S.z)); } return best < 16 && S.y - PILLAR.y < 26; };
  const nearPillarDiver = () => { if (ctx.V.mode !== 'dive') return false; const D = ctx.diver; for (const s of [-12, -9, -6, -3, 0, 3, 6]) { const p = pAt(s); if (Math.hypot(p.x - D.x, p.z - D.z) < 5) return true; } return false; };
  const atEye = () => { if (ctx.V.mode !== 'dive') return false; const D = ctx.diver; return Math.hypot(D.x - PODIUM.x, D.z - PODIUM.z) < 2.2 && D.y > PODIUM.y + 0.6 && D.y < PODIUM.y + 4; };
  function hideLens(v) { const o = ctx.world.obs; if (!o) return; o.traverse((m) => { const u = m.isMesh && m.material && m.material.uniforms && m.material.uniforms.uKind; if (u && u.value === 13) m.visible = v; }); }
  function takePillar() { if (!active('a1') || stage() !== 'find') return; ctx.audio.hatch(); MS.stage = 'done'; ctx.addLog({ kind: 'find', id: 'a1', dist: Math.round(Math.hypot(PILLAR.x, PILLAR.z) / 10) * 10, dir: ctx.dir8(PILLAR.x, PILLAR.z) });
    ctx.banner(ctx.t('a1_found_h'), ctx.t('a1_found')); setTimeout(() => ctx.finish('a1'), 6000); }
  function takeLens() { if (!active('a2') || stage() !== 'lens') return; ctx.audio.hatch(); c2.lens = true; hideLens(false); ctx.addLog({ kind: 'find', id: 'a2', dist: Math.round(Math.hypot(OBSV.x, OBSV.z) / 10) * 10, dir: ctx.dir8(OBSV.x, OBSV.z) });
    setStage('back'); setTimeout(() => ctx.note(ctx.t('a2_back')), 900); }

  const api = {
    spheres,
    start(id) { MS.stage = 'find'; if (id === 'a2') { c2.lens = false; c2.city = false; hideLens(true); } },
    reset(id) { api.closeMap(); api.closeSky(); if (id === 'a2') { c2.lens = false; c2.city = false; hideLens(true); } },
    /** das Sonar zeigt in diesem Kapitel kein Ziel: man navigiert mit der Karte */
    target: () => null,
    act() { if (active('a1') && stage() === 'find' && nearPillarBoat()) return 'c2_pillar'; return null; },
    doAct() { if (api.act() === 'c2_pillar') takePillar(); },
    /** Handlung zu Fuß (im Anzug) */
    diveAct() { if (active('a1') && stage() === 'find' && nearPillarDiver()) return 'c2_pillar'; if (active('a2') && atEye()) { if (stage() === 'find' || stage() === 'enter' || stage() === 'stars') return 'c2_scope'; if (stage() === 'lens') return 'c2_lens'; } return null; },
    doDiveAct() { const a = api.diveAct(); if (a === 'c2_pillar') takePillar(); else if (a === 'c2_scope') { if (stage() !== 'stars') setStage('stars'); api.openSky(); } else if (a === 'c2_lens') takeLens(); },
    photoTarget: () => null, photoTaken: () => false, set see(v) { /* kein Periskop in diesem Kapitel */ }, peri() {}, periOk: () => false, levLeave() {},
    hasMap: () => sheetsOwned().length > 0,
    openMap(k) { if (!api.hasMap() || SKY.open) return; const own = sheetsOwned(); MAP.sheet = k != null && own.includes(k) ? k : own.includes(1) ? 1 : 0;
      MAP.tgt = null; MAP.open = true; texts(); fillTabs(); mapEl.classList.add('open'); ctx.unlock(); ctx.audio.click(0.5); },
    closeMap(esc) { if (!MAP.open) return; MAP.open = false; MAP.drag = false; mapEl.classList.remove('open'); if (!esc) ctx.lock(); },
    openSky() { if (SKY.open) return; SKY.open = true; SKY.found = 0; SKY.az = ((LH_AZ + 150 + 360) % 360); skySl.value = String(Math.round(wrapD(SKY.az))); texts(); skyEl.classList.add('open'); ctx.unlock(); ctx.audio.click(0.6); },
    closeSky(esc) { if (!SKY.open) return; SKY.open = false; SKY.drag = null; SKY.keys.l = SKY.keys.r = false; skyEl.classList.remove('open'); if (!esc) ctx.lock(); },
    overlayOpen: () => MAP.open || SKY.open,
    /** Tasten, solange Karte oder Teleskop offen sind; M öffnet die Karte. true = erledigt */
    overlayKey(e) {
      if (MAP.open) { if (e.code === 'Escape' || e.code === 'KeyM') { api.closeMap(e.code === 'Escape'); return true; } if (e.code === 'Enter') { sendCourse(); return true; } return /^(Key|Arrow|Space)/.test(e.code); }
      if (SKY.open) { if (e.code === 'Escape' || e.code === 'KeyF') { api.closeSky(e.code === 'Escape'); return true; } if (e.code === 'KeyA' || e.code === 'ArrowLeft') SKY.keys.l = true; if (e.code === 'KeyD' || e.code === 'ArrowRight') SKY.keys.r = true; if (e.code === 'Enter' || e.code === 'Space') noteCourse(); return true; }
      if (e.code === 'KeyM' && api.hasMap() && ctx.started()) { api.openMap(); return true; }
      return false;
    },
    spot(k) { const p = pAt(-2, 18); return { pillar: [p.x, PILLAR.y + 8, p.z], obs: [OBSV.x + 70, OBSV.top + 6, OBSV.z + 40], door: [OBSV.x - 22, OBSV.top + 3, OBSV.z + 2.5], city: [CITY.x + 20, -60, CITY.z - 160], stele: [STELES[0].x + 20, STELES[0].y + 5, STELES[0].z - 30] }[k]; },
    look(k) { return { pillar: PILLAR, obs: OBSV, door: OBSV, city: CITY, stele: STELES[0] }[k]; },
    eye: PODIUM,
    dev: { steles: STELES, pAt, caps, stage: (s) => setStage(s), sky: () => api.openSky(), lensBack: () => { if (active('a2')) { c2.city = true; ctx.setCourse(CITY.x, CITY.z); setStage('lens'); } } },
    texts,
  };

  let tableT = 0;
  api.update = (dt, time) => {
    // Kartenknopf: neben Kamera, Scheinwerfer und Periskop; im Boot, draußen und beim Gehen in der Kabine
    { const show = api.hasMap() && ctx.uiOk(); mapBtn.style.display = show ? 'block' : 'none';
      if (show) { let x = 12; for (const id of ['camBtn', 'lampBtn', 'periBtn']) { const b = document.getElementById(id); if (b && b.offsetWidth) x = Math.max(x, b.offsetLeft + b.offsetWidth + 8); } mapBtn.style.left = x + 'px'; } }
    if (tableMap && (tableT -= dt) < 0) { tableT = 0.5; tableMap.style.display = api.hasMap() ? 'inline-block' : 'none'; }
    // offene Karte: fehlende Blätter zeichnen (ein paar Zeilen pro Bild), dann das Bild mit Boot und Kurs
    if (MAP.open) {
      if (!MAP.base[MAP.sheet]) { if (SHEETS[MAP.sheet].stars) drawStarSheet(); else { if (!MAP.job || MAP.job.i !== MAP.sheet) MAP.job = { i: MAP.sheet, g: drawSheet(MAP.sheet) }; const t0 = performance.now(); while (performance.now() - t0 < 12) { if (MAP.job.g.next().done) { MAP.job = null; break; } } } }
      renderMap(); mapInfo.textContent = mapInfoText(); sendBtn.classList.toggle('off', !MAP.tgt); sendBtn.style.display = SHEETS[MAP.sheet].stars ? 'none' : 'inline-block';
    }
    if (SKY.open) { SKY.az += ((SKY.keys.r ? 1 : 0) - (SKY.keys.l ? 1 : 0)) * 32 * dt; renderSky(time); skyInfo.textContent = skyInfoText(); noteBtn.style.display = SKY.found > 0.6 && active('a2') && stage() === 'stars' ? 'inline-block' : 'none';
      if (Math.abs(wrapD(+skySl.value - SKY.az)) > 0.6) skySl.value = String(Math.round(wrapD(SKY.az))); }
    // Säule: Leuchten der Platte, Licht, Kugeln für das Boot
    spheres.length = 0; const dp = dH(PILLAR);
    pillarGroup.visible = dp < 400; if (pillarGroup.userData.glow) pillarGroup.userData.glow.material.uniforms.uK.value = active('a1') ? 1.0 : 0.45;
    if (dp < 60) { for (const c of caps) { const n = Math.max(1, Math.round(Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]) / (c.r * 1.2))); for (let k = 0; k <= n; k++) { const f = k / n; spheres.push({ x: c.a[0] + (c.b[0] - c.a[0]) * f, y: c.a[1] + (c.b[1] - c.a[1]) * f, z: c.a[2] + (c.b[2] - c.a[2]) * f, r: c.r }); } } }
    // Runensteine: leuchten nur im Kegel des Scheinwerfers, wenn die Linse davor sitzt
    const on = c2.lens && ctx.flood(), lp = U.uLampPos.value, ld = U.uLampDir.value; let anyNear = false;
    for (const s of STELES) { const dx = s.x - lp.x, dy = s.y + 1.1 - lp.y, dz = s.z - lp.z, d = Math.hypot(dx, dy, dz), cone = on && d < 120 ? smooth(0.86, 0.96, (dx * ld.x + dy * ld.y + dz * ld.z) / (d || 1)) * (1 - smooth(80, 120, d)) : 0;
      s.k += (cone - s.k) * Math.min(1, dt * (cone > s.k ? 3 : 0.6)); s.mesh.material.uniforms.uK.value = s.k * 2.6; s.light.power = s.k * 2.2; if (d < 140) anyNear = true;
      if (dH(s) < 40) spheres.push({ x: s.x, y: s.y + 0.6, z: s.z, r: 0.75 }, { x: s.x, y: s.y + 1.7, z: s.z, r: 0.65 }); }
    // Lichter: Säule in der Nähe, leuchtende Runensteine
    { const ex = ctx.world.extra || [], want = []; if (dp < 160) want.push(pillarLight); for (const s of STELES) if (s.k > 0.05) want.push(s.light);
      const mine = [pillarLight, ...STELES.map((s) => s.light)], cur = ex.filter((g) => mine.includes(g)); if (cur.length !== want.length || want.some((g) => !cur.includes(g))) ctx.world.setExtra(ex.filter((g) => !mine.includes(g)).concat(want)); }
    steleGroup.visible = anyNear || dH(CITY) < 900;
    // Linse: nach der Mission bleibt sie aus dem Okular verschwunden
    if (ctx.world.obs && !ctx.world.obs.userData.k2) { ctx.world.obs.userData.k2 = true; hideLens(!(c2.lens || MS.done.includes('a2'))); }
    // Stufen
    if (active('a2')) { const s = stage();
      if (s === 'find' && Math.hypot(S.x - OBSV.x, S.z - OBSV.z) < 110) setStage('enter', 'a2_near_h', 'a2_near');
      if (s === 'back' && ctx.V.mode !== 'dive') { MS.stage = 'done'; setTimeout(() => ctx.finish('a2'), 600); } }
    // Ankunft im Becken der späteren Stadt
    if (MS.done.includes('a2') && !c2.cityseen && dH(CITY) < CITY.r - 20 && ctx.V.mode !== 'dive') { c2.cityseen = true; ctx.addLog({ kind: 'find', id: 'a3', dist: Math.round(Math.hypot(CITY.x, CITY.z) / 10) * 10, dir: ctx.dir8(CITY.x, CITY.z) }); ctx.banner(ctx.t('a3_h'), ctx.t('a3')); ctx.save(); }
  };
  texts();
  return api;
}
