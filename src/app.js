'use strict';
/* =====================================================================
   Soft Robotics – interactive simulation suite
   Units: mm, kPa, N, g, s.   Y up.   three.js r147 (global THREE)
   ===================================================================== */
(function () {
const $ = id => document.getElementById(id);
const PI = Math.PI, D2R = PI / 180, V3 = THREE.Vector3;
THREE.ColorManagement.legacyMode = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
let DARK = (store.get('sr-theme') || 'dark') !== 'light';

/* ---------- coroutines (generator gets dt through yield) ---------- */
function* wait(t) { while (t > 0) t -= yield; }
function* tween(d, f, lin) { let t = 0; f(0); while (t < d) { t += yield; const k = Math.min(1, t / d); f(lin ? k : ease(k)); } }
function* waitUntil(cond) { while (!cond()) yield; }
class Co { constructor(g) { this.g = g; this.done = false; this.g.next(); } step(dt) { if (this.done) return false; const r = this.g.next(dt); if (r.done) this.done = true; return !this.done; } }

/* ---------- small helpers ---------- */
const std = (color, rough = .6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra));
function mesh(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false;
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  parent.add(m); return m;
}
function textSprite(text, h = 8, bg = '#1e6fd9', fg = '#ffffff') {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 44;
  g.font = `600 ${fs}px Segoe UI, Arial`; const w = Math.ceil(g.measureText(text).width) + 30;
  c.width = w; c.height = fs + 22; g.font = `600 ${fs}px Segoe UI, Arial`;
  g.fillStyle = bg; const r = 12; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, c.height, r); g.arcTo(w, c.height, 0, c.height, r); g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, 15, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(h * w / c.height, h, 1); s.renderOrder = 20; return s;
}
function bandTex(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#1e6fd9'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '800 64px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 68); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
function logger(id) {
  const el = $(id);
  return (msg, cls = 'ok') => {
    const d = document.createElement('div'); d.className = cls;
    d.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '  ' + msg;
    el.insertBefore(d, el.children[1] || null); while (el.children.length > 10) el.lastChild.remove();
  };
}
const setPill = (id, cls) => { $(id).className = 'pill ' + cls; };
function slider(id, fmt, cb) {
  const el = $(id), out = $('v_' + id);
  const f = () => { if (out) out.textContent = fmt(+el.value); cb && cb(+el.value); };
  el.addEventListener('input', f); f(); return el;
}

/* ---------- 2D chart ---------- */
function chart(cv, o) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 190;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const m = { l: 42, r: 10, t: 22, b: 30 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const X = x => m.l + x / o.xmax * pw, Y = y => m.t + ph - y / o.ymax * ph;
  const tx = css('--tx'), mut = css('--mut'), line = css('--line');
  g.font = '11px Segoe UI, Arial'; g.lineWidth = 1;
  g.strokeStyle = line; g.fillStyle = mut;
  for (let x = 0; x <= o.xmax + 1e-9; x += o.xt) { g.beginPath(); g.moveTo(X(x), m.t); g.lineTo(X(x), m.t + ph); g.stroke(); g.textAlign = 'center'; g.fillText(x, X(x), m.t + ph + 13); }
  for (let y = 0; y <= o.ymax + 1e-9; y += o.yt) { g.beginPath(); g.moveTo(m.l, Y(y)); g.lineTo(m.l + pw, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(y, m.l - 5, Y(y) + 4); }
  g.textAlign = 'center'; g.fillText(o.xl, m.l + pw / 2, H - 3);
  g.save(); g.translate(11, m.t + ph / 2); g.rotate(-PI / 2); g.fillText(o.yl, 0, 0); g.restore();
  g.textAlign = 'left'; g.fillStyle = tx; g.font = '600 11.5px Segoe UI, Arial'; g.fillText(o.title, m.l, 13);
  g.save(); g.beginPath(); g.rect(m.l, m.t, pw, ph); g.clip();
  (o.hl || []).forEach(h => { g.strokeStyle = h.c; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(m.l, Y(h.y)); g.lineTo(m.l + pw, Y(h.y)); g.stroke(); g.setLineDash([]); g.fillStyle = h.c; g.font = '11px Segoe UI'; g.textAlign = 'right'; g.fillText(h.label, m.l + pw - 4, Y(h.y) - 4); });
  (o.s || []).forEach(s => { g.strokeStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []); g.beginPath(); s.p.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); g.setLineDash([]);
    if (s.label) { const p = s.p[s.p.length - 1]; g.fillStyle = s.c; g.font = '10.5px Segoe UI'; g.textAlign = 'right'; g.fillText(s.label, Math.min(X(p[0]), m.l + pw) - 3, clamp(Y(p[1]) - 5, m.t + 10, m.t + ph)); } });
  g.restore();
  (o.d || []).forEach(d => { if (d.y > o.ymax) return; g.fillStyle = d.c; g.beginPath(); g.arc(X(d.x), Y(d.y), d.r || 4.5, 0, 2 * PI); g.fill(); if (d.ring) { g.strokeStyle = tx; g.lineWidth = 1.5; g.stroke(); }
    if (d.label) { g.font = '10.5px Segoe UI'; g.textAlign = 'left'; g.fillText(d.label, X(d.x) + 7, Y(d.y) + 4); } });
  if (o.note) { g.fillStyle = css('--warn'); g.font = '10.5px Segoe UI'; g.textAlign = 'right'; g.fillText(o.note, m.l + pw - 4, m.t + 12); }
}

/* =====================================================================
   Stage = one renderer + scene + camera + orbit controls
   ===================================================================== */
const STAGES = [];
function makeStage(id, o) {
  const el = $(id), canvas = el.querySelector('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color();
  (function () { // small procedural studio for reflections
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), new THREE.MeshBasicMaterial({ color: 0x3a4250, side: THREE.BackSide })));
    const pm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[0, 49, 0, 60, 1, 60], [-49, 10, 0, 1, 40, 70], [49, 15, 20, 1, 30, 40], [0, 10, 49, 70, 30, 1]].forEach(a => { const m = new THREE.Mesh(new THREE.BoxGeometry(a[3], a[4], a[5]), pm); m.position.set(a[0], a[1], a[2]); es.add(m); });
    const pg = new THREE.PMREMGenerator(r); scene.environment = pg.fromScene(es, .04).texture; pg.dispose();
  })();
  const camera = new THREE.PerspectiveCamera(o.fov || 34, 1, 2, 8000);
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .1; controls.maxPolarAngle = o.maxPolar || PI * .52;
  controls.minDistance = o.minD || 60; controls.maxDistance = o.maxD || 2000;
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x4a4f58, .75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(o.sun[0], o.sun[1], o.sun[2]); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sh = o.sh || 400;
  Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 10, far: 4000 });
  sun.shadow.bias = -.0005; sun.shadow.normalBias = .8; scene.add(sun); scene.add(sun.target); sun.target.position.set(o.target[0], 0, 0);
  const fill = new THREE.DirectionalLight(0x9fc0ff, .35); fill.position.set(-600, 400, -500); scene.add(fill);
  const floor = mesh(scene, new THREE.PlaneGeometry(o.floor || 2000, o.floor || 2000), std(0x1b222c, .85), o.target[0], o.floorY || 0, 0, { rx: -PI / 2, cast: false });
  let grid = null;
  const st = { el, r, scene, camera, controls, dirty: true, visible: true, update: null, tw: null, views: o.views, inset: null };
  st.view = (name, instant) => {
    const v = o.views[name]; if (!v) return;
    if (instant) { camera.position.set(...v[0]); controls.target.set(...v[1]); controls.update(); st.dirty = true; return; }
    st.tw = { t: 0, d: .8, p0: camera.position.clone(), t0: controls.target.clone(), p1: new V3(...v[0]), t1: new V3(...v[1]) };
  };
  st.theme = () => {
    scene.background.set(DARK ? 0x10151d : 0xeef1f5);
    floor.material.color.set(DARK ? 0x1c232d : 0xdfe5ec);
    if (grid) { scene.remove(grid); grid.geometry.dispose(); }
    grid = new THREE.GridHelper(o.floor || 2000, (o.floor || 2000) / (o.gridStep || 50), DARK ? 0x33404f : 0xc3ccd6, DARK ? 0x26303c : 0xd2d9e1);
    grid.position.set(o.target[0], (o.floorY || 0) + .3, 0); scene.add(grid);
    st.r.toneMappingExposure = DARK ? 1.05 : 1.0; st.dirty = true; st.onTheme && st.onTheme();
  };
  new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); st.dirty = true; }).observe(el);
  new IntersectionObserver(e => { st.visible = e[0].isIntersecting; st.dirty = true; }, { rootMargin: '150px' }).observe(el);
  controls.addEventListener('change', () => st.dirty = true);
  el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => st.view(b.dataset.v)));
  // overlay panels: controls drawer, notes, event log (all can be minimised)
  const dtog = () => { el.classList.toggle('dcol'); el.querySelector('.dtog').classList.toggle('on', !el.classList.contains('dcol')); };
  el.querySelectorAll('.dclose,.dopen,.dtog').forEach(b => b.addEventListener('click', dtog));
  if (window.innerWidth < 760) el.classList.add('dcol'); else el.querySelector('.dtog').classList.add('on');
  const ntog = () => { el.classList.toggle('nshow'); el.querySelector('.ntog').classList.toggle('on', el.classList.contains('nshow')); };
  el.querySelectorAll('.ntog,.nclose').forEach(b => b.addEventListener('click', ntog));
  el.querySelectorAll('.log h4').forEach(h => h.addEventListener('click', () => h.parentElement.classList.toggle('min')));
  el.querySelectorAll('details.dsec').forEach(d => d.addEventListener('toggle', () => st.onTheme && st.onTheme()));
  st.view(o.start, true); st.theme();
  STAGES.push(st); return st;
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  for (const s of STAGES) {
    if (s.update && s.update(dt)) s.dirty = true;
    if (!s.visible) continue;
    if (s.tw) { const w = s.tw; w.t += dt; const k = ease(Math.min(1, w.t / w.d)); s.camera.position.lerpVectors(w.p0, w.p1, k); s.controls.target.lerpVectors(w.t0, w.t1, k); if (w.t >= w.d) s.tw = null; s.dirty = true; }
    if (s.controls.update()) s.dirty = true;
    if (s.dirty) {
      s.r.render(s.scene, s.camera); s.dirty = false;
      const i = s.inset;
      if (i && i.on()) {                      // small top-view picture drawn into the same canvas
        const W = s.el.clientWidth, H = s.el.clientHeight, b = i.box.getBoundingClientRect(), e = s.el.getBoundingClientRect();
        const x = b.left - e.left, y = e.bottom - b.bottom, w = b.width, h = b.height;
        if (w > 10 && h > 10) {
          i.cam.aspect = w / h; i.cam.updateProjectionMatrix();
          s.r.setScissorTest(true); s.r.setScissor(x, y, w, h); s.r.setViewport(x, y, w, h);
          s.r.render(s.scene, i.cam); s.r.setScissorTest(false); s.r.setViewport(0, 0, W, H);
        }
      }
    }
  }
  requestAnimationFrame(frame);
}

/* =====================================================================
   PneuNet finger model (report Fig. 14): pitch 10 mm, chamber 8 mm long,
   strain-limiting layer 3 mm, width 20 mm. Constant-curvature bending.
   Local frame: x along the finger, chambers on +y, layer on -y.
   ===================================================================== */
