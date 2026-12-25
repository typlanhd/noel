/* =====================================================================
   Tiện ích
   ===================================================================== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a, b) => a + Math.random() * (b - a);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =====================================================================
   Nội dung mặc định và cài đặt (văn bản được nhớ trong trình duyệt)
   ===================================================================== */
const DEFAULTS = {
  name: '',
  letter: '',
  cap: { intro: [], village: [], gallery: [] },
  words: []
};
const KEY = 'xmas-web-v3';
function loadSettings() {
  /* gói quà: luôn dùng nội dung đóng kèm, không đọc bộ nhớ của người nhận */
  const g = window.GIFT;
  if (g) return { name: g.name || '', letter: g.letter || '', cap: { ...DEFAULTS.cap, ...(g.cap || {}) }, words: g.words || [] };
  try {
    const raw = JSON.parse((localStorage.getItem(KEY) || 'null') && localStorage.getItem(KEY).replace(/giáng sinh/gi, 'Noel'));
    if (raw) { if (Array.isArray(raw.words)) raw.words = raw.words.map(w => /merry\s*christmas/i.test(w) ? 'Noel' : w); return { ...DEFAULTS, ...raw, cap: { ...DEFAULTS.cap, ...(raw.cap || {}) } }; }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULTS));
}
function saveSettings() { if (window.GIFT) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
let S = loadSettings();
let photos = [];      // dataURL ảnh thiên hà
let avatar = null;    // dataURL khuôn mặt đặt trên bánh gừng (được nhớ trong trình duyệt)
try { avatar = window.GIFT ? window.GIFT.avatar : localStorage.getItem('xmas-web-avatar') || null; } catch (e) {}
function saveAvatar() { if (window.GIFT) return; try { avatar ? localStorage.setItem('xmas-web-avatar', avatar) : localStorage.removeItem('xmas-web-avatar'); } catch (e) {} }
const shortName = n => (n || '').trim().split(/\s+/).pop();
const fill = s => s.replace(/\{name\}/g, S.name || '').replace(/\{short\}/g, S.name ? shortName(S.name) : '');

/* =====================================================================
   Phụ đề kiểu karaoke
   ===================================================================== */
const Caption = {
  el: $('#caption'), list: [], i: 0, t1: 0, t2: 0,
  play(list) { this.stop(); this.list = list.map(fill); this.i = 0; if (this.list.length) this.tick(); },
  tick() {
    this.el.classList.remove('in');
    this.t1 = setTimeout(() => {
      this.el.textContent = '“' + this.list[this.i % this.list.length] + '”';
      this.el.classList.add('in'); this.i++;
    }, 400);
    this.t2 = setTimeout(() => this.tick(), 4200);
  },
  stop() { clearTimeout(this.t1); clearTimeout(this.t2); this.el.classList.remove('in'); }
};

/* =====================================================================
   Tuyết rơi (canvas 2D)
   ===================================================================== */
function Snow(canvas, opt = {}) {
  const ctx = canvas.getContext('2d');
  const count = opt.count || 140, tint = opt.tint || '255,255,255';
  let w = 0, h = 0, dpr = 1, fl = [], raf = 0, last = 0, run = false;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const mk = init => ({ x: rnd(0, w), y: init ? rnd(0, h) : -10, r: rnd(.8, 3), v: rnd(18, 48), ph: rnd(0, 6.28), s: rnd(.5, 1.2) });
  function frame(now) {
    if (!run) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, w, h);
    for (const f of fl) {
      f.y += f.v * dt; f.x += (Math.sin(now / 1000 * f.s + f.ph) * 14 + 6) * dt;
      if (f.y > h + 6 || f.x > w + 10) Object.assign(f, mk(false), { x: rnd(-20, w) });
      ctx.fillStyle = `rgba(${tint},${.35 + f.r / 5})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    start() { if (run) return; size(); fl = Array.from({ length: count }, () => mk(true)); run = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { run = false; cancelAnimationFrame(raf); },
    resize: size
  };
}

/* =====================================================================
   Nhạc nền: nhạc hộp tổng hợp bằng WebAudio, hoặc file do người dùng chọn
   ===================================================================== */
const Music = {
  ctx: null, master: null, dry: null, fx: null, timer: 0, step: 0, nextT: 0, on: true, audio: null, synthOn: false,
  PROG: [[48, [60, 64, 67, 71]], [45, [57, 60, 64, 67]], [41, [60, 65, 69, 72]], [43, [59, 62, 67, 69]]],
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.master = c.createGain(); this.master.gain.value = 0;
    this.dry = c.createGain(); this.fx = c.createGain();
    const d = c.createDelay(1); d.delayTime.value = .36;
    const fb = c.createGain(); fb.gain.value = .42;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.fx.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master);
    this.dry.connect(this.master); this.master.connect(c.destination);
  },
  note(m, t, dur, vel) {
    const c = this.ctx, f = 440 * Math.pow(2, (m - 69) / 12);
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.frequency.value = f; o2.frequency.value = f * 2.76; o.type = 'sine'; o2.type = 'sine';
    g2.gain.value = .22; o2.connect(g2); g2.connect(g); o.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    g.connect(this.dry); g.connect(this.fx);
    o.start(t); o2.start(t); o.stop(t + dur + .05); o2.stop(t + dur + .05);
  },
  pad(m, t, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + 1.2); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + dur + .05);
  },
  sched() {
    const c = this.ctx; if (!c) return;
    const pat = [0, 1, 2, 3, 2, 1, 3, 2];
    while (this.nextT < c.currentTime + .7) {
      const bar = Math.floor(this.step / 8) % 4, i = this.step % 8, ch = this.PROG[bar];
      if (i === 0) { this.pad(ch[0], this.nextT, 3.6); this.pad(ch[0] + 12, this.nextT, 3.6); }
      this.note(ch[1][pat[i]], this.nextT, 1.7, .085);
      if (i === 4 && bar % 2 === 0) this.note(ch[1][3] + 12, this.nextT, 2.2, .05);
      this.step++; this.nextT += .42;
    }
  },
  start() {
    if (this.audio) { this.audio.play().catch(() => {}); return; }
    return;   /* không có nhạc mặc định: chỉ phát khi bạn tải nhạc lên */
    this.init(); if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.cancelScheduledValues(0);
    this.master.gain.linearRampToValueAtTime(this.on ? .9 : 0, this.ctx.currentTime + 2);
    if (!this.synthOn) { this.synthOn = true; this.nextT = this.ctx.currentTime + .15; this.timer = setInterval(() => this.sched(), 120); }
  },
  setOn(v) {
    this.on = v;
    if (this.audio) this.audio.muted = !v;
    if (this.ctx) this.master.gain.linearRampToValueAtTime(v ? .9 : 0, this.ctx.currentTime + .4);
  },
  useFile(url, autoplay = true) {
    clearInterval(this.timer); this.synthOn = false;
    if (this.master) this.master.gain.value = 0;
    if (this.audio) this.audio.pause();
    this.audio = new Audio(url); this.audio.loop = true; this.audio.muted = !this.on;
    if (autoplay) this.audio.play().catch(() => {});
    this.show();
  },
  clear() { if (this.audio) { this.audio.pause(); this.audio = null; } this.blob = null; this.name = ''; this.show(); },
  show() { const b = document.getElementById('muteBtn'); if (b) b.style.display = this.audio ? '' : 'none'; }
};

/* =====================================================================
   Bánh gừng sticker (SVG dùng cho hiển thị và xuất PNG)
   ===================================================================== */
let uidN = 0;
function stickerSVG(photo, ns = true) {
  const id = 'k' + (++uidN);
  const shapes = `<rect x="72" y="172" width="96" height="96" rx="30"/><rect x="18" y="176" width="80" height="34" rx="17" transform="rotate(-14 58 193)"/><rect x="142" y="162" width="80" height="34" rx="17" transform="rotate(-38 182 179)"/><rect x="72" y="248" width="40" height="62" rx="20"/><rect x="128" y="248" width="40" height="62" rx="20"/><circle cx="120" cy="124" r="66"/>`;
  const face = photo
    ? `<clipPath id="${id}"><circle cx="120" cy="124" r="66"/></clipPath><image href="${photo}" x="54" y="72" width="132" height="132" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
    : `<circle cx="102" cy="124" r="5" fill="#4a2c1a"/><circle cx="138" cy="124" r="5" fill="#4a2c1a"/><path d="M100 144Q120 162 140 144" stroke="#4a2c1a" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle cx="88" cy="140" r="8" fill="#f2a08a" opacity=".6"/><circle cx="152" cy="140" r="8" fill="#f2a08a" opacity=".6"/>`;
  return `<svg ${ns ? 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' : ''}viewBox="0 0 240 320">
    <g fill="#fff" stroke="#fff" stroke-width="14" stroke-linejoin="round">${shapes}</g>
    <path d="M208 166V118a11 11 0 0 1 22 0" fill="none" stroke="#fff" stroke-width="19" stroke-linecap="round"/>
    <g fill="#d9954f">${shapes}</g>
    <g stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".95"><path d="M30 182l7 24M98 206l-7 -24"/><path d="M74 298h36M130 298h36"/><path d="M196 166l17 20"/></g>
    <g><circle cx="120" cy="222" r="5.5" fill="#e24a4a"/><circle cx="120" cy="237" r="5.5" fill="#3f93de"/><path d="M120 262c-7-5-12-9-12-14a6 6 0 0 1 12-1.5 6 6 0 0 1 12 1.5c0 5-5 9-12 14z" fill="#e24a4a"/></g>
    <path d="M208 166V118a11 11 0 0 1 22 0" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
    <path d="M208 166V118a11 11 0 0 1 22 0" fill="none" stroke="#e23f3f" stroke-width="10" stroke-linecap="round" stroke-dasharray="7 7"/>
    ${face}
    <path d="M80 186q40 18 80 0v15q-40 18 -80 0z" fill="#3f93de"/><path d="M134 196l14 40-16 4-8-38z" fill="#3a86cf"/><g fill="#fff"><circle cx="96" cy="192" r="2"/><circle cx="112" cy="198" r="2"/><circle cx="128" cy="198" r="2"/><circle cx="144" cy="192" r="2"/></g>
    <g transform="translate(0,-9)">
    <path d="M64 96C64 42 94 16 124 14c26-1 48 24 52 82z" fill="#d8322f"/>
    <path d="M80 80C84 46 100 28 122 24" stroke="#ff8a84" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <rect x="58" y="104" width="124" height="6" rx="3" fill="rgba(0,0,0,.14)"/>
    <rect x="54" y="88" width="132" height="22" rx="11" fill="#fff"/>
    <circle cx="126" cy="14" r="11" fill="#fff"/>
    </g>
  </svg>`;
}
function renderCookies() {
  const photo = avatar || null;
  $('#miniCookie').innerHTML = stickerSVG(photo, false);
  $('#vSticker').innerHTML = stickerSVG(photo, false);
  $('#vName').textContent = 'Bánh gừng' + (S.name ? ' ' + S.name : '');
}
function exportSticker() {
  const photo = avatar || null;
  const svg = stickerSVG(photo, true);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 720; c.height = 960;
    c.getContext('2d').drawImage(img, 0, 0, 720, 960);
    c.toBlob(b => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      $('#lbImg').src = url;
      $('#lightbox').hidden = false;
    }, 'image/png');
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

