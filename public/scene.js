'use strict';
/*
 * Cảnh 3D: máy quay, ánh sáng, mô hình dựng bằng Blender (thư mục blender/) và cử động.
 * Đơn vị: 1 = bề rộng 1 ô. X sang phải, Y lên trên, Z về phía người xem.
 * view.js đưa danh sách quân kèm tư thế, file này vẽ rồi trả về 1 canvas trong suốt để chồng lên bàn cờ.
 */
(function () {
  const T = window.THREE; const V3 = T.Vector3; const PITCH = 44 * Math.PI / 180; const LEAN = 0.24; // LEAN: ngả quân về phía máy quay một chút cho thấy mặt
  const MODEL = 1.32; const TAU = Math.PI * 2;
  const cam = new T.PerspectiveCamera(24, 1, 1, 80); const tmp = new V3();
  let W = 0; let H = 0; let rd = null; let models = null; let board = null; let units = null; let k0 = 60; let shadowAt = null;
  const R = { ok: false, ready: false, sq: Math.sin(PITCH), up: Math.cos(PITCH) };
  // Khung phải lọt hết vào vùng nhìn: 4 góc bàn (tính cả chiều cao quân) và hàng chờ
  const BOX = [[-4.0, 1.5, -3.03], [4.0, 1.5, -3.03], [-4.75, 0, 4.86], [4.75, 0, 4.86], [-4.75, 1.2, 4.3], [4.75, 1.2, 4.3]];

  /** W, H: cả canvas. r: vùng trống giữa các bảng, bàn cờ được căn vào đó. */
  R.resize = (w, h, dpr, r) => {
    W = w; H = h; cam.aspect = r.w / r.h; cam.setViewOffset(r.w, r.h, -r.x, -r.y, W, H); let d = 20; let zc = 0.6;
    for (let i = 0; i < 24; i++) { // lùi máy quay tới khi vừa khung, rồi chỉnh cho cân trên dưới
      cam.position.set(0, Math.sin(PITCH) * d, zc + Math.cos(PITCH) * d); cam.lookAt(0, 0, zc); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 1e9; let x1 = -1e9; let y0 = 1e9; let y1 = -1e9; for (const b of BOX) { const p = R.project(b[0], b[1], b[2]); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      const k = Math.max((x1 - x0) / (r.w - 8), (y1 - y0) / (r.h - 10)); d *= 1 + (k - 1) * 0.8; zc += ((y0 + y1) / 2 - (r.y + r.h / 2)) / R.scale(0, 0, 0) / R.sq * 0.8;
    }
    k0 = R.scale(0, 0, 0); if (rd) { rd.setPixelRatio(dpr); rd.setSize(W, H, false); }
  };
  R.project = (x, y, z) => { tmp.set(x, y, z).project(cam); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H }; };
  /** Số điểm ảnh ứng với 1 đơn vị tại chỗ đó: ở xa thì nhỏ hơn. */
  R.scale = (x, y, z) => { const a = R.project(x - 0.5, y, z); const b = R.project(x + 0.5, y, z); return b.x - a.x; };
  R.unit = () => k0;
  /** Điểm trên mặt phẳng cao y ứng với tọa độ màn hình. */
  R.ground = (sx, sy, y) => { const p = tmp.set(sx / W * 2 - 1, 1 - sy / H * 2, 0.5).unproject(cam).sub(cam.position).normalize(); const t = ((y || 0) - cam.position.y) / p.y; return { x: cam.position.x + p.x * t, z: cam.position.z + p.z * t }; };

  /* ---------- Dựng cảnh ---------- */
  const lights = (s, k) => {
    s.add(new T.HemisphereLight('#fff1da', '#38506a', 1.35 * k)); const sun = new T.DirectionalLight('#ffe9c8', 2.5 * k); sun.position.set(-5, 11, 6.5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -9; c.right = 9; c.top = 9; c.bottom = -8; c.near = 1; c.far = 30; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; s.add(sun);
    const rim = new T.DirectionalLight('#8fc4ff', 1.5 * k); rim.position.set(4, 5, -9); s.add(rim); return s;
  };
  const LOOK = { mau: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 }), kimloai: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.62 }), sang: () => new T.MeshBasicMaterial({ vertexColors: true }) };
  const kind = (m) => Object.keys(LOOK).find((k) => (m.name || '').startsWith(k)) || 'mau';
  const load = (url) => new Promise((ok, no) => new T.GLTFLoader().load(url, (g) => ok(g.scene), undefined, no));

  R.init = async () => {
    if (rd || R.ok === null) return;
    try { rd = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch (e) { R.ok = null; return; } // máy không có WebGL: view.js tự vẽ kiểu cũ
    rd.setClearColor(0, 0); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.toneMapping = T.NoToneMapping; R.ok = true;
    const pm = new T.PMREMGenerator(rd); const env = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
    board = lights(new T.Scene(), 0.92); units = lights(new T.Scene(), 1); for (const s of [board, units]) { s.environment = env; s.environmentIntensity = 0.42; }
    // Mặt phẳng vô hình chỉ để hứng bóng của quân
    for (const [w, h, y, z] of [[24, 7.4, 0.012, -0.1], [9.2, 1, 0.142, 4.32]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShadowMaterial({ opacity: 0.42 })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; units.add(m); }
    try {
      const [q, b] = await Promise.all([load('models/quan.glb'), load('models/ban.glb')]); models = {};
      for (const root of q.children.slice()) { root.updateMatrixWorld(true); models[root.userData.name || root.name] = root; }
      const shared = Object.fromEntries(Object.keys(LOOK).map((k) => [k, LOOK[k]()])); b.traverse((o) => { if (o.isMesh) { o.material = shared[kind(o.material)]; o.receiveShadow = true; o.castShadow = !/nuoc|trong/.test((o.parent.userData.name || '') + (o.userData.name || '')); } });
      board.add(b); R.ready = true; if (R.onready) R.onready();
    } catch (e) { console.warn('Không tải được mô hình 3D, dùng hình phẳng.', e); }
  };
  /** Vẽ bàn cờ và cảnh xung quanh, chỉ gọi khi đổi cỡ màn hình. */
  R.board = () => { rd.render(board, cam); return rd.domElement; };

  /* ---------- Quân cờ ---------- */
  const live = new Map(); const pool = {};
  function make(id) {
    const src = models[id]; if (!src) return null; const root = src.clone(true); const mats = Object.fromEntries(Object.keys(LOOK).map((k) => [k, LOOK[k]()])); const part = {};
    for (const p of root.children) { const n = (p.userData.name || p.name).split('.').pop(); part[n] = p; p.userData.at = p.position.clone(); p.traverse((o) => { if (o.isMesh) { o.material = mats[kind(o.material)]; o.castShadow = true; o.receiveShadow = true; } }); }
    const g = new T.Group(); g.add(root); return { id, g, root, part, mats, st: null };
  }
  const ease = (k) => 1 - (1 - k) * (1 - k); const back = (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  const HOP = { motgio: 1, coctia: 1, sodua: 1, pet_tho: 1, pet_coc: 1, pet_lac: 1 }; const SWIM = { cachep: 1, ngutinh: 1, pet_chep: 1, matroi: 1 };
  /**
   * o: { key, id, X, Y, Z, yaw, scale, smooth, walk, atk, far, cast, hurt, stun, down, die, drag, glow, dim, hop, calm }
   * atk, cast, die chạy 0..1; walk là 0 hoặc 1.
   */
  function pose(m, o, now, dt) {
    let s = m.st; const fresh = !s; if (fresh) s = m.st = { x: o.X, y: o.Y || 0, z: o.Z, yaw: o.yaw || 0, born: now, scale: o.scale, up: -1e9, vx: 0, w: 0, seed: (o.key.length * 37 + (o.X * 13.7 | 0) * 5) % 100 };
    if (!fresh && o.scale > s.scale * 1.03 && o.id === m.id) s.up = now; s.scale = o.scale;
    const f = o.smooth ? 1 - Math.exp(-dt * (o.drag ? 24 : 13)) : 1; const px = s.x; const pz = s.z; s.x += (o.X - s.x) * f; s.z += (o.Z - s.z) * f; s.y += ((o.Y || 0) - s.y) * (o.smooth ? f : 1);
    const sp = dt > 0 ? Math.hypot(s.x - px, s.z - pz) / dt : 0; const moving = o.walk || (o.smooth && !o.drag && sp > 0.5) ? 1 : 0; s.w += (moving - s.w) * (1 - Math.exp(-dt * 12)); s.vx += ((dt > 0 ? (s.x - px) / dt : 0) - s.vx) * 0.25;
    let want = o.yaw || 0; if (o.smooth && !o.drag && sp > 0.9 && o.face) want = Math.atan2(s.x - px, s.z - pz); let d = (want - s.yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; s.yaw += d * (1 - Math.exp(-dt * 11));
    const t = now / 1000 + s.seed; const P = m.part; const g = m.g; const calm = o.calm; const w = s.w; const A = o.atk ? Math.sin(Math.min(1, o.atk) * Math.PI) : 0; const wind = o.atk && o.atk < 0.35 ? o.atk / 0.35 : 0; const C = o.cast ? Math.sin(o.cast * Math.PI) : 0;
    const age = (now - s.born) / 420; const pop = age < 1 && !calm ? 0.35 + 0.65 * back(Math.min(1, age)) : 1; const star = (now - s.up) / 700; const spin = star < 1 && !calm ? 1 - ease(star) : 0;
    const step = Math.sin(t * 13); const breath = calm ? 0 : Math.sin(t * 2.4); const big = o.scale * MODEL * pop * (1 + spin * 0.35 + C * 0.12);
    let y = s.y + (calm ? 0 : Math.abs(step) * 0.05 * w); if (HOP[m.id] && w > 0.1) y += Math.abs(Math.sin(t * 9)) * 0.16 * w; if (SWIM[m.id] && !calm) y += 0.05 + Math.sin(t * 2.2) * 0.045; if (o.hop && !calm) y += Math.abs(Math.sin(t * 7)) * 0.2; y += C * 0.12 + spin * 0.5;
    g.position.set(s.x, y, s.z); g.rotation.set(-LEAN, s.yaw + spin * TAU, 0); g.scale.set(big * (1 - breath * 0.008), big * (1 + breath * 0.014 - (o.hurt || 0) * 0.06), big * (1 - breath * 0.008));
    const r = m.root; r.rotation.set(0, 0, 0); r.position.set(0, 0, 0);
    if (o.drag) { r.rotation.z = Math.max(-0.5, Math.min(0.5, -s.vx * 0.05)); r.rotation.x = -0.12 + Math.sin(t * 5) * 0.04; }
    if (o.hurt && !calm) r.position.x = Math.sin(now * 0.08) * 0.035 * o.hurt;
    if (o.atk) { if (o.far) { r.position.z = -0.07 * A; r.rotation.x = -0.1 * A; } else r.rotation.x = 0.34 * A - 0.16 * wind; }
    if (o.stun) { r.rotation.z = Math.sin(t * 6) * 0.1; r.rotation.x = 0.12; }
    if (o.down) { r.rotation.x = -1.45; r.position.y = 0.16; } if (o.die) { r.rotation.x = -1.45 * ease(Math.min(1, o.die * 1.8)); r.position.y = 0.14 - Math.max(0, o.die - 0.55) * 0.9; }
    for (const n in P) { P[n].rotation.set(0, 0, 0); P[n].position.copy(P[n].userData.at); }
    const swing = step * 0.75 * w; if (P.legL) P.legL.rotation.x = -swing; if (P.legR) P.legR.rotation.x = swing; if (P.legL2) P.legL2.rotation.x = -swing; if (P.legR2) P.legR2.rotation.x = swing;
    const idle = calm ? 0 : Math.sin(t * 2.4 + 0.6) * 0.06; if (P.armL) { P.armL.rotation.x = swing * 0.7 - C * 2.7 - (o.drag ? 2.2 : 0) - (o.hop ? 2.5 : 0); P.armL.rotation.z = idle + (o.drag ? Math.sin(t * 11) * 0.3 : 0); }
    if (P.armR) { P.armR.rotation.x = -swing * 0.7 - C * 2.5 - (o.drag ? 1.2 : 0) - (o.hop ? 1.6 : 0) + (o.atk ? (o.far ? -1.35 * A : wind * -2.3 + (o.atk >= 0.35 ? -2.3 + Math.min(1, (o.atk - 0.35) / 0.25) * 2.9 * (o.atk < 0.75 ? 1 : (1 - o.atk) / 0.25) : 0)) : 0); P.armR.rotation.z = -idle; }
    if (P.head) { P.head.rotation.y = calm || o.atk ? 0 : Math.sin(t * 0.9) * 0.14 * (1 - w); P.head.rotation.x = o.atk && !P.armR ? 0.45 * A - 0.3 * wind : breath * 0.025; P.head.rotation.z = o.stun ? Math.sin(t * 5) * 0.2 : 0; }
    if (P.tail) { P.tail.rotation.y = calm ? 0 : Math.sin(t * (2.6 + 5 * w)) * 0.2; P.tail.rotation.x = breath * 0.04; } const flap = calm ? 0 : Math.sin(t * (3 + 11 * Math.max(w, A, o.drag || o.hop ? 1 : 0))) * (0.16 + 0.35 * Math.max(w, A)); if (P.wingL) P.wingL.rotation.y = flap; if (P.wingR) P.wingR.rotation.y = -flap;
    const lit = o.dim ? 0.36 : 1; const hot = Math.max(o.hurt ? 0.26 * o.hurt : 0, 0); for (const k in m.mats) { const q = m.mats[k]; q.color.setScalar(lit); if (q.emissive) { if (hot) q.emissive.setRGB(hot, hot * 0.75, hot * 0.6); else if (o.glow) { const z = 0.07 + 0.045 * Math.sin(now / 210); q.emissive.setRGB(z, z * 0.78, z * 0.25); } else if (spin) q.emissive.setRGB(spin * 0.8, spin * 0.6, spin * 0.2); else q.emissive.setRGB(0, 0, 0); } const tr = !!o.die && o.die > 0.4; if (q.transparent !== tr) { q.transparent = tr; q.needsUpdate = true; } q.opacity = tr ? Math.max(0, 1 - (o.die - 0.4) / 0.6) : 1; }
    m.at = s;
  }
  let last = 0;
  R.frame = (list, now) => {
    const dt = Math.min(0.06, (now - last) / 1000 || 0); last = now; const seen = new Set();
    for (const o of list) {
      let m = live.get(o.key); if (m && m.id !== o.id) { drop(o.key, m); m = null; }
      if (!m) { m = (pool[o.id] = pool[o.id] || []).pop() || make(o.id); if (!m) continue; m.st = null; live.set(o.key, m); units.add(m.g); }
      seen.add(o.key); pose(m, o, now, dt);
    }
    for (const [k, m] of live) if (!seen.has(k)) drop(k, m);
    rd.render(units, cam); return rd.domElement;
  };
  function drop(k, m) { live.delete(k); units.remove(m.g); (pool[m.id] = pool[m.id] || []).push(m); }
  const tallOf = {};
  /** Chiều cao mô hình (đã phóng), để đặt thanh máu trên đầu. */
  R.tall = (id) => { if (!models || !models[id]) return 1.2; if (!tallOf[id]) { let m = 0; for (const p of models[id].children) p.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); m = Math.max(m, p.position.y + o.geometry.boundingBox.max.y); } }); tallOf[id] = Math.min(1.12, m) * MODEL; } return tallOf[id]; };
  /** Vị trí đang hiển thị của 1 quân (khi đang trượt thì khác vị trí thật). */
  R.where = (key) => { const m = live.get(key); return m && m.st ? m.st : null; };
  window.R3 = R;
})();