const PITCH = 10, CH_L = 8, BASE_T = 3, FW = 20, SKIN_T = 1.6;
const K_REPORT = 3.6; // deg / kPa  (90° @ 25 kPa, 180° @ 50 kPa)
function arcPt(L, th, s, d) { if (th < 1e-5) return [s, d]; const R = L / th, f = s / R; return [(R + d) * Math.sin(f), -R + (R + d) * Math.cos(f)]; }
class Finger {
  constructor(n, h, mats) {
    this.n = n; this.h = h; this.L = n * PITCH; this.g = new THREE.Group(); this.ch = []; this.bs = []; this.sk = [];
    const bg = new THREE.BoxGeometry(PITCH + .5, BASE_T, FW); bg.translate(0, -BASE_T / 2, 0);
    const sg = new THREE.BoxGeometry(PITCH + .5, SKIN_T, FW); sg.translate(0, SKIN_T / 2, 0);
    this.shared = [bg, sg];
    for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(CH_L, h, FW - 1, 4, 6, 4); g.translate(0, h / 2 + SKIN_T * .6, 0);
      g.userData.b = Float32Array.from(g.attributes.position.array);
      const c = new THREE.Mesh(g, mats.skin); c.castShadow = true; c.receiveShadow = true; this.g.add(c); this.ch.push(c);
      const s = new THREE.Mesh(sg, mats.skin); s.castShadow = true; this.g.add(s); this.sk.push(s);
      const b = new THREE.Mesh(bg, mats.base); b.castShadow = true; b.receiveShadow = true; this.g.add(b); this.bs.push(b);
    }
    // end wall (closes the last chamber) and tip cap
    this.cap = new THREE.Mesh(new THREE.BoxGeometry(2, h * .5, FW), mats.skin); this.g.add(this.cap);
    this.pose(0, 0, 0, true);
  }
  point(s, d) { if (this.th < 1e-5) return new V3(s * (1 + this.str), d, 0); const p = arcPt(this.L, this.th, s, d); return new V3(p[0], p[1], 0); }
  place(o, s) { o.position.copy(this.point(s, 0)); o.rotation.z = this.th < 1e-5 ? 0 : -s / (this.L / this.th); }
  pose(th, bulge, str = 0, force) {
    if (!force && Math.abs(th - this.th) < 1e-4 && Math.abs(bulge - this.bul) < 1e-4 && Math.abs(str - this.str) < 1e-5) return false;
    this.th = th; this.bul = bulge; this.str = str;
    const k = th < 1e-5 ? 0 : PITCH * th / this.L, h = this.h;
    for (let i = 0; i < this.n; i++) {
      const s = (i + .5) * PITCH; this.place(this.ch[i], s); this.place(this.sk[i], s); this.place(this.bs[i], s);
      this.sk[i].scale.x = this.bs[i].scale.x = 1 + str;
      const geo = this.ch[i].geometry, a = geo.attributes.position.array, b = geo.userData.b;
      for (let j = 0; j < a.length; j += 3) {
        const x0 = b[j], y0 = b[j + 1], z0 = b[j + 2];
        const v = clamp((y0 - SKIN_T * .6) / h, 0, 1), u = x0 / (CH_L / 2), w = z0 / ((FW - 1) / 2), sb = Math.sin(PI * v);
        a[j] = x0 * (1 + y0 * k / CH_L * .92 + str * 1.1) + u * bulge * 1.15 * sb * (1 - .5 * w * w);
        a[j + 1] = y0 * (1 + bulge * .05);
        a[j + 2] = z0 * (1 + bulge * .09 * sb * (1 - .5 * u * u));
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    }
    this.place(this.cap, this.L - .5); this.cap.position.add(new V3(0, h * .25, 0).applyAxisAngle(new V3(0, 0, 1), this.cap.rotation.z));
    return true;
  }
  dispose() { this.ch.forEach(c => c.geometry.dispose()); this.shared.forEach(g => g.dispose()); this.cap.geometry.dispose(); }
}
const skinMat = () => new THREE.MeshPhysicalMaterial({ color: 0x2fc6b4, roughness: .38, metalness: 0, clearcoat: .4, clearcoatRoughness: .4, transparent: true, opacity: .93 });
const paperMat = () => std(0xd9d4c7, .9);

/* =====================================================================
   SIM 1 – PneuNet finger on a grid board (report Table 4: "photo on grid")
   ===================================================================== */
function sim1() {
  const st = makeStage('st1', {
    target: [55, 0, 0], sun: [120, 420, 320], sh: 220, floorY: -150, floor: 1200, gridStep: 20, start: 'iso', minD: 80, maxD: 900, maxPolar: PI * .62,
    views: { side: [[60, -30, 360], [60, -30, 0]], iso: [[240, 110, 290], [55, -30, 0]], top: [[60, 380, 1], [60, -30, 0]] }
  });
  const sc = st.scene, log = logger('s1log');
  const mats = { skin: skinMat(), base: paperMat() };
  // grid board 260 x 200 mm, 10 mm squares (test plan: photo of the finger on a grid)
  const bt = (() => {
    const c = document.createElement('canvas'), pxmm = 4; c.width = 260 * pxmm; c.height = 200 * pxmm; const g = c.getContext('2d');
    g.fillStyle = '#f7f8f6'; g.fillRect(0, 0, c.width, c.height);
    for (let x = 0; x <= 260; x += 5) { g.strokeStyle = x % 50 === 0 ? '#5d7a99' : x % 10 === 0 ? '#a9bccd' : '#dde5ec'; g.lineWidth = x % 50 === 0 ? 2.5 : 1.2; g.beginPath(); g.moveTo(x * pxmm, 0); g.lineTo(x * pxmm, c.height); g.stroke(); }
    for (let y = 0; y <= 200; y += 5) { g.strokeStyle = y % 50 === 0 ? '#5d7a99' : y % 10 === 0 ? '#a9bccd' : '#dde5ec'; g.lineWidth = y % 50 === 0 ? 2.5 : 1.2; g.beginPath(); g.moveTo(0, y * pxmm); g.lineTo(c.width, y * pxmm); g.stroke(); }
    g.fillStyle = '#3d5670'; g.font = '600 22px Segoe UI'; // origin at finger root: board x -60..200, y -150..50
    for (let x = -50; x <= 200; x += 50) g.fillText(x + ' mm', (x + 60) * pxmm + 4, 50 * pxmm - 6);
    for (let y = -150; y <= 50; y += 50) if (y) g.fillText(y + ' mm', 62 * pxmm - 58, (50 - y) * pxmm - 6);
    g.fillStyle = '#1e6fd9'; g.font = '800 26px Segoe UI'; g.fillText('TEST GRID  ·  10 mm squares', 8, c.height - 12);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  })();
  const board = mesh(sc, new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ map: bt, roughness: .9 }), 70, -50, -16, { cast: false });
  mesh(sc, new THREE.BoxGeometry(266, 206, 4), std(0x3a4654, .7), 70, -50, -19);
  // mount block + air tube
  const alu = std(0xb8c0ca, .35, .8);
  let mount = null; const tubeM = std(0x1e6fd9, .45);
  const tube = new THREE.Group(); sc.add(tube);
  mesh(tube, new THREE.CylinderGeometry(3, 3, 70, 16), tubeM, -60, 6, 0, { rz: PI / 2 });
  mesh(tube, new THREE.CylinderGeometry(3, 3, 150, 16), tubeM, -95, -69, 0);
  mesh(tube, new THREE.TorusGeometry(10, 3, 10, 20, PI / 2), tubeM, -95 + 10, -4, 0, { rz: PI / 2 });
  const labAir = textSprite('air in (p)', 7, '#e5484d'); labAir.position.set(-70, 20, 0); sc.add(labAir);
  const labCh = textSprite('air chambers (silicone)', 7); sc.add(labCh);
  const labBase = textSprite('strain-limiting layer', 7, '#5a6876'); sc.add(labBase);
  const labTip = textSprite('θ = 0°', 7, '#0b7fb3'); sc.add(labTip);
  let finger = null; const traces = [];
  const S = { P: 0, valve: 'closed', auto: null, last: -1, key: '' };
  const p1 = $('p1'), e1 = $('e1'), n1 = $('n1'), h1 = $('h1'), lay = $('lay1'), mode = $('mode1');
  const par = () => { const e = +e1.value, n = +n1.value, h = +h1.value, L = n * PITCH, g = h * (h / 2 + 1.5) / (16 * 9.5); return { e, n, h, L, g, k: K_REPORT * g * (L / 100) / e, layer: lay.checked, rate: mode.value === 'fast' ? 50 / .05 : 50 / 2.5 }; };
  function build() {
    const p = par();
    if (finger) { sc.remove(finger.g); finger.dispose(); }
    finger = new Finger(p.n, p.h, mats); sc.add(finger.g);
    if (mount) { sc.remove(mount); }
    mount = mesh(sc, new THREE.BoxGeometry(24, p.h + 14, FW + 14), alu, -12, p.h / 2 - 2, 0);
    S.last = -1;
  }
  function calc(P) {
    const p = par(); const thDeg = p.layer ? p.k * P : 0;
    return { p, thDeg: Math.min(thDeg, 340), thRaw: thDeg, str: p.layer ? 0 : .004 * P / p.e, bul: clamp(P / (50 * p.e), 0, 1.4), F: p.layer ? (P / 60) * p.g * (100 / p.L) : 0 };
  }
  function applyPose() {
    const c = calc(S.P);
    finger.pose(c.thDeg * D2R, c.bul, c.str);
    const L = c.p.L, h = c.p.h;
    labCh.position.copy(finger.point(L * .3, h + 12)); labBase.position.copy(finger.point(L * .6, -14));
    const tp = finger.point(L, 0); labTip.position.set(tp.x + 14, tp.y - 6, 12);
    const txt = 'θ = ' + c.thRaw.toFixed(0) + '°'; if (labTip.userData.t !== txt) { labTip.userData.t = txt; labTip.material.map.dispose(); const s2 = textSprite(txt, 7, '#0b7fb3'); labTip.material.map = s2.material.map; labTip.material.needsUpdate = true; labTip.scale.copy(s2.scale); s2.material.dispose(); }
    return c;
  }
  function readouts(c) {
    $('s1P').textContent = S.P.toFixed(1) + ' kPa'; $('s1th').textContent = c.thRaw.toFixed(0) + '°'; $('s1F').textContent = c.F.toFixed(2) + ' N';
    $('s1g').textContent = S.P.toFixed(1) + ' / 60 kPa'; $('s1bar').style.width = clamp(S.P / 60 * 100, 0, 100) + '%';
  }
  function results() {
    const p = par(), Ps = +p1.value, c = calc(Ps);
    $('r1L').textContent = p.L + ' mm'; $('r1k').textContent = p.layer ? p.k.toFixed(2) + ' °/kPa' : '0 (no bending)';
    $('r1th').textContent = c.thRaw.toFixed(0) + '°';
    $('r1R').textContent = c.thRaw > .5 ? (p.L / (c.thRaw * D2R)).toFixed(0) + ' mm' : '∞ (straight)';
    $('r1F').textContent = c.F.toFixed(2) + ' N';
    $('r1t').textContent = (Ps / p.rate).toFixed(Ps / p.rate < .2 ? 3 : 1) + ' s';
    const v = $('r1v');
    if (!p.layer) { v.className = 'verdict ng'; v.textContent = 'No strain-limiting layer: the finger only gets longer (+' + (c.str * 100).toFixed(0) + ' %) and does not curl.'; }
    else {
      const p180 = 180 / p.k;
      if (c.thRaw > 340) { v.className = 'verdict cl'; v.textContent = 'Above ~340° the finger touches itself – outside the linear model.'; }
      else if (p180 <= 60) { v.className = 'verdict ok'; v.textContent = 'Full curl (180°) at p ≈ ' + p180.toFixed(0) + ' kPa' + (Math.abs(p180 - 50) < 1 ? ' – matches report Fig. 16.' : ' (report design: 50 kPa).'); }
      else { v.className = 'verdict cl'; v.textContent = 'Full curl would need ' + p180.toFixed(0) + ' kPa – above the 60 kPa range of the report.'; }
    }
    drawChart();
  }
  function drawChart() {
    const p = par(), c = calc(S.P), ymax = 360;
    chart($('c1'), {
      title: 'Bending angle θ vs pressure (linear model)', xl: 'pressure p [kPa]', yl: 'θ [deg]', xmax: 60, ymax, xt: 10, yt: 90,
      hl: [{ y: 90, c: css('--mut'), label: '90°' }, { y: 180, c: css('--mut'), label: '180°' }],
      s: [{ p: [[0, 0], [60, K_REPORT * 60]], c: css('--mut'), dash: [4, 4], w: 1.5, label: 'report design' },
          { p: [[0, 0], [60, (p.layer ? p.k : 0) * 60]], c: '#2fc6b4', w: 2.5 }],
      d: [{ x: 25, y: 90, c: '#f0b040', label: 'report' }, { x: 50, y: 180, c: '#f0b040', label: 'report' }, { x: S.P, y: c.thRaw, c: '#1e6fd9', r: 6, ring: true }]
    });
  }
  // valve logic + auto cycle
  function setValve(v, msg) { S.valve = v; if (msg) log(msg, v === 'vent' ? 'cl' : 'ok'); }
  $('s1fill').onclick = () => { stopAuto(); setValve('fill', 'Valve 1 open – filling to ' + p1.value + ' kPa'); };
  $('s1hold').onclick = () => { stopAuto(); setValve('closed', 'Valves closed – holding ' + S.P.toFixed(1) + ' kPa'); };
  $('s1vent').onclick = () => { stopAuto(); setValve('vent', 'Valve 2 open – venting to atmosphere'); };
  function stopAuto() { if (S.auto) { S.auto = null; $('s1auto').classList.remove('on'); } }
  $('s1auto').onclick = () => {
    if (S.auto) { stopAuto(); setValve('closed', 'Auto cycle stopped'); return; }
    $('s1auto').classList.add('on'); log('Auto cycle: inflate → hold → vent', 'ok');
    S.auto = new Co((function* () { for (;;) { S.valve = 'fill'; yield* waitUntil(() => Math.abs(S.P - +p1.value) < .05); yield* wait(1.2); S.valve = 'vent'; yield* waitUntil(() => S.P < .05); yield* wait(.8); } })());
  };
  $('s1reset').onclick = () => { stopAuto(); S.P = 0; S.valve = 'closed'; traces.forEach(t => { sc.remove(t); t.traverse(o => { o.geometry && o.geometry.dispose(); }); }); traces.length = 0; st.view('iso'); log('Reset', 'cl'); S.last = -1; };
  $('s1xray').onclick = e => { e.target.classList.toggle('on'); const x = e.target.classList.contains('on'); mats.skin.opacity = x ? .35 : .93; mats.skin.depthWrite = !x; st.dirty = true; };
  $('s1lab').onclick = e => { e.target.classList.toggle('on'); const on = e.target.classList.contains('on'); [labAir, labCh, labBase, labTip].forEach(l => l.visible = on); st.dirty = true; };
  $('s1trace').onclick = () => {
    const c = calc(S.P), L = c.p.L, pts = [];
    for (let s = 0; s <= L; s += 2) { const q = arcPt(L, c.thDeg * D2R, s, -BASE_T); pts.push(new V3(q[0] * (c.thDeg < 1e-3 ? 1 + c.str : 1), q[1], FW / 2 + 1)); }
    const col = new THREE.Color().setHSL(.6 - clamp(S.P / 60, 0, 1) * .6, .8, .5);
    const gr = new THREE.Group();
    gr.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col })));
    const lb = textSprite(S.P.toFixed(0) + ' kPa', 5.5, '#' + col.getHexString()); lb.position.copy(pts[pts.length - 1]).add(new V3(0, -6, 0)); gr.add(lb);
    sc.add(gr); traces.push(gr); if (traces.length > 8) { const o = traces.shift(); sc.remove(o); }
    log('Shape traced at ' + S.P.toFixed(1) + ' kPa (θ = ' + c.thRaw.toFixed(0) + '°)', 'ok'); st.dirty = true;
  };
  slider('p1', v => v + ' kPa', () => results());
  slider('e1', v => v.toFixed(2) + '×', () => { S.last = -1; results(); });
  slider('n1', v => v, () => { build(); results(); });
  slider('h1', v => v + ' mm', () => { build(); results(); });
  lay.onchange = () => { S.last = -1; results(); log(lay.checked ? 'Strain-limiting layer ON' : 'Strain-limiting layer OFF – finger can only stretch', lay.checked ? 'ok' : 'ng'); };
  mode.onchange = () => { results(); log(mode.value === 'fast' ? 'Fast PneuNet supply (≈ 50 ms)' : 'Lab pump supply (≈ 2–3 s)', 'cl'); };
  st.onTheme = () => drawChart();
  build(); results();
  st.update = dt => {
    if (S.auto) S.auto.step(dt);
    const p = par(), target = S.valve === 'fill' ? +p1.value : S.valve === 'vent' ? 0 : S.P;
    if (S.valve !== 'closed') { const d = target - S.P, stp = p.rate * dt; S.P = Math.abs(d) <= stp ? target : S.P + Math.sign(d) * stp; }
    let stt, cls;
    if (S.valve === 'fill') { if (Math.abs(S.P - target) < .05) { stt = 'Holding set-point (PID)'; cls = 'ok'; } else { stt = 'Inflating – valve 1 open'; cls = 'cl'; } }
    else if (S.valve === 'vent') { if (S.P < .05) { stt = 'Vented – finger straight'; cls = 'idle'; } else { stt = 'Venting – valve 2 open'; cls = 'cl'; } }
    else { stt = S.P > .05 ? 'Valves closed – holding' : 'Idle – valve closed'; cls = S.P > .05 ? 'ok' : 'idle'; }
    if (!p.layer && S.P > 5) { cls = 'ng'; }
    $('s1state').textContent = stt; setPill('s1pill', cls);
    const key = S.P.toFixed(3) + '|' + e1.value + '|' + lay.checked;
    if (key !== S.key || S.last < 0) { S.key = key; S.last = 1; const c = applyPose(); readouts(c); drawChart(); return true; }
    return false;
  };
  return { st, S };
}

