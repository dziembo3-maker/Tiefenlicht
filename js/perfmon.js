// perfmon.js – Ruckler-Messung mit eigenem Dev-Reiter „Ruckler-Messung“ (unter LEISTUNG).
// Misst, wie lange jedes Bild dauert. Ist ein Bild zu lang (ein Ruckler), wird festgehalten, welche Teile des Spiels seit dem vorigen Bild
// wie viel Zeit gebraucht haben, wie viele Modelle und Shader neu zur Grafikkarte kamen, ob der Browser Speicher aufgeräumt hat und wo man war.
// Was nicht im Spiel-Code steckt, ist „außerhalb“: Grafikkarte, Shader übersetzen, Speicherbereinigung, Browser.
//
// Wie gemessen wird, ohne main.js anzufassen:
// - Zwei eigene requestAnimationFrame-Schleifen: eine läuft in jedem Bild vor frame() aus main.js, eine danach. Die Zeit dazwischen ist
//   die Arbeit des Spiels in diesem Bild; die Zeit von „vorher“ zu „vorher“ ist die Bilddauer.
// - Einzelne Teile werden mit PM.b(name) … PM.e() oder PM.m(name, fn) gemessen (world.js: Kacheln, Atlantis-Fels, Observatorium …),
//   andere hier von außen umwickelt (Rendern, Tiere, Welt, Taucher). Geschachtelte Teile zählen nur einmal: das Innere wird dem Äußeren abgezogen.
// - Der Reiter wird in das Dev-Menü eingehängt, sobald es aufgebaut wird.
export const PM = {
  thr: 50,            // ab so vielen Millisekunden zählt ein Bild als Ruckler
  spikes: [], max: 40, n: 0, worst: 0,
  acc: new Map(), cnt: new Map(), hist: [],
  last: 0, game: 0, away: false, mem0: 0, geo0: 0, prog0: 0,
};
const now = () => performance.now(), ST = [];
const add = (name, d) => { PM.acc.set(name, (PM.acc.get(name) || 0) + d); PM.cnt.set(name, (PM.cnt.get(name) || 0) + 1); };
/** Teil beginnen */
PM.b = (name) => { ST.push([name, now(), 0]); };
/** zuletzt begonnenen Teil beenden */
PM.e = () => { const f = ST.pop(); if (!f) return; const d = now() - f[1]; add(f[0], d - f[2]); if (ST.length) ST[ST.length - 1][2] += d; };
/** fn als Teil name messen, gibt das Ergebnis von fn zurück */
PM.m = (name, fn) => { PM.b(name); try { return fn(); } finally { PM.e(); } };
/** Ruckler aufschreiben */
function record(dt) {
  const sub = window.__sub, parts = [...PM.acc.entries()].map(([k, v]) => [k, v, PM.cnt.get(k) || 1]).sort((a, b) => b[1] - a[1]), code = parts.reduce((s, p) => s + p[1], 0);
  const rec = { t: new Date(), ms: dt, code, parts, ctx: ctx(sub) };
  const inf = info(sub); if (inf) { rec.geo = inf.geo - PM.geo0; rec.prog = inf.prog - PM.prog0; }
  const mem = performance.memory ? performance.memory.usedJSHeapSize : 0; if (mem && PM.mem0 && mem < PM.mem0 - 4e6) rec.gc = (PM.mem0 - mem) / 1e6;   // Speicher deutlich geschrumpft: der Browser hat aufgeräumt
  PM.spikes.unshift(rec); if (PM.spikes.length > PM.max) PM.spikes.pop();
  PM.worst = Math.max(PM.worst, dt); PM.n++;
}
const info = (sub) => (sub && sub.renderer ? { geo: sub.renderer.info.memory.geometries, prog: sub.renderer.info.programs ? sub.renderer.info.programs.length : 0 } : null);
function ctx(sub) {
  if (!sub || !sub.S) return ''; const S = sub.S, V = sub.V || {}, od = Math.hypot(S.x + 740, S.z + 540);
  return `${S.x < -360 ? 'Atlantis' : 'Meer'} (${Math.round(S.x)}, ${Math.round(S.z)}), ${Math.round(-S.y)} m tief, ${V.mode === 'dive' ? 'Taucher' : V.mode === 'in' ? 'Kabine' : 'Boot'}${od < 450 ? `, Observatorium ${Math.round(od)} m` : ''}, Tempo ${Math.round(Math.hypot(S.vx || 0, S.vz || 0) * 3.6)} km/h`;
}
// ---------- die beiden Schleifen ----------
const sumAcc = () => { let s = 0; for (const v of PM.acc.values()) s += v; return s; };
function before() {
  requestAnimationFrame(before);
  ST.length = 0; const t = now(), dt = PM.last ? t - PM.last : 0; PM.last = t;
  if (PM.game) add('Spiel: Rest', PM.game);   // was frame() im letzten Bild gebraucht hat, ohne die gemessenen Teile
  PM.game = 0;
  if (dt > 0 && dt < 60000 && !document.hidden && !PM.away) { PM.hist.push(dt); if (PM.hist.length > 240) PM.hist.shift(); if (dt > PM.thr) record(dt); }
  PM.away = false; PM.acc.clear(); PM.cnt.clear();
  const inf = info(window.__sub); if (inf) { PM.geo0 = inf.geo; PM.prog0 = inf.prog; } PM.mem0 = performance.memory ? performance.memory.usedJSHeapSize : 0;
  PM.t0 = now(); PM.in0 = 0;
}
function after() {
  requestAnimationFrame(after);
  if (PM.t0) PM.game = Math.max(0, now() - PM.t0 - (sumAcc() - PM.in0));   // Arbeit von frame(), abzüglich der Teile, die schon gezählt sind
  PM.t0 = 0;
}
// ---------- von außen umwickeln, sobald das Spiel steht ----------
function wrap(obj, key, name) { if (!obj || typeof obj[key] !== 'function' || obj[key].__pm) return; const f = obj[key], w = function (...a) { PM.b(name); try { return f.apply(this, a); } finally { PM.e(); } }; w.__pm = true; obj[key] = w; }
function hook() {
  const s = window.__sub; if (!s || !s.post) { setTimeout(hook, 300); return; }
  wrap(s.post, 'render', 'Rendern'); wrap(s.world, 'update', 'Welt: Rest');
  for (const k of ['life', 'fauna', 'schools', 'reef', 'whales', 'hump', 'deepLife']) wrap(s[k], 'update', 'Tiere & Pflanzen');
  if (s.CAVE) wrap(s.CAVE, 'diver', 'Taucher-Kollision');
  // „vorher“ läuft schon (beim Laden angemeldet, also vor frame()); „nachher“ erst jetzt, damit es in jedem Bild nach frame() kommt
  requestAnimationFrame(after);
  devHook();
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  requestAnimationFrame(before);
  setTimeout(hook, 0);
  document.addEventListener('visibilitychange', () => { PM.away = true; });   // war der Tab im Hintergrund, zählt die Pause nicht als Ruckler
  window.__pm = PM;   // für Tests in der Konsole
}

