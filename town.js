/* =====================================================================
   Cảnh 2: ngôi làng tuyết. Phần nền trời (sao, sao chổi, mây, xe tuần lộc) và
   phần làng vẽ bằng SVG. Làng được dựng lại theo tỉ lệ khung hình nên luôn sắc nét
   và không bị cắt trên điện thoại lẫn laptop.
   ===================================================================== */
const Town = {
  seed: 11,
  rng() { let a = this.seed += 0x6D2B79F5; a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296; },
  r(a, b) { return a + (b - a) * this.rng(); },

  sky() {
    const st = $('#stars'); st.innerHTML = '';
    for (let i = 0; i < 90; i++) {
      const s = document.createElement('i'), z = this.r(1, 2.6);
      s.style.cssText = `left:${this.r(0, 100)}%;top:${this.r(0, 100)}%;width:${z}px;height:${z}px;animation-delay:${this.r(0, 4).toFixed(2)}s;animation-duration:${this.r(2, 5).toFixed(1)}s`;
      st.appendChild(s);
    }
    const cloud = (id, w, h) => `<svg class="cloud ${id}" viewBox="0 0 160 60" width="${w}" height="${h}" aria-hidden="true">
      <defs><linearGradient id="cg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e9f1fb"/><stop offset="1" stop-color="#a9c0e4"/></linearGradient></defs>
      <g fill="url(#cg${id})"><ellipse cx="50" cy="40" rx="42" ry="14"/><ellipse cx="100" cy="38" rx="46" ry="15"/><circle cx="62" cy="28" r="20"/><circle cx="95" cy="24" r="24"/><circle cx="122" cy="34" r="14"/></g>
      <path d="M12 46q70 10 138-4" stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="2"/></svg>`;
    $('#clouds').innerHTML = cloud('a', 150, 56) + cloud('b', 110, 42) + cloud('c', 130, 48);
    $('#sleigh').innerHTML = `<svg viewBox="0 0 130 50" width="120" height="46" aria-hidden="true">
      <g stroke="#5c3d2e" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M16 34l-2 10M22 34l1 10M42 34l-2 10M48 34l1 10"/><path d="M27 18l4-6 3 3M27 18l-3-6M53 18l4-6 3 3M53 18l-3-6"/></g>
      <g fill="#7a533e"><ellipse cx="20" cy="31" rx="9" ry="4.6"/><circle cx="29" cy="24" r="3.6"/><ellipse cx="46" cy="31" rx="9" ry="4.6"/><circle cx="55" cy="24" r="3.6"/></g>
      <circle cx="32" cy="24" r="1.3" fill="#e23f3f"/><circle cx="58" cy="24" r="1.3" fill="#e23f3f"/>
      <path d="M30 30Q56 26 76 33" stroke="#f5d27a" stroke-width="1.2" fill="none"/>
      <path d="M72 28h30q8 0 8 8t-10 8H76q-8 0-8-8z" fill="#d8322f"/><path d="M64 46h46q8 0 6-8" stroke="#f0c75e" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="80" cy="26" r="7" fill="#8a5a3a"/><rect x="92" y="22" width="12" height="10" rx="3" fill="#d8322f"/>
      <circle cx="98" cy="17" r="4.3" fill="#ffd9c0"/><path d="M93 17q1-9 9-7l4 3-3 4z" fill="#d8322f"/><circle cx="107" cy="13" r="2" fill="#fff"/></svg>`;
  },

  build() {
    const box = $('.town'), cw = box.clientWidth || innerWidth, ch = box.clientHeight || innerHeight * .55;
    const VH = 220, Y0 = 80, W = Math.max(300, VH * cw / ch), svg = $('#townSvg');
    this.seed = 11; const R = () => this.rng(), r = (a, b) => this.r(a, b);
    svg.setAttribute('viewBox', `0 ${Y0} ${W.toFixed(1)} ${VH}`);
    const dl = () => `class="win" style="animation-delay:${(R() * 3).toFixed(2)}s"`;

    const win = (x, y, w, h) => `<circle ${dl()} cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.max(w, h) * .95}" fill="rgba(255,214,120,.24)"/>
      <path d="M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}Z" fill="#ffe2a0" stroke="#8a6a4a" stroke-width=".7"/>
      <path d="M${x + w / 2} ${y + w / 2}V${y + h}M${x} ${y + h * .6}H${x + w}" stroke="#b78d55" stroke-width=".55"/>`;
    const bulbs = (x1, x2, y, n, dip = 3) => Array.from({ length: n }, (_, i) => {
      const t = n < 2 ? 0 : i / (n - 1), x = x1 + (x2 - x1) * t, yy = y + Math.sin(t * Math.PI) * dip;
      return `<circle ${dl()} cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="1.25" fill="${['#ff7676', '#ffd86b', '#8fd6ff', '#fff'][i % 4]}"/>`;
    }).join('');
    const scallop = (x1, x2, y, rad, fill = '#fff') => { let s = ''; for (let x = x1; x < x2; x += rad * 1.7) s += `<circle cx="${x.toFixed(1)}" cy="${y}" r="${rad}" fill="${fill}"/>`; return s; };

    const house = (x, base, w, h, wall, roof, o = {}) => {
      const top = base - h, pk = top - w * .5, cx = x + w / 2, op = o.op || 1;
      let s = `<g opacity="${op}">`;
      s += `<rect x="${x + w * .66}" y="${pk + 3}" width="${w * .15}" height="${w * .3}" fill="#b98a82"/><rect x="${x + w * .64}" y="${pk + 1}" width="${w * .19}" height="4" rx="2" fill="#fff"/>`;
      if (op === 1 && R() < .75) for (let i = 0; i < 3; i++) s += `<circle class="smoke" style="animation-delay:${i * 1.4}s" cx="${x + w * .735}" cy="${pk - 1}" r="2.6"/>`;
      s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x}" y="${top}" width="${w}" height="${h}" fill="url(#gShade)"/><rect x="${x}" y="${base - 4}" width="${w}" height="4" fill="rgba(90,110,160,.25)"/>`;
      s += `<path d="M${x - 5} ${top + 3}L${cx} ${pk}L${x + w + 5} ${top + 3}Z" fill="${roof}"/>`;
      s += `<path d="M${x - 5} ${top + 3}L${cx} ${pk}L${x + w + 5} ${top + 3}L${x + w + 2} ${top + 8}L${cx} ${pk + w * .26}L${x - 2} ${top + 8}Z" fill="#fff"/>` + scallop(x - 3, x + w + 4, top + 5, 2.3);
      const rows = o.floors || 1, ww = w * .18, wy = top + h * .16;
      s += win(x + w * .14, wy, ww, h * (rows > 1 ? .24 : .3)) + win(x + w * .68, wy, ww, h * (rows > 1 ? .24 : .3));
      if (rows > 1) s += win(x + w * .14, wy + h * .42, ww, h * .24) + win(x + w * .68, wy + h * .42, ww, h * .24);
      if (o.shop) {
        s += `<rect x="${x + w * .1}" y="${base - h * .34}" width="${w * .8}" height="${h * .34}" fill="#ffe7ae"/><circle ${dl()} cx="${cx}" cy="${base - h * .2}" r="${w * .34}" fill="rgba(255,214,120,.22)"/>`;
        for (let i = 0; i < 6; i++) s += `<path d="M${x + w * .06 + i * w * .148} ${base - h * .36}h${w * .074}l${-w * .01} ${h * .08}h${-w * .054}z" fill="${i % 2 ? '#fff' : '#e45a5a'}"/>`;
      } else {
        s += `<path d="M${cx - w * .09} ${base}V${base - h * .24}a${w * .09} ${w * .09} 0 0 1 ${w * .18} 0V${base}Z" fill="#8a5a44"/><circle cx="${cx}" cy="${base - h * .3}" r="${w * .06}" fill="none" stroke="#3f8f5a" stroke-width="1.4"/><circle cx="${cx}" cy="${base - h * .36}" r=".9" fill="#e23f3f"/>`;
      }
      s += bulbs(x - 3, x + w + 3, top + 8, Math.max(6, Math.round(w / 6)), 2.2);
      return s + '</g>';
    };

    const tree = (x, base, sc, o = {}) => {
      const body = o.body || ['#7fc3df', '#3f94bd'];
      let s = `<g transform="translate(${x} ${base}) scale(${sc})"><rect x="-4" y="-10" width="8" height="12" fill="#6e5144"/>`;
      const N = o.tiers || 5;
      for (let i = 0; i < N; i++) {
        const b = -8 - i * 21, wd = 36 - i * 5.4, tp = b - 30;
        s += `<path d="M${-wd} ${b}L0 ${tp}L${wd} ${b}Z" fill="url(#gTree)"/>`;
        s += `<path d="M0 ${tp}L${-wd * .55} ${b - 14}Q${-wd * .2} ${b - 18} 0 ${b - 12}Q${wd * .2} ${b - 18} ${wd * .55} ${b - 14}Z" fill="#f6fbff" opacity=".95"/>`;
        s += scallop(-wd + 2, wd, b + 1, wd * .1, '#eef7ff');
        for (let k = 0; k < 4; k++) {
          const lx = r(-wd * .7, wd * .7) * (1 - (b - tp - 8) * 0 ), ly = b - r(4, 24);
          const bl = R() < .35;
          s += bl ? `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.2" fill="#f2c14e" stroke="#fff3c4" stroke-width=".5"/>` : `<circle ${dl()} cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="1.3" fill="${['#ffe07b', '#8fd6ff', '#fff'][k % 3]}"/>`;
        }
      }
      const ty = -8 - (N - 1) * 21 - 32;
      s += `<circle cx="0" cy="${ty}" r="11" fill="rgba(255,232,150,.4)" ${dl()}/><path d="M0 ${ty - 8}l2.3 5.4 5.7.5-4.4 3.8 1.4 5.7L0 ${ty + 4}l-5 3.4 1.4-5.7-4.4-3.8 5.7-.5z" fill="#ffe08a"/>`;
      return s + '</g>';
    };

    const lamp = (x, y, sc = 1) => `<g transform="translate(${x} ${y}) scale(${sc})"><circle cy="-46" r="15" fill="rgba(255,226,150,.34)" ${dl()}/>
      <path d="M-4 0h8l-1.5-6h-5zM-1.3 -6h2.6V-40h-2.6z" fill="#27324d"/><path d="M-5 -40h10l2 -6h-14z" fill="#27324d"/><path d="M-4.2 -46h8.4l-1 -9h-6.4z" fill="#ffe9a8"/><path d="M-5.5 -55h11l-5.5 -5z" fill="#27324d"/><rect x="-1" y="-36" width="9" height="1.4" fill="#27324d"/></g>`;
    const stall = (x, y) => `<g><rect x="${x}" y="${y - 20}" width="28" height="20" fill="#b97b57"/><rect x="${x + 3}" y="${y - 15}" width="22" height="10" fill="#ffe2a0"/><circle ${dl()} cx="${x + 14}" cy="${y - 10}" r="16" fill="rgba(255,214,120,.2)"/>
      <path d="M${x - 3} ${y - 20}L${x + 2} ${y - 31}H${x + 26}L${x + 31} ${y - 20}Z" fill="#3f9a78"/><path d="M${x - 3} ${y - 20}l5 -11h5l-2 11zM${x + 12} ${y - 20}l1 -11h5l3 11z" fill="#fff"/>${scallop(x - 2, x + 30, y - 31, 2)}</g>`;
    const bench = (x, y) => `<g><rect x="${x}" y="${y - 8}" width="22" height="3" fill="#7a4a3a"/><rect x="${x}" y="${y - 14}" width="22" height="2.4" fill="#7a4a3a"/><path d="M${x + 2} ${y - 6}v6M${x + 20} ${y - 6}v6" stroke="#4a2c22" stroke-width="1.6"/><rect x="${x - 1}" y="${y - 16.4}" width="24" height="2.6" rx="1.3" fill="#fff"/></g>`;
    const person = (x, y, c, sc = 1) => `<g transform="translate(${x} ${y}) scale(${sc})"><circle cy="-11" r="1.9" fill="#f1c6a8"/><rect x="-2" y="-9" width="4" height="6.5" rx="1.6" fill="${c}"/><path d="M-1 -2.5v3M1 -2.5v3" stroke="#3a3a55" stroke-width="1.1"/><rect x="-2" y="-12.6" width="4" height="1.6" rx=".8" fill="#fff"/></g>`;
    const snowman = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})"><ellipse cy="1" rx="14" ry="3" fill="rgba(110,150,210,.3)"/><circle cy="-11" r="12" fill="#fff" stroke="#c4d9f2"/><circle cy="-29" r="8.6" fill="#fff" stroke="#c4d9f2"/>
      <rect x="-9.5" y="-33" width="19" height="6.4" rx="3.2" fill="#3f93de"/><rect x="-8.4" y="-32" width="7.6" height="4.2" rx="2" fill="#bfe5ff"/><rect x=".8" y="-32" width="7.6" height="4.2" rx="2" fill="#bfe5ff"/>
      <path d="M-9 -21q9 6 18 0" stroke="#e23f3f" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M0 -27l9 2.4-9 1.2z" fill="#f08a3c"/><circle cy="-13" r="1.4" fill="#33415c"/><circle cy="-7" r="1.4" fill="#33415c"/></g>`;
    const bridge = (cx, y) => `<g><path d="M${cx - 62} ${y}V${y - 18}H${cx + 62}V${y}Z" fill="#c9d6ea"/><path d="M${cx - 22} ${y}V${y - 8}a22 22 0 0 1 44 0V${y}Z" fill="#7da4d4"/><path d="M${cx - 66} ${y - 18}h132v5h-132z" fill="#e8f0fb"/><rect x="${cx - 66}" y="${y - 21}" width="132" height="4" rx="2" fill="#fff"/>
      ${Array.from({ length: 12 }, (_, i) => `<rect x="${cx - 60 + i * 11}" y="${y - 28}" width="1.6" height="8" fill="#9aaecb"/>`).join('')}<path d="M${cx - 60} ${y - 27}Q${cx} ${y - 18} ${cx + 60} ${y - 27}" stroke="#3f7a52" stroke-width="2" fill="none"/>${bulbs(cx - 58, cx + 58, y - 26, 16, 7)}
      <rect x="${cx - 26}" y="${y - 52}" width="52" height="34" fill="#e5cbb4"/><path d="M${cx - 30} ${y - 52}L${cx} ${y - 72}L${cx + 30} ${y - 52}Z" fill="#9aa8d6"/><path d="M${cx - 30} ${y - 52}L${cx} ${y - 72}L${cx + 30} ${y - 52}L${cx + 26} ${y - 49}L${cx} ${y - 66}L${cx - 26} ${y - 49}Z" fill="#fff"/>${win(cx - 18, y - 46, 10, 16)}${win(cx + 8, y - 46, 10, 16)}${win(cx - 5, y - 46, 10, 16)}</g>`;
    const hills = (op) => {
      let s = `<path d="M0 178Q${W * .14} 150 ${W * .3} 170T${W * .58} 160T${W * .8} 168T${W} 156V300H0Z" fill="#cfdff4" opacity="${op}"/>`;
      for (let x = 10; x < W; x += r(26, 44)) s += house(x, 176 + r(-4, 4), r(14, 22), r(10, 16), '#b7c9e6', '#9fb3dc', { op: .55 });
      for (let x = 20; x < W; x += r(30, 50)) s += tree(x, 178 + r(-3, 3), .26, { tiers: 4 }).replace(/class="win"/g, '');
      return s;
    };
    const fence = (x1, x2, y) => { let s = ''; for (let x = x1; x <= x2; x += 13) s += `<rect x="${x}" y="${y - 14}" width="3" height="16" rx="1" fill="#b6584f"/><rect x="${x - .8}" y="${y - 16}" width="4.6" height="3.4" rx="1.6" fill="#fff"/>`; return s + `<path d="M${x1} ${y - 11}Q${(x1 + x2) / 2} ${y - 2} ${x2} ${y - 11}" stroke="#8a5a44" stroke-width="1.4" fill="none"/>`; };

    const COL = ['#ff7676', '#ffd86b', '#7fd0ff', '#9be58f'];
    const ferris = (cx, cy, Rr) => {
      let t = `<g><path d="M${cx - Rr * .55} ${cy + Rr * 1.3}L${cx} ${cy}L${cx + Rr * .55} ${cy + Rr * 1.3}" stroke="#c9d8ef" stroke-width="2" fill="none"/><g class="wheel" style="transform-origin:${cx}px ${cy}px">`;
      t += `<circle cx="${cx}" cy="${cy}" r="${Rr}" fill="none" stroke="#eaf2ff" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${Rr * .6}" fill="none" stroke="#dbe8fa" stroke-width="1"/>`;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.2832, gx = cx + Math.cos(a) * Rr, gy = cy + Math.sin(a) * Rr;
        t += `<path d="M${cx} ${cy}L${gx.toFixed(1)} ${gy.toFixed(1)}" stroke="#dbe8fa" stroke-width=".8"/>`;
        t += `<g class="gond" style="transform-origin:${gx.toFixed(1)}px ${gy.toFixed(1)}px"><path d="M${gx.toFixed(1)} ${gy.toFixed(1)}v4" stroke="#b8c8e2" stroke-width=".8"/><rect x="${(gx - 3).toFixed(1)}" y="${(gy + 4).toFixed(1)}" width="6" height="5" rx="1.5" fill="${COL[i % 4]}"/><circle ${dl()} cx="${gx.toFixed(1)}" cy="${(gy + 6.5).toFixed(1)}" r="5" fill="rgba(255,220,130,.25)"/></g>`;
      }
      for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832; t += `<circle ${dl()} cx="${(cx + Math.cos(a) * Rr).toFixed(1)}" cy="${(cy + Math.sin(a) * Rr).toFixed(1)}" r=".9" fill="#fff"/>`; }
      return t + `</g><circle cx="${cx}" cy="${cy}" r="2.6" fill="#fff"/></g>`;
    };
    const rink = (cx, y, rx) => `<ellipse cx="${cx}" cy="${y + 2}" rx="${rx * 1.06}" ry="${rx * .2}" fill="rgba(110,150,210,.3)"/><ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${rx * .17}" fill="url(#gIce)" stroke="#fff" stroke-width="1.4"/><path d="M${cx - rx * .5} ${y - 1}h${rx * .35}M${cx + rx * .1} ${y + 2}h${rx * .5}M${cx - rx * .2} ${y + 4}h${rx * .25}" stroke="#fff" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/>`;
    let skN = 0;
    const skater = (cx, y, rx, dur, col, dir, sc = 1) => {
      const id = 'rk' + (skN++), ry = rx * .14;
      return `<path id="${id}" d="M${cx - rx} ${y}a${rx} ${ry} 0 1 ${dir} ${rx * 2} 0a${rx} ${ry} 0 1 ${dir} ${-rx * 2} 0" fill="none"/><g><animateMotion dur="${dur}s" repeatCount="indefinite" rotate="0"><mpath href="#${id}"/></animateMotion>${person(0, 0, col, sc)}</g>`;
    };

    /* bố cục theo chiều rộng thực tế */
    const wide = W > 420, sp = [];
    let g = `<defs>
      <linearGradient id="gGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f9ff"/><stop offset="1" stop-color="#d3e5f8"/></linearGradient>
      <linearGradient id="gTree" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8ee"/><stop offset="1" stop-color="#3f94bd"/></linearGradient>
      <linearGradient id="gShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a78c8" stop-opacity="0"/><stop offset="1" stop-color="#5a78c8" stop-opacity=".3"/></linearGradient>
      <linearGradient id="gFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#e8f1ff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="gIce" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#e6f6ff"/><stop offset="1" stop-color="#9cc8ee"/></radialGradient>
      <radialGradient id="gWarm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>`;
    g += '<g class="p0">';
    g += `<ellipse cx="${W / 2}" cy="188" rx="${W * .6}" ry="26" fill="url(#gWarm)"/>`;
    g += hills(.95);
    if (wide) for (let x = W * .3; x < W * .7; x += r(34, 52)) if (Math.abs(x - W / 2) > 62) g += house(x, 192, r(22, 30), r(18, 24), ['#e6d0c4', '#cfe0ea', '#efe0b8'][(R() * 3) | 0], ['#a9bde6', '#c9b0c8'][(R() * 2) | 0], { op: .9 });
    g += ferris(W * (wide ? .22 : .33), 146, wide ? 36 : 28);
    g += bridge(W / 2, 204);
    g += '</g>' + `<rect x="-10" y="176" width="${W + 20}" height="44" fill="url(#gFog)"/>` + '<g class="p1">';
    g += house(-8, 216, 60, 56, '#f0d0b0', '#a9bde6', { floors: 2, shop: true }) + house(46, 212, 44, 40, '#e8bdb6', '#c9b0c8');
    g += house(W - 70, 218, 66, 60, '#efe2b6', '#9ec0d4', { floors: 2, shop: true }) + house(W - 112, 212, 46, 42, '#d8d0e6', '#d8a89a');
    g += `<path d="M-10 214Q${W * .25} 200 ${W * .5} 212T${W + 10} 208V300H-10Z" fill="url(#gGround)"/>`;
    const pal = () => ['#f0d0b0', '#e8bdb6', '#cfe0ea', '#efe2b6', '#d8d0e6'][(R() * 5) | 0], rf = () => ['#a9bde6', '#c9b0c8', '#9ec0d4', '#d8a89a'][(R() * 4) | 0];
    if (wide) {
      for (let x = 104; x < W * .3; x += r(44, 58)) g += house(x, r(206, 214), r(34, 46), r(32, 44), pal(), rf(), { floors: R() < .5 ? 2 : 1, shop: R() < .35 });
      for (let x = W * .7; x < W - 120; x += r(44, 58)) g += house(x, r(206, 214), r(34, 46), r(32, 44), pal(), rf(), { floors: R() < .5 ? 2 : 1, shop: R() < .35 });
    }
    g += tree(W - 36, 236, 1.5);
    if (wide) g += tree(W * .3 + 4, 224, 1) + tree(W * .7 - 8, 224, .9);
    g += stall(W * .27, 224) + stall(W * .66, 226);
    g += `<ellipse cx="${W / 2}" cy="226" rx="${W * .26}" ry="7" fill="rgba(160,200,235,.3)"/>`;
    const rkx = W / 2, rky = 231, rkr = Math.min(74, W * .2);
    g += rink(rkx, rky, rkr);
    g += skater(rkx, rky, rkr * .82, 9, '#e45a5a', 1, 1.1) + skater(rkx, rky, rkr * .55, 6.5, '#3f93de', 0, 1) + skater(rkx, rky + 1, rkr * .7, 11, '#f0b84a', 1, 1.05);
    g += person(W * .36, 228, '#e07a5a', 1) + person(W * .64, 230, '#7a5fc0', .95);
    g += `<path d="M${W * .58} 236h14M${W * .58 + 3} 238h12" stroke="#a9524e" stroke-width="2" stroke-linecap="round"/>` + person(W * .6, 235, '#2f9a7a', .9);
    g += '</g><g class="p2">';
    g += `<path d="M-10 240Q${W * .3} 226 ${W * .55} 238T${W + 10} 232V300H-10Z" fill="#fff"/>`;
    g += lamp(W * .24, 244, 1) + lamp(W * .5, 236, .9) + lamp(W * .78, 246, 1.05) + lamp(W * .94, 256, 1.1);
    g += bench(W * .34, 250) + bench(W * .66, 254) + fence(W * .74, W - 6, 262);
    g += `<path d="M-10 264Q${W * .3} 250 ${W * .6} 262T${W + 10} 258V300H-10Z" fill="#f7fbff"/><path d="M-10 262Q${W * .3} 250 ${W * .6} 262T${W + 10} 258" stroke="rgba(120,160,215,.3)" stroke-width="3" fill="none"/>`;
    g += snowman(Math.min(46, W * .1), 284, 1.1) + snowman(W - 30, 290, .8) + (wide ? tree(16, 276, 1.2) : '');
    for (let i = 0; i < 40; i++) g += `<path ${dl()} d="M${r(0, W).toFixed(1)} ${r(215, 296).toFixed(1)}h2.6M${(0).toFixed(0)} 0" stroke="#fff" stroke-width=".9" opacity=".9"/>`;
    g += '</g>';
    svg.innerHTML = g;
  },
  init() { this.sky(); this.build(); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => this.build(), 160); }); }
};