/* =====================================================================
   Shared gantry for sims 2 & 3
   ===================================================================== */
function gantry(sc, span, H, label) {
  const frame = std(0x3a4654, .55, .4), alu = std(0xb8c0ca, .35, .8);
  [-span, span].forEach(x => { mesh(sc, new THREE.BoxGeometry(30, H, 30), frame, x, H / 2, 0); mesh(sc, new THREE.BoxGeometry(80, 10, 80), frame, x, 5, 0); });
  mesh(sc, new THREE.BoxGeometry(2 * span + 30, 34, 40), frame, 0, H + 17, 0);
  const band = new THREE.Mesh(new THREE.PlaneGeometry(220, 26), new THREE.MeshBasicMaterial({ map: bandTex(label) })); band.position.set(0, H + 17, 20.5); sc.add(band);
  const car = mesh(sc, new THREE.BoxGeometry(60, 50, 60), alu, 0, H + 17, 0);
  const rodG = new THREE.CylinderGeometry(9, 9, 1, 20); rodG.translate(0, .5, 0);
  const rod = mesh(sc, rodG, alu, 0, 0, 0);
  // signal tower on the left post (green = running, yellow = paused, red = fault)
  const tw = new THREE.Group(); tw.position.set(-span, H + 34, 0); sc.add(tw);
  const lamps = [0xff3344, 0xffbb22, 0x22dd66].map((c, i) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .05, roughness: .4 }); mesh(tw, new THREE.CylinderGeometry(9, 9, 16, 18), m, 0, 12 + (2 - i) * 17, 0); return m; });
  mesh(tw, new THREE.CylinderGeometry(4, 4, 8, 10), frame, 0, 2, 0);
  return {
    car, rod, H, lamps,
    set(x, topY) { car.position.x = x; rod.position.set(x, topY, 0); rod.scale.y = Math.max(1, H - topY); },
    tower(state) { const on = { r: state === 'ng', y: state === 'cl', g: state === 'ok' }; lamps[0].emissiveIntensity = on.r ? 2.2 : .05; lamps[1].emissiveIntensity = on.y ? 2.2 : .05; lamps[2].emissiveIntensity = on.g ? 2.2 : .05; }
  };
}
function speedButtons(root, S) {
  root.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => { root.querySelectorAll('[data-sp]').forEach(x => x.classList.remove('on')); b.classList.add('on'); S.speed = +b.dataset.sp; }));
}

/* =====================================================================
   SIM 2 – soft food gripper (pick & place)
   ===================================================================== */
const OBJ2 = {
  straw: { name: 'strawberry', mass: 20, hw: 15, top: 34, fragile: true },
  egg: { name: 'egg', mass: 60, hw: 22, top: 58, fragile: true },
  apple: { name: 'small apple', mass: 100, hw: 35, top: 66, fragile: false },
  bottle: { name: 'bottle of water', mass: 500, hw: 33, top: 200, fragile: false }
};
function makeObj2(key) {
  const g = new THREE.Group(); let body;
  if (key === 'straw') {
    const prof = [[0, 0], [5, 1.5], [10, 6], [13.5, 13], [15, 21], [14, 27], [10, 32], [0, 34]].map(p => new THREE.Vector2(p[0], p[1]));
    body = mesh(g, new THREE.LatheGeometry(prof, 28), std(0xd42a3c, .45));
    for (let i = 0; i < 6; i++) { const l = mesh(g, new THREE.ConeGeometry(4, 12, 4), std(0x2f8f3a, .7), 0, 34, 0); l.rotation.set(PI / 2 - .25, 0, 0); l.position.set(Math.sin(i) * 5, 34, Math.cos(i) * 5); l.lookAt(Math.sin(i) * 20, 36, Math.cos(i) * 20); l.rotateX(PI / 2); }
  } else if (key === 'egg') {
    const prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * PI; prof.push(new THREE.Vector2(22 * Math.sin(t) * (1 + .08 * Math.cos(t)) + (i === 0 || i === 24 ? 0 : 0), 29 - 29 * Math.cos(t))); }
    body = mesh(g, new THREE.LatheGeometry(prof, 32), std(0xf1e3c8, .55));
  } else if (key === 'apple') {
    const ag = new THREE.SphereGeometry(35, 32, 24); ag.scale(1, .94, 1); ag.translate(0, 33, 0);
    body = mesh(g, ag, std(0xb8262b, .4));
    mesh(g, new THREE.CylinderGeometry(1.5, 2, 12, 8), std(0x5a3b22, .8), 0, 70, 0);
    mesh(g, new THREE.SphereGeometry(6, 10, 6).scale(1.6, .3, .8), std(0x3d9a3d, .7), 7, 72, 0, { rz: .4 });
  } else {
    const prof = [[0, 0], [31, 0], [33, 4], [33, 150], [29, 165], [16, 180], [13, 186], [13, 196], [0, 196]].map(p => new THREE.Vector2(p[0], p[1]));
    body = mesh(g, new THREE.LatheGeometry(prof, 36), new THREE.MeshPhysicalMaterial({ color: 0xbfe3f7, roughness: .1, transparent: true, opacity: .45, depthWrite: false }));
    body.renderOrder = 3;
    mesh(g, new THREE.CylinderGeometry(30, 30, 150, 28), std(0x4aa3df, .2, 0, { transparent: true, opacity: .35, depthWrite: false }), 0, 78, 0).renderOrder = 2;
    mesh(g, new THREE.CylinderGeometry(14, 14, 12, 20), std(0x1e6fd9, .5), 0, 200, 0);
  }
  g.userData.body = body; return g;
}
/* ---------- delta (parallel) robot, as seen in video 2 (0:24–0:40) ---------- */
function deltaRobot(sc, DB, label) {
  const rb = 120, re = 48, La = 260, Lb = 640, W = 36, Y = new V3(0, 1, 0);
  const frame = std(0x3a4654, .55, .4), alu = std(0xb8c0ca, .35, .8), armM = std(0xe3e7ec, .38, .2), dark = std(0x2b3440, .6, .3);
  const PX = 470, Z0 = -330, Z1 = 560, TOP = DB + 140, n0 = sc.children.length;
  [[-PX, Z0], [PX, Z0], [-PX, Z1], [PX, Z1]].forEach(([x, z]) => { mesh(sc, new THREE.BoxGeometry(40, TOP, 40), frame, x, TOP / 2, z); mesh(sc, new THREE.BoxGeometry(90, 8, 90), frame, x, 4, z); });
  [Z0, Z1].forEach(z => mesh(sc, new THREE.BoxGeometry(2 * PX + 40, 40, 40), frame, 0, TOP, z));
  [-PX, PX].forEach(x => mesh(sc, new THREE.BoxGeometry(40, 40, Z1 - Z0), frame, x, TOP, (Z0 + Z1) / 2));
  [-150, 150].forEach(z => mesh(sc, new THREE.BoxGeometry(2 * PX, 34, 34), frame, 0, TOP - 2, z));
  mesh(sc, new THREE.CylinderGeometry(200, 200, 26, 6), frame, 0, DB + 62, 0);
  mesh(sc, new THREE.CylinderGeometry(150, 175, 40, 6), dark, 0, DB + 30, 0);
  const band = new THREE.Mesh(new THREE.PlaneGeometry(300, 34), new THREE.MeshBasicMaterial({ map: bandTex(label) })); band.position.set(0, TOP, Z1 + 20.6); sc.add(band);
  const arms = [0, 1, 2].map(i => {
    const ph = PI / 2 + i * 2 * PI / 3, ur = new V3(Math.cos(ph), 0, Math.sin(ph)), ut = new V3(-Math.sin(ph), 0, Math.cos(ph)), B = new V3(rb * ur.x, DB, rb * ur.z);
    const mo = mesh(sc, new THREE.CylinderGeometry(34, 34, 96, 22), dark, B.x - ut.x * 20, B.y, B.z - ut.z * 20); mo.quaternion.setFromUnitVectors(Y, ut);
    const up = new THREE.Group(); up.position.copy(B); up.rotation.order = 'YZX'; up.rotation.y = -ph; sc.add(up);
    mesh(up, new THREE.BoxGeometry(La + 20, 30, 24), armM, La / 2, 0, 0);
    mesh(up, new THREE.CylinderGeometry(10, 10, W + 14, 14), alu, La, 0, 0, { rx: PI / 2 });
    const rods = [0, 1].map(() => mesh(sc, new THREE.CylinderGeometry(5, 5, 1, 10), alu));
    return { ur, ut, B, up, rods };
  });
  const eff = new THREE.Group(); sc.add(eff);
  mesh(eff, new THREE.CylinderGeometry(re + 16, re + 16, 14, 6), alu, 0, 0, 0);
  arms.forEach(a => mesh(eff, new THREE.CylinderGeometry(7, 7, W + 14, 12), alu, a.ur.x * re, 0, a.ur.z * re).quaternion.setFromUnitVectors(Y, a.ut));
  mesh(eff, new THREE.CylinderGeometry(16, 16, 14, 16), dark, 0, -12, 0);
  // blue air hose, effector → base (redrawn when the robot moves)
  const hoseM = std(0x2d6fe0, .45); let hose = null;
  // signal tower on a front post
  const tw = new THREE.Group(); tw.position.set(-PX, TOP + 20, Z1); sc.add(tw);
  const lamps = [0xff3344, 0xffbb22, 0x22dd66].map((c, i) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .05, roughness: .4 }); mesh(tw, new THREE.CylinderGeometry(10, 10, 18, 18), m, 0, 12 + (2 - i) * 19, 0); return m; });
  // the robot lives on layer 1: the main camera sees it, the top-view inset looks through it
  sc.children.slice(n0).forEach(o => o.traverse(c => c.layers.set(1)));
  const tmpE = new V3(), tmpP = new V3(), tmpD = new V3();
  function set(P) {
    for (const a of arms) {
      const Pi = P.clone().addScaledVector(a.ur, re), d = Pi.clone().sub(a.B);
      const dr = d.dot(a.ur), dt = d.dot(a.ut), dy = d.y;
      const A = -2 * La * dr, Bc = 2 * La * dy, C = Lb * Lb - La * La - dr * dr - dt * dt - dy * dy, R = Math.hypot(A, Bc);
      const al = Math.atan2(Bc, A) + Math.acos(clamp(C / R, -1, 1));
      a.up.rotation.z = -al;
      const E = a.B.clone().addScaledVector(a.ur, La * Math.cos(al)); E.y -= La * Math.sin(al);
      [-1, 1].forEach((s, k) => {
        tmpE.copy(E).addScaledVector(a.ut, s * W / 2); tmpP.copy(Pi).addScaledVector(a.ut, s * W / 2);
        const r = a.rods[k]; r.position.copy(tmpE).add(tmpP).multiplyScalar(.5);
        tmpD.copy(tmpP).sub(tmpE); r.scale.set(1, tmpD.length(), 1); r.quaternion.setFromUnitVectors(Y, tmpD.normalize());
      });
    }
    eff.position.copy(P);
    if (hose) { sc.remove(hose); hose.geometry.dispose(); }
    const c = new THREE.CatmullRomCurve3([new V3(P.x + 30, P.y + 8, P.z + 30), new V3(P.x * .6 + 90, (P.y + DB) / 2 + 40, P.z * .6 + 70), new V3(110, DB + 40, 110)]);
    hose = mesh(sc, new THREE.TubeGeometry(c, 24, 4, 6), hoseM, 0, 0, 0, { cast: false }); hose.layers.set(1);
  }
  return {
    set, eff, lamps,
    tower(state) { const on = { r: state === 'ng', y: state === 'cl', g: state === 'ok' }; lamps[0].emissiveIntensity = on.r ? 2.2 : .05; lamps[1].emissiveIntensity = on.y ? 2.2 : .05; lamps[2].emissiveIntensity = on.g ? 2.2 : .05; }
  };
}

