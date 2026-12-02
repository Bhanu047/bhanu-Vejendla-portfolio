/*!
 * CareerGlobe: a photoreal career globe.
 * Needs three.js r149 loaded first (global THREE). Optional: assets/data/us-states.js for US state borders.
 *
 *   const g = CareerGlobe.mount(container, jobs, { texturePath: 'assets/img/', logoPath: 'assets/logos/' });
 *   g.go(2); g.play(); g.stop(); g.on('step', e => …); g.destroy();
 *
 * jobs: [{ company, role, start, end, place, country, lat, lon, logo, current }]
 * The move between consecutive jobs is picked from the great-circle distance:
 *   other country, or > 1500 km (country unknown)  → 'flight'  (3D jet, contrail, high arc)
 *   same country, ≥ 150 km                          → 'hop'     (country view, state borders, low arc)
 *   < 150 km                                        → 'same'    (zoom in, pulse, logo flip)
 */
(function (root) {
  'use strict';
  const DEG = Math.PI / 180, R_KM = 6371;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- shaders ---------- */
  const ATMO_VS = `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const ATMO_FS = `uniform vec3 uColor; uniform float uK; varying vec3 vN; void main(){ float i = pow(clamp(.68 + vN.z, 0., 1.), 2.6) * uK; gl_FragColor = vec4(uColor * i, i); }`;
  const LINE_VS = `varying float vU; varying float vE; void main(){ vU = uv.x; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vE = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
  const LINE_FS = `uniform vec3 uColor; uniform float uProg; uniform float uAlpha; varying float vU; varying float vE;
    void main(){ if (vU > uProg) discard; float a = uAlpha * smoothstep(0., .45, vE); if (a < .01) discard; gl_FragColor = vec4(uColor, a); }`;
  const TRAIL_VS = `attribute float aAge; attribute vec3 aRnd; uniform float uScale; uniform float uLife; uniform float uSize; varying float vA;
    void main(){ vec3 p = position + aRnd * aAge * .014 * uSize; vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = .5 * pow(clamp(1. - aAge / uLife, 0., 1.), 1.6) * clamp(aAge * 14., 0., 1.);
      gl_PointSize = (.013 + aAge * .024 * 3.2 / uLife) * uSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
  const TRAIL_FS = `varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1., 1., 1., vA * smoothstep(.5, .05, d)); }`;

  /* ---------- geometry helpers ---------- */
  const v3 = (lat, lon, r = 1) => { const phi = (90 - lat) * DEG, th = (lon + 180) * DEG; return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)); };
  const facing = v => ({ yaw: Math.atan2(-v.x, v.z), pitch: Math.atan2(v.y, Math.hypot(v.x, v.z)) });
  const slerpV = (a, b, t) => { const ang = a.angleTo(b); if (ang < 1e-5) return a.clone(); const s = Math.sin(ang); return a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(b.clone().multiplyScalar(Math.sin(t * ang) / s)); };
  const arcCurve = (a, b, lift, r0 = 1.014, n = 160) => new THREE.CatmullRomCurve3([...Array(n + 1)].map((_, i) => { const t = i / n; return slerpV(a, b, t).normalize().multiplyScalar(r0 + lift * Math.sin(Math.PI * t)); }));
  let _dot; const dotCanvas = () => { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (_dot = c); };
  const glow = (color, op = 1) => new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dotCanvas()), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));

  /* ---------- textures: one decode per URL, shared by every globe on the page ---------- */
  const texCache = new Map(), imgCache = new Map();
  const loadImg = url => { if (!imgCache.has(url)) imgCache.set(url, new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = url; })); return imgCache.get(url); };
  const texture = (url, srgb) => { const key = url + (srgb ? '#s' : ''); if (texCache.has(key)) return texCache.get(key); const t = new THREE.Texture(); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; loadImg(url).then(im => { t.image = im; t.needsUpdate = true; }).catch(() => {}); texCache.set(key, t); return t; };

  /* ---------- US states (optional data) ---------- */
  const US = { lon0: -125, lon1: -66, lat0: 24, lat1: 50 };
  const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const stateAt = (data, lat, lon) => { if (!data) return -1; for (let s = 0; s < data.s.length; s++) if (data.s[s].some(r => inRing(r, lon, lat))) return s; return -1; };

  /* ---------- classification ---------- */
  function classify(a, b) {
    const km = a.v.angleTo(b.v) * R_KM;
    if (km < 150) return { type: 'same', km };
    if (a.country && b.country) return { type: a.country === b.country ? 'hop' : 'flight', km };
    return { type: km > 1500 ? 'flight' : 'hop', km };
  }

  /* ====================================================================== */
  function mount(container, jobs, opts = {}) {
    if (typeof container === 'string') container = document.querySelector(container);
    const o = Object.assign({ autoplayOnView: true, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, texturePath: 'assets/img/', logoPath: 'assets/logos/', ripple: true, startIndex: 0, states: root.CAREER_GLOBE_US_STATES, dwell: 2600, onStep: null }, opts);
    const reduce = !!o.reducedMotion, tp = o.texturePath.replace(/\/?$/, '/');
    const listeners = { step: [] };
    container.classList.add('cg-root');
    const canvas = document.createElement('canvas'), layer = document.createElement('div'); layer.className = 'cg-labels';
    container.append(canvas, layer);
    const dead = { go() {}, play() {}, stop() {}, on() {}, destroy() { canvas.remove(); layer.remove(); } };
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { const m = document.createElement('div'); m.className = 'cg-nogl'; m.textContent = 'This globe needs WebGL, which is not available here.'; layer.appendChild(m); return dead; }
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene(), FOV = 34, camera = new THREE.PerspectiveCamera(FOV, 1, .02, 60), globe = new THREE.Group(); scene.add(globe);
    const V = { W: 0, H: 0, dist: 4.5, scale: 400 };
    const resize = () => { const r = container.getBoundingClientRect(); V.W = r.width; V.H = r.height; if (!V.W || !V.H) return; renderer.setSize(V.W, V.H, false); camera.aspect = V.W / V.H; const half = FOV / 2 * DEG, hf = Math.atan(Math.tan(half) * camera.aspect); V.dist = Math.max(1.32 / Math.sin(half), 1.32 / Math.sin(hf)); camera.updateProjectionMatrix(); V.scale = V.H * renderer.getPixelRatio() / (2 * Math.tan(half)); };
    const tmp = new THREE.Vector3(), camDir = new THREE.Vector3();
    const project = local => { tmp.copy(local); globe.localToWorld(tmp); const front = tmp.clone().normalize().dot(camDir); tmp.project(camera); return { x: (tmp.x + 1) / 2 * V.W, y: (1 - tmp.y) / 2 * V.H, front }; };
    const place = (el, x, y, show, extra = '') => { el.style.opacity = show ? 1 : 0; el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)${extra}`; };

    /* earth */
    scene.add(new THREE.AmbientLight(0x8899bb, .35));
    const sun = new THREE.DirectionalLight(0xffffff, 1.35); sun.position.set(-3, 1.6, 3.5); scene.add(sun);
    const geos = [], mats = [];
    const keep = m => { if (m.geometry) geos.push(m.geometry); if (m.material) mats.push(m.material); return m; };
    const SMALLG = Math.min(root.screen ? root.screen.width || 9999 : 9999, root.innerWidth || 9999) < 760;   // phones: 2K earth map and 1K cloud mask
    globe.add(keep(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshPhongMaterial({ map: texture(tp + (SMALLG ? 'earth-day-2k.webp' : 'earth-day.webp'), true), bumpMap: texture(tp + 'earth-bump.webp'), bumpScale: .03, specularMap: texture(tp + 'earth-water.webp'), specular: new THREE.Color(0x24344a), shininess: 26 }))));
    const clouds = keep(new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 72), new THREE.MeshPhongMaterial({ color: 0xffffff, alphaMap: texture(tp + (SMALLG ? 'clouds-a-1k.jpg' : 'clouds-a.jpg')), transparent: true, depthWrite: false, opacity: .9 }))); globe.add(clouds);
    scene.add(keep(new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({ vertexShader: ATMO_VS, fragmentShader: ATMO_FS, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uColor: { value: new THREE.Color(0x7cc8ff) }, uK: { value: 1.05 } } }))));

    /* places, moves */
    const places = [], placeOf = [];
    jobs.forEach(j => { const v = v3(j.lat, j.lon); let p = places.find(p => p.v.angleTo(v) * R_KM < 150); if (!p) { p = { v, lat: j.lat, lon: j.lon, name: j.place, country: j.country, state: stateAt(o.states, j.lat, j.lon) }; places.push(p); } placeOf.push(p); });
    const yearOf = j => (String(j.start).match(/\d{4}/) || [''])[0];
    const moves = jobs.map((j, i) => {
      if (!i) return null; const a = placeOf[i - 1], b = placeOf[i], c = classify(a, b), ang = a.v.angleTo(b.v), m = Object.assign({ k: i, a, b, ang }, c);
      if (c.type === 'same') return m;
      m.lift = c.type === 'flight' ? Math.min(.24, .06 + ang * .07) : .012 + ang * .09;
      m.curve = arcCurve(a.v, b.v, m.lift, c.type === 'flight' ? 1.014 : 1.016);
      m.mat = new THREE.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uProg: { value: 1 }, uAlpha: { value: 0 } } });
      m.mesh = keep(new THREE.Mesh(new THREE.TubeGeometry(m.curve, 200, c.type === 'flight' ? .003 : .0022, 6, false), m.mat)); globe.add(m.mesh);
      m.al = 0; m.target = 0;
      if (c.type === 'flight') { m.tag = document.createElement('div'); m.tag.className = 'cg-tag cg-year'; m.tag.textContent = (o.routeYear === false ? '' : `${yearOf(j)} · `) + `${a.country || a.name} → ${b.country || b.name}`; layer.appendChild(m.tag); }
      return m;
    });

    /* city lights */
    places.forEach(p => { const n = p.v.clone().multiplyScalar(1.022); p.halo = glow(0xffc27a, .6); p.core = glow(0xfff4e0, 1); p.flash = glow(0xffe9c8, 0); [p.halo, p.core, p.flash].forEach(s => { s.position.copy(n); s.visible = false; globe.add(keep(s)); }); p.f0 = -1; p.tag = document.createElement('div'); p.tag.className = 'cg-tag'; p.tag.textContent = p.name; layer.appendChild(p.tag); });

    /* jet + contrail */
    const jet = new THREE.Group(), jm = new THREE.MeshStandardMaterial({ color: 0xf3f5f9, roughness: .45, metalness: .25 }), jm2 = new THREE.MeshStandardMaterial({ color: 0x1e6fd9, roughness: .5, metalness: .2 }); mats.push(jm, jm2);
    const part = (geo, m, x, y, z, ry = 0) => { geos.push(geo); const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.y = ry; jet.add(me); };
    part(new THREE.CylinderGeometry(.075, .055, 1, 12).rotateX(Math.PI / 2), jm, 0, 0, 0);
    part(new THREE.ConeGeometry(.075, .24, 12).rotateX(Math.PI / 2), jm, 0, 0, .62);
    part(new THREE.ConeGeometry(.055, .2, 12).rotateX(-Math.PI / 2), jm, 0, 0, -.6);
    part(new THREE.BoxGeometry(.5, .018, .2), jm, .26, -.02, .02, .42); part(new THREE.BoxGeometry(.5, .018, .2), jm, -.26, -.02, .02, -.42);
    part(new THREE.BoxGeometry(.2, .014, .09), jm, .1, 0, -.5, .5); part(new THREE.BoxGeometry(.2, .014, .09), jm, -.1, 0, -.5, -.5);
    part(new THREE.BoxGeometry(.018, .2, .15), jm2, 0, .12, -.5);
    part(new THREE.CylinderGeometry(.03, .03, .14, 10).rotateX(Math.PI / 2), jm2, .2, -.06, .06); part(new THREE.CylinderGeometry(.03, .03, .14, 10).rotateX(Math.PI / 2), jm2, -.2, -.06, .06);
    const jetWrap = new THREE.Group(); jetWrap.add(jet); jetWrap.matrixAutoUpdate = false; jetWrap.visible = false; globe.add(jetWrap);
    const TN = 900, tPos = new Float32Array(TN * 3), tAge = new Float32Array(TN), tRnd = new Float32Array(TN * 3), hist = [];
    const tg = new THREE.BufferGeometry(); geos.push(tg); tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tg.setAttribute('aAge', new THREE.BufferAttribute(tAge, 1)); tg.setAttribute('aRnd', new THREE.BufferAttribute(tRnd, 3));
    const trailMat = new THREE.ShaderMaterial({ vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, transparent: true, depthWrite: false, uniforms: { uScale: { value: 400 }, uLife: { value: 3.2 }, uSize: { value: 1 } } }); mats.push(trailMat);
    const trail = new THREE.Points(tg, trailMat); trail.frustumCulled = false; globe.add(trail);

    /* ripples: flat rings tangent to the surface */
    const rings = [...Array(9)].map(() => { const m = keep(new THREE.Mesh(new THREE.RingGeometry(.84, 1, 72), new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); m.visible = false; globe.add(m); return { m, t0: -1 }; });
    const RIP = { land: [3, .19, .95], takeoff: [2, .1, .5], hop: [3, .09, .85], pulse: [1, .085, 1] };
    const ripple = (p, kind) => { if (!o.ripple || reduce) return; const [n, max, op] = RIP[kind], now = performance.now(); for (let k = 0; k < n; k++) { const r = rings.find(r => r.t0 < 0 || now - r.t0 > 1500) || rings[0]; r.t0 = now + k * 240; r.max = max; r.op = op; r.m.position.copy(p.v).multiplyScalar(1.016); r.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.v); } };

    /* state borders overlay (US only, needs data) */
    let ov = null;
    const overlay = () => {
      if (ov || !o.states) return ov; const CW = 1600, CH = Math.round(CW * (US.lat1 - US.lat0) / (US.lon1 - US.lon0));
      const geo = new THREE.SphereGeometry(1.0135, 120, 60, (US.lon0 + 180) * DEG, (US.lon1 - US.lon0) * DEG, (90 - US.lat1) * DEG, (US.lat1 - US.lat0) * DEG); geos.push(geo);
      const mk = (blend) => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: blend })); mats.push(m.material); m.renderOrder = 3; globe.add(m); return { c, g: c.getContext('2d'), t, m }; };
      const path = (g, rings) => { g.beginPath(); rings.forEach(r => { for (let i = 0; i < r.length; i += 2) { const x = (r[i] - US.lon0) / (US.lon1 - US.lon0) * CW, y = (US.lat1 - r[i + 1]) / (US.lat1 - US.lat0) * CH; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }); };
      ov = { dim: mk(THREE.NormalBlending), lit: mk(THREE.AdditiveBlending), lines: mk(THREE.NormalBlending), path, vis: 0, target: 0, litA: 0, litT: 0, from: -2, to: -2 };
      const g = ov.lines.g; g.strokeStyle = 'rgba(240,246,255,.95)'; g.lineWidth = 2.6; g.lineJoin = 'round'; o.states.s.forEach(rs => { path(g, rs); g.stroke(); }); ov.lines.t.needsUpdate = true;
      return ov;
    };
    const paintStates = (from, to) => {
      const v = overlay(); if (!v || (v.from === from && v.to === to)) return; v.from = from; v.to = to;
      [v.dim, v.lit].forEach(L => L.g.clearRect(0, 0, L.c.width, L.c.height));
      if (from >= 0) { v.path(v.dim.g, o.states.s[from]); v.dim.g.fillStyle = 'rgba(4,8,18,.55)'; v.dim.g.fill(); }
      if (to >= 0) { const g = v.lit.g; v.path(g, o.states.s[to]); g.fillStyle = 'rgba(255,196,110,.42)'; g.fill(); g.strokeStyle = 'rgba(255,226,170,1)'; g.lineWidth = 3.5; g.stroke(); }
      v.dim.t.needsUpdate = v.lit.t.needsUpdate = true;
    };

    /* labels */
    const plate = document.createElement('div'); plate.className = 'cg-plate'; const plateIn = document.createElement('div'); plateIn.className = 'cg-plate-in'; plate.appendChild(plateIn); layer.appendChild(plate);
    const logoSrc = l => !l ? '' : /^(https?:|data:|\/)|\//.test(l) ? l : o.logoPath.replace(/\/?$/, '/') + l;
    const plateHTML = (i, kicker) => { const j = jobs[i], now = j.current || /present/i.test(j.end || ''); return `${j.logo ? `<img src="${esc(logoSrc(j.logo))}" alt="">` : ''}<div>${kicker ? `<em>${esc(kicker)}</em>` : ''}<b>${esc(j.company)}</b><span>${esc(j.role)} · ${esc(j.when || `${j.start} – ${j.end || 'present'}`)}${now ? ' · <span class="cg-now">now</span>' : ''}</span></div>`; };
    let plateKey = '';
    const setPlate = (i, flip) => {
      const kicker = i > 0 && moves[i] && moves[i].type === 'same' ? 'Same place · new role' : '', key = i + kicker; if (key === plateKey) return; plateKey = key;
      if (!flip || reduce || !plateIn.animate) { plateIn.innerHTML = plateHTML(i, kicker); return; }
      const a = plateIn.animate([{ transform: 'scaleY(1)', filter: 'brightness(1)' }, { transform: 'scaleY(.02)', filter: 'brightness(1.6)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { plateIn.innerHTML = plateHTML(i, kicker); plateIn.animate([{ transform: 'scaleY(.02)', filter: 'brightness(1.6)' }, { transform: 'scaleY(1)', filter: 'brightness(1)' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' }); };
    };

    /* state */
    const S = { cur: Math.max(0, Math.min(jobs.length - 1, o.startIndex | 0)), look: placeOf[0].v.clone(), d: .96, uYaw: 0, uPitch: 0, anim: null, settleAt: 0, visible: false, played: false, timer: 0, playing: false, raf: 0, last: performance.now() };
    const pk = d => .6 + .35 * clamp01((1 - d) / .5);
    const emit = (i, type) => { const detail = { index: i, job: jobs[i], move: type }; listeners.step.forEach(f => f(detail)); if (o.onStep) o.onStep(detail); container.dispatchEvent(new CustomEvent('careerglobe:step', { detail })); };
    const routesUpTo = (i, except) => moves.forEach(m => { if (m && m.mesh) { m.target = m.k <= i && m.k !== except ? 1 : 0; } });

    const finalState = i => {
      S.anim = null; S.look.copy(placeOf[i].v); S.d = .96; hist.length = 0;
      moves.forEach(m => { if (m && m.mesh) { m.target = m.al = m.k <= i ? 1 : 0; } });
      const m = moves[i]; if (ov) ov.target = 0;
      if (m && m.type === 'hop' && m.a.state >= 0 && m.b.state >= 0) { paintStates(m.a.state, m.b.state); ov.target = ov.vis = .6; ov.litT = ov.litA = 1; }
      setPlate(i, false);
    };

    function go(i, { instant } = {}) {
      i = Math.max(0, Math.min(jobs.length - 1, i | 0));
      const prev = S.cur; if (i === prev && !instant) return;
      S.cur = i; jetWrap.visible = false;
      if (instant || reduce) { finalState(i); emit(i, 'none'); return; }
      let k = -1; if (i > prev) for (let q = i; q > prev; q--) if (moves[q] && moves[q].type !== 'same') { k = q; break; }
      const now = performance.now(), base = { t0: now, look0: S.look.clone(), d0: S.d };
      if (ov) ov.target = 0;
      if (k > 0) {
        const m = moves[k]; routesUpTo(i, k); m.al = 0; m.target = 0;
        S.anim = Object.assign(base, { type: m.type, m, T: m.type === 'flight' ? 5600 : 4200, p: 0, takeoff: false, landed: false });
        hist.length = 0; trailMat.uniforms.uLife.value = m.type === 'flight' ? 3.2 : 1.6; trailMat.uniforms.uSize.value = m.type === 'flight' ? 1 : .6;
        if (m.type === 'hop' && m.a.state >= 0 && m.b.state >= 0) { paintStates(m.a.state, m.b.state); ov.target = 1; ov.litT = 0; ov.litA = 0; }
      } else if (i > prev) { routesUpTo(i); S.anim = Object.assign(base, { type: 'same', T: 2600, to: placeOf[i], flipped: false }); }
      else { routesUpTo(i); S.anim = Object.assign(base, { type: placeOf[i] === placeOf[prev] ? 'same' : 'glide', T: placeOf[i] === placeOf[prev] ? 2000 : 1800, to: placeOf[i], back: true, flipped: false }); }
      emit(i, S.anim.type);
    }

    const stop = () => { S.playing = false; clearTimeout(S.timer); };
    const play = () => {
      stop(); S.playing = true; if (reduce) { go(jobs.length - 1, { instant: true }); S.playing = false; return; }
      let i = 0; if (S.cur !== 0) go(0); else { finalState(0); emit(0, 'none'); }
      const next = () => { if (!S.playing) return; i++; if (i >= jobs.length) { S.playing = false; emit(S.cur, 'end'); return; } go(i); S.timer = setTimeout(next, (S.anim ? S.anim.T : 0) + o.dwell); };
      S.timer = setTimeout(next, (S.anim ? S.anim.T : 0) + o.dwell + 400);
    };

    /* drag to look around */
    let drag = null;
    const pd = e => { drag = { x: e.clientX, y: e.clientY, yaw: S.uYaw, pitch: S.uPitch }; container.setPointerCapture && container.setPointerCapture(e.pointerId); stop(); };
    const pm = e => { if (!drag) return; S.uYaw = drag.yaw + (e.clientX - drag.x) * .008; S.uPitch = Math.max(-1, Math.min(1, drag.pitch + (e.clientY - drag.y) * .006)); };
    const pu = () => { drag = null; };
    container.addEventListener('pointerdown', pd); container.addEventListener('pointermove', pm); container.addEventListener('pointerup', pu); container.addEventListener('pointercancel', pu);

    /* frame */
    const M = new THREE.Matrix4(), up = new THREE.Vector3(), right = new THREE.Vector3(), fwd = new THREE.Vector3(), Q = new THREE.Quaternion(), ZA = new THREE.Vector3(0, 0, 1);
    const gArc = e => e < .3 ? .46 * ease(e / .3) : e < .72 ? .46 + .08 * (e - .3) / .42 : .54 + .46 * ease((e - .72) / .28);
    const gHop = e => .5 * ease(Math.min(1, e / .3)) + .5 * ease(clamp01((e - .66) / .34));
    function frame(now, dt) {
      const A = S.anim; let air = false, P = null;
      if (A) {
        const e = clamp01((now - A.t0) / A.T);
        if (drag === null) { S.uYaw *= Math.pow(.02, dt); S.uPitch *= Math.pow(.02, dt); }
        if (A.type === 'flight' || A.type === 'hop') {
          const m = A.m, fl = A.type === 'flight';
          A.p = ease(clamp01((e - .06) / (fl ? .86 : .8)));
          const tgt = slerpV(m.a.v, m.b.v, fl ? gArc(e) : gHop(e)).normalize();
          S.look.copy(slerpV(A.look0, tgt, ease(Math.min(1, e / (fl ? .14 : .2)))).normalize());
          if (fl) S.d = e < .18 ? lerp(A.d0, 1.05, ease(e / .18)) : e < .74 ? 1.05 : lerp(1.05, .84, ease((e - .74) / .26));
          else { const dm = Math.max(.66, Math.min(.84, .5 + m.ang * .9)); S.d = e < .25 ? lerp(A.d0, dm, ease(e / .25)) : e < .78 ? dm : lerp(dm, Math.max(.62, dm - .06), ease((e - .78) / .22)); }
          if (!A.takeoff && e >= .06) { A.takeoff = true; m.a.f0 = now; if (fl) ripple(m.a, 'takeoff'); }
          if (!A.landed && A.p >= .999) { A.landed = true; A.landT = now; m.b.f0 = now; ripple(m.b, fl ? 'land' : 'hop'); m.target = 1; if (ov && A.type === 'hop') ov.litT = 1; }
          air = A.p > .002 && A.p < .999; P = m.curve.getPointAt(clamp01(A.p));
          // jet
          const sinceL = A.landed ? now - A.landT : 0, show = air || (A.landed && sinceL < 500);
          jetWrap.visible = show;
          if (show) {
            fwd.copy(m.curve.getTangentAt(clamp01(A.p))).normalize(); up.copy(P).normalize(); right.crossVectors(up, fwd).normalize(); up.crossVectors(fwd, right).normalize();
            M.makeBasis(right, up, fwd); Q.setFromRotationMatrix(M).multiply(new THREE.Quaternion().setFromAxisAngle(ZA, (fl ? .26 : .16) * Math.sin(A.p * Math.PI * 2)));
            const sc = (fl ? .115 : .06) * (A.landed ? 1 - clamp01(sinceL / 500) : Math.min(1, A.p * 30)); M.compose(P, Q, new THREE.Vector3(sc, sc, sc)); jetWrap.matrix.copy(M);
            if (air) { const tail = P.clone().addScaledVector(fwd, -(fl ? .05 : .026)), last = hist[hist.length - 1]; const n = last ? Math.min(40, Math.floor(last.p.distanceTo(tail) / (fl ? .0035 : .002))) : 1;
              for (let q = 1; q <= n; q++) hist.push({ p: last ? last.p.clone().lerp(tail, q / n) : tail, t: last ? last.t + (now - last.t) * q / n : now, r: [Math.random() - .5, Math.random() - .5, Math.random() - .5] }); }
          }
          if (ov && A.type === 'hop') ov.target = 1;
        } else {
          const to = A.to; S.look.copy(slerpV(A.look0, to.v, ease(Math.min(1, e / (A.type === 'glide' ? 1 : .45)))).normalize());
          if (A.type === 'same') { S.d = lerp(A.d0, .78, ease(Math.min(1, e / .5))); if (!A.flipped && e >= .3) { A.flipped = true; setPlate(S.cur, true); ripple(to, 'pulse'); to.f0 = now; } }
          else S.d = lerp(A.d0, .96, ease(e)) + .14 * Math.sin(Math.PI * e) * clamp01(A.look0.angleTo(to.v) - .3);
        }
        if (e >= 1) { S.anim = null; S.settleAt = now + (A.type === 'glide' ? 0 : 2200); jetWrap.visible = false; const m = moves[S.cur]; if (ov) ov.target = m && m.type === 'hop' && m.a.state >= 0 ? .6 : 0; }
      } else if (now > S.settleAt) S.d += (.96 - S.d) * Math.min(1, dt * 1.4);

      // globe orientation from the look direction (+ user drag), camera distance
      const f = facing(S.look); globe.rotation.set(f.pitch * pk(S.d) + S.uPitch, f.yaw + S.uYaw, 0, 'XYZ');
      camera.position.set(0, 0, Math.max(1.25, V.dist * Math.max(S.d, .97))); camera.lookAt(0, 0, 0); clouds.material.opacity = .3 + .4 * clamp01((S.d - .7) / .3); camDir.copy(camera.position).normalize(); globe.updateMatrixWorld();
      clouds.rotation.y += dt * .012;
      const t = now / 1000;
      // contrail
      const life = trailMat.uniforms.uLife.value * 1000; while (hist.length && (now - hist[0].t > life + 100 || hist.length > TN)) hist.shift();
      trail.visible = hist.length > 0;
      if (trail.visible) { hist.forEach((h, i) => { tPos[i * 3] = h.p.x; tPos[i * 3 + 1] = h.p.y; tPos[i * 3 + 2] = h.p.z; tAge[i] = (now - h.t) / 1000; tRnd.set(h.r, i * 3); }); tg.setDrawRange(0, hist.length); tg.attributes.position.needsUpdate = tg.attributes.aAge.needsUpdate = tg.attributes.aRnd.needsUpdate = true; trailMat.uniforms.uScale.value = V.scale; }
      // routes + year tags
      const cur = S.cur, curPlace = placeOf[cur];
      const plateShow = !(A && (A.type === 'flight' || A.type === 'hop') && !A.landed);
      const holdPlate = A && ((A.m && !A.landed) || (A.type === 'same' && !A.flipped)); if (!holdPlate) setPlate(cur, false);
      const cp = project(curPlace.v.clone().multiplyScalar(1.02));
      let pr = { l: 0, t: 0, r: 0, b: 0 };
      { const pw = plate.offsetWidth || 240, ph = plate.offsetHeight || 48; let px = cp.x + 16, py = cp.y - ph - 14; if (px + pw > V.W - 8) px = cp.x - pw - 16; px = Math.max(8, px); py = Math.max(8, Math.min(V.H - ph - 8, py)); if (V.W < 520) { px = 8; py = V.H - ph - 8; } const vis = plateShow && cp.front > .2; place(plate, px, py, vis); if (vis) pr = { l: px, t: py, r: px + pw, b: py + ph }; }
      moves.forEach(m => { if (!m || !m.mesh) return; m.al += (m.target - m.al) * Math.min(1, dt * (m.target ? .9 : 3)); m.mat.uniforms.uAlpha.value = (m.type === 'flight' ? .42 : .5) * m.al; m.mesh.visible = m.al > .01;
        if (m.tag) { const q = project(m.curve.getPointAt(.5)); const w = m.tag.offsetWidth || 130; const x = Math.max(8, Math.min(V.W - w - 8, q.x - w / 2)), y = Math.max(8, q.y - 32); const clash = x < pr.r && x + w > pr.l && y < pr.b && y + 24 > pr.t; m.tag.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; m.tag.style.opacity = (m.al > .3 && q.front > .05 && !clash) ? Math.min(1, m.al * 1.4) : 0; } });
      // city lights
      const reached = new Set(placeOf.slice(0, cur + 1)); if (A && A.m && !A.landed) reached.delete(A.m.b);
      places.forEach((p, i) => {
        const on = reached.has(p), act = p === curPlace && !(A && A.m && !A.landed), pulse = reduce ? 0 : Math.sin(t * 2.2 + i * 1.7);
        p.halo.visible = p.core.visible = on; if (on) { p.halo.scale.setScalar((act ? .34 : .25) * (1 + .08 * pulse) * Math.min(1, S.d + .2)); p.halo.material.opacity = (act ? .75 : .5) * (.85 + .15 * pulse); p.core.scale.setScalar((act ? .08 : .06) * Math.min(1, S.d + .2)); }
        const fk = p.f0 > 0 ? (now - p.f0) / 750 : 2; p.flash.visible = fk < 1 && !reduce; if (p.flash.visible) { p.flash.scale.setScalar(.12 + .45 * ease(fk)); p.flash.material.opacity = Math.pow(1 - fk, 1.5); }
        const q = project(p.v.clone().multiplyScalar(1.02)), w = p.tag.offsetWidth || 100, x = q.x - w / 2, y = q.y + 14, clash = x < pr.r && x + w > pr.l && y < pr.b && y + 22 > pr.t;
        place(p.tag, x, y, on && q.front > .3 && !clash && x > 0 && x + w < V.W);
      });
      // ripples
      rings.forEach(r => { if (r.t0 < 0 || now < r.t0) { r.m.visible = false; return; } const k = (now - r.t0) / 1500; if (k >= 1) { r.t0 = -1; r.m.visible = false; return; } r.m.visible = true; r.m.scale.setScalar(.008 + r.max * (1 - Math.pow(1 - k, 2.4))); r.m.material.opacity = r.op * Math.pow(1 - k, 1.6); });
      // state overlay + thinner clouds while it shows
      if (ov) { ov.vis += (ov.target - ov.vis) * Math.min(1, dt * 2.2); ov.litA += (ov.litT - ov.litA) * Math.min(1, dt * 2); ov.lines.m.material.opacity = ov.vis * .9; ov.dim.m.material.opacity = ov.vis; ov.lit.m.material.opacity = ov.litA * Math.min(1, ov.vis * 1.6) * (.85 + .15 * Math.sin(t * 3)); [ov.lines, ov.dim, ov.lit].forEach(L => { L.m.visible = L.m.material.opacity > .01; }); clouds.material.opacity = .9 - .5 * ov.vis; }
      renderer.render(scene, camera);
    }

    const loop = () => { S.raf = requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05, (now - S.last) / 1000); S.last = now; if (!S.visible || document.hidden) return; try { frame(now, dt); } catch (e) { if (!S.err) { S.err = 1; console.warn('CareerGlobe', e); } } };
    const ro = new ResizeObserver(resize); ro.observe(container); resize();
    const io = new IntersectionObserver(([en]) => {
      S.visible = en.isIntersecting;
      if (en.isIntersecting && !S.played && o.autoplayOnView) { S.played = true; if (reduce) go(jobs.length - 1, { instant: true }); else setTimeout(() => { if (!S.anim && !S.playing) play(); }, 600); }
    }, { threshold: .4 });
    io.observe(container);
    finalState(S.cur); S.look.copy(placeOf[S.cur].v);
    loop();

    const api = {
      go, play, stop,
      on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return api; },
      get index() { return S.cur; },
      get playing() { return S.playing; },
      moves: moves.map(m => m && { from: m.a.name, to: m.b.name, type: m.type, km: Math.round(m.km) }),
      _s: S, _project: (lat, lon) => { const q = project(v3(lat, lon, 1.02)); return { x: q.x / V.W, y: q.y / V.H, front: q.front }; },
      destroy() { stop(); cancelAnimationFrame(S.raf); ro.disconnect(); io.disconnect(); container.removeEventListener('pointerdown', pd); container.removeEventListener('pointermove', pm); container.removeEventListener('pointerup', pu); container.removeEventListener('pointercancel', pu);
        geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); if (ov) [ov.dim, ov.lit, ov.lines].forEach(L => L.t.dispose()); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); canvas.remove(); layer.remove(); container.classList.remove('cg-root'); }
    };
    return api;
  }

  root.CareerGlobe = { mount, classify: (a, b) => classify({ v: v3(a.lat, a.lon), country: a.country }, { v: v3(b.lat, b.lon), country: b.country }) };
})(window);
