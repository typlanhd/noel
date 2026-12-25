/* =====================================================================
   Ảnh cho thiên hà: chèn hàng loạt, tự động làm nét ảnh mờ, lưu trong trình duyệt,
   bấm vào ảnh để xem phóng to.
   ===================================================================== */

/* ---------- làm nét ---------- */
const Sharp = {
  /* điểm nét = phương sai Laplacian của ảnh xám thu nhỏ. Cao: nét, thấp: mờ */
  score(src) {
    const k = 256 / Math.max(src.width, src.height), w = Math.max(16, Math.round(src.width * Math.min(1, k))), h = Math.max(16, Math.round(src.height * Math.min(1, k)));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
    let s = 0, s2 = 0, n = 0;
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const p = j * w + i, l = 4 * g[p] - g[p - 1] - g[p + 1] - g[p - w] - g[p + w];
      s += l; s2 += l * l; n++;
    }
    const m = s / n; return s2 / n - m * m;
  },

  /* làm mờ hộp tách rời (ngang rồi dọc), chạy nhanh bằng tổng trượt */
  blur1(a, w, h, r) {
    const t = new Float32Array(a.length), o = new Float32Array(a.length), cl = (v, m) => v < 0 ? 0 : v > m ? m : v, k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const b = y * w; let sum = 0;
      for (let i = -r; i <= r; i++) sum += a[b + cl(i, w - 1)];
      for (let x = 0; x < w; x++) { t[b + x] = sum * k; sum += a[b + cl(x + r + 1, w - 1)] - a[b + cl(x - r, w - 1)]; }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += t[cl(i, h - 1) * w + x];
      for (let y = 0; y < h; y++) { o[y * w + x] = sum * k; sum += t[cl(y + r + 1, h - 1) * w + x] - t[cl(y - r, h - 1) * w + x]; }
    }
    return o;
  },
  blur(a, w, h, r, iter = 2) { for (let i = 0; i < iter; i++) a = this.blur1(a, w, h, r); return a; },

  /* unsharp mask nhiều tầng trên độ sáng: giữ nguyên màu, không khuếch đại nhiễu màu.
     Ảnh càng mờ thì dùng thêm bán kính lớn để khôi phục cạnh. */
  unsharp(ctx, w, h, radii, amounts) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, n = w * h, Y = new Float32Array(n);
    for (let i = 0; i < n; i++) Y[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
    const bl = radii.map(r => this.blur(Y, w, h, r, 2));
    for (let i = 0; i < n; i++) {
      let dd = 0;
      for (let k = 0; k < bl.length; k++) {
        let df = Y[i] - bl[k][i]; const ad = Math.abs(df); if (k === 0 && ad < 2) df *= ad / 2;   // bỏ qua nhiễu rất nhỏ
        dd += amounts[k] * df;
      }
      if (dd > 70) dd = 70; else if (dd < -70) dd = -70;                                          // chặn viền sáng quá tay
      const p = i * 4; d[p] += dd; d[p + 1] += dd; d[p + 2] += dd;
    }
    ctx.putImageData(im, 0, 0);
  },

  /* nhận Image hoặc canvas; trả về { canvas, score, enhanced } */
  process(src, { max = 1400, minLong = 1000, force = false } = {}) {
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    const long = Math.max(sw, sh), score0 = this.score(src);
    let k = long > max ? max / long : 1;
    const up = long < minLong;                                             // ảnh nhỏ: phóng lên cho đủ lớn
    if (up) k = Math.min(2, minLong / long);
    const tw = Math.round(sw * k), th = Math.round(sh * k);
    let cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    let cx = cv.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingQuality = 'high';
    if (k > 1.5) {                                                         // phóng lớn theo từng bước để đỡ vỡ
      const mid = document.createElement('canvas'); mid.width = Math.round(sw * 1.4); mid.height = Math.round(sh * 1.4);
      const mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(src, 0, 0, mid.width, mid.height);
      cx.drawImage(mid, 0, 0, tw, th);
    } else cx.drawImage(src, 0, 0, tw, th);
    const q = Math.min(1, Math.max(0, score0 / 260)), eff = up ? q * .6 : q;   // 1 = rất nét
    const blurry = eff < .75 || force, L = Math.max(tw, th), r2 = Math.max(3, Math.round(L / 230)), r3 = Math.max(6, Math.round(L / 110));
    if (!blurry) this.unsharp(cx, tw, th, [1], [.3]);                         // ảnh nét: chỉ tinh chỉnh nhẹ
    else if (eff > .4) this.unsharp(cx, tw, th, [1, r2], [.85, .45]);
    else this.unsharp(cx, tw, th, [2, r2, r3], [1.25, .85, .5]);             // ảnh rất mờ: làm nét mạnh nhiều tầng
    return { canvas: cv, score: score0, enhanced: blurry };
  },

  /* tiện ích cho ảnh chân dung/cookie */
  canvas(c) { return this.process(c, { max: Math.max(c.width, c.height), minLong: 0 }).canvas; }
};