/* ---------- belt conveyor (flow left → right, +X) ---------- */
function conveyor(sc, x0, x1, w, top, sensX) {
  const len = x1 - x0, cx = (x0 + x1) / 2, alu = std(0xaab3bd, .35, .75), dark = std(0x2b3440, .6, .3);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#eceef0'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.4)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.fillStyle = '#c4cbd3'; g.fillRect(0, 0, 10, 256);                 // a seam every 100 mm shows the belt motion
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(len / 100, w / 100); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  mesh(sc, new THREE.PlaneGeometry(len, w), new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }), cx, top, 0, { rx: -PI / 2, cast: false });
  mesh(sc, new THREE.BoxGeometry(len, 14, w - 4), dark, cx, top - 8, 0);
  [x0, x1].forEach(x => mesh(sc, new THREE.CylinderGeometry(9, 9, w, 18), alu, x, top - 9, 0, { rx: PI / 2 }));
  [-1, 1].forEach(s => {
    mesh(sc, new THREE.BoxGeometry(len + 20, 30, 10), alu, cx, top - 16, s * (w / 2 + 6));          // side frame
    mesh(sc, new THREE.BoxGeometry(len - 40, 8, 6), alu, cx, top + 22, s * (w / 2 + 8));            // side guide rail
    for (let x = x0 + 60; x < x1; x += 260) mesh(sc, new THREE.BoxGeometry(6, 26, 6), alu, x, top + 8, s * (w / 2 + 8));
    for (let x = x0 + 40; x <= x1 - 40; x += Math.max(200, (len - 80) / 4)) mesh(sc, new THREE.BoxGeometry(30, top - 30, 30), alu, x, (top - 30) / 2, s * (w / 2 - 10));
  });
  mesh(sc, new THREE.CylinderGeometry(34, 34, 90, 20), dark, x1 - 30, top - 45, -(w / 2 + 50), { rx: PI / 2 }); // drive motor
  mesh(sc, new THREE.BoxGeometry(60, 60, 40), dark, x1 - 30, top - 45, -(w / 2 + 16));
  // photo-eye sensor across the belt
  [-1, 1].forEach(s => { mesh(sc, new THREE.BoxGeometry(14, 60, 14), dark, sensX, top + 30, s * (w / 2 + 22)); mesh(sc, new THREE.BoxGeometry(18, 16, 18), std(0xf0b040, .5), sensX, top + 52, s * (w / 2 + 22)); });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3344, transparent: true, opacity: .8 });
  mesh(sc, new THREE.CylinderGeometry(1.2, 1.2, w + 44, 6), beamMat, sensX, top + 25, 0, { rx: PI / 2, cast: false });
  return { tex, beamMat };
}

/* =====================================================================
   SIM 2 – soft food gripper on a delta robot over a conveyor
   ===================================================================== */
