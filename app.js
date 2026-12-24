/* =====================================================================
   Làng tuyết: quy trình hộp quà, thẻ, bánh gừng, thư
   ===================================================================== */
const Village = {
  el: $('#village'), state: 'none', busy: false, typeTimer: 0, enterTimer: 0,
  snow: null,
  setX(v) { this.el.classList.toggle('hasx', v); },
  setIdle(v) { this.el.classList.toggle('idle', v); },
  enter() {
    Town.build(); Town3D.init(); Town3D.start(); this.snow.start(); fx.start();
    Caption.play(S.cap.village);
    clearTimeout(this.enterTimer);
    if (this.visited) { this.showCards(); return; }
    this.visited = true;
    this.enterTimer = setTimeout(() => this.showGift(), 1400);
  },
  leave() { this.snow.stop(); fx.stop(); Town3D.stop(); clearTimeout(this.enterTimer); },
  hideAll() { ['#giftPanel', '#cardsPanel', '#viewCookie', '#viewLetter'].forEach(s => $(s).classList.remove('show')); this.el.classList.remove('dim'); clearInterval(this.typeTimer); },
  showGift() {
    this.hideAll(); this.state = 'gift'; this.busy = false;
    $('#giftWrap').classList.remove('open'); $('#giftHint').style.display = '';
    $('#giftPanel').classList.add('show'); this.setX(true); this.setIdle(false);
  },
  openGift() {
    if (this.state !== 'gift' || this.busy) return;
    this.busy = true; $('#giftWrap').classList.add('open'); $('#giftHint').style.display = 'none';
    this.sparks();
    setTimeout(() => this.showCards(), 1800);
  },
  sparks() {
    const wrap = $('#giftWrap');
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('i'); s.className = 'spark';
      const a = rnd(0, 6.283), d = rnd(50, 110);
      s.style.left = '85px'; s.style.top = '70px';
      wrap.appendChild(s);
      s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) scale(0)`, opacity: 0 }], { duration: rnd(900, 1500), easing: 'cubic-bezier(.2,.8,.3,1)', delay: rnd(0, 300) }).onfinish = () => s.remove();
    }
  },
  showCards() {
    this.hideAll(); this.state = 'cards'; this.busy = false;
    $('#cardsPanel').classList.add('show'); this.setX(true); this.setIdle(false);
  },
  openView(which) {
    this.hideAll(); this.state = which; this.el.classList.add('dim'); this.setX(true);
    if (which === 'cookie') $('#viewCookie').classList.add('show');
    else { $('#viewLetter').classList.add('show'); this.typeLetter(); }
  },
  typeLetter(all) {
    const full = fill(S.letter), box = $('#letterTxt'); clearInterval(this.typeTimer);
    if (!full.trim()) { box.textContent = 'Thư đang để trống. Bấm biểu tượng cây bút ở góc phải trên để viết thư của bạn.'; $('#viewLetter').classList.add('done'); return; }
    $('#viewLetter').classList.remove('done');
    if (all || reduceMotion) { box.textContent = full; $('#viewLetter').classList.add('done'); return; }
    const parts = full.split(/(\s+)/); let i = 0; box.textContent = '';
    this.typeTimer = setInterval(() => {
      box.textContent += parts[i++] || '';
      box.scrollTop = box.scrollHeight;
      if (i >= parts.length) { clearInterval(this.typeTimer); $('#viewLetter').classList.add('done'); }
    }, 70);
  },
  close() {
    if (this.state === 'cookie' || this.state === 'letter') this.showCards();
    else { this.hideAll(); this.state = 'idle'; this.setX(false); this.setIdle(true); }
  },
  reopen() { if (this.state === 'idle') this.showCards(); }  /* chạm vào làng khi đang yên để mở lại quà */
};

const Greeting = { update() { const n = $('#gName'); n.textContent = S.name ? S.name.toUpperCase() : 'bạn'; $('.g-cap').textContent = S.name ? 'Một món quà Noel đang chờ ' + shortName(S.name) : 'Một món quà Noel đang chờ bạn'; } };

/* =====================================================================
   Điều phối các cảnh
   ===================================================================== */
const Flow = {
  cur: 'lock',
  go(name) {
    this.cur = name;
    $$('.scene').forEach(s => s.classList.toggle('on', s.id === name));
    [...document.body.classList].filter(c => c.startsWith('on-')).forEach(c => document.body.classList.remove(c));
    document.body.classList.add('on-' + name);
  },
  async begin() {
    document.body.classList.add('started');
    await Shared.timeout(Shared.ready, 4000);
    Music.start(); gateSnow.stop();
    this.intro();
  },
  intro() {
    Village.leave(); Galaxy.stop(); Caption.stop();
    this.go('intro'); intro.start();
  },
  village() {
    intro.stop(); Galaxy.stop(); this.go('village'); Village.enter();
  },
  galaxy() {
    Village.leave(); this.go('galaxy'); Galaxy.start();
  }
};
let intro, gateSnow, lockSnow, fx;

/* =====================================================================
   Ảnh: đọc và thu nhỏ để nhẹ máy
   ===================================================================== */
function readImage(file, max = 720) {
  return new Promise(res => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .86));
      };
      im.onerror = () => res(null); im.src = fr.result;
    };
    fr.onerror = () => res(null); fr.readAsDataURL(file);
  });
}

/* =====================================================================
   Khởi động và gắn sự kiện
   ===================================================================== */
function init() {
  Town.init(); renderCookies(); Music.show();
  Village.snow = Snow($('#villageSnow'), { count: innerWidth < 700 ? 90 : 140 });
  gateSnow = Snow($('#gateSnow'), { count: 90, tint: '220,238,255' });
  lockSnow = Snow($('#lockSnow'), { count: 90, tint: '225,240,255' }); lockSnow.start(); Lock.init();
  intro = Intro($('#introCanvas'), () => Flow.village());
  fx = Fireworks($('#fx'));
  Galaxy.bind(); Viewer.init(); Shared.ready = Shared.load().then(ok => { if (ok) return; return PhotoStore.load().then(a => { if (a.length && !photos.length) { photos = a; Galaxy.refresh(); } }); });
  /* thị sai: ngôi làng và bầu trời xê dịch nhẹ theo con trỏ hoặc ngón tay */
  const vil = $('#village');
  vil.addEventListener('pointermove', e => {
    const r = vil.getBoundingClientRect();
    vil.style.setProperty('--px', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
    vil.style.setProperty('--py', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
  });
  document.body.classList.add('on-lock'); Greeting.update();

  addEventListener('resize', () => { intro.resize(); Village.snow.resize(); gateSnow.resize(); lockSnow.resize(); fx.resize(); Town3D.resize(); });

  $('#gateBtn').addEventListener('click', () => Flow.begin());
  $('#skipBtn').addEventListener('click', () => intro.skip());
  const gw = $('#giftWrap');
  gw.addEventListener('click', () => Village.openGift());
  gw.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Village.openGift(); } });
  $('#openCookie').addEventListener('click', () => Village.openView('cookie'));
  $('#openLetter').addEventListener('click', () => Village.openView('letter'));
  $('#cardCookie').addEventListener('click', e => { if (e.target.id !== 'openCookie') Village.openView('cookie'); });
  $('#cardLetter').addEventListener('click', e => { if (e.target.id !== 'openLetter') Village.openView('letter'); });
  $('#closeBtn').addEventListener('click', () => Village.close());
  $('#village').addEventListener('click', e => { if (Village.state === 'idle' && !e.target.closest('button')) Village.reopen(); });
  $('#showAll').addEventListener('click', () => Village.typeLetter(true));
  $('#saveSticker').addEventListener('click', exportSticker);
  $('#toGalaxy').addEventListener('click', () => Flow.galaxy());
  $('#galaxyClose').addEventListener('click', () => Flow.village());
  $('#lbClose').addEventListener('click', () => { $('#lightbox').hidden = true; });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('#faceEd').hidden) { FaceEditor.close(); return; }
    if (!$('#lightbox').hidden) $('#lightbox').hidden = true;
    else if (!$('#settings').hidden) $('#settings').hidden = true;
    else if (Flow.cur === 'galaxy') Flow.village();
    else if (Flow.cur === 'village') Village.close();
  });

  /* âm thanh */
  $('#muteBtn').addEventListener('click', () => {
    Music.setOn(!Music.on);
    $('#icoOn').style.display = Music.on ? '' : 'none';
    $('#icoOff').style.display = Music.on ? 'none' : '';
  });
  $('#icoOff').style.display = 'none';

  /* bảng tùy chỉnh */
  const setBox = $('#settings');
  const fillForm = () => {
    $('#fName').value = S.name; $('#fLetter').value = S.letter;
    $('#fCapIntro').value = S.cap.intro.join('\n'); $('#fCapVillage').value = S.cap.village.join('\n');
    $('#fCapGalaxy').value = S.cap.gallery.join('\n'); $('#fWords').value = S.words.join('\n');
  };
  $('#setBtn').addEventListener('click', () => { fillForm(); setBox.hidden = false; });
  $('#fCancel').addEventListener('click', () => { setBox.hidden = true; });
  $('#fReset').addEventListener('click', async () => {
    if (!confirm('Bỏ lưu: xóa toàn bộ chữ, ảnh, nhạc. Ai mở link cũng sẽ thấy trống. Tiếp tục?')) return;
    S = JSON.parse(JSON.stringify(DEFAULTS)); photos = []; avatar = null; saveAvatar(); saveSettings(); PhotoStore.save([]);
    try { localStorage.removeItem('xmas-web-lockphoto'); } catch (e) {}
    Music.clear(); const ok = await Shared.clear();
    fillForm(); Shared.refreshUI(); updateFaceUI();
    toast(ok ? 'Đã bỏ lưu. Mọi thứ đều trống.' : 'Đã xóa trên máy này; chưa xóa được bản chia sẻ (chỉ chủ link mới xóa được).', 4000);
  });
  const lines = id => $(id).value.split('\n').map(s => s.trim()).filter(Boolean);
  $('#setForm').addEventListener('submit', async e => {
    e.preventDefault();
    S.name = $('#fName').value.trim();
    S.letter = $('#fLetter').value.trim();
    S.cap = { intro: lines('#fCapIntro'), village: lines('#fCapVillage'), gallery: lines('#fCapGalaxy') };
    S.words = lines('#fWords');
    const ph = [...$('#fPhotos').files]; if (ph.length) { setBox.hidden = true; await Photos.add(ph); }
    const mu = $('#fMusic').files[0]; if (mu) { Music.blob = mu; Music.name = mu.name; Music.useFile(URL.createObjectURL(mu)); Music.start(); }
    saveSettings(); renderCookies(); Greeting.update(); setBox.hidden = true;
    toast('Đang lưu để chia sẻ…', 0);
    const r = await Shared.save();
    toast(r === 'ok' ? 'Đã lưu. Gửi link cho người khác là họ thấy đúng nội dung này.' : 'Đã lưu trên máy này. Chia sẻ qua link chỉ dùng được khi bạn là chủ link trong claude.ai.', 5000);
    Flow.cur === 'galaxy' ? Galaxy.refresh() : Flow.intro();
  });
}
init();

