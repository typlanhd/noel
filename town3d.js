/* =====================================================================
   Ngôi làng tuyết 3D thật (Three.js / WebGL): nhà có mái tuyết, cây thông, cây thông
   Noel, quầy chợ, người tuyết, sân trượt băng có người trượt, vòng đu quay, cổng đèn,
   đèn đường, khói ống khói và tuyết rơi trong không gian. Camera xoay nhẹ theo con trỏ
   hoặc ngón tay nên có chiều sâu thật. Nếu thiết bị không có WebGL thì dùng lại bản SVG.
   ===================================================================== */
const Town3D = {
  on: false, running: false, raf: 0, last: 0, t: 0, enter: 0,
  yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, R: 22, ema: 16, lowered: false,

  init() {
    if (this.on) return true;
    if (!window.THREE) return false;
    const cv = $('#town3d');
    let r;
    try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { return false; }
    if (!r.getContext()) return false;
    this.cv = cv; this.r = r; r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd6e5f7, 26, 78);
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.5, 160);
    try { this.build(); } catch (e) { console.warn('Town3D build', e); return false; }
    this.on = true;
    document.body.classList.add('t3d');
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.stop(); this.on = false; document.body.classList.remove('t3d'); });
    const vil = $('#village');
    vil.addEventListener('pointermove', e => {
      const b = vil.getBoundingClientRect();
      this.tyaw = (((e.clientX - b.left) / b.width) - .5) * 2 * 0.34;
      this.tpitch = (((e.clientY - b.top) / b.height) - .5) * 2 * 0.6;
    });
    this.resize();
    return true;
  },

  resize() {
    if (!this.on) return;
    const w = this.cv.clientWidth || 360, h = this.cv.clientHeight || 400;
    const cap = this.lowered ? 1 : (w < 700 ? 1.6 : 2);
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.fov = 50; this.cam.updateProjectionMatrix();
    const ta = Math.tan(25 * Math.PI / 180);
    this.R = Math.min(32, Math.max(this.cam.aspect < 1.2 ? 14 : 22, 8.5 / (ta * this.cam.aspect)));
  },

  /* ---------- dựng cảnh ---------- */
  build() {
    const T = THREE, sc = this.scene;
    const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    const rr = (a, b) => a + (b - a) * rnd();
    const _e = new T.Euler(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
    const MX = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) =>
      new T.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    class Bld {
      constructor() { this.P = []; this.N = []; this.C = []; }
      add(g, col, m) {
        const c = new T.Color(col);
        g = g.index ? g.toNonIndexed() : g;
        if (m) g.applyMatrix4(m);
        const p = g.attributes.position.array, n = g.attributes.normal ? g.attributes.normal.array : p;
        for (let i = 0; i < p.length; i++) { this.P.push(p[i]); this.N.push(n[i]); }
        for (let i = 0; i < p.length / 3; i++) this.C.push(c.r, c.g, c.b);
        g.dispose();
      }
      mesh(mat) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
        return new T.Mesh(g, mat);
      }
    }
    const solid = new Bld(), glow = new Bld(), decal = new Bld(), pool = new Bld();
    const BOX = (w, h, d) => {                       // hộp vát cạnh mềm như modifier Bevel của Blender
      const r = Math.min(0.07, w / 4, h / 4, d / 4), x = w / 2 - r, y = h / 2 - r, sh = new T.Shape();
      sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
      const g = new T.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    };
    const prism = (hw, y0, y1, len) => {
      const s = new T.Shape(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(0, y1); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: len - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }); g.translate(0, 0, -(len - 0.12) / 2); return g;
    };
    const pts = {};
    const P = (k, x, y, z, col) => { (pts[k] = pts[k] || []).push(x, y, z, ...(new T.Color(col)).toArray()); };
    const wpos = m => new T.Vector3().setFromMatrixPosition(m);
    this.smokeSrc = [];

    /* ---- nền tuyết ---- */
    {
      const g = new T.PlaneGeometry(190, 190, 96, 96); g.rotateX(-Math.PI / 2);
      const pos = g.attributes.position, col = [];
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x * 0.82, z - 4);
        const k = Math.min(1, Math.max(0, (r - 19) / 22)); const sm = k * k * (3 - 2 * k);
        const n = Math.sin(x * 0.11) * Math.cos(z * 0.09) + 0.5 * Math.sin(x * 0.23 + z * 0.17) + 0.3;
        const y = sm * (1.6 + 2.2 * n) + Math.sin(x * 0.5) * Math.cos(z * 0.4) * 0.06;
        pos.setY(i, y);
        const sh = 0.92 + 0.08 * Math.sin(x * 0.2) * Math.cos(z * 0.2);
        col.push(sh * 0.97, sh * 0.985, 1);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      { const gm = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })); gm.receiveShadow = true; sc.add(gm); }
    }
    /* đường mòn tuyết nén */
    solid.add(new T.CylinderGeometry(7.5, 7.7, 0.05, 40), 0xe6effa, MX(0, 0.025, 2, 0, 1, 1, 0.78));
    solid.add(new T.CylinderGeometry(1.5, 1.5, 0.04, 20), 0xdce8f7, MX(0, 0.03, -6.5, 0, 1.6, 1, 4.6));

    /* ---- nhà ---- */
    const winTex = [];
    const house = (x, z, ry, w, d, h, rh, wall, roof, opt = {}) => {
      const Pm = MX(x, 0, z, ry), L = (...a) => Pm.clone().multiply(MX(...a));
      solid.add(BOX(w, h, d), wall, L(0, h / 2, 0));
      solid.add(BOX(w + 0.3, 0.35, d + 0.3), 0xf4f7fc, L(0, 0.17, 0));              // bệ tuyết
      const hw = w / 2 + 0.4;
      solid.add(prism(hw, 0, rh, d + 0.8), roof, L(0, h, 0));                       // mái
      solid.add(prism(hw - 0.1, 0.12, rh + 0.2, d + 0.92), 0xffffff, L(0, h, 0));    // tuyết trên mái
      solid.add(BOX(w + 0.5, 0.08, 0.22), 0xf2f6fc, L(0, h + 0.02, d / 2 + 0.32));   // tuyết mép
      // cửa sổ mặt tiền
      const cols = Math.max(1, Math.round(w / 1.7));
      const win = (lx, ly, lz, rot) => {
        const m = L(lx, ly, lz, rot);
        solid.add(BOX(0.74, 0.92, 0.1), 0xfdfdff, m);
        glow.add(BOX(0.56, 0.74, 0.12), 0xffd37a, m);
        solid.add(BOX(0.84, 0.09, 0.26), 0xffffff, m.clone().multiply(MX(0, -0.5, 0.05)));
        solid.add(BOX(0.05, 0.76, 0.14), 0xfdfdff, m);
        const v = wpos(m.clone().multiply(MX(0, 0, 0.2))); P('win', v.x, v.y, v.z, 0xffb85a);
      };
      for (let i = 0; i < cols; i++) {
        const lx = (i - (cols - 1) / 2) * (w / cols);
        if (!(opt.door && lx === 0 && cols % 2)) win(lx, h * 0.62, d / 2 + 0.03, 0);
        else win(lx, h * 0.72, d / 2 + 0.03, 0);
      }
      if (opt.floor2) for (let i = 0; i < cols; i++) win((i - (cols - 1) / 2) * (w / cols), h * 0.32, d / 2 + 0.03, 0);
      const sd = Math.max(1, Math.round(d / 2.2));
      for (let i = 0; i < sd; i++) { const lz = (i - (sd - 1) / 2) * (d / sd); win(w / 2 + 0.03, h * 0.58, lz, Math.PI / 2); win(-w / 2 - 0.03, h * 0.58, lz, -Math.PI / 2); }
      // cửa chính
      const dw = Math.min(1.0, w * 0.28);
      solid.add(BOX(dw, 1.45, 0.12), opt.door || 0x8b5a3c, L(opt.dx || 0, 0.73, d / 2 + 0.05));
      solid.add(BOX(dw + 0.3, 0.14, 0.34), 0xffffff, L(opt.dx || 0, 1.55, d / 2 + 0.12));
      glow.add(BOX(dw * 0.5, 0.5, 0.13), 0xffd9a0, L(opt.dx || 0, 1.0, d / 2 + 0.06));
      // cửa sổ tròn trên đầu hồi
      glow.add(new T.CylinderGeometry(0.28, 0.28, 0.1, 16), 0xffd37a, L(0, h + rh * 0.36, d / 2 + 0.42, 0, 1, 1, 1, Math.PI / 2));
      solid.add(new T.TorusGeometry(0.3, 0.05, 6, 16), 0xffffff, L(0, h + rh * 0.36, d / 2 + 0.44));
      { const v = wpos(L(0, h + rh * 0.36, d / 2 + 0.6)); P('win', v.x, v.y, v.z, 0xffb85a); }
      // ống khói
      const cx = w * 0.26, cy = h + rh * (1 - cx / hw) - 0.15;
      solid.add(BOX(0.58, 1.1, 0.58), 0xb5614a, L(cx, cy + 0.55, -d * 0.12));
      solid.add(BOX(0.72, 0.16, 0.72), 0xffffff, L(cx, cy + 1.14, -d * 0.12));
      this.smokeSrc.push(wpos(L(cx, cy + 1.3, -d * 0.12)));
      // đèn chớp dọc mép mái
      const n = Math.round(w * 1.4);
      for (let i = 0; i <= n; i++) {
        const lx = -hw + 0.2 + i * (2 * hw - 0.4) / n, ly = h + 0.04 + Math.abs(0) ;
        const v = wpos(L(lx, h + 0.05, d / 2 + 0.45));
        P(i % 2 ? 'tA' : 'tB', v.x, v.y, v.z, [0xff6b6b, 0xffd35a, 0x7fd0ff, 0x9dff9d][i % 4]);
      }
      // bóng đổ + tuyết chân nhà
      decal.add(new T.CircleGeometry(1, 20), 0x6d86b3, MX(x, 0.035, z, ry, (w + 1.6) * 0.62, 1, (d + 1.6) * 0.62, -Math.PI / 2).multiply(new T.Matrix4()));
      for (let i = 0; i < 4; i++) solid.add(new T.SphereGeometry(0.5, 8, 6), 0xffffff, L((i - 1.5) * (w / 3.2), 0.05, d / 2 + 0.5, 0, 1.4, 0.42, 1));
    };
    house(-9.6, -9.2, 0.14, 6.4, 4.8, 4.2, 3.2, 0xf4e6cf, 0xb9604a, { door: 0x7a4a2e, floor2: true });
    house(-3.3, -10.6, 0.08, 3.6, 3.2, 2.8, 2.2, 0xa9c4e4, 0x5b7fb8, {});
    house(2.4, -11.2, -0.05, 4.4, 3.6, 3.0, 2.4, 0xf6ead2, 0xc86a4a, { floor2: true });
    house(8.6, -10.2, -0.2, 4.0, 3.4, 2.8, 2.2, 0xbcd8ee, 0xb5524a, {});
    house(14.2, -12, -0.3, 3.6, 3.2, 2.6, 2.0, 0xf3d0c4, 0x4f7fb0, {});
    house(-16.4, -13, 0.3, 3.8, 3.4, 2.8, 2.1, 0xe9d9f0, 0x5a6fb0, {});
    house(-5, -17.5, 0.05, 4.6, 3.6, 3.2, 2.4, 0xf1d4c4, 0x6b5ca5, {});
    house(6, -18.5, -0.05, 4.6, 3.6, 3.2, 2.4, 0xd6e6f2, 0xc2493e, {});

    /* ---- cây thông ---- */
    const GREENS = [0x2f7a66, 0x2a6f6c, 0x357f62, 0x2c6a5e];
    const fir = (x, z, s, lights) => {
      const g = GREENS[Math.floor(rnd() * GREENS.length)];
      solid.add(new T.CylinderGeometry(0.16 * s, 0.22 * s, 0.9 * s, 6), 0x6b4630, MX(x, 0.35 * s, z));
      for (let i = 0; i < 4; i++) {
        const r = s * (1.15 - i * 0.22), hh = s * 1.3, y = s * (0.5 + i * 0.85);
        solid.add(new T.ConeGeometry(r, hh, 9), g, MX(x, y + hh / 2, z, i * 0.5));
        const hs = hh * 0.56;
        solid.add(new T.ConeGeometry(r * 0.6, hs, 9), 0xffffff, MX(x, y + hh + 0.06 - hs / 2, z, i * 0.5));
        if (lights) for (let k = 0; k < 5; k++) {
          const a = k / 5 * 6.283 + i, rr2 = r * 0.5 * 1.02;
          P(k % 2 ? 'tA' : 'tB', x + Math.cos(a) * rr2, y + hh * 0.38, z + Math.sin(a) * rr2, [0xff6b6b, 0xffd35a, 0x7fd0ff, 0xffffff][(k + i) % 4]);
        }
      }
      decal.add(new T.CircleGeometry(1, 16), 0x6d86b3, MX(x, 0.035, z, 0, s * 1.5, 1, s * 1.5, -Math.PI / 2));
    };
    // cây thông Noel nổi bật giữa quảng trường
    if (false) {
      const x = 0, z = 1.6, s = 1.25;
      solid.add(new T.CylinderGeometry(0.3, 0.38, 0.8, 8), 0x6b4630, MX(x, 0.35, z));
      for (let i = 0; i < 5; i++) {
        const r = s * (1.5 - i * 0.26), hh = s * 1.25, y = s * (0.6 + i * 0.7);
        solid.add(new T.ConeGeometry(r, hh, 12), 0x2d8068, MX(x, y + hh / 2, z, i * 0.4));
        const hs = hh * 0.5;
        solid.add(new T.ConeGeometry(r * 0.55, hs, 12), 0xffffff, MX(x, y + hh + 0.05 - hs / 2, z, i * 0.4));
        for (let k = 0; k < 9; k++) {
          const a = k / 9 * 6.283 + i * 0.7, rr2 = r * 0.52 * 1.05, yy = y + hh * 0.34;
          P(k % 2 ? 'tA' : 'tB', x + Math.cos(a) * rr2, yy, z + Math.sin(a) * rr2, [0xff5a5a, 0xffd35a, 0x6fc8ff, 0xffffff, 0xff9ad0][(k + i) % 5]);
          if (k % 3 === 0) solid.add(new T.SphereGeometry(0.17, 8, 6), [0xe23f3f, 0xf2c14e, 0x4aa3e8][(k + i) % 3], MX(x + Math.cos(a) * rr2 * 1.02, yy, z + Math.sin(a) * rr2 * 1.02));
        }
      }
      const topY = s * (0.6 + 4 * 0.7) + s * 1.25 + 0.2;
      glow.add(new T.OctahedronGeometry(0.34, 0), 0xffd86a, MX(x, topY, z, 0.3, 1, 1.5, 1));
      P('star', x, topY, z, 0xffe6a0);
      decal.add(new T.CircleGeometry(1, 20), 0x6d86b3, MX(x, 0.036, z, 0, 3.2, 1, 3.2, -Math.PI / 2));
      // hộp quà dưới gốc
      [[-1.5, 1.1, 0xe23f3f, 0xf2c14e], [1.4, 1.5, 0x3f8fe0, 0xffffff], [0.2, 2.2, 0x59b86b, 0xe23f3f], [-0.7, 2.0, 0xf2c14e, 0xe23f3f]].forEach(([gx, gz, c1, c2], i) => {
        const sz = 0.55 + (i % 2) * 0.2;
        solid.add(BOX(sz, sz, sz), c1, MX(x + gx, sz / 2, z + gz, i));
        solid.add(BOX(sz + 0.02, sz + 0.02, 0.1), c2, MX(x + gx, sz / 2, z + gz, i));
        solid.add(BOX(0.1, sz + 0.02, sz + 0.02), c2, MX(x + gx, sz / 2, z + gz, i));
        solid.add(BOX(sz + 0.1, 0.08, sz + 0.1), 0xffffff, MX(x + gx, sz + 0.03, z + gz, i));
      });
    }
    [[16.5, -7, 1.1], [19, -9.5, 1.4], [-14, -6.5, 1.1], [-17.5, -9.5, 1.3], [12, -7, 0.9], [-12.5, -4.5, 0.8], [22, -13, 1.6], [-22, -14, 1.7]].forEach(([x, z, s], i) => fir(x, z, s, i % 2 === 0));

    /* ---- đèn đường ---- */
    const lamp = (x, z) => {
      solid.add(new T.CylinderGeometry(0.1, 0.14, 3.7, 8), 0x2c3550, MX(x, 1.85, z));
      solid.add(new T.CylinderGeometry(0.28, 0.28, 0.2, 10), 0x2c3550, MX(x, 0.1, z));
      solid.add(BOX(0.6, 0.7, 0.6), 0x2c3550, MX(x, 3.95, z, 0.4, 1, 0.12));
      glow.add(BOX(0.42, 0.58, 0.42), 0xffe2a0, MX(x, 3.95, z, 0.4));
      solid.add(new T.ConeGeometry(0.5, 0.4, 4), 0x2c3550, MX(x, 4.5, z, 0.8));
      solid.add(new T.SphereGeometry(0.34, 8, 6), 0xffffff, MX(x, 4.72, z, 0, 1, 0.45, 1));
      P('lamp', x, 3.95, z, 0xffd48a);
      pool.add(new T.CircleGeometry(1, 24), 0xffc874, MX(x, 0.06, z, 0, 2.6, 1, 2.6, -Math.PI / 2));
    };
    [[7.5, 0.8], [-11, -3.5], [2.5, -6]].forEach(a => lamp(...a));

    /* ---- quầy chợ ---- */
    const stall = (x, z, ry, c1) => {
      const Pm = MX(x, 0, z, ry), L = (...a) => Pm.clone().multiply(MX(...a));
      solid.add(BOX(2.3, 1.05, 1.3), 0x9a6a46, L(0, 0.52, 0));
      glow.add(BOX(1.9, 0.7, 0.05), 0xffcf80, L(0, 0.62, 0.68));
      solid.add(BOX(2.5, 0.12, 1.5), 0xf3e3c3, L(0, 1.08, 0.1));
      [-1.05, 1.05].forEach(px => [-0.6, 0.6].forEach(pz => solid.add(BOX(0.1, 1.6, 0.1), 0xdcc9a6, L(px, 1.85, pz))));
      for (let i = 0; i < 8; i++) solid.add(BOX(0.34, 0.1, 1.9), i % 2 ? 0xffffff : c1, L(-1.2 + i * 0.34 + 0.17, 2.78 - 0.0, 0.1, 0, 1, 1, 1, 0.34));
      solid.add(BOX(2.8, 0.12, 1.5), 0xffffff, L(0, 3.0, 0.0, 0, 1, 1, 1, 0.34 * 0));
      for (let i = 0; i < 5; i++) solid.add(new T.SphereGeometry(0.15, 8, 6), [0xe23f3f, 0xf2c14e, 0x59b86b, 0xe8e8f0, 0xf08a4b][i], L(-0.8 + i * 0.4, 1.28, 0.3));
      [-0.8, 0.0, 0.8].forEach(lx => { const v = wpos(L(lx, 2.55, 0.85)); P('lamp', v.x, v.y, v.z, 0xffd48a); glow.add(new T.SphereGeometry(0.1, 8, 6), 0xffe0a0, L(lx, 2.55, 0.85)); });
      decal.add(new T.CircleGeometry(1, 16), 0x6d86b3, MX(x, 0.036, z, 0, 1.9, 1, 1.5, -Math.PI / 2));
    };
    stall(0.6, -4.2, 0, 0x2e9a63); stall(-6, -4.8, 0.3, 0xd8473f);

    /* ---- cổng đèn ---- */
    {
      const z = -5.7;
      [-2.6, 2.6].forEach(px => solid.add(new T.CylinderGeometry(0.1, 0.12, 2.2, 8), 0xf0f4fb, MX(px, 1.1, z)));
      solid.add(new T.TorusGeometry(2.6, 0.1, 8, 36, Math.PI), 0xf0f4fb, MX(0, 2.2, z));
      for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; P(i % 2 ? 'tA' : 'tB', Math.cos(a) * 2.6, 2.2 + Math.sin(a) * 2.6, z + 0.05, [0xffd35a, 0xff6b6b, 0x7fd0ff, 0xffffff][i % 4]); }
    }

    /* ---- người tuyết ---- */
    {
      const x = -7, z = 3.2, M = (...a) => MX(x + a[0], a[1], z + a[2], a[3] || 0, a[4] || 1, a[5], a[6], a[7], a[8]);
      solid.add(new T.SphereGeometry(0.95, 16, 12), 0xffffff, M(0, 0.85, 0)); solid.add(new T.SphereGeometry(0.7, 16, 12), 0xffffff, M(0, 2.0, 0)); solid.add(new T.SphereGeometry(0.5, 16, 12), 0xffffff, M(0, 2.88, 0));
      solid.add(new T.TorusGeometry(0.46, 0.12, 8, 16), 0xe23f3f, M(0, 2.5, 0, 0, 1, 1, 1, Math.PI / 2));
      solid.add(BOX(0.18, 0.7, 0.14), 0xe23f3f, M(0.26, 2.2, 0.38, 0.0));
      solid.add(new T.ConeGeometry(0.1, 0.5, 8), 0xf08a2b, M(0, 2.88, 0.55, 0, 1, 1, 1, Math.PI / 2));
      solid.add(new T.SphereGeometry(0.06, 6, 6), 0x1c2238, M(-0.17, 3.0, 0.43)); solid.add(new T.SphereGeometry(0.06, 6, 6), 0x1c2238, M(0.17, 3.0, 0.43));
      [0, 0.28, 0.58].forEach((yy, i) => solid.add(new T.SphereGeometry(0.07, 6, 6), 0x1c2238, M(0, 2.1 - i * 0.28 - 0.0, 0.66 - i * 0.04)));
      solid.add(new T.SphereGeometry(0.54, 14, 8, 0, 6.283, 0, 1.45), 0x3f8fe0, M(0, 2.96, 0)); solid.add(new T.SphereGeometry(0.13, 8, 6), 0xffffff, M(0, 3.52, 0)); solid.add(new T.TorusGeometry(0.2, 0.06, 6, 14), 0x57c7f5, M(-0.2, 2.98, 0.44)); solid.add(new T.TorusGeometry(0.2, 0.06, 6, 14), 0x57c7f5, M(0.2, 2.98, 0.44)); solid.add(new T.TorusGeometry(0.5, 0.05, 6, 20), 0x2b4f8f, M(0, 2.98, 0, 0, 1, 1, 1, Math.PI / 2));
      
      solid.add(new T.CylinderGeometry(0.04, 0.04, 1.3, 5), 0x6b4630, M(-0.95, 2.2, 0, 0, 1, 1, 1, 0, 0.9)); solid.add(new T.CylinderGeometry(0.04, 0.04, 1.3, 5), 0x6b4630, M(0.95, 2.2, 0, 0, 1, 1, 1, 0, -0.9));
      decal.add(new T.CircleGeometry(1, 16), 0x6d86b3, M(0, 0.036, 0, 0, 1.4, 1, 1.4, -Math.PI / 2));
    }

    /* ---- băng ghế ---- */
    [[9.8, 3.6, -0.7], [-3.4, -1.4, 0.15]].forEach(([x, z, ry]) => {
      const Pm = MX(x, 0, z, ry), L = (...a) => Pm.clone().multiply(MX(...a));
      solid.add(BOX(1.8, 0.1, 0.5), 0x9a6a46, L(0, 0.55, 0)); solid.add(BOX(1.8, 0.4, 0.08), 0x9a6a46, L(0, 0.9, -0.22));
      solid.add(BOX(1.84, 0.07, 0.56), 0xffffff, L(0, 0.63, 0)); solid.add(BOX(1.84, 0.06, 0.1), 0xffffff, L(0, 1.12, -0.22));
      [-0.8, 0.8].forEach(lx => solid.add(BOX(0.08, 0.55, 0.45), 0x2c3550, L(lx, 0.27, 0)));
    });

    /* ---- ống khói / tuyết 3D ---- */
    this.smoke = [];
    const smTex = this.softTex(0.0, 'rgba(255,255,255,0.9)');
    this.smokeSrc.slice(0, 5).forEach((v, i) => {
      for (let k = 0; k < 4; k++) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: smTex, transparent: true, depthWrite: false, opacity: 0, color: 0xf2f6ff }));
        sp.userData = { src: v, ph: k / 4 + i * 0.13 }; sc.add(sp); this.smoke.push(sp);
      }
    });

    /* ---- dây đèn giữa các cột đèn ---- */
    {
      const L = [[7.5, 0.8], [-11, -3.5], [2.5, -6]];
      [[1, 2], [2, 0]].forEach(([a, b], gi) => {
        const A = L[a], B = L[b], n = 16;
        for (let i = 0; i <= n; i++) {
          const u = i / n, x = A[0] + (B[0] - A[0]) * u, z = A[1] + (B[1] - A[1]) * u, y = 3.85 - Math.sin(u * Math.PI) * 0.9;
          P(i % 2 ? 'tA' : 'tB', x, y, z, [0xffd35a, 0xff7a7a, 0x8fd8ff, 0xffffff][(i + gi) % 4]);
        }
      });
      const gl = []; for (let i = 0; i < 260; i++) { const a = rr(0, 6.283), d = rr(2, 17); gl.push(Math.cos(a) * d * 1.3, 0.05 + rnd() * 0.08, Math.sin(a) * d * 0.9 + 2, 1, 1, 1); }
      this.glitter = this.makePoints(gl, 0.16);
      this.lant = [];
      const lp = []; for (let i = 0; i < 16; i++) { const x = rr(-14, 14), y = rr(1, 16), z = rr(-12, 4); this.lant.push({ x, y, z, v: rr(0.25, 0.6), ph: rr(0, 6.28) }); lp.push(x, y, z, 1, 0.7, 0.32); }
      this.lantP = this.makePoints(lp, 1.0);
    }

    /* ---- gom lưới tĩnh ---- */
    const mLam = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.02 });
    { const sm_ = solid.mesh(mLam); sm_.castShadow = sm_.receiveShadow = true; sc.add(sm_); }
    sc.add(glow.mesh(new T.MeshBasicMaterial({ vertexColors: true })));
    { const m = decal.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false })); m.renderOrder = 1; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; sc.add(m); }
    { const m = pool.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending })); m.renderOrder = 2; sc.add(m); }
    sc.add(new T.HemisphereLight(0xcfe0ff, 0x7f93bd, 0.85));
    const dl = new T.DirectionalLight(0xffe6c8, 1.25); dl.position.set(-14, 20, 12);               // đèn chính ấm
    dl.castShadow = true; const sz = innerWidth < 700 ? 1024 : 2048; dl.shadow.mapSize.set(sz, sz);
    Object.assign(dl.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 80 }); dl.shadow.bias = -0.0006; dl.shadow.normalBias = 0.03;
    sc.add(dl);
    const rim = new T.DirectionalLight(0x7fb4ff, 0.55); rim.position.set(12, 9, -18); sc.add(rim);   // đèn viền lạnh ngược sáng

    /* ---- sân trượt băng + người trượt ---- */
    {
      const rink = new T.Mesh(new T.CylinderGeometry(3.6, 3.6, 0.08, 40), new T.MeshPhysicalMaterial({ color: 0xb7def7, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }));
      rink.receiveShadow = true; rink.position.set(0.5, 0.07, 4.4); rink.scale.set(1, 1, 0.78); sc.add(rink);
      const rb = new Bld();
      rb.add(new T.TorusGeometry(3.62, 0.2, 8, 40), 0xffffff, MX(0.5, 0.12, 4.4, 0, 1, 0.78, 1, Math.PI / 2));
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; rb.add(BOX(0.12, 0.5, 0.12), 0xdcc9a6, MX(0.5 + Math.cos(a) * 3.62, 0.3, 4.4 + Math.sin(a) * 3.62 * 0.78)); P('tA', 0.5 + Math.cos(a) * 3.62, 0.6, 4.4 + Math.sin(a) * 3.62 * 0.78, 0xffd35a); }
      { const rm = rb.mesh(mLam); rm.castShadow = rm.receiveShadow = true; sc.add(rm); }
      this.skaters = [];
      [0xe23f3f, 0x3f8fe0, 0x59b86b, 0xf2c14e, 0xb967d9].forEach((c, i) => {
        const g = new T.Group();
        const b = new T.Mesh(new T.CylinderGeometry(0.17, 0.24, 0.65, 8), new T.MeshStandardMaterial({ color: c, roughness: .6 })); b.castShadow = true; b.position.y = 0.55; g.add(b);
        const h = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), new T.MeshStandardMaterial({ color: 0xf3cdb0, roughness: .5 })); h.castShadow = true; h.position.y = 1.0; g.add(h);
        const hat = new T.Mesh(new T.ConeGeometry(0.17, 0.3, 8), new T.MeshLambertMaterial({ color: i % 2 ? 0xffffff : 0xe23f3f })); hat.position.y = 1.22; g.add(hat);
        g.scale.setScalar(0.75); g.userData = { ph: i * 1.3, sp: (i % 2 ? -1 : 1) * (0.35 + 0.08 * i), rx: 2.2 + 0.2 * (i % 3), rz: 1.6 + 0.15 * (i % 2) };
        sc.add(g); this.skaters.push(g);
      });
    }

    /* ---- vòng đu quay (bỏ) ---- */
    if (false) {
      const g = new T.Group(); g.position.set(-4.5, 7.2, -21); this.wheel = g;
      const wb = new Bld(), R = 6;
      [-0.35, 0.35].forEach(zz => wb.add(new T.TorusGeometry(R, 0.1, 6, 48), 0xe9eef8, MX(0, 0, zz)));
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; wb.add(BOX(R * 2, 0.06, 0.06), 0xdbe3f0, MX(0, 0, 0, 0, 1, 1, 1, 0, a)); }
      wb.add(new T.CylinderGeometry(0.5, 0.5, 0.9, 12), 0xc9d3e6, MX(0, 0, 0, 0, 1, 1, 1, Math.PI / 2));
      g.add(wb.mesh(mLam));
      this.gond = [];
      const gcol = [0xe23f3f, 0x3f8fe0, 0xf2c14e, 0x59b86b, 0xb967d9, 0xf08a4b];
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.283, gg = new T.Group(); gg.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
        const bx = new T.Mesh(BOX(1.0, 0.9, 0.8), new T.MeshLambertMaterial({ color: gcol[i % 6] })); bx.position.y = -0.55; gg.add(bx);
        const rf = new T.Mesh(new T.ConeGeometry(0.7, 0.4, 4), new T.MeshLambertMaterial({ color: 0xffffff })); rf.position.y = 0.05; rf.rotation.y = 0.78; gg.add(rf);
        g.add(gg); this.gond.push(gg);
      }
      sc.add(g);
      const lb = new Bld();
      lb.add(BOX(0.4, 7.4, 0.4), 0xc9d3e6, MX(-2.3, -3.6, 0, 0, 1, 1, 1, 0, -0.4)); lb.add(BOX(0.4, 7.4, 0.4), 0xc9d3e6, MX(2.3, -3.6, 0, 0, 1, 1, 1, 0, 0.4));
      const lm = lb.mesh(mLam); lm.position.copy(g.position); sc.add(lm);
      const gp = []; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; gp.push(Math.cos(a) * R, Math.sin(a) * R, 0.4, ...(new T.Color([0xffd35a, 0xff6b6b, 0x7fd0ff][i % 3])).toArray()); }
      this.wheelLights = this.makePoints(gp, 0.5, g);
    }

    /* ---- đèn nhấp nháy, cửa sổ, đèn đường ---- */
    const mk = (k, size, parent) => pts[k] && this.makePoints(pts[k], size, parent);
    mk('win', 1.9); mk('lamp', 3.2); mk('star', 5);
    this.twA = mk('tA', 0.5); this.twB = mk('tB', 0.5);

    /* ---- tuyết rơi 3D ---- */
    {
      const N = 520, a = new Float32Array(N * 3); this.snowV = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) { a[i * 3] = rr(-26, 26); a[i * 3 + 1] = rr(0, 18); a[i * 3 + 2] = rr(-20, 16); this.snowV[i * 2] = rr(0.7, 1.7); this.snowV[i * 2 + 1] = rr(0, 6.28); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
      const m = new T.PointsMaterial({ map: this.softTex(0.4, 'rgba(255,255,255,1)'), size: 0.28, transparent: true, depthWrite: false, opacity: 0.95 });
      this.snow = new T.Points(g, m); sc.add(this.snow);
    }
  },

  softTex(core, c) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, c); g.addColorStop(core, c); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  },
  makePoints(arr, size, parent) {
    const T = THREE, n = arr.length / 6, pa = new Float32Array(n * 3), ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pa.set([arr[i * 6], arr[i * 6 + 1], arr[i * 6 + 2]], i * 3); ca.set([arr[i * 6 + 3], arr[i * 6 + 4], arr[i * 6 + 5]], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pa, 3)); g.setAttribute('color', new T.BufferAttribute(ca, 3));
    this._tex = this._tex || this.softTex(0.15, 'rgba(255,255,255,1)');
    const p = new T.Points(g, new T.PointsMaterial({ map: this._tex, size, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    (parent || this.scene).add(p); return p;
  },

  /* ---------- vòng lặp ---------- */
  start() {
    if (!this.on || this.running) return;
    this.running = true; this.enter = 0; this.last = performance.now(); this.resize();
    const loop = now => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
      this.ema = this.ema * 0.95 + dt * 1000 * 0.05;
      if (!this.lowered && this.t > 3 && this.ema > 36) { this.lowered = true; this.resize(); }
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  },
  stop() { this.running = false; cancelAnimationFrame(this.raf); },

  frame(dt) {
    const T = THREE, t = this.t, cam = this.cam;
    this.enter = Math.min(1, this.enter + dt / 2.6); const e = 1 - Math.pow(1 - this.enter, 3);
    this.yaw += (this.tyaw - this.yaw) * Math.min(1, dt * 3); this.pitch += (this.tpitch - this.pitch) * Math.min(1, dt * 3);
    const yaw = this.yaw + Math.sin(t * 0.25) * 0.05 + (1 - e) * 0.35, R = this.R * (1 + 0.28 * (1 - e));
    const tx = this.cam.aspect < 1.2 ? -3 : 0, ty = 2.3, tz = -4.0;
    cam.position.set(tx + Math.sin(yaw) * R, ty + R * 0.1 + 0.2 + this.pitch * 1.6 + (1 - e) * 3, tz + Math.cos(yaw) * R);
    cam.lookAt(tx, ty, tz);
    this.twA.material.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.1)); this.twB.material.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.1 + 3.14));
    if (this.wheel) {
      this.wheel.rotation.z = -t * 0.12; this.gond.forEach(g => g.rotation.z = t * 0.12);
    }
    this.skaters.forEach(g => { const u = g.userData, a = u.ph + t * u.sp; g.position.set(0.5 + Math.cos(a) * u.rx, 0.1, 4.4 + Math.sin(a) * u.rz); g.rotation.y = -a + (u.sp > 0 ? 0 : Math.PI); g.rotation.z = Math.sin(t * 2 + u.ph) * 0.08; });
    this.smoke.forEach(s => {
      const u = s.userData, k = (t * 0.22 + u.ph) % 1;
      s.position.set(u.src.x + k * 1.1 + Math.sin(k * 6 + u.ph * 9) * 0.15, u.src.y + k * 3.2, u.src.z);
      const sz = 0.5 + k * 1.9; s.scale.set(sz, sz, 1); s.material.opacity = Math.sin(k * Math.PI) * 0.5;
    });
    if (this.glitter) this.glitter.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.3));
    if (this.lantP) { const la = this.lantP.geometry.attributes.position; this.lant.forEach((l, i) => { l.y += l.v * dt; if (l.y > 18) l.y = 1; la.setXYZ(i, l.x + Math.sin(t * 0.5 + l.ph) * 0.8, l.y, l.z); }); la.needsUpdate = true; }
    const p = this.snow.geometry.attributes.position, a = p.array, v = this.snowV;
    for (let i = 0; i < v.length / 2; i++) {
      a[i * 3 + 1] -= v[i * 2] * dt; a[i * 3] += Math.sin(t * 0.8 + v[i * 2 + 1]) * dt * 0.5;
      if (a[i * 3 + 1] < 0) { a[i * 3 + 1] = 18; a[i * 3] = (Math.random() - 0.5) * 52; }
    }
    p.needsUpdate = true;
    this.r.render(this.scene, cam);
  }
};