/* ---------- lưu trong IndexedDB ---------- */
const PhotoStore = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('xmas-web-photos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async put(key, val) { if (window.GIFT) return; try { const db = await this.open(); db.transaction('kv', 'readwrite').objectStore('kv').put(val, key); } catch (e) {} },
  async get(key) {
    try {
      const db = await this.open();
      return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
    } catch (e) { return null; }
  },
  save(arr) { return this.put('photos', arr); },
  saveMusic(blob, name) { return this.put('music', blob ? { blob, name } : null); },
  loadMusic() { return this.get('music'); },
  async load() { return (await this.get('photos')) || []; }
};

/* ---------- thông báo nhỏ ---------- */
function toast(msg, ms = 2600) {
  const t = $('#gToast'); if (!t) return;
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); if (ms) t._t = setTimeout(() => t.classList.remove('on'), ms);
}

/* ---------- chèn hàng loạt ---------- */
const Photos = {
  busy: false, MAX: 60,
  loadImg(file) {
    return new Promise(res => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 3000); };
      im.onerror = () => { URL.revokeObjectURL(u); res(null); }; im.src = u;
    });
  },
  async add(files) {
    files = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(f.name));
    if (!files.length) { toast('Không có ảnh hợp lệ'); return; }
    if (this.busy) { toast('Đang xử lý, đợi một chút nhé'); return; }
    this.busy = true;
    const room = Math.max(0, this.MAX - photos.length), list = files.slice(0, room || this.MAX);
    if (!room) photos.splice(0, list.length);                           // đầy thì thay ảnh cũ nhất
    const from = photos.length; let fixed = 0, bad = 0;
    for (let i = 0; i < list.length; i++) {
      toast(`Đang làm nét ảnh ${i + 1}/${list.length}…`, 0);
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      const im = await this.loadImg(list[i]);
      if (!im) { bad++; continue; }
      try {
        const o = Sharp.process(im); if (o.enhanced) fixed++;
        photos.push(o.canvas.toDataURL('image/jpeg', .9));
      } catch (e) { bad++; }
    }
    this.busy = false;
    if (photos.length > from) {
      Galaxy.addPhotos(from); PhotoStore.save(photos);
      const added = photos.length - from;
      toast(`Đã thêm ${added} ảnh` + (fixed ? `, tự động làm nét ${fixed} ảnh mờ` : '') + (bad ? `, ${bad} ảnh lỗi` : '') + (files.length > list.length ? `, bỏ bớt ${files.length - list.length} ảnh vì đầy` : ''), 4200);
    } else toast('Không đọc được ảnh nào', 3000);
  },
  remove(i) { photos.splice(i, 1); PhotoStore.save(photos); Galaxy.refresh(); }
};

