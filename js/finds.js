// finds.js – kleine Fundorte im Startgebiet: sechs Stellen mit Tonscherben (an zwei davon liegt auch eine Kassette), ein kleines Wrack
// mit einer Schatzkarte, die Schatzkiste, zu der die Karte führt, und eine Ananas. Draußen stehen die Modelle am Meeresboden;
// was man mitnimmt, steht danach in der Kabine im unteren Regal links (das Gefäß setzt sich Scherbe für Scherbe zusammen).
import { T, Geo, glowTexture, noise } from './util.js';
import { U, uni, COMMON } from './gfx.js';
import { floorH } from './terrain.js';
import { B } from './props.js';
import { box, tube, lathe } from './build.js';

const PI = Math.PI;
/** Fundorte. kind: shard / skiff / chest / pine. tape: Kassette, die neben den Scherben liegt. after: erst auf dem Sonar, wenn man das hat */
export const FINDS = [
  { id: 's0', kind: 'shard', x: -70, z: -150, yaw: 0.4 },
  { id: 's1', kind: 'shard', x: 40, z: -320, yaw: 2.1 },
  { id: 's2', kind: 'shard', x: 200, z: 200, yaw: 1.3, tape: 8 },
  { id: 's3', kind: 'shard', x: -210, z: 150, yaw: 4.0 },
  { id: 's4', kind: 'shard', x: -470, z: 320, yaw: 5.2, tape: 9 },
  { id: 's5', kind: 'shard', x: -320, z: 620, yaw: 3.1 },
  { id: 'w', kind: 'skiff', x: -420, z: 160, yaw: 0.9 },
  { id: 'c', kind: 'chest', x: -480, z: 670, yaw: 2.5, after: 'w' },
  { id: 'a', kind: 'pine', x: -470, z: 540, yaw: 0.3 },
];
export const SHARDS = FINDS.filter((f) => f.kind === 'shard');
/** got[id] = mitgenommen (wird mit dem Spielstand gespeichert) */
export const FD = { got: {} };
export const shardCount = () => SHARDS.filter((f) => FD.got[f.id]).length;
/** Fundorte für Sonar und Logbuch; die Kiste erst, wenn man die Karte hat */
export function findPois() {
  const out = []; for (const f of FINDS) { if (f.after && !FD.got[f.after]) continue; if (!f.poi) f.poi = { x: f.x, y: floorH(f.x, f.z), z: f.z, kind: f.kind, find: true, disc: f.kind === 'skiff' ? 34 : 26 }; out.push(f.poi); }
  return out;
}