function sim2() {
  const BELT_TOP = 110, BX0 = -660, BX1 = 480, BW = 260, PICK_X = 0, REACH = 250, SENSE_X = -230, DB = 900;
  const SAFE = BELT_TOP + 330, TRAY = { x: 40, z: 340 }, TRAY_FLOOR = BELT_TOP + 8, SLOTS = [];
  [-125, 0, 125].forEach(dx => [-60, 60].forEach(dz => SLOTS.push([TRAY.x + dx, TRAY.z + dz])));
  const st = makeStage('st2', {
    target: [0, 0, 100], sun: [400, 1500, 900], sh: 900, floor: 3600, gridStep: 50, start: 'iso', minD: 150, maxD: 3800, fov: 36,
    views: { iso: [[760, 980, 1800], [-40, 250, 120]], close: [[300, 330, 560], [0, 170, 30]], front: [[0, 520, 1850], [-60, 420, 100]], top: [[0, 2500, 101], [-60, 0, 100]] }
  });
  const sc = st.scene, log = logger('s2log');
  st.camera.layers.enable(1);
  const robot = deltaRobot(sc, DB, 'SOFT FOOD GRIPPER');
  const belt = conveyor(sc, BX0, BX1, BW, BELT_TOP, SENSE_X);
  // tray on a stand beside the belt (yellow, as in the video)
  const stand = std(0x9aa3ad, .4, .6), trayM = std(0xf2c230, .55);
  mesh(sc, new THREE.BoxGeometry(420, 10, 300), stand, TRAY.x, BELT_TOP - 6, TRAY.z);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => mesh(sc, new THREE.BoxGeometry(24, BELT_TOP - 10, 24), stand, TRAY.x + a * 190, (BELT_TOP - 10) / 2, TRAY.z + b * 130));
  mesh(sc, new THREE.BoxGeometry(400, 7, 280), trayM, TRAY.x, BELT_TOP + 4, TRAY.z);
  [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => mesh(sc, new THREE.BoxGeometry(a ? 7 : 400, 36, b ? 7 : 280), trayM, TRAY.x + a * 197, BELT_TOP + 22, TRAY.z + b * 137));
  // reject bin at the belt end (clear plastic, as in the video 1:10–1:18)
  const binM = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, roughness: .1, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide });
  const BIN = { x0: BX1 - 10, x1: BX1 + 210, z: 160, h: 90 };
  mesh(sc, new THREE.BoxGeometry(BIN.x1 - BIN.x0, 4, 2 * BIN.z), binM, (BIN.x0 + BIN.x1) / 2, 2, 0, { cast: false });
  [[BIN.x0, 0, 4, 2 * BIN.z], [BIN.x1, 0, 4, 2 * BIN.z]].forEach(a => mesh(sc, new THREE.BoxGeometry(a[2], BIN.h, a[3]), binM, a[0], BIN.h / 2, 0, { cast: false }).renderOrder = 3);
  [-BIN.z, BIN.z].forEach(z => mesh(sc, new THREE.BoxGeometry(BIN.x1 - BIN.x0, BIN.h, 4), binM, (BIN.x0 + BIN.x1) / 2, BIN.h / 2, z, { cast: false }).renderOrder = 3);
  const labs = [['PRODUCT IN →', BX0 + 90, BELT_TOP + 70, -BW / 2 - 40, '#2c3542'], ['SENSOR', SENSE_X, BELT_TOP + 92, BW / 2 + 22, '#b27500'], ['TRAY (placed)', TRAY.x, BELT_TOP + 82, TRAY.z + 150, '#1e6fd9'], ['REJECT BIN', (BIN.x0 + BIN.x1) / 2, BIN.h + 34, BIN.z, '#d42c39']];
  labs.forEach(l => { const s = textSprite(l[0], 20, l[4]); s.position.set(l[1], l[2], l[3]); sc.add(s); });
  // top-view inset camera, fixed on the robot frame and looking down
  const icam = new THREE.PerspectiveCamera(24, 1.5, 100, 4000); icam.up.set(0, 0, -1); icam.position.set(-60, 1900, 150); icam.lookAt(-60, 0, 150);
  st.inset = { cam: icam, box: st.el.querySelector('.inset'), on: () => st.el.classList.contains('ishow') };
  st.el.classList.add('ishow');
  // gripper hub (hangs under the robot's moving plate)
  const hub = new THREE.Group(); sc.add(hub);
  const alu = std(0xb8c0ca, .35, .8), dark = std(0x2b3440, .6, .3);
  let hubParts = [], fingers = [], jaws = [];
  const mats = { skin: skinMat(), base: paperMat() };
  const S = { run: false, pause: false, speed: 1, co: null, P: 0, th: 0, ok: 0, fail: 0, miss: 0, hub: { x: PICK_X, y: SAFE, z: 0 }, time: 0, jaw: 60, beltV: 0, claim: null, track: null, cur: null, trayN: 0, items: [] };
  const items = S.items;
  const obj2 = $('obj2'), type2 = $('type2'), nf2 = $('nf2'), p2 = $('p2'), r2 = $('r2'), mode2 = $('mode2'), w2 = $('w2'), vb2 = $('vb2'), sync2 = $('sync2'), feed2 = $('feed2');
  const KEYS = ['straw', 'egg', 'apple', 'bottle'];
  const par = () => ({ soft: type2.value === 'soft', n: +nf2.value, P: +p2.value, r0: +r2.value, fast: mode2.value === 'fast', w: +w2.value, v: +vb2.value, sync: sync2.checked });
  const selKey = () => obj2.value === 'mix' ? (S.cur ? S.cur.key : 'egg') : obj2.value;
  function buildGripper() {
    const p = par();
    fingers.forEach(f => f.dispose()); fingers = []; jaws = [];
    hubParts.forEach(m => hub.remove(m)); hubParts = [];
    hubParts.push(mesh(hub, new THREE.CylinderGeometry(14, 14, 14, 16), alu, 0, 34, 0));
    if (p.soft) {
      hubParts.push(mesh(hub, new THREE.CylinderGeometry(p.r0 + 22, p.r0 + 22, 22, 36), alu, 0, 17, 0));
      for (let i = 0; i < p.n; i++) {
        const arm = new THREE.Group(); arm.rotation.y = i * 2 * PI / p.n + PI / 2; hub.add(arm); hubParts.push(arm);
        const f = new Finger(10, 16, mats); f.g.rotation.z = -PI / 2; f.g.position.set(p.r0, 0, 0); arm.add(f.g); fingers.push(f);
        mesh(arm, new THREE.BoxGeometry(26, 10, 28), dark, p.r0 + 8, 3, 0);
      }
    } else {
      hubParts.push(mesh(hub, new THREE.BoxGeometry(170, 26, 46), alu, 0, 19, 0));
      for (const s of [-1, 1]) { const j = mesh(hub, new THREE.BoxGeometry(14, 70, 30), dark, s * 67, -35, 0); jaws.push(j); hubParts.push(j); }
    }
    S.th = 0; poseGripper();
  }
  function poseGripper() {
    if (par().soft) fingers.forEach(f => f.pose(S.th, clamp(S.P / 50, 0, 1.2), 0));
    else if (jaws.length) { const x = S.jaw + 7; jaws[0].position.x = -x; jaws[1].position.x = x; }
  }
  const rootY = (o, soft) => soft ? Math.max(105, o.top + 8) : Math.max(75, o.top + 5);
  // radial-plane outline of the product (x = distance from axis, y = height above its base)
  function sdf2(key, x, y) {
    x = Math.abs(x);
    if (key === 'straw') return (Math.hypot(x / 15, (y - 18) / 17) - 1) * 15;
    if (key === 'egg') return (Math.hypot(x / 22, (y - 29) / 29) - 1) * 22;
    if (key === 'apple') return (Math.hypot(x / 35, (y - 33) / 33) - 1) * 33;
    const body = Math.max(x - 33, Math.abs(y - 82.5) - 82.5), neck = Math.max(x - 13, Math.abs(y - 182) - 14); return Math.min(body, neck);
  }
  function contactTheta(p, key, thFree) {
    const ry = rootY(OBJ2[key], true), step = .5 * D2R;
    for (let th = 0; th <= thFree + 1e-9; th += step) {
      for (let s = 4; s <= 100; s += 4) { const q = arcPt(100, th, s, -BASE_T); if (sdf2(key, p.r0 + q[1], ry - q[0]) < 0) return { th: Math.max(0, th - step), hit: true }; }
    }
    return { th: thFree, hit: false };
  }
  const tAct = p => Math.max(.05, (p.fast ? .05 : 2.5) * p.P / 50);
  function predict(key) {
    const p = par(), o = OBJ2[key], W = o.mass;
    const tg = .6 + .8 + (p.soft ? tAct(p) + .3 : .9), vmax = (PICK_X + REACH - SENSE_X) / tg;
    if (p.soft) {
      const thFree = K_REPORT * p.P * D2R, c = contactTheta(p, key, thFree), cap = 26.7 * p.n * p.P / 60;
      const ry = rootY(o, true), collide = (p.r0 - BASE_T) < o.hw && (ry - 100) < o.top;
      let res, cls;
      if (collide) { res = 'Fingers hit the ' + o.name + ' while going down – increase the finger spacing.'; cls = 'ng'; }
      else if (p.P === 0) { res = 'No pressure – the fingers stay straight.'; cls = 'ng'; }
      else if (!c.hit) { res = 'Fingers do not reach the ' + o.name + ' – raise the pressure or reduce the spacing.'; cls = 'ng'; }
      else if (cap >= W) { res = 'Holds the ' + o.name + ': capacity ' + cap.toFixed(0) + ' g ≥ ' + W + ' g. Gentle contact (≤ ' + (p.P / 60).toFixed(2) + ' N per finger).'; cls = 'ok'; }
      else { res = 'Too heavy: ' + W + ' g > capacity ' + cap.toFixed(0) + ' g → the ' + o.name + ' slips back onto the belt.'; cls = 'ng'; }
      if (cls === 'ok' && !p.sync && p.v > vmax) { res += ' But the belt (' + p.v + ' mm/s) is faster than ' + vmax.toFixed(0) + ' mm/s: the product escapes before the fingers close.'; cls = 'cl'; }
      return { soft: true, thFree, c, cap, collide, res, cls, ok: !collide && p.P > 0 && c.hit && cap >= W, W, tg, vmax, o };
    } else {
      const t = p.w / 2; let res, cls, mode;
      if (t > o.hw + .5) { mode = 'miss'; res = 'Jaws close to ' + p.w + ' mm > ' + 2 * o.hw + ' mm: they never touch the ' + o.name + '.'; cls = 'ng'; }
      else if (o.fragile && t < o.hw - 2) { mode = 'crush'; res = 'Jaws close to ' + p.w + ' mm < ' + 2 * o.hw + ' mm: the ' + o.name + ' is crushed (report Fig. 4).'; cls = 'ng'; }
      else { mode = 'hold'; res = o.fragile ? 'Holds – but only because the width is set within ±2 mm of the ' + o.name + '.' : 'Holds firmly – rigid jaws give high force.'; cls = o.fragile ? 'cl' : 'ok'; }
      return { soft: false, mode, res, cls, ok: mode === 'hold', W, tg, vmax, o };
    }
  }
  function results() {
    const p = par(), r = predict(selKey());
    $('softBox').style.display = p.soft ? '' : 'none'; $('rigidBox').style.display = p.soft ? 'none' : '';
    $('r2W').textContent = r.W + ' g (' + (r.W * 9.81 / 1000).toFixed(2) + ' N)';
    if (r.soft) {
      $('r2C').textContent = r.cap.toFixed(0) + ' g'; $('r2th').textContent = (r.thFree / D2R).toFixed(0) + '°';
      $('r2tc').textContent = r.c.hit ? (r.c.th / D2R).toFixed(0) + '° (touching)' : 'no contact'; $('r2F').textContent = (p.P / 60).toFixed(2) + ' N';
      $('s2g').textContent = r.W + ' g / ' + r.cap.toFixed(0) + ' g';
      const b = $('s2bar'); b.style.width = clamp(r.cap ? r.W / r.cap * 100 : 100, 0, 100) + '%'; b.style.background = r.cap >= r.W ? css('--ok') : css('--ng');
    } else {
      $('r2C').textContent = 'high (motor force)'; $('r2th').textContent = '– (rigid)'; $('r2tc').textContent = r.mode === 'miss' ? 'no contact' : 'jaw contact'; $('r2F').textContent = r.mode === 'crush' ? 'crushing' : 'high';
      $('s2g').textContent = r.mode; const b = $('s2bar'); b.style.width = '100%'; b.style.background = r.ok ? css('--ok') : css('--ng');
    }
    $('r2tg').textContent = r.tg.toFixed(2) + ' s'; $('r2vm').textContent = r.vmax.toFixed(0) + ' mm/s';
    const v = $('r2v'); v.className = 'verdict ' + r.cls; v.textContent = (obj2.value === 'mix' ? '[' + r.o.name + '] ' : '') + r.res;
    drawChart();
  }
  function drawChart() {
    const p = par(), o = OBJ2[selKey()], W = o.mass, cols = { 2: '#f0b040', 3: '#2fc6b4', 4: '#5b9cf0' };
    chart($('c2'), {
      title: 'Holding capacity vs finger pressure', xl: 'pressure p [kPa]', yl: 'capacity [g]', xmax: 60, ymax: 120, xt: 10, yt: 20,
      hl: W <= 120 ? [{ y: W, c: css('--ng'), label: o.name + ' ' + W + ' g' }] : [],
      s: [2, 3, 4].map(n => ({ p: [[0, 0], [60, 26.7 * n]], c: cols[n], w: n === p.n ? 3 : 1.2, label: n + ' fingers' })),
      d: [{ x: 60, y: 80, c: '#f0b040', label: 'report 80 g' }, { x: 60, y: 50, c: '#f0b040', label: 'report 50 g', r: 3.5 }].concat(p.soft ? [{ x: p.P, y: 26.7 * p.n * p.P / 60, c: '#1e6fd9', r: 6, ring: true }] : []),
      note: W > 120 ? o.name + ' ' + W + ' g – far above the chart' : ''
    });
  }
  function setState(t, cls) { $('s2state').textContent = t; setPill('s2pill', cls); robot.tower(cls === 'idle' ? '' : cls); }
  /* ---- products on the belt ---- */
  function removeItem(it) { sc.remove(it.g); const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); }
  function newItem(key, x, onBelt) {
    const g = makeObj2(key); sc.add(g);
    const it = { g, key, o: OBJ2[key], x, y: onBelt ? BELT_TOP : BELT_TOP + 160, z: Math.round((Math.random() - .5) * 50), vy: 0, vx: 0, st: onBelt ? 'belt' : 'fall', done: false, failed: false };
    g.position.set(it.x, it.y, it.z); items.push(it); return it;
  }
  function drop(quiet) {
    const key = obj2.value === 'mix' ? KEYS[Math.floor(Math.random() * 4)] : obj2.value;
    if (items.some(i => (i.st === 'belt' || i.st === 'fall') && i.x < BX0 + 200 && i.x > BX0 - 50)) { if (!quiet) log('Belt entry occupied – wait a moment', 'cl'); return null; }
    const it = newItem(key, BX0 + 70, false); if (!quiet) log('New product on the belt: ' + it.o.name, 'ok'); st.dirty = true; return it;
  }
  function surface(x, z) {
    if (x > BX0 && x < BX1 && Math.abs(z) < BW / 2) return [BELT_TOP, 'belt'];
    if (Math.abs(x - TRAY.x) < 195 && Math.abs(z - TRAY.z) < 135) return [TRAY_FLOOR, 'tray'];
    if (x >= BIN.x0 && x < BIN.x1 && Math.abs(z) < BIN.z) return [6, 'bin'];
    return [0, 'floor'];
  }
  function breakItem(it) {
    if (it.key === 'egg') {
      it.g.children.forEach(c => c.visible = false);
      const sh = std(0xf1e3c8, .55, 0, { side: THREE.DoubleSide });
      mesh(it.g, new THREE.SphereGeometry(21, 20, 10, 0, 2 * PI, 0, PI / 2.2), sh, -14, 5, 4, { rz: 2.3 });
      mesh(it.g, new THREE.SphereGeometry(19, 20, 10, 0, 2 * PI, 0, PI / 2.4), sh, 16, 4, -6, { rz: -2.1 });
      mesh(it.g, new THREE.CylinderGeometry(30, 30, 1.2, 28), std(0xf6f2e6, .2, 0, { transparent: true, opacity: .55 }), 0, .8, 0);
      mesh(it.g, new THREE.SphereGeometry(11, 20, 12).scale(1, .35, 1), std(0xf5a400, .3), 2, 2.5, 0);
    } else if (it.key === 'straw') { it.g.scale.set(1.3, .55, 1.3); it.g.userData.body.material.color.set(0x8a1020); }
    it.broken = true;
  }
  /* ---- robot program ---- */
  function* guarded(d, f, out, lin) { let t = 0; f(0); while (t < d) { t += yield; if (out()) return false; const k = Math.min(1, t / d); f(lin ? k : ease(k)); } return true; }
  function* moveHub(d, x, y, z) { const x0 = S.hub.x, y0 = S.hub.y, z0 = S.hub.z; yield* tween(d, k => { S.hub.x = lerp(x0, x, k); S.hub.y = lerp(y0, y, k); S.hub.z = lerp(z0, z, k); }); }
  function* vent(d) { const P0 = S.P, th0 = S.th, j0 = S.jaw; if (P0 > 0 || th0 > 0 || j0 < 60) yield* tween(d, k => { S.P = P0 * (1 - k); S.th = th0 * (1 - k); S.jaw = lerp(j0, 60, k); }, true); }
  function* pick(it) {
    const p = par(), o = it.o, r = predict(it.key), ry = rootY(o, p.soft), t0 = S.time;
    S.claim = it; S.cur = it; it.done = true; results();
    log('Sensor: ' + o.name + ' detected', 'cl');
    const out = () => !p.sync && it.st === 'belt' && it.x > PICK_X + REACH;
    const tx = () => p.sync ? Math.max(PICK_X, it.x) : it.x;
    setState('Moving over the ' + o.name, 'cl');
    { const x0 = S.hub.x, z0 = S.hub.z, y0 = S.hub.y; yield* tween(.6, k => { S.hub.x = lerp(x0, tx(), k); S.hub.z = lerp(z0, it.z, k); S.hub.y = lerp(y0, SAFE, k); }); }
    if (p.sync && it.x < PICK_X - .5) { setState('Waiting – the belt brings the ' + o.name, 'cl'); yield* waitUntil(() => { S.hub.x = tx(); return it.x >= PICK_X - .5 || it.st !== 'belt'; }); }
    S.track = it;
    let ok = true, grip = false;
    setState('Descending over the ' + o.name, 'cl');
    if (p.soft && r.collide) {
      const yStop = BELT_TOP + o.top + 104; yield* guarded(.6, k => S.hub.y = lerp(SAFE, yStop, k), () => false);
      log('Collision: finger tips hit the ' + o.name + ' – spacing too small', 'ng'); setState('Fault – finger collision', 'ng'); S.fail++; it.failed = true;
      S.track = null; S.claim = null; yield* wait(1); yield* moveHub(.6, S.hub.x, SAFE, S.hub.z);
      yield* moveHub(.6, PICK_X, SAFE, 0); return;
    }
    ok = yield* guarded(.8, k => S.hub.y = lerp(SAFE, BELT_TOP + ry, k), out);
    if (ok) {
      if (p.soft) {
        setState('Inflating fingers – ' + p.P + ' kPa' + (p.sync ? '' : ' (tracking the belt)'), 'cl');
        ok = yield* guarded(tAct(p), k => { S.P = p.P * k; S.th = Math.min(K_REPORT * S.P * D2R, r.c.th); }, out, true);
        if (ok) ok = yield* guarded(.3, () => { }, out);
        grip = r.c.hit;
        if (ok) log(r.c.hit ? 'Fingers closed at ' + (r.c.th / D2R).toFixed(0) + '° – wrapped around the ' + o.name : 'Fingers closed in the air – no contact', r.c.hit ? 'ok' : 'ng');
      } else {
        setState('Closing rigid jaws to ' + p.w + ' mm', 'cl');
        const tgt = r.mode === 'hold' ? Math.max(p.w / 2, o.hw) : p.w / 2; let broke = false;
        ok = yield* guarded(.6, k => { S.jaw = lerp(60, tgt, k); if (r.mode === 'crush' && !broke && S.jaw < o.hw - 2) { broke = true; breakItem(it); log('The ' + o.name + ' broke – the rigid jaws do not feel the product', 'ng'); } }, out);
        if (ok) ok = yield* guarded(.3, () => { }, out);
        grip = r.mode === 'hold';
      }
    }
    if (!ok) {
      log('The ' + o.name + ' left the robot\'s reach before the grip was complete – belt too fast for a ' + (p.soft ? (p.fast ? '50 ms' : (tAct(p)).toFixed(1) + ' s') : '0.6 s') + ' closing time', 'ng');
      setState('Fault – product escaped downstream', 'ng'); S.fail++; it.failed = true; S.track = null; S.claim = null;
      yield* vent(.4); yield* moveHub(.6, S.hub.x, SAFE, S.hub.z); yield* moveHub(.7, PICK_X, SAFE, 0); return;
    }
    const holds = grip && r.ok;
    S.track = null;
    if (grip) { it.st = 'held'; it.off = { x: it.x - S.hub.x, y: it.y - S.hub.y, z: it.z - S.hub.z }; }
    S.claim = null;
    setState(grip ? 'Lifting' : 'Lifting – nothing gripped', grip ? 'cl' : 'ng');
    let slipped = false;
    yield* tween(.9, k => { S.hub.y = lerp(BELT_TOP + ry, SAFE, k); if (it.st === 'held' && !holds && S.hub.y - (BELT_TOP + ry) > 18 && !slipped) { slipped = true; it.st = 'fall'; it.vy = 0; it.vx = 0; } });
    if (grip && !holds && p.soft) {
      log('Slip: ' + o.mass + ' g > capacity ' + r.cap.toFixed(0) + ' g – the ' + o.name + ' fell back on the belt', 'ng'); setState('Fault – product slipped', 'ng'); S.fail++; it.failed = true;
      yield* wait(.5);
    } else if (holds) {
      if (S.trayN >= SLOTS.length) { items.filter(i => i.st === 'tray').forEach(removeItem); S.trayN = 0; log('Tray full – replaced with an empty tray', 'cl'); }
      const slot = SLOTS[S.trayN];
      setState('Moving to the tray', 'ok');
      yield* moveHub(1.0, slot[0], SAFE, slot[1]);
      yield* moveHub(.6, slot[0], TRAY_FLOOR + ry + 2, slot[1]);
      setState(p.soft ? 'Venting – fingers open' : 'Opening jaws', 'cl');
      it.st = 'fall'; it.vy = 0; it.vx = 0;
      yield* vent(p.soft ? tAct(p) : .4);
      S.ok++; S.trayN++; log('Placed the ' + o.name + ' in the tray (slot ' + S.trayN + ')', 'ok');
      yield* moveHub(.6, slot[0], SAFE, slot[1]);
    } else { S.fail++; it.failed = true; if (!it.broken) log('Nothing was lifted – the ' + o.name + ' stays on the belt', 'ng'); yield* wait(.4); }
    yield* vent(.4);
    setState('Returning to the pick position', 'cl');
    yield* moveHub(.7, PICK_X, SAFE, 0);
    const ct = S.time - t0; $('s2cy').textContent = ct.toFixed(1) + ' s'; log('Cycle time ' + ct.toFixed(1) + ' s', 'cl');
  }
  function* machine() {
    yield* vent(.4); yield* moveHub(.6, PICK_X, SAFE, 0);
    for (;;) {
      setState('Running – waiting for a product at the sensor', 'ok');
      let it = null;
      yield* waitUntil(() => (it = items.find(i => i.st === 'belt' && !i.done && i.x >= SENSE_X - 1)) != null);
      if (it.x > PICK_X + REACH - 40) { it.done = true; log('The ' + it.o.name + ' is already past the robot – no time to pick it', 'ng'); continue; }
      yield* pick(it);
    }
  }
  function counters() { $('s2cnt').textContent = S.ok + ' / ' + S.fail + ' / ' + S.miss; $('s2P').textContent = S.P.toFixed(0) + ' kPa'; $('s2v').textContent = S.beltV.toFixed(0) + ' mm/s'; }
  function startRun() {
    if (S.run && S.pause) { S.pause = false; $('s2pause').textContent = 'PAUSE'; log('Resumed', 'ok'); return; }
    if (S.run) return;
    S.run = true; S.pause = false; S.co = new Co(machine());
    if (!items.some(i => i.st === 'belt' || i.st === 'fall')) drop(true);
    const p = par(); log('START – ' + (p.soft ? p.n + '-finger soft gripper, ' + p.P + ' kPa' : 'rigid gripper, ' + p.w + ' mm') + ', belt ' + p.v + ' mm/s' + (p.sync ? ' (sync)' : ' (tracking)'), 'ok');
  }
  function stopRun(msg) {
    S.run = false; S.co = null; S.claim = null; S.track = null; S.beltV = 0;
    items.forEach(i => { if (i.st === 'held') { i.st = 'fall'; i.vy = 0; i.vx = 0; } });
    if (msg) { setState(msg, 'ng'); log('STOP', 'ng'); }
  }
  $('s2start').onclick = startRun;
  $('s2pause').onclick = () => { if (!S.run) return; S.pause = !S.pause; $('s2pause').textContent = S.pause ? 'RESUME' : 'PAUSE'; setState(S.pause ? 'Paused' : 'Running', 'cl'); };
  $('s2stop').onclick = () => { if (S.run) stopRun('Stopped by operator'); };
  function reset() {
    stopRun(); S.pause = false; $('s2pause').textContent = 'PAUSE';
    items.slice().forEach(removeItem); S.ok = S.fail = S.miss = 0; S.trayN = 0; S.P = 0; S.th = 0; S.jaw = 60; S.cur = null;
    S.hub.x = PICK_X; S.hub.y = SAFE; S.hub.z = 0; poseGripper(); place();
    newItem(obj2.value === 'mix' ? 'egg' : obj2.value, -420, true);
    setState('Idle – press START', 'idle'); counters(); $('s2cy').textContent = '– s'; results(); st.dirty = true;
  }
  $('s2reset').onclick = () => { reset(); log('Reset', 'cl'); };
  $('s2drop').onclick = () => drop(false);
  $('s2clear').onclick = () => { items.filter(i => i.st !== 'held' && i !== S.claim).forEach(removeItem); S.trayN = 0; log('Belt, tray and bin cleared', 'cl'); st.dirty = true; };
  $('s2inset').onclick = e => { st.el.classList.toggle('ishow'); e.target.classList.toggle('on', st.el.classList.contains('ishow')); st.dirty = true; };
  speedButtons($('st2'), S);
  const rebuild = () => { if (S.run) { log('Stop the machine to change the gripper', 'cl'); return; } buildGripper(); results(); st.dirty = true; };
  obj2.onchange = () => { results(); st.dirty = true; };
  type2.onchange = rebuild; nf2.oninput = () => { $('v_nf2').textContent = nf2.value; rebuild(); }; r2.oninput = () => { $('v_r2').textContent = r2.value + ' mm'; rebuild(); };
  slider('p2', v => v + ' kPa', () => results()); slider('w2', v => v + ' mm', () => results()); mode2.onchange = results;
  slider('vb2', v => v + ' mm/s', () => results()); sync2.onchange = () => { results(); log(sync2.checked ? 'Belt synchronised: it stops while the gripper closes' : 'Conveyor tracking: the belt keeps moving, the robot follows the product', 'cl'); };
  st.onTheme = () => drawChart();
  let placeKey = '';
  function place() {
    const k = S.hub.x.toFixed(2) + ',' + S.hub.y.toFixed(2) + ',' + S.hub.z.toFixed(2);
    if (k !== placeKey) { placeKey = k; hub.position.set(S.hub.x, S.hub.y, S.hub.z); robot.set(new V3(S.hub.x, S.hub.y + 48, S.hub.z)); }
    poseGripper();
  }
  buildGripper(); reset();
  let lastFeedX = 0;
  st.update = dt => {
    if (S.pause) return false;
    const d = dt * S.speed, p = par(); let busy = false;
    if (S.run) {
      S.time += d; if (S.co) S.co.step(d); busy = true;
      if (feed2.checked && p.v > 0 && items.filter(i => i.st === 'belt' || i.st === 'fall').length < 6 && !items.some(i => (i.st === 'belt' || i.st === 'fall') && i.x < BX0 + 70 + 300 && i.x > BX0 - 50)) drop(true);
    }
    // belt: stops in sync mode while the claimed product is under the gripper
    const hold = p.sync && S.claim && S.claim.st === 'belt' && S.claim.x >= PICK_X - .5;
    S.beltV = S.run && !hold ? p.v : 0;
    if (S.beltV > 0) belt.tex.offset.x -= S.beltV * d / 100;
    let blocked = false;
    for (const it of items.slice()) {
      if (it.st === 'belt') {
        it.x += S.beltV * d;
        if (p.sync && it === S.claim && it.x > PICK_X) it.x = PICK_X;
        if (it.x > BX1) { it.st = 'fall'; it.vx = Math.max(S.beltV, 140); it.vy = 0; }
      } else if (it.st === 'held') { it.x = S.hub.x + it.off.x; it.y = S.hub.y + it.off.y; it.z = S.hub.z + it.off.z; }
      else if (it.st === 'fall') {
        busy = true; it.vy -= 9810 * .5 * d; it.y += it.vy * d; it.x += it.vx * d;
        const [sy, kind] = surface(it.x, it.z);
        if (it.y <= sy) {
          it.y = sy; it.vy = 0; it.vx = 0; it.st = kind;
          if (kind === 'bin') { if (!it.done) { S.miss++; log('The ' + it.o.name + ' passed the robot → reject bin', 'ng'); } const inBin = items.filter(i => i.st === 'bin'); if (inBin.length > 8) removeItem(inBin[0]); it.x = Math.max(it.x, BIN.x0 + 40 + Math.random() * 120); }
        }
      }
      if (it.st === 'belt' && Math.abs(it.x - SENSE_X) < it.o.hw + 4) blocked = true;
      it.g.position.set(it.x, it.y, it.z);
    }
    belt.beamMat.color.set(blocked ? 0x22dd66 : 0xff3344);
    if (S.track && S.track.st === 'belt') { S.hub.x = S.track.x; S.hub.z = S.track.z; }
    place(); counters();
    return busy || S.run;
  };
  return { st, S, items, drop, predict };
}

