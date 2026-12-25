/* =====================================================================
   Cảnh 3: thiên hà ảnh bay. Ảnh và chữ xếp thành đường hầm ký ức quanh trục camera,
   camera bay dọc theo hầm, nền có sao lướt theo tốc độ và tinh vân trôi.
   Kéo hoặc di chuột để xoay, cuộn hoặc chụm để bay nhanh.
   ===================================================================== */

/* sao lướt: các vệt sáng dài ra khi bay nhanh */
function Warp(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, st = [], k = 1;
  const reset = (s, far) => { s.x = rnd(-1, 1); s.y = rnd(-1, 1); s.z = far ? 1 : rnd(.06, 1); s.c = Math.random() < .25 ? '170,210,255' : '255,255,255'; s.r = rnd(.6, 1.7); };
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); k = Math.max(w, h) * .11;
  }
  return {
    init() { size(); st = Array.from({ length: Math.min(w, h) < 700 ? 260 : 420 }, () => { const s = {}; reset(s, false); return s; }); },
    resize: size,
    draw(dt, speed) {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, dz = dt * (.05 + speed * .00045);
      ctx.lineCap = 'round';
      for (const s of st) {
        const z0 = s.z + dz * 2.2; s.z -= dz;
        const x1 = cx + s.x * k / s.z, y1 = cy + s.y * k / s.z;
        if (s.z <= .04 || Math.abs(x1 - cx) > w * .6 || Math.abs(y1 - cy) > h * .6) { reset(s, true); continue; }
        const x0 = x1 - (x1 - (cx + s.x * k / z0)) * .15, y0 = y1 - (y1 - (cy + s.y * k / z0)) * .15, a = Math.min(1, (1 - s.z) * 1.2 + .1);
        ctx.strokeStyle = `rgba(${s.c},${a})`; ctx.lineWidth = s.r * (1 + (1 - s.z) * .8);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    }
  };
}

