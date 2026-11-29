// bottle.js – das Flaschenschiff des Kapitäns. Am Ende der Probefahrt, kurz unter der Oberfläche, fällt es vor dem Bug ins Wasser
// und sinkt langsam; geborgen steht es danach in der Kabine auf einer kleinen Konsole unter der Seekarte.
// Ein Dreimaster mit Segeln auf einem Meer aus Kitt, in einer grünlichen Flasche mit Korken. Gebaut für eine Flasche von 1 m Länge
// (x entlang der Flasche, Hals bei +x, y nach oben), danach verkleinert.
import { T, Geo, glowTexture } from './util.js';
import { uni, COMMON } from './gfx.js';
import { box, tube, disc, lathe } from './build.js';

const WOOD = -1, MET = 1;
const HULL = [0.24, 0.12, 0.07], STRIPE = [0.85, 0.8, 0.66], BLACK = [0.07, 0.06, 0.05], DECK = [0.62, 0.46, 0.28], SAIL = [0.93, 0.88, 0.76], ROPE = [0.3, 0.24, 0.16], SEA = [0.13, 0.33, 0.42], CORK = [0.55, 0.38, 0.22];

/** Schiff, Meer und Korken (undurchsichtig) */
function shipGeo() {
  const g = new Geo();
  // Meer aus Kitt am Boden der Flasche: flaches, welliges Polster
  { const b = g.count, NU = 22, NV = 14;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const x = -0.47 + i / NU * 0.62, a = (j / NV - 0.5) * 2.2, r = 0.118, z = Math.sin(a) * r, y0 = -Math.cos(a) * r, top = -0.07 + 0.008 * Math.sin(x * 60) * Math.cos(z * 50), y = Math.min(y0 * 0.98, top) + (j === 0 || j === NV ? 0 : 0);
      const w = Math.abs(a) > 0.95 ? [Math.sin(a) * 0.3, 0.9, 0] : [0, 1, 0], crest = 0.5 + 0.5 * Math.sin(x * 60 + 1.2); g.v(x, y, z, w[0], w[1], w[2], [SEA[0] + crest * 0.25, SEA[1] + crest * 0.2, SEA[2] + crest * 0.15], 0); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = b + i * (NV + 1) + j, c = a + NV + 1; g.tri(a, c, a + 1); g.tri(a + 1, c, c + 1); } }
  // Rumpf: Spanten von Heck (x0) bis Bug (x1), Querschnitt gerundet; oben schwarz, ein heller Streifen, unten rotbraun
  { const x0 = -0.33, x1 = 0.17, NU = 24, NV = 12, b = g.count, deck = -0.035, wAt = (u) => 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.06)), 0.55) * (1 - 0.35 * Math.pow(u, 3)), dAt = (u) => 0.045 * (0.6 + 0.4 * Math.sin(Math.PI * u));
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, th = j / NV * Math.PI, w = wAt(u), d = dAt(u), x = x0 + (x1 - x0) * u, y = deck + 0.012 * (u < 0.2 ? (0.2 - u) * 5 : 0) - Math.sin(th) * d, z = Math.cos(th) * w;
      const yy = (y - deck) / d, col = yy > -0.25 ? BLACK : yy > -0.38 ? STRIPE : HULL; g.v(x, y, z, Math.cos(th) * 0.8, -Math.sin(th), 0, col, 0); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = b + i * (NV + 1) + j, c = a + NV + 1; g.tri(a, a + 1, c); g.tri(a + 1, c + 1, c); }
    // Deck: Streifen zwischen den Bordkanten
    const d0 = g.count; for (let i = 0; i <= NU; i++) { const u = i / NU, x = x0 + (x1 - x0) * u, w = wAt(u) * 0.96, y = deck - 0.004 + 0.012 * (u < 0.2 ? (0.2 - u) * 5 : 0); g.v(x, y, -w, 0, 1, 0, DECK, WOOD); g.v(x, y, w, 0, 1, 0, DECK, WOOD); }
    for (let i = 0; i < NU; i++) { const a = d0 + i * 2; g.tri(a, a + 2, a + 1); g.tri(a + 1, a + 2, a + 3); }
    box(g, [x0 + 0.04, deck + 0.012, 0], [0.07, 0.02, 0.07], 0, [0.32, 0.2, 0.12], 0, 0, WOOD);   // Achterdeck
  }
  // Masten, Rahen, Segel (leicht gebläht), Klüverbaum mit Vorsegel, Wimpel
  const sail = (x, y, h, w, bulge) => { const b = g.count; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const u = i / 4, v = j / 4, z = (v - 0.5) * w * (1 - 0.12 * u), yy = y - u * h, bx = bulge * Math.sin(Math.PI * u) * (1 - Math.pow(2 * v - 1, 2)); g.v(x + bx, yy, z, 1, 0, 0, SAIL, 0); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = b + i * 5 + j; g.tri(a, a + 5, a + 1); g.tri(a + 1, a + 5, a + 6); } };
  for (const [x, h] of [[-0.2, 0.15], [-0.05, 0.175], [0.08, 0.14]]) { tube(g, [[x, -0.035, 0], [x, -0.035 + h, 0]], 0.0045, 0.003, 6, [0.4, 0.28, 0.16], 0, WOOD);
    const levels = [0.36, 0.62, 0.86]; for (const f of levels) { const y = -0.035 + h * f, w = 0.11 * (1.15 - f * 0.55); tube(g, [[x, y, -w / 2], [x, y, w / 2]], 0.0025, 0.0025, 5, [0.35, 0.24, 0.14], 0, WOOD); sail(x + 0.004, y - 0.002, h * 0.22, w * 0.95, 0.012); }
    tube(g, [[x, -0.035 + h, 0], [x - 0.03, -0.035 + h * 0.98, 0.002]], 0.0015, 0.0015, 4, [0.7, 0.15, 0.1], 0, 0); }
  tube(g, [[0.15, -0.025, 0], [0.26, 0.0, 0]], 0.003, 0.002, 5, [0.4, 0.28, 0.16], 0, WOOD);
  { const b = g.count; g.v(0.25, -0.002, 0, 0, 0, 1, SAIL, 0); g.v(0.09, 0.08, 0, 0, 0, 1, SAIL, 0); g.v(0.1, -0.02, 0, 0, 0, 1, SAIL, 0); g.tri(b, b + 1, b + 2); }
  for (const [a, c] of [[[0.25, -0.002, 0], [0.08, 0.105, 0]], [[-0.2, 0.115, 0], [-0.05, 0.14, 0]], [[-0.05, 0.14, 0], [0.08, 0.105, 0]], [[-0.33, -0.02, 0], [-0.2, 0.1, 0]]]) tube(g, [a, c], 0.0012, 0.0012, 3, ROPE, 0, 0);
  // Korken mit Siegellack
  lathe(g, [0.495, 0, 0], 'x', [[-0.07, 0.0], [-0.07, 0.036], [0.0, 0.041], [0.05, 0.045], [0.05, 0.0]], 12, CORK, 0, WOOD);
  lathe(g, [0.545, 0, 0], 'x', [[0, 0.0], [0, 0.05], [0.012, 0.052], [0.022, 0.03], [0.024, 0.0]], 12, [0.5, 0.08, 0.06], 0, MET);
  return g;
}
/** Glas: Bauch, Schulter, Hals, Lippe */
function glassGeo() {
  const g = new Geo(); lathe(g, [0, 0, 0], 'x', [[-0.5, 0.0], [-0.5, 0.11], [-0.485, 0.128], [0.15, 0.13], [0.24, 0.112], [0.31, 0.065], [0.36, 0.05], [0.47, 0.048], [0.48, 0.056], [0.52, 0.056], [0.525, 0.046]], 28, [1, 1, 1], 0, 0);
  return g.build();
}

