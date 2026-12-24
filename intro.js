/* =====================================================================
   Cảnh 1: cây thông lông vũ 3D, chữ ma trận chấm, camera lùi từ trong tán cây ra xa.
   Dòng thời gian bám theo video mẫu:
     0-3s    cận cảnh cành thông tối, hai dải hạt sáng quét ngang, chữ NOEL thành hình từ các chấm
     3-8s    camera lùi, cây bạc hiện ra, dải sáng xoắn ốc, chữ NOEL
     7-10s   nền xanh rực nổ sáng từ ngôi sao, cây ngả xanh, hiện tên người nhận
     10-15s  nền đêm đầy sao, cây xanh phủ tuyết, ngôi sao có tia sáng chiếu chéo
     15-16s  lóe sáng rồi sang ngôi làng
   ===================================================================== */
function Intro(canvas, onDone) {
  const ctx = canvas.getContext('2d');
  const flash = $('#flash');
  const TOTAL = 16.5;
  let w = 0, h = 0, dpr = 1, raf = 0, t0 = 0, run = false, capDone = false, bg = null, qual = 2, ema = .016, lastNow = 0, fcount = 0, b1 = null, b2 = null, b1c = null, b2c = null;
  const meteors = [];
  const small = Math.min(innerWidth, innerHeight) < 700;
  const R0 = .84, H = 1.35, TIERS = 17;

  /* ---------- sprite phát sáng và quả châu ---------- */
  const glow = col => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.22, `rgba(${col},.55)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  };
  const ball = (c0, c1, c2) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(24, 22, 2, 32, 32, 28);
    gr.addColorStop(0, c0); gr.addColorStop(.45, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 28, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(22, 20, 6, 4, -.6, 0, 6.283); g.fill();
    return c;
  };
  const SP = { w: glow('228,242,255'), c: glow('140,214,255'), b: glow('70,150,255'), o: glow('255,214,140') };
  const strip = col => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(.3, `rgba(${col},.85)`); gr.addColorStop(.6, `rgba(${col},.25)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 128); return c;
  };
  const AUR = [strip('60,255,200'), strip('80,160,255'), strip('160,120,255')];
  const BALL = [ball('#fff3c4', '#f2c14e', '#8a5a10'), ball('#eaf7ff', '#78bcff', '#1a4ea6'), ball('#ffffff', '#cdd9ec', '#6a7a98')];

  /* ---------- hình học cây: cành cong rủ, mỗi cành có hai hàng kim thông ---------- */
  const seg = [[], [], []];                       // 3 nhóm độ sáng: mờ, vừa, sáng
  const tips = [];                                // đầu kim để rắc hạt lấp lánh
  const ornPos = [];
  const steps = small ? 14 : 17;
  for (let i = 0; i < TIERS; i++) {
    const tt = i / (TIERS - 1), y0 = -H * .93 + tt * 2 * H * .9, L = R0 * (1 - tt * .93) + .09;
    const nb = Math.round(lerp(small ? 18 : 22, small ? 7 : 8, tt)), ph = rnd(0, 6.283);
    for (let b = 0; b < nb; b++) {
      const a = ph + b / nb * 6.283 + rnd(-.14, .14), ca = Math.cos(a), sa = Math.sin(a);
      const pt = s => [ca * L * s, y0 + (.09 * s - .3 * s * s) * L * 1.15, sa * L * s];
      let prev = [0, y0, 0];
      for (let k = 1; k <= steps; k++) {
        const s = k / steps, P = pt(s);
        seg[1].push([prev[0], prev[1], prev[2], P[0], P[1], P[2]]);
        const nl = L * .5 * (1 - s * .74) * rnd(.75, 1.15);
        for (const side of [-1, 1]) {
          for (let m = 0; m < 2; m++) {
            const fw = m ? .95 : .5, sd = m ? .55 : .85, dn = rnd(.2, .5);
            let dx = ca * fw - sa * side * sd, dy = -dn, dz = sa * fw + ca * side * sd;
            const dl = Math.hypot(dx, dy, dz), len = nl * (m ? .6 : 1);
            const e = [P[0] + dx / dl * len, P[1] + dy / dl * len, P[2] + dz / dl * len];
            const q = Math.random(), bk = q < .5 ? 0 : q < .86 ? 1 : 2;
            seg[bk].push([P[0], P[1], P[2], e[0], e[1], e[2]]);
            if (m === 0 && Math.random() < .22) tips.push(e);
          }
        }
        prev = P;
      }
      if (Math.random() < .28 && b % 2 === 0) ornPos.push([...pt(.9), tt]);
    }
  }
  const all = [...seg[0], ...seg[1], ...seg[2]], NS = all.length;
  const bStart = [0, seg[0].length, seg[0].length + seg[1].length, NS];
  const SX0 = new Float32Array(NS), SY0 = new Float32Array(NS), SZ0 = new Float32Array(NS), SX1 = new Float32Array(NS), SY1 = new Float32Array(NS), SZ1 = new Float32Array(NS);
  all.forEach((s, i) => { SX0[i] = s[0]; SY0[i] = s[1]; SZ0[i] = s[2]; SX1[i] = s[3]; SY1[i] = s[4]; SZ1[i] = s[5]; });
  const PX0 = new Float32Array(NS), PY0 = new Float32Array(NS), PX1 = new Float32Array(NS), PY1 = new Float32Array(NS), OK = new Uint8Array(NS);

  const sparks = Array.from({ length: small ? 70 : 120 }, () => ({ s0: Math.random(), v: .05 + Math.random() * .08, a: Math.random() * 6.283, w: (Math.random() - .5) * .8, r: Math.random(), z: .02 + Math.random() * .035, g: Math.random() < .5 }));

  const glit = tips.filter(() => Math.random() < (small ? .55 : .9)).map(p => ({ p, s: rnd(.6, 1.5), tw: rnd(0, 6.283), sp: rnd(1.5, 4) }));
  const orn = ornPos.slice(0, 40).map(p => ({ p, kind: Math.random() < .5 ? 0 : Math.random() < .7 ? 1 : 2, r: rnd(.03, .05), tw: rnd(0, 6.283) }));
  const stars = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(.4, 1.5), tw: rnd(0, 6.283), sp: rnd(.6, 2.4) }));
  const flakes = Array.from({ length: small ? 130 : 240 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(.5, 2.4), v: rnd(.02, .07), ph: rnd(0, 6.283) }));
  const bokeh = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(.03, .08), v: rnd(.004, .014), ph: rnd(0, 6.283) }));
  const band = Array.from({ length: small ? 520 : 900 }, () => ({ u: Math.random(), j: rnd(-1, 1), s: rnd(.6, 2), a: rnd(.3, 1) }));

  /* ---------- chữ ma trận chấm ---------- */
  const dotCache = {};
  function dotsFor(text, maxW, maxF) {
    const key = text + '|' + Math.round(maxW) + '|' + Math.round(maxF);
    if (dotCache[key]) return dotCache[key];
    const font = n => `800 ${n}px Montserrat, "Arial Black", Arial, sans-serif`;
    const m = document.createElement('canvas').getContext('2d'); m.font = font(100);
    const fpx = Math.min(maxF, 100 * maxW / Math.max(1, m.measureText(text).width));
    const cw = Math.ceil(maxW + 20), ch = Math.ceil(fpx * 1.5);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d'); g.font = font(fpx); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, cw / 2, ch / 2);
    const step = Math.max(2.6, fpx / 17), d = g.getImageData(0, 0, cw, ch).data, pts = [];
    for (let y = 0; y < ch; y += step) for (let x = 0; x < cw; x += step) {
      if (d[((y | 0) * cw + (x | 0)) * 4 + 3] > 120) pts.push({ x: x - cw / 2, y: y - ch / 2, sx: rnd(-1, 1), sy: rnd(-1, 1), d: Math.random() });
    }
    return (dotCache[key] = { pts, step, fpx });
  }
  function drawText(text, tIn, tOut, t, cy, a0) {
    const pin = sm(tIn, tIn + 1.3, t), pout = sm(tOut, tOut + .9, t);
    if (pin <= 0 || pout >= 1) return;
    const maxW = Math.min(w * .86, 820), D = dotsFor(text, maxW, Math.min(h * .15, 150));
    const sz = D.step * .8, cx = w / 2;
    ctx.fillStyle = '#eaf4ff';
    for (const p of D.pts) {
      const e = clamp((pin - p.d * .55) / .45, 0, 1), o = clamp((pout - p.d * .5) / .5, 0, 1);
      if (e <= 0) continue;
      const k = ease(e), x = cx + lerp(p.sx * w * .5, p.x, k) + o * p.sx * 40, y = cy + lerp(p.sy * h * .4, p.y, k) - o * 60 * (.4 + p.d);
      ctx.globalAlpha = a0 * e * (1 - o) * (.82 + .18 * Math.sin(t * 6 + p.d * 40));
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
  }

  function size() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    dpr = Math.min(w * h > 1.2e6 ? 1.5 : 2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    b1 = document.createElement('canvas'); b1.width = Math.max(2, Math.round(canvas.width / 4)); b1.height = Math.max(2, Math.round(canvas.height / 4)); b1c = b1.getContext('2d');
    b2 = document.createElement('canvas'); b2.width = Math.max(2, Math.round(canvas.width / 14)); b2.height = Math.max(2, Math.round(canvas.height / 14)); b2c = b2.getContext('2d');
    bg = ctx.createRadialGradient(w / 2, h * .45, 0, w / 2, h * .45, Math.max(w, h) * .7);
    bg.addColorStop(0, '#06173a'); bg.addColorStop(1, '#010309');
  }

  function frame(now) {
    if (!run) return;
    const t = (now - t0) / 1000;
    /* tự giảm chi tiết nếu máy chậm: kiểm tra mỗi 40 khung hình */
    if (lastNow) ema = ema * .93 + Math.min(.2, (now - lastNow) / 1000) * .07; lastNow = now;
    if (++fcount % 40 === 0 && qual > 0 && ema > .034) { qual--; ema = .02; }
    if (!capDone && t > 1.6) { capDone = true; Caption.play(S.cap.intro); }
    flash.style.opacity = sm(14.9, 16.2, t);

    /* tham số camera */
    const cam = t < 2.4 ? 1.12 + .03 * Math.sin(t) : t < 6 ? lerp(1.12, 2.9, ease((t - 2.4) / 3.6)) : lerp(2.9, 4.2, ease(clamp((t - 6) / 4.6, 0, 1)));
    const yOff = t < 2.4 ? -.55 : lerp(-.55, -.12, ease(clamp((t - 2.4) / 8, 0, 1)));
    const rot = t * .28 + (cam - 1.12) * .2, cr = Math.cos(rot), sr = Math.sin(rot);
    const focal = Math.min(h * 1.32, w * 2.2), cx = w / 2, cy = h * .53;
    const bm = sm(6.8, 8.4, t);                       // 0 bạc, 1 xanh
    const burst = sm(7.2, 8.0, t) * (1 - sm(9.8, 10.8, t));
    const appear = sm(1.4, 3.2, t);
    const P = (x, y, z) => {
      const zr = -x * sr + z * cr, zc = cam + zr; if (zc < .2) return null;
      const k = focal / zc; return { x: cx + (x * cr + z * sr) * k, y: cy - (y - yOff) * k, k, zc, zr };
    };
    const star = P(0, H * .97 + .07, 0);

    /* nền */
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    if (burst > .01 && star) {
      const gr = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, Math.max(w, h) * .95);
      gr.addColorStop(0, '#5fb4ff'); gr.addColorStop(.25, '#1f78ea'); gr.addColorStop(.7, '#0b3b9e'); gr.addColorStop(1, '#041a55');
      ctx.globalAlpha = burst; ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'lighter';

    /* cực quang mờ ở nền trời cuối cảnh */
    const aa = sm(8.6, 11.6, t) * (1 - burst);
    if (aa > .01 && qual > 0) for (let bd = 0; bd < 3; bd++) {
      const y0 = h * (.08 + bd * .07), col = AUR[bd], cw = Math.max(10, w / 60);
      for (let x = -cw; x < w + cw; x += cw * .8) {
        const u = x / w, yy = y0 + Math.sin(u * 5 + t * .3 + bd * 1.7) * h * .045 + Math.sin(u * 11 - t * .22) * h * .015;
        ctx.globalAlpha = Math.pow(.5 + .5 * Math.sin(u * 7 + t * .5 + bd * 2.1), 2) * .22 * aa;
        ctx.drawImage(col, x, yy, cw, h * (.24 + .05 * Math.sin(u * 4 + bd)));
      }
    }

    /* sao nền */
    const sa = sm(2, 4, t) * .5 + sm(8.8, 10.8, t) * .5;
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      ctx.globalAlpha = sa * (.35 + .65 * Math.abs(Math.sin(t * s.sp + s.tw))) * (1 - burst * .7);
      ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
    }

    /* hai dải hạt sáng quét ngang lúc cận cảnh */
    const ba = sm(1.2, 2.4, t) * (1 - sm(4.6, 6, t));
    if (ba > .01) for (let r = 0; r < 2; r++) {
      const by = h * (r ? .66 : .36), amp = h * (r ? .035 : .05);
      for (const b of band) {
        const u = (b.u + t * (.04 + r * .02)) % 1, x = u * w * 1.1 - w * .05;
        const y = by + Math.sin(u * 5 + t * .6 + r * 2) * amp + (r ? -1 : 1) * u * h * .02 + b.j * h * .012 * (1 + Math.abs(Math.sin(u * 3)));
        const sz = (3 + b.s * 3.4) * (.7 + .5 * Math.sin(u * 3.14));
        ctx.globalAlpha = ba * b.a * .9; ctx.drawImage(SP.w, x - sz, y - sz, sz * 2, sz * 2);
      }
    }

    /* đồi tuyết dưới gốc cây */
    const gnd = sm(8.4, 10.6, t);
    if (gnd > .01) {
      const g0 = P(0, -H, 0), gy = g0 ? g0.y : h * .9;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = gnd * (1 - burst * .6);
      const gg = ctx.createLinearGradient(0, gy - h * .06, 0, h);
      gg.addColorStop(0, 'rgba(150,196,255,.5)'); gg.addColorStop(.25, 'rgba(60,110,200,.4)'); gg.addColorStop(1, 'rgba(6,20,60,.92)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(-10, h + 10); ctx.lineTo(-10, gy + h * .012);
      ctx.bezierCurveTo(w * .25, gy - h * .045, w * .75, gy - h * .045, w + 10, gy + h * .012); ctx.lineTo(w + 10, h + 10); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
    }

    /* cây */
    if (appear > 0) {
      const lw = clamp(2.1 / cam, .8, 2.4), A = [.2, .4, .8], bl = [0, 0, 0].map(() => 0);
      for (let i = 0; i < NS; i++) {
        const zc0 = cam + (-SX0[i] * sr + SZ0[i] * cr), zc1 = cam + (-SX1[i] * sr + SZ1[i] * cr);
        if (zc0 < .2 || zc1 < .2) { OK[i] = 0; continue; }
        const k0 = focal / zc0, k1 = focal / zc1;
        const a0 = cx + (SX0[i] * cr + SZ0[i] * sr) * k0, b0 = cy - (SY0[i] - yOff) * k0, a1 = cx + (SX1[i] * cr + SZ1[i] * sr) * k1, b1 = cy - (SY1[i] - yOff) * k1;
        if ((a0 < -40 && a1 < -40) || (a0 > w + 40 && a1 > w + 40) || (b0 < -40 && b1 < -40) || (b0 > h + 40 && b1 > h + 40)) { OK[i] = 0; continue; }
        OK[i] = 1; PX0[i] = a0; PY0[i] = b0; PX1[i] = a1; PY1[i] = b1;
      }
      const rC = Math.round(lerp(218, 96, bm)), gC = Math.round(lerp(234, 176, bm)), bC = 255;
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        for (let i = bStart[b], st = b === 0 ? (qual === 2 ? 1 : qual === 1 ? 2 : 4) : 1; i < bStart[b + 1]; i += st) if (OK[i]) { ctx.moveTo(PX0[i], PY0[i]); ctx.lineTo(PX1[i], PY1[i]); }
        ctx.strokeStyle = `rgba(${rC},${gC},${bC},${A[b] * appear * (.92 + .08 * Math.sin(t * 2 + b))})`;
        ctx.lineWidth = [.7, 1.1, 1.7][b] * lw; ctx.lineCap = 'round'; ctx.stroke();
      }
      /* làn sóng sáng chạy từ gốc lên ngọn */
      const swp = sm(5.5, 7, t);
      if (swp > 0 && qual > 0) {
        const sy = -H + (((t - 5) * .55) % 1.9) * 2 * H;
        ctx.beginPath();
        for (let i = 0; i < NS; i++) if (OK[i] && Math.abs((SY0[i] + SY1[i]) * .5 - sy) < .16) { ctx.moveTo(PX0[i], PY0[i]); ctx.lineTo(PX1[i], PY1[i]); }
        ctx.strokeStyle = `rgba(255,255,255,${.8 * swp * appear})`; ctx.lineWidth = 1.5 * lw; ctx.stroke();
      }
      /* hạt lấp lánh trên đầu kim, trông như tuyết đọng */
      const gcol = bm > .5 ? SP.c : SP.w;
      for (let gi = 0, gs = qual === 2 ? 1 : qual === 1 ? 2 : 3; gi < glit.length; gi += gs) {
        const g = glit[gi], q = P(g.p[0], g.p[1], g.p[2]); if (!q) continue;
        const a = Math.pow(.5 + .5 * Math.sin(t * g.sp + g.tw), 2), sz = g.s * q.k * .014 * (1 + a);
        if (sz < .5) continue;
        ctx.globalAlpha = (.25 + .65 * a) * appear * (q.zr > 0 ? .55 : 1); ctx.drawImage(gcol, q.x - sz, q.y - sz, sz * 2, sz * 2);
      }
      /* quả châu */
      ctx.globalCompositeOperation = 'source-over';
      const oq = [];
      for (const o of orn) { const q = P(o.p[0], o.p[1], o.p[2]); if (q) oq.push([q, o]); }
      oq.sort((a, b) => b[0].zc - a[0].zc);
      for (const [q, o] of oq) {
        const r = o.r * q.k; if (r < 1.5) continue;
        ctx.globalAlpha = appear * (q.zr > .1 ? .4 : 1); ctx.drawImage(BALL[o.kind], q.x - r, q.y - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const [q, o] of oq) {
        if (o.kind !== 0 || q.zr > .1) continue;
        const r = o.r * q.k, pu = Math.pow(Math.max(0, Math.sin(t * 2.2 + o.tw)), 8);
        if (r < 3 || pu < .05) continue;
        const L = r * 2.8, cy2 = q.y - r * .3;
        ctx.globalAlpha = pu * appear; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(q.x - L, cy2); ctx.lineTo(q.x + L, cy2); ctx.moveTo(q.x, cy2 - L); ctx.lineTo(q.x, cy2 + L); ctx.stroke();
      }
      /* dải sáng xoắn ốc */
      const ra = sm(3.2, 5, t);
      if (ra > 0) {
        const N = small ? 380 : 560;
        for (let j = 0; j < N; j++) {
          const s = j / N, ang = s * 6.283 * 6 + t * .55, r = R0 * (1 - s * .94) * .96 + .1, wob = Math.sin(s * 40 + t * 2) * .012;
          const q = P((r + wob) * Math.cos(ang), -H + 2 * H * s * .985 + wob, (r + wob) * Math.sin(ang)); if (!q) continue;
          const pulse = Math.pow(Math.max(0, Math.sin(s * 14 - t * 2.4)), 2), sz = q.k * (.016 + .034 * pulse);
          ctx.globalAlpha = (.3 + .7 * pulse) * ra * (q.zr > .15 ? .6 : 1); ctx.drawImage(SP.w, q.x - sz / 2, q.y - sz / 2, sz, sz);
          ctx.globalAlpha *= .6; ctx.drawImage(SP.c, q.x - sz, q.y - sz, sz * 2, sz * 2);
        }
      }
      /* tia lửa vàng bay lên quanh cây và sóng sáng lan trên mặt tuyết */
      if (qual > 0 && t > 3.4) {
        const sa = sm(3.4, 5, t) * appear;
        for (let k = 0; k < sparks.length; k++) {
          const sp = sparks[k], s = (sp.s0 + t * sp.v) % 1, rad = R0 * (1 - s * .94) * (.25 + .8 * sp.r) + .05, an = sp.a + t * sp.w;
          const q = P(rad * Math.cos(an), -H + 2 * H * s, rad * Math.sin(an)); if (!q) continue;
          const sz = q.k * sp.z * (.6 + .4 * Math.sin(t * 6 + k)); if (sz < .6) continue;
          ctx.globalAlpha = Math.sin(s * 3.1416) * .9 * sa * (q.zr > .1 ? .5 : 1); ctx.drawImage(sp.g ? SP.c : SP.w, q.x - sz, q.y - sz, sz * 2, sz * 2);
        }
        const rg = sm(6, 8, t);
        if (rg > 0) for (let k = 0; k < 2; k++) {
          const ph = (t * .3 + k * .5) % 1, rr = R0 * (.3 + ph * 1.5);
          for (let j = 0; j < 64; j++) {
            const an = j / 64 * 6.283, q = P(rr * Math.cos(an), -H + .01, rr * Math.sin(an)); if (!q) continue;
            const sz = q.k * .012; ctx.globalAlpha = (1 - ph) * .55 * rg * appear; ctx.drawImage(SP.c, q.x - sz, q.y - sz, sz * 2, sz * 2);
          }
        }
      }
      /* quầng sáng dưới gốc */
      const gp = P(0, -H, 0);
      if (gp) {
        const gw = focal / cam * 1.1, gg = ctx.createRadialGradient(gp.x, gp.y, 0, gp.x, gp.y, gw);
        gg.addColorStop(0, 'rgba(110,180,255,.28)'); gg.addColorStop(1, 'rgba(110,180,255,0)');
        ctx.save(); ctx.translate(gp.x, gp.y); ctx.scale(1, .22); ctx.translate(-gp.x, -gp.y);
        ctx.globalAlpha = appear * sm(6, 9, t); ctx.fillStyle = gg; ctx.fillRect(gp.x - gw, gp.y - gw, gw * 2, gw * 2); ctx.restore();
      }
      /* ngôi sao đỉnh cây */
      const sta = sm(3.6, 5.4, t);
      if (star && sta > 0) {
        const pl = 1 + .1 * Math.sin(t * 3), big = star.k * (.3 + .7 * burst) * pl * (small ? 1.2 : 1);
        ctx.globalAlpha = sta * (.5 + .5 * burst + .25 * sm(10, 12, t)); ctx.drawImage(SP.w, star.x - big, star.y - big, big * 2, big * 2);
        if (burst > .02) {                                   /* tia sáng tỏa của vụ nổ */
          ctx.globalAlpha = burst * .15; ctx.fillStyle = '#cfe8ff';
          for (let i = 0; i < 14; i++) {
            const a = i / 14 * 6.283 + t * .12, L = Math.max(w, h) * (.5 + .25 * Math.sin(i * 2.3 + t));
            ctx.beginPath(); ctx.moveTo(star.x, star.y); ctx.lineTo(star.x + Math.cos(a - .025) * L, star.y + Math.sin(a - .025) * L); ctx.lineTo(star.x + Math.cos(a + .025) * L, star.y + Math.sin(a + .025) * L); ctx.fill();
          }
        }
        ctx.globalAlpha = sta; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = Math.max(1, star.k * .007);
        const Ls = star.k * .2 * pl; ctx.beginPath(); ctx.moveTo(star.x - Ls, star.y); ctx.lineTo(star.x + Ls, star.y); ctx.moveTo(star.x, star.y - Ls); ctx.lineTo(star.x, star.y + Ls); ctx.stroke();
        const R = star.k * .055; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = sta;
        const sg = ctx.createLinearGradient(star.x - R, star.y - R, star.x + R, star.y + R); sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#a9bbd6');
        ctx.fillStyle = sg; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const rr = i % 2 ? R * .46 : R, aa = -1.5708 + i * .6283; ctx.lineTo(star.x + Math.cos(aa) * rr, star.y + Math.sin(aa) * rr); }
        ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'lighter';
        /* chùm sáng chiếu chéo xuống góc trái */
        const shaft = sm(9.4, 11.4, t) * .13;
        if (shaft > .005) {
          const ex = star.x - h * .6, ey = star.y + h * .85, nx = .5;
          const sg2 = ctx.createLinearGradient(star.x, star.y, ex, ey); sg2.addColorStop(0, 'rgba(190,225,255,1)'); sg2.addColorStop(1, 'rgba(190,225,255,0)');
          ctx.globalAlpha = shaft; ctx.fillStyle = sg2; ctx.beginPath(); ctx.moveTo(star.x, star.y); ctx.lineTo(ex - h * .12, ey + h * .03); ctx.lineTo(ex + h * .12, ey - h * .06); ctx.fill();
        }
      }
    }

    /* bokeh trước ống kính và tuyết */
    for (const b of bokeh) {
      b.y -= b.v * .016; if (b.y < -.1) b.y = 1.1;
      const r = b.r * Math.min(w, h), x = (b.x + Math.sin(t * .2 + b.ph) * .03) * w;
      ctx.globalAlpha = .06 * appear; ctx.drawImage(SP.c, x - r, b.y * h - r, r * 2, r * 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    const snowA = sm(1, 3, t);
    for (const f of flakes) {
      f.y += f.v * .016; f.x += Math.sin(t * .7 + f.ph) * .0004;
      if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      ctx.globalAlpha = (.35 + f.r / 4) * snowA; ctx.beginPath(); ctx.arc(f.x * w, f.y * h, f.r, 0, 6.283); ctx.fill();
    }

    /* chữ chấm: NOEL, tên người nhận */
    ctx.globalCompositeOperation = 'lighter';
    drawText('NOEL', 2.4, 7.6, t, h * .46, .95);
    if (S.name) drawText(S.name, 7.8, 10.4, t, h * .36, .98);
    if (t > 10.5 && qual > 0) {
      if (Math.random() < .012 && meteors.length < 2) meteors.push({ x: rnd(.3, 1) * w, y: rnd(0, .35) * h, vx: -rnd(380, 560), vy: rnd(160, 260), l: 0 });
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i]; m.x += m.vx * .016; m.y += m.vy * .016; m.l += .016;
        const tx = m.x - m.vx * .14, ty = m.y - m.vy * .14, mg = ctx.createLinearGradient(m.x, m.y, tx, ty);
        mg.addColorStop(0, 'rgba(255,255,255,.95)'); mg.addColorStop(1, 'rgba(160,210,255,0)');
        ctx.globalAlpha = Math.min(1, m.l * 3) * (1 - sm(.9, 1.2, m.l)); ctx.strokeStyle = mg; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
        if (m.l > 1.2) meteors.splice(i, 1);
      }
    }
    /* bloom: thu nhỏ rồi phóng lại để tạo quầng sáng mềm quanh mọi điểm sáng */
    if (qual > 0 && b1) {
      b1c.globalCompositeOperation = 'copy'; b1c.drawImage(canvas, 0, 0, b1.width, b1.height);
      b2c.globalCompositeOperation = 'copy'; b2c.drawImage(b1, 0, 0, b2.width, b2.height);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
      const bl2 = .55 * (1 - burst * .6);
      ctx.globalAlpha = bl2 * .8; ctx.drawImage(b1, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = bl2; ctx.drawImage(b2, 0, 0, canvas.width, canvas.height); ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (t >= TOTAL) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }
  function finish() { if (!run) return; run = false; cancelAnimationFrame(raf); onDone(); }
  return {
    start() {
      size(); capDone = false; run = true; qual = 2; ema = .016; lastNow = 0; fcount = 0; flash.style.opacity = 0;
      const go = () => { if (!run) return; t0 = performance.now(); raf = requestAnimationFrame(frame); };
      (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 80px Montserrat'), new Promise(r => setTimeout(r, 900))]) : Promise.resolve()).then(go, go);
    },
    stop() { run = false; cancelAnimationFrame(raf); Caption.stop(); },
    skip: finish,
    resize() { size(); for (const k in dotCache) delete dotCache[k]; }
  };
}