/* =====================================================================
   SIM 3 – granular jamming gripper
   ===================================================================== */
const OBJ3 = {
  // real surface areas (mm²) by facing: under (normal down), side, top – used to cap the contact area
  mug: { name: 'mug', mass: 300, top: 90, cy: 45, h: 90, cap: { u: 400, s: 43880, t: 1355 } },
  ball: { name: 'ball', mass: 60, top: 40, cy: 20, h: 40, cap: { u: 1759, s: 1508, t: 1759 } },
  cube: { name: 'cube', mass: 40, top: 30, cy: 15, h: 30, cap: { u: 0, s: 3600, t: 900 } },
  pen: { name: 'marker', mass: 15, top: 60, cy: 30, h: 60, cap: { u: 0, s: 4524, t: 452 } },
  disc: { name: 'flat disc', mass: 100, top: 3, cy: 1.5, h: 3, cap: { u: 0, s: 660, t: 3848 } }
};
function sdf3(key, x, y, z, ox) {           // object resting on the table at (ox, 0, 0)
  x -= ox;
  if (key === 'mug') {                       // ceramic mug: wall 4 mm, open top, handle on +x
    const r = Math.hypot(x, z), outer = Math.max(r - 40, Math.abs(y - 45) - 45), inner = Math.max(r - 36, Math.abs(y - 53) - 47);
    const tor = Math.hypot(Math.hypot(x - 52, y - 48) - 17, z) - 5;
    return Math.min(Math.max(outer, -inner), Math.max(tor, 40 - x));
  }
  if (key === 'ball') return Math.hypot(x, y - 20, z) - 20;
  if (key === 'cube') { const qx = Math.abs(x) - 15, qy = Math.abs(y - 15) - 15, qz = Math.abs(z) - 15; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); }
  const r = key === 'pen' ? 12 : 35, hh = key === 'pen' ? 30 : 1.5, cy = hh;
  const dx = Math.hypot(x, z) - r, dy = Math.abs(y - cy) - hh; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}