// ---------- Text eines Rucklers ----------
PM.text = (r) => {
  const hh = (n) => String(n).padStart(2, '0'), t = `${hh(r.t.getHours())}:${hh(r.t.getMinutes())}:${hh(r.t.getSeconds())}`;
  const rest = Math.max(0, r.ms - r.code), top = r.parts.filter((p) => p[1] >= 1).slice(0, 4).map(([k, v, c]) => `${k} ${Math.round(v)}${c > 1 ? ` (${c}×)` : ''}`);
  const ex = []; if (r.geo > 0) ex.push(`${r.geo} neue Modelle`); if (r.prog > 0) ex.push(`${r.prog} neue Shader`); if (r.gc) ex.push(`Speicher aufgeräumt ${r.gc.toFixed(0)} MB`);
  return `${t} · ${Math.round(r.ms)} ms · Spiel-Code ${Math.round(r.code)} ms${top.length ? ': ' + top.join(', ') : ''} · außerhalb ${Math.round(rest)} ms${ex.length ? ' · ' + ex.join(', ') : ''}${r.ctx ? ' · ' + r.ctx : ''}`;
};
PM.stats = () => { const h = PM.hist; if (!h.length) return null; const s = h.reduce((a, b) => a + b, 0); return { fps: 1000 / (s / h.length), avg: s / h.length, max: Math.max(...h) }; };
PM.clear = () => { PM.spikes.length = 0; PM.n = 0; PM.worst = 0; };

