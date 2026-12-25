/* =====================================================================
   Đóng gói món quà riêng cho từng người.
   - Xưởng quà (window.GIFT = null): chỉnh chữ, ảnh, nhạc; lưu nháp trên máy.
   - Gói quà (window.GIFT có dữ liệu): người nhận chỉ xem, không sửa được,
     không cần đăng nhập, không phụ thuộc bộ nhớ trình duyệt của họ.
   ===================================================================== */
const Gift = {
  view: !!window.GIFT,

  async load() {
    if (this.view) {
      photos = (window.GIFT.photos || []).slice();
      if (window.GIFT.music) Music.useFile(window.GIFT.music, false);
      return;
    }
    const [saved, music] = await Promise.all([PhotoStore.load(), PhotoStore.loadMusic()]);
    if (saved.length && !photos.length) photos = saved;
    if (music && !Music.blob) this.setMusic(music.blob, music.name);
  },

  setMusic(blob, name) {
    Music.useFile(URL.createObjectURL(blob), false);
    Music.blob = blob; Music.name = name || '';
  },

  dataURLBytes(url) {
    const bin = atob(url.split(',')[1] || '');
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  },

  /* mã nguồn trang web được gom sẵn trong sources.js (chạy được cả khi mở bằng file://) */
  sources() {
    if (window.SOURCES) return Promise.resolve(window.SOURCES);
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'sources.js';
      s.onload = () => window.SOURCES ? res(window.SOURCES) : rej(new Error('sources.js rỗng'));
      s.onerror = () => { s.remove(); rej(new Error('Không tìm thấy sources.js')); };
      document.head.appendChild(s);
    });
  },

  /* trả về { blob, filename } là file zip chứa trang web hoàn chỉnh */
  async pack() {
    const src = await this.sources(), enc = new TextEncoder(), files = [];
    for (const [name, text] of Object.entries(src)) files.push({ name, data: enc.encode(text) });

    const stamp = Date.now().toString(36);   // tên file mới mỗi lần để trình duyệt không dùng ảnh cũ
    const data = { name: S.name, letter: S.letter, cap: S.cap, words: S.words, avatar: avatar || null, photos: [], music: null };
    photos.forEach((p, i) => {
      const name = `gift/photo-${stamp}-${String(i + 1).padStart(2, '0')}.jpg`;
      files.push({ name, data: this.dataURLBytes(p) }); data.photos.push(name);
    });
    if (Music.blob) {
      const ext = ((Music.name || '').match(/\.(mp3|m4a|aac|ogg|wav|flac)$/i) || [, 'mp3'])[1].toLowerCase();
      data.music = `gift/music-${stamp}.${ext}`;
      files.push({ name: data.music, data: new Uint8Array(await Music.blob.arrayBuffer()) });
    }
    files.push({ name: 'gift/data.js', data: enc.encode('window.GIFT = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';\n') });

    const slug = (S.name || 'ban').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'ban';
    return { blob: Zip.make(files), filename: `qua-noel-${slug}.zip` };
  },

  download(blob, filename) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
};

/* ---------- tạo file zip (không nén, vì ảnh và nhạc đã nén sẵn) ---------- */
const Zip = {
  table: Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }),
  crc(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = this.table[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; },
  head(size, fields) {
    const b = new DataView(new ArrayBuffer(size)); let o = 0;
    for (const [len, v] of fields) { len === 2 ? b.setUint16(o, v, true) : b.setUint32(o, v, true); o += len; }
    return new Uint8Array(b.buffer);
  },
  make(files) {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    const DATE = (46 << 9) | (12 << 5) | 25;   // 25/12/2026
    for (const f of files) {
      const name = enc.encode(f.name), crc = this.crc(f.data), n = f.data.length;
      const common = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, DATE], [4, crc], [4, n], [4, n], [2, name.length], [2, 0]];
      parts.push(this.head(30, [[4, 0x04034b50], ...common]), name, f.data);
      dir.push(this.head(46, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), name);
      off += 30 + name.length + n;
    }
    const dirSize = dir.reduce((s, p) => s + p.length, 0);
    const end = this.head(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirSize], [4, off], [2, 0]]);
    return new Blob([...parts, ...dir, end], { type: 'application/zip' });
  }
};