/* ---------- xem ảnh phóng to ---------- */
const Viewer = {
  idx: 0, open_: false, z: 1, tx: 0, ty: 0, drag: null,
  init() {
    this.el = $('#pv'); this.img = $('#pvImg');
    $('#pvClose').addEventListener('click', () => this.close());
    $('#pvPrev').addEventListener('click', () => this.step(-1));
    $('#pvNext').addEventListener('click', () => this.step(1));
    $('#pvDel').addEventListener('click', () => this.del());
    this.el.addEventListener('click', e => { if (e.target === this.el || e.target.classList.contains('pv-bg')) this.close(); });
    addEventListener('keydown', e => {
      if (!this.open_) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); this.close(); }
      else if (e.key === 'ArrowLeft') this.step(-1); else if (e.key === 'ArrowRight') this.step(1);
    }, true);
    const im = this.img;
    im.addEventListener('pointerdown', e => { im.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, moved: 0, t: performance.now() }; });
    im.addEventListener('pointermove', e => {
      const d = this.drag; if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.moved = Math.max(d.moved, Math.hypot(dx, dy));
      if (this.z > 1) { this.tx = d.tx + dx; this.ty = d.ty + dy; this.apply(); }
      else { im.style.transition = 'none'; im.style.transform = `translateX(${dx}px)`; d.dx = dx; }
    });
    const end = e => {
      const d = this.drag; if (!d) return; this.drag = null; im.style.transition = '';
      if (d.moved < 8 && performance.now() - d.t < 500) { this.toggleZoom(e); return; }
      if (this.z === 1) { if (Math.abs(d.dx || 0) > 70) this.step(d.dx < 0 ? 1 : -1); else im.style.transform = ''; }
    };
    im.addEventListener('pointerup', end); im.addEventListener('pointercancel', end);
    im.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.z * (e.deltaY < 0 ? 1.2 : .83), e); }, { passive: false });
    this.el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  },
  apply() { this.img.style.transform = `translate(${this.tx}px,${this.ty}px) scale(${this.z})`; this.img.classList.toggle('zoomed', this.z > 1); },
  setZoom(z, e) {
    z = Math.min(4, Math.max(1, z));
    if (z === 1) { this.tx = this.ty = 0; }
    else if (e && this.z === 1) { const r = this.img.getBoundingClientRect(); this.tx = -(e.clientX - (r.left + r.width / 2)) * (z - 1); this.ty = -(e.clientY - (r.top + r.height / 2)) * (z - 1); }
    this.z = z; this.apply();
  },
  toggleZoom(e) { this.setZoom(this.z > 1 ? 1 : 2.4, e); },
  async open(i, from, list) {
    this.list = list || photos; this.ro = !!list;
    if (i < 0 || i >= this.list.length) return;
    this.idx = i; this.z = 1; this.tx = this.ty = 0; this.apply(); this.img.style.transform = '';
    this.img.src = this.list[i]; this.el.hidden = false; this.open_ = true; Galaxy.paused = true;
    document.body.classList.add('pv-open'); this.count();
    requestAnimationFrame(() => this.el.classList.add('on'));
    try { await this.img.decode(); } catch (e) {}
    if (from && this.img.animate) {
      const fr = from.getBoundingClientRect(), to = this.img.getBoundingClientRect();
      if (fr.width > 4 && to.width > 4) this.img.animate([
        { transform: `translate(${fr.left + fr.width / 2 - (to.left + to.width / 2)}px,${fr.top + fr.height / 2 - (to.top + to.height / 2)}px) scale(${fr.width / to.width},${fr.height / to.height})`, opacity: .35 },
        { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  },
  count() { $('#pvCount').textContent = `${this.idx + 1} / ${this.list.length}`; $('#pvPrev').hidden = $('#pvNext').hidden = this.list.length < 2; $('#pvDel').hidden = this.ro; },
  step(d) {
    const L = this.list; if (!L.length) return;
    this.idx = (this.idx + d + L.length) % L.length; this.z = 1; this.tx = this.ty = 0; this.apply(); this.img.style.transform = '';
    this.img.src = L[this.idx]; this.count();
    if (this.img.animate) this.img.animate([{ opacity: 0, transform: `translateX(${d * 50}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  },
  del() {
    if (this.ro || !photos.length) return;
    Photos.remove(this.idx);
    if (!photos.length) { this.close(); return; }
    this.idx = Math.min(this.idx, photos.length - 1); this.img.src = photos[this.idx]; this.count();
  },
  close() {
    if (!this.open_) return; this.open_ = false; this.el.classList.remove('on'); document.body.classList.remove('pv-open');
    Galaxy.paused = false; setTimeout(() => { if (!this.open_) this.el.hidden = true; }, 300);
  }
};
