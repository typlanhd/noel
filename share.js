/* =====================================================================
   Chia sẻ qua link: lưu chữ, ảnh, nhạc vào cơ sở dữ liệu của artifact.
   Chủ sở hữu bấm "Lưu và xem lại" → ai mở link cũng thấy nội dung đó.
   Bấm "Bỏ lưu" → xóa hết, mọi người mở link sẽ thấy trống.
   Nếu không có claude.use (chạy ngoài claude.ai) thì chỉ lưu trên máy.
   ===================================================================== */
const Shared = {
  db: null, assets: null, lockUrl: null, prev: null, CH: 700000, MAXMUSIC: 8 * 1024 * 1024,
  async caps() {
    if (this._c) return this._c;
    this._c = (async () => {
      try {
        if (typeof claude === 'undefined' || !claude.use) return;
        this.db = await claude.use('db').catch(() => null);
        this.assets = await claude.use('assets').catch(() => null);
      } catch (e) {}
    })();
    return this._c;
  },
  timeout(p, ms) { return Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]); },
  async load() {
    await this.timeout(this.caps(), 5000);
    if (!this.db) return false;
    try {
      const snap = await this.timeout(this.db.doc('gift/main').get(), 8000);
      if (!snap || !snap.exists) return false;
      const d = snap.data(); this.prev = d;
      S = { ...JSON.parse(JSON.stringify(DEFAULTS)), name: d.name || '', letter: d.letter || '', cap: { intro: [], village: [], gallery: [], ...(d.cap || {}) }, words: d.words || [] };
      photos = (d.photos || []).map(id => '/_blob/' + id);
      avatar = d.avatarId ? '/_blob/' + d.avatarId : null;
      this.lockUrl = d.lockId ? '/_blob/' + d.lockId : null;
      this.shared = true;
      if (d.musicChunks) this.loadMusic(d).catch(() => {});
      this.refreshUI();
      return true;
    } catch (e) { return false; }
  },
  async loadMusic(d) {
    const parts = await Promise.all(Array.from({ length: d.musicChunks }, (_, i) => this.db.doc('giftMusic/c' + i).get()));
    let b64 = ''; for (const s of parts) { if (!s.exists) return; b64 += s.data().d; }
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const blob = new Blob([u8], { type: d.musicType || 'audio/mpeg' });
    Music.blob = blob; Music.name = d.musicName || '';
    Music.useFile(URL.createObjectURL(blob));
    if (document.body.classList.contains('started')) Music.start();
  },
  refreshUI() {
    try { Greeting.update(); renderCookies(); Lock.showPhoto(); updateFaceUI(); if (Flow.cur === 'galaxy') Galaxy.refresh(); } catch (e) {}
  },
  async up(src) {
    if (!src) return null;
    if (src.startsWith('/_blob/')) return src.slice(7);
    const blob = await (await fetch(src)).blob();
    const r = await this.assets.upload(blob); return r.id;
  },
  b64(blob) {
    return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1] || ''); f.onerror = rej; f.readAsDataURL(blob); });
  },
  /* trả về 'ok' | 'local' (chỉ lưu trên máy) */
  async save() {
    await this.caps();
    if (!this.db || !this.assets) return 'local';
    try {
      const prev = this.prev || {};
      const ids = [];
      for (let i = 0; i < photos.length; i++) { const id = await this.up(photos[i]); if (id) { ids.push(id); photos[i] = '/_blob/' + id; } }
      let avatarId = null; if (avatar) { avatarId = await this.up(avatar); avatar = '/_blob/' + avatarId; saveAvatar(); }
      let lockId = null;
      const doc = { v: 1, name: S.name, letter: S.letter, cap: S.cap, words: S.words, photos: ids, avatarId, lockId, t: Date.now() };
      if (Music.blob) {
        if (Music.blob.size > this.MAXMUSIC) { toast('Nhạc lớn hơn 8MB nên không chia sẻ được, hãy chọn file nhỏ hơn.', 5000); }
        else if (Music.blob !== this.sentMusic) {
          const b = await this.b64(Music.blob), n = Math.ceil(b.length / this.CH);
          for (let i = 0; i < n; i++) await this.db.doc('giftMusic/c' + i).set({ d: b.slice(i * this.CH, (i + 1) * this.CH) });
          this.sentMusic = Music.blob; this.musicMeta = { musicChunks: n, musicType: Music.blob.type || 'audio/mpeg', musicName: Music.name || '' };
        }
      }
      const mm = Music.blob ? (this.musicMeta || (prev.musicChunks ? { musicChunks: prev.musicChunks, musicType: prev.musicType, musicName: prev.musicName } : null)) : null;
      if (mm) Object.assign(doc, mm);
      for (let i = (mm ? mm.musicChunks : 0); i < (prev.musicChunks || 0); i++) await this.db.doc('giftMusic/c' + i).delete().catch(() => {});
      await this.db.doc('gift/main').set(doc);
      for (const id of [...(prev.photos || []), prev.avatarId, prev.lockId]) if (id && ![...ids, avatarId, lockId].includes(id)) this.assets.delete(id).catch(() => {});
      this.prev = doc; this.shared = true; PhotoStore.save(photos);
      return 'ok';
    } catch (e) { console.warn('share save', e); return 'local'; }
  },
  async clear() {
    await this.caps();
    let ok = true;
    if (this.db) {
      try {
        const snap = await this.db.doc('gift/main').get(); const d = snap.exists ? snap.data() : (this.prev || {});
        for (let i = 0; i < (d.musicChunks || 0); i++) await this.db.doc('giftMusic/c' + i).delete().catch(() => {});
        await this.db.doc('gift/main').delete();
        if (this.assets) for (const id of [...(d.photos || []), d.avatarId, d.lockId]) if (id) this.assets.delete(id).catch(() => {});
      } catch (e) { ok = false; }
    }
    this.prev = null; this.shared = false; this.lockUrl = null; this.sentMusic = null; this.musicMeta = null;
    return ok;
  }
};