/* =====================================================================
   Pháo hoa nhỏ trên bầu trời làng tuyết (vẽ phía sau ngôi làng)
   ===================================================================== */
function Fireworks(canvas) {
  const ctx = canvas.getContext('2d');
  const COLS = ['255,214,120', '255,255,255', '255,150,190', '130,220,255', '170,255,200'];
  let w = 0, h = 0, dpr = 1, run = false, raf = 0, last = 0, next = 0, parts = [], rockets = [];
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burst(x, y) {
    const col = COLS[(Math.random() * COLS.length) | 0], n = 60 + ((Math.random() * 30) | 0), sp = rnd(70, 125);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n * (ring ? .5 : 1); i++) {
      const a = i / (n * (ring ? .5 : 1)) * 6.283 + rnd(-.05, .05), v = sp * rnd(.55, 1) * (ring ? .55 : 1);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, life: rnd(1.1, 1.8), col: ring ? '255,255,255' : col, s: rnd(1, 2.1) });
    }
  }
  function frame(now) {
    if (!run) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    if (now > next) { rockets.push({ x: rnd(.15, .85) * w, y: h, ty: rnd(.12, .5) * h, vy: -rnd(260, 340) }); next = now + rnd(2800, 5200); }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.y += r.vy * dt;
      ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.fillRect(r.x - 1, r.y, 2, 6);
      if (r.y <= r.ty) { burst(r.x, r.y); rockets.splice(i, 1); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.l += dt; if (p.l > p.life) { parts.splice(i, 1); continue; }
      p.vy += 55 * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = 1 - p.l / p.life; ctx.fillStyle = `rgba(${p.col},${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (.4 + a * .6), 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    start() { if (run || reduceMotion) return; size(); parts = []; rockets = []; run = true; last = performance.now(); next = last + 1800; raf = requestAnimationFrame(frame); },
    stop() { run = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, w, h); },
    resize: size
  };
}
