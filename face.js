/* =====================================================================
   Chèn khuôn mặt thật vào đầu bánh quy.
   Chọn ảnh, kéo để dời, cuộn hoặc chụm để phóng to, xoay nhẹ cho thẳng mặt.
   Trình duyệt có FaceDetector thì tự căn mặt vào khung bầu dục, nằm giữa mũ và khăn.
   ===================================================================== */
const FaceEditor = {
  el: $('#faceEd'), cv: $('#feCanvas'), img: null, x: 0, y: 0, base: 1, z: 1, rot: 0, C: 640, D: 512,
  pts: new Map(), pinch0: 0,

  open(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => { this.img = im; this.fit(); this.el.hidden = false; this.draw(); this.auto(); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  },
  close() { this.el.hidden = true; this.img = null; },

  fit() {
    this.base = this.D / Math.min(this.img.width, this.img.height);
    this.z = 1; this.rot = 0; this.x = this.y = 0;
    $('#feZoom').value = 100; $('#feRot').value = 0;
  },

  /* tự căn mặt nếu trình duyệt hỗ trợ; không hỗ trợ thì người dùng tự kéo */
  async auto() {
    if (!('FaceDetector' in window)) return;
    try {
      const f = await new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }).detect(this.img);
      if (!f.length || !this.img) return;
      const b = f[0].boundingBox, s = (this.D * .6) / Math.max(b.width, b.height);
      this.z = clamp(s / this.base, 1, 4);
      const s2 = this.base * this.z;
      this.x = -((b.x + b.width / 2) - this.img.width / 2) * s2;
      this.y = -((b.y + b.height / 2) - this.img.height / 2) * s2 + 0;
      $('#feZoom').value = Math.round(this.z * 100); this.draw();
    } catch (e) { /* bỏ qua, người dùng tự căn */ }
  },

  draw() {
    if (!this.img) return;
    const g = this.cv.getContext('2d'), C = this.C, s = this.base * this.z;
    g.clearRect(0, 0, C, C); g.fillStyle = '#08142e'; g.fillRect(0, 0, C, C);
    g.save(); g.translate(C / 2 + this.x, C / 2 + this.y); g.rotate(this.rot * Math.PI / 180); g.scale(s, s);
    g.drawImage(this.img, -this.img.width / 2, -this.img.height / 2); g.restore();
    const cx = C / 2, cy = C / 2, D = this.D, ex = D * .5, ey = D * .5;
    g.fillStyle = 'rgba(4,10,28,.62)'; g.beginPath(); g.rect(0, 0, C, C); g.ellipse(cx, cy, ex, ey, 0, 0, 6.283, true); g.fill();
    g.save(); g.beginPath(); g.rect(cx - D / 2, cy - D / 2, D, D); g.clip();
            g.restore();
    g.font = '600 14px system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center';
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.ellipse(cx, cy, ex, ey, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.strokeRect(cx - D / 2, cy - D / 2, D, D);
  },

  exportData() {
    const N = 480, k = N / this.D, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'); g.fillStyle = '#e8c9a8'; g.fillRect(0, 0, N, N);
    g.translate(N / 2 + this.x * k, N / 2 + this.y * k); g.rotate(this.rot * Math.PI / 180); g.scale(this.base * this.z * k, this.base * this.z * k);
    g.drawImage(this.img, -this.img.width / 2, -this.img.height / 2);
    return Sharp.canvas(c).toDataURL("image/jpeg", .92);
  },

  bind() {
    const cv = this.cv, k = () => this.C / cv.clientWidth;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this.pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    cv.addEventListener('pointermove', e => {
      const p = this.pts.get(e.pointerId); if (!p || !this.img) return;
      if (this.pts.size === 1) { this.x += (e.clientX - p.x) * k(); this.y += (e.clientY - p.y) * k(); }
      p.x = e.clientX; p.y = e.clientY;
      if (this.pts.size === 2) {
        const [a, b] = [...this.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch0) this.setZoom(this.z * d / this.pinch0); this.pinch0 = d;
      }
      this.draw();
    });
    const up = e => { this.pts.delete(e.pointerId); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.z * Math.exp(-e.deltaY * .0012)); this.draw(); }, { passive: false });
    $('#feZoom').addEventListener('input', e => { this.z = e.target.value / 100; this.draw(); });
    $('#feRot').addEventListener('input', e => { this.rot = +e.target.value; this.draw(); });
    $('#feCancel').addEventListener('click', () => this.close());
    $('#feOk').addEventListener('click', () => {
      if (!this.img) return;
      avatar = this.exportData(); saveAvatar(); renderCookies(); updateFaceUI(); this.close();
    });
  },
  setZoom(v) { this.z = clamp(v, 1, 4); $('#feZoom').value = Math.round(this.z * 100); }
};

function updateFaceUI() {
  $('#clearFace').hidden = !avatar;
  $('#faceHint').hidden = !!avatar;
  $('#pickFace').textContent = avatar ? 'Đổi khuôn mặt' : 'Chèn khuôn mặt';
}

(function bindFaceButtons() {
  FaceEditor.bind();
  $('#pickFace').addEventListener('click', () => { $('#faceFile').value = ''; $('#faceFile').click(); });
  $('#faceFile').addEventListener('change', e => FaceEditor.open(e.target.files[0]));
  $('#clearFace').addEventListener('click', () => { avatar = null; saveAvatar(); renderCookies(); updateFaceUI(); });
  updateFaceUI();
})();