// ---------- Dev-Reiter ----------
// Das Dev-Menü (main.js, buildDev) baut seinen Inhalt jedes Mal neu; dann wird dieser Reiter ganz oben wieder eingesetzt.
let shown = -1, open = false;
try { open = localStorage.getItem('tiefenlicht.devperf') === '1'; } catch (e) { /* egal */ }
function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; return e; }
function tap(e, fn) { e.addEventListener('pointerup', (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(); }); e.addEventListener('pointerdown', (ev) => ev.stopPropagation()); }
function note(t) { const n = document.getElementById('note'); if (n) { n.textContent = t; n.style.opacity = 1; setTimeout(() => { n.style.opacity = 0; }, 2500); } }
function section(dev) {
  const h = el('div'), bd = el('div'); h.className = 'dsec' + (open ? ' open' : ''); h.id = 'devPerfSec'; bd.className = 'dbody';
  const ar = el('span'); ar.className = 'dar'; ar.textContent = '▸'; h.appendChild(ar); h.appendChild(document.createTextNode(document.getElementById('devPerfHost') ? 'Ruckler-Messung' : 'LEISTUNG (RUCKLER)'));
  tap(h, () => { open = !open; h.classList.toggle('open', open); try { localStorage.setItem('tiefenlicht.devperf', open ? '1' : '0'); } catch (e) { /* egal */ } });
  bd.appendChild(el('div', 'font: 11px ui-monospace, monospace; line-height: 1.5; margin: 2px 0 4px')).id = 'devPerf';
  { const r = el('div'); r.className = 'row'; const l = el('span', '', 'Ruckler ab'), v = el('span', '', PM.thr + ' ms'), s = el('input'); s.type = 'range'; s.min = 30; s.max = 200; s.step = 5; s.value = PM.thr;
    s.addEventListener('input', () => { PM.thr = +s.value; v.textContent = s.value + ' ms'; }); r.append(l, s, v); bd.appendChild(r); }
  { const r = el('div'); r.className = 'row'; r.style.flexWrap = 'wrap';
    const b = (label, fn) => { const p = el('span', '', label); p.className = 'pill mini'; tap(p, fn); r.appendChild(p); };
    b('Liste leeren', () => { PM.clear(); shown = -1; live(); });
    b('Liste kopieren', () => { const txt = ['Tiefenlicht – Ruckler (neueste zuerst), ab ' + PM.thr + ' ms', ...PM.spikes.map(PM.text)].join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => note('Ruckler-Liste kopiert'), () => note('Kopieren ging nicht')); else note('Kopieren ging nicht'); });
    b('Test-Ruckler (200 ms)', () => setTimeout(() => PM.m('Test-Ruckler', () => { const t0 = now(); while (now() - t0 < 200); }), 0));
    bd.appendChild(r); }
  bd.appendChild(el('div', 'font-size: 10px; opacity: 0.65; margin: 2px 0 6px; line-height: 1.4', 'Je Ruckler: wie lange das Bild dauerte; davon Spiel-Code (die größten Teile in ms) und „außerhalb“ (Grafikkarte, Shader übersetzen, Speicher aufräumen, Browser). Dazu neue Modelle/Shader und wo du warst. Rot: über 150 ms.'));
  bd.appendChild(el('div', 'font: 10.5px ui-monospace, monospace; line-height: 1.45; user-select: text; -webkit-user-select: text')).id = 'devSpikes';
  const host = document.getElementById('devPerfHost');   // im Reiter LEISTUNG des Dev-Menüs als Unterreiter, sonst ganz oben
  if (host) { host.appendChild(h); host.appendChild(bd); } else { dev.insertBefore(bd, dev.firstChild); dev.insertBefore(h, bd); }
  shown = -1; live();
}
function live() {
  const l = document.getElementById('devPerf'); if (!l) return; const st = PM.stats(), ri = window.__sub && window.__sub.renderer ? window.__sub.renderer.info.render : null;
  l.textContent = st ? `${Math.round(st.fps)} Bilder/s · Ø ${st.avg.toFixed(1)} ms · längstes ${Math.round(st.max)} ms (letzte 4 s) · ${PM.n} Ruckler, schlimmster ${Math.round(PM.worst)} ms${ri ? ` · ${(ri.triangles / 1e6).toFixed(2)} Mio. Dreiecke, ${ri.calls} Zeichenaufrufe` : ''}` : '…';
  const e = document.getElementById('devSpikes'); if (!e || shown === PM.n) return; shown = PM.n; e.innerHTML = '';
  if (!PM.spikes.length) { e.textContent = 'noch keine Ruckler'; return; }
  for (const r of PM.spikes) e.appendChild(el('div', 'padding: 4px 0; border-top: 1px solid rgba(140,220,255,0.12)' + (r.ms > 150 ? '; color: #ffb4a0' : ''), PM.text(r)));
}
function devHook() {
  const dev = document.getElementById('dev'); if (!dev) return;
  new MutationObserver(() => { if (!document.getElementById('devPerfSec') && dev.childNodes.length) section(dev); }).observe(dev, { childList: true });
  if (dev.childNodes.length) section(dev);
  setInterval(() => { if (dev.classList.contains('open')) live(); }, 500);
}