const Galaxy = {
  world: $('#world'), stage: $('#stage3d'), items: [], D: 2800, camZ: 0, vel: 0, rx: 0, ry: 0, tx: 0, ty: 0,
  raf: 0, last: 0, run: false, paused: false, dragging: false, pts: new Map(), pinch0: 0, startT: 0, P: 760, NEAR: 600, warp: null,

  placeholders() {
    return Array.from({ length: 8 }, (_, i) => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 380; const g = c.getContext('2d');
      const warm = i % 2 === 0, hue = warm ? 28 + i * 3 : 205 + i * 4;
      const gr = g.createLinearGradient(0, 0, 300, 380);
      gr.addColorStop(0, `hsl(${hue},62%,${warm ? 42 : 34}%)`); gr.addColorStop(1, `hsl(${hue + 20},58%,16%)`);
      g.fillStyle = gr; g.fillRect(0, 0, 300, 380);
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 30; k++) {
        const x = Math.random() * 300, y = Math.random() * 230, r = 6 + Math.random() * 30, a = .06 + Math.random() * .22;
        const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `hsla(${40 + Math.random() * 20},95%,75%,${a})`); rg.addColorStop(1, 'hsla(40,95%,75%,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(8,20,52,.58)';
      g.beginPath(); g.arc(150, 168, 46, 0, 6.283); g.fill();
      g.beginPath(); g.moveTo(40, 380); g.quadraticCurveTo(48, 248, 150, 236); g.quadraticCurveTo(252, 248, 260, 380); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '500 16px sans-serif'; g.textAlign = 'center'; g.fillText('Thêm ảnh của bạn', 150, 360);
      return c.toDataURL('image/jpeg', .84);
    });
  },

  measure() {
    const w = this.stage.clientWidth || innerWidth, h = this.stage.clientHeight || innerHeight;
    this.w = w; this.h = h; this.u = clamp(Math.min(w, h) / 640, .75, 1.7);
    this.P = Math.max(560, Math.min(w, h) * .95 + Math.max(w, h) * .2); this.NEAR = this.P * .8;
    this.stage.style.perspective = this.P + 'px';
  },

  /* vị trí trên vành đai quanh trục camera: giữa để trống để thấy chiều sâu của đường hầm */
  ring() {
    const a = rnd(0, 6.283), r = Math.sqrt(rnd(.08, 1.3));
    return { a, x: Math.cos(a) * r * this.w * .6, y: Math.sin(a) * r * this.h * .6 };
  },

  build() {
    this.measure(); this.world.innerHTML = ''; this.items = [];
    const src = photos, u = this.u; $('#gEmpty').hidden = !!photos.length || Gift.view;
    const add = (el, extra) => {
      const p = this.ring(); this.world.appendChild(el);
      this.items.push({ el, x: p.x, y: p.y, z0: -rnd(0, this.D), tilt: -Math.cos(p.a) * rnd(10, 34), tiltX: Math.sin(p.a) * rnd(6, 20), ph: rnd(0, 6.283), blur: 0, ...extra });
    };
    const nPh = photos.length ? Math.min(60, Math.max(18, photos.length)) : 0;
    for (let i = 0; i < nPh; i++) this.photoItem(src, i % src.length, false, null);
    const words = S.words;
    for (let i = 0; i < (words.length ? 72 : 0); i++) {
      const el = document.createElement('div'); el.className = 'gi gt';
      const q = Math.random(), sz = q < .6 ? rnd(14, 24) : q < .9 ? rnd(28, 46) : rnd(60, 96);
      el.textContent = fill(words[i % words.length]); el.style.fontSize = sz * u + 'px';
      add(el, { rz: rnd(-12, 12) });
    }
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('div'); el.className = 'gi fl';
      el.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%"><g stroke="#e6f4ff" stroke-width="1.5" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 4L12 6.5 14.5 4M9.5 20L12 17.5 14.5 20"/></g></svg>';
      el.style.width = el.style.height = rnd(10, 26) * u + 'px';
      add(el, { rz: rnd(0, 90), tilt: 0, tiltX: 0 });
    }
  },

  /* tạo một khung ảnh trên vành đai; fresh = ảnh mới chèn, bay vào từ giữa đường hầm */
  photoItem(src, pi, placeholder, fresh) {
    const u = this.u, el = document.createElement('div'); el.className = 'gi ph';
    const wd = rnd(140, 250) * u; el.style.width = wd + 'px'; el.style.height = wd * rnd(1.05, 1.35) + 'px';
    el.style.setProperty('--gd', -rnd(0, 5).toFixed(2) + 's');
    const im = document.createElement('img'); im.src = src[pi]; im.alt = ''; im.draggable = false; el.appendChild(im);
    const p = this.ring(); this.world.appendChild(el);
    const it = { el, x: p.x, y: p.y, z0: -rnd(0, this.D), tilt: -Math.cos(p.a) * rnd(10, 34), tiltX: Math.sin(p.a) * rnd(6, 20), ph: rnd(0, 6.283), blur: 0, pi, placeholder, born: -9 };
    if (fresh) { it.z0 = this.D * (.26 + fresh.j * .137 % 1 * .3) - this.camZ; it.born = fresh.t; }
    this.items.push(it); return it;
  },
  /* chèn thêm ảnh khi đang xem: ảnh mới tự gắn vào thiên hà */
  addPhotos(from) {
    if (!this.run) return; $('#gEmpty').hidden = true;
    this.items = this.items.filter(it => { if (it.placeholder) { it.el.remove(); return false; } return true; });
    const t = (performance.now() - this.startT) / 1000;
    for (let i = from, j = 0; i < photos.length; i++, j++) this.photoItem(photos, i, false, { j, t });
    let n = this.items.filter(it => it.el.classList.contains('ph')).length;
    for (let k = 0; n < 18 && photos.length; k++, n++) this.photoItem(photos, Math.floor(rnd(0, photos.length)), false, null);
  },
  refresh() { if (this.run) { const z = this.camZ; this.build(); this.camZ = z; } },
  /* trả về khung ảnh dưới ngón tay/con trỏ, nếu có */
  pick(x, y) {
    const els = document.elementsFromPoint(x, y).filter(el => el.classList && el.classList.contains('ph'));
    if (!els.length) return;
    const el = els.find(e => parseFloat(e.style.opacity) > .25) || els[0], it = this.items.find(i => i.el === el);
    if (!it) return;
    Viewer.open(it.pi, el, it.placeholder ? this.phSrc : null);
  },

  start() {
    this.build();
    if (!this.warp) this.warp = Warp($('#warp'));
    this.warp.init();
    this.camZ = 0; this.vel = 0; this.rx = this.ry = this.tx = this.ty = 0;
    this.run = true; this.last = performance.now(); this.startT = this.last;
    $('#dragHint').style.opacity = .75; Caption.play(S.cap.gallery);
    this.raf = requestAnimationFrame(n => this.frame(n));
  },
  stop() { this.run = false; cancelAnimationFrame(this.raf); },
  relayout() { if (this.run) { const z = this.camZ; this.build(); this.camZ = z; this.warp && this.warp.resize(); } },

  frame(now) {
    if (!this.run) return;
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    const t = (now - this.startT) / 1000;
    if (t > 7) $('#dragHint').style.opacity = 0;
    const speed = this.paused ? 0 : 115 + this.vel; if (this.paused) this.vel = 0;
    this.camZ += speed * dt; this.vel *= Math.pow(.22, dt);
    if (!this.dragging) {
      this.rx += (this.tx - this.rx) * Math.min(1, dt * 2.6);
      this.ry += (this.ty + Math.sin(t * .35) * .05 - this.ry) * Math.min(1, dt * 2.6);
    }
    this.world.style.transform = `rotateX(${this.rx}rad) rotateY(${this.ry}rad) rotateZ(${(Math.sin(t * .13) * .16).toFixed(4)}rad)`;
    this.warp.draw(dt, Math.abs(speed));
    const D = this.D, NEAR = this.NEAR, P = this.P, bob = 9 * this.u;
    for (const it of this.items) {
      const z = (((it.z0 + this.camZ) % D) + D) % D, zz = z - D + NEAR;
      const o = clamp((NEAR - zz) / (P * .3), 0, 1) * (1 - sm(.7, 1, (NEAR - zz) / D));
      it.el.style.opacity = (o * Math.min(1, (t - it.born) / 1.2)).toFixed(3);
      it.el.style.transform = `translate3d(${it.x}px,${(it.y + Math.sin(t * .9 + it.ph) * bob).toFixed(1)}px,${zz}px) translate(-50%,-50%) rotateY(${it.tilt}deg) rotateX(${it.tiltX}deg)${it.rz ? ` rotateZ(${it.rz + t * 4}deg)` : ''}`;
      const b = zz > NEAR * .45 ? Math.min(9, Math.round((zz - NEAR * .45) / (NEAR * .07))) : 0;
      if (b !== it.blur) { it.blur = b; it.el.style.filter = b ? `blur(${b}px)` : ''; }
    }
    this.raf = requestAnimationFrame(n => this.frame(n));
  },

  bind() {
    const st = this.stage;
    st.addEventListener('pointerdown', e => {
      st.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.dragging = true; if (this.pts.size === 1) this.down = { x: e.clientX, y: e.clientY, t: performance.now() }; else this.down = null;
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this.pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    st.addEventListener('pointermove', e => {
      const p = this.pts.get(e.pointerId);
      if (!p) {                                  /* di chuột trên laptop: nghiêng nhẹ theo con trỏ */
        if (e.pointerType === 'mouse') { this.ty = ((e.clientX / this.w) - .5) * .5; this.tx = -((e.clientY / this.h) - .5) * .35; }
        return;
      }
      if (this.pts.size === 1) {
        this.ry = clamp(this.ry + (e.clientX - p.x) * .0045, -1.1, 1.1); this.rx = clamp(this.rx - (e.clientY - p.y) * .0045, -.8, .8);
        this.ty = this.ry; this.tx = this.rx;
      }
      p.x = e.clientX; p.y = e.clientY;
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); this.vel += (d - this.pinch0) * 7; this.pinch0 = d; }
    });
    const up = e => { const wasOne = this.pts.size === 1, dn = this.down; this.pts.delete(e.pointerId); if (e.type === 'pointerup' && wasOne && dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 9 && performance.now() - dn.t < 600) this.pick(e.clientX, e.clientY); this.down = null; if (!this.pts.size) { this.dragging = false; if (e.pointerType !== 'mouse') { this.tx = 0; this.ty = 0; } } };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', e => { e.preventDefault(); this.vel += -e.deltaY * 1.8; }, { passive: false });
    $('#addPhotos').addEventListener('click', () => $('#gFiles').click());
    $('#gFiles').addEventListener('change', e => { Photos.add(e.target.files); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach(n => st.addEventListener(n, e => { e.preventDefault(); st.classList.add('drop'); }));
    ['dragleave', 'drop'].forEach(n => st.addEventListener(n, e => { e.preventDefault(); st.classList.remove('drop'); }));
    st.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) Photos.add(e.dataTransfer.files); });
    addEventListener('keydown', e => { if (!this.run) return; if (e.key === 'ArrowUp') this.vel += 260; if (e.key === 'ArrowDown') this.vel -= 260; });
    addEventListener('resize', () => { clearTimeout(this._rt); this._rt = setTimeout(() => this.relayout(), 200); });
  }
};