// ---------- Baukasten mit Farbe je Ecke (sonst wie bei den großen Fundstücken). aTag: 0 matt, 1 Gold, 2 Messing, 3 Blätter ----------
class FB extends B {
  constructor() { super(); this.cl = []; this.col = [1, 1, 1]; this.colFn = null; }
  v(x, y, z, nx, ny, nz, tag, ao = 1) { const c = this.colFn ? this.colFn(x, y, z) : this.col; this.cl.push(c[0], c[1], c[2]); return super.v(x, y, z, nx, ny, nz, tag, ao); }
  build() { const g = super.build(); g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(this.cl), 3)); return g; }
}
let MAT = null;
function findMaterial() {
  if (MAT) return MAT;
  MAT = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide,
    vertexShader: `attribute float aO, aTag; attribute vec3 aCol; varying vec3 vW, vN, vC; varying float vO, vT;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vO = aO; vT = aTag; vC = aCol; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `precision highp float; ${COMMON} varying vec3 vW, vN, vC; varying float vO, vT;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N;
        float tag = floor(vT + 0.5), fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float n1 = texture2D(uNoise, vW.xz * 0.9 + vW.y * 0.3).r, n2 = texture2D(uNoise, vW.xy * 2.7 + vW.z * 0.5).g;
        vec3 base = vC * (0.85 + 0.3 * n1); float spec = 0.06, emit = 0.0;
        if (tag > 0.5 && tag < 1.5) { spec = 0.25; emit = 0.55; }        // Gold: leuchtet ein wenig von selbst, damit es im blauen Wasser golden bleibt
        else if (tag > 1.5 && tag < 2.5) { base = mix(base, vec3(0.22, 0.46, 0.38), smoothstep(0.5, 0.75, n2) * 0.7); spec = 0.5; }   // Messing mit Grünspan
        else if (tag < 0.5) base = mix(base, vec3(0.2, 0.3, 0.26) * (0.8 + 0.4 * n2), smoothstep(0.55, 0.9, N.y) * smoothstep(0.55, 0.75, n2) * 0.45);   // oben etwas Bewuchs
        float ao = vO;
        vec3 lit = shade(base * ao, N, vW) * 1.3 + base * ao * (0.1 + emit);
        lit += waterCol(reflect(-V, N)) * fr * (0.25 + spec) * ao;
        gl_FragColor = vec4(fog(lit, vW), 1.0);
      }` });
  return MAT;
}

// ---------- die Modelle (lokal um 0, dann an den Ort gesetzt) ----------
const TERRA = [0.6, 0.29, 0.15], PAINT = [0.07, 0.05, 0.04], INNER = [0.5, 0.3, 0.2];
/** Quader um c mit Größe s, gedreht um y */
function fbox(b, c, s, yaw = 0, tag = 0) {
  const st = b.c, h = [s[0] / 2, s[1] / 2, s[2] / 2];
  for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
    const q = []; for (const [a, bb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(b.v((n[0] + u[0] * a + v[0] * bb) * h[0], (n[1] + u[1] * a + v[1] * bb) * h[1], (n[2] + u[2] * a + v[2] * bb) * h[2], n[0], n[1], n[2], tag));
    b.tri(q[0], q[1], q[2]); b.tri(q[0], q[2], q[3]); }
  b.place(st, c[0], c[1], c[2], yaw);
}
/** gewölbte Scherbe: unregelmäßiger Umriss auf einem Zylinder (Radius R), mit Dicke; Außenseite bemalt */
function shard(b, s, seed) {
  const R = 1.6 * s, th = 0.06 * s, n = 7, rad = [], st = b.c;
  for (let i = 0; i < n; i++) rad.push(s * (0.55 + 0.45 * noise(seed * 3.1 + i * 1.7, seed)));
  const P = (u, v, d) => { const a = u / R, r = R - d; return [Math.sin(a) * r, v, Math.cos(a) * r - R]; }, Nn = (u) => [Math.sin(u / R), 0, Math.cos(u / R)];
  const paint = (u, v) => { const band = Math.abs(Math.sin(v / s * 5.0 + seed)) > 0.86, wave = Math.abs(v / s - 0.25 + 0.08 * Math.sin(u / s * 9 + seed)) < 0.05; return band || wave ? PAINT : TERRA; };
  const ring = (k) => { const out = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, r = rad[i] * k; out.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]); } return out; };
  const L = [ring(0), ring(0.34), ring(0.67), ring(1)];
  for (const [d, nsg, outer] of [[0, 1, true], [th, -1, false]]) {   // außen bemalt, innen schlicht
    const idx = L.map((rg, k) => rg.map(([u, v], i) => { if (k === 0 && i > 0) return -1; const p = P(u, v, d), nn = Nn(u); b.col = outer ? paint(u, v) : INNER; return b.v(p[0], p[1], p[2], nn[0] * nsg, 0, nn[2] * nsg, 0); }));
    const c0 = idx[0][0];
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k === 0 ? c0 : idx[k][i], bb = k === 0 ? c0 : idx[k][j], c = idx[k + 1][i], d2 = idx[k + 1][j]; if (k === 0) b.tri(c0, c, d2); else { b.tri(a, c, bb); b.tri(bb, c, d2); } }
  }
  b.col = INNER; const rg = L[3];   // Bruchkante
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p0 = P(rg[i][0], rg[i][1], 0), p1 = P(rg[j][0], rg[j][1], 0), p2 = P(rg[j][0], rg[j][1], th), p3 = P(rg[i][0], rg[i][1], th), ex = (rg[i][0] + rg[j][0]) / 2, ey = (rg[i][1] + rg[j][1]) / 2, l = Math.hypot(ex, ey) || 1;
    const q = [p0, p1, p2, p3].map((p) => b.v(p[0], p[1], p[2], ex / l, ey / l, 0, 0)); b.tri(q[0], q[1], q[2]); b.tri(q[0], q[2], q[3]); }
  return st;
}
/** Kassette in einer kleinen Blechdose */
function cassette(b) { b.col = [0.42, 0.44, 0.42]; b.blob(0, 0.06, 0, 0.16, 0.06, 0.11, 1, 2, 0.04, 2); b.col = [0.15, 0.12, 0.1]; b.blob(0.03, 0.14, 0, 0.12, 0.025, 0.085, 1, 0, 0.02, 3); }
/** Schatzkiste: Holz mit Eisenbändern, Deckel offen; darin Münzen und Goldbarren. Gibt Start der Ecken des einen Barrens zurück, den man nimmt */
function chest(b) {
  const W = 1.3, D = 0.8, H = 0.62, WOOD2 = [0.32, 0.2, 0.11], IRON = [0.2, 0.17, 0.15];
  const bx = (c, s, col, tag = 0) => { b.col = col; fbox(b, c, s, 0, tag); };
  b.col = WOOD2; { const st = b.c; b.lathe(0, 0, 0, [[0, 0.71], [1, 0.71]], 4, 0); b.place(st, 0, 0, 0, PI / 4); scaleTo(b, st, [0, 0, 0], [W, H, D]); }   // Kasten: oben offen
  bx([0, 0.04, 0], [W - 0.04, 0.04, D - 0.04], WOOD2); bx([0, 0.02, 0], [W + 0.04, 0.04, D + 0.04], IRON);
  for (const x of [-0.42, 0.42]) bx([x, H / 2, 0], [0.07, H + 0.02, D + 0.03], IRON);
  b.col = [0.88, 0.66, 0.22]; for (let i = 0; i < 18; i++) { const st = b.c; b.lathe(0, 0, 0, [[0, 0.07], [0.02, 0.07], [0.02, 0]], 8, 1); b.place(st, -0.5 + (i % 6) * 0.2 + (i % 2) * 0.04, H - 0.02 + Math.floor(i / 6) * 0.015, -0.25 + Math.floor(i / 6) * 0.22, 0, 0.3 * Math.sin(i), 0.4 * Math.cos(i * 1.3)); }
  for (const [x, z, y] of [[-0.25, 0.1, H + 0.04], [0.15, -0.12, H + 0.04]]) bx([x, y, z], [0.36, 0.09, 0.16], [0.95, 0.72, 0.25], 1);
  const take = b.c; bx([0.05, H + 0.11, 0.05], [0.36, 0.09, 0.16], [0.95, 0.72, 0.25], 1); const takeEnd = b.c;
  // Deckel: nach hinten aufgeklappt, gewölbt
  const lid = b.c; b.col = WOOD2; b.tube(Array.from({ length: 2 }, (_, i) => [-W / 2 + i * W, 0, 0, D / 2]), 12, 0, 0.45, [0, 1, 0], true);
  for (let k = lid; k < b.c; k++) if (b.p[k * 3 + 1] < 0) { b.p[k * 3 + 1] = 0; b.n[k * 3 + 1] = -1; }   // nur die obere Hälfte bleibt gewölbt
  b.place(lid, 0, 0, D / 2, 0); b.place(lid, 0, H, -D / 2, 0, -1.9);   // Scharnier hinten, Deckel nach hinten aufgeklappt
  return { take, takeEnd };
}
/** skaliert/verschiebt die Ecken ab st aus einem Einheitswürfel auf Mitte c und Größe s */
function scaleTo(b, st, c, s) { for (let k = st; k < b.c; k++) { b.p[k * 3] = b.p[k * 3] * s[0] + c[0]; b.p[k * 3 + 1] = b.p[k * 3 + 1] * s[1] + c[1]; b.p[k * 3 + 2] = b.p[k * 3 + 2] * s[2] + c[2]; } }
/** kleines Boot, rund 6,5 m: Planken auf Spanten, liegt schräg auf der Seite, ein Loch in der Bordwand; die Kartendose liegt daneben */
function skiff(b) {
  const L = 6.4, NS = 22, NA = 12, st = b.c, idx = [];
  const half = (t) => Math.pow(Math.max(0, Math.sin(PI * t)), 0.7), sheer = (t) => 0.95 + 0.35 * Math.pow(2 * t - 1, 2);
  b.colFn = (x, y) => { const k = Math.floor((y + 1.2) * 6.5), dark = 0.75 + 0.25 * ((k * 7) % 3) / 2; return [0.46 * dark, 0.32 * dark, 0.2 * dark]; };
  for (let i = 0; i <= NS; i++) { const t = i / NS, z = (t - 0.5) * L, w = 1.05 * half(t) + 0.02, h = sheer(t), row = [];
    for (let j = 0; j <= NA; j++) { const a = (j / NA - 0.5) * PI, x = Math.sin(a) * w, y = -Math.cos(a) * h * (0.4 + 0.6 * half(t)) + 0.3; row.push(b.v(x, y, z, Math.sin(a), -Math.cos(a), 0, 0)); } idx.push(row); }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { if (i > 9 && i < 14 && j > 1 && j < 5) continue; b.tri(idx[i][j], idx[i + 1][j], idx[i][j + 1]); b.tri(idx[i][j + 1], idx[i + 1][j], idx[i + 1][j + 1]); }   // Loch in der Bordwand
  b.colFn = null; b.col = [0.36, 0.25, 0.15];
  for (let i = 2; i < NS; i += 3) { const t = i / NS, z = (t - 0.5) * L, w = 1.05 * half(t), h = sheer(t), pts = []; for (let j = 0; j <= 8; j++) { const a = (j / 8 - 0.5) * PI; pts.push([Math.sin(a) * (w - 0.05), -Math.cos(a) * h * (0.4 + 0.6 * half(t)) + 0.35, z, 0.05]); } b.tube(pts, 5, 0, 1, [0, 0, 1], false); }   // Spanten
  b.col = [0.3, 0.2, 0.12]; for (const z of [-1.2, 0.5]) fbox(b, [0, 0.55, z], [1.9, 0.07, 0.3]);   // Ruderbänke
  b.tube([[0, 0.3, -L / 2 - 0.15, 0.07], [0, 0.3, L / 2 + 0.15, 0.07]], 6, 0, 1, [0, 1, 0]);   // Kiel
  b.place(st, 0, 0, 0, 0, 0.12, 2.0);   // auf die Seite gekippt
  const take = b.c; b.col = [0.7, 0.52, 0.22]; b.tube([[-0.25, 0, 0, 0.09], [0.25, 0, 0, 0.09]], 10, 2); b.col = [0.25, 0.2, 0.15]; b.ring(0.25, 0, 0, 0.09, 0.02, 4, 10, 2, 'x'); b.place(take, 1.7, 0.85, 1.4, 0.7);   // Kartendose (neben dem Boot auf dem Sand)
  return { take, takeEnd: b.c };
}
/** Ananas: Körper mit Rautenmuster, Blätterkrone */
function pineapple(b) {
  const H = 0.62, R = 0.24, st = b.c;
  b.colFn = (x, y, z) => { const a = Math.atan2(z, x), u = a * 6 / PI + y * 9, v = a * 6 / PI - y * 9, d = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))); return d < 0.12 ? [0.32, 0.2, 0.06] : [0.72, 0.5, 0.14]; };
  const prof = []; for (let k = 0; k <= 14; k++) { const t = k / 14; prof.push([t * H, R * Math.pow(Math.sin(PI * (0.08 + 0.84 * t)), 0.75)]); }
  b.lathe(0, 0, 0, prof, 28, 0); b.colFn = null;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI + (i % 2) * 0.2, l = 0.28 + 0.2 * ((i * 7) % 5) / 4, up = 1.05 + 0.4 * ((i * 3) % 4) / 3, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, r = 0.03 + t * l * 0.55, y = H - 0.02 + t * l * up - t * t * l * 0.35; pts.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.03 * (1 - t) + 0.004]); }
    b.col = (i % 3) ? [0.2, 0.42, 0.16] : [0.28, 0.5, 0.2]; b.tube(pts, 4, 3, 0.3, [Math.cos(a), 0, Math.sin(a)]); }
  return st;
}

export function createFinds(scene, world) {
  const mat = findMaterial(), gt = glowTexture(), sites = [];
  for (const f of FINDS) {
    const b = new FB(), y0 = floorH(f.x, f.z); let take = 0, takeEnd = 0, tape = null, glintAt = [0, 0.5, 0];
    if (f.kind === 'shard') {
      for (let i = 0; i < 5; i++) { const s0 = shard(b, 0.18 + 0.1 * ((i * 5) % 3) / 2, i * 1.37 + f.x * 0.01); const a = i * 2.3, d = 0.6 + i * 0.35; b.place(s0, Math.cos(a) * d, 0.02, Math.sin(a) * d, i * 1.1, -1.35 + 0.25 * Math.sin(i), 0.3 * Math.cos(i * 2)); }
      take = b.c; const s0 = shard(b, 0.42, 9.1 + f.z * 0.01); b.place(s0, 0, 0.12, 0, 0.6, -1.15, 0.15); takeEnd = b.c; glintAt = [0, 0.35, 0];
      if (f.tape != null) { const t0 = b.c; cassette(b); b.place(t0, 1.1, 0, -0.5, 0.8); tape = [t0, b.c]; }
    } else if (f.kind === 'chest') { const r = chest(b); take = r.take; takeEnd = r.takeEnd; glintAt = [0.05, 0.85, 0.05]; }
    else if (f.kind === 'skiff') { const r = skiff(b); take = r.take; takeEnd = r.takeEnd; glintAt = [1.7, 1.15, 1.4]; }
    else { take = 0; pineapple(b); takeEnd = b.c; glintAt = [0, 0.4, 0]; }
    const sink = f.kind === 'skiff' ? 0.75 : f.kind === 'chest' ? 0.12 : 0;
    b.place(0, f.x, y0 - sink, f.z, f.yaw);
    b.occlude(f.kind === 'skiff' ? 1.4 : 0.5);
    // drei Netze: was bleibt, was man mitnimmt, die Kassette
    const geo = b.build(), all = geo.index.array, keep = [], tk = [], tp = [];
    for (let i = 0; i < all.length; i += 3) { const v = all[i], dst = v >= take && v < takeEnd ? tk : tape && v >= tape[0] && v < tape[1] ? tp : keep; dst.push(all[i], all[i + 1], all[i + 2]); }
    const sub = (ix) => { const g = geo.clone(); g.setIndex(ix); g.computeBoundingSphere(); return g; };
    const mk = (ix) => { if (!ix.length) return null; const m = new T.Mesh(sub(ix), mat); scene.add(m); return m; };
    const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), gx = f.x + glintAt[0] * cy + glintAt[2] * sy, gz = f.z - glintAt[0] * sy + glintAt[2] * cy;
    const glint = new T.Sprite(new T.SpriteMaterial({ map: gt, color: new T.Color(1.0, 0.86, 0.6), transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    glint.position.set(gx, y0 - sink + glintAt[1], gz); glint.scale.set(1.4, 1.4, 1); scene.add(glint);
    sites.push({ f, keep: mk(keep), take: mk(tk), tape: mk(tp), glint, at: { x: gx, y: y0 - sink + glintAt[1], z: gz }, ph: f.x * 0.1 });
    if (f.kind === 'skiff' && world.staticSph) for (let k = -2; k <= 2; k++) world.staticSph.push({ x: f.x + Math.sin(f.yaw) * k * 1.3, y: y0 + 0.2, z: f.z + Math.cos(f.yaw) * k * 1.3, r: 1.25 });
  }
  const F = { sites };
  /** zeigt, was noch da ist */
  F.sync = () => { for (const s of sites) { const g = !!FD.got[s.f.id]; if (s.take && s.f.kind !== 'pine') s.take.visible = !g; if (s.f.kind === 'pine') { s.take.visible = !g; if (s.keep) s.keep.visible = !g; } if (s.tape) s.tape.visible = !g; s.glint.visible = !g; } };
  /** der nächste Fund, den man von p aus greifen kann (r waagerecht, etwas mehr senkrecht) */
  F.near = (p, r) => { let best = null, bd = r; for (const s of sites) { if (FD.got[s.f.id] || (s.f.after && !FD.got[s.f.after])) continue; const d = Math.hypot(s.at.x - p.x, s.at.z - p.z); if (d < bd && Math.abs(s.at.y - p.y) < r + 3) { bd = d; best = s.f; } } return best; };
  F.update = () => { const tm = U.uTime.value; for (const s of sites) if (s.glint.visible) s.glint.material.opacity = 0.22 + 0.18 * Math.max(0, Math.sin(tm * 1.3 + s.ph)) ** 3; };
  F.sync(); return F;
}

// ---------- in der Kabine: unteres Regal links (hinter den beiden Gefäßen ist Platz) ----------
const WOOD = -1, MET = 1;
function cabinGeo(g) { const geo = g.build(), n = geo.attributes.position.count, uv = new Float32Array(n * 3); for (let i = 0; i < n; i++) uv[i * 3 + 2] = -1; geo.setAttribute('aUV', new T.BufferAttribute(uv, 3)); geo.setAttribute('aAO', new T.BufferAttribute(new Float32Array(n).fill(1), 1)); return geo; }
/** Muster auf dem Gefäß: Linienbänder, Wellen, ein Turm mit Strahlen, darunter Häuser mit Fenstern (a = 0 zeigt in den Raum) */
function vasePaint(h, a) {
  const T0 = [0.62, 0.31, 0.16], P = [0.09, 0.06, 0.05], W = [0.85, 0.62, 0.3];
  if ((h > 0.064 && h < 0.07) || (h > 0.15 && h < 0.156) || h > 0.205) return P;
  if (h > 0.158 && h < 0.18 && Math.abs(h - 0.169 - 0.006 * Math.sin(a * 14)) < 0.0028) return P;   // Wellen
  const aa = Math.abs(a);
  if (aa < 0.09 && h > 0.075 && h < 0.13) return aa < 0.03 && h > 0.118 ? W : P;   // Turm mit leuchtender Spitze
  if (h > 0.118 && h < 0.148 && aa < 0.75) { const ang = Math.atan2(h - 0.124, a * 0.07); if (Math.abs(Math.sin(ang * 6)) < 0.2 && aa > 0.06) return P; }   // Strahlen
  if (h > 0.074 && h < 0.112 && aa > 0.16 && aa < 0.9) { const k = Math.floor(aa / 0.13), hh = 0.088 + (k % 2) * 0.01; if (h < hh) { const win = (aa % 0.13) > 0.05 && (aa % 0.13) < 0.08 && h > hh - 0.012 && h < hh - 0.005; return win ? W : P; } }   // Häuser
  return T0;
}
export function addTrophies(cabin) {
  const inner = cabin.group.children[0]; let mat = null;
  inner.traverse((o) => { const m = o.material; if (!o.isMesh || !m || !m.uniforms || !m.uniforms.uWood) return; if (!m.transparent) mat = mat || m; });
  const RC = 1.45, CY = 0.75, wallX = (y, inset) => Math.sqrt(Math.max(0, (RC - inset) ** 2 - (y - CY) ** 2)), X = -wallX(1.18, 0.03) + 0.16, Y = 0.9975;
  const mesh = (build) => { const G = new Geo(); build(G); const m = new T.Mesh(cabinGeo(G), mat); m.frustumCulled = false; inner.add(m); m.visible = false; return m; };
  // Gefäß: sechs Stücke (unten, Mitte, oben, je vorn und hinten); Stück k erscheint mit der k-ten Scherbe
  const prof = [[0, 0.03], [0.006, 0.034], [0.012, 0.045], [0.04, 0.068], [0.07, 0.078], [0.1, 0.076], [0.13, 0.064], [0.15, 0.048], [0.17, 0.034], [0.19, 0.03], [0.205, 0.036], [0.212, 0.04]];
  const rAt = (h) => { for (let i = 1; i < prof.length; i++) if (h <= prof[i][0]) { const [h0, r0] = prof[i - 1], [h1, r1] = prof[i], t = (h - h0) / (h1 - h0); return r0 + (r1 - r0) * t; } return prof[prof.length - 1][1]; };
  const VZ = -1.2, BANDS = [[0, 0.07], [0.07, 0.15], [0.15, 0.212]], TH = 0.004;
  const vasePiece = (hb, side) => mesh((g) => {
    const [h0, h1] = hb, a0 = side ? 0 : -PI, a1 = side ? PI : 0, nh = 12, na = 32, P = (h, a, d) => { const r = rAt(h) - d; return [X + Math.cos(a - PI / 2) * r, Y + 0.012 + h, VZ + Math.sin(a - PI / 2) * r]; };
    const grid = (d, flip) => { const base = g.count; for (let j = 0; j <= nh; j++) for (let i = 0; i <= na; i++) { const h = h0 + (h1 - h0) * j / nh, a = a0 + (a1 - a0) * i / na, p = P(h, a, d), dr = (rAt(h + 0.002) - rAt(h - 0.002)) / 0.004, ny = -dr, l = Math.hypot(1, ny), s = flip ? -1 : 1, aa = ((a - PI / 2 + 3 * PI) % (2 * PI)) - PI;
      g.v(p[0], p[1], p[2], Math.cos(a - PI / 2) / l * s, ny / l * s, Math.sin(a - PI / 2) / l * s, d ? [0.4, 0.22, 0.13] : vasePaint(h, aa), 0, 0); }
      for (let j = 0; j < nh; j++) for (let i = 0; i < na; i++) { const q = base + j * (na + 1) + i, r = q + na + 1; if (flip) { g.tri(q, q + 1, r); g.tri(q + 1, r + 1, r); } else { g.tri(q, r, q + 1); g.tri(q + 1, r, r + 1); } } };
    grid(0, false); grid(TH, true);
    const C = [0.55, 0.28, 0.15];   // Bruchkanten: oben, unten, an den Seiten
    for (const h of [h0, h1]) for (let i = 0; i < na; i++) { const a = a0 + (a1 - a0) * i / na, b2 = a0 + (a1 - a0) * (i + 1) / na, p = [P(h, a, 0), P(h, b2, 0), P(h, b2, TH), P(h, a, TH)], n = h === h0 ? -1 : 1, v = p.map((q) => g.v(q[0], q[1], q[2], 0, n, 0, C, 0, 0)); g.tri(v[0], v[1], v[2]); g.tri(v[0], v[2], v[3]); }
    for (const a of [a0, a1]) for (let j = 0; j < nh; j++) { const ha = h0 + (h1 - h0) * j / nh, hb2 = h0 + (h1 - h0) * (j + 1) / nh, p = [P(ha, a, 0), P(hb2, a, 0), P(hb2, a, TH), P(ha, a, TH)], v = p.map((q) => g.v(q[0], q[1], q[2], Math.cos(a), 0, Math.sin(a), C, 0, 0)); g.tri(v[0], v[1], v[2]); g.tri(v[0], v[2], v[3]); }
    if (h0 === 0) { const c = g.v(X, Y + 0.012, VZ, 0, -1, 0, C, 0, 0); let prev = -1; for (let i = 0; i <= na; i++) { const a = a0 + (a1 - a0) * i / na, p = P(0, a, 0), v = g.v(p[0], p[1], p[2], 0, -1, 0, C, 0, 0); if (prev >= 0) g.tri(c, prev, v); prev = v; } }
  });
  const vase = [], order = [[0, 1], [0, 0], [1, 1], [1, 0], [2, 1], [2, 0]];   // vorn zuerst, dann hinten, von unten nach oben
  for (const [bi, side] of order) vase.push(vasePiece(BANDS[bi], side));
  // kleiner Holzsockel für das Gefäß (erscheint mit der ersten Scherbe)
  const stand = mesh((g) => { lathe(g, [X, Y, VZ], 'y', [[0, 0.055], [0.008, 0.058], [0.012, 0.05], [0.012, 0]], 14, [0.25, 0.14, 0.07], 0, WOOD); });
  // gerollte Karte, mit Schnur gebunden
  const map = mesh((g) => { tube(g, [[X - 0.09, Y + 0.018, -1.06], [X + 0.09, Y + 0.018, -1.07]], 0.017, 0.017, 10, [0.82, 0.72, 0.52]); tube(g, [[X - 0.01, Y + 0.018, -1.065], [X + 0.01, Y + 0.018, -1.065]], 0.019, 0.019, 8, [0.45, 0.2, 0.12]); });
  // Goldbarren
  const gold = mesh((g) => { const c = [X, Y + 0.018, -0.95]; box(g, c, [0.07, 0.035, 0.13], 0.25, [0.95, 0.72, 0.25], 0, 0, MET); box(g, [c[0], c[1] + 0.02, c[2]], [0.055, 0.008, 0.11], 0.25, [0.98, 0.78, 0.3], 0, 0, MET); });
  // Ananas
  const pine = mesh((g) => { const c = [X + 0.01, Y, -0.79], pr = []; for (let k = 0; k <= 10; k++) { const t = k / 10; pr.push([t * 0.12, 0.048 * Math.pow(Math.sin(PI * (0.08 + 0.84 * t)), 0.75)]); }
    lathe(g, c, 'y', pr, 16, (t) => (Math.floor(t * 10) % 2 ? [0.66, 0.46, 0.13] : [0.55, 0.36, 0.1]));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, l = 0.05 + 0.04 * ((i * 7) % 5) / 4, pts = []; for (let k = 0; k <= 4; k++) { const t = k / 4; pts.push([c[0] + Math.cos(a) * (0.006 + t * l * 0.5), c[1] + 0.115 + t * l * 1.2 - t * t * l * 0.4, c[2] + Math.sin(a) * (0.006 + t * l * 0.5)]); } tube(g, pts, 0.007, 0.002, 4, i % 3 ? [0.2, 0.42, 0.16] : [0.28, 0.5, 0.2]); } });
  return {
    sync() { const n = shardCount(); vase.forEach((m, k) => { m.visible = k < n; }); stand.visible = n > 0; map.visible = !!FD.got.w; gold.visible = !!FD.got.c; pine.visible = !!FD.got.a; },
  };
}