// ---------- draußen: sinkende Flasche ----------
export function createBottle(scene) {
  const SC = 0.85;
  const shipMat = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vW, vN, vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; ${COMMON} varying vec3 vW, vN, vC; void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; gl_FragColor = vec4(fog(shade(vC, N, vW) * 1.35 + vC * 0.08, vW), 1.0); }` });
  const glassMat = new T.ShaderMaterial({ uniforms: uni(), side: T.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; ${COMMON} varying vec3 vW, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N;
      float fr = pow(1.0 - max(dot(N, V), 0.0), 2.2), sp = pow(max(dot(reflect(-V, N), normalize(uSunDir)), 0.0), 36.0);
      vec3 c = shade(vec3(0.45, 0.7, 0.6), N, vW) * 0.5 + vec3(0.8, 1.0, 0.95) * fr * 0.5 + vec3(1.0) * sp * 0.9;
      gl_FragColor = vec4(fog(c, vW), 0.1 + 0.55 * fr + sp * 0.5); }` });
  const grp = new T.Group(), ship = new T.Mesh(shipGeo().build(), shipMat), glass = new T.Mesh(glassGeo(), glassMat); glass.renderOrder = 7; grp.add(ship); grp.add(glass); grp.scale.setScalar(SC); grp.visible = false; scene.add(grp);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: new T.Color(0.85, 0.95, 1.0), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(2.4, 2.4, 1); sp.renderOrder = 9; sp.visible = false; scene.add(sp);
  const B = { on: false, x: 0, y: 0, z: 0, vy: 0, ty: -10, t: 0, yaw: 0 };
  return {
    get on() { return B.on; }, get pos() { return B; },
    /** fällt etwa 13 m vor dem Bug ins Wasser und sinkt bis auf die Tiefe des Boots, dann ganz langsam weiter */
    drop(S) { B.on = true; B.x = S.x + Math.sin(S.h) * 12 + Math.cos(S.h) * 2.5; B.z = S.z + Math.cos(S.h) * 12 - Math.sin(S.h) * 2.5; B.y = -0.8; B.vy = -2.2; B.ty = Math.min(-3, S.y - 0.5); B.t = 0; B.yaw = S.h + 1.2; grp.visible = sp.visible = true; },
    hide() { B.on = false; grp.visible = sp.visible = false; },
    dist(S) { return B.on ? Math.hypot(B.x - S.x, B.y - S.y, B.z - S.z) : 1e9; },
    update(dt, time) {
      if (!B.on) return; B.t += dt;
      const slow = B.y < B.ty ? 0.06 : 0.9; B.vy += (-slow - B.vy) * Math.min(1, dt * 1.2); B.y += B.vy * dt; B.x += Math.sin(time * 0.3) * 0.05 * dt;
      grp.position.set(B.x, B.y, B.z); grp.rotation.set(Math.sin(time * 0.9) * 0.12, B.yaw + Math.sin(time * 0.35) * 0.4, Math.sin(time * 0.7 + 1) * 0.18 - 0.15);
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
  const geo = g.build(), n0 = geo.attributes.position.count;
  // Schiff: in Flaschenlänge L, entlang z gedreht (Hals nach vorn, zum Bug des Boots hin)
  const sg = shipGeo().build(), m = new T.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new T.Matrix4().makeScale(L, L, L)).premultiply(new T.Matrix4().makeTranslation(C[0], yb, C[2])); sg.applyMatrix4(m);
  const merge = (a, b) => { const out = new T.BufferGeometry(), na = a.attributes.position.count; for (const k of ['position', 'normal', 'color', 'aWind', 'aShade']) { const A = a.attributes[k], Bb = b.attributes[k], arr = new A.array.constructor(A.array.length + Bb.array.length); arr.set(A.array); arr.set(Bb.array, A.array.length); out.setAttribute(k, new T.BufferAttribute(arr, A.itemSize, A.normalized)); }
    const ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na; out.setIndex(new T.BufferAttribute(idx, 1)); return out; };
  const all = merge(geo, sg), cnt = all.attributes.position.count, uv = new Float32Array(cnt * 3), ao = new Float32Array(cnt), nn = all.attributes.normal.array;
  for (let i = 0; i < cnt; i++) { uv[i * 3 + 2] = -1; ao[i] = i < n0 ? 0.8 + 0.2 * (nn[i * 3 + 1] * 0.5 + 0.5) : 0.9; }
  all.setAttribute('aUV', new T.BufferAttribute(uv, 3)); all.setAttribute('aAO', new T.BufferAttribute(ao, 1));
  const mesh = new T.Mesh(all, mat); mesh.frustumCulled = false; mesh.visible = false; inner.add(mesh);
  // Glas: warme Spiegelung der Lampen, sonst fast durchsichtig
  const gg = glassGeo(); gg.applyMatrix4(m);
  const gm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; varying vec3 vW, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float fr = pow(1.0 - max(dot(N, V), 0.0), 2.0), sp = pow(max(dot(reflect(-V, N), normalize(vec3(0.3, 1.0, 0.2))), 0.0), 30.0); vec3 c = vec3(0.12, 0.2, 0.14) + vec3(1.0, 0.78, 0.5) * (fr * 0.45 + sp * 0.9); gl_FragColor = vec4(c, 0.08 + 0.5 * fr + sp * 0.6); }' });
  const gmesh = new T.Mesh(gg, gm); gmesh.frustumCulled = false; gmesh.visible = false; gmesh.renderOrder = 8; inner.add(gmesh);
  return { set visible(v) { mesh.visible = gmesh.visible = v; } };
}