function makeObj3(key) {
  const g = new THREE.Group();
  if (key === 'mug') {
    const m = std(0x262c35, .28, .05);
    mesh(g, new THREE.LatheGeometry([[0, 0], [38, 0], [40, 2], [40, 89], [39, 90], [37, 90], [36, 89], [36, 7], [0, 6]].map(q => new THREE.Vector2(q[0], q[1])), 48), m);
    const h = mesh(g, new THREE.TorusGeometry(17, 5, 12, 28, PI * 1.3), m, 52, 48, 0); h.rotation.z = -PI * .65;
  }
  else if (key === 'ball') mesh(g, new THREE.SphereGeometry(20, 32, 20), std(0xf07a1a, .45), 0, 20, 0);
  else if (key === 'cube') mesh(g, new THREE.BoxGeometry(30, 30, 30), std(0x1e6fd9, .5), 0, 15, 0);
  else if (key === 'pen') { mesh(g, new THREE.CylinderGeometry(12, 12, 48, 24), std(0xe9edf2, .5), 0, 24, 0); mesh(g, new THREE.CylinderGeometry(12.5, 12.5, 12, 24), std(0xd42c39, .5), 0, 54, 0); }
  else mesh(g, new THREE.CylinderGeometry(35, 35, 3, 40), std(0x9aa5b1, .3, .85), 0, 1.5, 0);
  return g;
}
let SPREAD = .3;
function sim3() {
  const PICK_X = -120, PLACE_X = 120, SAFE = 250, GH = 400, R = 45;
  const st = makeStage('st3', {
    target: [0, 0, 0], sun: [250, 800, 500], sh: 420, floor: 2400, gridStep: 50, start: 'iso', minD: 100, maxD: 2000, maxPolar: PI * .56,
    views: { iso: [[340, 450, 800], [0, 170, 0]], close: [[PICK_X + 150, 150, 250], [PICK_X, 80, 0]], under: [[PICK_X + 60, 18, 210], [PICK_X, 50, 0]] }
  });
  const sc = st.scene, log = logger('s3log');
  const gt = gantry(sc, 260, GH, 'JAMMING GRIPPER');
  mesh(sc, new THREE.BoxGeometry(130, 2, 130), std(0x2c3542, .85), PICK_X, 1, 0);
  mesh(sc, new THREE.BoxGeometry(130, 2, 130), std(0x1e6fd9, .7), PLACE_X, 1, 0);
  const lp = textSprite('PICK', 13, '#2c3542'); lp.position.set(PICK_X, 6, 85); sc.add(lp);
  const lt = textSprite('PLACE', 13); lt.position.set(PLACE_X, 6, 85); sc.add(lt);
  // balloon (membrane) + grains
  const head = new THREE.Group(); sc.add(head);
  const alu = std(0xb8c0ca, .35, .8);
  mesh(head, new THREE.CylinderGeometry(17, 17, 34, 28), alu, 0, R + 10, 0);
  mesh(head, new THREE.CylinderGeometry(21, 21, 8, 28), std(0x2b3440, .5, .3), 0, R + 16, 0);
  // clear funnel that holds the top of the balloon (video 3, 0:04–0:16)
  const fun = mesh(head, new THREE.LatheGeometry([[19, R + 14], [26, R + 6], [R * .86, R * .42], [R + 3, 4], [R + 4, 0]].map(q => new THREE.Vector2(q[0], q[1])), 40),
    new THREE.MeshPhysicalMaterial({ color: 0xe8eef3, roughness: .15, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, { cast: false });
  fun.renderOrder = 6;
  const tubeV = mesh(head, new THREE.CylinderGeometry(3.5, 3.5, 90, 12), std(0x1e6fd9, .5), 26, R + 50, 0, { rz: .25 });
  const lv = textSprite('to vacuum pump', 9, '#1e6fd9'); lv.position.set(52, R + 92, 0); head.add(lv);
  const memGeo = new THREE.SphereGeometry(R, 56, 36); const rest = Float32Array.from(memGeo.attributes.position.array);
  const nV = rest.length / 3, area = new Float32Array(nV);
  { const idx = memGeo.index.array, a = new V3(), b = new V3(), c = new V3(); for (let i = 0; i < idx.length; i += 3) { a.fromArray(rest, idx[i] * 3); b.fromArray(rest, idx[i + 1] * 3); c.fromArray(rest, idx[i + 2] * 3); const ar = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; area[idx[i]] += ar / 3; area[idx[i + 1]] += ar / 3; area[idx[i + 2]] += ar / 3; } }
  const memMat = new THREE.MeshStandardMaterial({ color: 0x4d57e0, roughness: .5, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide });
  const mem = mesh(head, memGeo, memMat); mem.renderOrder = 4;
  const NG = 900, grainRest = new Float32Array(NG * 3);
  for (let i = 0; i < NG; i++) { let x, y, z; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; } while (x * x + y * y + z * z > 1); const s = R - 4.5; grainRest[i * 3] = x * s; grainRest[i * 3 + 1] = y * s; grainRest[i * 3 + 2] = z * s; }
  const grainMat = std(0x6b4428, .95);
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.5, 0), grainMat, NG); grains.castShadow = true; head.add(grains);
  const frozen = new Float32Array(rest.length), frozenG = new Float32Array(NG * 3), curG = new Float32Array(NG * 3);
  const S = { run: false, pause: false, speed: 1, co: null, rep: false, ok: 0, fail: 0, vac: 0, jam: 0, bx: 0, by: SAFE, obj: null, held: false, offY: 0, last: null, time: 0, relax: 1, live: false };
  const obj3 = $('obj3'), m3 = $('m3'), d3 = $('d3'), v3 = $('v3');
  const par = () => ({ key: obj3.value, o: OBJ3[obj3.value], m: +m3.value, depth: +d3.value, vac: +v3.value });
  const tmp = new V3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), SC = new V3(1, 1, 1);
  // push membrane points out of the object and the table (soft bag conforms)
  function conform(cx, cy, key, ox, out, outG) {
    const pos = out, eps = .4; let u = 0, sd = 0, tp = 0; const contact = new Uint8Array(nV);
    const f = (x, y, z) => sdf3(key, x, y, z, ox), top = key ? OBJ3[key].top : 0;
    const press = key ? Math.max(0, top + 2 + R - cy) : 0;              // how far the bag is pushed past first contact
    const lam = .92 * clamp(press / 22, 0, 1);                          // grains flow around the object while the bag is soft
    const sq = SPREAD * clamp(press / 30, 0, 1);                        // pressed bag flattens: its lower half spreads sideways (video 3, 1:52–2:18)
    // one membrane point (or grain, with margin m): pushed up out of the object, then the bag's side flows toward it
    function drape(x, y, z, m) {
      let c = false;
      if (y < m + .2) y = m + .2;                                       // the table stops the bag first
      if (key && f(x, y, z) < m) { let t = 0; while (t < 120 && f(x, y + t, z) < m) t += .6; y += t; c = true; }
      else if (key && lam > 0 && y < top + m) {
        const hx = ox - x, hz = -z, L = Math.hypot(hx, hz) || 1, dx = hx / L, dz = hz / L; let t = 0;
        while (t < L && f(x + dx * t, y, z + dz * t) >= m) t += .6;
        if (t < L) { const k = lam * clamp(1 - t / 34, 0, 1); x += dx * t * k; z += dz * t * k; if (f(x, y, z) < m + 1.2) c = true; }
      }
      return [x, y, z, c];
    }
    for (let i = 0; i < nV; i++) {
      const kq = 1 + sq * clamp(-rest[i * 3 + 1] / R, 0, 1);
      const q = drape(cx + rest[i * 3] * kq, cy + rest[i * 3 + 1], rest[i * 3 + 2] * kq, .6);
      if (q[3]) {
        const x = q[0], y = q[1], z = q[2], ny = f(x, y + eps, z) - f(x, y - eps, z), nl = Math.hypot(f(x + eps, y, z) - f(x - eps, y, z), ny, f(x, y, z + eps) - f(x, y, z - eps)) || 1;
        contact[i] = 1; const n = ny / nl; if (n < -.3) u += area[i]; else if (n < .3) sd += area[i]; else tp += area[i];
      }
      pos[i * 3] = q[0] - cx; pos[i * 3 + 1] = q[1] - cy; pos[i * 3 + 2] = q[2];
    }
    const s = 1 + .09 * clamp(press / 30, 0, 1);                       // volume kept: the free upper bag bulges a little
    for (let i = 0; i < nV; i++) if (!contact[i] && pos[i * 3 + 1] + cy > top + 4) { pos[i * 3] *= s; pos[i * 3 + 2] *= s; }
    if (outG) for (let i = 0; i < NG; i++) {
      const kq = 1 + sq * clamp(-grainRest[i * 3 + 1] / R, 0, 1);
      const q = drape(cx + grainRest[i * 3] * kq, cy + grainRest[i * 3 + 1], grainRest[i * 3 + 2] * kq, 3.6);
      outG[i * 3] = q[0] - cx; outG[i * 3 + 1] = q[1] - cy; outG[i * 3 + 2] = q[2];
    }
    const cp = key ? OBJ3[key].cap : { u: 0, s: 0, t: 0 };
    u = Math.min(u, cp.u); sd = Math.min(sd, cp.s); tp = Math.min(tp, cp.t);
    return { u, sd, tp, cA: u + sd + tp, lockA: u + sd, edge: key ? Math.pow(clamp(OBJ3[key].h / 20, 0, 1), 2) : 0 };
  }
  function writeMem(arr) { memGeo.attributes.position.array.set(arr); memGeo.attributes.position.needsUpdate = true; memGeo.computeVertexNormals(); }
  function writeGrains(arr, shrink) { for (let i = 0; i < NG; i++) { tmp.set(arr[i * 3] * shrink, (arr[i * 3 + 1]) * shrink, arr[i * 3 + 2] * shrink); M4.compose(tmp, Q, SC); grains.setMatrixAt(i, M4); } grains.instanceMatrix.needsUpdate = true; }
  function setJam(j) { S.jam = j; memMat.color.setRGB(lerp(.30, .20, j), lerp(.34, .22, j), lerp(.88, .62, j)); grainMat.color.setRGB(lerp(.15, .07, j), lerp(.06, .03, j), lerp(.02, .01, j)); }
  // simplified: undercut contact interlocks, side contact grips by friction (short edges only partly), top contact ~ suction/friction
  const force = (vac, A) => vac * 1e3 * (.5 * A.u + .15 * A.sd * A.edge + .003 * A.tp) * 1e-6;
  function predict() {
    const p = par(), o = p.o, cy = o.top + 2 + R - p.depth, A = conform(PICK_X, cy, p.key, PICK_X, new Float32Array(rest.length), null);
    const F = force(p.vac, A), W = p.m * 9.81 / 1000; return { p, A, F, W, ok: F >= W, cy };
  }
  function results(r) {
    r = r || predict();
    $('r3A').textContent = (r.A.cA / 100).toFixed(1) + ' cm²'; $('r3L').textContent = (r.A.sd / 100).toFixed(1) + ' / ' + (r.A.u / 100).toFixed(1) + ' cm²';
    $('r3F').textContent = r.F.toFixed(2) + ' N'; $('r3W').textContent = r.W.toFixed(2) + ' N';
    const v = $('r3v'), o = r.p.o;
    if (r.p.vac === 0) { v.className = 'verdict ng'; v.textContent = 'No vacuum: the grains stay fluid – nothing is held.'; }
    else if (r.ok) { v.className = 'verdict ok'; v.textContent = 'Holds: F ≈ ' + r.F.toFixed(1) + ' N ≥ weight ' + r.W.toFixed(2) + ' N (×' + (r.F / r.W).toFixed(1) + ').'; }
    else { v.className = 'verdict ng'; v.textContent = 'Too weak: F ≈ ' + r.F.toFixed(2) + ' N < ' + r.W.toFixed(2) + ' N. ' + (r.p.key === 'disc' ? 'The bag cannot get around a 3 mm edge – flat objects are the main minus (report).' : r.A.lockA < 300 ? 'Press deeper so the bag wraps the sides.' : 'Raise the vacuum.'); }
    $('s3g').textContent = r.F.toFixed(1) + ' N / ' + r.W.toFixed(2) + ' N'; const b = $('s3bar'); b.style.width = clamp(r.F ? r.W / r.F * 100 : 100, 0, 100) + '%'; b.style.background = r.ok ? css('--ok') : css('--ng');
    S.lastPred = r; drawChart(r);
  }
  function drawChart(r) {
    r = r || S.lastPred; if (!r) return;
    const f80 = force(80, r.A), ymax = Math.max(2, Math.ceil(Math.max(f80, r.W * 1.4) / 5) * 5);
    chart($('c3'), {
      title: 'Holding force vs vacuum (this object & press depth)', xl: 'vacuum Δp [kPa]', yl: 'force [N]', xmax: 80, ymax, xt: 20, yt: ymax / 5,
      hl: [{ y: r.W, c: css('--ng'), label: 'weight ' + r.W.toFixed(2) + ' N' }],
      s: [{ p: [[0, 0], [80, f80]], c: '#5b6ee0', w: 2.5 }],
      d: [{ x: r.p.vac, y: r.F, c: '#1e6fd9', r: 6, ring: true }]
    });
  }
  function placeObj() { if (S.obj) sc.remove(S.obj); S.obj = makeObj3(obj3.value); S.obj.position.set(PICK_X, 2, 0); sc.add(S.obj); S.held = false; }
  function setState(t, cls) { $('s3state').textContent = t; setPill('s3pill', cls); gt.tower(cls === 'idle' ? '' : cls); }
  const cur = new Float32Array(rest.length);
  function* cycle() {
    const p = par(), o = p.o, t0 = S.time, yC = o.top + 2 + R, yP = yC - p.depth;
    S.relax = 1; S.live = false;
    setState('Moving above the ' + o.name, 'cl');
    yield* tween(.9, k => S.bx = lerp(0, PICK_X, k));
    setState('Lowering the soft bag', 'cl');
    yield* tween(.8, k => S.by = lerp(SAFE, yC, k));
    setState('Pressing – the bag flows around the ' + o.name, 'cl'); S.live = true;
    yield* tween(1.0, k => S.by = lerp(yC, yP, k));
    yield* wait(.25);
    const A = conform(S.bx, S.by, p.key, PICK_X, frozen, frozenG);
    S.live = false; S.frozen = true;
    setState(p.vac ? 'Vacuum on – grains jam' : 'Vacuum 0 kPa – grains stay loose', p.vac ? 'cl' : 'ng');
    log(p.vac ? 'Vacuum ' + p.vac + ' kPa: air removed, the bag hardens' : 'No vacuum applied', p.vac ? 'ok' : 'ng');
    yield* tween(.8, k => { S.vac = p.vac * k; setJam(p.vac ? k : 0); }, true);
    const F = force(p.vac, A), W = p.m * 9.81 / 1000, holds = F >= W && p.vac > 0;
    results({ p, A, F, W, ok: holds });
    S.held = holds; S.offY = S.obj.position.y - S.by;
    if (!p.vac) S.frozen = false;
    setState('Lifting', holds ? 'ok' : 'ng');
    yield* tween(.9, k => S.by = lerp(yP, SAFE, k));
    if (!holds) {
      log('Grip failed: ' + F.toFixed(2) + ' N < ' + W.toFixed(2) + ' N – the ' + o.name + ' stayed on the table', 'ng'); S.fail++; setState('Fault – object not held', 'ng'); yield* wait(.8);
    } else {
      log('Holding ' + o.name + ': ' + F.toFixed(1) + ' N vs weight ' + W.toFixed(2) + ' N', 'ok');
      setState('Moving to place position', 'ok');
      yield* tween(1.0, k => S.bx = lerp(PICK_X, PLACE_X, k));
      const tgt = 2.5 - S.offY;                       // object bottom back on the table
      yield* tween(.8, k => S.by = lerp(SAFE, tgt, k));
      setState('Venting – air back in, grains flow', 'cl');
      yield* tween(.5, k => { S.vac = p.vac * (1 - k); setJam(1 - k); }, true);
      S.held = false; S.ok++; log('Released at the place position', 'ok');
    }
    S.vac = 0; setJam(0);
    setState('Rising – bag relaxes', 'cl');
    const y0 = S.by; yield* tween(.8, k => { S.by = lerp(y0, SAFE, k); S.relax = 1 - k; });
    S.frozen = false; S.relax = 1;
    const x0 = S.bx; setState('Returning home', 'cl'); yield* tween(.8, k => S.bx = lerp(x0, 0, k));
    log('Cycle time ' + (S.time - t0).toFixed(1) + ' s', 'cl'); yield* wait(.4); placeObj();
  }
  function shape() {
    if (S.live) { conform(S.bx, S.by, par().key, PICK_X, cur, curG); writeMem(cur); writeGrains(curG, 1); return; }
    if (S.frozen) {
      const k = S.relax; for (let i = 0; i < cur.length; i++) cur[i] = lerp(rest[i], frozen[i], k); writeMem(cur);
      for (let i = 0; i < curG.length; i++) curG[i] = lerp(grainRest[i], frozenG[i], k); writeGrains(curG, 1 - .025 * S.jam);
      return;
    }
    writeMem(rest); writeGrains(grainRest, 1);
  }
  $('s3start').onclick = () => {
    if (S.run && S.pause) { S.pause = false; $('s3pause').textContent = 'PAUSE'; return; }
    if (S.run) return; placeObj(); S.run = true; S.co = new Co(cycle()); log('START – ' + par().o.name + ', press ' + par().depth + ' mm, vacuum ' + par().vac + ' kPa', 'ok');
  };
  $('s3pause').onclick = () => { if (!S.run) return; S.pause = !S.pause; $('s3pause').textContent = S.pause ? 'RESUME' : 'PAUSE'; setState(S.pause ? 'Paused' : 'Running', 'cl'); };
  $('s3stop').onclick = () => { if (!S.run) return; S.run = false; S.co = null; setState('Stopped by operator', 'ng'); log('STOP', 'ng'); };
  $('s3reset').onclick = () => { S.run = false; S.co = null; S.pause = false; $('s3pause').textContent = 'PAUSE'; S.ok = S.fail = 0; S.vac = 0; setJam(0); S.bx = 0; S.by = SAFE; S.frozen = false; S.live = false; placeObj(); shape(); place(); setState('Idle', 'idle'); counters(); log('Reset', 'cl'); st.dirty = true; };
  $('s3rep').onclick = e => { S.rep = !S.rep; e.target.classList.toggle('on', S.rep); };
  $('s3xray').onclick = e => { e.target.classList.toggle('on'); const x = e.target.classList.contains('on'); memMat.opacity = x ? .42 : 1; memMat.depthWrite = !x; memMat.transparent = x; memMat.needsUpdate = true; grains.visible = x; st.dirty = true; };
  speedButtons($('st3'), S);
  obj3.onchange = () => { m3.value = OBJ3[obj3.value].mass; $('v_m3').textContent = m3.value + ' g'; if (!S.run) placeObj(); results(); st.dirty = true; };
  slider('m3', v => v + ' g', () => results()); slider('d3', v => v + ' mm', () => results()); slider('v3', v => v + ' kPa', () => results());
  function counters() { $('s3cnt').textContent = S.ok + ' / ' + S.fail; $('s3P').textContent = S.vac.toFixed(0) + ' kPa'; $('s3jam').textContent = S.jam > .5 ? 'jammed (solid)' : S.jam > .02 ? 'jamming…' : 'fluid-like'; }
  function place() { head.position.set(S.bx, S.by, 0); gt.set(S.bx, S.by + R + 27); if (S.held) S.obj.position.set(S.bx, S.by + S.offY, 0); }
  st.onTheme = () => drawChart();
  placeObj(); shape(); place(); results(); setState('Idle', 'idle'); setJam(0);
  st.update = dt => {
    if (!S.run || S.pause) return false;
    const d = dt * S.speed; S.time += d;
    if (!S.co.step(d)) { if (S.rep) S.co = new Co(cycle()); else { S.run = false; setState('Cycle finished', 'idle'); } }
    place(); shape(); counters(); return true;
  };
  return { st, S, results, setSpread: v => { SPREAD = v; results(); } };
}

