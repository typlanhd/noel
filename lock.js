/* =====================================================================
   Khóa mật khẩu mở đầu: thẻ kính xanh, bàn phím 3×4, 4 bông tuyết sáng dần.
   Nhập sai: thẻ rung và xóa số. Mật khẩu cố định: 2512.
   ===================================================================== */
const Lock = {
  PASS: '2512', code: '', busy: false,
  init() {
    this.card = $('#lockCard'); this.fl = $$('#lockFlakes b');
    const pad = $('#lockPad');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', 'b'].forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
      b.className = 'key' + (k === 'x' ? ' red' : k === 'b' ? ' back' : '');
      b.textContent = k === 'x' ? '✕' : k === 'b' ? '⌫' : k;
      b.setAttribute('aria-label', k === 'x' ? 'Xóa hết' : k === 'b' ? 'Xóa số cuối' : 'Số ' + k);
      pad.appendChild(b);
    });
    pad.addEventListener('pointerdown', e => {
      const b = e.target.closest('.key'); if (!b) return; e.preventDefault(); this.press(b.dataset.k);
    });
    addEventListener('keydown', e => {
      if (Flow.cur !== 'lock') return;
      if (/^[0-9]$/.test(e.key)) this.press(e.key); else if (e.key === 'Backspace') this.press('b'); else if (e.key === 'Escape') this.press('x');
    });
    /* ảnh bên trái: bánh gừng cố định */
    this.pic = $('#lockPic'); this.showPhoto();
  },
  showPhoto() {
    this.pic.innerHTML = stickerSVG(null);
    this.pic.classList.add('sticker');
  },
  paint(err) {
    this.fl.forEach((f, i) => { f.classList.toggle('on', i < this.code.length && !err); f.classList.toggle('err', !!err); });
  },
  press(k) {
    if (this.busy) return;
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    if (k === 'x') this.code = ''; else if (k === 'b') this.code = this.code.slice(0, -1);
    else if (this.code.length < 4) this.code += k;
    this.paint(false);
    if (this.code.length === 4) {
      this.busy = true;
      setTimeout(() => {
        if (this.code === this.PASS) this.ok(); else this.wrong();
      }, 260);
    }
  },
  wrong() {
    this.paint(true); this.card.classList.remove('shake'); void this.card.offsetWidth; this.card.classList.add('shake');
    if (navigator.vibrate) try { navigator.vibrate([40, 30, 40]); } catch (e) {}
    setTimeout(() => { this.code = ''; this.paint(false); this.card.classList.remove('shake'); this.busy = false; }, 520);
  },
  ok() {
    this.fl.forEach(f => f.classList.add('on', 'win')); this.card.classList.add('open');
    setTimeout(() => { lockSnow.stop(); Flow.go('gate'); Greeting.update(); gateSnow.start(); this.busy = false; }, 900);
  }
};