/* ---------- theme ---------- */
function applyTheme() {
  document.documentElement.dataset.theme = DARK ? '' : 'light';
  if (DARK) document.documentElement.removeAttribute('data-theme');
  document.querySelectorAll('#themeSeg button').forEach(b => b.classList.toggle('on', (b.dataset.th === 'dark') === DARK));
  STAGES.forEach(s => s.theme());
}
document.querySelectorAll('#themeSeg button').forEach(b => b.addEventListener('click', () => { DARK = b.dataset.th === 'dark'; store.set('sr-theme', DARK ? 'dark' : 'light'); applyTheme(); }));
applyTheme();
/* ---------- tabs ---------- */
const TABS = ['intro', 'sim1', 'sim2', 'sim3'];
function showTab(name, push) {
  if (!TABS.includes(name)) name = 'intro';
  TABS.forEach(t => { $('tab-' + t).classList.toggle('on', t === name); });
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (push && location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  window.scrollTo(0, 0);
  requestAnimationFrame(() => STAGES.forEach(s => { s.dirty = true; if (s.el.offsetParent && s.onTheme) s.onTheme(); }));
}
document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab, true)));
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.go, true)));
window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
showTab(location.hash.slice(1) || 'intro');
const A = sim1(), B = sim2(), C = sim3();
applyTheme();
window.__sim = { s1: A, s2: B, s3: C, showTab };
window.addEventListener('resize', () => STAGES.forEach(s => { s.dirty = true; s.onTheme && s.onTheme(); }));
requestAnimationFrame(frame);
})();
