/* ===== js/util.js ===== */
/* Folha — utilidades compartilhadas: matemática, cor, ruído, DOM, animação. */
(function () {
  const F = window.Folha = {};
  F.PW = 1600; F.PH = 1200;                       // tamanho lógico de uma página (folha dupla 4:3)

  /* ---------- matemática ---------- */
  const U = F.u = {};
  U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (a, b, v) => { v = U.clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  U.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  U.seed = () => Math.random() * 4294967295 >>> 0;
  U.r2 = v => Math.round(v * 100) / 100;

  /* matrizes 2D [a b c d e f], como no Canvas */
  const M = F.m = {
    id: () => [1, 0, 0, 1, 0, 0],
    mul: (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]],
    inv: m => { const d = m[0] * m[3] - m[1] * m[2] || 1e-9; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; },
    ap: (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
    sc: m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1e-3,
    tr: (x, y) => [1, 0, 0, 1, x, y],
    about: (cx, cy, sx, sy, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return M.mul(M.tr(cx, cy), M.mul([c, s, -s, c, 0, 0], M.mul([sx, 0, 0, sy, 0, 0], M.tr(-cx, -cy)))); },
    poly: (m, a) => { const o = new Array(a.length); for (let i = 0; i < a.length; i += 2) { o[i] = m[0] * a[i] + m[2] * a[i + 1] + m[4]; o[i + 1] = m[1] * a[i] + m[3] * a[i + 1] + m[5]; } return o; }
  };
  /* caixas {x,y,w,h} */
  F.box = {
    of: (a, st = 2, pad = 0) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < a.length; i += st) { const x = a[i], y = a[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad }; },
    uni: (a, b) => { if (!a) return b; if (!b) return a; const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; },
    cut: (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; },
    hit: (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h,
    has: (a, x, y) => x >= a.x && y >= a.y && x <= a.x + a.w && y <= a.y + a.h,
    pts: b => [b.x, b.y, b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.x, b.y + b.h]
  };
  U.inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; } return c; };
  U.segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l ? U.clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };

  /* ---------- cor ---------- */
  const C = F.col = {
    rgb: h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; },
    hex: (r, g, b) => '#' + [r, g, b].map(v => U.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''),
    mix: (a, b, t) => { a = C.rgb(a); b = C.rgb(b); return C.hex(U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t)); },
    // mistura subtrativa aproximada (média geométrica), mais próxima de tinta que a média RGB
    pig: (a, b, t) => { a = C.rgb(a); b = C.rgb(b); return C.hex(...[0, 1, 2].map(i => Math.pow(a[i] + 6, 1 - t) * Math.pow(b[i] + 6, t) - 6)); },
    hsv: h => { let [r, g, b] = C.rgb(h).map(v => v / 255); const x = Math.max(r, g, b), d = x - Math.min(r, g, b); let t = 0; if (d) t = x === r ? (g - b) / d % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(t * 60 + 360) % 360, x ? d / x : 0, x]; },
    fromHsv: (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return C.hex(f(5) * 255, f(3) * 255, f(1) * 255); },
    lum: h => { const [r, g, b] = C.rgb(h); return (r * .3 + g * .59 + b * .11) / 255; },
    a: (h, a) => { const [r, g, b] = C.rgb(h); return `rgba(${r},${g},${b},${a})`; }
  };

  /* ---------- ruído em azulejo 512², equalizado (distribuição uniforme) ---------- */
  const N = 512;
  function tile(octs, seed, white) {
    const rnd = U.rng(seed), out = new Float32Array(N * N);
    for (const [f, amp] of octs) {
      const L = new Float32Array(f * f).map(() => rnd()), st = f / N;
      for (let y = 0; y < N; y++) {
        const fy = y * st, y0 = fy | 0, y1 = (y0 + 1) % f; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < N; x++) {
          const fx = x * st, x0 = fx | 0, x1 = (x0 + 1) % f; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
          const a = L[y0 * f + x0], b = L[y0 * f + x1], c = L[y1 * f + x0], d = L[y1 * f + x1];
          out[y * N + x] += amp * (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty);
        }
      }
    }
    if (white) for (let i = 0; i < out.length; i++) out[i] += rnd() * white;
    let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const H = new Uint32Array(4096), k = 4095 / (hi - lo); for (const v of out) H[(v - lo) * k | 0]++;
    let acc = 0; const T = new Float32Array(4096); for (let i = 0; i < 4096; i++) { acc += H[i]; T[i] = acc / out.length; }
    for (let i = 0; i < out.length; i++) out[i] = T[(out[i] - lo) * k | 0];
    return out;
  }
  F.tooth = tile([[128, .5], [200, .45], [256, .5]], 11, .28);
  F.cloud = tile([[8, .5], [16, .3], [32, .16], [64, .09]], 29, 0);
  F.samp = (T, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, a = x0 & 511, b = (x0 + 1) & 511, c = (y0 & 511) << 9, d = ((y0 + 1) & 511) << 9; const p = T[c + a], q = T[c + b], r = T[d + a], s = T[d + b]; return p + (q - p) * fx + (r - p + (p - q - r + s) * fx) * fy; };

  /* ---------- canvas ---------- */
  F.cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  F.toBlob = (c, type = 'image/png', q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('toBlob')), type, q));
  F.loadImg = async blob => { if (window.createImageBitmap) try { return await createImageBitmap(blob); } catch (e) { } const u = URL.createObjectURL(blob); try { const im = new Image(); im.src = u; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(u), 4000); } };

  /* ---------- DOM ---------- */
  F.$ = (s, r = document) => r.querySelector(s);
  F.el = (tag, at, ...ch) => {
    const e = document.createElement(tag);
    for (const k in at || {}) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v); }
    for (const c of ch.flat()) if (c != null && c !== false) e.append(c);
    return e;
  };
  const I = {
    cloud: 'M7 18.500a4.500 4.500 0 01-.6-8.960 6 6 0 0111.500 1.460A3.800 3.800 0 0117.500 18.500z', cloudoff: 'M7 18.500a4.500 4.500 0 01-.6-8.960M9 6.600a6 6 0 018.900 4.400 3.800 3.800 0 012.300 6.200M17 18.500H7M3.500 3.500l17 17', sync: 'M4.500 12a7.500 7.500 0 0112.900-5.200L20 9.300M20 4.500v4.800h-4.800M19.500 12a7.500 7.500 0 01-12.900 5.200L4 14.700M4 19.500v-4.800h4.800', warn: 'M12 4L21 19.500H3zM12 10v4.500M12 17.200h.01',
    x: 'M5 5l14 14M19 5L5 19', plus: 'M12 4v16M4 12h16', trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
    dots: 'M5 12h.01M12 12h.01M19 12h.01', share: 'M12 15V3M7.5 7.5L12 3l4.500 4.500M5 13v7h14v-7', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3', redo: 'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 000 11h3',
    search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21', menu: 'M4 7h16M4 12h16M4 17h16', tune: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.800v4.400M9 13.800v4.400',
    sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18.200 6.300a8 8 0 010 11.400',
    star: 'M12 3.500l2.600 5.600 6 .7-4.500 4.100 1.200 6L12 16.900 6.700 19.900l1.200-6L3.400 9.800l6-.7z', copy: 'M9 7.500h10.500v13H9zM6 16.500H4.500v-13H15V5M12 12h4.500M12 16h4.500', row: 'M3 7h3v10H3zM8.500 5h7v14h-7zM18 7h3v10h-3z', grid: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
    shelf: 'M4 4v15M8 4v15M12 4v15M15.500 5l4 13.500M3 21h18', book: 'M12 6.500C9.500 4.500 6 4.500 3.500 5.500v13c2.500-1 6-1 8.500 1 2.500-2 6-2 8.500-1v-13c-2.500-1-6-1-8.500 1zM12 6.500v13', pen: 'M4 20l1-5L16 4l4 4L9 19z', pick: 'M4 20l1-4 8-8 3 3-8 8zM12 6l6 6M14.500 7.500l3-3a2 2 0 013 3l-3 3',
    lasso: 'M12 3.500c5 0 8.800 2.600 8.800 6s-3.800 6-8.800 6-8.800-2.600-8.800-6 3.800-6 8.800-6zM7.200 14.600c-2.600.6-2.700 3.800-.2 3.900 2.200.1 2.700-2.200.9-3.600M8.200 18c.3 1.600-.8 2.900-2.700 2.900', rect: 'M3.500 7.500v-3h3.500M17 4.500h3.500v3M20.500 16.500v3H17M7 19.500H3.500v-3M10.500 4.500h3M10.500 19.500h3M3.500 10.700v2.600M20.500 10.700v2.600',
    multi: 'M20.500 12.500a8 8 0 11-5-8.200M8.500 11.500l3.200 3.200 8.300-8.900', group: 'M3 9V5.500A2.500 2.500 0 015.500 3H9M15 3h3.500A2.500 2.500 0 0121 5.500V9M21 15v3.500a2.500 2.500 0 01-2.500 2.500H15M9 21H5.500A2.500 2.500 0 013 18.500V15M7 11.500h5v5H7zM17.500 9a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', ungroup: 'M3.500 12.500h7.500v7.500H3.500zM20.500 7.500a4 4 0 11-8 0 4 4 0 018 0zM4 4l4.500 4.500M20 20l-4.500-4.500',
    dup: 'M3.500 6.500a3 3 0 013-3h5.500a3 3 0 013 3V12a3 3 0 01-3 3H6.500a3 3 0 01-3-3zM9.250 6.500v5.500M6.500 9.250h5.500M18.500 9.500a3 3 0 012 2.800v5.200a3 3 0 01-3 3h-5.200a3 3 0 01-2.800-2',
    calm: 'M2.500 15.500c3.200-9.500 6.300-9.500 9.500-3.500s6.300 6 9.500-3.500',
    dim: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM12 3.500v17M12 8h7.300M12 12h8.500M12 16h7.300',
    layers: 'M12 3.500l8.500 4.500-8.500 4.500L3.500 8zM3.500 12.300l8.500 4.500 8.500-4.500M3.500 16.500L12 21l8.500-4.500', eye: 'M2.500 12c2.300-4.300 5.500-6.500 9.500-6.500s7.200 2.200 9.500 6.500c-2.300 4.300-5.500 6.500-9.500 6.500S4.800 16.300 2.500 12zM15 12a3 3 0 11-6 0 3 3 0 016 0z', eyeoff: 'M4 4l16 16M9.500 5.800A9.500 9.500 0 0112 5.500c4 0 7.200 2.200 9.500 6.500a15 15 0 01-3 3.900M15 17.900a9 9 0 01-3 .6c-4 0-7.200-2.200-9.500-6.500a15 15 0 013.500-4.300', grip: 'M5 9.500h14M5 14.500h14', merge: 'M5 4l7 6 7-6M12 10v10M8.500 16.500L12 20l3.500-3.500',
    align: 'M12 3.500v3M12 10.500v3M12 17.500v3M5.500 6.500h13v4h-13zM8 13.500h8v4H8z', alL: 'M4 3.500v17M8 6.500h11v4H8zM8 13.500h7v4H8z', alC: 'M12 3.500v3M12 10.500v3M12 17.500v3M5.500 6.500h13v4h-13zM8 13.500h8v4H8z', alR: 'M20 3.500v17M5 6.500h11v4H5zM9 13.500h7v4H9z', alT: 'M3.500 4h17M6.500 8v11h4V8zM13.500 8v7h4V8z', alM: 'M3.500 12h3M10.500 12h3M17.500 12h3M6.500 5.500v13h4v-13zM13.500 8v8h4V8z', alB: 'M3.500 20h17M6.500 5v11h4V5zM13.500 9v7h4V9z',
    dsH: 'M3.500 4v16M20.500 4v16M9.500 7h5v10h-5z', dsV: 'M4 3.500h16M4 20.500h16M7 9.500h10v5H7z', szW: 'M4 5v14M20 5v14M7.500 12h9M10 9.500L7.500 12l2.500 2.500M14 9.500l2.500 2.500-2.500 2.500', szH: 'M5 4h14M5 20h14M12 7.500v9M9.500 10L12 7.500l2.500 2.500M9.500 14l2.500 2.500 2.500-2.500', szB: 'M4 5h6.500v14H4zM13.500 5H20v14h-6.500z',
    txL: 'M4 5.500h16M4 10h10M4 14.500h14M4 19h8', txC: 'M4 5.500h16M7 10h10M5 14.500h14M8 19h8', txR: 'M4 5.500h16M10 10h10M6 14.500h14M12 19h8', txJ: 'M4 5.500h16M4 10h16M4 14.500h16M4 19h9',
    join: 'M9.300 4.900a7.500 7.500 0 105.400 0M9.300 4.900h.01M14.700 4.900h.01M10.800 4.900h2.400',
    front: 'M12 11V3M8.800 6L12 2.800 15.200 6M4 15.200l8-4 8 4-8 4zM4 18.200l8 4 8-4', back: 'M4 5.800l8-4 8 4-8 4zM4 9l8 4 8-4M12 14.500v7M8.800 18.500l3.200 3.200 3.200-3.200', flip: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z', crop: 'M7 2v15h15M2 7h15v15', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', arrow: 'M4 12h16M14 6l6 6-6 6', bucket: 'M11 3L3.500 10.500l7 7L18 10zM11 3l2 2M20 14c1.500 2 2 3 2 4a2 2 0 01-4 0c0-1 .5-2 2-4z', lock: 'M7.500 11V8a4.500 4.500 0 019 0v3M5.500 11h13v9.200h-13z', unlock: 'M7.500 11V8a4.500 4.500 0 018.700-1.500M5.500 11h13v9.200h-13z', paper: 'M6.500 3.800h7.800l3.700 3.700v12.700H6.500zM14 4v4h4M9.500 12.500h5M9.500 16h5', paste: 'M8.500 4.500H5.500v16h13v-16h-3M8.500 3h7v4h-7zM12 10.500v6.500M9.300 14.500l2.700 2.700 2.700-2.700', check: 'M5 12.500l4.500 4.500L19 7', page: 'M6 3h8l4 4v14H6zM14 3v4h4', clock: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM12 7.500V12l3 2', brush: 'M20 4c-5 2-9 6-10.500 9.500l2 2C15 14 18.500 9.500 20 4zM8.500 14.500c-2.500.3-2.500 3.500-5 4.500 3 1.500 7 .5 7-2.500z', eyeoff: 'M4 4l16 16M9.500 5.800A9.800 9.800 0 0112 5.500c5 0 8 4 9 6.500a13 13 0 01-2.600 3.600M6 7.500A13 13 0 003 12c1 2.500 4 6.500 9 6.500 1.500 0 2.800-.3 4-.9', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', help: 'M9 9a3 3 0 116 .3c0 2-3 2.200-3 4.200M12 17.500h.01'
  };
  F.ico = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${n === 'dots' ? 3 : 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
  F.btn = (icon, label, fn, cls = '') => F.el('button', { class: 'ib ' + cls, type: 'button', 'aria-label': label, title: label, html: F.ico(icon), onclick: fn });

  F.light = matchMedia('(pointer: coarse)').matches;                 // aparelhos de toque: orçamento de memória menor (limite do Safari móvel)

  /* ---------- animação ---------- */
  F.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  F.ease = { io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, sine: t => .5 - Math.cos(Math.PI * t) / 2, lin: t => t };
  F.tween = (ms, fn, ease = F.ease.io) => new Promise(ok => {
    if (F.calm) ms = Math.min(ms, 1); const t0 = performance.now();
    const f = now => { const t = U.clamp((now - t0) / ms, 0, 1); fn(ease(t), t); t < 1 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f);
  });
  F.wait = ms => new Promise(r => setTimeout(r, ms));
  F.debounce = (fn, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; fn(...a); }, ms); }; g.flush = (...a) => { if (t) { clearTimeout(t); t = 0; return fn(...a); } }; g.cancel = () => { clearTimeout(t); t = 0; }; return g; };

  /* painel que se fecha ao ser puxado para baixo pela alça */
  F.dragClose = (grab, box, close) => { let y = null; grab.addEventListener('pointerdown', e => { y = e.clientY; grab.setPointerCapture(e.pointerId); box.style.transition = 'none'; }); grab.addEventListener('pointermove', e => { if (y != null) box.style.translate = `0 ${Math.max(0, e.clientY - y)}px`; }); const up = e => { if (y == null) return; const d = e.clientY - y; y = null; box.style.transition = ''; box.style.translate = ''; if (d > 90) close(); }; grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up); };

  /* ---------- formato da tela ----------
     `land`: celular deitado (pouca altura), com instrumentos nas laterais. O tamanho informado logo após o giro costuma estar errado no
     iPhone, por isso é conferido mais de uma vez; o teclado aberto não conta como mudança de tela */
  F.scr = () => { const w = innerWidth, h = innerHeight, land = h < 520 && w > h; return { w, h, land, small: w < 700 && !land, wide: w >= 900 && !land }; };
  let sw = 0, sh = 0; const screen = () => { const s = F.scr(), a = document.activeElement; if (s.w === sw && (s.h === sh || (a && (/INPUT|TEXTAREA/.test(a.tagName) && a.type !== 'range' || a.isContentEditable)))) return; const first = !sw; sw = s.w; sh = s.h; document.body.classList.toggle('land', s.land); document.body.classList.toggle('small', s.small); document.body.classList.toggle('wide', s.wide); scrollTo(0, 0); if (!first) F.emit('screen', s); };
  const again = () => { for (const t of [90, 350, 800]) setTimeout(screen, t); }; addEventListener('resize', again); addEventListener('orientationchange', again); window.visualViewport?.addEventListener('resize', again); addEventListener('focusout', again); screen();

  /* pergunta curta com um campo; fica no alto para o teclado não cobrir */
  F.ask = (title, val, ok) => { const i = F.el('input', { type: 'text', maxlength: '40', class: 'aski', 'aria-label': title }), done = v => { box.remove(); if (v) ok(v); }, box = F.el('div', { id: 'ask', class: 'up', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, F.el('div', null, F.el('h2', null, title), i, F.el('button', { type: 'button', class: 'big', onclick: () => done(i.value.trim()) }, 'Salvar'), F.el('button', { type: 'button', class: 'lk', onclick: () => done() }, 'Cancelar'))); i.value = val; box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') done(); if (e.key === 'Enter') { e.preventDefault(); done(i.value.trim()); } }); box.addEventListener('pointerdown', e => { if (e.target === box) done(); }); document.body.append(box); i.focus({ preventScroll: true }); i.select(); };

  /* aviso curto: fica abaixo dos botões, deixa o toque passar e some sozinho, ou assim que a pessoa continua o que estava fazendo.
     stay (ms) segura o aviso na tela, para o que não pode passar batido: excluir, erro ao salvar, instalar */
  let tt, tn, tAt = 0, tStay = false; const bye = () => { clearTimeout(tt); const t = tn; tn = null; if (!t) return; t.classList.add('bye'); setTimeout(() => t.remove(), 170); };
  F.toast = (msg, act, fn, stay) => {
    clearTimeout(tt); const again = tn?.isConnected && tn.dataset.m === msg; tn?.remove(); document.querySelectorAll('.toast').forEach(x => x.remove());
    const t = tn = F.el('div', { class: 'toast' + (again ? ' same' : ''), role: 'status', 'data-m': msg }, F.el('span', null, msg), act && F.el('button', { type: 'button', onclick: () => { bye(); fn(); } }, act));
    document.body.append(t); tAt = performance.now(); tStay = !!stay; tt = setTimeout(bye, stay || (act ? 3400 : Math.min(2300, 1100 + msg.length * 20)));
  };
  addEventListener('pointerdown', e => { if (tn && !tStay && performance.now() - tAt > 250 && !e.target.closest?.('.toast')) bye(); }, true);
})();
;
/* ===== js/store.js ===== */
/* Folha — armazenamento local (IndexedDB), modelos de dados, exportação e importação. */
(function () {
  const F = window.Folha, U = F.u;
  const DB = F.db = {}; let db = null; const mem = {};
  const STORES = ['books', 'pages', 'thumbs', 'blobs', 'kv'];

  DB.open = () => new Promise(ok => {
    let done = false; const fin = d => { if (!done) { done = true; db = d; ok(!!d); } };
    try {
      const r = indexedDB.open('folha', 1);
      r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => fin(r.result); r.onerror = () => fin(null); r.onblocked = () => fin(null);
      setTimeout(() => fin(null), 6000);
    } catch (e) { fin(null); }
  });
  const run = (store, mode, fn) => new Promise((ok, no) => {
    if (!db) { mem[store] ||= new Map(); return ok(fn(null, mem[store])); }
    const t = db.transaction(store, mode), rq = fn(t.objectStore(store));
    t.oncomplete = () => ok(rq && rq.result); t.onerror = t.onabort = () => no(t.error || new Error('idb'));
  });
  /* imagens são gravadas como bytes: o Safari recusa Blob no IndexedDB em alguns modos. Registros antigos com Blob continuam legíveis. */
  const thaw = r => { if (r && r.buf) { r = { id: r.id, blob: new Blob([r.buf], { type: r.type }), tn: r.tn }; } return r; };
  DB.get = (s, id) => run(s, 'readonly', (o, m) => m ? m.get(id) : o.get(id)).then(thaw);
  DB.all = s => run(s, 'readonly', (o, m) => m ? [...m.values()] : o.getAll()).then(a => a.map(thaw));
  DB.put = async (s, v) => { if (v.blob instanceof Blob && (s === 'thumbs' || s === 'blobs')) v = { id: v.id, type: v.blob.type, buf: await v.blob.arrayBuffer(), ...(v.tn ? { tn: v.tn } : {}) }; return put(s, v); };
  const put = (s, v) => run(s, 'readwrite', (o, m) => { m ? m.set(v.id, v) : o.put(v); }).catch(e => {
    F.toast(e && e.name === 'QuotaExceededError' ? 'Sem espaço no navegador. Exporte um caderno e libere espaço.' : 'Não foi possível salvar agora.', null, null, 6000); throw e;
  });
  DB.del = (s, id) => run(s, 'readwrite', (o, m) => { m ? m.delete(id) : o.delete(id); });
  DB.kv = async (id, v) => v === undefined ? (await DB.get('kv', id))?.v : DB.put('kv', { id, v });
  DB.persistent = () => !!db;

  /* ---------- modelos ---------- */
  F.newPaper = (t = 'branco') => ({ t });
  F.newPage = (bookId, paper) => ({ id: U.uid(), bookId, name: '', fav: false, paper: { ...(paper || F.newPaper()) }, items: [], updated: Date.now() });
  F.newBook = (title, cover) => ({ id: U.uid(), title, cover, pages: [], paper: F.newPaper(), created: Date.now(), opened: Date.now(), last: 0, fav: false });

  const blobs = new Map();                                      // imagens decodificadas em memória
  F.bitmap = async id => { if (blobs.has(id)) return blobs.get(id); const p = DB.get('blobs', id).then(r => r ? F.loadImg(r.blob) : null).catch(() => null); blobs.set(id, p); const b = await p; blobs.set(id, b); return b; };
  F.dropBitmap = id => { if (!F.bitmapNow(id)) blobs.delete(id); };          // a imagem chegou depois de já ter sido procurada
  F.bitmapNow = id => { const b = blobs.get(id); return b && !b.then ? b : null; };
  F.addBlob = async blob => { const id = U.uid(); await DB.put('blobs', { id, blob }); return id; };
  F.blobIds = page => { const s = new Set(); for (const it of page.items) if (it.blob) s.add(it.blob); if (page.paper.img) s.add(page.paper.img); return s; };
  F.readyPage = page => Promise.all([...[...F.blobIds(page)].map(F.bitmap), F.text.ready(page.items)]);

  F.savePage = async (page, thumbCanvas, tn = '') => {             // tn: folha do acabamento com que a miniatura foi feita (F.finish.key)
    page.updated = Date.now(); await DB.put('pages', page);
    if (thumbCanvas) { const blob = await F.toBlob(thumbCanvas, 'image/webp', .9).catch(() => F.toBlob(thumbCanvas)); await DB.put('thumbs', { id: page.id, blob, tn }); F.emit('thumb', page.id); }
  };
  F.clonePage = async (page, bookId) => {
    const p = structuredClone(page); p.id = U.uid(); p.bookId = bookId || page.bookId; p.updated = Date.now(); delete p.hold; await DB.put('pages', p);
    const t = await DB.get('thumbs', page.id); if (t) await DB.put('thumbs', { id: p.id, blob: t.blob, tn: t.tn }); return p;
  };
  F.dropPage = async id => { await DB.del('pages', id); await DB.del('thumbs', id); };

  /* limpeza de imagens que nenhum caderno usa mais (só ao iniciar, quando não há "desfazer" pendente) */
  F.sweep = async () => {
    const used = new Set(); for (const p of await DB.all('pages')) F.blobIds(p).forEach(b => used.add(b));
    for (const b of await DB.all('books')) { if (b.cover.img) used.add(b.cover.img); if (b.paper.img) used.add(b.paper.img); }
    for (const it of (await DB.kv('copiado'))?.l || []) if (it.blob) used.add(it.blob);
    for (const t of await DB.kv('templates') || []) if (t.paper.img) used.add(t.paper.img);
    for (const b of await DB.all('blobs')) if (!used.has(b.id)) await DB.del('blobs', b.id);
  };

  /* ---------- eventos ---------- */
  const L = {}; F.on = (e, f) => (L[e] ||= []).push(f); F.emit = (e, ...a) => (L[e] || []).forEach(f => f(...a));

  /* ---------- salvar arquivo: ponte do Claude, folha de compartilhamento ou download ---------- */
  let dl; const bridge = () => dl ||= (window.claude && window.claude.use ? window.claude.use('downloads') : Promise.resolve(null));
  if (window.claude?.use) bridge();
  F.saveFile = async (name, blob, share) => {
    name = name.replace(/[\\/:*?"<>|#&']+/g, ' ').replace(/\s+/g, ' ').trim();
    if (window.claude?.use) {
      const d = await bridge(); if (!d) return F.toast('Este visualizador não permite salvar arquivos.');
      try { await d.save({ filename: name, data: blob }); F.toast('Arquivo entregue.'); } catch (e) { F.toast(e.code === 'declined' ? 'Salvamento cancelado.' : 'Não foi possível salvar o arquivo aqui.'); }
      return;
    }
    const file = new File([blob], name, { type: blob.type });
    if (share && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = F.el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  F.openFile = (accept, multiple) => new Promise(ok => {
    const i = F.el('input', { type: 'file', accept, style: 'display:none', 'aria-hidden': 'true' }); if (multiple) i.multiple = true;
    i.onchange = () => { ok([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { ok([]); i.remove(); }); document.body.append(i); i.click();
  });

  /* ---------- projeto .json ---------- */
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  const unb64 = s => { const [h, d] = s.split(','), bin = atob(d), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: /data:([^;]*)/.exec(h)[1] }); };
  F.exportBooks = async books => {
    const out = { formato: 'folha', versao: 1, data: new Date().toISOString(), cadernos: [], paginas: [], miniaturas: {}, folhas: {}, arquivos: {} };
    const need = new Set();
    for (const b of books) {
      out.cadernos.push(b); if (b.cover.img) need.add(b.cover.img); if (b.paper.img) need.add(b.paper.img);
      for (const id of b.pages) { const p = await DB.get('pages', id); if (!p) continue; out.paginas.push(p); F.blobIds(p).forEach(x => need.add(x)); const t = await DB.get('thumbs', id); if (t) { out.miniaturas[id] = await b64(t.blob); if (t.tn) out.folhas[id] = t.tn; } }
    }
    for (const id of need) { const r = await DB.get('blobs', id); if (r) out.arquivos[id] = await b64(r.blob); }
    return new Blob([JSON.stringify(out)], { type: 'application/json' });
  };
  F.importBooks = async file => {
    let d; try { d = JSON.parse(await file.text()); } catch (e) { throw new Error('Este arquivo não é um projeto do Folha.'); }
    if (d.formato !== 'folha' || !Array.isArray(d.cadernos) || !Array.isArray(d.paginas)) throw new Error('Este arquivo não é um projeto do Folha.');
    const map = {}, nid = o => map[o] ||= U.uid(), out = [];
    for (const [id, s] of Object.entries(d.arquivos || {})) await DB.put('blobs', { id: nid(id), blob: unb64(s) });
    for (const p of d.paginas) {
      const o = p.id; p.id = nid(o); p.bookId = nid(p.bookId); p.items = (p.items || []).map(it => it.blob ? { ...it, blob: map[it.blob] || it.blob } : it);
      if (p.paper?.img) p.paper.img = map[p.paper.img]; await DB.put('pages', p);
      if (d.miniaturas?.[o]) await DB.put('thumbs', { id: p.id, blob: unb64(d.miniaturas[o]), tn: d.folhas?.[o] });
    }
    for (const b of d.cadernos) {
      const known = new Set(d.paginas.map(p => p.id)); b.id = nid(b.id); b.pages = b.pages.map(nid).filter(x => known.has(x));
      if (b.cover.img) b.cover.img = map[b.cover.img]; if (b.paper?.img) b.paper.img = map[b.paper.img]; b.opened = Date.now(); if (!b.pages.length) continue;
      await DB.put('books', b); out.push(b);
    }
    if (!out.length) throw new Error('O arquivo não contém cadernos.'); return out;
  };

  /* ---------- PDF (um JPEG por página, sem bibliotecas) ---------- */
  F.makePDF = async (title, n, getCanvas, onStep) => {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const w = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (i, f) => { off[i] = len; w(i + ' 0 obj\n'); f(); w('\nendobj\n'); };
    const W = 960, H = 720; w('%PDF-1.4\n%\xE2\xE3\n');
    const hx = 'FEFF' + [...title].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
    obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>'));
    obj(2, () => w(`<</Type/Pages/Count ${n}/Kids[${Array.from({ length: n }, (_, i) => 4 + i * 3 + ' 0 R').join(' ')}]>>`));
    obj(3, () => w(`<</Title<${hx}>/Producer(Folha)>>`));
    for (let i = 0; i < n; i++) {
      onStep && onStep(i); const c = await getCanvas(i), j = new Uint8Array(await (await F.toBlob(c, 'image/jpeg', .93)).arrayBuffer()), k = 4 + i * 3;
      obj(k, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${k + 2} 0 R>>>>/Contents ${k + 1} 0 R>>`));
      const s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`; obj(k + 1, () => w(`<</Length ${s.length}>>stream\n${s}\nendstream`));
      obj(k + 2, () => { w(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`); w(j); w('\nendstream'); });
    }
    const x = len, tot = 4 + n * 3; w(`xref\n0 ${tot}\n0000000000 65535 f \n`); for (let i = 1; i < tot; i++) w(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    w(`trailer\n<</Size ${tot}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
  };
})();
;
/* ===== js/mescla.js ===== */
/* Folha — mescla de versões (CRDT). Cada folha, caderno e a biblioteca viram um "documento" com:
     vv    vetor de versões { aparelho: contador }: tudo o que este estado já viu
     reg   campos simples (nome, papel, capa…)           { campo: { v, d, t } }
     list  coleções com identidade (objetos, camadas, folhas de um caderno…) { nome: { id: { v, c, d, t, k, kd, kt } } }
   d = "marca" da última mudança (aparelho:contador), c = marca de criação, k = posição na ordem, t = hora.
   Dois estados podem ser juntados em qualquer ordem, quantas vezes for, e dão o mesmo resultado. Um objeto que falta num lado só é
   exclusão quando esse lado já tinha visto o objeto; senão é novidade do outro. Por isso uma cópia antiga nunca traz de volta o que foi
   apagado, e uma lista vazia ou incompleta nunca apaga nada.
   O que fica guardado junto do conteúdo é a "sombra": o mesmo desenho, com um resumo (h) no lugar dos valores. */
(function () {
  const F = window.Folha, C = F.mescla = {};

  /* ---------- texto canônico e resumo ---------- */
  const canon = C.canon = v => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
    if (Array.isArray(v)) return typeof v[0] === 'number' ? JSON.stringify(v) : '[' + v.map(canon).join() + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}';
  };
  const imul = Math.imul, cyrb = (s, seed) => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = imul(a ^ c, 2654435761); b = imul(b ^ c, 1597334677); } a = imul(a ^ (a >>> 16), 2246822507) ^ imul(b ^ (b >>> 13), 3266489909); b = imul(b ^ (b >>> 16), 2246822507) ^ imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const sum = C.sum = v => { const s = canon(v); return cyrb(s, 1) + cyrb(s, 2); };

  /* ---------- identidade dos objetos ----------
     Os objetos de uma folha nasceram sem id. O id sai do conteúdo (dois aparelhos com a mesma folha chegam aos mesmos ids) e depois
     acompanha o objeto. Quando um objeto é copiado ou cortado, o primeiro fica com o id e os outros ganham um novo. */
  C.ident = items => {
    const seen = new Set(), late = [];
    for (const it of items) { if (it.id && !seen.has(it.id)) seen.add(it.id); else late.push(it); }
    for (const it of late) { const { id, ...o } = it, h = 'o' + cyrb(canon(o), 7); let n = 0, k = h; while (seen.has(k)) k = h + '.' + (++n); it.id = k; seen.add(k); }
    return late.length;
  };

  /* ---------- marcas ---------- */
  const has = (vv, d) => { const i = d.lastIndexOf(':'); return (vv[d.slice(0, i)] || 0) >= +d.slice(i + 1); };
  C.covers = (a, b) => Object.keys(b).every(k => (a[k] || 0) >= b[k]);                         // a já viu tudo o que b viu
  const join = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return o; };
  const later = (d1, t1, d2, t2) => t1 !== t2 ? t1 > t2 : d1 > d2;                               // desempate igual em todos os aparelhos
  const EPOCH = 1.79e9;                                                                        // o contador acompanha o relógio: um aparelho restaurado de uma cópia antiga não repete marcas

  /* ---------- posições: maior sequência já em ordem fica como está; só o que se moveu ganha posição nova ---------- */
  const before = (a, b) => a.k !== b.k ? a.k < b.k : a.id < b.id;
  const place = seq => {                                                                       // seq: [{ id, k | null }] na ordem desejada → Map id → k das que mudam
    const old = seq.filter(x => x.k != null), tail = [], prev = new Map(), keep = new Set();
    for (const x of old) { let lo = 0, hi = tail.length; while (lo < hi) { const m = lo + hi >> 1; before(tail[m], x) ? lo = m + 1 : hi = m; } prev.set(x, tail[lo - 1]); tail[lo] = x; }
    for (let x = tail[tail.length - 1]; x; x = prev.get(x)) keep.add(x);
    const out = new Map(); let i = 0, L = null; while (i < seq.length) {
      if (keep.has(seq[i])) { L = seq[i++].k; continue; } let j = i; while (j < seq.length && !keep.has(seq[j])) j++;
      const R = j < seq.length ? seq[j].k : null, n = j - i;
      for (let q = 1; q <= n; q++) { const k = L == null && R == null ? q : R == null ? L + q : L == null ? R - (n - q + 1) : L + (R - L) * q / (n + 1); if ((L != null && k <= L) || (R != null && k >= R)) return new Map(seq.map((x, z) => [x.id, z + 1])); out.set(seq[i + q - 1].id, k); }
      i = j;
    } return out;
  };

  /* ---------- registrar o que mudou neste aparelho ----------
     now: { reg: { campo: valor }, list: { nome: [{ id, v, g }] } }, g = grupo de ordem (a camada do objeto). Devolve a sombra nova ou null. */
  C.empty = () => ({ vv: {}, reg: {}, list: {}, log: [] });
  C.stamp = (now, sh, dev, t, who) => {
    const n = Math.max((sh.vv[dev] || 0) + 1, Math.floor(t / 1000 - EPOCH)), d = dev + ':' + n, o = { vv: { ...sh.vv, [dev]: n }, reg: { ...sh.reg }, list: {}, log: sh.log || [] }; let hit = 0;
    for (const k in now.reg) { const v = now.reg[k]; if (v === undefined) continue; const h = sum(v); if (o.reg[k]?.h !== h) { o.reg[k] = { h, d, t }; hit++; } }
    for (const k in o.reg) if (now.reg[k] === undefined && o.reg[k].h !== NONE) { o.reg[k] = { h: NONE, d, t }; hit++; }
    for (const name of new Set([...Object.keys(sh.list), ...Object.keys(now.list)])) {
      const was = sh.list[name] || {}, l = o.list[name] = {}, arr = now.list[name] || [], groups = new Map();
      for (const x of arr) { const p = was[x.id], h = sum(x.v); if (!p) { l[x.id] = { h, c: d, d, t, k: null, kd: d, kt: t }; hit++; } else { l[x.id] = { ...p }; delete l[x.id].w; if (p.h !== h) { Object.assign(l[x.id], { h, d, t }); hit++; } } const g = x.g || ''; groups.has(g) || groups.set(g, []); groups.get(g).push({ id: x.id, k: l[x.id].k }); }
      for (const id in was) if (!l[id]) { if (was[id].w) l[id] = { ...was[id] }; else hit++; }                 // w: ainda não chegou a este aparelho, então não é exclusão
      for (const s of groups.values()) for (const [id, k] of place(s)) if (l[id].k !== k) { const fresh = l[id].k == null; Object.assign(l[id], { k, kd: d, kt: t }); if (!fresh) hit++; }
    }
    if (!hit) return null; o.log = [...o.log, { d, t, q: who }].slice(-30); return o;
  };
  const NONE = '-';

  /* conteúdo + sombra ⇄ estado completo */
  C.full = (now, sh) => {
    const S = { vv: { ...sh.vv }, reg: {}, list: {}, log: sh.log || [] };
    for (const k in sh.reg) { const { h, ...m } = sh.reg[k]; S.reg[k] = { ...m, v: h === NONE ? undefined : now.reg[k] }; }
    for (const name in sh.list) { const vals = new Map((now.list[name] || []).map(x => [x.id, x.v])), l = S.list[name] = {}; for (const id in sh.list[name]) { const { h, w, ...m } = sh.list[name][id]; if (vals.has(id)) l[id] = { ...m, v: vals.get(id) }; else if (w) l[id] = { ...m, v: 0 }; } }
    return S;
  };
  C.shadow = S => { const o = { vv: { ...S.vv }, reg: {}, list: {}, log: S.log || [] }; for (const k in S.reg) { const { v, ...m } = S.reg[k]; o.reg[k] = { ...m, h: v === undefined ? NONE : sum(v) }; } for (const n in S.list) { o.list[n] = {}; for (const id in S.list[n]) { const { v, ...m } = S.list[n][id]; o.list[n][id] = { ...m, h: sum(v) }; } } return o; };
  C.sorted = l => Object.keys(l || {}).map(id => ({ id, ...l[id] })).sort((a, b) => before(a, b) ? -1 : 1);

  /* ---------- juntar dois estados ----------
     quiet: listas e campos em que o mais recente vence sem perguntar; sticky(nome, v): valor que nunca volta atrás.
     clash: o que foi mudado dos dois lados sem um saber do outro { list, id | reg, a, b, gone } */
  C.join = (A, B, { quiet = [], sticky = () => false } = {}) => {
    const S = { vv: join(A.vv, B.vv), reg: {}, list: {}, log: [] }, clash = [];
    const pick = (a, b, dk, tk) => { const sa = has(B.vv, a[dk]), sb = has(A.vv, b[dk]); return sa !== sb ? (sa ? b : a) : later(a[dk], a[tk], b[dk], b[tk]) ? a : b; };
    const both = (a, b) => !has(B.vv, a.d) && !has(A.vv, b.d) && sum(a.v) !== sum(b.v);
    for (const k of new Set([...Object.keys(A.reg), ...Object.keys(B.reg)])) { const a = A.reg[k], b = B.reg[k]; if (!a || !b) { S.reg[k] = a || b; continue; } S.reg[k] = pick(a, b, 'd', 't'); if (a.d !== b.d && !quiet.includes(k) && both(a, b)) clash.push({ reg: k, a: a.v, b: b.v, win: S.reg[k] === a ? 'a' : 'b' }); }
    for (const n of new Set([...Object.keys(A.list), ...Object.keys(B.list)])) {
      const la = A.list[n] || {}, lb = B.list[n] || {}, l = S.list[n] = {}, hush = quiet.includes(n);
      for (const id of new Set([...Object.keys(la), ...Object.keys(lb)])) {
        const a = la[id], b = lb[id];
        if (a && b) { if (sticky(n, a.v) !== sticky(n, b.v)) { l[id] = sticky(n, a.v) ? a : b; continue; } const v = a.d === b.d ? a : pick(a, b, 'd', 't'), p = a.kd === b.kd ? a : pick(a, b, 'kd', 'kt'); if (a.d !== b.d && !hush && both(a, b)) clash.push({ list: n, id, a: a.v, b: b.v, win: v === a ? 'a' : 'b' }); l[id] = { v: v.v, c: v.c, d: v.d, t: v.t, k: p.k, kd: p.kd, kt: p.kt }; continue; }
        const x = a || b, vv = a ? B.vv : A.vv; if (sticky(n, x.v) || !has(vv, x.c)) { l[id] = x; continue; }                // o outro lado nunca viu: é novidade
        if (!hush && !has(vv, x.d)) clash.push({ list: n, id, a: a?.v, b: b?.v, gone: true });                              // apagado num lado, editado no outro: a exclusão vence, a edição fica nas versões
      }
    }
    const seen = new Set(); S.log = [...(A.log || []), ...(B.log || [])].filter(x => !seen.has(x.d) && seen.add(x.d)).sort((p, q) => p.t - q.t || (p.d < q.d ? -1 : 1)).slice(-30);
    return { S, clash, forA: !C.covers(A.vv, B.vv), forB: !C.covers(B.vv, A.vv) };
  };

  /* ---------- folha ---------- */
  const LOCAL_P = new Set(['id', 'bookId', 'items', 'layers', 'updated', 'al']), LOCAL_B = new Set(['id', 'pages', 'opened', 'last', 'ord']);   // o que é só deste aparelho não viaja
  const regs = (o, skip) => { const r = {}; for (const k in o) if (!skip.has(k)) r[k] = o[k]; return r; }, val = (o, id) => ({ id, v: (({ id: _, ...r }) => r)(o) });
  C.page = {
    now: p => { C.ident(p.items); return { reg: regs(p, LOCAL_P), list: { objetos: p.items.map(i => ({ ...val(i, i.id), g: i.ly || 'base' })), camadas: (p.layers?.l || []).map(l => val(l, l.id)), grupos: (p.layers?.g || []).map(g => val(g, g.id)) } }; },
    join: (A, B) => {
      const r = C.join(A, B, { quiet: ['camadas', 'grupos', 'hold', 'fav'] }), O = r.S.list.objetos || {}, K = r.S.list.camadas ||= {}, find = id => A.list.camadas?.[id] || B.list.camadas?.[id];
      /* camada apagada num lado e que ganhou objetos novos no outro: volta, para nada ficar sem lugar */
      if (Object.keys(K).length || Object.values(O).some(o => o.v.ly)) for (const o of Object.values(O)) { const id = o.v.ly || 'base'; if (!K[id]) K[id] = find(id) || { v: { name: 'Camada' }, c: o.c, d: o.c, t: 0, k: id === 'base' ? 0 : 1e6, kd: o.c, kt: 0 }; } return r;
    },
    plain: (S, id, bookId, old) => {
      const p = { id, bookId, name: '', fav: false, paper: { t: 'branco' }, items: [], updated: S.log.at(-1)?.t || Date.now() }; for (const k in S.reg) if (S.reg[k].v !== undefined) p[k] = S.reg[k].v;
      const L = C.sorted(S.list.camadas), G = C.sorted(S.list.grupos), at = new Map(L.map((l, i) => [l.id, i])); p.items = C.sorted(S.list.objetos).map(o => ({ ...o.v, id: o.id })); if (L.length) { const w = i => at.get(i.ly || 'base') ?? 0; p.items = p.items.map((i, n) => [w(i), n, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); p.layers = { l: L.map(l => ({ id: l.id, ...l.v })), g: G.map(g => ({ id: g.id, ...g.v })) }; }
      if (old?.al && (!L.length || at.has(old.al))) p.al = old.al; return p;
    }
  };

  /* ---------- caderno ---------- */
  C.book = {
    now: b => ({ reg: regs(b, LOCAL_B), list: { folhas: b.pages.map(id => ({ id, v: 0 })) } }),
    join: (A, B) => C.join(A, B, { quiet: ['folhas', 'fav', 'created'] }),
    plain: (S, id, old, here) => { const b = { id, title: 'Sem título', cover: null, pages: [], paper: { t: 'branco' }, created: Date.now(), opened: old?.opened ?? 0, last: old?.last ?? 0, fav: false, ...(old?.ord != null ? { ord: old.ord } : {}) }; for (const k in S.reg) if (S.reg[k].v !== undefined) b[k] = S.reg[k].v; b.pages = C.sorted(S.list.folhas).map(x => x.id).filter(here); return b; }
  };

  /* ---------- biblioteca: ordem dos cadernos, registros de exclusão, modelos de papel, aparelhos e ajustes comuns ---------- */
  C.lib = { join: (A, B) => C.join(A, B, { quiet: ['cadernos', 'excluidos', 'modelos', 'aparelhos', 'dias', 'ajustes'], sticky: (n, v) => (n === 'excluidos' && v?.how === 'def') || (n === 'aparelhos' && !!v?.fora) }) };
})();
;
/* ===== js/cofre.js ===== */
/* Folha — cofre: banco à parte para os dados da sincronização (o banco 'folha', dos cadernos, continua na mesma versão) e a
   criptografia. O acesso ao Google é guardado cifrado com uma chave que o navegador não deixa exportar. Nenhuma senha é guardada. */
(function () {
  const F = window.Folha, K = F.cofre = {}, S = () => crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
  const STORES = ['meta', 'rem', 'vers', 'hist', 'conf', 'copias']; let db = null, opening = null;
  K.open = () => opening ||= new Promise((ok, no) => {
    const r = indexedDB.open('folha-sync', 1);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
    r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); ok(db); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('bloqueado'));
  });
  K.tx = async (stores, mode, fn) => { await K.open(); stores = [].concat(stores); return new Promise((ok, no) => { const t = db.transaction(stores, mode), o = {}; for (const s of stores) o[s] = t.objectStore(s); let r; try { r = fn(o); } catch (e) { try { t.abort(); } catch (x) { } return no(e); } t.oncomplete = () => ok(r && 'result' in r ? r.result : r); t.onerror = t.onabort = () => no(t.error || new Error('idb')); }); };
  K.get = (s, id) => K.tx(s, 'readonly', o => o[s].get(id)); K.all = (s, range) => K.tx(s, 'readonly', o => o[s].getAll(range)); K.keys = (s, range) => K.tx(s, 'readonly', o => o[s].getAllKeys(range));
  K.put = (s, ...v) => K.tx(s, 'readwrite', o => { for (const x of v) o[s].put(x); }); K.del = (s, ...id) => K.tx(s, 'readwrite', o => { for (const x of id) o[s].delete(x); }); K.clear = s => K.tx(s, 'readwrite', o => { o[s].clear(); });
  K.conf = async (id, v) => v === undefined ? (await K.get('conf', id))?.v : v === null ? K.del('conf', id) : K.put('conf', { id, v });
  let line = Promise.resolve(); K.lane = fn => { const r = line.then(fn, fn); line = r.catch(() => { }); return r; };        // ler, mudar e gravar um ajuste sem outro atravessar
  K.span = p => IDBKeyRange.bound(p, p + '\uffff');

  /* ---------- bytes ---------- */
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); K.rand = n => crypto.getRandomValues(new Uint8Array(n));
  K.b64 = b => { b = new Uint8Array(b); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }; K.unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  K.sha = async b => hex(await S().digest('SHA-256', b)); K.utf = s => enc.encode(s); K.txt = b => dec.decode(b);

  /* ---------- AES-GCM: marca + iv + conteúdo cifrado. Um byte trocado e a leitura é recusada ---------- */
  const MAGIC = enc.encode('FOLHACF1'); K.isEnc = b => b.length > 36 && MAGIC.every((x, i) => b[i] === x);
  K.encrypt = async (key, bytes) => { const iv = K.rand(12), c = new Uint8Array(await S().encrypt({ name: 'AES-GCM', iv }, key, bytes)), o = new Uint8Array(20 + c.length); o.set(MAGIC); o.set(iv, 8); o.set(c, 20); return o; };
  K.decrypt = async (key, b) => new Uint8Array(await S().decrypt({ name: 'AES-GCM', iv: b.slice(8, 20) }, key, b.slice(20)));
  K.ROUNDS = 600000;                                                                          // PBKDF2-SHA-256
  const derive = async (pass, salt, iterations) => S().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await S().importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const load = raw => S().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  /* a senha só abre um envelope com a chave de verdade: trocar a senha não obriga a reenviar os cadernos */
  K.newKey = async pass => { const salt = K.rand(16), raw = K.rand(32), box = await K.encrypt(await derive(pass, salt, K.ROUNDS), raw), key = await load(raw); raw.fill(0); return { key, file: { formato: 'folha-chave', versao: 1, id: K.b64(K.rand(9)), kdf: 'PBKDF2-SHA-256', voltas: K.ROUNDS, sal: K.b64(salt), envelope: K.b64(box) } }; };
  K.openKey = async (pass, f) => { try { const raw = await K.decrypt(await derive(pass, K.unb64(f.sal), f.voltas), K.unb64(f.envelope)); return await load(raw); } catch (e) { return null; } };
  K.repass = async (old, pass, f) => { let raw; try { raw = await K.decrypt(await derive(old, K.unb64(f.sal), f.voltas), K.unb64(f.envelope)); } catch (e) { return null; } const salt = K.rand(16); return { ...f, voltas: K.ROUNDS, sal: K.b64(salt), envelope: K.b64(await K.encrypt(await derive(pass, salt, K.ROUNDS), raw)) }; };

  /* ---------- segredo curto guardado neste aparelho (o acesso ao Google) ---------- */
  const selo = async () => { let k = await K.conf('selo'); if (!k) { k = await S().generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await K.conf('selo', k); } return k; };
  K.seal = async (id, v) => K.conf(id, await K.encrypt(await selo(), enc.encode(JSON.stringify(v)))); K.unseal = async id => { const b = await K.conf(id); if (!b) return null; try { return JSON.parse(dec.decode(await K.decrypt(await selo(), b))); } catch (e) { return null; } };
})();
;
/* ===== js/local.js ===== */
/* Folha — camada local: toda gravação marca, na mesma operação, o que mudou (fila de envio que sobrevive a fechar o app), a lixeira,
   as versões anteriores das folhas e a limpeza de imagens. Funciona sem conta e sem internet. */
(function () {
  const F = window.Folha, U = F.u, DB = F.db, K = F.cofre, C = F.mescla, N = F.local = { on: false };
  const open0 = DB.open, put0 = DB.put, del0 = DB.del; let db = null;

  /* uma segunda conexão ao mesmo banco, para gravar em duas gavetas de uma vez */
  DB.open = async () => {
    const ok = await open0(); if (!ok) return ok;
    try { db = await new Promise((y, n) => { const r = indexedDB.open('folha'); r.onsuccess = () => y(r.result); r.onerror = r.onblocked = () => n(r.error); }); await K.open(); N.on = true; } catch (e) { N.on = false; }
    return ok;
  };
  const tx = N.tx = (stores, mode, fn) => new Promise((ok, no) => { const t = db.transaction(stores, mode), o = {}; for (const s of stores) o[s] = t.objectStore(s); let r; try { r = fn(o); } catch (e) { try { t.abort(); } catch (x) { } return no(e); } t.oncomplete = () => ok(r && 'result' in r ? r.result : r); t.onerror = t.onabort = () => no(t.error || new Error('idb')); });
  const flag = (o, key) => o.kv.put({ id: 's:' + key, v: U.uid() }), span = K.span;
  const full = e => { F.toast(e?.name === 'QuotaExceededError' ? 'Sem espaço no navegador. Exporte um caderno e libere espaço.' : 'Não foi possível salvar agora.', null, null, 6000); throw e; };
  N.changed = (...keys) => N.on ? tx(['kv'], 'readwrite', o => { for (const k of keys) flag(o, k); }).then(() => F.emit('gravou')) : Promise.resolve();

  /* ---------- gravar ---------- */
  DB.put = async (s, v) => {
    if (s === 'pages') C.ident(v.items);
    if (s === 'kv' && v.id === 'templates') { for (const t of v.v || []) t.id ||= 'm' + C.sum([t.name, t.paper]); await put0(s, v); return N.changed('l'); }
    if (!N.on || (s !== 'books' && s !== 'pages')) return put0(s, v);
    if (s === 'pages') await tx(['pages', 'kv'], 'readwrite', o => { o.pages.put(v); flag(o, 'p:' + v.id); }).catch(full);
    else { const rec = structuredClone(v); await tx(['books', 'kv'], 'readwrite', o => { o.kv.get('lixo:b:' + rec.id).onsuccess = e => { if (e.target.result) return; o.books.get(rec.id).onsuccess = q => { const ord = q.target.result?.ord; o.books.put(rec); flag(o, 'b:' + rec.id); if (ord !== rec.ord) flag(o, 'l'); }; }; }).catch(full); }     // um salvamento atrasado não tira o caderno da lixeira
    F.emit('gravou');
  };
  N.raw = (s, v) => put0(s, v);                                                                // grava sem marcar como mudança (o que veio do Drive)

  /* ---------- lixeira: { k: 'b' | 'p', id, t: nome, at, by, … }. As folhas e imagens continuam guardadas até o prazo ---------- */
  N.trash = async () => N.on ? (await tx(['kv'], 'readonly', o => o.kv.getAll(span('lixo:')))).map(r => r.v).sort((a, b) => b.at - a.at) : [];
  N.graves = async () => (await tx(['kv'], 'readonly', o => o.kv.getAll(span('morto:')))).map(r => r.v);
  N.days = async () => await DB.kv('lixeira-dias') ?? 7;
  N.setDays = async n => { await put0('kv', { id: 'lixeira-dias', v: n }); await N.changed('l'); };
  N.trashBook = async (b, x = {}) => {
    const v = { k: 'b', id: b.id, t: b.title, at: Date.now(), by: await N.me(), book: structuredClone(b), ...x };
    if (!N.on) { await del0('books', b.id); return v; }
    await tx(['books', 'kv'], 'readwrite', o => { o.books.delete(b.id); o.kv.put({ id: 'lixo:b:' + b.id, v }); if (!x.local) flag(o, 'l'); o.kv.delete('s:b:' + b.id); }); F.emit('gravou'); F.emit('lixo'); return v;
  };
  N.trashPage = async (id, b, i, x = {}) => {
    const p = await DB.get('pages', id); if (!N.on) return; const v = { k: 'p', id, b: b.id, bt: b.title, i, t: p?.name || '', at: Date.now(), by: await N.me(), ...x };
    await tx(['kv'], 'readwrite', o => { o.kv.put({ id: 'lixo:p:' + id, v }); flag(o, 'l'); }); F.emit('gravou'); F.emit('lixo'); return v;
  };
  /* volta para a estante. A folha volta ao lugar em que estava, se o caderno ainda existe. Devolve o caderno */
  N.restore = async (k, id, quiet) => {
    const r = await DB.get('kv', `lixo:${k}:${id}`), v = r?.v; if (!v) return null;
    if (k === 'b') { const b = v.book; await tx(['books', 'kv'], 'readwrite', o => { o.books.put(b); o.kv.delete('lixo:b:' + id); if (!quiet) flag(o, 'l'); flag(o, 'b:' + id); for (const p of b.pages) flag(o, 'p:' + p); }); F.emit('gravou'); F.emit('lixo'); return b; }
    const saved = await DB.get('books', v.b); if (!saved) return null; const b = F.lib?.books?.find(x => x.id === v.b) || saved; if (!b.pages.includes(id)) b.pages.splice(Math.min(v.i ?? b.pages.length, b.pages.length), 0, id); const rec = structuredClone(b);
    await tx(['books', 'kv'], 'readwrite', o => { o.books.put(rec); o.kv.delete('lixo:p:' + id); if (!quiet) flag(o, 'l'); flag(o, 'b:' + b.id); flag(o, 'p:' + id); }); F.emit('gravou'); F.emit('lixo'); return b;
  };
  /* apaga de vez deste aparelho. Fica só um registro curto, para nenhuma cópia antiga trazer de volta. how: 'def' (pedido da pessoa) ou 'exp' (prazo) */
  N.purge = async (k, id, how, x = {}) => {
    const r = await DB.get('kv', `lixo:${k}:${id}`), v = { k, id, t: '', at: Date.now(), by: await N.me(), ...(r?.v || {}), ...x, how }, pages = k === 'p' ? [id] : v.book?.pages || x.pages || []; delete v.book; delete v.pages; if (how === 'def') v.t = '';
    /* folhas deste caderno que já estavam sozinhas na lixeira vão junto */
    const kids = k === 'b' ? (await N.trash()).filter(q => q.k === 'p' && q.b === id).map(q => q.id) : [], all = [...new Set([...pages, ...kids])];
    await tx(['books', 'pages', 'thumbs', 'kv'], 'readwrite', o => { for (const p of all) { o.pages.delete(p); o.thumbs.delete(p); o.kv.delete('s:p:' + p); } for (const p of kids) o.kv.delete('lixo:p:' + p); if (k === 'b') { o.books.delete(id); o.kv.delete('s:b:' + id); } o.kv.delete(`lixo:${k}:${id}`); if (!v.local) { o.kv.put({ id: `morto:${k}:${id}`, v }); flag(o, 'l'); } });
    for (const p of all) await N.dropVersions(p); const ks = [...(k === 'b' ? ['b:' + id] : []), ...all.map(p => 'p:' + p)]; await K.del('meta', ...ks); F.emit('expurgo', ks); await F.sweep(); F.emit('gravou'); F.emit('lixo');
  };
  N.expire = async (now = Date.now()) => { const d = await N.days(); let n = 0; for (const v of await N.trash()) if (now - v.at > d * 864e5) { await N.purge(v.k, v.id, 'exp'); n++; } return n; };
  F.dropPage = async id => { if (!N.on) { await del0('pages', id); await del0('thumbs', id); } };           // quem exclui agora é a lixeira

  /* ---------- quem é este aparelho ---------- */
  let me = null; N.device = async () => { if (me) return me; me = await K.conf('aparelho'); if (!me) { const a = navigator.userAgent, os = /iPad|iPhone|iPod/.test(a) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? (/iPad|Mac/.test(a) ? 'iPad' : 'iPhone') : /Android/.test(a) ? 'Android' : /Windows/.test(a) ? 'Windows' : /Mac/.test(a) ? 'Mac' : /Linux/.test(a) ? 'Linux' : 'Aparelho', br = /Edg\//.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /Chrome|CriOS/.test(a) ? 'Chrome' : /Safari/.test(a) ? 'Safari' : ''; me = { id: 'a' + [...K.rand(6)].map(x => x.toString(36).padStart(2, '0')).join(''), nome: os + (br ? ' · ' + br : '') }; await K.conf('aparelho', me); } return me; };
  N.newDevice = async () => { me = null; await K.conf('aparelho', null); };
  N.me = async () => { try { return (await N.device()).nome; } catch (e) { return ''; } };
  N.rename = async nome => { const d = await N.device(); d.nome = nome; await K.conf('aparelho', d); await N.changed('l'); };

  /* ---------- versões de uma folha: guardada ao abrir para editar, antes de receber mudança de outro aparelho e nos conflitos ---------- */
  const MAX = 12, OLD = 60 * 864e5, refs = p => [...F.blobIds(p)];
  N.versions = id => K.all('vers', span(id + ':')).then(a => a.sort((p, q) => q.at - p.at));
  N.keep = async (p, why, x = {}) => {
    if (!N.on || (!p.items.length && !x.force)) return null; const page = structuredClone(p); delete page.al; if (!x.force) await F.wait(200); const h = C.sum([page.items, page.paper, page.name, page.layers || 0]), was = await N.versions(p.id); if (!x.force && was[0]?.h === h) return was[0].id;
    let at = Date.now(); while (was.some(v => v.at === at)) at++; const v = { id: p.id + ':' + String(at).padStart(14, '0'), p: p.id, at, why, h, page, ...x }; delete v.force;
    try { await K.put('vers', v); } catch (e) { return null; }
    await K.lane(async () => { const r = await K.conf('imagens-versoes') || {}, l = refs(page); if (l.length) r[v.id] = l; const gone = was.filter(q => !q.pend).filter((q, i) => i >= MAX - 1 || at - q.at > OLD); for (const q of gone) delete r[q.id]; if (gone.length) await K.del('vers', ...gone.map(q => q.id)); if (l.length || gone.length) await K.conf('imagens-versoes', r); }); return v.id;
  };
  N.dropVersions = async id => { const k = await K.keys('vers', span(id + ':')); if (!k.length) return; await K.del('vers', ...k); await K.lane(async () => { const r = await K.conf('imagens-versoes') || {}; for (const x of k) delete r[x]; await K.conf('imagens-versoes', r); }); };

  /* ---------- imagens sem uso: conta também a lixeira e as versões ---------- */
  F.sweep = async () => {
    const used = new Set(), put = (...a) => a.forEach(x => x && used.add(x)); for (const p of await DB.all('pages')) put(...F.blobIds(p)); const bs = await DB.all('books'); for (const v of N.on ? await N.trash() : []) if (v.book) bs.push(v.book); for (const b of bs) put(b.cover?.img, b.paper?.img);
    for (const it of (await DB.kv('copiado'))?.l || []) put(it.blob); for (const t of await DB.kv('templates') || []) put(t.paper.img); if (N.on) for (const l of Object.values(await K.conf('imagens-versoes') || {})) put(...l);
    const ids = N.on ? await tx(['blobs'], 'readonly', o => o.blobs.getAllKeys()) : (await DB.all('blobs')).map(b => b.id); let n = 0; for (const id of ids) if (!used.has(id)) { await del0('blobs', id); n++; } return n;
  };

  /* ---------- cadernos de exemplo que ninguém mexeu ---------- */
  const DEMO = { 'Comece aqui': 6, 'Caderno de campo': 18, 'Projeto da casa': 10, 'Estudos de cor': 24, 'Storyboards': 6, 'Sonhos': 10 };
  N.pristine = async b => { if (DEMO[b.title] !== b.pages.length || b.fav || b.finish) return false; for (const id of b.pages) { const p = await DB.get('pages', id); if (!p || p.updated > b.created + 12e4 || p.hold || p.fav) return false; } return true; };

  /* ---------- diário curto da sincronização ---------- */
  N.log = async (txt, kind = 'ok') => { try { const at = Date.now(); await K.put('hist', { id: String(at).padStart(14, '0') + Math.random().toString(36).slice(2, 5), at, txt, kind }); const k = await K.keys('hist'); if (k.length > 300) await K.del('hist', ...k.slice(0, k.length - 300)); } catch (e) { } };
  N.history = () => K.all('hist').then(a => a.reverse());
})();
;
/* ===== js/drive.js ===== */
/* Folha — conversa com a API oficial do Google Drive (v3). Só isto: pedir, conferir, repetir quando a falha é passageira e dizer com
   clareza que tipo de erro aconteceu. Nenhum erro daqui significa "foi apagado": quem decide isso é a sincronização, com prova. */
(function () {
  const F = window.Folha, K = F.cofre, D = F.drive = {}, API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3', FOLDER = 'application/vnd.google-apps.folder';
  D.FOLDER = FOLDER; D.FIELDS = 'id,name,mimeType,parents,trashed,explicitlyTrashed,appProperties,headRevisionId,sha256Checksum,size,createdTime,modifiedTime';
  D.fetch = (...a) => fetch(...a); D.token = async () => { throw err('auth'); }; D.expired = () => { }; D.wait = ms => new Promise(r => setTimeout(r, ms)); D.stats = { up: 0, down: 0, calls: 0 };
  /* k: 'rede' sem conexão · 'auth' acesso vencido · 'cheio' Drive sem espaço · 'sumiu' 404 · 'existe' 409 · 'negado' · 'servidor' · 'integridade' */
  const err = (k, m) => Object.assign(new Error(m || k), { k }); D.err = err;

  const qs = o => { const s = new URLSearchParams(); for (const k in o || {}) if (o[k] != null) s.set(k, o[k]); const t = s.toString(); return t ? '?' + t : ''; };
  async function send(method, url, { headers = {}, body, tries = 5, ok = [], ms = 60000 } = {}) {
    for (let n = 0, fresh = false; ; n++) {
      const token = await D.token(); let r; const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
      try { D.stats.calls++; r = await D.fetch(url, { method, body, headers: { ...headers, Authorization: 'Bearer ' + token }, signal: ac.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); }
      catch (e) { if (n < 2 && navigator.onLine !== false) { await D.wait(600 * 2 ** n); continue; } throw err('rede'); } finally { clearTimeout(t); }
      if (r.ok || ok.includes(r.status)) return r;
      if (r.status === 401) { D.expired(token); if (fresh) throw err('auth'); fresh = true; continue; }                  // token() devolve outro acesso ou lança 'auth'
      let why = ''; try { const j = await r.json(); why = j.error?.errors?.[0]?.reason || j.error?.status || ''; } catch (e) { }
      const slow = r.status === 429 || r.status >= 500 || /rateLimit|RESOURCE_EXHAUSTED/i.test(why); if (slow && n < tries) { await D.wait(Math.min(32000, 500 * 2 ** n) + Math.random() * 400); continue; }
      if (slow) throw err('servidor', why); if (/storageQuota/i.test(why)) throw err('cheio'); if (r.status === 404) throw err('sumiu'); if (r.status === 409) throw err('existe'); throw Object.assign(err('negado', why), { status: r.status });
    }
  }
  const json = async (...a) => { const r = await send(...a); try { return await r.json(); } catch (e) { throw err('rede'); } };                  // corpo cortado no meio conta como falha de rede

  D.about = () => json('GET', API + '/about' + qs({ fields: 'user(displayName,emailAddress,permissionId),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)' }));
  let pool = []; D.newId = async () => { if (!pool.length) pool = (await json('GET', API + '/files/generateIds' + qs({ count: 100, space: 'drive', fields: 'ids' }))).ids; return pool.pop(); };
  D.meta = id => json('GET', `${API}/files/${id}` + qs({ fields: D.FIELDS }));
  D.list = async q => { const out = []; let pageToken; do { const r = await json('GET', API + '/files' + qs({ q, pageSize: 1000, spaces: 'drive', fields: `nextPageToken,incompleteSearch,files(${D.FIELDS})`, pageToken })); if (r.incompleteSearch) throw err('servidor', 'lista incompleta'); out.push(...r.files); pageToken = r.nextPageToken; } while (pageToken); return out; };
  D.startToken = async () => (await json('GET', API + '/changes/startPageToken' + qs({ fields: 'startPageToken' }))).startPageToken;
  D.changes = async from => { const out = []; let pageToken = from, next = from; while (pageToken) { const r = await json('GET', API + '/changes' + qs({ pageToken, pageSize: 1000, spaces: 'drive', includeRemoved: true, fields: `nextPageToken,newStartPageToken,changes(fileId,removed,file(${D.FIELDS}))` })); out.push(...(r.changes || [])); next = r.newStartPageToken || next; pageToken = r.nextPageToken; } return { list: out, next }; };

  D.download = async (id, sha) => { const r = await send('GET', `${API}/files/${id}?alt=media`, { ms: 300000 }); let b; try { b = new Uint8Array(await r.arrayBuffer()); } catch (e) { throw err('rede'); } D.stats.down += b.length; if (sha && await K.sha(b) !== sha) throw err('integridade'); return b; };
  D.folder = (id, name, parent, appProperties) => json('POST', API + '/files' + qs({ fields: D.FIELDS }), { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name, mimeType: FOLDER, parents: parent ? [parent] : undefined, appProperties }) });
  D.patch = (id, meta, move) => json('PATCH', `${API}/files/${id}` + qs({ fields: D.FIELDS, addParents: move?.to, removeParents: move?.from }), { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta || {}) });
  D.trash = (id, on = true) => D.patch(id, { trashed: on });
  D.remove = async id => { try { await send('DELETE', `${API}/files/${id}`, {}); } catch (e) { if (e.k !== 'sumiu') throw e; } };

  /* envio: até 4 MB num pedido só; acima disso em partes, retomando de onde parou. No fim, o resumo SHA-256 que o Drive calculou tem de
     bater com o do que saiu daqui. id novo = arquivo reservado antes: repetir um envio nunca cria outro */
  const SMALL = 4 * 1024 * 1024, PART = 8 * 1024 * 1024; D.limits = { SMALL, PART };
  D.upload = async ({ id, create, meta, bytes, mime, onStep }) => {
    const sha = await K.sha(bytes), done = async f => { if (f.sha256Checksum && f.sha256Checksum !== sha) throw err('integridade'); D.stats.up += bytes.length; return f; }, method = create ? 'POST' : 'PATCH', path = create ? '/files' : '/files/' + id, m = JSON.stringify({ ...meta, ...(create ? { id, mimeType: mime } : {}) });
    const again = async e => { if (create && e.k === 'existe') { const f = await D.meta(id); if (f.sha256Checksum === sha) return f; return D.upload({ id, meta: { ...meta, parents: undefined }, bytes, mime, onStep }); } throw e; };
    if (bytes.length <= D.limits.SMALL) {
      const cut = 'folha' + K.b64(K.rand(12)).replace(/\W/g, ''), body = new Blob([`--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${m}\r\n--${cut}\r\nContent-Type: ${mime}\r\n\r\n`, bytes, `\r\n--${cut}--`]);
      try { return await done(await json(method, UP + path + qs({ uploadType: 'multipart', fields: D.FIELDS }), { headers: { 'Content-Type': 'multipart/related; boundary=' + cut }, body, ms: 180000 })); } catch (e) { return again(e); }
    }
    let to; try { const r = await send(method, UP + path + qs({ uploadType: 'resumable', fields: D.FIELDS }), { headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': bytes.length }, body: m }); to = r.headers.get('Location'); } catch (e) { return again(e); }
    if (!to || !/^https:\/\/www\.googleapis\.com\//.test(to)) throw err('servidor', 'sem endereço de envio');
    let at = 0, miss = 0; const from = r => { const g = r.headers.get('Range'); return g ? +g.split('-')[1] + 1 : 0; };
    while (true) {
      const end = Math.min(at + D.limits.PART, bytes.length); try {
        const r = await send('PUT', to, { headers: { 'Content-Range': miss ? `bytes */${bytes.length}` : `bytes ${at}-${end - 1}/${bytes.length}` }, body: miss ? undefined : bytes.subarray(at, end), ok: [308], tries: 3, ms: 300000 });
        if (r.status === 308) { at = from(r); miss = 0; onStep?.(at / bytes.length); continue; } return await done(await r.json().catch(() => { throw err('rede'); }));
      } catch (e) { if ((e.k === 'rede' || e.k === 'servidor') && miss < 4) { miss++; await D.wait(800 * miss); continue; } throw e; }
    }
  };
})();
;
/* ===== js/google.js ===== */
/* Folha — entrada na conta Google (OAuth 2.0, fluxo do navegador, sem segredo). O Google entrega um acesso que vale cerca de 1 hora e só
   alcança os arquivos criados pelo próprio Folha (escopo drive.file). Não há acesso permanente: isso exigiria um servidor.
     no toque  → janela pequena, que se fecha sozinha
     ao abrir  → no PC e no Android, ida e volta sem perguntar (prompt=none), se a conta já foi autorizada
   O acesso fica cifrado neste aparelho. O e-mail serve só para o Google não perguntar a conta de novo. */
(function () {
  /* ID de cliente deste site: identifica o Folha para o Google, não é senha nem segredo. Com ele preenchido, ninguém precisa colar nada */
  const CLIENT = '21817430219-98buhjbvg0ce3mng5dtt7r8d1bqv4cpu.apps.googleusercontent.com';
  const F = window.Folha, K = F.cofre, G = F.google = { id: '', mail: '', site: !!CLIENT }, SCOPE = 'https://www.googleapis.com/auth/drive.file', AUTH = 'https://accounts.google.com/o/oauth2/v2/auth'; let pass = null;
  G.SCOPE = SCOPE; G.here = () => new URL('google.html', location.href.split('#')[0]).href; G.validId = s => /^[\w-]{10,}\.apps\.googleusercontent\.com$/.test(s.trim());
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), alone = () => !!navigator.standalone || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
  G.works = () => !(window.claude && window.claude.use) && /^https?:$/.test(location.protocol); G.canSilent = () => G.works() && !(ios && alone());
  G.load = async () => { G.id = CLIENT || await K.conf('cliente') || ''; pass = await K.unseal('acesso'); G.mail = (await K.conf('conta'))?.email || ''; };
  G.setId = async s => { s = s.trim(); if (!G.validId(s)) throw new Error('Este código não parece um ID de cliente do Google. Ele termina em .apps.googleusercontent.com.'); if (G.id && G.id !== s) await G.forget(); G.id = s; await K.conf('cliente', s); };
  G.left = () => pass ? pass.exp - Date.now() : 0; G.ok = () => G.left() > 45000;
  G.token = async () => { if (G.ok()) return pass.t; throw F.drive.err('auth'); };
  G.expired = t => { if (pass?.t === t) { pass = null; K.conf('acesso', null); } };
  G.forget = async () => { pass = null; await K.conf('acesso', null); };
  G.revoke = async () => { const t = pass?.t; await G.forget(); if (t) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ token: t }), referrerPolicy: 'no-referrer' }).catch(() => { }); };

  const NON = 'folha-ida', nonce = w => { const n = w + '.' + [...K.rand(16)].map(x => x.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(NON, JSON.stringify({ n, at: Date.now() })); } catch (e) { } G.nonce = n; return n; };
  const url = (state, prompt) => AUTH + '?' + new URLSearchParams({ client_id: G.id, redirect_uri: G.here(), response_type: 'token', scope: SCOPE, include_granted_scopes: 'false', state, ...(G.mail ? { login_hint: G.mail } : {}), ...(prompt ? { prompt } : {}) });
  const why = { access_denied: 'Você não autorizou o acesso.', popup: 'O navegador bloqueou a janela do Google. Permita janelas deste site e toque de novo.', fechou: 'A janela do Google foi fechada antes de terminar.', escopo: 'O Google não liberou o acesso aos arquivos do Folha. Na tela do Google, deixe a opção do Drive marcada.', estado: 'A resposta do Google não veio deste pedido, então não foi usada.' };
  const take = async m => { if (m.state !== G.nonce) throw new Error(why.estado); if (m.error) throw Object.assign(new Error(why[m.error] || 'O Google recusou a conexão (' + String(m.error).replace(/[^\w -]/g, '').slice(0, 60) + ').'), { code: m.error }); if (!String(m.scope || '').split(' ').includes(SCOPE)) throw new Error(why.escopo); G.nonce = null; pass = { t: m.access_token, exp: Date.now() + (+m.expires_in || 3600) * 1000 }; await K.seal('acesso', pass); };

  /* chamado direto no toque: a janela precisa abrir antes de qualquer espera */
  let open = null; G.connect = pick => {
    const w = window.open(G.here() + '#ir=' + encodeURIComponent(url(nonce('j'), pick ? 'select_account' : '')), 'folha-google', 'popup,width=480,height=640');
    open?.stop(); return new Promise((ok, no) => {
      const ch = 'BroadcastChannel' in window ? new BroadcastChannel('folha-google') : null; let t, dead; const end = (f, v) => { clearInterval(t); clearTimeout(dead); removeEventListener('message', msg); ch?.close(); open = null; f(v); };
      const got = async (m, back) => { if (!m || m.folha !== 'google' || !m.state) return; if (m.state !== G.nonce) return; back({ folha: 'recebido', state: m.state }); try { await take(m); end(ok); } catch (e) { end(no, e); } };
      const msg = e => { if (e.origin === location.origin) got(e.data, x => e.source?.postMessage(x, location.origin)); }; addEventListener('message', msg); if (ch) ch.onmessage = e => got(e.data, x => ch.postMessage(x));
      open = { stop: () => end(no, Object.assign(new Error('Conexão cancelada.'), { code: 'cancelada' })), code: async s => { let m; try { m = JSON.parse(K.txt(K.unb64(s.trim().replace(/^FOLHA-/, '')))); } catch (e) { throw new Error('Este código não está completo. Copie de novo.'); } await take(m); end(ok); } };
      if (!w) { if (!ios) return end(no, new Error(why.popup)); } else t = setInterval(() => { if (w.closed && !dead) dead = setTimeout(() => end(no, Object.assign(new Error(why.fechou), { code: 'fechou' })), ios ? 60000 : 1500); }, 700);         // no iPhone a janela pode parecer fechada enquanto está aberta
    });
  };
  G.waiting = () => !!open; G.cancel = () => open?.stop(); G.code = s => open ? open.code(s) : Promise.reject(new Error('Toque em Conectar primeiro.'));

  /* sem perguntar: sai e volta. Só com internet conferida, uma vez, e nunca de novo se a última tentativa não voltou */
  const TRY = 'folha-tentativa'; G.silent = async (fine = () => true) => {
    if (!G.canSilent() || !G.id || !G.mail || G.ok() || navigator.onLine === false) return false; let l = null; try { l = JSON.parse(localStorage.getItem(TRY)); } catch (e) { } if (l && (l.open || l.no || Date.now() - l.at < 6e5)) return false;
    try { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 2500); await fetch('https://www.googleapis.com/generate_204', { mode: 'no-cors', cache: 'no-store', signal: ac.signal }); clearTimeout(t); } catch (e) { return false; }
    if (!fine()) return false; try { localStorage.setItem(TRY, JSON.stringify({ at: Date.now(), open: true })); sessionStorage.setItem('folha-volta', location.hash); } catch (e) { return false; } G.go(url(nonce('s'), 'none')); return true;
  };
  G.go = u => location.replace(u); G.retry = () => { try { localStorage.removeItem(TRY); } catch (e) { } };
})();
;
/* ===== js/sinc.js ===== */
/* Folha — sincronização nos dois sentidos com o Google Drive. Uma rodada faz, nesta ordem:
     1. índice      o que mudou no Drive desde a última vez (por id de arquivo, nunca por nome)
     2. raiz        a pasta principal existe e é a desta conta; na dúvida, para e pergunta
     3. biblioteca  junta ordem, lixeira e exclusões; aplica aqui o que foi excluído lá
     4. Drive       o que a pessoa apagou direto no Drive vira exclusão, com prova (na lixeira, ou 404 conferido duas vezes)
     5. receber     folhas e cadernos mudados: baixa, confere, junta e grava
     6. enviar      só o que mudou aqui, imagens antes das folhas, folhas antes do caderno
     7. limpar      prazos da lixeira e arquivos sem uso
   Erro de rede, acesso vencido, leitura ruim ou lista vazia nunca contam como exclusão: a rodada para e tenta de novo depois. */
(function () {
  const F = window.Folha, U = F.u, DB = F.db, K = F.cofre, C = F.mescla, N = F.local, D = F.drive, G = F.google;
  const Y = F.sinc = { NAME: 'Paper Studio', st: 'local', step: '', ask: null, last: 0, pend: 0, quota: null, CONFIRM: 20000, auto: true };
  /* o que o aplicativo precisa saber ou fazer; o módulo nuvem.js preenche */
  const app = Y.app = { may: () => true, page: async () => { }, book: async () => { }, lib: async () => { }, cover: async () => null, tools: async () => null, safety: async () => { } };
  const VER = 1, KIND = { p: 'folha-pagina', b: 'folha-caderno', l: 'folha-biblioteca' }, JS = 'application/json'; let dev = null, skew = 0, want = false, key = null, dead = new Set(), again = 0, unsure = false;
  const clock = Y.clock = () => Date.now() + skew, set = (st, step = '') => { Y.st = st; Y.step = step; F.emit('sinc'); }, kid = k => [k.slice(0, 1), k.slice(2)], each = async (l, fn, n = 4) => { let i = 0, bad = null; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length && !bad) { const x = l[i++]; try { await fn(x); } catch (e) { bad ||= e; } } })); if (bad) throw bad; }, later = ms => { again = again ? Math.min(again, ms) : ms; };
  const stop = (tipo, x = {}) => { throw Object.assign(new Error(tipo), { ask: { tipo, ...x } }); };

  /* ---------- índice dos arquivos no Drive: rec { id, key, cad, name, parent, tr, gone, rev, sha, size, ct, cif, seen, wt, pend } ----------
     seen: última revisão já juntada aqui · wt: foi para a lixeira por decisão do Folha · pend: reservado, envio não confirmado */
  let R = new Map(), byKey = new Map(); const reindex = () => { byKey = new Map(); for (const r of R.values()) { const l = byKey.get(r.key); l ? l.push(r) : byKey.set(r.key, [r]); } };
  const keep = async (...rs) => { for (const r of rs) R.set(r.id, r); reindex(); await K.put('rem', ...rs); }, drop = async (...ids) => { for (const i of ids) R.delete(i); reindex(); await K.del('rem', ...ids); };
  const note = (f, x) => { const q = f.appProperties || {}; if (!q.folha) return null; const o = R.get(f.id) || { id: f.id }; Object.assign(o, { key: q.folha, cad: q.cad || '', cif: q.cif === '1', off: q.off === '1', auto: q.auto === '1', name: f.name, parent: f.parents?.[0] || '', tr: !!(f.explicitlyTrashed ?? f.trashed), rev: f.headRevisionId || '', sha: f.sha256Checksum || '', size: +f.size || 0, ct: f.createdTime, mt: f.modifiedTime }, x); delete o.gone; delete o.pend; return o; };
  const buried = r => { for (let q = r, n = 0; q && n < 12; q = R.get(q.parent), n++) if (q.tr || q.gone) return true; return false; };
  const lives = k => (byKey.get(k) || []).filter(r => !r.pend && !buried(r)).sort((a, b) => (/^[pblac]/.test(k) ? (b.cif === want) - (a.cif === want) : 0) || (a.ct < b.ct ? -1 : a.ct > b.ct ? 1 : a.id < b.id ? -1 : 1)), live = k => lives(k)[0] || null;
  Y.live = live; Y.recs = () => [...R.values()]; Y.buried = buried;
  const check = async r => { try { const f = await D.meta(r.id), o = note(f) || r; await keep(o); return o; } catch (e) { if (e.k !== 'sumiu') throw e; r.gone ||= Date.now(); await keep(r); return r; } };
  const index = async fullScan => {
    let tok = await K.conf('marcador'); if (tok && !fullScan) { const { list, next } = await D.changes(tok), up = []; for (const c of list) { const r = R.get(c.fileId); if (c.removed || !c.file) { if (r && !r.gone && !r.pend) await check(r); continue; } const o = note(c.file); if (o) up.push(o); } if (up.length) await keep(...up); return next; }
    tok = await D.startToken(); const files = await D.list(), ids = new Set(files.map(f => f.id)), up = files.map(f => note(f)).filter(Boolean); if (up.length) await keep(...up);
    for (const r of [...R.values()]) if (!ids.has(r.id) && !r.gone && !r.pend) await check(r);                   // não apareceu na lista: pergunta por ele antes de concluir qualquer coisa
    await K.conf('listado', Date.now()); return tok;
  };

  /* ---------- sombras ---------- */
  const M = new Map(), meta = async k => { if (M.has(k)) return M.get(k); const m = await K.get('meta', k); if (m) M.set(k, m); return m; }, putMeta = async m => { M.set(m.id, m); await K.put('meta', m); };
  const bookRec = async id => (await DB.get('books', id)) || (await DB.get('kv', 'lixo:b:' + id))?.v.book || null, blobsOf = (k, o) => k === 'p' ? [...F.blobIds(o)] : [o.cover?.img, o.paper?.img].filter(Boolean);
  const clearFlag = (k, v) => N.tx(['kv'], 'readwrite', o => { o.kv.get('s:' + k).onsuccess = e => { if (e.target.result?.v === v) o.kv.delete('s:' + k); }; });
  const tomb = v => Object.fromEntries(['k', 'id', 't', 'at', 'by', 'b', 'bt', 'i'].filter(k => v[k] !== undefined).map(k => [k, v[k]]).concat([['how', v.how || 'lixeira']]));
  const libNow = async () => {
    const books = (await DB.all('books')).sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)), out = [...(await N.trash()).filter(v => !v.local), ...await N.graves()].map(v => ({ id: v.k + ':' + v.id, v: tomb(v) })).sort((a, b) => a.v.at - b.v.at || (a.id < b.id ? -1 : 1));
    const devs = await K.conf('aparelhos') || {}, me = devs[dev.id]; if (!me || me.nome !== dev.nome || clock() - me.visto > 432e5) { devs[dev.id] = { ...me, nome: dev.nome, visto: clock() }; await K.conf('aparelhos', devs); }
    return { reg: { dias: await N.days() }, list: { cadernos: books.map(b => ({ id: b.id, v: 0 })), excluidos: out, modelos: (await DB.kv('templates') || []).map(({ id, ...v }) => ({ id: id || 'm' + C.sum([v.name, v.paper]), v })), aparelhos: Object.keys(devs).sort().map(id => ({ id, v: devs[id] })) } };
  };
  const stamp = async k => {
    const f = await DB.get('kv', 's:' + k), [t, id] = kid(k), m = await meta(k) || { id: k, sh: C.empty(), up: false, on: false }; let obj = null, now;
    if (t === 'l') now = await libNow(); else { obj = t === 'p' ? await DB.get('pages', id) : await bookRec(id); if (!obj) { if (f) await clearFlag(k, f.v); return null; } if (t === 'p') { const n = C.ident(obj.items); if (n) await N.tx(['pages', 'kv'], 'readwrite', o => { o.kv.get('s:' + k).onsuccess = e => { if (e.target.result?.v === f?.v) o.pages.put(obj); }; }); } now = C[t === 'p' ? 'page' : 'book'].now(obj); }
    const sh = C.stamp(now, m.sh, dev.id, clock(), dev.nome); let dirty = !!sh; if (sh) { m.sh = sh; m.up = true; }
    if (obj) { const bl = blobsOf(t, obj), cad = t === 'p' ? obj.bookId : id; if (cad !== m.cad || bl.join() !== (m.bl || []).join()) { m.bl = bl; m.cad = cad; dirty = true; } } if (dirty || !M.has(k)) await putMeta(m); if (f) await clearFlag(k, f.v); return { m, obj, now, k };
  };
  const flags = () => N.tx(['kv'], 'readonly', o => o.kv.getAllKeys(K.span('s:'))).then(a => a.map(x => x.slice(2)));
  /* tudo o que existe aqui precisa ter sombra: vale na primeira vez e se o banco da sincronização se perder */
  const cover = async () => { const have = new Set(await K.keys('meta')), miss = []; for (const b of await DB.all('books')) { if (!have.has('b:' + b.id)) miss.push('b:' + b.id); for (const p of b.pages) if (!have.has('p:' + p)) miss.push('p:' + p); } if (!have.has('l')) miss.push('l'); if (miss.length) await N.changed(...miss); };
  const stampAll = async () => { for (const k of await flags()) await stamp(k); };

  /* ---------- arquivos ---------- */
  const strip = sh => { const o = { vv: sh.vv, reg: {}, list: {}, log: sh.log }, cut = ({ h, w, ...m }) => h === '-' ? { ...m, h } : m; for (const k in sh.reg) o.reg[k] = cut(sh.reg[k]); for (const n in sh.list) { o.list[n] = {}; for (const id in sh.list[n]) o.list[n][id] = cut(sh.list[n][id]); } return o; };
  const pack = async o => { const b = K.utf(JSON.stringify(o)); return want ? K.encrypt(key, b) : b; };
  const fileOf = async ({ m, obj, now, k }) => {
    const [t, id] = kid(k), S = C.full(now, m.sh), base = { formato: KIND[t], versao: VER, ...(id ? { id } : {}) };
    if (t === 'p') { const { bookId, id: _, al, ...conteudo } = obj; return { ...base, caderno: bookId, conteudo, sinc: strip(m.sh) }; }
    if (t === 'b') { const { opened, last, ord, id: _, ...conteudo } = C.book.plain(S, id, null, () => true); return { ...base, nome: conteudo.title, folhas: conteudo.pages.length, conteudo, ferramentas: await app.tools(), sinc: strip(m.sh) }; }
    const list = {}; for (const n in S.list) list[n] = C.sorted(S.list[n]).map(x => ({ id: x.id, v: x.v })); return { ...base, conteudo: { reg: Object.fromEntries(Object.entries(S.reg).map(([a, b]) => [a, b.v])), list }, sinc: strip(m.sh) };
  };
  const read = async r => {                                                  // devolve { f, S } ou lança: arquivo ilegível nunca é tratado como vazio
    let b = await D.download(r.id, r.sha); if (K.isEnc(b)) { if (!key) stop('senha'); try { b = await K.decrypt(key, b); } catch (e) { throw D.err('ilegivel', r.name); } }
    let f; try { f = JSON.parse(K.txt(b)); } catch (e) { throw D.err('ilegivel', r.name); } const [t, id] = kid(r.key); if (f.formato !== KIND[t] || (id && f.id !== id) || !f.sinc?.vv || !f.conteudo) throw D.err('ilegivel', r.name); if (f.versao > VER) stop('versao');
    const now = t === 'p' ? C.page.now({ ...f.conteudo, id }) : t === 'b' ? C.book.now({ ...f.conteudo, id }) : f.conteudo; return { f, S: C.full(now, f.sinc) };
  };
  const clean = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Sem título', NAME = { p: i => `Folha-${String(i + 1).padStart(3, '0')}.json`, b: () => 'caderno.json', l: () => 'biblioteca.json' };
  const props = (k, cad, x) => ({ folha: k, ...(cad ? { cad } : {}), ...(want && /^[pblac]/.test(k) ? { cif: '1' } : {}), ...x });
  /* pasta: usa a que existe; se não houver, cria com um id reservado antes, para uma queda no meio não criar duas */
  const folder = async (k, name, parent, cad) => { const r = live(k); if (r) return r; let p = (byKey.get(k) || []).find(q => q.pend); if (!p) { p = { id: await D.newId(), key: k, cad, pend: 1 }; await keep(p); } let f; try { f = await D.folder(p.id, name, parent, props(k, cad)); } catch (e) { if (e.k !== 'existe') throw e; f = await D.meta(p.id); } const o = note(f); await keep(o); return o; };
  const base = async () => { const r = live('r'); return { r, c: await folder('d:cadernos', 'Cadernos', r.id), async copias() { return folder('d:backups', 'Backups', r.id); }, async projetos() { return folder('d:projetos', 'Projetos', r.id); } }; };
  const store = async (k, { name, parent, cad, bytes, mime, old, x }) => {          // cria ou substitui um arquivo e confere
    let f; if (old && (old.cif === want || !/^[pblac]/.test(k))) f = await D.upload({ id: old.id, meta: { name }, bytes, mime });
    else { let p = (byKey.get(k) || []).find(q => q.pend); if (!p) { p = { id: await D.newId(), key: k, cad, pend: 1 }; await keep(p); } f = await D.upload({ id: p.id, create: true, meta: { name, parents: [parent], appProperties: props(k, cad, x) }, bytes, mime }); }
    const o = note(f); o.seen = o.rev; const s = Date.parse(f.modifiedTime) - Date.now(); if (Math.abs(s) > 12e4) skew = s; else skew = 0; await keep(o); if (old && old.id !== o.id) { await D.remove(old.id); await drop(old.id); } return o;     // trocou de aberto para cifrado (ou o contrário): o antigo sai de vez, com as revisões dele
  }; Y.store = store; Y.base = base; Y.sweepRec = id => drop(id);
  const send = async (k, name, parent, cad) => {
    const d = await stamp(k); if (!d) return false; const old = live(k); if (old && old.rev !== old.seen) { later(1); return false; } if (old && old.cif === want) { const cur = await check(old); if (cur.gone || cur.tr || cur.rev !== cur.seen) { later(1); return false; } }
    const vv = C.canon(d.m.sh.vv), bytes = await pack(await fileOf(d)); await store(k, { name, parent, cad, bytes, mime: want ? 'application/octet-stream' : JS, old });
    const m = await meta(k) || d.m; m.on = true; if (C.canon(m.sh.vv) === vv) m.up = false; await putMeta(m); Y.sent++; return true;
  };

  /* ---------- 2. raiz, chave ---------- */
  const root = async () => {
    const l = lives('r'); if (l.length) { await K.conf('raiz', l[0].id); await merge(); return; }
    const known = await K.conf('raiz'), r = known && (R.get(known) || await check({ id: known, key: 'r' })); if (r && r.tr) stop('raiz', { como: 'lixeira' }); if (known) stop('raiz', { como: 'sumiu' });
    const o = await folder('r', Y.NAME, null); await K.conf('raiz', o.id); await base().then(b => b.projetos()); await (await base()).copias(); await N.log(`Pasta “${o.name}” criada no Drive.`);
  };
  /* dois aparelhos conectados no mesmo instante podem criar a mesma pasta: fica a mais antiga, com o conteúdo das duas */
  const merge = async () => { for (const pre of ['r', 'd:', 'f:', 'x:']) for (const [k] of [...byKey]) { if (!k.startsWith(pre) || (pre === 'r' && k !== 'r')) continue; const l = lives(k); for (const x of l.slice(1)) { for (const c of [...R.values()]) if (c.parent === x.id && !c.gone) await keep(note(await D.patch(c.id, {}, { to: l[0].id, from: x.id }), {})); await keep(note(await D.trash(x.id), { wt: 1 })); } } };
  const cipher = async () => {
    const r = live('k'), saved = await K.conf('chave'), lib = live('l'); if (!r) { if (saved && lib?.cif) { const b = await base(), f = await K.conf('chave-arquivo'); await store('k', { name: 'chave.json', parent: b.r.id, bytes: K.utf(JSON.stringify(f)), mime: JS }); want = true; key = saved.key; return; } if (saved) { await K.conf('chave', null); await K.conf('chave-arquivo', null); } want = false; key = null; return; }
    let f = await K.conf('chave-arquivo'); if (r.rev !== r.seen || !f) { f = JSON.parse(K.txt(await D.download(r.id, r.sha))); if (f.formato !== 'folha-chave') throw D.err('ilegivel', r.name); await K.conf('chave-arquivo', f); r.seen = r.rev; await keep(r); }
    if (!saved || saved.id !== f.id) { key = null; want = true; stop('senha'); } key = saved.key; want = !r.off;
    if (r.off && ![...R.values()].some(q => q.cif && !buried(q))) { await D.remove(r.id); await drop(r.id); await K.conf('chave', null); await K.conf('chave-arquivo', null); key = null; await N.log('Criptografia desligada.'); }
  };

  /* ---------- 3. biblioteca ---------- */
  const fresh = r => r && r.rev !== r.seen, library = async () => {
    const d = await stamp('l'); let S = C.full(d.now, d.m.sh), got = []; dead = new Set(Object.keys(S.list.excluidos || {})); for (const r of lives('l').filter(fresh)) { const q = await tryRead(r); if (!q) return false; S = C.lib.join(S, q.S).S; got.push([r, q.S.vv]); }
    dead = new Set(Object.keys(S.list.excluidos || {})); if (!got.length) return true; if (!await applyLib(S)) { later(4000); return false; }
    const m = d.m; m.sh = C.shadow(S); m.on = true; m.up = m.up || got.some(([, vv]) => !C.covers(vv, S.vv)); const here = new Set((await DB.all('books')).map(b => b.id)); for (const id in m.sh.list.cadernos || {}) if (!here.has(id)) m.sh.list.cadernos[id].w = 1; await putMeta(m); for (const [r] of got) { r.seen = r.rev; await keep(r); } await N.changed('l'); return true;
  };
  /* um caderno nunca fica sem folhas: se cada aparelho apagou uma e não sobrou nenhuma, nasce uma em branco, com o mesmo id em todos */
  const blank = async b => { if (b.pages.length) return; let id = 'v' + b.id; while (dead.has('p:' + id) || await DB.get('kv', 'lixo:p:' + id) || await DB.get('kv', 'morto:p:' + id)) id = 'v' + id; if (!await DB.get('pages', id)) await DB.put('pages', { ...F.newPage(b.id, b.paper), id }); b.pages.push(id); };
  const applyLib = async S => {
    const lixo = new Map((await N.trash()).map(v => [v.k + ':' + v.id, v])), mortos = new Map((await N.graves()).map(v => [v.k + ':' + v.id, v])), books = new Map((await DB.all('books')).map(b => [b.id, b])), T = S.list.excluidos || {}, todo = [];
    for (const k in T) { const v = T[k].v, [t, id] = kid(k), L = lixo.get(k), X = mortos.get(k); if (v.how === 'lixeira' ? L && !L.local : X && (X.how === v.how || X.how === 'def')) continue; const b = books.get(t === 'b' ? id : v.b), here = t === 'b' ? !!b : !!b?.pages.includes(id); if (here && !app.may(k, b.id, true)) return false; todo.push([k, t, id, v, b, here, L]); }
    for (const [k, t, id, v, b, here, L] of todo) {
      const { how, ...x } = v; if (how !== 'lixeira') { if (here && t === 'p') { b.pages = b.pages.filter(p => p !== id); await blank(b); await DB.put('books', b); await app.book(b, true); } await N.purge(t, id, how, { ...x, pages: here && t === 'b' ? b.pages : undefined }); if (here && t === 'b') await app.lib(); M.delete(k); continue; }
      if (L) { await N.raw('kv', { id: 'lixo:' + k, v: { ...L, ...x, local: undefined } }); continue; }
      if (t === 'b') { if (here) await N.trashBook(b, x); else await N.raw('kv', { id: 'lixo:' + k, v: { ...x, vazio: true } }); } else { if (here) { b.pages = b.pages.filter(p => p !== id); await blank(b); await DB.put('books', b); await N.trashPage(id, b, x.i, x); await app.book(b, true); } else await N.raw('kv', { id: 'lixo:' + k, v: { ...x, vazio: !await DB.get('pages', id) } }); }
      if (here) await N.log(`${t === 'b' ? `“${v.t}”` : `Uma folha de “${v.bt || ''}”`} foi para a lixeira (${v.by || 'outro aparelho'}).`);
    }
    for (const [k, v] of lixo) if (!T[k] && !v.local) { const [t, id] = kid(k); if (v.vazio) await DB.del('kv', 'lixo:' + k); else await N.restore(t, id, true); await N.log(`${v.t ? `“${v.t}”` : 'Uma folha'} voltou da lixeira.`); }
    for (const [k] of mortos) if (!T[k]) { await DB.del('kv', 'morto:' + k); for (const r of R.values()) if (r.key === k || r.cad === k.slice(2)) { delete r.seen; await K.put('rem', r); } }
    if (S.reg.dias?.v != null) await N.raw('kv', { id: 'lixeira-dias', v: S.reg.dias.v }); await N.raw('kv', { id: 'templates', v: C.sorted(S.list.modelos).map(m => ({ ...m.v, id: m.id })) }); await K.conf('aparelhos', Object.fromEntries(Object.entries(S.list.aparelhos || {}).map(([id, a]) => [id, a.v])));
    await arrange(S); F.emit('lixo'); await app.lib(); return true;
  };
  const tryRead = async r => { try { const q = await read(r); if (r.bad) { delete r.bad; await keep(r); } return q; } catch (e) { if (e.k !== 'ilegivel' && e.k !== 'integridade' && e.k !== 'sumiu') throw e; unsure = true; if (e.k === 'sumiu') { await check(r); later(3000); return null; } r.bad = (r.bad || 0) + 1; if (r.bad === 1) await N.log(`Não consegui ler “${r.name}” no Drive. Nada foi apagado; vou tentar de novo.`, 'erro'); if (r.bad >= 5 && await localHas(r.key)) { r.seen = r.rev; const m = await meta(r.key); if (m) { m.up = true; await putMeta(m); } await N.log(`“${r.name}” estava danificado no Drive e foi refeito com a cópia deste aparelho.`); } await keep(r); later(8000); return null; } };
  const localHas = async k => { const [t, id] = kid(k); return t === 'l' || !!(t === 'p' ? await DB.get('pages', id) : await bookRec(id)); };

  /* ---------- 4. apagado direto no Drive ---------- */
  const gone = async () => {
    const hits = [], books = await DB.all('books'); let on = 0; const proof = async k => { const l = (byKey.get(k) || []).filter(r => !r.pend); if (!l.length || lives(k).length || l.some(r => r.wt)) return false; let r = l[0]; while (!r.tr && !r.gone && R.get(r.parent)) r = R.get(r.parent); r = await check(r); if (r.tr) return true; if (!r.gone) return false; if (Date.now() - r.gone < Y.CONFIRM) { later(Y.CONFIRM + 500); unsure = true; return false; } return true; };
    for (const b of books) { if (dead.has('b:' + b.id)) continue; const m = await meta('b:' + b.id); if (!m?.on) continue; on++; if (await proof('f:' + b.id)) { hits.push(['b', b]); continue; } if (!live('f:' + b.id)) continue; for (const p of b.pages) if (!dead.has('p:' + p) && (await meta('p:' + p))?.on && await proof('p:' + p)) hits.push(['p', b, p]); }
    if (!hits.length) return; const nb = hits.filter(h => h[0] === 'b').length, np = hits.length - nb, C0 = byKey.get('d:cadernos') || [], mass = (nb >= 3 && nb * 2 >= on) || np > 20 || (C0.length && !live('d:cadernos')); if (mass && await K.conf('massa') !== 'apagar') stop('massa', { cadernos: nb, folhas: np, nomes: hits.filter(h => h[0] === 'b').slice(0, 4).map(h => h[1].title) }); await K.conf('massa', null);
    for (const [t, b, p] of hits) { const k = t === 'b' ? 'b:' + b.id : 'p:' + p; if (!app.may(k, b.id, true)) { later(4000); unsure = true; continue; } if (t === 'b') { await N.trashBook(b, { by: 'Google Drive' }); await app.lib(); } else { const i = b.pages.indexOf(p); b.pages = b.pages.filter(x => x !== p); await blank(b); await DB.put('books', b); await N.trashPage(p, b, i, { by: 'Google Drive' }); await app.book(b, true); } dead.add(k); for (const r of R.values()) if (t === 'b' ? r.cad === b.id : r.key === k) { r.wt = 1; await keep(r); } await N.log(t === 'b' ? `“${b.title}” foi apagado no Drive e foi para a lixeira aqui.` : `Uma folha de “${b.title}” foi apagada no Drive e foi para a lixeira aqui.`); }
  };
  /* a pessoa tirou da lixeira do Drive algo que o Folha tinha posto lá: volta aqui também */
  const back = async () => { for (const v of await N.trash()) { const k = v.k + ':' + v.id, rs = byKey.get(v.k === 'b' ? 'f:' + v.id : k) || []; for (const r of rs) if (r.wt && r.st && !buried(r)) { const c = await check(r); if (c.tr || c.gone) continue; delete r.wt; delete r.st; await keep(r); if (v.vazio) await Y.bring(v); await N.restore(v.k, v.id); dead.delete(k); await app.lib(); await N.log(`${v.t ? `“${v.t}”` : 'Uma folha'} voltou da lixeira do Drive.`); break; } else if (r.wt && !r.st && buried(r)) { r.st = 1; await keep(r); } } };

  /* ---------- 5. receber ---------- */
  const fetchBlob = async id => { if (await N.tx(['blobs'], 'readonly', o => o.blobs.getKey(id))) return true; const r = live('a:' + id); if (!r) return false; let b = await D.download(r.id, r.sha), type = r.name.endsWith('.jpg') ? 'image/jpeg' : r.name.endsWith('.webp') ? 'image/webp' : 'image/png'; if (K.isEnc(b)) { if (!key) stop('senha'); b = await K.decrypt(key, b); const n = b.indexOf(0); type = K.txt(b.subarray(0, n)); b = b.slice(n + 1); } await N.raw('blobs', { id, blob: new Blob([b], { type }) }); return true; };
  const pull = async () => {
    const todo = [...R.values()].filter(r => /^[pb]:/.test(r.key) && !r.pend && !buried(r) && fresh(r) && !dead.has(r.key) && !dead.has('b:' + r.cad)).sort((a, b) => (a.key < b.key ? 1 : -1)); let n = 0;                    // folhas antes dos cadernos, quatro por vez
    const one = async r => { const [t, id] = kid(r.key); set('sinc', `Recebendo ${++n} de ${todo.length}`); if (!app.may(r.key, r.cad)) { later(4000); unsure = true; return; } const q = await tryRead(r); if (!q) return; if (!await (t === 'p' ? takePage : takeBook)(id, q, r)) { later(3000); unsure = true; return; } r.seen = r.rev; await keep(r); Y.got++; }; await each(todo.filter(r => r.key[0] === 'p'), one); await each(todo.filter(r => r.key[0] === 'b'), one, 1);
    const lack = await K.conf('faltam') || {}; for (const id in lack) if (await fetchBlob(id).catch(e => { if (e.k === 'integridade' || e.k === 'sumiu') return false; throw e; })) { for (const p of lack[id]) await app.page(await DB.get('pages', p) || { id: p }, true); delete lack[id]; await K.conf('faltam', lack); }
    for (const b of await DB.all('books')) { const m = await meta('b:' + b.id); if (m && Object.values(m.sh.list.folhas || {}).some(x => x.w)) await show(b.id, m); }
  };
  const clashLog = async (k, id, cad, r, clash, mine, other) => {
    if (!clash.length) return; const hard = clash.filter(c => !c.gone), who = other.quem;
    if (k === 'p') { const a = mine && await N.keep(mine, 'neste aparelho', { force: true, pend: hard.length ? 1 : undefined }), b = await N.keep(other.page, hard.length ? 'em ' + who : 'edição de algo apagado em outro aparelho', { force: true, pend: hard.length ? 1 : undefined }); if (hard.length) await addClash({ k, doc: id, b: cad, at: Date.now(), de: who, minha: a, outra: b }); }
    else if (hard.length) await addClash({ k, doc: id, at: Date.now(), de: who, regs: hard.map(c => ({ reg: c.reg, a: c.a, b: c.b, win: c.win })) });
  }, addClash = async c => { await K.lane(async () => { const l = await K.conf('conflitos') || []; l.push({ id: U.uid(), ...c }); await K.conf('conflitos', l); }); await N.log('Mudança no mesmo lugar em dois aparelhos: as duas versões foram guardadas.', 'conflito'); F.emit('conflito'); };
  const lastBy = (S, not) => [...S.log].reverse().find(x => !x.d.startsWith(not + ':'))?.q || 'outro aparelho';
  const takePage = async (id, { f, S: B }, r) => {
    for (let turn = 0; turn < 6; turn++) {
      const d = await stamp('p:' + id), old = d?.obj, m = d?.m || { id: 'p:' + id, sh: C.empty(), up: false }; if (!app.may('p:' + id, r.cad)) return false; const A = d ? C.full(d.now, m.sh) : { vv: {}, reg: {}, list: {}, log: [] }, j = C.page.join(A, B), page = C.page.plain(j.S, id, f.caderno, old), other = C.page.plain(B, id, f.caderno, old);
      if (j.forA || !old) {
        const miss = []; for (const x of F.blobIds(page)) if (!await fetchBlob(x)) miss.push(x); if (miss.length) await K.lane(async () => { const lack = await K.conf('faltam') || {}; for (const x of miss) (lack[x] ||= []).includes(id) || lack[x].push(id); await K.conf('faltam', lack); });
        const okk = await N.tx(['pages', 'kv', 'thumbs'], 'readwrite', o => { const q = { result: true }; o.kv.get('s:p:' + id).onsuccess = e => { if (e.target.result) { q.result = false; return; } o.pages.put(page); o.thumbs.delete(id); }; return q; }); if (!okk) continue;                         // a pessoa mexeu enquanto juntava: refaz com o novo
        if (old && old.items.length) await N.keep(old, 'antes de sincronizar');
      }
      await clashLog('p', id, f.caderno, r, j.clash, old, { page: other, quem: lastBy(B, dev.id) }); const n = { id: 'p:' + id, sh: C.shadow(j.S), up: j.forB, on: true, cad: f.caderno, bl: blobsOf('p', page) }; await putMeta(n); if (j.forA || !old) await app.page(page); return true;
    } return false;
  };
  const takeBook = async (id, { f, S: B }, r) => {
    const d = await stamp('b:' + id), old = d?.obj, m = d?.m || { sh: C.empty() }, A = d ? C.full(d.now, m.sh) : { vv: {}, reg: {}, list: {}, log: [] }, j = C.book.join(A, B); for (const x of [j.S.reg.cover?.v?.img, j.S.reg.paper?.v?.img]) if (x && !await fetchBlob(x)) later(5000);
    if (!old && f.ferramentas && !await DB.kv('bandeja')) await N.raw('kv', { id: 'bandeja', v: f.ferramentas });
    const n = { id: 'b:' + id, sh: C.shadow(j.S), up: j.forB, on: true, cad: id, S: undefined }; if (!await show(id, n, j.S)) return false; await clashLog('b', id, id, r, j.clash, null, { quem: lastBy(B, dev.id) }); return true;
  };
  /* põe o caderno na estante com as folhas que já chegaram; as que ainda vêm ficam anotadas (w) e entram depois */
  const show = async (id, m, S) => {
    const cur = await DB.get('books', id); if (!app.may('b:' + id, id)) { later(4000); return false; } S ||= C.full(C.book.now(cur), m.sh); const have = new Set(await N.tx(['pages'], 'readonly', o => o.pages.getAllKeys())), all = C.sorted(S.list.folhas).map(x => x.id).filter(p => !dead.has('p:' + p)), here = p => have.has(p) && !dead.has('p:' + p); if (all.length && !all.some(here)) { later(5000); return false; }
    const b = C.book.plain(S, id, cur || { opened: Date.now() }, here); if (b.ord == null) b.ord = 1e6; const none = !b.pages.length; await blank(b); if (cur && C.canon(cur) === C.canon(b)) { for (const p in m.sh.list.folhas) if (!here(p)) m.sh.list.folhas[p].w = 1; m.bl = blobsOf('b', b); await putMeta(m); return true; }
    if (await DB.get('kv', 's:b:' + id) || await DB.get('kv', 'lixo:b:' + id)) return false; await N.raw('books', b); for (const p in m.sh.list.folhas) { if (!here(p)) m.sh.list.folhas[p].w = 1; else delete m.sh.list.folhas[p].w; } m.bl = blobsOf('b', b); await putMeta(m); if (none) await N.changed('b:' + id); if (!cur) { await arrange(); await N.changed('l'); } await app.book(b, !cur || cur.pages.join() !== b.pages.join()); return true;
  };

  /* ordem da estante igual à da biblioteca; quem não está nela vai para o fim */
  const arrange = async S => { const l = S ? S.list.cadernos : (await meta('l'))?.sh.list.cadernos, pos = new Map(C.sorted(l).map((x, i) => [x.id, i])), all = (await DB.all('books')).sort((a, b) => (pos.get(a.id) ?? 1e6) - (pos.get(b.id) ?? 1e6) || (a.ord ?? 0) - (b.ord ?? 0) || (a.id < b.id ? -1 : 1)); for (const [i, b] of all.entries()) if (b.ord !== i) { b.ord = i; await N.raw('books', b); } };

  /* ---------- 6. enviar ---------- */
  const users = async () => { const u = new Map(); for (const m of await K.all('meta')) for (const b of m.bl || []) { u.has(b) || u.set(b, new Set()); u.get(b).add(m.cad); } for (const l of [await DB.kv('templates') || []]) for (const t of l) if (t.paper?.img) { u.has(t.paper.img) || u.set(t.paper.img, new Set()); u.get(t.paper.img).add('modelos'); } return u; };
  /* algo que voltou da lixeira do Folha: tira da lixeira do Drive; se lá já não existe, esquece o registro e envia de novo */
  const revive = async (k, force) => {
    const l = (byKey.get(k) || []).filter(r => !r.pend); if (lives(k).length || !l.length || (!force && !l.some(r => r.wt))) return;
    for (const r of l) {
      const c = r.gone ? r : await check(r); if (c.gone) { for (const q of [...R.values()]) if (q.parent === c.id && !q.gone && !q.pend) await check(q); await drop(c.id); continue; }
      if (c.tr) { const o = note(await D.trash(c.id, false)); await keep(o); } await unmark(); if (!buried(R.get(c.id))) return;
    }
  };
  /* some a marca "foi o Folha que pôs na lixeira" de tudo o que está vivo e sem registro de exclusão */
  const unmark = async () => { for (const r of R.values()) if ((r.wt || r.st) && !buried(r) && !dead.has('b:' + r.cad) && !dead.has(r.key)) { delete r.wt; delete r.st; await keep(r); } };
  const putBlob = async (id, cad, parent) => { if (live('a:' + id)?.cif === want) return true; const q = await DB.get('blobs', id); if (!q) return false; let bytes = new Uint8Array(await q.blob.arrayBuffer()); const type = q.blob.type || 'image/png', ext = /jpe?g/.test(type) ? 'jpg' : /webp/.test(type) ? 'webp' : /png/.test(type) ? 'png' : /gif/.test(type) ? 'gif' : 'img'; if (want) { const h = K.utf(type), o = new Uint8Array(h.length + 1 + bytes.length); o.set(h); o.set(bytes, h.length + 1); bytes = await K.encrypt(key, o); } await store('a:' + id, { name: want ? id + '.cifrado' : id + '.' + ext, parent, cad, bytes, mime: want ? 'application/octet-stream' : type, old: live('a:' + id) }); Y.sent++; return true; };
  const push = async libOk => {
    const B = await base(); if (libOk && ((await stamp('l')).m.up || !live('l') || live('l').cif !== want)) { for (const t of await DB.kv('templates') || []) if (t.paper?.img) await putBlob(t.paper.img, 'modelos', (await folder('x:modelos', 'Modelos', B.r.id)).id); await send('l', NAME.l(), B.r.id); }
    if (libOk) await bury(); const books = (await DB.all('books')).filter(b => !dead.has('b:' + b.id)).sort((a, b) => (b.opened || 0) - (a.opened || 0)), used = new Set(), nameOf = new Map(); for (const b of [...books].sort((a, b) => a.created - b.created || (a.id < b.id ? -1 : 1))) { let n = clean(b.title), i = 1; while (used.has(n.toLowerCase())) n = `${clean(b.title)} (${++i})`; used.add(n.toLowerCase()); nameOf.set(b.id, want ? 'Caderno ' + b.id.slice(-6) : n); }     // dois cadernos com o mesmo nome ganham (2), (3)… igual em todos os aparelhos
    
    let n = 0; for (const b of books) {
      const fk = 'f:' + b.id; await revive(fk); if (!live(fk) && (byKey.get(fk) || []).some(r => !r.pend)) { later(3000); continue; }                                 // sumiu do Drive e ainda não há certeza: espera
      const mb = (await stamp('b:' + b.id))?.m; if (!mb) continue; const all = C.sorted(mb.sh.list.folhas).map(x => x.id), pages = []; for (const p of b.pages) { if (dead.has('p:' + p)) continue; const m = await meta('p:' + p) || (await stamp('p:' + p))?.m; if (m) pages.push([p, m]); }
      const need = pages.filter(([p, m]) => m.up || live('p:' + p)?.cif !== want), imgs = [...new Set([...(mb.bl || []), ...pages.flatMap(([, m]) => m.bl || [])])].filter(i => live('a:' + i)?.cif !== want), bk = mb.up || live('b:' + b.id)?.cif !== want;
      const f = live(fk), nm = nameOf.get(b.id); if (f && !need.length && !imgs.length && !bk && f.name === nm) { await rename(all); continue; } const dir = f || await folder(fk, nm, B.c.id, b.id); if (dir.name !== nm) await keep(note(await D.patch(dir.id, { name: nm })));
      if (imgs.length) { await revive('x:' + b.id, true); const x = await folder('x:' + b.id, 'assets', dir.id, b.id); for (const i of imgs) { set('sinc', 'Enviando imagens'); await putBlob(i, b.id, x.id); } }
      await each(need, async ([p]) => { set('sinc', `Enviando ${++n}`); const k = 'p:' + p; await revive(k); if (!live(k) && (byKey.get(k) || []).some(r => !r.pend)) { later(3000); return; } await send(k, want ? p.slice(-8) + '.cifrado' : NAME.p(Math.max(0, all.indexOf(p))), dir.id, b.id); });
      if (bk) { const l = byKey.get('b:' + b.id) || []; if (!lives('b:' + b.id).length) for (const r of l) if (!r.pend) await drop(r.id); await send('b:' + b.id, want ? 'caderno.cifrado' : NAME.b(), dir.id, b.id); }
      const ch = C.sum([b.cover, b.title, b.finish || 0, want]); if (mb.ch !== ch || !live('c:' + b.id)) { const c = await app.cover(b).catch(() => null); if (c) { let bytes = new Uint8Array(await c.arrayBuffer()); if (want) bytes = await K.encrypt(key, bytes); await store('c:' + b.id, { name: want ? 'preview.cifrado' : 'preview.' + (c.type === 'image/webp' ? 'webp' : 'png'), parent: dir.id, cad: b.id, bytes, mime: want ? 'application/octet-stream' : c.type, old: live('c:' + b.id) }); const m = await meta('b:' + b.id); m.ch = ch; await putMeta(m); } }
      await rename(all);
    }
    if (libOk && (await stamp('l')).m.up) await send('l', NAME.l(), B.r.id);
  };
  const rename = async all => { if (want) return; for (const [i, p] of all.entries()) { const r = live('p:' + p); if (r && r.name !== NAME.p(i)) await keep(note(await D.patch(r.id, { name: NAME.p(i) }))); } };
  /* leva as exclusões ao Drive. Lixeira: vai para a lixeira de lá. Definitiva ou vencida: apaga cada arquivo do Folha de vez; a pasta, já vazia,
     vai para a lixeira, porque pode ter dentro algo que a pessoa pôs lá e que o Folha não enxerga */
  const bury = async () => {
    const lixo = await N.trash(), graves = await N.graves(), complete = !unsure && ![...R.values()].some(r => /^[pbl]/.test(r.key) && !r.pend && !buried(r) && fresh(r) && !dead.has(r.key) && !dead.has('b:' + r.cad)); let u = null;
    const move = async (cad, keepIn) => { u ||= await users(); for (const r of [...R.values()]) { if (!r.key.startsWith('a:') || r.cad !== cad || r.gone || r.pend) continue; const o = [...(u.get(r.key.slice(2)) || [])].find(x => x !== cad && keepIn(x)); if (!o) continue; const dir = o === 'modelos' ? await folder('x:modelos', 'Modelos', live('r').id) : live('f:' + o) && await folder('x:' + o, 'assets', live('f:' + o).id, o); if (!dir) continue; const f = await D.patch(r.id, { appProperties: { cad: o }, ...(r.tr ? { trashed: false } : {}) }, { to: dir.id, from: r.parent }); await keep(note(f)); } }, act = new Set((await DB.all('books')).map(b => b.id)); act.add('modelos');
    for (const v of lixo) { if (v.local) continue; const fk = v.k === 'b' ? 'f:' + v.id : 'p:' + v.id, l = lives(fk); if (!l.length) { for (const r of byKey.get(fk) || []) if (!r.pend && !r.st) { r.wt = r.st = 1; await keep(r); } continue; } if (l.some(r => r.wt && r.st)) continue; if (v.k === 'b') await move(v.id, x => act.has(x)); for (const r of l) { await keep(note(await D.trash(r.id), { wt: 1, st: 1 })); Y.cut++; } if (v.k === 'b') for (const r of R.values()) if (r.cad === v.id) { r.wt = 1; await keep(r); } }
    if (!complete) return; const trashB = new Set(lixo.filter(v => v.k === 'b').map(v => v.id));
    for (const v of graves) {
      const mine = [...R.values()].filter(r => v.k === 'b' ? r.cad === v.id : r.key === 'p:' + v.id); if (!mine.length) continue; if (v.k === 'b') await move(v.id, x => x !== v.id && (act.has(x) || trashB.has(x)));
      for (const r of [...R.values()].filter(r => (v.k === 'b' ? r.cad === v.id : r.key === 'p:' + v.id) && !/^[fx]:/.test(r.key))) { if (!r.gone) { await D.remove(r.id); Y.cut++; } await drop(r.id); }
      for (const k of v.k === 'b' ? ['x:' + v.id, 'f:' + v.id] : []) for (const r of byKey.get(k) || []) { if (!r.gone && !r.tr && !r.pend) try { await D.trash(r.id); } catch (e) { if (e.k !== 'sumiu') throw e; } await drop(r.id); }
    }
  };

  /* ---------- 7. limpeza: só com tudo lido e conferido ---------- */
  Y.clean = async force => {
    const last = await K.conf('limpeza') || 0; if (unsure || (!force && Date.now() - last < 864e5)) return 0; let n = 0; const days = await N.days() * 864e5, u = await users(), vs = new Set(Object.values(await K.conf('imagens-versoes') || {}).flat()), books = new Set((await DB.all('books')).map(b => b.id)), listed = new Set(); for (const b of await DB.all('books')) for (const p in (await meta('b:' + b.id))?.sh.list.folhas || {}) listed.add(p); const lixo = new Set((await N.trash()).map(v => v.k + ':' + v.id));
    for (const r of [...R.values()]) {
      const [t, id] = kid(r.key); if (r.pend) { if (!r.ct && Date.now() - (r.at ||= Date.now()) > 864e5) { await D.remove(r.id); await drop(r.id); n++; } else await K.put('rem', r); continue; } if (r.gone) { if (!books.has(r.cad)) await drop(r.id); continue; }
      if (t === 'a') { if (u.has(id) || vs.has(id)) { if (r.orf) { delete r.orf; await keep(r); } continue; } if (!r.orf) { r.orf = Date.now(); await keep(r); } if (Date.now() - r.orf >= (force === 'ja' ? 0 : days)) { await D.remove(r.id); await drop(r.id); n++; } continue; }          // espera o prazo da lixeira: desfazer e versões ainda podem pedir a imagem
      if (t === 'p' && books.has(r.cad) && !listed.has(id) && !lixo.has(r.key) && !buried(r)) { if (!r.orf) { r.orf = Date.now(); await keep(r); } else if (Date.now() - r.orf > (force === 'ja' ? 0 : 864e5)) { await keep(note(await D.trash(r.id), { wt: 1 })); n++; } continue; } if (r.orf) { delete r.orf; await keep(r); }
      if (t === 'x' && !buried(r) && ![...R.values()].some(q => q.parent === r.id)) { await keep(note(await D.trash(r.id), { wt: 1 })); n++; }
    }
    for (const k of new Set([...R.values()].map(r => r.key))) if (/^[pblac]/.test(k)) { const l = lives(k); if (l.length > 1 && l.every(r => !/^[pbl]/.test(k) || r.seen === r.rev)) for (const r of l.slice(1)) { await keep(note(await D.trash(r.id), { wt: 1 })); n++; } }
    await K.conf('limpeza', Date.now()); if (n) await N.log(`Limpeza: ${n} arquivo${n > 1 ? 's' : ''} sem uso ${n > 1 ? 'removidos' : 'removido'} do Drive.`); return n;
  };

  /* ---------- conta ---------- */
  const account = async () => {
    const a = await D.about(), c = await K.conf('conta'), u = { id: a.user.permissionId, email: a.user.emailAddress, nome: a.user.displayName }; Y.quota = a.storageQuota || null; await K.conf('espaco', Y.quota); if (c && c.id !== u.id) { await K.conf('conta-nova', u); stop('conta', { antiga: c.email, nova: u.email }); }
    if (!c) await K.conf('conta', u); G.mail = u.email; return u;
  };
  /* começar com outra conta: os cadernos daqui vão junto; exclusões e índice da conta anterior não */
  Y.useNew = async () => { const u = await K.conf('conta-nova'); await app.safety('antes de trocar de conta'); await unlink(); await K.conf('conta', u); await K.conf('conta-nova', null); Y.ask = null; };
  const unlink = async () => { await K.clear('rem'); await K.clear('meta'); R = new Map(); M.clear(); reindex(); for (const k of ['marcador', 'raiz', 'listado', 'chave', 'chave-arquivo', 'massa', 'faltam', 'aparelhos', 'primeira', 'limpeza']) await K.conf(k, null); for (const v of await N.trash()) await N.raw('kv', { id: `lixo:${v.k}:${v.id}`, v: { ...v, local: true } }); for (const v of await N.graves()) await DB.del('kv', `morto:${v.k}:${v.id}`); };
  Y.leave = async () => { await G.forget(); await K.conf('ligado', false); Y.ask = null; set('local'); };                                      // guarda o índice: reconectar a mesma conta não duplica nada
  Y.answer = async (tipo, a, x) => {
    if (tipo === 'raiz') { const id = await K.conf('raiz'); if (a === 'restaurar') { const o = note(await D.trash(id, false)); await keep(o); } if (a === 'recriar') { await app.safety('antes de refazer a pasta do Drive'); const dv = await K.conf('aparelhos'); await unlink(); await K.conf('aparelhos', dv); await K.conf('primeira', true); } }
    if (tipo === 'massa') { if (a === 'apagar') await K.conf('massa', 'apagar'); else { for (const k of [...byKey.keys()].filter(k => /^(d:|f:|p:)/.test(k))) { if (k[0] !== 'd' && dead.has((k[0] === 'f' ? 'b:' : 'p:') + k.slice(2))) continue; await revive(k, true); if (!live(k) && !(byKey.get(k) || []).length) for (const m of await K.all('meta')) if (m.id === k || m.cad === k.slice(2)) { m.up = true; m.on = false; await putMeta(m); } } } }
    if (tipo === 'senha') { const f = await K.conf('chave-arquivo'), k = f && await K.openKey(x, f); if (!k) throw new Error('Senha incorreta.'); await K.conf('chave', { id: f.id, key: k }); }
    if (tipo === 'copia') await K.conf('sem-copia', true);
    Y.ask = null; const r = Y.run(); return tipo === 'senha' ? true : r;                 // a senha certa libera a janela; os cadernos chegam depois
  };
  Y.encrypt = async pass => { await index(); if (live('k')) throw new Error('A criptografia já está ligada.'); const { key: k, file } = await K.newKey(pass), b = await base(); await K.conf('chave-arquivo', file); await store('k', { name: 'chave.json', parent: b.r.id, bytes: K.utf(JSON.stringify(file)), mime: JS }); await K.conf('chave', { id: file.id, key: k }); await N.log('Criptografia ligada. Reenviando os cadernos cifrados.'); return Y.run(); };
  Y.decrypt = async () => { const r = live('k'); if (!r) return; await keep(note(await D.patch(r.id, { appProperties: { off: '1' } }))); await N.log('Desligando a criptografia.'); return Y.run(); };
  Y.repass = async (old, pass) => { const r = live('k'), f = await K.repass(old, pass, await K.conf('chave-arquivo')); if (!f) throw new Error('Senha atual incorreta.'); await store('k', { name: 'chave.json', bytes: K.utf(JSON.stringify(f)), mime: JS, old: r }); await K.conf('chave-arquivo', f); await N.log('Senha da criptografia trocada.'); };
  Y.crypto = () => want && !!live('k'); Y.renameRoot = async name => { const r = live('r'); if (r) await keep(note(await D.patch(r.id, { name: clean(name) }))); };
  Y.expel = async id => { const d = await K.conf('aparelhos') || {}; if (d[id]) { d[id] = { ...d[id], fora: true }; await K.conf('aparelhos', d); await N.changed('l'); } };
  /* traz do Drive o conteúdo de algo que está na lixeira e nunca passou por este aparelho */
  Y.bring = async v => {
    const page = async r => { const { f, S } = await read(r); const id = r.key.slice(2), p = C.page.plain(S, id, f.caderno, null); for (const x of F.blobIds(p)) { const a = (byKey.get('a:' + x) || []).find(q => !q.gone); if (a && !await N.tx(['blobs'], 'readonly', o => o.blobs.getKey(x))) { const was = a.tr; a.tr = false; const par = R.get(a.parent); try { await fetchAny(x, a); } finally { a.tr = was; } } } await N.raw('pages', p); await putMeta({ id: r.key, sh: C.shadow(S), up: false, on: true, cad: f.caderno, bl: blobsOf('p', p) }); r.seen = r.rev; await keep(r); return id; };
    if (v.k === 'p') { const r = (byKey.get('p:' + v.id) || []).find(q => !q.gone && !q.pend); if (!r) return false; await page(r); await N.raw('kv', { id: 'lixo:p:' + v.id, v: { ...v, vazio: undefined } }); return true; }
    const rb = (byKey.get('b:' + v.id) || []).find(q => !q.gone && !q.pend); if (!rb) return false; const got = new Set(); for (const r of [...R.values()].filter(q => q.cad === v.id && q.key.startsWith('p:') && !q.gone && !q.tr && !q.pend)) got.add(await page(r)); const { S } = await read(rb), b = C.book.plain(S, v.id, { opened: Date.now() }, p => got.has(p)); if (!b.pages.length) return false; for (const x of blobsOf('b', b)) { const a = (byKey.get('a:' + x) || []).find(q => !q.gone); if (a) await fetchAny(x, a); }
    const sh = C.shadow(S); for (const p in sh.list.folhas) if (!got.has(p)) sh.list.folhas[p].w = 1; await putMeta({ id: 'b:' + v.id, sh, up: false, on: true, cad: v.id, bl: blobsOf('b', b) }); rb.seen = rb.rev; await keep(rb); await N.raw('kv', { id: 'lixo:b:' + v.id, v: { ...v, book: b, vazio: undefined } }); return true;
  };
  const fetchAny = async (id, r) => { let b = await D.download(r.id, r.sha), type = /\.jpg$/.test(r.name) ? 'image/jpeg' : /\.webp$/.test(r.name) ? 'image/webp' : 'image/png'; if (K.isEnc(b)) { b = await K.decrypt(key, b); const n = b.indexOf(0); type = K.txt(b.subarray(0, n)); b = b.slice(n + 1); } await N.raw('blobs', { id, blob: new Blob([b], { type }) }); };

  /* ---------- a rodada ---------- */
  Y.count = async () => {                                                       // só o que está na estante conta como pendente
    const fl = N.on ? await flags() : [], act = new Set(['l']); for (const b of N.on ? await DB.all('books') : []) { act.add('b:' + b.id); for (const p of b.pages) act.add('p:' + p); }
    const ups = new Set(fl.filter(k => act.has(k) && (k !== 'l' || fl.length === 1))); for (const m of await K.all('meta')) if (m.up && act.has(m.id)) ups.add(m.id); return Y.pend = ups.size;
  };
  const text = { rede: 'Sem conexão com o Google. Suas mudanças estão salvas aqui e seguem depois.', cheio: 'O Google Drive está sem espaço. As mudanças ficam salvas aqui.', servidor: 'O Google Drive não respondeu direito. Vou tentar de novo.', negado: 'O Google recusou um pedido. Vou tentar de novo.', integridade: 'Um arquivo chegou incompleto. Vou tentar de novo.', ilegivel: 'Um arquivo do Drive não pôde ser lido. Nada foi apagado.' };
  const once = async (scan, tidy) => {
    dev = await N.device(); again = 0; unsure = false; Y.got = Y.sent = Y.cut = 0; if (!R.size) { for (const r of await K.all('rem')) R.set(r.id, r); reindex(); }
    set('sinc', 'Conferindo o Drive'); await account(); const first = !await K.conf('primeira'); if (first && !await K.conf('sem-copia')) await app.safety('antes da primeira sincronização'); const mark = await index(scan || first || Date.now() - (await K.conf('listado') || 0) > 864e5); await root(); await cipher();
    if (first) { if (lives('l').length || [...byKey.keys()].some(k => k.startsWith('b:'))) for (const b of await DB.all('books')) if (await N.pristine(b)) { await N.trashBook(b, { local: true, by: 'cadernos de exemplo' }); await app.lib(); } await K.conf('primeira', true); }
    await cover(); await stampAll(); const libOk = await library(), me = (await K.conf('aparelhos') || {})[dev.id]; if (me?.fora) { const d = await K.conf('aparelhos'); await N.newDevice(); await Y.leave(); stop('removido'); }
    if (libOk) { await unmark(); await back(); await gone(); await N.expire(clock()); } await pull(); await push(libOk); await Y.clean(tidy); await K.conf('marcador', mark);
  };
  let running = null, queue = null; Y.run = (o = {}) => {
    if (running) { queue = { ...queue, ...o }; return running; }
    return running = (async () => {
      let ok = false; try { if (!N.on || !await K.conf('ligado')) { set('local'); return false; } if (navigator.onLine === false) throw D.err('rede'); if (!G.ok()) throw D.err('auth'); const work = async () => { for (let i = 0; i < 4; i++) { await once(o.scan && !i, o.tidy); if (again !== 1) break; } }; if (navigator.locks) { const got = await navigator.locks.request('folha-sinc', { ifAvailable: true }, async l => { if (!l) return false; await work(); return true; }); if (!got) return false; } else await work();
        Y.last = Date.now(); await K.conf('ultima', Y.last); Y.ask = null; ok = true; if (Y.got || Y.sent || Y.cut) await N.log([Y.sent && `${Y.sent} enviado${Y.sent > 1 ? 's' : ''}`, Y.got && `${Y.got} recebido${Y.got > 1 ? 's' : ''}`, Y.cut && `${Y.cut} excluído${Y.cut > 1 ? 's' : ''}`].filter(Boolean).join(' · ')); await Y.count(); set(Y.pend ? 'espera' : 'ok', Y.pend ? 'Falta enviar ' + Y.pend : '');
      } catch (e) { await Y.count().catch(() => { }); if (e.ask) { Y.ask = e.ask; set('pausa', e.ask.tipo); } else if (e.k === 'auth') set('entrar'); else if (e.k === 'rede') set('off', text.rede); else { if (!e.k) console.error(e); Y.err = e; if (Y.lastErr !== (e.k || e.message)) await N.log(text[e.k] || 'Erro inesperado: ' + e.message, 'erro'); Y.lastErr = e.k || e.message; set('erro', text[e.k] || 'Algo falhou na sincronização. Suas mudanças estão salvas aqui.'); } }
      finally { running = null; } if (ok) Y.lastErr = null; const q = queue; queue = null; if (q) return Y.run(q); if (Y.auto && ok && again) Y.soon(Math.max(again, 1500)); else if (Y.auto && !ok && ['erro', 'off'].includes(Y.st)) Y.soon(Y.back = Math.min(3e5, (Y.back || 7500) * 2)); if (ok) Y.back = 0; return ok;
    })();
  };
  let timer = null, due = 0; Y.soon = (ms = 4000) => { const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = setTimeout(() => { timer = null; Y.run(); }, ms); }; Y.quiet = () => { clearTimeout(timer); timer = null; };
  F.on('expurgo', ks => ks.forEach(k => M.delete(k)));
  Y.reset = () => { R = new Map(); byKey = new Map(); M.clear(); };
  Y.stats = async () => { const l = [...R.values()].filter(r => !r.pend && !r.gone && !/^[rdfx]/.test(r.key)), s = a => a.reduce((n, r) => n + r.size, 0), up = l.filter(r => !buried(r)); return { arquivos: up.length, bytes: s(up.filter(r => !/^s/.test(r.key))), copias: s(up.filter(r => /^s/.test(r.key))), lixo: l.filter(buried).length, lixoBytes: s(l.filter(buried)) }; };
  D.token = () => G.token(); D.expired = t => G.expired(t);
})();
;
/* ===== js/copias.js ===== */
/* Folha — cópias de segurança. Independentes da sincronização: uma cópia é uma foto da biblioteca num momento, num arquivo só (.folhabk), que
   nunca é confundida com um caderno ativo. Cada parte leva o resumo SHA-256, então dá para conferir se a cópia está inteira.
     arquivo: 'FOLHABK1' · tamanho do cabeçalho · cabeçalho (sem nomes) · índice · partes. Com senha, índice e partes vão cifrados. */
(function () {
  const F = window.Folha, U = F.u, DB = F.db, K = F.cofre, N = F.local, C = F.mescla, P = F.copias = {}, MAGIC = 'FOLHABK1', EXT = P.EXT = '.folhabk';
  const u32 = n => new Uint8Array(new Uint32Array([n]).buffer), pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer()), zip = b => typeof CompressionStream === 'undefined' ? null : pipe(b, new CompressionStream('gzip')), unzip = b => pipe(b, new DecompressionStream('gzip'));
  const when = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/[/:]/g, '-').replace(', ', ' '); P.name = t => `Folha ${when(t)}${EXT}`;

  /* ---------- montar ---------- */
  P.make = async (why, { pass, account } = {}) => {
    const books = (await DB.all('books')).sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)), at = Date.now(), parts = [], index = { cadernos: [], entradas: [], aparelho: await N.me(), motivo: why }; let cifra = null, key = null, pos = 0;
    if (pass) { const k = await K.newKey(pass); key = k.key; cifra = k.file; } else if (account) { const k = await K.conf('chave'); if (k) { key = k.key; cifra = await K.conf('chave-arquivo'); } }
    const put = async (t, id, bytes, x = {}) => { const sha = await K.sha(bytes); let z = 0; if (t !== 'a') { const q = await zip(bytes); if (q && q.length < bytes.length) { bytes = q; z = 1; } } if (key) bytes = await K.encrypt(key, bytes); parts.push(new Blob([bytes])); index.entradas.push({ t, id, at: pos, n: bytes.length, sha, z, ...x }); pos += bytes.length; }, js = o => K.utf(JSON.stringify(o)), blobs = new Set();
    const see = b => { for (const i of [b.cover?.img, b.paper?.img]) if (i) blobs.add(i); };
    for (const b of books) { index.cadernos.push({ id: b.id, nome: b.title, folhas: b.pages.length }); see(b); await put('b', b.id, js(b)); for (const id of b.pages) { const p = await DB.get('pages', id); if (!p) continue; F.blobIds(p).forEach(i => blobs.add(i)); await put('p', id, js(p)); } }
    const m = await DB.kv('templates') || []; for (const t of m) if (t.paper?.img) blobs.add(t.paper.img); await put('m', 'modelos', js(m)); await put('j', 'bandeja', js(await DB.kv('bandeja') || null));
    for (const id of blobs) { const r = await DB.get('blobs', id); if (r) await put('a', id, new Uint8Array(await r.blob.arrayBuffer()), { mime: r.blob.type }); }
    let ix = js(index); ix = (await zip(ix)) || ix; const z = typeof CompressionStream !== 'undefined'; if (key) ix = await K.encrypt(key, ix); const head = js({ formato: 'folha-copia', versao: 1, criada: at, cifra, indice: ix.length, z, sha: await K.sha(ix) });
    return { blob: new Blob([MAGIC, u32(head.length), head, ix, ...parts], { type: 'application/octet-stream' }), at, n: books.length, cif: !!key };
  };

  /* ---------- abrir e conferir ---------- */
  P.head = async blob => { try { const h = new Uint8Array(await blob.slice(0, 12).arrayBuffer()); if (K.txt(h.subarray(0, 8)) !== MAGIC) throw 0; const n = new Uint32Array(h.slice(8, 12).buffer)[0], head = JSON.parse(K.txt(await blob.slice(12, 12 + n).arrayBuffer())); if (head.formato !== 'folha-copia') throw 0; return { ...head, from: 12 + n }; } catch (e) { throw new Error('Este arquivo não é uma cópia de segurança do Folha.'); } };
  P.open = async (blob, pass) => {
    const h = await P.head(blob); if (h.versao > 1) throw new Error('Esta cópia foi feita por uma versão mais nova do Folha. Atualize o aplicativo.'); let key = null, ix = new Uint8Array(await blob.slice(h.from, h.from + h.indice).arrayBuffer()); if (ix.length !== h.indice || await K.sha(ix) !== h.sha) throw new Error('A cópia está danificada ou incompleta.');
    if (h.cifra) { const k = await K.conf('chave'); if (k && k.id === h.cifra.id) key = k.key; else { if (pass == null) throw Object.assign(new Error('Esta cópia pede senha.'), { code: 'senha' }); key = await K.openKey(pass, h.cifra); if (!key) throw Object.assign(new Error('Senha incorreta.'), { code: 'senha' }); } ix = await K.decrypt(key, ix); } if (h.z) ix = await unzip(ix);
    const index = JSON.parse(K.txt(ix)), base = h.from + h.indice, read = async e => { let b = new Uint8Array(await blob.slice(base + e.at, base + e.at + e.n).arrayBuffer()); if (b.length !== e.n) throw new Error('A cópia está incompleta.'); try { if (key) b = await K.decrypt(key, b); if (e.z) b = await unzip(b); } catch (x) { throw new Error('A cópia está danificada.'); } if (await K.sha(b) !== e.sha) throw new Error('A cópia está danificada.'); return b; };
    return { ...index, criada: h.criada, cifrada: !!h.cifra, read, json: async e => JSON.parse(K.txt(await read(e))) };
  };
  P.verify = async (blob, pass) => { const c = await P.open(blob, pass); for (const e of c.entradas) await c.read(e); return { partes: c.entradas.length, cadernos: c.cadernos.length, criada: c.criada }; };

  /* ---------- guardar neste aparelho: arquivos grandes no OPFS quando o navegador permite; senão, no banco ---------- */
  const room = async () => { try { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('copias', { create: true }); return d; } catch (e) { return null; } };
  P.keep = async (c, why, auto) => {
    const id = String(c.at).padStart(14, '0') + Math.random().toString(36).slice(2, 6), rec = { id, at: c.at, why, auto: !!auto, bytes: c.blob.size, n: c.n, cif: c.cif }; const d = await room(); let done = false;
    if (d) try { const h = await d.getFileHandle(id, { create: true }); if (h.createWritable) { const w = await h.createWritable(); await w.write(c.blob); await w.close(); done = (await h.getFile()).size === c.blob.size; } if (!done) await d.removeEntry(id); } catch (e) { try { await d.removeEntry(id); } catch (x) { } }
    rec.onde = done ? 'opfs' : 'idb'; if (!done) rec.buf = await c.blob.arrayBuffer(); await K.put('copias', rec); return rec;
  };
  P.local = async () => (await K.all('copias')).map(({ buf, ...r }) => r).sort((a, b) => b.at - a.at);
  P.load = async id => { const r = await K.get('copias', id); if (!r) throw new Error('Esta cópia não está mais aqui.'); if (r.buf) return new Blob([r.buf]); const d = await room(); try { return await (await d.getFileHandle(id)).getFile(); } catch (e) { throw new Error('O navegador apagou esta cópia.'); } };
  P.remove = async id => { const r = await K.get('copias', id); await K.del('copias', id); if (r?.onde === 'opfs') try { await (await room()).removeEntry(id); } catch (e) { } };

  /* ---------- no Drive, na pasta Backups ---------- */
  P.drive = () => F.sinc.recs().filter(r => r.key.startsWith('s:') && !r.pend && !F.sinc.buried(r)).map(r => ({ id: r.id, at: +r.key.slice(2).split('-')[0] || Date.parse(r.ct), bytes: r.size, name: r.name, auto: r.auto })).sort((a, b) => b.at - a.at);
  P.toDrive = async (c, auto) => { const Y = F.sinc, dir = await (await Y.base()).copias(); return Y.store(`s:${c.at}-${U.uid().slice(-5)}`, { name: P.name(c.at), parent: dir.id, bytes: new Uint8Array(await c.blob.arrayBuffer()), mime: 'application/octet-stream', x: auto ? { auto: '1' } : undefined }); };
  P.fromDrive = async id => { const r = F.sinc.recs().find(q => q.id === id); return new Blob([await F.drive.download(id, r?.sha)]); };
  P.dropDrive = async id => { await F.drive.remove(id); await F.sinc.sweepRec(id); };

  /* ---------- criar, com prazo e limite ---------- */
  const KEEP = P.KEEP = 5; P.create = async ({ why = 'feita por você', pass, drive, here = true, auto } = {}) => {
    if (!N.on) throw new Error('Este navegador não deixou guardar cópias.'); await F.edit?.save?.(); const c = await P.make(why, { pass, account: !!drive }); let last = null;
    if (here) { await P.keep(c, why, auto); if (auto) for (const r of (await P.local()).filter(r => r.auto).slice(KEEP)) await P.remove(r.id); } if (drive) { try { await P.toDrive(c, auto); if (auto) for (const r of P.drive().filter(r => r.auto).slice(KEEP)) await P.dropDrive(r.id); } catch (e) { last = e; } }
    await K.conf('copia-ultima', c.at); await N.log(`Cópia de segurança ${why} (${c.n} caderno${c.n === 1 ? '' : 's'})${last ? ', só neste aparelho' : ''}.`, 'copia'); F.emit('copias'); if (last && !here) throw last; return c;
  };
  P.safety = async why => { if (!(await DB.all('books')).length) return; let c; try { c = await P.make(why); await P.keep(c, why); } catch (e) { throw Object.assign(new Error('copia'), { ask: { tipo: 'copia' } }); } await N.log(`Cópia de segurança ${why}.`, 'copia'); const l = (await P.local()).filter(r => /^antes/.test(r.why)); for (const r of l.slice(4)) await P.remove(r.id); F.emit('copias'); };
  const SPAN = { dia: 864e5, semana: 7 * 864e5, mes: 30 * 864e5 }; P.plan = async () => ({ freq: 'semana', drive: false, ...(await K.conf('copia-plano') || {}) }); P.setPlan = async x => K.conf('copia-plano', { ...await P.plan(), ...x });
  P.due = async () => { const p = await P.plan(), last = await K.conf('copia-ultima') || 0, moved = await K.conf('mexeu') || 0; return !!SPAN[p.freq] && moved > last && Date.now() - last > SPAN[p.freq] && (await DB.all('books')).length > 0; };
  P.auto = async () => { if (!N.on || !await P.due()) return false; const p = await P.plan(), on = p.drive && F.sinc.live('r') && F.google.ok(); try { await P.create({ why: 'automática', auto: true, drive: on }); return true; } catch (e) { return false; } };

  /* ---------- restaurar ----------
     'voltar': os cadernos da cópia voltam a ser o que eram; o que há hoje fica guardado antes (cópia de segurança e versões), e cadernos criados
     depois da cópia não são tocados. 'juntar': a cópia entra ao lado, como cadernos novos. */
  P.restore = async (blob, { pass, mode = 'voltar', ids } = {}) => {
    const c = await P.open(blob, pass); for (const e of c.entradas) await c.read(e);                    // confere tudo antes de mexer em qualquer coisa
    await P.safety('antes de restaurar'); const E = new Map(c.entradas.map(e => [e.t + ':' + e.id, e])), map = new Map(), fresh = mode === 'juntar', graves = new Map((await N.graves()).map(v => [v.k + ':' + v.id, v])), have = new Set(await N.tx(['blobs'], 'readonly', o => o.blobs.getAllKeys())); let n = 0;
    const idOf = async (k, id) => { const q = k + ':' + id; if (map.has(q)) return map.get(q); const g = graves.get(q); let to = id; if (fresh || g?.how === 'def') to = U.uid(); else if (g) await DB.del('kv', 'morto:' + q); map.set(q, to); return to; };
    for (const e of c.entradas) if (e.t === 'a' && !have.has(e.id)) await N.raw('blobs', { id: e.id, blob: new Blob([await c.read(e)], { type: e.mime }) });
    for (const q of c.cadernos) {
      if (ids && !ids.includes(q.id)) continue; const b = await c.json(E.get('b:' + q.id)), id = await idOf('b', b.id), old = b.pages; b.pages = []; if (!fresh && id === b.id && await DB.get('kv', 'lixo:b:' + id)) await N.restore('b', id); const cur = await DB.get('books', id); b.id = id; if (fresh) { b.title += ' (cópia)'; b.created = Date.now(); } b.opened = Date.now(); b.ord = cur?.ord ?? 1e6 + n;
      for (const p0 of old) { const e = E.get('p:' + p0); if (!e) continue; const p = await c.json(e), was = p.id; p.id = await idOf('p', was); p.bookId = id; p.updated = Date.now(); const now = await DB.get('pages', p.id); if (now) await N.keep(now, 'antes de restaurar', { force: true }); await DB.del('kv', 'lixo:p:' + p.id); await DB.put('pages', p); await DB.del('thumbs', p.id); b.pages.push(p.id); }
      if (!b.pages.length) continue; if (cur) for (const [i, p] of cur.pages.entries()) if (!b.pages.includes(p)) await N.trashPage(p, cur, i); await DB.put('books', b); n++;
    }
    const m = await c.json(E.get('m:modelos')), has = await DB.kv('templates') || []; if (m.length) await DB.kv('templates', [...has, ...m.filter(t => !has.some(h => h.id === t.id))]); await N.changed('l'); await N.log(`${n} caderno${n === 1 ? '' : 's'} restaurado${n === 1 ? '' : 's'} da cópia de ${when(c.criada)}.`, 'copia'); F.emit('copias'); return n;
  };
  if (F.sinc) F.sinc.app.safety = P.safety;
  let mt; F.on('gravou', () => { clearTimeout(mt); mt = setTimeout(() => K.conf('mexeu', Date.now()).catch(() => { }), 1500); });
})();
;
/* ===== js/papers.js ===== */
/* Folha — papéis e linhas. Cada papel é desenhado por função, em unidades da página, nítido em qualquer zoom.
   paper = { t: papel, c?: cor do papel, l?: cor da linha, g?: espaçamento, img?: id de imagem (modelo capturado) } */
(function () {
  const F = window.Folha, W = F.PW, H = F.PH, U = F.u;
  const P = F.papers = {}; const def = (id, name, group, c, l, g, draw) => P[id] = { id, name, group, c, l, g, draw };
  const ln = (x, a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  const box = (x, a, b, w, h, r = 6) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.stroke(); };
  const txt = (x, s, a, b, z = 17, al = 'left') => { x.font = `600 ${z}px Grotesk, system-ui, sans-serif`; x.textAlign = al; x.fillText(s, a, b); };

  def('branco', 'Branco', 'Papel', '#f7f5f1', '#9db2c4', 0, () => { });
  def('desenho', 'Desenho', 'Papel', '#f3eee3', '#b9a98c', 0, () => { });
  def('envelhecido', 'Envelhecido', 'Papel', '#ecdcb9', '#a98b5a', 0, (x) => {
    const g = x.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1080); g.addColorStop(0, 'rgba(120,78,24,0)'); g.addColorStop(1, 'rgba(120,78,24,.3)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = U.rng(5); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(116,74,26,${.03 + r() * .1})`; x.beginPath(); x.arc(r() * W, r() * H, .8 + r() * r() * 9, 0, 7); x.fill(); }
  });
  def('noite', 'Escuro', 'Papel', '#2a2a33', '#565766', 0, () => { });
  def('pautado', 'Pautado', 'Linhas', '#f8f6f1', '#a9c0d6', 44, (x, l, g) => { for (let y = 120; y < H - 40; y += g) ln(x, 0, y, W, y); x.strokeStyle = '#e39a96'; x.globalAlpha *= .8; ln(x, 130, 0, 130, H); ln(x, W / 2 + 90, 0, W / 2 + 90, H); });
  def('escrita', 'Escrita', 'Linhas', '#faf7f0', '#c9bda6', 54, (x, l, g) => { for (let y = 170; y < H - 110; y += g) { ln(x, 110, y, W / 2 - 70, y); ln(x, W / 2 + 70, y, W - 110, y); } });
  def('quadriculado', 'Quadriculado', 'Linhas', '#f8f7f3', '#bccbd8', 40, (x, l, g) => { for (let y = g; y < H; y += g) ln(x, 0, y, W, y); for (let a = g; a < W; a += g) ln(x, a, 0, a, H); });
  def('pontilhado', 'Pontilhado', 'Linhas', '#f8f6f1', '#a7abb5', 40, (x, l, g) => { x.fillStyle = l; for (let y = g; y < H; y += g) for (let a = g; a < W; a += g) { x.beginPath(); x.arc(a, y, 2, 0, 7); x.fill(); } });
  def('milimetrado', 'Milimetrado', 'Linhas', '#fbf8f1', '#e2a07e', 10, (x, l, g) => { for (const [k, w] of [[1, .5], [5, 1], [10, 1.8]]) { x.lineWidth = w; for (let y = g * k; y < H; y += g * k) ln(x, 0, y, W, y); for (let a = g * k; a < W; a += g * k) ln(x, a, 0, a, H); } });
  def('isometrico', 'Isométrico', 'Linhas', '#f8f7f3', '#bccbd8', 46, (x, l, g) => { const t = Math.tan(Math.PI / 6); for (let a = 0; a < W; a += g) ln(x, a, 0, a, H); for (let y = -W * t; y < H + W * t; y += g * t * 2) { ln(x, 0, y, W, y + W * t); ln(x, 0, y, W, y - W * t); } });
  /* modelos antigos: saíram dos menus e continuam aqui só para desenhar páginas e cadernos que já os usam */
  def('planejamento', 'Semana', 'Modelos', '#f8f6f1', '#b8bcc6', 0, (x, l) => {
    const D = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo', 'Notas']; x.fillStyle = l;
    D.forEach((d, i) => { const w = (W - 160 - 3 * 28) / 4, a = 80 + (i % 4) * (w + 28), b = 90 + (i >> 2) * 530; txt(x, d, a + 2, b + 24, 24); ln(x, a, b + 42, a + w, b + 42); for (let k = 1; k < 9; k++) { x.save(); x.globalAlpha *= .45; ln(x, a, b + 42 + k * 50, a + w, b + 42 + k * 50); x.restore(); } });
  });
  def('tarefas', 'Tarefas', 'Modelos', '#faf7f0', '#bdb7ab', 0, (x) => { for (const a of [100, W / 2 + 60]) for (let i = 0; i < 16; i++) { const y = 130 + i * 62; box(x, a, y, 26, 26, 7); ln(x, a + 46, y + 28, a + 620, y + 28); } });
  def('storyboard', 'Storyboard', 'Modelos', '#f8f6f1', '#a7abb5', 0, (x) => { for (let i = 0; i < 6; i++) { const w = 440, a = 90 + (i % 3) * 490, b = 90 + (i >> 1 > 2 ? 1 : i / 3 | 0) * 530; box(x, a, b, w, 290, 10); for (let k = 0; k < 3; k++) { x.save(); x.globalAlpha *= .6; ln(x, a, b + 340 + k * 42, a + w, b + 340 + k * 42); x.restore(); } } });
  def('telas', 'Telas de celular', 'Modelos', '#f8f7f4', '#a7abb5', 0, (x) => { for (let i = 0; i < 4; i++) { const a = 90 + i * 370; box(x, a, 200, 310, 660, 38); x.save(); x.globalAlpha *= .6; box(x, a + 105, 216, 100, 18, 9); for (let k = 0; k < 3; k++) ln(x, a, 920 + k * 42, a + 310, 920 + k * 42); x.restore(); } });
  def('diagrama', 'Diagrama', 'Modelos', '#f8f7f4', '#b4bcc9', 0, (x) => {
    box(x, 640, 110, 320, 130, 18); for (const a of [130, 640, 1150]) { box(x, a, 500, 320, 130, 18); box(x, a, 890, 320, 130, 18); ln(x, a + 160, 630, a + 160, 890); }
    ln(x, 800, 240, 800, 500); x.beginPath(); x.moveTo(290, 500); x.lineTo(290, 370); x.lineTo(1310, 370); x.lineTo(1310, 500); x.stroke();
  });
  def('ideias', 'Mapa de ideias', 'Modelos', '#faf6ee', '#c3b49b', 0, (x) => {
    x.beginPath(); x.ellipse(800, 600, 190, 118, 0, 0, 7); x.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI + .52, c = Math.cos(a), s = Math.sin(a), X = 800 + c * 560, Y = 600 + s * 400; x.beginPath(); x.ellipse(X, Y, 142, 82, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(800 + c * 196, 600 + s * 124); x.quadraticCurveTo(800 + c * 330 - s * 40, 600 + s * 240 + c * 40, X - c * 146, Y - s * 86); x.stroke(); }
  });
  def('cornell', 'Notas e resumo', 'Modelos', '#faf7f0', '#bcc3cd', 0, (x) => { x.lineWidth = 2.4; for (const o of [0, W / 2]) { ln(x, o + 60, 130, o + 740, 130); ln(x, o + 270, 130, o + 270, 950); ln(x, o + 60, 950, o + 740, 950); } x.lineWidth = 1; for (const o of [0, W / 2]) for (let y = 180; y < 940; y += 46) ln(x, o + 290, y, o + 740, y); });

  let fib; const fibre = () => {                                    // trama discreta do papel, multiplicada sobre a cor
    if (fib) return fib; const c = F.cv(512, 512), x = c.getContext('2d'), d = x.createImageData(512, 512);
    for (let i = 0; i < 262144; i++) { const v = (F.tooth[i] - .5) * 10 + (F.cloud[i] - .5) * 3; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v > 0 ? 255 : 60; d.data[i * 4 + 3] = Math.abs(v); }
    x.putImageData(d, 0, 0); return fib = c;
  };
  F.paperMenu = () => Object.values(P).filter(p => p.group !== 'Modelos');
  /* desenha o papel na janela (x,y) com escala s — ctx em pixels. sh: folha do acabamento do caderno (cor e transparência), sob as linhas */
  F.drawPaper = (ctx, paper, s = 1, ox = 0, oy = 0, lw = 1, sh = null) => {
    const d = P[paper.t] || P.branco, col = paper.c || d.c, line = paper.l || d.l, gap = paper.g || d.g;
    ctx.save(); ctx.setTransform(s, 0, 0, s, -ox * s, -oy * s); ctx.fillStyle = F.finish.tone(col, sh?.f); ctx.fillRect(0, 0, W, H); F.finish.under(ctx, sh);
    ctx.fillStyle = ctx.createPattern(fibre(), 'repeat'); ctx.fillRect(0, 0, W, H);
    if (paper.img) { const b = F.bitmapNow(paper.img); if (b) ctx.drawImage(b, 0, 0, W, H); }
    else { ctx.strokeStyle = ctx.fillStyle = line; ctx.lineWidth = 1.6 * lw; d.draw(ctx, line, gap); }
    ctx.restore();
  };
  F.paperColor = p => p.c || (P[p.t] || P.branco).c;
  F.paperName = p => p.img ? (p.name || 'Modelo próprio') : (P[p.t] || P.branco).name;
})();
;
/* ===== js/finish.js ===== */
/* Folha — estilo de papel: nove acabamentos que imitam a superfície da folha. Vale para o caderno inteiro (book.finish = { t, k, ks }).
   Cada acabamento tem duas partes:
   · folha: a cor do próprio papel (marfim, vegetal), pintada por baixo das linhas e do conteúdo, para não tingir fotos nem tinta;
   · superfície: relevo, fibras, luz e reflexo, por cima de tudo o que está na página.
   O relevo é feito de sombra (preto) e luz (branco) em partes iguais, então a cor média não muda; o brilho usa "color-dodge", que
   multiplica os três canais pelo mesmo ganho: acende a cor sem desbotar e sem levantar os pretos. As texturas são geradas uma vez, se repetem sem emenda e servem a todas as páginas.
   Nada disso é gravado no desenho: muda só o que se vê e o que se exporta em imagem ou PDF. */
(() => {
  const F = window.Folha, U = F.u, N = 640, NN = N * N, W = 1600, H = 1200, { clamp, lerp } = U, Z = F.finish = {};

  /* ---------- texturas em azulejo ---------- */
  const noise = seed => { let s = seed; const o = new Float32Array(NN), r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < NN; i++) o[i] = r() + r() + r() - 1.5; return o; };
  const pass = (a, r, dx) => { const o = new Float32Array(NN), k = 1 / (2 * r + 1), st = dx ? 1 : N, ln = dx ? N : 1; for (let j = 0; j < N; j++) { const b = j * ln, at = i => a[b + ((i + N) % N) * st]; let t = 0; for (let i = -r; i <= r; i++) t += at(i); for (let i = 0; i < N; i++) { o[b + i * st] = t * k; t += at(i + r + 1) - at(i - r); } } return o; };
  const blur = (a, rx, ry = rx, n = 2) => { for (let k = 0; k < n; k++) { if (rx) a = pass(a, rx, true); if (ry) a = pass(a, ry, false); } return a; };
  const unit = a => { let m = 0, q = 0; for (const v of a) m += v; m /= NN; for (const v of a) q += (v - m) ** 2; q = Math.sqrt(q / NN) || 1; return a.map(v => (v - m) / q); };
  const sum = (...p) => { const o = new Float32Array(NN); for (const [a, k] of p) for (let i = 0; i < NN; i++) o[i] += a[i] * k; return unit(o); };
  const relief = (h, d = 2) => { const o = new Float32Array(NN); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = h[y * N + x] - h[((y + N - d) % N) * N + (x + N - d) % N]; return unit(o); };   // luz vinda do alto, à esquerda
  /* fibras soltas, curvas e em todas as direções; as que passam da borda continuam do outro lado */
  const fibres = (n, len, wid, seed) => {
    const c = F.cv(N, N), g = c.getContext('2d', { willReadFrequently: true }), r = U.rng(seed); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, a = r() * 6.283, L = len * (.35 + r() * .9), b = (r() - .5) * L * .7, cx = Math.cos(a), sy = Math.sin(a), p = [x + cx * L / 2 - sy * b, y + sy * L / 2 + cx * b, x + cx * L, y + sy * L]; g.lineWidth = wid * (.6 + r() * .8); g.strokeStyle = r() < .5 ? `rgba(255,255,255,${.25 + r() * .5})` : `rgba(0,0,0,${.25 + r() * .5})`; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (Math.max(x, p[2]) + ox < -L || Math.min(x, p[2]) + ox > N + L || Math.max(y, p[3]) + oy < -L || Math.min(y, p[3]) + oy > N + L) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(p[0] + ox, p[1] + oy, p[2] + ox, p[3] + oy); g.stroke(); } }
    const d = g.getImageData(0, 0, N, N).data, o = new Float32Array(NN); for (let i = 0; i < NN; i++) o[i] = d[i * 4] - 128; return o;
  };
  const tile = (e, amp, top = 2.8) => { const c = F.cv(N, N), g = c.getContext('2d'), d = g.createImageData(N, N); for (let i = 0; i < NN; i++) { const v = clamp(e[i], -top, top) * amp * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v > 0 ? 255 : 0; d.data[i * 4 + 3] = Math.abs(v) + .5; } g.putImageData(d, 0, 0); return c; };
  const TX = {
    grao: () => { const a = noise(9127), p = blur(a, 1), q = blur(a, 3); return tile(relief(p.map((v, i) => v - q[i])), .026); },                     // o grão da antiga película fosca
    seda: () => tile(unit(blur(noise(311), 9, 0)), .011),
    fibra: () => { const a = noise(523), p = blur(a, 1), q = blur(a, 4); return tile(sum([relief(p.map((v, i) => v - q[i])), .8], [relief(blur(fibres(900, 34, 1.3, 7), 1, 1, 1)), .8]), .036); },
    nuvem: () => tile(sum([blur(noise(77), 5, 5, 3), 1], [blur(noise(78), 24, 24, 4), .5]), .0085),
    algodao: () => tile(sum([relief(blur(fibres(2000, 60, 2.1, 21), 1, 1, 1)), 1], [relief(blur(noise(901), 3), 3), .9]), .037, 2.3),
    feltro: () => tile(relief(blur(noise(402), 8, 8, 3), 7), .015),
    perola: () => { const a = noise(1207), p = blur(a, 2), q = blur(a, 6); return tile(relief(p.map((v, i) => v - q[i]), 3), .03, 2.2); },
    po: () => tile(unit(blur(noise(640), 1, 1, 1)), .012),
    camurca: () => tile(sum([blur(noise(88), 30, 9, 4), 1], [blur(noise(89), 5, 5, 3), .45]), .0095),
    polpa: () => tile(sum([blur(noise(35), 18, 18, 4), .8], [blur(noise(36), 6, 6, 3), .7], [blur(fibres(420, 60, 1.1, 3), 1, 1, 1), .12]), .017)
  };

  /* ---------- luz: imagens pequenas e lisas, esticadas sobre a folha ---------- */
  const LW = 320, LH = 240, bell = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
  const light = f => { const c = F.cv(LW, LH), g = c.getContext('2d'), d = g.createImageData(LW, LH); for (let y = 0, i = 0; y < LH; y++) for (let x = 0; x < LW; x++, i += 4) { const u = x / (LW - 1), v = y / (LH - 1), [r, q, b, a] = f(u, v, u * .5 + v * .5 + .05 * Math.sin(u * 3 + .4) - .03 * v * v); d.data[i] = r; d.data[i + 1] = q; d.data[i + 2] = b; d.data[i + 3] = a * 255 + .5; } g.putImageData(d, 0, 0); return c; };
  const glow = f => () => light((u, v, t) => { const s = 255 * (1 - 1 / (1 + f(u, v, t))); return [s, s, s, 1]; });         // f: ganho de luz; preto não muda nada
  const white = f => () => light((u, v, t) => [255, 255, 255, f(u, v, t)]), dark = f => () => light((u, v, t) => [0, 0, 0, f(u, v, t)]);
  const LX = {
    difusa: dark((u, v, t) => .006 + .034 * U.smooth(.2, 1, t)),
    janela: glow((u, v, t) => .44 * bell(t, .27, .1) + .34 * bell(t, .455, .026)), janela2: white((u, v, t) => .07 * bell(t, .27, .075) + .06 * bell(t, .455, .018)), janela0: dark((u, v, t) => .062 * (1 - Math.min(1, bell(t, .27, .13) + .8 * bell(t, .455, .035))) + .02 * t),
    cetim: glow((u, v, t) => .15 * bell(t, .36, .2)), cetim2: white((u, v, t) => .016 * bell(t, .36, .17)), cetim0: dark((u, v, t) => .054 * (1 - bell(t, .36, .27))),
    brilhop: glow((u, v, t) => .2 * bell(t, .3, .15) + .12 * bell(t, .72, .12)), brilhop0: dark((u, v, t) => .028 * (1 - Math.min(1, bell(t, .3, .2) + .7 * bell(t, .72, .17)))),
    iris: () => light((u, v, t) => { const a = t * 2.1 + .16 * Math.sin(v * 5 + u * 2), h = k => 1 - .042 * (.5 - .5 * Math.cos(6.283 * (a + k))); return [255 * h(0), 255 * h(.36), 255 * h(.68), 1]; }),
    macia: dark((u, v) => { const r = Math.hypot((u - .44) * 1.05, (v - .4) * .95) / .72; return .058 * U.smooth(.12, 1.05, r); }), macia2: glow((u, v) => .08 * bell(Math.hypot(u - .36, (v - .3) * .8), 0, .4)),
    leitosa: glow((u, v, t) => .07 * bell(t, .3, .26)), leitosa0: dark((u, v, t) => .02 * U.smooth(.3, 1, t))
  };
  const made = new Map(), get = id => made.get(id) || made.set(id, (TX[id] || LX[id])()).get(id);

  /* ---------- os nove acabamentos ----------
     s: superfície, de baixo para cima [textura, tamanho em unidades da página (0 = a folha inteira), mistura]; k: intensidade inicial
     cor: tom da folha a 100 % (multiplica a cor do papel); vaza: quanto do verso aparece; g: reflexo da folha em movimento no caderno 3D */
  const DEF = Z.all = {
    fosco: { nome: 'Fosco', en: 'Matte', d: 'Suave, sem reflexo', x: 'Superfície sem brilho, com um grão finíssimo. As cores ficam como são.', o: 'Percepção da superfície', k: .7, s: [['difusa', 0], ['grao', 400]] },
    brilhante: { nome: 'Brilhante', en: 'Glossy', d: 'Reflexo de revista', x: 'Liso e luminoso, com o reflexo de uma janela atravessando a folha.', o: 'Reflexos', k: .6, g: [.42, 90], s: [['janela0', 0], ['janela', 0, 'color-dodge'], ['janela2', 0]] },
    acetinado: { nome: 'Acetinado', en: 'Satin', d: 'Luz discreta e lisa', x: 'Entre o fosco e o brilhante: uma luz larga e suave, sem ponto de reflexo.', o: 'Luminosidade', k: .6, g: [.16, 26], s: [['cetim0', 0], ['cetim', 0, 'color-dodge'], ['cetim2', 0], ['seda', 400]] },
    natural: { nome: 'Natural', en: 'Uncoated', d: 'Poroso, de livro', x: 'Papel sem revestimento, com fibras curtas e pequenas irregularidades.', o: 'Textura', k: .6, s: [['nuvem', 620], ['fibra', 400]] },
    marfim: { nome: 'Marfim', en: 'Cream', d: 'Creme, bom de ler', x: 'A folha fica creme e aconchegante. Fotos e tintas mantêm as próprias cores.', o: 'Tom do papel', k: .6, cor: [.986, .938, .825], s: [['fibra', 520, '', .34]] },
    fineart: { nome: 'Fine Art', en: 'Algodão', d: 'Fibras de algodão', x: 'Papel de galeria: fibras de algodão e um microrrelevo que muda ao longo da folha.', o: 'Fibras e relevo', k: .6, s: [['feltro', 700], ['algodao', 560]] },
    perolado: { nome: 'Perolado', en: 'Pearl', d: 'Brilho de pérola', x: 'Microtextura de papel fotográfico, com um toque de rosa, verde e azul na luz.', o: 'Brilho perolado', k: .6, g: [.24, 34], s: [['brilhop0', 0], ['brilhop', 0, 'color-dodge'], ['iris', 0, 'multiply'], ['perola', 300]] },
    macio: { nome: 'Soft Touch', en: 'Aveludado', d: 'Veludo uniforme', x: 'Fosco e aveludado, com a luz se apagando devagar em direção às bordas.', o: 'Toque aveludado', k: .6, s: [['macia', 0], ['macia2', 0, 'color-dodge'], ['camurca', 640], ['po', 320]] },
    vegetal: { nome: 'Vegetal', en: 'Vellum', d: 'Deixa ver o verso', x: 'Folha translúcida: o desenho da página seguinte aparece de leve por trás.', o: 'Transparência', k: .6, cor: [.944, .962, .957], vaza: .24, s: [['leitosa0', 0], ['leitosa', 0, 'color-dodge'], ['polpa', 560]] }
  };
  Z.order = Object.keys(DEF);

  /* o acabamento de um caderno, ou null. Cadernos antigos com a película fosca ligada passam a ser Fosco */
  Z.of = b => { const f = b?.finish; if (f && DEF[f.t]) return { t: f.t, k: clamp(Number.isFinite(+f.k) ? +f.k : DEF[f.t].k, 0, 1) }; return !f && b?.film ? { t: 'fosco', k: DEF.fosco.k } : null; };
  Z.kOf = (b, t) => { const f = Z.of(b); return f?.t === t ? f.k : clamp(b?.finish?.ks?.[t] ?? DEF[t].k, 0, 1); };       // cada acabamento lembra a própria intensidade
  Z.put = (b, t, k) => { const ks = { ...b.finish?.ks }; if (t) ks[t] = k; b.finish = { t: t || '', k: t ? k : 0, ks }; b.film = t === 'fosco'; };

  /* ---------- folha: cor do papel e o que aparece por trás ---------- */
  const mul = f => { const c = DEF[f.t].cor; return c ? c.map(v => lerp(1, v, f.k)) : null; };
  Z.tone = (hex, f) => { const m = f && mul(f); return m ? F.col.hex(...F.col.rgb(hex).map((v, i) => v * m[i])) : hex; };
  /* sh = { f: acabamento, back: tinta da página de trás, key }; chamado pelo F.drawPaper logo depois da cor e antes das linhas */
  Z.under = (g, sh) => { const v = sh?.f && DEF[sh.f.t].vaza; if (!v || !sh.back || !sh.f.k) return; g.save(); g.globalAlpha = v * sh.f.k; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sh.back, 0, 0, W, H); g.restore(); };
  /* a miniatura guardada já traz a cor da folha; esta chave diz com qual acabamento ela foi feita. Vazia: papel comum */
  Z.key = (f, back) => f && f.k && DEF[f.t].cor ? f.t + Math.round(f.k * 100) + (back ? ':' + back : '') : '';
  Z.sees = f => !!(f && f.k && DEF[f.t].vaza);

  /* ---------- superfície ---------- */
  const sized = new Map(), fit = (id, n) => { const k = id + n; let c = sized.get(k); if (c) { sized.delete(k); sized.set(k, c); return c; } c = F.cv(n, n); const g = c.getContext('2d'); let src = get(id); while (src.width > n * 2) { const h = F.cv(src.width / 2, src.width / 2), q = h.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, h.width, h.width); src = h; } g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, n, n); sized.set(k, c); if (sized.size > 10) sized.delete(sized.keys().next().value); return c; };
  /* cobre um contexto que mede w × h com a página inteira; `zoom` aumenta a trama (amostras do painel) */
  Z.over = (g, w, h, f, zoom = 1) => {
    if (!f || !f.k) return; g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const [id, size, op, a = 1] of DEF[f.t].s) { g.globalAlpha = f.k * a; g.globalCompositeOperation = op || 'source-over'; if (!size) { g.imageSmoothingQuality = 'low'; g.drawImage(get(id), 0, 0, w, h); g.imageSmoothingQuality = 'high'; continue; } const n = Math.max(8, Math.round(w / W * size * zoom)), t = fit(id, n); for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) g.drawImage(t, x, y); }
    g.restore();
  };
  Z.on = (c, f) => { Z.over(c.getContext('2d'), c.width, c.height, f); return c; };

  /* camada do editor: fica acima de tudo o que é desenho e abaixo das alças e botões. Os mesmos ingredientes, em CSS */
  const urls = new Map(), url = id => urls.get(id) || urls.set(id, `url(${get(id).toDataURL()})`).get(id);
  Z.dress = (e, f) => {
    e.classList.toggle('on', !!(f && f.k)); if (!f || !f.k) { e.replaceChildren(); e.dataset.f = ''; return; }
    if (e.dataset.f !== f.t) { e.dataset.f = f.t; e.replaceChildren(...DEF[f.t].s.map(([id, size, op]) => F.el('i', { style: `background:${url(id)} 0 0/${size ? size + 'px ' + size + 'px' : '100% 100%'};${op ? 'mix-blend-mode:' + op : ''}` }))); }
    DEF[f.t].s.forEach(([, , , a = 1], i) => { e.children[i].style.opacity = f.k * a; });
  };
  Z.gloss = f => { const g = f && DEF[f.t].g; return g ? [g[0] * f.k, g[1]] : [0, 1]; };

  /* ---------- amostra do painel: meia folha em branco, meia folha impressa, com a trama ampliada ---------- */
  const print = (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#234e70'); s.addColorStop(.46, '#5f93a8'); s.addColorStop(.62, '#e8a06a'); s.addColorStop(1, '#a63d40'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#f7d9a0'; g.beginPath(); g.arc(w * .5, h * .5, w * .15, 0, 7); g.fill(); g.fillStyle = '#1c2f3a'; g.beginPath(); g.moveTo(0, h * .78); g.quadraticCurveTo(w * .3, h * .56, w * .56, h * .76); g.quadraticCurveTo(w * .8, h * .64, w, h * .74); g.lineTo(w, h); g.lineTo(0, h); g.fill(); };
  Z.swatch = t => {
    const w = 240, h = 180, c = F.cv(w, h), g = c.getContext('2d'), f = { t, k: 1 }, see = DEF[t].vaza, x = w * .5; g.fillStyle = Z.tone('#f7f5f1', { t, k: see ? 1 : .85 }); g.fillRect(0, 0, w, h);
    const k = F.cv(x, h); print(k.getContext('2d'), x, h); g.globalAlpha = see ? .34 : 1; g.drawImage(k, x, 0); g.globalAlpha = 1; if (see) { g.fillStyle = '#26323a'; g.font = `600 ${h * .3}px Lora, Georgia, serif`; g.textAlign = 'center'; g.globalAlpha = .82; g.fillText('Aa', w * .27, h * .6); g.globalAlpha = 1; }
    Z.over(g, w, h, f, 2.6); if (!DEF[t].s.some(l => !l[1] && l[2])) Z.over(g, w, h, { t, k: .8 }, 2.6); return c;
  };
})();
;
/* ===== js/covers.js ===== */
/* Folha — capas: arte original gerada por código. cover = { m: motivo, c: [fundo, a, b, c, d], s: cor da lombada, img?, label? } */
(function () {
  const F = window.Folha, U = F.u, C = F.col, W = 640, H = 960, TAU = Math.PI * 2;
  F.schemes = [
    ['#26435c', '#f2b46d', '#e8705a', '#f7e6cf', '#5f93a8'], ['#e9e2d4', '#2f4b45', '#d9694a', '#e9b44c', '#8fa998'], ['#c8472f', '#f6d7bd', '#3a2436', '#f0a24b', '#7f2636'],
    ['#2c5b4e', '#f0dfb8', '#e58a6c', '#92b38a', '#17352f'], ['#e8a93a', '#3b3355', '#f7efdd', '#cf5a3c', '#7a8f6a'], ['#5b4b8a', '#f3c9c1', '#f1e6d8', '#e0785f', '#2e2853'],
    ['#efb6ad', '#a5333f', '#fbeee2', '#3f5f73', '#e2795c'], ['#1f2230', '#e7d9c0', '#d85c4a', '#5e88a6', '#e0ab54'], ['#7fb0b0', '#fbf1e0', '#28475a', '#e98a66', '#d8c37a'], ['#8a3b52', '#f2c6a0', '#f7ead9', '#d97a6c', '#3d1f33']
  ];
  const blob = (x, cx, cy, r, rnd, n = 7, wob = .35) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r * (1 - wob / 2 + rnd() * wob); p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } x.beginPath(); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? x.quadraticCurveTo(a[0], a[1], m[0], m[1]) : (x.moveTo((p[n - 1][0] + a[0]) / 2, (p[n - 1][1] + a[1]) / 2), x.quadraticCurveTo(a[0], a[1], m[0], m[1])); } x.closePath(); };
  const leaf = (x, len, w) => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w, -len * .3, w * .8, -len * .75, 0, -len); x.bezierCurveTo(-w * .8, -len * .75, -w, -len * .3, 0, 0); x.fill(); };

  const M = F.motifs = {
    liso: ['Tecido liso', (x, c) => { }],
    dunas: ['Dunas', (x, c) => {
      x.fillStyle = c[1]; x.beginPath(); x.arc(430, 300, 128, 0, TAU); x.fill();
      [[c[4], 430, 60, 1.1], [C.mix(c[4], c[2], .5), 540, 74, 1.7], [c[2], 650, 66, .9], [C.mix(c[2], c[3], .5), 760, 50, 1.5], [c[3], 860, 34, 1.2]].forEach(([k, y, a, f], i) => { x.fillStyle = k; x.beginPath(); x.moveTo(0, H); for (let u = 0; u <= W; u += 8) x.lineTo(u, y + Math.sin(u / W * TAU * f + i * 1.7) * a + Math.sin(u / 90 + i) * 7); x.lineTo(W, H); x.fill(); });
    }],
    seixos: ['Seixos', (x, c, r) => { for (let i = 0; i < 135; i++) { const col = i % 12, row = i / 12 | 0; x.fillStyle = c[1 + (r() * 4 | 0)]; x.save(); x.translate(col * 58 + (row % 2) * 29 + r() * 24 - 10, row * 86 + r() * 34 + 14); x.rotate(r() * 3); x.scale(1, .62); blob(x, 0, 0, 14 + r() * 24, r, 6, .5); x.fill(); x.restore(); } }],
    folhagem: ['Folhagem', (x, c, r) => {
      for (let i = 0; i < 9; i++) { x.save(); x.translate(80 + (i % 3) * 230 + (i / 3 | 0) % 2 * 60, 330 + (i / 3 | 0) * 330); x.rotate((r() - .5) * .9); x.strokeStyle = c[1 + i % 4]; x.fillStyle = c[1 + i % 4]; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(12, -110, 0, -265); x.stroke();
        for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { x.save(); x.translate(5, 20 - k * 40); x.rotate(s * (1.05 - k * .06)); leaf(x, 100 - k * 8, 17); x.restore(); } x.translate(0, -258); leaf(x, 60, 12); x.restore(); }
    }],
    arcos: ['Arcos', (x, c) => { const q = 160; for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { x.save(); x.translate(i * q + q / 2, j * q + q / 2); x.rotate(((i * 3 + j * 5 + i * j) % 4) * Math.PI / 2); for (let k = 0; k < 4; k++) { x.fillStyle = [c[1 + (i + j) % 4], c[0], c[1 + (i + j + 1) % 4], c[0]][k]; x.beginPath(); x.arc(-q / 2, q / 2, q - 6 - k * 36, -Math.PI / 2, 0); x.lineTo(-q / 2, q / 2); x.fill(); } x.restore(); } }],
    marmore: ['Papel marmorizado', (x, c) => {
      const w = 320, h = 480, t = F.cv(w, h), g = t.getContext('2d'), d = g.createImageData(w, h), K = c.map(C.rgb);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = F.samp(F.cloud, i * .42, j * .3), b = F.samp(F.cloud, i * .3 + a * 90, j * .5 + 200), v = (F.samp(F.cloud, i * .25 + b * 110, j * .22 + a * 80) * 9 + b * 2) % 5, k = Math.floor(v), f = U.smooth(.72, 1, v - k), p = K[k], q = K[(k + 1) % 5], o = (j * w + i) * 4, e = 1 - .22 * Math.exp(-Math.pow((v - k - .86) * 14, 2)); for (let z = 0; z < 3; z++) d.data[o + z] = (p[z] + (q[z] - p[z]) * f) * e; d.data[o + 3] = 255; }
      g.putImageData(d, 0, 0); x.drawImage(t, 0, 0, W, H);
    }],
    noite: ['Constelações', (x, c, r) => {
      const S = []; for (let i = 0; i < 150; i++) S.push([r() * W, r() * H, r()]); x.fillStyle = c[1]; for (const [a, b, z] of S) { x.beginPath(); x.arc(a, b, 1 + z * z * 5, 0, TAU); x.fill(); }
      x.strokeStyle = c[1]; x.lineWidth = 2.2; const big = S.filter(s => s[2] > .72); for (const a of big) { const n = big.filter(b => b !== a).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]))[0]; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(n[0], n[1]); x.stroke(); }
      x.fillStyle = c[2]; x.beginPath(); x.arc(430, 250, 82, 0, TAU); x.fill(); x.fillStyle = c[0]; x.beginPath(); x.arc(462, 226, 74, 0, TAU); x.fill();
    }],
    listras: ['Listras à mão', (x, c, r) => { for (let i = 0; i < 17; i++) { x.fillStyle = c[1 + i % 3]; x.beginPath(); const y = i * 60 + 8; x.moveTo(0, y); for (let u = 0; u <= W; u += 32) x.lineTo(u, y + (r() - .5) * 7); for (let u = W; u >= 0; u -= 32) x.lineTo(u, y + 30 + (r() - .5) * 7); x.fill(); } }],
    recortes: ['Recortes', (x, c, r) => {
      x.fillStyle = c[3]; x.fillRect(320, 0, 320, 500); x.fillStyle = c[1]; x.fillRect(0, 500, 320, 460); x.fillStyle = c[4]; x.fillRect(320, 500, 320, 460);
      const alga = (cx, cy, s, k, rot) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s); x.fillStyle = k; x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, q = 78 + 46 * Math.cos(a * 7) + 12 * Math.sin(a * 3); x.lineTo(Math.cos(a) * q * .8, Math.sin(a) * q * 1.35); } x.fill(); x.restore(); };
      alga(185, 250, 1.12, c[2], .2); alga(480, 250, .95, c[0], -.3); alga(160, 730, .95, c[0], -.2); alga(480, 730, 1.12, c[2], .35); x.fillStyle = c[1]; blob(x, 480, 250, 36, r); x.fill(); x.fillStyle = c[3]; blob(x, 160, 730, 34, r); x.fill();
    }],
    relevo: ['Curvas de nível', (x, c) => {
      const w = 320, h = 480, t = F.cv(W, H), g = t.getContext('2d'), d = g.createImageData(W, H), a = C.rgb(c[1]); const f = (i, j) => F.samp(F.cloud, i * .1 + 40, j * .1 + 90) * .8 + F.samp(F.cloud, i * .22, j * .22) * .2;
      const V = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) V[j * W + i] = f(i, j) * 15;
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const v = V[j * W + i], gx = V[j * W + i + 1] - v, gy = V[(j + 1) * W + i] - v, gr = Math.hypot(gx, gy) + 1e-4, q = Math.abs(v - Math.round(v)) / gr, o = (j * W + i) * 4, wd = Math.round(v) % 5 ? 1.5 : 3; d.data[o] = a[0]; d.data[o + 1] = a[1]; d.data[o + 2] = a[2]; d.data[o + 3] = 255 * U.clamp(wd - q, 0, 1); }
      g.putImageData(d, 0, 0); x.drawImage(t, 0, 0);
    }],
    trama: ['Trama', (x, c) => { const q = 80; for (let j = 0; j < 13; j++) for (let i = 0; i < 9; i++) { x.save(); x.translate(i * q - 20, j * q - 20); x.fillStyle = (i + j) % 2 ? c[1 + (j % 2)] : c[3 + (i % 2)]; (i + j) % 2 ? x.fillRect(-2, 12, q + 4, q - 24) : x.fillRect(12, -2, q - 24, q + 4); x.restore(); } }],
    peixes: ['Cardume', (x, c, r) => { for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { x.save(); x.translate(i * 180 + (j % 2) * 90, 60 + j * 108); if (j % 2) x.scale(-1, 1); x.rotate((r() - .5) * .22); x.fillStyle = c[1 + (i + j * 2) % 4]; x.beginPath(); x.moveTo(-58, 0); x.quadraticCurveTo(0, -46, 54, 0); x.quadraticCurveTo(0, 46, -58, 0); x.fill(); x.beginPath(); x.moveTo(-46, 0); x.lineTo(-84, -26); x.lineTo(-74, 0); x.lineTo(-84, 26); x.fill(); x.fillStyle = c[0]; x.beginPath(); x.arc(30, -6, 5.500, 0, TAU); x.fill(); x.strokeStyle = c[0]; x.lineWidth = 3; x.beginPath(); x.arc(-4, 0, 22, -.9, .9); x.stroke(); x.restore(); } }]
  };

  let weave; const linen = () => { if (weave) return weave; const c = F.cv(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256), r = U.rng(3); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const o = (j * 256 + i) * 4, v = ((i >> 1) + (j >> 1)) % 2 ? 1 : -1, n = v * .6 + (r() - .5) * 1.6; d.data[o] = d.data[o + 1] = d.data[o + 2] = n > 0 ? 255 : 0; d.data[o + 3] = Math.abs(n) * 13; } x.putImageData(d, 0, 0); return weave = c; };
  const SP = 92;                                                    // largura da fita da lombada, em px da textura
  F.drawCover = (cover, title) => {
    const c = F.cv(W, H), x = c.getContext('2d'), k = cover.c; x.fillStyle = k[0]; x.fillRect(0, 0, W, H);
    x.save(); x.beginPath(); x.rect(SP, 0, W, H); x.clip(); const im = cover.img && F.bitmapNow(cover.img);
    if (im) { const s = Math.max((W - SP) / im.width, H / im.height); x.drawImage(im, SP + (W - SP - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); }
    else { x.translate(SP * .5, 0); (M[cover.m] || M.liso)[1](x, k, U.rng(7)); } x.restore();
    if (cover.label) { x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.roundRect(SP + 86, 186, W - SP - 166, 170, 10); x.fill(); x.fillStyle = '#f6f0e3'; x.beginPath(); x.roundRect(SP + 84, 180, W - SP - 166, 170, 10); x.fill(); x.strokeStyle = 'rgba(60,40,40,.28)'; x.lineWidth = 2; x.beginPath(); x.roundRect(SP + 96, 192, W - SP - 190, 146, 5); x.stroke(); let z = 46; x.fillStyle = '#332c38'; x.textAlign = 'center'; x.textBaseline = 'middle'; do x.font = `700 ${z}px Grotesk, system-ui, sans-serif`; while (x.measureText(title).width > W - SP - 220 && --z > 16); x.fillText(title, SP + (W - SP) / 2 + 1, 266); }
    x.fillStyle = cover.s; x.fillRect(0, 0, SP, H); x.fillStyle = x.createPattern(linen(), 'repeat'); x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, SP + 30, 0); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(.32, 'rgba(0,0,0,0)'); g.addColorStop(.42, 'rgba(0,0,0,.26)'); g.addColorStop(.5, 'rgba(255,255,255,.1)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(.75, 'rgba(0,0,0,.0)'); g.addColorStop(.762, 'rgba(0,0,0,.24)'); g.addColorStop(.85, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, SP + 30, H);
    const e = x.createLinearGradient(W - 26, 0, W, 0); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(.7, 'rgba(255,255,255,.12)'); e.addColorStop(1, 'rgba(0,0,0,.12)'); x.fillStyle = e; x.fillRect(W - 26, 0, 26, H); return c;
  };
  F.drawSpine = (cover, title) => {
    const c = F.cv(128, 960), x = c.getContext('2d'); x.fillStyle = cover.s; x.fillRect(0, 0, 128, 960); x.fillStyle = x.createPattern(linen(), 'repeat'); x.fillRect(0, 0, 128, 960);
    x.fillStyle = C.a(cover.c[1], .9); for (const y of [58, 72, 884, 898]) x.fillRect(0, y, 128, 5);
    x.save(); x.translate(64, 110); x.rotate(Math.PI / 2); let z = 52; x.textBaseline = 'middle'; x.fillStyle = C.lum(cover.s) > .55 ? '#2b2530' : '#fbf5ea'; do x.font = `700 ${z}px Grotesk, system-ui, sans-serif`; while (x.measureText(title).width > 740 && --z > 18); x.fillText(title, 0, 2); x.restore(); return c;
  };
  F.randomCover = () => { const k = Object.keys(M).slice(1), s = F.schemes[Math.random() * F.schemes.length | 0]; return { m: k[Math.random() * k.length | 0], c: [...s], s: s[2] }; };
})();
;
/* ===== js/brushes.js ===== */
/* Folha — instrumentos de desenho.
   Cada instrumento é um módulo registrado em F.brush.add(id, def) e traz o próprio mecanismo; para criar um novo basta registrar outro.

   Há dois motores:
   · 'tinta'  — geometria vetorial desenhada direto no canvas (canetas, marcadores, cerdas de nanquim);
   · 'campo'  — simulação por pixel: o gesto deposita material em um campo (cobertura, relevo, pigmento)
                e um "sombreador" próprio converte esse material em cor (grafite, cor, cera, aquarela, pintura).

   Traço = { t:'stroke', tool, size, op, int, tex, tip, seed, subs:[{ c, p:[x,y,pressão, ...] }] }  — sempre editável.  */
(function () {
  const F = window.Folha, U = F.u, { clamp, lerp, smooth } = U, TAU = Math.PI * 2;
  const B = F.brush = { all: {}, order: [], add(id, d) { d.id = id; this.all[id] = d; this.order.push(id); return d; } };

  /* percorre os pontos por curvas quadráticas e emite amostras a cada `gap` unidades; só depende do passado,
     por isso o traço ao vivo e o traço reconstruído são idênticos */
  class Walker {
    constructor(gap, emit) { this.gap = gap; this.emit = emit; this.n = 0; this.left = 0; this.dist = 0; }
    push(x, y, p) {
      if (++this.n === 1) { this.a = [x, y, p]; this.m = [x, y, p]; this.emit(x, y, p, 0, 0, true); return; }
      const a = this.a, m = [(a[0] + x) / 2, (a[1] + y) / 2, (a[2] + p) / 2]; this.curve(this.m, a, m); this.a = [x, y, p]; this.m = m;
    }
    end() { if (this.n > 1) this.curve(this.m, this.m, this.a); }
    curve(a, c, b) {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]); if (L < 1e-3) return; const n = Math.max(2, Math.ceil(L / Math.min(3, this.gap))); let px = a[0], py = a[1], pp = a[2];
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], p = lerp(a[2], b[2], t), d = Math.hypot(x - px, y - py), an = Math.atan2(y - py, x - px); let q = this.gap - this.left;
        while (q <= d) { const k = q / d; this.emit(px + (x - px) * k, py + (y - py) * k, pp + (p - pp) * k, an, this.dist + q, false); q += this.gap; }
        this.left = d - (q - this.gap); this.dist += d; px = x; py = y; pp = p;
      }
    }
  }

  /* campo de material, em pixels da janela */
  class Field {
    constructor(w, h, ch) { this.w = w; this.h = h; this.a = new Float32Array(w * h); if (ch >= 2) this.b = new Float32Array(w * h); if (ch >= 4) this.c = new Uint8ClampedArray(w * h * 3); this.clean(); }
    clean() { this.x0 = 1e9; this.y0 = 1e9; this.x1 = -1; this.y1 = -1; }
    mark(x0, y0, x1, y1) { if (x0 < this.x0) this.x0 = x0; if (y0 < this.y0) this.y0 = y0; if (x1 > this.x1) this.x1 = x1; if (y1 > this.y1) this.y1 = y1; }
    zero(x0, y0, x1, y1) { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.w - 1, x1); y1 = Math.min(this.h - 1, y1); for (let y = y0; y <= y1; y++) { const i = y * this.w; this.a.fill(0, i + x0, i + x1 + 1); this.b && this.b.fill(0, i + x0, i + x1 + 1); } }
  }
  B.Field = Field;

  /* executor de um traço em uma janela { x, y, s, w, h } (unidades da página → px) */
  class Stroke {
    constructor(it, ctx, win, field) {
      const d = this.d = B.all[it.tool]; this.it = it; this.g = ctx; this.win = win; this.size = it.size; this.tex = it.tex ?? .6; this.int = it.int ?? .7; this.tip = it.tip || 0; this.sm = !!it.sm; this.rnd = U.rng(it.seed); this.s = win.s;
      if (d.motor === 'campo') { this.f = field || new Field(win.w, win.h, d.canais || 1); this.f.clean(); this.all = { x0: 1e9, y0: 1e9, x1: -1, y1: -1 }; }
      else { ctx.setTransform(win.s, 0, 0, win.s, -win.x * win.s, -win.y * win.s); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
    }
    sub(c) { this.color = c; this.rgb = F.col.rgb(c); this.prev = null; this.d.begin && this.d.begin(this); this.w = new Walker(Math.max(.35, this.d.gap(this.size, this)), (x, y, p, a, dist, first) => { this.d.stamp(this, x, y, p, a, dist, first); this.prev = [x, y, p, a]; }); }
    push(x, y, p) { this.w.push(x, y, p); }
    endSub() { this.w.end(); this.d.end && this.d.end(this); }
    flush() {                                                       // converte em cor só a região que mudou
      const f = this.f; if (!f || f.x1 < 0) return; const x0 = Math.max(0, f.x0 - 1), y0 = Math.max(0, f.y0 - 1), x1 = Math.min(f.w - 1, f.x1 + 1), y1 = Math.min(f.h - 1, f.y1 + 1); f.clean(); if (x1 < x0 || y1 < y0) return;
      const im = new ImageData(x1 - x0 + 1, y1 - y0 + 1); this.d.shade(this, f, im.data, x0, y0, x1, y1); this.g.putImageData(im, x0, y0);
      const a = this.all; a.x0 = Math.min(a.x0, x0); a.y0 = Math.min(a.y0, y0); a.x1 = Math.max(a.x1, x1); a.y1 = Math.max(a.y1, y1);
    }
    release() { const a = this.all; if (this.f && a.x1 >= 0) this.f.zero(a.x0, a.y0, a.x1, a.y1); }
  }
  B.Stroke = Stroke;
  B.render = (it, ctx, win) => { const s = new Stroke(it, ctx, win); for (const u of it.subs) { s.sub(u.c); for (let i = 0; i < u.p.length; i += 3) s.push(u.p[i], u.p[i + 1], u.p[i + 2]); s.endSub(); } s.flush(); };

  /* ---------- peças reutilizáveis ---------- */
  // deposita material em disco, com queda suave; `k` = força
  const dab = (st, x, y, r, k, soft) => {
    const f = st.f, s = st.s, px = (x - st.win.x) * s - .5, py = (y - st.win.y) * s - .5; let R = r * s; if (R < .75) { k *= R / .75; R = .75; } const x0 = Math.max(0, Math.ceil(px - R - 1)), x1 = Math.min(f.w - 1, Math.floor(px + R + 1)), y0 = Math.max(0, Math.ceil(py - R - 1)), y1 = Math.min(f.h - 1, Math.floor(py + R + 1)); if (x1 < x0 || y1 < y0) return;
    const a = f.a, q = 1 / (R * R); for (let j = y0; j <= y1; j++) { const dy = j - py, o = j * f.w; for (let i = x0; i <= x1; i++) { const dx = i - px, d2 = dx * dx + dy * dy, e = R + .5 - Math.sqrt(d2); if (e <= 0) continue; const v = k * (e < 1 ? e : 1) * (1 - soft * Math.min(1, d2 * q)); a[o + i] += v * (1 - a[o + i]); } } f.mark(x0, y0, x1, y1);
  };
  const capsule = (g, a, b, r0, r1) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), s = Math.sin(an), c = Math.cos(an); g.beginPath(); g.moveTo(a[0] - s * r0, a[1] + c * r0); g.lineTo(b[0] - s * r1, b[1] + c * r1); g.lineTo(b[0] + s * r1, b[1] - c * r1); g.lineTo(a[0] + s * r0, a[1] - c * r0); g.fill(); g.beginPath(); g.arc(b[0], b[1], r1, 0, TAU); g.fill(); };
  const nib = (g, a, b, nx, ny, thin) => { g.beginPath(); g.moveTo(a[0] - nx, a[1] - ny); g.lineTo(b[0] - nx, b[1] - ny); g.lineTo(b[0] + nx, b[1] + ny); g.lineTo(a[0] + nx, a[1] + ny); g.closePath(); g.lineWidth = thin; g.stroke(); g.fill(); };
  // varre a região, chamando o cálculo de alfa/cor de cada instrumento
  const scan = (st, f, x0, y0, x1, y1, fn) => { const k = 1 / st.s, ox = st.win.x, oy = st.win.y; let q = 0; for (let j = y0; j <= y1; j++) { const uy = oy + j * k, o = j * f.w; for (let i = x0; i <= x1; i++, q += 4) { const a = f.a[o + i]; if (a > .004) fn(q, o + i, a, ox + i * k, uy); } } };
  const T = F.tooth, N = F.cloud, S = F.samp;

  /* ============ 1. LÁPIS GRAFITE — grafite preso aos picos da trama do papel ============ */
  B.add('grafite', {
    nome: 'Lápis grafite', motor: 'campo', mix: 'multiply', alfa: 1, tam: [1, 40, 5], def: { op: 1, int: .62, tex: .65 }, suave: true, pontas: ['HB', '2B', '6B', 'Deitado'], dinamica: 'leve', cor: '#3b3b41',
    gap: (z, st) => Math.max(.5, z * [.16, .16, .16, .1][st.tip]), raio: (z, tip) => z * (tip === 3 ? 2.6 : .8),
    stamp(st, x, y, p) { const t = st.tip, z = st.size, r = t === 3 ? z * (1.2 + 1.3 * p) : z * (.22 + .34 * p), k = st.int * (.24 + p * .95) * [.42, .6, .85, .17][t]; const j = st.sm ? 0 : z * .06; dab(st, x + (st.rnd() - .5) * j, y + (st.rnd() - .5) * j, r, k, t === 3 ? .95 : .6); },
    shade(st, f, d, x0, y0, x1, y1) { const [r, g, b] = st.rgb, tx = st.tex * (st.sm ? .4 : 1.15), mx = [.8, .88, .95, .78][st.tip]; scan(st, f, x0, y0, x1, y1, (q, i, a, u, v) => { const t = S(T, u * 1.05, v * 1.05) * .8 + S(N, u * 5, v * 5) * .2, m = clamp((a * 1.55 + .1 - t * tx) / .55, 0, 1); d[q] = r; d[q + 1] = g; d[q + 2] = b; d[q + 3] = 255 * mx * m * (.55 + .45 * a); }); }
  });

  /* ============ 2. LÁPIS DE COR — camadas translúcidas, estrias e variação de matiz ============ */
  B.add('cor', {
    nome: 'Lápis de cor', motor: 'campo', mix: 'multiply', alfa: 1, tam: [2, 40, 8], def: { op: 1, int: .55, tex: .75 }, pontas: ['Apontado', 'Gasto', 'Lateral'], dinamica: 'leve', cor: '#d9553f',
    gap: z => Math.max(.6, z * .14), raio: (z, tip) => z * (tip === 2 ? 1.9 : .75),
    stamp(st, x, y, p) { const t = st.tip, z = st.size, r = z * [.2 + .24 * p, .34 + .22 * p, .9 + .8 * p][t]; dab(st, x + (st.rnd() - .5) * z * .1, y + (st.rnd() - .5) * z * .1, r, st.int * (.1 + .5 * p) * (t === 2 ? .34 : .9), .35); },
    shade(st, f, d, x0, y0, x1, y1) { const [r, g, b] = st.rgb, tx = st.tex; scan(st, f, x0, y0, x1, y1, (q, i, a, u, v) => { const t = S(T, u * .7, v * .7) * .6 + S(T, (u + v) * .22, (v - u) * 1.3) * .4, m = clamp((a * 1.35 + .1 - t * tx * 1.2) / .42, 0, 1), h = (S(N, u * 2.2, v * 2.2) - .5) * 34 * tx, w = (1 - m) * 26; d[q] = r + h + w; d[q + 1] = g + h * .5 + w; d[q + 2] = b - h * .4 + w; d[q + 3] = 255 * .86 * m * (.6 + .4 * a); }); }
  });

  /* ============ 3. GIZ DE CERA — massa opaca, granulada, falha nos vales e acumula em grumos ============ */
  B.add('cera', {
    nome: 'Lápis de cera', motor: 'campo', canais: 2, mix: 'source-over', alfa: 1, tam: [6, 70, 20], def: { op: 1, int: .62, tex: .7 }, pontas: ['Redonda', 'Quebrada', 'Lateral'], dinamica: 'leve', cor: '#e58a2f',
    gap: z => Math.max(.8, z * .09), raio: (z, tip) => z * (tip === 2 ? 1.5 : .62),
    stamp(st, x, y, p, an) { const z = st.size, t = st.tip; if (t === 2) { for (let k = -2; k <= 2; k++) dab(st, x + Math.cos(-.5) * k * z * .5, y + Math.sin(-.5) * k * z * .5, z * .34, st.int * (.08 + .2 * p), .1); return; } const n = t === 1 ? 3 : 1; for (let k = 0; k < n; k++) { const o = t === 1 ? .55 : .16; dab(st, x + (st.rnd() - .5) * z * o, y + (st.rnd() - .5) * z * o, z * (n > 1 ? .24 : .36 + .14 * p) * (.88 + st.rnd() * .24), st.int * (.1 + .34 * p), .15); } },
    shade(st, f, d, x0, y0, x1, y1) { const [r, g, b] = st.rgb, tx = st.tex; scan(st, f, x0, y0, x1, y1, (q, i, a, u, v) => { const t1 = S(T, u * .42, v * .42), t2 = S(T, u * .95 + 90, v * .95), t = t1 * .62 + t2 * .38, m = smooth(-.03, .13, a * 1.12 - t * tx * 1.12), l = (t2 - .5) * 44 * tx + (S(N, u * 3, v * 3) - .5) * 22 - (a > .8 ? (a - .8) * 90 * (t1 - .35) : 0); d[q] = r + l; d[q + 1] = g + l; d[q + 2] = b + l; d[q + 3] = 255 * .97 * m; }); }
  });

  /* ============ 4. ESFEROGRÁFICA — esfera que falha, engrossa com pressão e solta borrões ============ */
  B.add('esfero', {
    nome: 'Caneta esferográfica', motor: 'tinta', mix: 'multiply', alfa: 1, tam: [1, 8, 2.4], def: { op: 1, int: .75, tex: .5 }, suave: true, pontas: ['Fina', 'Média', 'Falhando'], dinamica: 'media', cor: '#23419a',
    gap: z => 1.1, raio: z => z * 1.2, begin(st) { st.skip = 0; st.g.lineCap = 'butt'; },
    stamp(st, x, y, p, an, dist, first) {
      if (st.sm && st.tip < 2) { const g = st.g, z = st.size, R = z * .5 * ([.62, .85][st.tip] + .45 * p) * (.55 + .45 * smooth(0, z * 3.5, dist)), r = first ? R : st.r + (R - st.r) * .3; g.globalAlpha = 1; g.fillStyle = F.col.mix(st.color, '#ffffff', (1 - st.int) * .4); if (first) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } else capsule(g, st.prev, [x, y], st.r, r); st.r = r; return; }   // escrita suave: tinta contínua, sem falhas nem borrões
      const g = st.g, z = st.size, w = z * ([.62, .85, .75][st.tip] + .45 * p), n = S(N, dist * .9 + st.it.seed % 512, 7), dry = st.tip === 2 ? .4 : .05 * st.tex; g.fillStyle = g.strokeStyle = st.color;
      if (first) { g.globalAlpha = .9; g.beginPath(); g.arc(x, y, w * .5, 0, TAU); g.fill(); return; } const a = st.prev; if (st.skip > 0) { st.skip--; g.globalAlpha = .16; } else { g.globalAlpha = clamp((.42 + .5 * st.int) * (.72 + .4 * n), 0, 1); if (n < dry && st.rnd() < .5) st.skip = 1 + st.rnd() * 5 | 0; }
      const ex = (x - a[0]) * .18, ey = (y - a[1]) * .18; g.lineWidth = w; g.beginPath(); g.moveTo(a[0] - ex, a[1] - ey); g.lineTo(x, y); g.stroke();
      if (st.rnd() < .0035 + .004 * st.tex) { g.globalAlpha = .85; g.beginPath(); g.ellipse(x, y, w * (.7 + st.rnd() * .4), w * .6, an, 0, TAU); g.fill(); } g.globalAlpha = 1;
    }
  });

  /* ============ 5. PONTA FINA — nanquim técnico: largura constante, 100% opaco ============ */
  B.add('fina', {
    nome: 'Caneta de ponta fina', motor: 'tinta', mix: 'source-over', alfa: 1, tam: [1, 14, 3.4], def: { op: 1, int: 1, tex: 0 }, suave: true, pontas: ['Redonda', 'Tracejada', 'Pontilhada'], dinamica: 'fixa', cor: '#1d1c22',
    gap: () => 1.6, raio: z => z * .6,
    stamp(st, x, y, p, an, dist, first) { const g = st.g, z = st.size; g.strokeStyle = g.fillStyle = st.color; if (st.tip === 2) { const k = Math.floor(dist / (z * 2.6)); if (first || k !== st.k) { g.beginPath(); g.arc(x, y, z * .55, 0, TAU); g.fill(); st.k = k; } return; } if (st.tip === 1 && dist % (z * 6) > z * 3.4) return; g.lineWidth = z; g.beginPath(); const a = first ? [x, y] : st.prev; g.moveTo(a[0], a[1]); g.lineTo(x + (first ? .01 : 0), y); g.stroke(); }
  });

  /* ============ 6. TINTEIRO — rápido engrossa, devagar afina; a tinta varia de tom e empoça ============ */
  B.add('tinteiro', {
    nome: 'Caneta tinteiro', motor: 'tinta', mix: 'multiply', alfa: 1, tam: [2, 40, 9], def: { op: 1, int: .85, tex: .4 }, pontas: ['Flexível', 'Média', 'Extrafina'], dinamica: 'rapida', estab: .62, cor: '#1f2a44',
    gap: z => clamp(z * .1, .7, 1.6), raio: z => z * .75, begin(st) { st.r = 0; },
    stamp(st, x, y, p, an, dist, first) {
      const g = st.g, z = st.size, v = [[.09, .58], [.18, .3], [.08, .16]][st.tip], R = z * (v[0] + v[1] * p) * smooth(-z * .25, z * 1.4, dist); const r = first ? z * v[0] : st.r + (R - st.r) * .28;
      const pool = (1 - st.int) * 26 + (S(N, dist * .5 + st.it.seed % 512, 40) - .5) * 40 * st.tex, k = st.rgb; g.fillStyle = `rgb(${clamp(k[0] + pool, 0, 255) | 0},${clamp(k[1] + pool, 0, 255) | 0},${clamp(k[2] + pool * 1.25, 0, 255) | 0})`;
      if (first) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } else capsule(g, st.prev, [x, y], st.r, r); st.r = r;
    }
  });

  /* ============ 7. CALIGRAFIA — pena chata em ângulo fixo: a direção define o grosso e o fino ============ */
  B.add('caligrafia', {
    nome: 'Caneta de caligrafia', motor: 'tinta', mix: 'multiply', alfa: 1, tam: [4, 70, 18], def: { op: 1, int: .9, tex: .4 }, pontas: ['45°', '30°', '60°', 'Pincel chato 0°'], dinamica: 'media', estab: .5, cor: '#26222c',
    gap: z => clamp(z * .06, .7, 2), raio: z => z * .62,
    stamp(st, x, y, p, an, dist, first) {
      const g = st.g, a = -[Math.PI / 4, Math.PI / 6, Math.PI / 3, 0][st.tip], h = st.size * .5 * (.86 + .2 * p), nx = Math.cos(a) * h, ny = Math.sin(a) * h, e = (S(N, dist * .7 + st.it.seed % 512, 90) - .5) * 30 * st.tex + (1 - st.int) * 40, k = st.rgb;
      g.strokeStyle = g.fillStyle = `rgb(${clamp(k[0] + e, 0, 255) | 0},${clamp(k[1] + e, 0, 255) | 0},${clamp(k[2] + e, 0, 255) | 0})`; nib(g, first ? [x, y] : st.prev, [x, y], nx, ny, Math.max(.7, st.size * .07));
    }
  });

  /* ============ 8. MARCADOR — tinta translúcida, uniforme no traço, que escurece ao sobrepor ============ */
  B.add('marcador', {
    nome: 'Marcador', motor: 'tinta', mix: 'multiply', alfa: .8, tam: [4, 110, 26], def: { op: 1, int: .8, tex: .5 }, pontas: ['Chanfrada', 'Redonda', 'Pincel'], dinamica: 'media', cor: '#4f9d9a',
    gap: z => clamp(z * .05, .8, 3), raio: z => z * .66, begin(st) { st.str = Array.from({ length: 7 }, () => [st.rnd() * 1.8 - .9, .04 + st.rnd() * .09, st.rnd() * 400]); },
    stamp(st, x, y, p, an, dist, first) {
      const g = st.g, z = st.size, a = first ? [x, y, p] : st.prev, c = F.col.mix(st.color, '#ffffff', (1 - st.int) * .45); g.globalCompositeOperation = 'source-over'; g.strokeStyle = g.fillStyle = c; let nx, ny;
      if (st.tip === 0) { const q = -.95; nx = Math.cos(q) * z * .42; ny = Math.sin(q) * z * .42; nib(g, a, [x, y], nx, ny, z * .3); }
      else { const r = st.tip === 1 ? z * .5 : z * (.14 + .46 * p) * smooth(-z * .3, z, dist); const r0 = first ? r : st.r; capsule(g, a, [x, y], r0, r); st.r = r; nx = -Math.sin(an) * r; ny = Math.cos(an) * r; }
      if (first || !st.tex) return; g.globalCompositeOperation = 'source-atop'; g.lineCap = 'butt';           // estrias da ponta de feltro
      for (const [o, w, ph] of st.str) { const v = S(N, dist * .35 + ph, ph) - .5; g.strokeStyle = v > 0 ? `rgba(0,0,0,${v * .1 * st.tex})` : `rgba(255,255,255,${-v * .26 * st.tex})`; g.lineWidth = z * w; g.beginPath(); g.moveTo(a[0] + nx * o, a[1] + ny * o); g.lineTo(x + nx * o, y + ny * o); g.stroke(); } g.lineCap = 'round'; g.globalCompositeOperation = 'source-over';
    }
  });

  /* ============ 9. MARCA-TEXTO — faixa fluorescente reta, transparente, deixa o texto legível ============ */
  B.add('marcatexto', {
    nome: 'Marca-texto', motor: 'tinta', mix: 'multiply', alfa: .62, tam: [10, 90, 34], def: { op: 1, int: .8, tex: .3 }, pontas: ['Chanfrada', 'Redonda'], dinamica: 'fixa', estab: .6, cor: '#f6e73c',
    gap: z => 2, raio: z => z * .6,
    stamp(st, x, y, p, an, dist, first) { const g = st.g, z = st.size, a = first ? [x, y] : st.prev, [h, s, v] = F.col.hsv(st.color); g.strokeStyle = g.fillStyle = F.col.fromHsv(h, Math.min(1, s * (.55 + .6 * st.int)), Math.min(1, v + .12)); if (st.tip === 1) { g.lineWidth = z; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(x + .01, y); g.stroke(); } else { g.lineJoin = 'miter'; nib(g, a, [x, y], z * .07, -z * .47, z * .06); } }
  });

  /* ============ 10. PINCEL — cerdas independentes, cada uma com sua carga de tinta que vai secando ============ */
  B.add('pincel', {
    nome: 'Pincel', motor: 'tinta', mix: 'source-over', alfa: 1, tam: [6, 120, 34], def: { op: 1, int: .7, tex: .55 }, pontas: ['Cheio', 'Seco', 'Fino'], dinamica: 'rapida', estab: .5, cor: '#22212b',
    gap: z => clamp(z * .05, 1, 3), raio: z => z * .66,
    begin(st) { const n = clamp(st.size * [1.5, 1.1, .8][st.tip] | 0, 14, 90); st.h = Array.from({ length: n }, () => { const q = st.rnd() * TAU, r = Math.sqrt(st.rnd()); return { x: Math.cos(q) * r, y: Math.sin(q) * r, w: .5 + st.rnd(), l: .25 + st.rnd(), ph: st.rnd() * 500, px: 0, py: 0 }; }); st.sp = .1; },
    stamp(st, x, y, p, an, dist, first) {
      const g = st.g, z = st.size, R = z * .5 * [.22 + .95 * p, .4 + .75 * p, .06 + .5 * p][st.tip] * smooth(-z * .15, z * .8, dist); st.sp = first ? R * .5 : lerp(st.sp, R, .22); const n = st.h.length, w = Math.max(.6, z / Math.sqrt(n) * .5), life = z * (14 + 60 * st.int) * [1, .4, 1.2][st.tip];
      g.strokeStyle = st.color; g.fillStyle = st.color; g.beginPath(); let c = 0;
      for (const b of st.h) { const bx = x + b.x * st.sp, by = y + b.y * st.sp; if (!first) { const dry = dist / (life * b.l) + (st.tip === 1 ? .62 : 0), k = S(N, dist * .45 + b.ph, b.ph) + (S(T, bx * .6, by * .6) - .5) * .5 * st.tex; if (k > (dry - .35) * .8 * (st.tex * 1.4 + .25)) { g.moveTo(b.px, b.py); g.lineTo(bx, by); c++; } } b.px = bx; b.py = by; }
      g.lineWidth = w * (.6 + .8 * Math.min(1, st.sp / (z * .4))); g.globalAlpha = .93; if (c) g.stroke(); g.globalAlpha = 1; if (first) { g.beginPath(); g.arc(x, y, st.sp * .8, 0, TAU); g.fill(); }
    }
  });

  /* ============ 11. AQUARELA — água e pigmento: borda que escurece, granulação e cores que se fundem úmidas ============ */
  B.add('aquarela', {
    nome: 'Aquarela', motor: 'campo', canais: 4, umida: true, mix: 'multiply', alfa: 1, tam: [14, 260, 84], def: { op: 1, int: .5, tex: .6 }, pontas: ['Molhada', 'Aguada', 'Seca'], dinamica: 'media', estab: .45, escala: 1.6, cor: '#4a90a4',
    gap: z => Math.max(1.4, z * .07), raio: z => z * .72,
    stamp(st, x, y, p) {
      const z = st.size, r = z * .5 * (.68 + .5 * p) * (.93 + st.rnd() * .14), s = st.s, f = st.f, jx = x + (st.rnd() - .5) * z * .07, jy = y + (st.rnd() - .5) * z * .07, px = (jx - st.win.x) * s, py = (jy - st.win.y) * s, R = r * s * 1.18, x0 = Math.max(0, Math.ceil(px - R)), x1 = Math.min(f.w - 1, Math.floor(px + R)), y0 = Math.max(0, Math.ceil(py - R)), y1 = Math.min(f.h - 1, Math.floor(py + R)); if (x1 < x0 || y1 < y0) return;
      const [cr, cg, cb] = st.rgb, A = f.a, W = f.b, C = f.c, iR = 1 / (R * R), wet = [.17, .24, .15][st.tip];
      for (let j = y0; j <= y1; j++) { const dy = j - py, o = j * f.w; for (let i = x0; i <= x1; i++) { const dx = i - px, d = 1 - (dx * dx + dy * dy) * iR; if (d <= 0) continue; const k = d * d * (3 - 2 * d) * wet, n = o + i, a = A[n], c = n * 3; A[n] = a + k * (1 - a); W[n] += k * .1;           // W: quanto pigmento se acumulou
        if (a < .02) { C[c] = cr; C[c + 1] = cg; C[c + 2] = cb; } else { const m = k * .85; C[c] += (cr - C[c]) * m; C[c + 1] += (cg - C[c + 1]) * m; C[c + 2] += (cb - C[c + 2]) * m; } } }
      f.mark(x0, y0, x1, y1);
    },
    shade(st, f, d, x0, y0, x1, y1) {
      const tx = st.tex, it = .3 + st.int * .95, w = st.tip === 1, dry = st.tip === 2, C = f.c, W = f.b;
      scan(st, f, x0, y0, x1, y1, (q, i, a, u, v) => {
        const n = S(N, u * .62, v * .62) * .55 + S(N, u * 2.3 + 60, v * 2.3) * .3 + S(T, u * .5, v * .5) * .15, h = a + (n - .5) * (w ? .3 : .52) * (.35 + tx), e0 = .3, body = smooth(e0, e0 + (w ? .3 : .055), h); if (body <= 0) return;
        const rim = 1 - smooth(e0 + .02, e0 + .3, h), pool = S(N, u * .34 + 130, v * .34 + 40), g = S(T, u * .62, v * .62) - .5; let al = body * it * (.3 + .3 * pool * (.4 + tx) + .16 * Math.min(1, W[i]) + (w ? .02 : .3) * rim * rim + g * .13 * tx); if (dry) al *= smooth(-.1, .2, a * 1.05 - S(T, u * .5, v * .5) * tx);
        const c = i * 3, k = (pool - .5) * 16; d[q] = C[c] + k; d[q + 1] = C[c + 1] + k * .4; d[q + 2] = C[c + 2] - k; d[q + 3] = 255 * clamp(al, 0, .97);
      });
    }
  });

  /* ============ 12. PINTURA — massa opaca com relevo: sulcos das cerdas recebem luz ============ */
  B.add('pintura', {
    nome: 'Pincel de pintura', motor: 'campo', canais: 2, mix: 'source-over', alfa: 1, tam: [10, 200, 54], def: { op: 1, int: .7, tex: .6 }, pontas: ['Chato', 'Redondo', 'Leque'], dinamica: 'media', estab: .45, escala: 2, cor: '#c9503c',
    gap: z => Math.max(1.2, z * .045), raio: z => z * .62,
    begin(st) { const r = st.rnd, P = st.pr = new Float32Array(66); let v = r(); for (let i = 0; i < 66; i++) { v = v * .35 + r() * .65; P[i] = v; } st.an = null; },
    stamp(st, x, y, p, an, dist, first) {
      if (first) { st.p0 = [x, y, p]; return; } if (st.an == null) st.an = an; else { let q = an - st.an; q = Math.atan2(Math.sin(q), Math.cos(q)); st.an += q * .16; }
      const f = st.f, s = st.s, z = st.size, R = z * .5 * (.82 + .24 * p) * s, F2 = [.2, .85, .3][st.tip], L = R * F2, px = (x - st.win.x) * s, py = (y - st.win.y) * s, c = Math.cos(st.an), n = Math.sin(st.an), E = Math.ceil(R + 1), x0 = Math.max(0, px - E | 0), x1 = Math.min(f.w - 1, px + E | 0), y0 = Math.max(0, py - E | 0), y1 = Math.min(f.h - 1, py + E | 0); if (x1 < x0 || y1 < y0) return;
      const A = f.a, H = f.b, P = st.pr, dry = clamp((dist / (z * (6 + st.int * 40)) - .25) * .9, 0, st.tip === 2 ? .9 : .72) + (st.tip === 2 ? .3 : 0);
      for (let j = y0; j <= y1; j++) { const dy = j - py, o = j * f.w; for (let i = x0; i <= x1; i++) { const dx = i - px, u = (dx * c + dy * n) / L, v = (-dx * n + dy * c) / R, e = 1 - (st.tip === 0 ? Math.max(u * u, v * v) : u * u + v * v); if (e <= 0) continue; const b = (v * .5 + .5) * 64, k = b | 0, h = P[k] + (P[k + 1] - P[k]) * (b - k), sw = S(N, dist * .16 + h * 90, v * 60 + 200); const m = Math.min(1, e * R * .13) * smooth(dry - .16, dry + .06, h * .75 + sw * .32), t = o + i; if (m > A[t]) A[t] = m; else A[t] += (1 - A[t]) * m * .06; H[t] += (h * .8 + sw * .4 - H[t]) * .5 * m; } } f.mark(x0, y0, x1, y1);
    },
    end(st) { if (st.p0 && st.an == null) { st.an = -.4; this.stamp(st, ...st.p0, -.4, .01, false); } },
    shade(st, f, d, x0, y0, x1, y1) { const [r, g, b] = st.rgb, H = f.b, w = f.w, tx = st.tex, m = f.w * f.h; scan(st, f, x0, y0, x1, y1, (q, i, a, u, v) => { const l = i > w && i < m - w ? ((H[i + 1] - H[i - 1]) * .55 + (H[i + w] - H[i - w]) * .85) : 0, k = clamp(-l * 230 * tx, -52, 60) + (H[i] - .55) * 34 * tx + (S(N, u * .9, v * .9) - .5) * 14; d[q] = r + k; d[q + 1] = g + k; d[q + 2] = b + k; d[q + 3] = 255 * Math.min(1, a * 1.15); }); }
  });
})();
;
/* ===== js/render.js ===== */
/* Folha — composição da página. A página é uma lista de itens vivos (traço, preenchimento, forma, imagem, mistura);
   nada é achatado. Borracha e recorte ficam guardados em cada item, em coordenadas do próprio item, e acompanham seus movimentos. */
(function () {
  const F = window.Folha, U = F.u, M = F.m, X = F.box, B = F.brush, { clamp } = U, TAU = Math.PI * 2;
  const R = F.render = {}, boxes = new WeakMap();
  const I = [1, 0, 0, 1, 0, 0], mat = it => it.m || I;

  /* ---------- caixas ---------- */
  const shapePts = it => it.k === 'ellipse' ? (() => { const a = [], c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0); for (let i = 0; i < 64; i++) { const t = i / 64 * TAU, x = Math.cos(t) * it.rx, y = Math.sin(t) * it.ry; a.push(it.cx + x * c - y * s, it.cy + x * s + y * c); } return a; })() : it.pts;
  R.shapePts = shapePts;
  R.local = it => {                                                  // caixa em coordenadas do item
    let b = boxes.get(it); if (b) return b;
    if (it.t === 'stroke' || it.t === 'blend') { const pad = (it.t === 'blend' ? it.size * .5 : B.all[it.tool].raio(it.size, it.tip || 0)) + 3; for (const u of it.subs) if (u.p.length) b = X.uni(b, X.of(u.p, 3, pad)); }
    else if (it.t === 'erase') b = X.of(it.e.p, 2, it.e.r); else if (it.t === 'fill') for (const l of it.loops) b = X.uni(b, X.of(l, 2, 1 + (it.rim || 0) * 2.6));
    else if (it.t === 'shape') b = X.of(shapePts(it), 2, it.w * (it.heads ? 3.4 : .6) + 2);
    else if (it.t === 'text') { const p = F.text.pad(it); b = { x: -p, y: -p * .6, w: it.w + 2 * p, h: it.h + 1.2 * p }; }
    else { const c = it.crop || { x: 0, y: 0, w: it.w, h: it.h }; b = { ...c }; }
    b ||= { x: 0, y: 0, w: 1, h: 1 }; for (const c of it.clip || []) if (!c.out) { const k = X.cut(b, X.of(c.p, 2)); if (k.w > 0 && k.h > 0) b = k; else b = { x: b.x, y: b.y, w: .1, h: .1 }; }
    boxes.set(it, b); return b;
  };
  R.box = it => X.of(M.poly(mat(it), X.pts(R.local(it))), 2);

  /* ---------- desenho de cada tipo no espaço local ---------- */
  const smoothLoop = (g, l) => { const n = l.length; g.moveTo((l[n - 2] + l[0]) / 2, (l[n - 1] + l[1]) / 2); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; g.quadraticCurveTo(l[i], l[i + 1], (l[i] + l[j]) / 2, (l[i + 1] + l[j + 1]) / 2); } g.closePath(); };
  const headAt = (g, x, y, a, w) => { const L = w * 3.2 + 7; g.beginPath(); g.moveTo(x - Math.cos(a - .5) * L, y - Math.sin(a - .5) * L); g.lineTo(x, y); g.lineTo(x - Math.cos(a + .5) * L, y - Math.sin(a + .5) * L); g.stroke(); };
  function paint(it, g, win) {
    if (it.t === 'stroke') return B.render(it, g, win);
    g.setTransform(win.s, 0, 0, win.s, -win.x * win.s, -win.y * win.s);
    if (it.t === 'fill') { g.fillStyle = it.c; g.beginPath(); for (const l of it.loops) smoothLoop(g, l);
      if (it.rim) { g.strokeStyle = it.c; g.lineJoin = 'round'; g.lineWidth = it.rim * 2; g.shadowColor = 'rgba(20,16,34,.34)'; g.shadowBlur = it.rim * 1.1 * win.s; g.shadowOffsetY = it.rim * .22 * win.s; g.stroke(); g.shadowColor = 'transparent'; g.fill(); }
      else g.fill('evenodd'); }
    else if (it.t === 'shape') {
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = it.w; g.strokeStyle = it.c; g.beginPath(); const p = it.pts;
      if (it.k === 'ellipse') g.ellipse(it.cx, it.cy, it.rx, it.ry, it.rot || 0, 0, TAU); else if (it.k === 'curve') { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); g.lineTo(p[p.length - 2], p[p.length - 1]); }
      else { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (it.k !== 'line') g.closePath(); }
      if (it.fill) { g.fillStyle = it.fill; g.fill(); } if (it.w > 0) g.stroke();
      if (it.heads && p) { const n = p.length; headAt(g, p[n - 2], p[n - 1], Math.atan2(p[n - 1] - p[n - 3], p[n - 2] - p[n - 4]), it.w); if (it.heads > 1) headAt(g, p[0], p[1], Math.atan2(p[1] - p[3], p[0] - p[2]), it.w); }
    } else if (it.t === 'text') F.text.paint(it, g);
    else if (it.t === 'img') { const b = F.bitmapNow(it.blob); if (!b) return; g.imageSmoothingQuality = 'high'; const c = it.crop; if (c) { const k = b.width / it.w, q = b.height / it.h; g.drawImage(b, c.x * k, c.y * q, c.w * k, c.h * q, c.x, c.y, c.w, c.h); } else g.drawImage(b, 0, 0, it.w, it.h); }
  }

  /* borracha: disco macio reaproveitado */
  let soft; const softDisc = () => { if (soft) return soft; soft = F.cv(128, 128); const g = soft.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#000'); q.addColorStop(.35, 'rgba(0,0,0,.85)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return soft; };
  R.eraseSeg = (g, e, i0 = 0) => {                                   // g já transformado; e = { r, k, soft, p:[x,y,...] }
    g.globalCompositeOperation = 'destination-out'; const p = e.p;
    if (!e.soft) { g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; g.lineWidth = e.r * 2; g.strokeStyle = '#000'; g.beginPath(); const s = Math.max(0, i0 - 2); g.moveTo(p[s], p[s + 1]); for (let i = s + 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (p.length - s <= 2) g.lineTo(p[s] + .01, p[s + 1]); g.stroke(); }
    else { const d = softDisc(), st = e.r * .3; g.globalAlpha = e.k * .5; const put = (x, y) => g.drawImage(d, x - e.r, y - e.r, e.r * 2, e.r * 2); if (i0 === 0) put(p[0], p[1]); for (let i = Math.max(2, i0); i < p.length; i += 2) { const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], n = Math.max(1, Math.round(Math.hypot(dx, dy) / st)); for (let j = 1; j <= n; j++) put(p[i - 2] + dx * j / n, p[i - 1] + dy * j / n); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  const polyPath = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };

  /* ---------- raster de um item, com cache ---------- */
  const cache = new Map(); let used = 0; const BUDGET = F.light ? 14e6 : 42e6;
  const trim = () => { for (const [k, v] of cache) { if (used <= BUDGET) break; used -= v.px; cache.delete(k); } };
  R.forget = () => { cache.clear(); used = 0; };
  const cap = it => { let m = 1e9; if (it.t === 'stroke') { const d = B.all[it.tool]; if (d.motor === 'campo') m = d.escala || clamp(110 / Math.max(4, it.size), 2, 7); } return m; };
  R.scaleFor = (it, S) => Math.min(S * M.sc(mat(it)), cap(it));
  R.raster = (it, S, view) => {                                      // view = janela visível (unidades da página) para renderização parcial
    let s = R.scaleFor(it, S), b = R.local(it), part = false;
    if (view) { const v = X.of(M.poly(M.inv(mat(it)), X.pts(view)), 2, 3 / s), c = X.cut(b, v); if (c.w <= 0 || c.h <= 0) return null; if (c.w * c.h < b.w * b.h * .8) { b = c; part = true; } }
    if (!part) { const h = cache.get(it); if (h && Math.abs(h.s - s) < 1e-3) { cache.delete(it); cache.set(it, h); return h; } }
    s = Math.min(s, Math.sqrt(16e6 / Math.max(1, b.w * b.h))); const x = Math.floor(b.x * s) / s, y = Math.floor(b.y * s) / s, w = Math.ceil((b.x + b.w - x) * s) + 1, h = Math.ceil((b.y + b.h - y) * s) + 1, c = F.cv(w, h), g = c.getContext('2d'), win = { x, y, s, w: c.width, h: c.height };
    paint(it, g, win); g.setTransform(s, 0, 0, s, -x * s, -y * s);
    for (const q of it.clip || []) { g.globalCompositeOperation = q.out ? 'destination-out' : 'destination-in'; g.fillStyle = '#000'; polyPath(g, q.p); g.fill(); g.globalCompositeOperation = 'source-over'; }
    for (const e of it.er || []) R.eraseSeg(g, e);
    const o = { c, x, y, w: c.width / s, h: c.height / s, s, px: c.width * c.height }; if (!part) { const old = cache.get(it); if (old) used -= old.px; cache.delete(it); cache.set(it, o); used += o.px; trim(); } return o;
  };
  R.mixOf = it => it.t === 'stroke' ? B.all[it.tool].mix : it.mix || 'source-over';
  R.alphaOf = it => (it.op ?? 1) * (it.t === 'stroke' ? B.all[it.tool].alfa : 1);

  /* ---------- mistura: arrasta ou esfuma o que já está na camada de tinta ---------- */
  R.blendRun = (g, it, S, ox, oy) => {                               // devolve um passo incremental (x,y) em unidades da página
    const m = mat(it), d = it.size * M.sc(m) * S, D = Math.max(4, Math.min(420, Math.ceil(d))), t = F.cv(D, D), q = t.getContext('2d'), mask = F.cv(D, D), w = mask.getContext('2d'); w.globalAlpha = clamp(.25 + it.int * .75, 0, 1); w.drawImage(softDisc(), 0, 0, D, D);
    const small = F.cv(Math.max(3, D / 7), Math.max(3, D / 7)), sg = small.getContext('2d'); let px, py, left = 0, first = true; const cv = g.canvas, st = Math.max(1, d * (it.tip === 1 ? .16 : .085));
    const dabAt = (x, y, lx, ly) => {
      q.globalCompositeOperation = 'copy'; if (it.tip === 1) { sg.globalCompositeOperation = 'copy'; sg.imageSmoothingEnabled = true; sg.drawImage(cv, x - d / 2, y - d / 2, d, d, 0, 0, small.width, small.height); q.imageSmoothingQuality = 'high'; q.drawImage(small, 0, 0, D, D); } else q.drawImage(cv, lx - d / 2, ly - d / 2, d, d, 0, 0, D, D);
      q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.drawImage(mask, x - d / 2, y - d / 2, d, d); g.globalCompositeOperation = 'lighter'; g.drawImage(t, x - d / 2, y - d / 2, d, d); g.globalCompositeOperation = 'source-over';
    };
    return (X0, Y0) => { const a = M.ap(m, X0, Y0), x = (a[0] - ox) * S, y = (a[1] - oy) * S; if (first) { px = x; py = y; first = false; if (it.tip === 1) dabAt(x, y, x, y); return; } const L = Math.hypot(x - px, y - py); if (L < .01) return; let k = st - left; const dx = (x - px) / L, dy = (y - py) / L; while (k <= L) { const nx = px + dx * k, ny = py + dy * k; dabAt(nx, ny, nx - dx * st, ny - dy * st); k += st; } left = L - (k - st); px = x; py = y; };
  };

  /* ---------- compor item em um canvas com escala S e origem (ox,oy) ---------- */
  R.item = (g, it, S, ox = 0, oy = 0, view) => {
    if (it.t === 'erase') { const m = mat(it); g.save(); g.setTransform(S * m[0], S * m[1], S * m[2], S * m[3], S * (m[4] - ox), S * (m[5] - oy)); R.eraseSeg(g, it.e); g.restore(); return; }
    if (it.t === 'blend') { g.save(); for (const u of it.subs) { const f = R.blendRun(g, it, S, ox, oy); for (let i = 0; i < u.p.length; i += 3) f(u.p[i], u.p[i + 1]); } g.restore(); return; }
    const r = R.raster(it, S, view); if (!r) return; const m = mat(it); g.save(); g.globalAlpha = R.alphaOf(it); g.globalCompositeOperation = R.mixOf(it); g.imageSmoothingQuality = 'high';
    const pure = m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && Math.abs(r.s - S) < 1e-3;
    if (pure) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r.c, Math.round((r.x + m[4] - ox) * S), Math.round((r.y + m[5] - oy) * S)); }
    else { g.setTransform(S * m[0], S * m[1], S * m[2], S * m[3], S * (m[4] - ox), S * (m[5] - oy)); g.drawImage(r.c, r.x, r.y, r.w, r.h); } g.restore();
  };

  /* bloqueio: esfuminho e borracha levam em `ex` os objetos que estavam bloqueados. Quando existem, a página é composta em
     camadas (grupos seguidos com a mesma proteção) e cada operação só alcança as que não a excluem. */
  const op = it => it.t === 'blend' || it.t === 'erase';
  R.layered = list => list.some(i => op(i) && i.ex);
  R.layers = async (list, S, w, h, ox, oy, view, live, tick) => {
    const ops = list.filter(i => op(i) && i.ex).map(i => [i, new Set(i.ex)]), L = [];
    for (const it of list) {
      if (op(it)) { for (const l of L) if (!l.not.has(it)) R.item(l.g, it, S, ox, oy, view); }
      else if (!view || X.hit(R.box(it), view)) {
        const not = ops.filter(o => it.k && o[1].has(it.k)).map(o => o[0]), lock = !!(live && it.lock), mul = R.mixOf(it) === 'multiply', bx = R.box(it), under = q => L.slice(0, -1).some(k => k.a.some(z => X.hit(z, q))); let l = L[L.length - 1];
        /* tinta que multiplica (aquarela, grafite, marcador…) precisa enxergar o que está nos grupos de baixo: não divide o grupo com tinta opaca */
        const apart = l && l.mul !== mul && L.length > 1 && L.length < 24 && (mul ? under(bx) : l.a.some(under));
        if (!l || apart || l.lock !== lock || l.not.size !== not.length || not.some(o => !l.not.has(o))) { const c = F.cv(w, h); L.push(l = { c, g: c.getContext('2d'), not: new Set(not), lock, mul: true, a: [] }); }
        l.mul &&= mul; l.a.push(bx); R.item(l.g, it, S, ox, oy, view);
      } if (tick && await tick() === false) return null;
    } return L;
  };
  R.merge = (g, L, x = 0, y = 0, w = g.canvas.width, h = g.canvas.height) => { x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(g.canvas.width - x, Math.ceil(w)); h = Math.min(g.canvas.height - y, Math.ceil(h)); if (w <= 0 || h <= 0) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(x, y, w, h); for (const l of L) { g.globalCompositeOperation = l.mul ? 'multiply' : 'source-over'; g.drawImage(l.c, x, y, w, h, x, y, w, h); } g.restore(); };

  /* camadas da página: page.layers = { l: [de baixo para cima], g: [grupos] }; cada item diz a sua em `ly`. Sem isso, a página tem uma só */
  R.BASE = 'base'; R.ONE = { l: [{ id: 'base', name: 'Camada 1' }], g: [] }; R.layOf = i => i.ly || 'base';
  R.layState = (L, l) => { const g = l.g && L.g.find(x => x.id === l.g); return { op: (l.op ?? 1) * (g?.op ?? 1), hid: !!(l.hid || g?.hid), lock: !!(l.lock || g?.lock) }; };
  /* tinta de uma lista de itens, num canvas próprio; `tick` devolve false para desistir */
  R.paint = async (list, S, w, h, ox = 0, oy = 0, view = null, tick) => {
    const c = F.cv(w, h), g = c.getContext('2d'); if (R.layered(list)) { const l = await R.layers(list, S, c.width, c.height, ox, oy, view, false, tick); if (!l) return null; R.merge(g, l); return c; }
    for (const it of list) { if (view && it.t !== 'erase' && it.t !== 'blend' && !X.hit(R.box(it), view)) continue; R.item(g, it, S, ox, oy, view); if (tick && await tick() === false) return null; } return c;
  };

  /* imagem final de uma página (papel + tinta) */
  R.page = async (page, w, bare, sh) => { await F.readyPage(page); const s = w / F.PW, ink = F.cv(w, F.PH * s), g = ink.getContext('2d'); let t = performance.now(); const tick = async () => { if (performance.now() - t > 24) { await F.wait(0); t = performance.now(); } }; if (page.layers?.l.length > 1 || page.layers?.l.some(l => l.op != null || l.hid)) { for (const l of page.layers.l) { const e = R.layState(page.layers, l), q = e.hid || !e.op ? [] : page.items.filter(i => R.layOf(i) === l.id); if (!q.length) continue; const k = await R.paint(q, s, ink.width, ink.height, 0, 0, null, tick); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = e.op; g.drawImage(k, 0, 0); } g.globalAlpha = 1; } else if (R.layered(page.items)) R.merge(g, await R.layers(page.items, s, ink.width, ink.height, 0, 0, null, false, tick)); else for (const it of page.items) { R.item(g, it, s); await tick(); } const c = F.cv(w, F.PH * s), x = c.getContext('2d'); if (!bare) F.drawPaper(x, page.paper, s, 0, 0, 1, sh); x.drawImage(ink, 0, 0); return c; };

  /* ---------- teste de toque ---------- */
  let hitC; R.hit = (it, x, y, tol = 6, whole) => {                         // o ponto encosta no conteúdo visível?
    if (it.t === 'blend' || it.t === 'erase') return false; const m = mat(it), b = R.box(it); if (!X.has({ x: b.x - tol, y: b.y - tol, w: b.w + 2 * tol, h: b.h + 2 * tol }, x, y)) return false;
    if (whole && it.t === 'text') return X.has(R.local(it), ...M.ap(M.inv(m), x, y)); hitC ||= F.cv(17, 17); const g = hitC.getContext('2d', { willReadFrequently: true }), S = 8 / Math.max(tol, 1); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 17, 17); const k = { ...it, op: 1 }, r = R.raster(it, 1); if (!r) return false; g.setTransform(S * m[0], S * m[1], S * m[2], S * m[3], S * (m[4] - x + tol), S * (m[5] - y + tol)); g.drawImage(r.c, r.x, r.y, r.w, r.h);
    const d = g.getImageData(0, 0, 17, 17).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return true; return false;
  };
  R.empty = it => { const b = R.local(it), s = Math.min(.5, 200 / Math.max(b.w, b.h)); const r = R.raster(it, 1), c = F.cv(b.w * s + 2, b.h * s + 2), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(r.c, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) return false; return true; };
  /* menor distância entre um caminho (página) e o item, para saber se a borracha encostou */
  R.touches = (it, path, r) => { if (it.t === 'erase') return false; const b = R.box(it), q = X.of(path, 2, r); if (!X.hit(b, q)) return false; if (it.t !== 'stroke') return true; const m = mat(it), k = r + B.all[it.tool].raio(it.size, it.tip || 0) * M.sc(m) + 2; for (const u of it.subs) for (let i = 0; i < u.p.length; i += 3) { const a = M.ap(m, u.p[i], u.p[i + 1]), n = i + 3 < u.p.length ? M.ap(m, u.p[i + 3], u.p[i + 4]) : a; for (let j = 0; j < path.length; j += 2) if (U.segDist(path[j], path[j + 1], a[0], a[1], n[0], n[1]) < k) return true; } return false; };

  /* ---------- preenchimento inteligente: inunda, expande sob o contorno e vetoriza ---------- */
  R.flood = (img, w, h, sx, sy, tol) => {
    const d = new Uint32Array(img.data.buffer), px = img.data, m = new Uint8Array(w * h), s0 = (sy * w + sx) * 4, r = px[s0], g = px[s0 + 1], b = px[s0 + 2], T = tol * tol * 3, ok = i => { if (m[i]) return false; const o = i * 4, x = px[o] - r, y = px[o + 1] - g, z = px[o + 2] - b; return x * x + y * y + z * z <= T; };
    const st = [sx, sy]; let n = 0; while (st.length) { const y = st.pop(); let x = st.pop(), i = y * w + x; if (!ok(i)) continue; while (x > 0 && ok(i - 1)) { x--; i--; } let up = false, dn = false; while (x < w && ok(i)) { m[i] = 1; n++; if (y > 0) { const k = ok(i - w); if (k && !up) st.push(x, y - 1); up = k; } if (y < h - 1) { const k = ok(i + w); if (k && !dn) st.push(x, y + 1); dn = k; } x++; i++; } } return { m, n };
  };
  R.grow = (m, w, h, n) => { let a = m; for (let k = 0; k < n; k++) { const b = a.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!a[i] && ((x && a[i - 1]) || (x < w - 1 && a[i + 1]) || (y && a[i - w]) || (y < h - 1 && a[i + w]))) b[i] = 1; } a = b; } return a; };
  R.trace = (m, w, h, k) => {                                        // contornos fechados da máscara, simplificados
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x], next = new Map(), W = w + 1, add = (a, b) => { const l = next.get(a); l ? l.push(b) : next.set(a, [b]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { const p = y * W + x; if (!at(x, y - 1)) add(p, p + 1); if (!at(x + 1, y)) add(p + 1, p + 1 + W); if (!at(x, y + 1)) add(p + 1 + W, p + W); if (!at(x - 1, y)) add(p + W, p); }
    const out = []; for (const [s] of next) { while (next.get(s)?.length) { const l = []; let c = s; do { l.push((c % W) * k, (c / W | 0) * k); const q = next.get(c); if (!q?.length) break; c = q.pop(); } while (c !== s); if (l.length >= 24) { const z = R.simplify(l, .75 * k, true); if (z.length >= 6) out.push(z.map(v => Math.round(v * 10) / 10)); } } } return out;
  };
  R.simplify = (p, eps, closed) => { const n = p.length / 2; if (n < 4) return p; const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]]; if (closed) { let far = 0, fd = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(p[i * 2] - p[0], p[i * 2 + 1] - p[1]); if (d > fd) { fd = d; far = i; } } keep[far] = 1; st.length = 0; st.push([0, far], [far, n - 1]); } while (st.length) { const [a, b] = st.pop(); let d = 0, k = -1; for (let i = a + 1; i < b; i++) { const e = U.segDist(p[i * 2], p[i * 2 + 1], p[a * 2], p[a * 2 + 1], p[b * 2], p[b * 2 + 1]); if (e > d) { d = e; k = i; } } if (d > eps) { keep[k] = 1; st.push([a, k], [k, b]); } } const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(p[i * 2], p[i * 2 + 1]); return o; };

  /* ---------- adesivo: silhueta arredondada do que foi recortado ---------- */
  R.soften = (p, sig, step = 3) => {                                 // reamostra um contorno fechado e o suaviza ao longo do próprio comprimento
    const n = p.length / 2, D = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; D.push(D[i] + Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1])); } const L = D[n], N = clamp(Math.round(L / step), 24, 1400), d = L / N, q = []; for (let i = 0, k = 0; i < N; i++) { const t = i * d; while (D[k + 1] < t && k < n - 1) k++; const j = (k + 1) % n, f = (t - D[k]) / (D[k + 1] - D[k] || 1); q.push(p[k * 2] + (p[j * 2] - p[k * 2]) * f, p[k * 2 + 1] + (p[j * 2 + 1] - p[k * 2 + 1]) * f); }
    const s = sig / d, r = Math.min(N >> 1, Math.ceil(s * 2.6)), w = [], o = []; let W = 0; for (let i = -r; i <= r; i++) W += w[i + r] = Math.exp(-i * i / (2 * s * s)); for (let i = 0; i < N; i++) { let x = 0, y = 0; for (let j = -r; j <= r; j++) { const c = (i + j + N) % N * 2; x += q[c] * w[j + r]; y += q[c + 1] * w[j + r]; } o.push(x / W, y / W); } return o;
  };
  const far = (m, w, h, v) => {                                      // distância (px) de cada ponto até a máscara de valor v
    const d = new Float32Array(w * h).fill(1e6), D = Math.SQRT2; for (let i = 0; i < d.length; i++) if (m[i] === v) d[i] = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let a = d[i]; if (!a) continue; if (x) a = Math.min(a, d[i - 1] + 1); if (y) { a = Math.min(a, d[i - w] + 1); if (x) a = Math.min(a, d[i - w - 1] + D); if (x < w - 1) a = Math.min(a, d[i - w + 1] + D); } d[i] = a; }
    for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) { let a = d[i]; if (!a) continue; if (x < w - 1) a = Math.min(a, d[i + 1] + 1); if (y < h - 1) { a = Math.min(a, d[i + w] + 1); if (x < w - 1) a = Math.min(a, d[i + w + 1] + D); if (x) a = Math.min(a, d[i + w - 1] + D); } d[i] = a; } return d;
  };
  const round = (m, w, h, r) => { r = Math.max(1, Math.round(r)); let a = Float32Array.from(m), b = new Float32Array(w * h); const k = 1 / (2 * r + 1); for (let t = 0; t < 3; t++) { for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = 0; x < r && x < w; x++) s += a[o + x]; for (let x = 0; x < w; x++) { if (x + r < w) s += a[o + x + r]; if (x - r > 0) s -= a[o + x - r - 1]; b[o + x] = s * k; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y < r && y < h; y++) s += b[y * w + x]; for (let y = 0; y < h; y++) { if (y + r < h) s += b[(y + r) * w + x]; if (y - r > 0) s -= b[(y - r - 1) * w + x]; a[y * w + x] = s * k; } } } return m.map((_, i) => a[i] > .5 ? 1 : 0); };
  R.outline = list => {                                              // contornos externos (página) do conjunto; fotos e traços recebem folgas diferentes
    let b = null; for (const it of list) b = X.uni(b, R.box(it)); const size = Math.max(b.w, b.h), pad = clamp(size * .06, 16, 60) + 8, k = Math.min(1, 620 / (size + 2 * pad)), ox = b.x - pad, oy = b.y - pad, w = Math.ceil((b.w + 2 * pad) * k), h = Math.ceil((b.h + 2 * pad) * k);
    const mask = f => { const c = F.cv(w, h), g = c.getContext('2d', { willReadFrequently: true }); let any = false; for (const it of list) if (f(it)) { any = true; R.item(g, { ...it, op: 1 }, k, ox, oy); } const m = new Uint8Array(w * h); if (any) { const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 46 ? 1 : 0; } return m; };
    const pic = mask(i => i.t === 'img'), ink = far(mask(i => i.t !== 'img'), w, h, 1), g0 = 5 * k; let m = pic.map((v, i) => v || ink[i] <= g0 ? 1 : 0); const join = clamp(size * .035, 8, 34) * k, o = far(m, w, h, 1), c = far(o.map(v => v <= join ? 1 : 0), w, h, 0); m = m.map((v, i) => v || c[i] > join ? 1 : 0);
    const out = R.flood({ data: new Uint8ClampedArray(new Uint8Array(new Uint32Array(m).buffer)) }, w, h, 0, 0, 0).m; m = round(out.map(v => v ? 0 : 1), w, h, clamp(size * .014, 3, 13) * k); m = m.map((v, i) => v || ink[i] <= g0 ? 1 : 0);
    return R.trace(m, w, h, 1).map(l => { let a = 0; for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) a += l[j] * l[i + 1] - l[i] * l[j + 1]; return Math.abs(a) < 60 ? null : R.simplify(R.soften(l, 3.2, 1.5).map((v, i) => v / k + (i % 2 ? oy : ox)), .12, true).map(U.r2); }).filter(Boolean);
  };

  /* ---------- correção automática de formas ---------- */
  R.recognize = raw => {                                             // raw = [x,y,...]; devolve campos de uma forma ou null
    let L = 0; const n = raw.length / 2; if (n < 3) return null; for (let i = 1; i < n; i++) L += Math.hypot(raw[i * 2] - raw[i * 2 - 2], raw[i * 2 + 1] - raw[i * 2 - 1]); if (L < 24) return null;
    const p = [], N = 72; let acc = 0, k = 0; for (let i = 0; i < N; i++) { const t = L * i / (N - 1); while (k < n - 2) { const s = Math.hypot(raw[k * 2 + 2] - raw[k * 2], raw[k * 2 + 3] - raw[k * 2 + 1]); if (acc + s >= t) break; acc += s; k++; } const s = Math.hypot(raw[k * 2 + 2] - raw[k * 2], raw[k * 2 + 3] - raw[k * 2 + 1]) || 1, q = clamp((t - acc) / s, 0, 1); p.push(raw[k * 2] + (raw[k * 2 + 2] - raw[k * 2]) * q, raw[k * 2 + 1] + (raw[k * 2 + 3] - raw[k * 2 + 1]) * q); }
    const ax = p[0], ay = p[1], ex = p[N * 2 - 2], ey = p[N * 2 - 1], bb = X.of(p, 2), dia = Math.hypot(bb.w, bb.h), chord = Math.hypot(ex - ax, ey - ay);
    const line = (x0, y0, x1, y1, h) => { const a = Math.atan2(y1 - y0, x1 - x0), q = Math.round(a / (Math.PI / 12)) * Math.PI / 12, d = Math.hypot(x1 - x0, y1 - y0), s = Math.abs(a - q) < .07 ? q : a; return { k: 'line', pts: [x0, y0, x0 + Math.cos(s) * d, y0 + Math.sin(s) * d], heads: h || 0 }; };
    const dev = (a, b, x0, y0, x1, y1) => { let m = 0; for (let i = a; i <= b; i++) m = Math.max(m, U.segDist(p[i * 2], p[i * 2 + 1], x0, y0, x1, y1)); return m; };
    if (chord > dia * .82 && dev(0, N - 1, ax, ay, ex, ey) < chord * .075) return line(ax, ay, ex, ey);
    let tip = 0, td = 0; for (let i = 0; i < N; i++) { const d = Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay); if (d > td + .5) { td = d; tip = i; } }                    // seta: haste reta e retorno curto na ponta
    const tx = p[tip * 2], ty = p[tip * 2 + 1], rest = (N - 1 - tip) / (N - 1) * L; let fi = 0; for (let i = 0; i < N; i++) if (Math.hypot(p[i * 2] - tx, p[i * 2 + 1] - ty) < dia * .05) { fi = i; break; }
    if (dev(0, fi, ax, ay, tx, ty) < td * .08 && rest > td * .1 && rest < td * 1.25 && Math.hypot(ex - ax, ey - ay) > td * .45) return line(ax, ay, tx, ty, 1);
    const closed = chord < Math.max(L * .16, 18); if (!closed) { const s = R.simplify(p, dia * .012, false); return { k: 'curve', pts: s }; }
    let cx = 0, cy = 0; for (let i = 0; i < N; i++) { cx += p[i * 2]; cy += p[i * 2 + 1]; } cx /= N; cy /= N; let xx = 0, yy = 0, xy = 0; for (let i = 0; i < N; i++) { const x = p[i * 2] - cx, y = p[i * 2 + 1] - cy; xx += x * x; yy += y * y; xy += x * y; } let rot = .5 * Math.atan2(2 * xy, xx - yy); const pr = r => { const c = Math.cos(r), s = Math.sin(r); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (let i = 0; i < N; i++) { const x = p[i * 2] * c + p[i * 2 + 1] * s, y = -p[i * 2] * s + p[i * 2 + 1] * c; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return { rx: (b - a) / 2, ry: (f - e) / 2, cx: (a + b) / 2 * c - (e + f) / 2 * s, cy: (a + b) / 2 * s + (e + f) / 2 * c }; };
    let c0 = pr(0), use = c0, rr = 0; const err = (o, r) => { const c = Math.cos(r), s = Math.sin(r); let e = 0; for (let i = 0; i < N; i++) { const x = p[i * 2] - o.cx, y = p[i * 2 + 1] - o.cy, u = (x * c + y * s) / o.rx, v = (-x * s + y * c) / o.ry; e += Math.abs(Math.hypot(u, v) - 1); } return e / N; }; let eE = err(c0, 0); const cr = pr(rot), e2 = err(cr, rot); if (e2 < eE * .7) { eE = e2; use = cr; rr = rot; }
    let poly = R.simplify([...p], dia * .09, true); if (poly.length > 6 && Math.hypot(poly[0] - poly[poly.length - 2], poly[1] - poly[poly.length - 1]) < dia * .2) poly = poly.slice(0, -2);                         // remove o início se cair no meio de um lado
    for (let again = true; again && poly.length > 6;) { again = false; const q = poly.length; for (let i = 0; i < q; i += 2) { const a = (i - 2 + q) % q, b = (i + 2) % q; if (U.segDist(poly[i], poly[i + 1], poly[a], poly[a + 1], poly[b], poly[b + 1]) < dia * .06) { poly.splice(i, 2); again = true; break; } } }
    const nv = poly.length / 2; let eP = 0; for (let i = 0; i < N; i++) { let d = 1e9; for (let j = 0; j < nv; j++) { const b = (j + 1) % nv; d = Math.min(d, U.segDist(p[i * 2], p[i * 2 + 1], poly[j * 2], poly[j * 2 + 1], poly[b * 2], poly[b * 2 + 1])); } eP += d; } eP /= N * dia / 3;
    if (nv > 4 && eE < .13 || nv >= 4 && eE < .055 || eE < eP * .6 && eE < .13) { if (Math.min(use.rx, use.ry) / Math.max(use.rx, use.ry) > .85) { const r = (use.rx + use.ry) / 2; return { k: 'ellipse', cx: use.cx, cy: use.cy, rx: r, ry: r, rot: 0 }; } return { k: 'ellipse', ...use, rot: rr }; }
    if (nv === 4) {                                                  // retângulo se os ângulos são quase retos
      let sq = true, best = 0, an = 0; for (let j = 0; j < 4; j++) { const a = (j + 3) % 4, b = (j + 1) % 4, ux = poly[a * 2] - poly[j * 2], uy = poly[a * 2 + 1] - poly[j * 2 + 1], vx = poly[b * 2] - poly[j * 2], vy = poly[b * 2 + 1] - poly[j * 2 + 1]; if (Math.abs((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy))) > .34) sq = false; const l = Math.hypot(vx, vy); if (l > best) { best = l; an = Math.atan2(vy, vx); } }
      if (sq) { an -= Math.round(an / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(an) < .14) an = 0; const o = pr(an), c = Math.cos(an), s = Math.sin(an); let { rx, ry } = o; if (Math.min(rx, ry) / Math.max(rx, ry) > .9) rx = ry = (rx + ry) / 2; return { k: 'poly', pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [o.cx + a * rx * c - b * ry * s, o.cy + a * rx * s + b * ry * c]) }; }
    }
    if (nv >= 3 && nv <= 6) return { k: 'poly', pts: poly }; return { k: 'curve', pts: R.simplify(p, dia * .012, false) };
  };
  /* pontos com que um instrumento qualquer percorre uma forma corrigida */
  R.walkShape = (s, p) => { const a = s.k === 'ellipse' ? shapePts(s) : [...s.pts], o = []; if (s.k === 'ellipse' || s.k === 'poly') a.push(a[0], a[1]); const dense = s.k === 'ellipse' || s.k === 'curve'; for (let i = 0; i < a.length; i += 2) { if (dense || !i) { o.push(a[i], a[i + 1], p); continue; } const x0 = a[i - 2], y0 = a[i - 1], n = 14; for (let j = 1; j <= n; j++) { o.push(x0 + (a[i] - x0) * j / n, y0 + (a[i + 1] - y0) * j / n, p); } o.push(a[i], a[i + 1], p); } if (s.heads) { const n = a.length, x = a[n - 2], y = a[n - 1], g = Math.atan2(y - a[n - 3], x - a[n - 4]), L = Math.min(60, Math.hypot(x - a[0], y - a[1]) * .25); return [o, [x - Math.cos(g - .5) * L, y - Math.sin(g - .5) * L, p, x, y, p, x, y, p, x - Math.cos(g + .5) * L, y - Math.sin(g + .5) * L, p]]; } return [o]; };
})();
;
/* ===== js/sons.js ===== */
/* Folha — sons do caderno: abrir, fechar, virar a folha e rasgar. Nenhuma gravação: tudo é calculado aqui, na primeira vez que toca. */
(function () {
  const F = window.Folha, Z = F.sons = { on: true }, TAU = Math.PI * 2, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  /* ---------- oficina ---------- */
  const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const filt = sr => { let a = 0, b = 0, g = 0, k = 1, d = 1; const o = { lo: 0, bp: 0, hi: 0, set(f, q) { g = Math.tan(Math.PI * Math.min(f, sr * .45) / sr); k = 1 / q; d = 1 / (1 + g * (g + k)); return o; }, go(x) { const v1 = d * (a + g * (x - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o.lo = v2; o.bp = v1 * k; o.hi = x - k * v1 - v2; return o; } }; return o; };
  const hump = (t, a, p, z) => t <= a || t >= z ? 0 : t < p ? sm(a, p, t) : 1 - sm(p, z, t);
  /* papel em movimento: ar (ruído que varre), fibra (o volume treme) e estalos miúdos */
  const paper = (o, sr, at, { len, env, f, q = .8, snap = 240, seed, k = 1 }) => {
    const r = dice(seed), A = filt(sr), B = filt(sr), G = filt(sr).set(55, .7), C = filt(sr).set(4300, 1.3), n = len * sr | 0, i0 = at * sr | 0;
    for (let i = 0; i < n && i0 + i < o.length; i++) {
      const t = i / sr, e = env(t); if (!(i & 31)) { const c = f(t); A.set(c, q); B.set(c * 2.1, .7); } const w = r() * 2 - 1, g = .45 + Math.abs(G.go(r() * 2 - 1).lo) * 11, hit = r() < snap * e / sr ? (r() < .5 ? -1 : 1) * (.3 + 1.6 * r() ** 3) : 0;
      o[i0 + i] += k * e * ((A.go(w).bp * .8 + B.go(w).bp * .28) * g + C.go(hit * 4).bp * .8);
    }
  };
  const thud = (o, sr, at, { f0, f1, body, dec, nz, nf, nd, tick = 0, seed }) => {
    const r = dice(seed), L = filt(sr).set(nf, .7), H = filt(sr).set(2100, .8), i0 = at * sr | 0; let ph = 0;
    for (let i = 0; i < .45 * sr && i0 + i < o.length; i++) { const t = i / sr, on = Math.min(1, t / .002); ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / .03)) / sr; const w = r() * 2 - 1; o[i0 + i] += on * (Math.sin(ph) * body * Math.exp(-t / dec) + L.go(w).lo * nz * 2.4 * Math.exp(-t / nd) + H.go(w).bp * tick * Math.exp(-t / .009)); }
  };
  const flap = (o, sr, at, len, k, seed, f = 2100) => paper(o, sr, at, { len, seed, k: k * 2.6, snap: 170, f: t => f * (.75 + .6 * hump(t, 0, len * .5, len)), env: t => hump(t, 0, len * .42, len) });
  const MAKE = {
    folha: [.56, (o, sr, v) => { const m = 1 + (v - 1.5) * .07; paper(o, sr, 0, { len: .54, seed: 11 + v * 7, f: t => m * (1300 + 2300 * hump(t, .02, .27, .56)), env: t => .42 * hump(t, 0, .055, .17) + hump(t, .07, .25 + v * .012, .5) }); }],
    pouso: [.2, (o, sr, v) => thud(o, sr, 0, { f0: 190, f1: 118 + v * 8, body: .3, dec: .022, nz: .6, nf: 950 + v * 120, nd: .02, tick: .35, seed: 70 + v })],
    abrir: [1.15, (o, sr) => {
      paper(o, sr, 0, { len: .5, seed: 31, k: 1.1, snap: 60, q: 1.6, f: t => 420 + 500 * t, env: t => hump(t, 0, .16, .5) });                 // o tecido da capa dobrando na lombada
      [[.1, .3, .5], [.25, .3, .75], [.39, .3, .9], [.52, .32, .75], [.67, .34, .5]].forEach(([a, l, k], i) => flap(o, sr, a, l, k, 40 + i, 1900 + i * 160)); thud(o, sr, .8, { f0: 150, f1: 88, body: .5, dec: .05, nz: .5, nf: 520, nd: .035, tick: .12, seed: 47 });
    }],
    fechar: [1.15, (o, sr) => {
      [[0, .3, .4], [.13, .27, .55], [.24, .24, .7], [.34, .22, .8], [.43, .2, .8]].forEach(([a, l, k], i) => flap(o, sr, a, l, k, 50 + i, 2300 - i * 170)); paper(o, sr, .36, { len: .3, seed: 57, k: 2.4, snap: 0, q: .7, f: t => 900 - 1500 * t, env: t => sm(0, .24, t) * (1 - sm(.25, .3, t)) });   // o ar saindo de entre as folhas
      thud(o, sr, Z.THUD, { f0: 170, f1: 72, body: 1.25, dec: .075, nz: 1.3, nf: 620, nd: .04, tick: .5, seed: 58 });
    }],
    rasgar: [.95, (o, sr) => {
      const r = dice(83), A = filt(sr), B = filt(sr).set(6200, .8), n = o.length; let next = 0, p = 0, amp = 0, fall = .005;                      // o rasgo é uma fileira de fibras arrebentando, cada vez mais depressa
      const env = t => .55 * hump(t, .0, .05, .16) + sm(.12, .2, t) * (1 - sm(.6, .68, t)) * (.72 + .28 * Math.sin(t * 23 + 1));
      for (let i = 0; i < n; i++) { const t = i / sr, e = env(t); if (!(i & 31)) A.set(1500 + 3300 * sm(.1, .66, t), .75); if (t >= next) { next = t + (.35 + 1.3 * r()) / (75 + 130 * sm(.1, .65, t)); amp = .3 + .9 * r() * r() + (r() < .12 ? .7 : 0); fall = .0022 + r() * .006; p = 1; } p *= Math.exp(-1 / (sr * fall)); const w = r() * 2 - 1; o[i] += e * (.16 + amp * p) * (A.go(w).bp * 1.5 + B.go(w).bp * .5); }
      thud(o, sr, .655, { f0: 420, f1: 260, body: .12, dec: .012, nz: .5, nf: 2600, nd: .012, tick: .9, seed: 85 }); paper(o, sr, .68, { len: .26, seed: 86, k: 1, snap: 200, f: t => 2500 - 3000 * t, env: t => hump(t, 0, .06, .26) });
    }]
  };
  Z.THUD = .62; Z.names = Object.keys(MAKE);
  Z.render = (id, sr, v = 0) => { const [len, fn] = MAKE[id], o = new Float32Array(Math.ceil(len * sr)), L = filt(sr).set(8800, .6), H = filt(sr).set(60, .7); fn(o, sr, v); const w = sr * .04 | 0; let m = 1e-9, e = 0; for (let i = 0; i < o.length; i++) { o[i] = H.go(L.go(o[i]).lo).hi; e += o[i] * o[i]; if ((i + 1) % w === 0) { m = Math.max(m, e / w); e = 0; } }
    const g = .24 / Math.sqrt(m), z = sr * .012; for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g) * Math.min(1, (o.length - i) / z); return o;
  };                                                                 // iguala o volume pelo trecho mais forte e arredonda os picos

  /* ---------- tocar ---------- */
  let cx = null, out = null, rest = 0; const store = new Map(), VOL = { folha: .34, pouso: .16, abrir: .42, fechar: .6, rasgar: .5 }, MANY = { folha: 4, pouso: 3 };
  const buf = (id, v) => { const k = id + v; let b = store.get(k); if (!b) { const d = Z.render(id, cx.sampleRate, v); b = cx.createBuffer(1, d.length, cx.sampleRate); b.getChannelData(0).set(d); store.set(k, b); } return b; };
  const boot = () => {
    if (cx) return true; const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; try { cx = new C(); } catch (e) { return false; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { }                                                  // não para a música de quem está ouvindo e respeita o modo silencioso do iPhone
    out = cx.createGain(); out.connect(cx.destination); const todo = Z.names.flatMap(id => Array.from({ length: MANY[id] || 1 }, (_, v) => [id, v])), go = () => { const j = todo.shift(); if (!j || !cx) return; buf(...j); setTimeout(go, 30); }; setTimeout(go, 120); return true;
  };
  const wake = () => { if (!Z.on || !boot()) return; if (cx.state !== 'running') cx.resume().catch(() => { }); nap(); };
  const nap = () => { clearTimeout(rest); rest = setTimeout(() => { if (cx?.state === 'running') cx.suspend().catch(() => { }); }, 20000); };             // parado, o som não gasta bateria
  Z.play = (id, { gain = 1, rate = 1, pan = null, from = 0 } = {}) => {
    if (!Z.on || document.hidden || !boot()) return false; const go = () => {
      const s = cx.createBufferSource(), g = cx.createGain(), t = cx.currentTime; s.buffer = buf(id, Math.random() * (MANY[id] || 1) | 0); s.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = VOL[id] * gain * (.9 + Math.random() * .2); s.connect(g); let end = g;
      if (pan && cx.createStereoPanner) { end = cx.createStereoPanner(); end.pan.setValueAtTime(pan[0], t); end.pan.linearRampToValueAtTime(pan[1], t + .42); g.connect(end); } end.connect(out); s.start(0, from); Z.count = (Z.count || 0) + 1; Z.last = id; nap();
    };
    if (cx.state === 'running') go(); else { const t = performance.now(); cx.resume().then(() => performance.now() - t < 250 && go()).catch(() => { }); } return true;
  };
  /* a folha soa quando sai do lugar e quando pousa do outro lado; passando muitas de uma vez, soa mais leve e mais rápido */
  let at = 0, up = false, tf = 0; Z.leaf = (was, p) => {
    if (Math.abs(was - at) > 1 || Math.abs(was - Math.round(was)) < .001) { if (Math.round(was) !== at) up = false; at = Math.round(was); }
    for (let i = 0; i < 40; i++) {
      const d = p - at, s = Math.sign(d); if (Math.abs(d) < .04) { up = false; return; } if (Math.abs(d) < .1) return;
      if (!up) { up = true; const n = performance.now(), gap = n - tf; if (gap > 70) { tf = n; const fast = gap < 420; Z.play('folha', { gain: fast ? .6 : 1, rate: fast ? 1.3 : 1, pan: [.35 * s, -.35 * s] }); } }
      if (Math.abs(d) < .94) return; at += s; up = false; if (performance.now() - tf > 260) Z.play('pouso', { pan: [-.3 * s, -.3 * s] });
    }
  };
  Z.open = () => Z.play('abrir'); Z.close = () => Z.play('fechar', { from: F.calm ? Z.THUD - .03 : 0 }); Z.tear = () => Z.play('rasgar');
  Z.set = v => { Z.on = v; F.db.kv('sons', v); if (v) { wake(); Z.play('folha'); } else if (cx) { const c = cx; cx = null; store.clear(); c.close().catch(() => { }); } };
  Z.init = async () => { Z.on = await F.db.kv('sons') ?? true; for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, wake, true); document.addEventListener('visibilitychange', () => { if (document.hidden) cx?.suspend?.().catch(() => { }); }); };
})();
;
/* ===== js/scene.js ===== */
/* Folha — cena 3D (Three.js): cadernos, abertura, leque de folhas, virada com curvatura e aproximação até o editor.
   Geometria: caderno fechado = duas capas + lombada + miolo. Aberto = folhas independentes presas na lombada.
   A folha j tem na frente a metade direita da página j-1 e no verso a metade esquerda da página j. */
(function () {
  const F = window.Folha, U = F.u, T = THREE, { clamp, lerp, smooth } = U;
  const PW = 2, PH = 3, BW = 2.06, BH = 3.12, FOV = 26, TAN = Math.tan(FOV / 2 * Math.PI / 180), HALF = Math.PI / 2;
  const S = F.scene = { mode: 'library', view: 'row', scroll: 0, target: 0, pos: 0, books: [], open: 0, flat: 0, cur: null, dirty: true };
  let R, sc, cam, sun, wallMat, cvs, W = 1, H = 1, last = 0, running = false;
  const objs = new Map(), leaves = new Map(), texs = new Map();
  S.lift = 0; S.exit = 0; S.rowY = 0; S.rowYT = 0;

  /* ---------- texturas e materiais (cores em sRGB direto, para casar com o editor em DOM) ---------- */
  T.ColorManagement.enabled = false;
  const mkTex = c => { const t = new T.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const plain = (r, g, b) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const WHITE = plain(246, 243, 238), GLS = 'varying vec3 vN;varying vec2 vU;varying vec3 vP;';
  const bookMat = (map, kind) => new T.ShaderMaterial({
    shadowSide: T.DoubleSide, uniforms: { map: { value: map }, kind: { value: kind }, th: { value: 1 } },
    vertexShader: GLS + 'void main(){vN=normalize(mat3(modelMatrix)*normal);vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GLS + `uniform sampler2D map;uniform float kind,th;
      void main(){vec3 n=normalize(vN),L=normalize(vec3(-.35,.55,.76));float d=max(dot(n,L),0.);vec3 c;
        if(kind>.5){float z=vP.z*th*46.;float l=.5+.5*sin(z*6.283);c=mix(vec3(.79,.77,.76),vec3(.97,.95,.92),smoothstep(.12,.6,l));c*=.9+.1*sin(z*1.7+vP.y*2.);}
        else c=texture2D(map,vU).rgb;
        float sh=.6+.51*d;vec3 h=normalize(L+vec3(0.,0.,1.));sh+=pow(max(dot(n,h),0.),26.)*.05*(1.-step(.5,kind));
        gl_FragColor=vec4(c*sh,1.);}`
  });
  const leafMat = () => new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { tA: { value: WHITE }, tB: { value: WHITE }, uA: { value: new T.Vector2(.5, .5) }, uB: { value: new T.Vector2(.5, -.5) }, amt: { value: 1 }, dim: { value: 0 }, shE: { value: 0 }, shK: { value: 0 }, rim: { value: 0 }, big: { value: 0 }, gls: { value: new T.Vector2(0, 1) }, cc: { value: new T.Color() } },
    vertexShader: GLS + 'void main(){vN=normal;vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GLS + `uniform sampler2D tA,tB;uniform vec2 uA,uB;uniform float amt,dim,shE,shK,rim,big;uniform vec2 gls;uniform vec3 cc;
      void main(){bool f=gl_FrontFacing;vec3 n=normalize(vN);if(!f)n=-n;vec2 q=f?uA:uB;vec2 uv=vec2(q.x+q.y*vU.x,vU.y);
        vec2 mq=vec2(vU.x*1.03,(vU.y-.5)*1.04+.5);bool in_=(big>.5&&!f)||(big<-.5&&f);
        if(in_)uv=vec2(q.x+q.y*min(mq.x,1.),clamp(mq.y,0.,1.));
        vec3 c=f?texture2D(tA,uv).rgb:texture2D(tB,uv).rgb;
        if(in_){vec2 k=vec2(1.-mq.x,.5-abs(mq.y-.5))*vec2(2.,3.);float r=.17;vec2 g=max(vec2(r)-k,0.);float o=step(r,length(g))+step(k.x,0.)+step(k.y,0.);c=mix(c,cc,min(o,1.));}vec3 L=normalize(vec3(-.42,.34,.84));
        float d=dot(n,L)/L.z;float s=mix(1.,clamp(.5+.5*d,.52,1.03),amt);
        s*=1.-amt*.15*exp(-vU.x*9.)-amt*.05*exp(-vU.x*2.4);
        s*=1.-dim;
        s*=1.-rim*.34*exp(-max(vU.x-.83,0.)*26.);
        s*=1.-shK*(1.-smoothstep(shE-.34,shE+.2,vU.x));
        vec3 o=c*s;if(gls.x>0.&&!((big>.5&&f)||(big<-.5&&!f))){vec3 h=normalize(L+vec3(0.,0.,1.));o+=(1.-o)*gls.x*max(pow(max(dot(n,h),0.),gls.y)-pow(h.z,gls.y),0.);}
        gl_FragColor=vec4(o,1.);}`
  });

  /* ---------- geometria ---------- */
  const roundShape = (w, h, r) => { const s = new T.Shape(), y = h / 2; s.moveTo(0, -y); s.lineTo(w - r, -y); s.absarc(w - r, -y + r, r, -HALF, 0, false); s.lineTo(w, y - r); s.absarc(w - r, y - r, r, 0, HALF, false); s.lineTo(0, y); s.closePath(); return s; };
  const extr = (w, h, r, d, bev) => { const g = new T.ExtrudeGeometry(roundShape(w, h, r), { depth: d, bevelEnabled: !!bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 10 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, clamp(p.getX(i) / w, .002, .998), clamp(p.getY(i) / h + .5, .002, .998)); return g; };
  let boardG, blockG, spineG;
  const BT = .05;
  function geoms() {
    boardG = extr(BW, BH, .2, BT - .028, .014); boardG.translate(0, 0, .014);
    blockG = extr(PW - .02, PH - .02, .17, 1, 0); blockG.translate(.02, 0, -.5);
    spineG = new T.CylinderGeometry(.5, .5, BH, 20, 1, false, Math.PI, Math.PI); spineG.scale(.13, 1, 1);
    const uv = spineG.attributes.uv, p = spineG.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, clamp(p.getZ(i) + .5, .01, .99), p.getY(i) / BH + .5);
  }
  const thick = n => .17 + Math.min(n, 130) * .0062;

  /* ---------- caderno fechado ---------- */
  function makeBook(b) {
    const g = new T.Group(), inner = new T.Group(); inner.position.x = -BW / 2; g.add(inner);
    const tc = mkTex(F.drawCover(b.cover, b.title)), ts = mkTex(F.drawSpine(b.cover, b.title)), tb = plain(...F.col.rgb(F.col.mix(b.cover.c[0], '#000000', .06)));
    const mc = bookMat(tc, 0), mb = bookMat(tb, 0), ms = bookMat(ts, 0), mp = bookMat(WHITE, 1);
    const f = new T.Mesh(boardG, mc), k = new T.Mesh(boardG, mb), s = new T.Mesh(spineG, ms), p = new T.Mesh(blockG, mp);
    for (const m of [f, k, s, p]) { m.castShadow = true; m.userData.book = b.id; inner.add(m); }
    const o = { b, g, f, k, s, p, tc, ts, tb, mc, ms, mb, mp, x: 0, y: -6, z: 0, ry: 0, rx: 0, sc: .8 }; sizeBook(o); sc.add(g); return o;
  }
  const sizeBook = o => { const t = o.t = thick(o.b.pages.length); o.p.scale.z = t; o.mp.uniforms.th.value = t; o.f.position.z = t / 2; o.k.position.z = -t / 2 - BT; o.s.scale.z = t + BT * 2 - .005; o.s.position.x = .004; };
  const freeBook = o => { sc.remove(o.g); for (const t of [o.tc, o.ts, o.tb]) t.dispose(); for (const m of [o.mc, o.ms, o.mb, o.mp]) m.dispose(); };
  S.refresh = b => {                                                 // capa, título ou número de páginas mudou
    const o = objs.get(b.id); if (!o) return; o.b = b; sizeBook(o);
    const up = (k, m, t) => { o[k].dispose(); o[k] = t; m.uniforms.map.value = t; }; up('tc', o.mc, mkTex(F.drawCover(b.cover, b.title))); up('ts', o.ms, mkTex(F.drawSpine(b.cover, b.title))); up('tb', o.mb, plain(...F.col.rgb(F.col.mix(b.cover.c[0], '#000000', .06)))); S.dirty = true;
  };
  S.setBooks = list => {
    const keep = new Set(list.map(b => b.id)); for (const [id, o] of objs) if (!keep.has(id)) { freeBook(o); objs.delete(id); }
    list.forEach((b, i) => { let o = objs.get(b.id); if (!o) { o = makeBook(b); objs.set(b.id, o); const p = place(i, list); Object.assign(o, { x: p.x, y: p.y - 5, z: p.z, ry: p.ry, rx: p.rx, sc: p.sc }); } else { o.b = b; sizeBook(o); } });
    S.books = list; S.target = clamp(S.target, 0, Math.max(0, list.length - 1)); S.dirty = true;
  };
  S.focused = () => S.books[Math.round(clamp(S.target, 0, S.books.length - 1))];
  S.focus = i => { S.target = clamp(i, 0, S.books.length - 1); if (S.view === 'table') { const { cols, rh } = tableDims(); S.rowYT = clamp((i / cols | 0) * rh - rh * .4, 0, tableMax()); } S.dirty = true; };

  /* ---------- organizações da biblioteca ---------- */
  const viewH = () => { const a = W / H; return Math.max(S.view === 'table' ? 8.2 : 7.1, (S.view === 'table' ? 5.2 : 3.9) / a); };
  const viewW = () => viewH() * W / H;
  function tableDims() { const vw = viewW() * .9, cols = Math.max(2, Math.min(7, Math.floor(vw / 2.55))); return { cols, cw: vw / cols, rh: 3.55 }; }
  const tableMax = () => { const { cols, rh } = tableDims(); return Math.max(0, Math.ceil(S.books.length / cols) * rh - viewH() + 2.2); };
  function place(i, list = S.books) {
    const o = i - S.scroll, f = smooth(0, 1, 1 - Math.abs(o)), sg = clamp(o, -1, 1);
    if (S.view === 'table') {
      const { cols, cw, rh } = tableDims(), c = i % cols, r = i / cols | 0, sel = i === Math.round(S.target) ? 1 : 0;
      return { x: (c - (Math.min(cols, Math.max(list.length, 1)) - 1) / 2) * cw, y: viewH() / 2 - 2.75 - r * rh + S.rowY, z: sel * .35, ry: 0, rx: -.07, sc: .8 };
    }
    if (S.view === 'shelf') {
      const w = k => Math.max(.3, thick(list[k].pages.length)) * 1.06 + .16; let x = 0; const at = p => { let a = 0; const n = Math.floor(p); for (let k = 0; k < n; k++) a += (w(k) + w(k + 1 < list.length ? k + 1 : k)) / 2; if (n < list.length - 1) a += (w(n) + w(n + 1)) / 2 * (p - n); return a; };
      x = at(i) - at(clamp(S.scroll, 0, Math.max(0, list.length - 1))); return { x: x + sg * 1.42, y: -.25, z: lerp(-1.02, 1.1, f), ry: lerp(HALF, .5, f), rx: 0, sc: 1.04 };
    }
    return { x: o * 2.42 + sg * .42, y: -.28 + .2 * f, z: 1.9 * f, ry: 0, rx: -.1, sc: .95 };
  }

  /* ---------- folhas do caderno aberto ---------- */
  const NX = 22, RC = .17, rowsY = (() => { const a = []; for (let i = 0; i <= 6; i++) a.push(RC * (1 - Math.cos(i / 6 * HALF))); const top = a.map(v => PH - v).reverse(); return [...a, PH * .3, PH * .5, PH * .7, ...top]; })();
  function leafGeo() { const g = new T.BufferGeometry(), n = (NX + 1) * rowsY.length, idx = []; for (let r = 0; r < rowsY.length - 1; r++) for (let c = 0; c < NX; c++) { const a = r * (NX + 1) + c; idx.push(a, a + 1, a + NX + 2, a, a + NX + 2, a + NX + 1); } g.setIndex(idx); for (const [k, z] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * z), z)); g.boundingSphere = new T.Sphere(new T.Vector3(), 20); return g; }
  function shapeLeaf(m, hx, hz, th, curl, twist, big) {
    const g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, Q = g.attributes.uv.array; const kx = 1 + (BW / PW - 1) * big - .02 * S.flat * !!big, ky = 1 + (BH / PH - 1) * big - .02 * S.flat * !!big; let q = 0;
    for (const y0 of rowsY) {
      const e = Math.max(RC - y0, RC - (PH - y0), 0), len = (PW - (RC - Math.sqrt(Math.max(0, RC * RC - e * e)))) * kx, y = (y0 - PH / 2) * ky, tw = twist * (.5 - y0 / PH); let x = hx, z = hz, ds = len / NX;
      for (let c = 0; c <= NX; c++) {
        const s = c / NX, a = th + curl * (Math.pow(s, .8) - .42) + tw * s, i = q * 3, u = c * ds / (PW * kx);
        P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = -Math.sin(a); N[i + 1] = 0; N[i + 2] = Math.cos(a); Q[q * 2] = u; Q[q * 2 + 1] = y0 / PH; q++;
        const am = th + curl * (Math.pow((c + .5) / NX, .8) - .42) + tw * s; x += Math.cos(am) * ds; z += Math.sin(am) * ds;
      }
    }
    for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
  }
  const getLeaf = j => {
    let m = leaves.get(j); if (m) return m; const N = S.cur.b.pages.length; m = new T.Mesh(leafGeo(), leafMat()); m.castShadow = true; m.userData.leaf = j; m.frustumCulled = false; const u = m.material.uniforms;
    u.cc.value.set(F.col.mix(S.cur.b.cover.s, S.cur.b.cover.c[0], .15)); u.big.value = j === 0 ? 1 : j === N ? -1 : 0; if (j === 0) { u.tA.value = S.cur.tc; u.uA.value.set(0, 1); } if (j === N) { u.tB.value = S.cur.tb; u.uB.value.set(1, -1); }
    sc.add(m); leaves.set(j, m); return m;
  };
  const clearLeaves = () => { for (const m of leaves.values()) { sc.remove(m); m.geometry.dispose(); m.material.dispose(); } leaves.clear(); for (const t of texs.values()) t.t && t.t.dispose(); texs.clear(); };
  S.pageCanvas = null;                                               // (id) => Promise<canvas>, fornecido pelo app
  const texOf = i => {
    const id = S.cur.b.pages[i]; if (id == null) return WHITE; let e = texs.get(id);
    if (!e) { e = { t: null }; texs.set(id, e); S.pageCanvas(id).then(c => { if (texs.get(id) !== e || e.t) return; e.t = mkTex(c); S.dirty = true; }).catch(() => { }); } return e.t || WHITE;
  };
  S.setPageTexture = (id, c) => { const e = texs.get(id); if (e && e.t) e.t.dispose(); texs.set(id, { t: mkTex(c) }); S.dirty = true; };
  S.pageTextures = () => [...texs.keys()];
  S.dropPageTexture = id => { const e = texs.get(id); if (e?.t) e.t.dispose(); texs.delete(id); S.dirty = true; };
  S.pagesChanged = pos => { for (const m of leaves.values()) { sc.remove(m); m.geometry.dispose(); m.material.dispose(); } leaves.clear(); if (S.cur) { sizeBook(S.cur); S.pos = clamp(pos ?? S.pos, 0, S.cur.b.pages.length - 1); } S.dirty = true; };

  const SEE = 8, A0 = .235;
  function layLeaves() {
    const N = S.cur.b.pages.length, o = S.open, fl = S.flat, c0 = S.pos + .5, near = new Set(), t = S.cur.t, gl = F.finish.gloss(F.finish.of(S.cur.b)); let fp = -1;
    for (let j = 0; j <= N; j++) { const u = j - c0; if (Math.abs(u) - .5 < SEE || j === 0 || j === N) near.add(j); }
    for (const [j, m] of leaves) if (!near.has(j)) { sc.remove(m); m.geometry.dispose(); m.material.dispose(); leaves.delete(j); }
    const far = Math.max(1, Math.min(SEE + .5, Math.max(c0, N - c0)));
    // folha em movimento, para a sombra que ela projeta nas vizinhas
    for (const j of near) { const u = j - c0; if (Math.abs(u) < .499) fp = .5 - u; }
    for (const j of near) {
      const m = getLeaf(j), u = j - c0, a = Math.abs(u), side = u < 0 ? -1 : 1, d = Math.max(0, a - .5), dc = Math.min(d, SEE + .15), big = j === 0 || j === N, un = m.material.uniforms;
      const al = A0 * Math.exp(-dc * .3) * (1 - fl); let th, hx, hz, curl = 0, tw = 0;
      if (a < .5) { const p = .5 - u, base = A0 * (1 - fl); th = base + (Math.PI - 2 * base) * p; hx = 0; hz = .001; curl = Math.sin(p * Math.PI * 2) * (big ? .12 : 1.2) + Math.sin(p * Math.PI) * (big ? 0 : .16) * (p < .5 ? 1 : -1); tw = big ? 0 : Math.sin(p * Math.PI) * .22; }
      else { const g = d < 1 ? smooth(.5, 1, d) : dc; th = side > 0 ? al : Math.PI - al; hx = side * (.36 * g - .008 * g * g + (big ? .17 * Math.min(1, g) : 0)) * (1 - fl); hz = -.46 * g - (big ? .02 : .004 * d); }
      // fechado: todas as folhas apontam para a câmera, empilhadas na espessura do miolo
      const fs = Math.max(.5, Math.min(SEE + .5, side < 0 ? c0 : N - c0)), rel = clamp(a / fs, 0, 1), e = clamp(o * 1.75 - .75 * (1 - rel), 0, 1), ee = F.ease.io(e);
      const hc = (clamp(u / (far * 2), -.5, .5)) * t * (big ? 1.12 : .92);
      th = lerp(HALF, th, ee); hx = lerp(hc, hx, ee); hz = lerp(0, hz, ee) + lerp(-1.02, 0, F.ease.sine(o)); curl = curl * ee - Math.sin(ee * Math.PI) * .5 * side * (big ? 0 : 1);
      shapeLeaf(m, hx, hz, th, curl, tw * ee, big ? 1.001 - S.flat : 0);
      un.amt.value = (1 - fl * (a < .5 ? .25 : 1)) * lerp(big ? 1 : .2, 1, ee); un.dim.value = Math.min(.2, dc * .026) * ee; un.rim.value = smooth(.3, 1, d) * ee * (1 - fl);
      un.gls.value.set(a < .5 ? gl[0] * Math.cos(u * Math.PI) * ee * (1 - fl * .6) : 0, gl[1]);                   // o reflexo do acabamento corre pela folha só enquanto ela vira
      if (j > 0) un.tA.value = texOf(j - 1); if (j < N) un.tB.value = texOf(j);
      un.shK.value = 0; if (fp >= 0 && a > .5 && a < 1.6) { const onR = fp < .5; if ((onR && side > 0) || (!onR && side < 0)) { const an = Math.PI * fp; un.shE.value = Math.abs(Math.cos(an)) * .95 + .12; un.shK.value = .36 * Math.sin(an); } else { un.shE.value = .3; un.shK.value = .14 * Math.sin(Math.PI * fp); } }
    }
  }

  let shade = .3; S.look = dark => { if (!wallMat) return; wallMat.color.set(dark ? 0x000000 : 0x4c4c68); shade = dark ? .55 : .32; S.plank(dark ? '#35353b' : '#e3e3ea'); S.dirty = true; };
  /* ---------- câmera ---------- */
  const bookVH = () => Math.max(6.5, 5.15 / (W / H)), BOOKY = .12;
  function pose() {
    wallMat.opacity = shade * (1 - S.flat); const e = S.lift; let vh = lerp(viewH(), bookVH(), e), cx = 0, cy = S.view === 'table' && !S.lift ? 0 : -.24;
    let D = vh / (2 * TAN); if (S.flat > 0 && S.rect) { const r = S.rect, wpp = PH / r.h, Df = wpp * H / (2 * TAN), k = S.flat; const X = -(r.x + r.w / 2 - W / 2) * wpp, Y = (r.y + r.h / 2 - H / 2) * wpp + BOOKY; D = Math.exp(lerp(Math.log(D), Math.log(Df), k)); cx = lerp(0, X, k); cy = lerp(0, Y, k); }
    cam.position.set(cx, cy, D); cam.updateMatrixWorld();
  }
  S.project = (x, y, z) => { const v = new T.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  S.world = (px, py, z = 0) => { const D = cam.position.z - z, k = 2 * D * TAN / H; return [cam.position.x + (px - W / 2) * k, cam.position.y - (py - H / 2) * k]; };

  /* ---------- quadro ---------- */
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt);
  }
  function step(dt) {
    let mv = S.dirty; S.dirty = false; const ap = (k, to, sp) => { const d = to - S[k]; if (Math.abs(d) > .0004) { S[k] += d * (1 - Math.exp(-sp * dt)); mv = true; } else S[k] = to; };
    if (S.mode === 'library') { ap('scroll', S.target, S.drag ? 40 : 11); ap('rowY', S.rowYT, 14); }
    const lib = S.exit < 1; const sy = S.view === 'shelf' && S.exit === 0 ? 0 : -6; if (Math.abs(sy - S.shelfY) > .002) { S.shelfY += (sy - S.shelfY) * (1 - Math.exp(-(S.exit ? 16 : 9) * dt)); mv = true; } shelf.position.y = -.25 - BH / 2 * 1.04 - .09 + S.shelfY; shelf.visible = S.shelfY > -5.9;
    S.books.forEach((b, i) => {
      const o = objs.get(b.id); if (!o) return; if (o === S.cur) return; o.g.visible = lib; if (!lib) return; const p = o.held ? { x: o.held.x, y: o.held.y, z: 2.7, ry: 0, rx: -.16, sc: .95 } : place(i), a = i - (S.cur ? S.books.indexOf(S.cur.b) : S.scroll);
      if (S.exit > 0) p.x += (a < 0 ? -1 : 1) * S.exit * viewW() * .85; const k = 1 - Math.exp(-(S.drag || S.exit > 0 ? 34 : 13) * dt); for (const q of ['x', 'y', 'z', 'ry', 'rx', 'sc']) { const d = p[q] - o[q]; if (Math.abs(d) > .0006) { o[q] += d * k; mv = true; } else o[q] = p[q]; }
      apply(o);
    });
    if (S.cur && S.openFn) { S.openFn(); mv = true; S.openFn = null; }
    if (!mv) return; if (S.cur && S.leafOn) layLeaves(); pose(); R.render(sc, cam); S.onFrame && S.onFrame();
  }
  S.step = step; S.kick = () => { S.dirty = true; };
  /* prateleira da vista em estante */
  let shelf; S.plank = c => { if (!shelf) return; const t = plain(...F.col.rgb(c)), u = shelf.material.uniforms.map; u.value.dispose(); u.value = t; S.dirty = true; };
  const apply = o => { o.g.position.set(o.x, o.y, o.z); o.g.rotation.set(o.rx, o.ry, 0); o.g.scale.setScalar(o.sc); };
  S.start = () => { if (running || !R) return; running = true; cvs.style.visibility = ''; last = performance.now(); S.dirty = true; requestAnimationFrame(frame); };
  S.stop = () => { running = false; };
  S.box = id => { const o = objs.get(id); if (!o) return null; const w = BW / 2 * o.sc, h = BH / 2 * o.sc, z = o.z + o.t / 2, a = S.project(o.x - w, o.y + h, z), b = S.project(o.x + w, o.y - h, z); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; };

  S.capture = (id, pad = 4) => { const o = objs.get(id), q = S.box(id); if (!o || !q) return null; const vis = [...objs.values()].map(x => [x, x.g.visible]); for (const [x] of vis) x.g.visible = x === o; S.wall.visible = false; const sv = shelf.visible; shelf.visible = false; pose(); R.render(sc, cam); const k = cvs.width / W, x = q.x - q.w * .04 - pad, y = q.y - pad, w = q.w * 1.08 + pad * 2, h = q.h * 1.03 + pad * 2, c = F.cv(w * k, h * k); c.getContext('2d').drawImage(cvs, x * k, y * k, c.width, c.height, 0, 0, c.width, c.height); for (const [a, v] of vis) a.g.visible = v; S.wall.visible = true; shelf.visible = sv; S.renderNow(); return { c, x, y, w, h }; };

  /* ---------- abrir / fechar ---------- */
  const openEnd = o => ({ x: 0, y: 0, z: 0, ry: -HALF, rx: 0, sc: 1 });
  S.openBook = async (id, k) => {
    const o = objs.get(id); S.mode = 'opening'; S.cur = o; S.drag = false; S.pos = clamp(k, 0, o.b.pages.length - 1); S.open = 0; S.flat = 0; for (let i = -7; i <= 7; i++) texOf(Math.round(S.pos) + i);
    const a = { x: o.x, y: o.y, z: o.z, ry: o.ry, rx: o.rx, sc: o.sc }, b = openEnd(o); o.g.visible = true;
    await F.tween(620, (e, t) => { S.exit = F.ease.in(clamp(t * 1.25, 0, 1)); S.lift = e; const up = Math.sin(t * Math.PI) * 1.2; for (const q of ['x', 'y', 'ry', 'rx', 'sc']) o[q] = lerp(a[q], b[q], e); o.z = lerp(a.z, b.z, e) + up; apply(o); S.dirty = true; });
    S.exit = 1; S.lift = 1; S.leafOn = true; o.f.visible = o.k.visible = o.s.visible = false;
    F.sons.open(); await F.tween(980, e => { S.open = e; o.g.visible = e < .035; S.dirty = true; }, t => F.ease.sine(Math.pow(t, .85))); S.open = 1; S.mode = 'book'; S.dirty = true;
  };
  S.closeBook = async () => {
    const o = S.cur; S.mode = 'closing'; const i = S.books.indexOf(o.b); if (i >= 0) { S.target = S.scroll = i; }
    F.sons.close(); await F.tween(720, e => { S.open = 1 - e; o.g.visible = S.open < .035; S.dirty = true; }, t => F.ease.sine(t)); S.leafOn = false; o.f.visible = o.k.visible = o.s.visible = true; clearLeaves(); sizeBook(o); o.g.visible = true;
    const a = openEnd(o), b = i >= 0 ? place(i) : a; await F.tween(600, (e, t) => { S.exit = 1 - F.ease.out(clamp(t * 1.15 - .1, 0, 1)); S.lift = 1 - e; for (const q of ['x', 'y', 'ry', 'rx', 'sc']) o[q] = lerp(a[q], b[q], e); o.z = lerp(a.z, b.z, e) + Math.sin(t * Math.PI) * 1.2; apply(o); S.dirty = true; });
    S.exit = 0; S.lift = 0; S.cur = null; S.mode = 'library'; S.dirty = true;
  };

  /* ---------- virar páginas ---------- */
  let flipT = 0; S.max = () => S.cur.b.pages.length - 1;
  S.go = async (k, ms) => { k = clamp(k, 0, S.max()); const a = S.pos, my = ++flipT, n = Math.abs(k - a); if (n < .001) { S.pos = k; return true; } ms = ms || clamp(480 + n * 170, 380, 1300) * (n < .6 ? .7 : 1); await F.tween(ms, e => { if (my === flipT) { const was = S.pos; S.pos = lerp(a, k, e); F.sons.leaf(was, S.pos); S.dirty = true; } }, F.ease.sine); return my === flipT; };
  S.scrub = p => { flipT++; const m = S.max(); if (p < 0) p = -.1 * (1 - Math.exp(p * 3)); if (p > m) p = m + .1 * (1 - Math.exp((m - p) * 3)); F.sons.leaf(S.pos, p); S.pos = p; S.dirty = true; };

  /* ---------- aproximar até a página encaixar no editor ---------- */
  S.zoomIn = async (rect, ms = 520) => { S.rect = rect; const a = S.flat; await F.tween(ms, e => { S.flat = lerp(a, 1, e); S.dirty = true; }); };
  S.zoomOut = async (rect, ms = 560) => { if (rect) S.rect = rect; await F.tween(ms, e => { S.flat = 1 - e; S.dirty = true; }); S.flat = 0; };
  S.renderNow = () => { S.dirty = true; step(0); };

  /* ---------- apontar ---------- */
  const ray = new T.Raycaster(); S.pick = (px, py) => {
    ray.setFromCamera(new T.Vector2(px / W * 2 - 1, 1 - py / H * 2), cam);
    if (S.leafOn) { const h = ray.intersectObjects([...leaves.values()], false)[0]; if (!h) return null; const j = h.object.userData.leaf, right = h.face.normal.dot(ray.ray.direction) < 0; return { page: right ? j - 1 : j }; }
    const h = ray.intersectObjects(S.books.map(b => objs.get(b.id)?.g).filter(Boolean), true)[0]; return h ? { book: h.object.userData.book } : null;
  };
  S.hold = (id, px, py) => { const o = objs.get(id); if (!o) return; if (px == null) o.held = null; else { const [x, y] = S.world(px, py, 2.7); o.held = { x, y }; } S.dirty = true; };
  S.slotAt = (px, py) => { let best = 0, bd = 1e9; const [x, y] = S.world(px, py, 0); S.books.forEach((b, i) => { const p = place(i), d = Math.hypot(p.x - x, S.view === 'table' ? p.y - y : 0); if (d < bd) { bd = d; best = i; } }); return best; };
  S.pxPerSlot = () => (S.view === 'shelf' ? .85 : 2.42) / viewW() * W; S.pxPerRowUnit = () => H / viewH();
  S.scrollRows = d => { S.rowYT = clamp(S.rowYT + d, 0, tableMax()); S.dirty = true; };
  S.setView = v => { S.view = v; S.rowYT = 0; S.focus(Math.round(S.target)); };

  S.resize = () => { W = innerWidth; H = innerHeight; if (!R) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); S.dirty = true; };
  S.init = canvas => {
    cvs = canvas; try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    R.outputColorSpace = T.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; sc = new T.Scene(); cam = new T.PerspectiveCamera(FOV, 1, 1, 120); geoms();
    sun = new T.DirectionalLight(0xffffff, 1); sun.position.set(-.7, 1.7, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -.002; sun.shadow.radius = 4; sc.add(sun);
    wallMat = new T.ShadowMaterial({ color: 0x120e2c, opacity: .34 }); const w = new T.Mesh(new T.PlaneGeometry(80, 60), wallMat); w.position.z = -1.12; w.receiveShadow = true; sc.add(w); S.wall = w; shelf = new T.Mesh(new T.BoxGeometry(70, .16, 2.7), bookMat(plain(90, 80, 100), 0)); shelf.castShadow = true; shelf.position.set(0, -9, -.2); sc.add(shelf); S.shelfY = -6;
    S.resize(); addEventListener('resize', S.resize); F.on('screen', S.resize); canvas.addEventListener('webglcontextrestored', () => { S.dirty = true; }); return true;
  };
})();
;
/* ===== js/theme.js ===== */
/* Folha — aparência: clara, escura ou automática, e a cor de destaque que acompanha a capa do caderno em foco. */
(function () {
  const F = window.Folha, C = F.col, root = document.documentElement, H = F.theme = { pref: 'auto', dark: false }; let book = null;
  const mq = matchMedia('(prefers-color-scheme: dark)');
  if (/Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || /iPhone|iPad|Macintosh/.test(navigator.userAgent)) root.style.setProperty('--f', '-apple-system, system-ui, Inter, sans-serif');  // nos aparelhos Apple, a fonte do sistema
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, lum = h => { const [r, g, b] = C.rgb(h); return .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b); }, con = (a, b) => { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  /* escolhe, entre as cores da capa, a mais viva que ainda se lê bem sobre o fundo */
  H.pickTint = (cover, dark) => { const bg = dark ? '#2a2a2d' : '#f4f4f8', to = dark ? '#ffffff' : '#000000'; let best = null; for (const c of [cover.s, ...cover.c]) { const [h, s, v] = C.hsv(c); if (s < .22) continue; const o = C.fromHsv(h, Math.min(.92, s * 1.4), Math.min(.9, Math.max(.5, v))); let k = 0, m = o; while (con(m, bg) < 4.6 && k < 1) { k += .05; m = C.mix(o, to, k); } const score = s * .5 + v * .15 - k * 1.3 + (c === cover.s ? .4 : 0); if (!best || score > best.score) best = { m, score }; } return best ? best.m : dark ? '#e6e3f0' : '#4b4b55'; };
  H.tint = b => { book = b || book; if (!book) return; const t = H.pickTint(book.cover, H.dark); root.style.setProperty('--tint', t); root.style.setProperty('--ont', con(t, '#ffffff') >= 3.6 ? '#ffffff' : '#17171b'); };
  H.apply = () => {
    const page = root.getAttribute('data-theme'), sys = page === 'dark' ? true : page === 'light' ? false : mq.matches; H.dark = H.pref === 'auto' ? sys : H.pref === 'escuro'; document.body.classList.toggle('dk', H.dark); root.style.colorScheme = H.dark ? 'dark' : 'light';
    for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = H.dark ? '#141417' : '#f7f7fa'; F.scene.look(H.dark); H.tint();
  };
  H.set = p => { H.pref = p; F.db.kv('tema', p); H.apply(); };
  H.init = async () => { H.pref = await F.db.kv('tema') || 'auto'; mq.addEventListener?.('change', H.apply); new MutationObserver(H.apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); H.apply(); };
})();
;
/* ===== js/smooth.js ===== */
/* Folha — suavização do traçado (Escrita suave).
   Trabalha na geometria: recebe o caminho da mão e devolve outro caminho, com curvas contínuas e poucos pontos de ancoragem.
   1) reamostra o caminho por uma curva que passa pelos pontos recebidos, para traço rápido não sair em facetas;
   2) reconhece contorno fechado, apara a sobra e passa a tratar o caminho como um laço, sem começo nem fim;
   3) separa canto feito de propósito (fica vivo) de quina sem querer (vira curva);
   4) procura a curva de menor solavanco que ainda acompanha a mão: tremor sai, forma grande não encolhe. Onde ela se afastaria
      demais do desenho, o peso da mão sobe só ali;
   5) ajusta Béziers cúbicas com tangentes automáticas e a mesma direção dos dois lados de cada âncora.
   Não toca na tela: tudo aqui são contas em px de tela, para o resultado ser o mesmo em qualquer zoom. */
(() => {
  const F = window.Folha, U = F.u, { clamp, lerp } = U, S = F.smooth = {}, H = Math.hypot, D2R = Math.PI / 180, STEP = 1.5, MAXN = 5200;
  /* k intensidade · det preservação de detalhes · prec precisão · cant suavização de cantos · live corrige enquanto desenha · join une traços que se encontram */
  S.def = { k: .7, det: .7, prec: .45, cant: .25, live: true, join: true };
  S.opts = c => ({ ...S.def, ...(c?.sv != null && !c.sf ? { k: [.45, .6, .8][c.sv] } : {}), ...(c?.sf || {}) });

  const fade = t => t >= 1 ? 0 : (Math.cos(Math.PI * Math.max(0, t)) + 1) / 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const along = q => { const d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + H(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); return d; };
  const gauss = (v, sig, cyc) => { const n = v.length, r = Math.min(Math.ceil(sig * 2.6), n - 1), o = new Float64Array(n), w = []; if (r < 1) return Float64Array.from(v); for (let j = 0; j <= r; j++) w.push(Math.exp(-j * j / (2 * sig * sig))); for (let i = 0; i < n; i++) { let a = v[i], b = 1; for (let j = 1; j <= r; j++) for (const k of [i - j, i + j]) { const m = cyc ? (k + n) % n : k; if (m < 0 || m >= n) continue; a += v[m] * w[j]; b += w[j]; } o[i] = a / b; } return o; };

  /* ---------- curva de menor solavanco: min Σ w·|x−mão|² + λ·Σ|Δ³x|² (sistema em banda, custo proporcional ao número de amostras) ---------- */
  const band = (X, w, lam) => {
    const n = X[0].length; if (n < 5) return X.map(x => Float64Array.from(x)); const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), e = new Float64Array(n), k = [-1, 3, -3, 1]; for (let i = 0; i < n; i++) a[i] = w[i];
    for (let i = 0; i < n - 3; i++) for (let p = 0; p < 4; p++) { a[i + p] += lam * k[p] * k[p]; if (p < 3) b[i + p] += lam * k[p] * k[p + 1]; if (p < 2) c[i + p] += lam * k[p] * k[p + 2]; if (!p) e[i] += lam * k[0] * k[3]; }
    const D = new Float64Array(n), l1 = new Float64Array(n), l2 = new Float64Array(n), l3 = new Float64Array(n);
    for (let i = 0; i < n; i++) { let d = a[i]; if (i > 0) d -= l1[i - 1] ** 2 * D[i - 1]; if (i > 1) d -= l2[i - 2] ** 2 * D[i - 2]; if (i > 2) d -= l3[i - 3] ** 2 * D[i - 3]; D[i] = d; let u = b[i]; if (i > 0) u -= l1[i - 1] * l2[i - 1] * D[i - 1]; if (i > 1) u -= l2[i - 2] * l3[i - 2] * D[i - 2]; l1[i] = u / d; let v = c[i]; if (i > 0) v -= l1[i - 1] * l3[i - 1] * D[i - 1]; l2[i] = v / d; l3[i] = e[i] / d; }
    return X.map(x => { const y = new Float64Array(n); for (let i = 0; i < n; i++) y[i] = w[i] * x[i] - (i > 0 ? l1[i - 1] * y[i - 1] : 0) - (i > 1 ? l2[i - 2] * y[i - 2] : 0) - (i > 2 ? l3[i - 3] * y[i - 3] : 0); for (let i = 0; i < n; i++) y[i] /= D[i]; for (let i = n - 1; i >= 0; i--) y[i] -= (i < n - 1 ? l1[i] * y[i + 1] : 0) + (i < n - 2 ? l2[i] * y[i + 2] : 0) + (i < n - 3 ? l3[i] * y[i + 3] : 0); return y; });
  };
  /* wl = comprimento de onda (px) a partir do qual a forma é mantida; no laço, o caminho dá a volta e continua */
  const solve = (X, w, wl, d, cyc) => { const lam = (wl / (2 * Math.PI * d)) ** 6; if (!cyc) return band(X, w, lam); const n = X[0].length, P = Math.min(n * 2, Math.ceil(wl * 2.2 / d) + 8), ext = v => { const o = new Float64Array(n + 2 * P); for (let i = 0; i < o.length; i++) o[i] = v[((i - P) % n + n) % n]; return o; }; return band(X.map(ext), ext(w), lam).map(v => v.slice(P, P + n)); };

  /* ---------- 1. reamostrar ---------- */
  /* P = [[x, y, pressão]] em px; stop = índices que não podem ser arredondados pela interpolação */
  const resample = (P, stop, step) => {
    const n = P.length, D = along(P), L = D[n - 1], N = clamp(Math.ceil(L / step), 8, MAXN), d = L / N, q = [], gap = new Float64Array(N + 1);
    for (let i = 0, k = 0; i <= N; i++) {
      const t = Math.min(L, i * d); while (k < n - 2 && D[k + 1] < t) k++; const b = P[k], c = P[k + 1], a = k && !stop.has(k) ? P[k - 1] : null, e = k < n - 2 && !stop.has(k + 1) ? P[k + 2] : null, h = D[k + 1] - D[k] || 1, ha = a ? D[k] - D[k - 1] || 1 : h, he = e ? D[k + 2] - D[k + 1] || 1 : h, f = clamp((t - D[k]) / h, 0, 1), f2 = f * f, f3 = f2 * f, o = [];
      for (const x of [0, 1]) { const s = c[x] - b[x], m0 = a ? ((b[x] - a[x]) / ha * h + s / h * ha) / (ha + h) * h : s, m1 = e ? (s / h * he + (e[x] - c[x]) / he * h) / (h + he) * h : s; o.push((2 * f3 - 3 * f2 + 1) * b[x] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * c[x] + (f3 - f2) * m1); }
      o.push(b[2] + (c[2] - b[2]) * f); q.push(o); gap[i] = h;
    } return { q, d, gap, at: i => Math.round(D[i] / d) };
  };
  /* traço rápido: poucos pontos, bem separados. Uma virada forte e isolada entre trechos retos é canto, não curva */
  const sparse = (P, lim) => { const o = new Set(), T = P.map((p, i) => i && i < P.length - 1 ? wrap(Math.atan2(P[i + 1][1] - p[1], P[i + 1][0] - p[0]) - Math.atan2(p[1] - P[i - 1][1], p[0] - P[i - 1][0])) : 0); for (let i = 1; i < P.length - 1; i++) if (H(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > 7 && H(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) > 7 && Math.abs(T[i]) > lim * D2R && Math.abs(T[i - 1]) + Math.abs(T[i + 1]) < Math.abs(T[i]) * .5) o.add(i); return o; };

  /* ---------- 2. contorno fechado ---------- */
  /* onde o fim encontra o começo? Procura o melhor par nas duas pontas, aceitando sobra pequena; null = traço aberto */
  const meet = (q, d) => {
    const n = q.length, L = (n - 1) * d; if (L < 26) return null; let A = 0; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; A += a[0] * b[1] - a[1] * b[0]; } if (2 * Math.PI * Math.abs(A) / (L * L) < .1) return null;
    const lim = clamp(L * .062, 3, 24), cut = Math.min(L * (L < 150 ? .05 : .1), 42) / d | 0, w = Math.max(2, Math.round(Math.min(10, L * .03) / d)), dir = i => { const a = q[Math.max(0, i - w)], b = q[Math.min(n - 1, i + w)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }; let best = null;
    for (let i = 0; i <= cut; i++) for (let j = n - 1; j >= n - 1 - cut + i; j--) { const g = H(q[i][0] - q[j][0], q[i][1] - q[j][1]); if (g > lim) continue; const c = g + .3 * (i + n - 1 - j) * d + 3 * (1 - Math.cos(dir(j) - dir(i))); if (!best || c < best.c) best = { c, i, j }; } return best;
  };
  const glue = (q, d, { i, j }) => { const o = q.slice(i, j + 1).map(p => [...p]), n = o.length, v = [o[0][0] - o[n - 1][0], o[0][1] - o[n - 1][1]], pr = (o[0][2] + o[n - 1][2]) / 2, R = Math.min(n * .22, 150 / d); for (let k = 0; k < n; k++) { const a = fade(k / R) / 2, b = fade((n - 1 - k) / R) / 2; for (const x of [0, 1]) o[k][x] += v[x] * (b - a); const f = fade(Math.min(k, n - 1 - k) / Math.min(R, 26 / d)); o[k][2] += (pr - o[k][2]) * f; } o.pop(); return o; };

  /* ---------- 3. cantos ---------- */
  /* direção de chegada e de saída em cada ponto, cada uma lida só do seu lado (parábola ajustada) e em três escalas. A diferença entre elas é o
     canto, já sem a curva dos lados: círculo e laço de letra dão perto de zero. Vale a menor das escalas, então tremor não vira canto */
  const slope = (m, g) => { let s = [0, 0, 0, 0, 0]; for (let j = g; j <= m; j++) for (let k = 0; k < 5; k++) s[k] += j ** k; const [a, b, c, d, e] = s, D = a * (c * e - d * d) - b * (b * e - c * d) + c * (b * d - c * c), o = []; for (let j = g; j <= m; j++) o.push((-(b * e - c * d) + (a * e - c * c) * j - (a * d - b * c) * j * j) / D); return o; };
  const bends = (X, Y, d, cyc, sg) => {
    const n = X.length, C = new Float64Array(n), ln = new Float64Array(n), S1 = [9, 17, 30].map(w => Math.round(w / d)), g = Math.max(1, Math.round(1.8 / d)), K = S1.map(m => slope(m, g)), Q = S1.map(m => 3 * 57.3 * sg / (m * d)), out = [], at = i => ((i % n) + n) % n;
    for (let i = 0; i < n; i++) { const room = cyc ? n * .3 : Math.min(i, n - 1 - i), v3 = []; for (let s = 0; s < 3; s++) { if (S1[s] > room) break; let ax = 0, ay = 0, bx = 0, by = 0; const k = K[s]; for (let j = 0; j < k.length; j++) { const u = at(i + g + j), v = at(i - g - j); ax += k[j] * X[u]; ay += k[j] * Y[u]; bx -= k[j] * X[v]; by -= k[j] * Y[v]; } v3.push(Math.atan2(bx * ay - by * ax, ax * bx + ay * by) / D2R); }
      const used = v3.length; let c = 0; if (used) { const w = v3[used - 1], sn = Math.sign(w), val = v3.map((t, s) => (Math.abs(w) > 150 && Math.abs(t) > 120 ? Math.abs(t) : t * sn) - Q[s]), so = [...val].sort((a, b) => a - b); c = Math.min(so[used >> 1], val[0] + 40); } if (used && c > 20) { const m = Math.min(S1[2], Math.floor(room)), e = a => { let x = 0, y = 0, k = 0; for (let j = g; j <= m; j++) { const u = at(i + a * j), w = j - (g + m) / 2; x += w * X[u]; y += w * Y[u]; } return Math.atan2(a * y, a * x); }; ln[i] = Math.abs(wrap(e(1) - e(-1))) / D2R; c = Math.min(c, ln[i]); } C[i] = used ? Math.max(0, c - (3 - used) * 9) : 0; }
    const R = Math.round(10 / d); for (let i = 0; i < n; i++) { if (C[i] < 24) continue; let top = true; for (let j = -R; j <= R && top; j++) { const k = i + j; if (!j || !cyc && (k < 0 || k >= n)) continue; if (C[at(k)] > C[i] || (C[at(k)] === C[i] && j < 0)) top = false; } if (top && (cyc || Math.min(i, n - 1 - i) * d > 9)) out.push({ i, c: C[i], l: ln[i] }); } return out;
  };
  const cross = (a, b, c, e) => { const r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - c[0], e[1] - c[1]], z = r[0] * s[1] - r[1] * s[0]; if (Math.abs(z) < 1e-6) return null; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / z; return [a[0] + r[0] * t, a[1] + r[1] * t]; };

  /* ---------- 5. Béziers cúbicas ---------- */
  /* ajusta q[a..b] com tangentes ta, tb; divide onde o erro é maior, e a tangente da divisão vale para os dois lados */
  const bezAt = (B, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t; return [a * B[0][0] + b * B[1][0] + c * B[2][0] + e * B[3][0], a * B[0][1] + b * B[1][1] + c * B[2][1] + e * B[3][1]]; };
  const fitBez = (q, tan, a, b, ta, tb, eps, out, deep = 0) => {
    const A = q[a], Z = q[b], n = b - a, ch = H(Z[0] - A[0], Z[1] - A[1]); if (n < 2 || ch < .4 && n < 4) { const h = ch / 3; out.push({ a, b, B: [A, [A[0] + ta[0] * h, A[1] + ta[1] * h], [Z[0] - tb[0] * h, Z[1] - tb[1] * h], Z] }); return; }
    const u = [0]; for (let i = 1; i <= n; i++) u.push(u[i - 1] + H(q[a + i][0] - q[a + i - 1][0], q[a + i][1] - q[a + i - 1][1])); const L = u[n]; for (let i = 0; i <= n; i++) u[i] /= L; let B, e, at;
    for (let it = 0; it < 5; it++) {
      let c0 = 0, c1 = 0, c2 = 0, x0 = 0, x1 = 0; for (let i = 0; i <= n; i++) { const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t, p = q[a + i], X = p[0] - A[0] * (b0 + b1) - Z[0] * (b2 + b3), Y = p[1] - A[1] * (b0 + b1) - Z[1] * (b2 + b3), px = ta[0] * b1, py = ta[1] * b1, qx = -tb[0] * b2, qy = -tb[1] * b2; c0 += px * px + py * py; c1 += px * qx + py * qy; c2 += qx * qx + qy * qy; x0 += px * X + py * Y; x1 += qx * X + qy * Y; }
      const det = c0 * c2 - c1 * c1; let r = det > 1e-9 ? (x0 * c2 - x1 * c1) / det : 0, l = det > 1e-9 ? (c0 * x1 - c1 * x0) / det : 0; if (r < L * .04 || l < L * .04 || r > L * 1.2 || l > L * 1.2) r = l = L / 3; B = [A, [A[0] + ta[0] * r, A[1] + ta[1] * r], [Z[0] - tb[0] * l, Z[1] - tb[1] * l], Z];
      e = 0; at = n >> 1; for (let i = 1; i < n; i++) { const p = bezAt(B, u[i]), f = H(p[0] - q[a + i][0], p[1] - q[a + i][1]); if (f > e) { e = f; at = i; } } if (e < eps || e > eps * 14) break;
      for (let i = 1; i < n; i++) { const t = u[i], s = 1 - t, p = bezAt(B, t), dx = 3 * (s * s * (B[1][0] - B[0][0]) + 2 * s * t * (B[2][0] - B[1][0]) + t * t * (B[3][0] - B[2][0])), dy = 3 * (s * s * (B[1][1] - B[0][1]) + 2 * s * t * (B[2][1] - B[1][1]) + t * t * (B[3][1] - B[2][1])), m = dx * dx + dy * dy; if (m > 1e-9) u[i] = clamp(t - ((p[0] - q[a + i][0]) * dx + (p[1] - q[a + i][1]) * dy) / m, 0, 1); }
    }
    if (e <= eps || deep > 14) return void out.push({ a, b, B }); at = a + clamp(at, Math.ceil(n * .12), Math.floor(n * .88)); at = clamp(at, a + 1, b - 1); const t = tan(at); fitBez(q, tan, a, at, ta, t, eps, out, deep + 1); fitBez(q, tan, at, b, t, tb, eps, out, deep + 1);
  };

  /* ---------- tudo junto ----------
     pts = [x, y, pressão, …] em unidades da página; z = px de tela por unidade; o = opções;
     nodes = índices onde dois traços foram ligados; loop: true (já fechado), false (nunca fechar) ou undefined (descobrir);
     hold = [a, b] fração do comprimento que pode mudar; o resto fica preso */
  S.run = (pts, z, o, { nodes = [], loop, hold } = {}) => {
    o = { ...S.def, ...o }; let P = [], back = []; for (let i = 0; i < pts.length; i += 3) { const p = [pts[i] * z, pts[i + 1] * z, pts[i + 2]], l = P[P.length - 1]; if (l && H(p[0] - l[0], p[1] - l[1]) < .05) { back.push(P.length - 1); continue; } P.push(p); back.push(P.length - 1); } const plain = (cl) => ({ p: [...pts], closed: !!cl, anchors: P.length, corners: 0, raw: P.length }); if (P.length < 3) return plain();
    if (loop && H(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) > .05) P.push([...P[0]]); const nodesP = new Set(nodes.map(i => back[i]).filter(i => i > 0 && i < P.length - 1));
    const lim = o.cant > .985 ? 999 : 30 + 88 * o.cant, stop = sparse(P, Math.min(lim, 70)); for (const i of nodesP) stop.add(i); const Rz = resample(P, stop, STEP); let { q, d, gap } = Rz, ns = [...nodesP].map(Rz.at); if (q.length * d < 6) return plain(loop); if (o.k < .02 && !hold) return { ...plain(loop) };
    let cyc = !!loop; if (loop) { q = q.slice(0, -1); gap = gap.slice(0, -1); } else if (loop === undefined && !hold) { const m = meet(q, d); if (m) { cyc = true; q = glue(q, d, m); gap = gap.slice(m.i, m.i + q.length); ns = ns.map(i => i - m.i).filter(i => i > 0 && i < q.length); if (nodes.length) ns.push(0); } }
    const n = q.length, X = Float64Array.from(q, p => p[0]), Y = Float64Array.from(q, p => p[1]), one = new Float64Array(n).fill(1), G = i => cyc ? ((i % n) + n) % n : clamp(i, 0, n - 1), Lp = n * d; const far = (a, b) => { const k = Math.abs(a - b); return cyc ? Math.min(k, n - k) : k; };
    const WL = 20 * Math.pow(190 / 20, o.k), wl0 = Math.min(WL, 24), pre = solve([X, Y], one, wl0, d, cyc);
    const fine = solve([X, Y], one, 16, d, cyc); let sg = 0; for (let i = 0; i < n; i++) sg += (X[i] - fine[0][i]) ** 2 + (Y[i] - fine[1][i]) ** 2; sg = 1.7 * Math.sqrt(sg / n);   // tamanho do tremor desta mão, neste traço
    /* cantos e quinas */
    let B = bends(X, Y, d, cyc, sg); for (const i of ns) { const c = B.find(b => far(b.i, i) * d < 12); if (c) { c.i = i; c.node = true; } else B.push({ i, c: 0, l: 0, node: true }); } B.sort((a, b) => a.i - b.i);
    /* flecha do trecho ao lado (px por px): canto e quina têm lados quase retos; volta de letra pequena não */
    const side = (i, s, len) => { const m = Math.min(Math.round(len / d), cyc ? n >> 2 : s < 0 ? i : n - 1 - i); if (m < 4) return 0; const A = [pre[0][G(i + s * 2)], pre[1][G(i + s * 2)]], Z = [pre[0][G(i + s * m)], pre[1][G(i + s * m)]], c = H(Z[0] - A[0], Z[1] - A[1]) || 1; let v = 0; for (let j = 2; j <= m; j++) { const x = pre[0][G(i + s * j)], y = pre[1][G(i + s * j)]; v = Math.max(v, Math.abs((x - A[0]) * (Z[1] - A[1]) - (y - A[1]) * (Z[0] - A[0])) / c); } return v / c; };
    for (const b of B) { b.s = Math.max(side(b.i, -1, 15), side(b.i, 1, 15)); let u = 28; for (const v of B) if (v !== b && v.c > lim * .8) u = Math.min(u, Math.max(8, far(v.i, b.i) * d * .85)); b.s2 = Math.max(side(b.i, -1, u), side(b.i, 1, u)); }
    /* quanto o vértice fica para fora de uma curva suave que passasse ali: canto sobra vários px, volta fechada quase nada */
    const soft40 = solve([X, Y], one, 40, d, cyc), out40 = i => { let ex = 0, ey = 0, k = 0; const r = Math.round(2.2 / d); for (let j = -r; j <= r; j++) { const m = G(i + j); ex += X[m] - soft40[0][m]; ey += Y[m] - soft40[1][m]; k++; } const w = Math.round(12 / d), A = G(i - w), Z = G(i + w), bx = X[i] - (X[A] + X[Z]) / 2, by = Y[i] - (Y[A] + Y[Z]) / 2, h = H(bx, by) || 1; return (ex * bx + ey * by) / h / k; };
    for (const b of B) { b.e = -9; for (let j = -2; j <= 2; j++) b.e = Math.max(b.e, out40(G(b.i + j))); }
    const val = b => (b.c + b.l) / 2, sure = (b, flat, keep) => b.node ? b.c > lim + 18 && b.s < .13 : b.c > 118 && o.cant < .985 || (val(b) > lim * .88 && b.c > lim * .42 && b.s < .13 && b.e > Math.max(1.05, b.l * .0165) && (b.s2 < flat || b.c > 75 && b.e > b.l * keep)), found = (flat, keep) => {
      const l = []; for (const b of B.filter(b => sure(b, flat, keep)).sort((a, c) => (c.node ? 1e3 : val(c)) - (a.node ? 1e3 : val(a)))) if (!l.some(h => far(h.i, b.i) * d < (b.c > lim + 10 ? 12 : 20))) l.push(b);
      /* duas quinas coladas são uma volta fechada, não dois cantos */
      const w = Math.min(30, Lp * .12), one = h => !h.node && h.c <= 118; return l.filter(h => !(one(h) && l.some(g => g !== h && one(g) && far(g.i, h.i) * d < w)));
    }; let hard = found(.065, .031); if (hard.filter(h => h.c <= 118).length > (cyc ? 1 : 2)) hard = found(.1, .024);   // numa forma de lados retos, um quase canto também é canto
    /* contorno de lados retos: um canto que o tremor quebrou em duas quinas coladas volta a ser um só */
    if (cyc && hard.filter(h => !h.node && h.c <= 118).length > 2) { const l = B.filter(b => !b.node && !hard.includes(b) && b.s < .11 && hard.every(h => far(h.i, b.i) * d > 34)); for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], g = ((b.i - a.i) % n + n) % n; if (a === b || g * d > 38 || a.c + b.c < lim * 1.1) continue; const m = { i: G(a.i + (g >> 1)), c: a.c + b.c, l: a.c + b.c, s: 0, s2: 0, e: 2 }; B = B.filter(x => x !== a && x !== b); B.push(m); hard.push(m); i++; } B.sort((a, b) => a.i - b.i); }
    hard.sort((a, b) => a.i - b.i);
    const soft = B.filter(b => !hard.includes(b) && (b.node || b.s < .13 && !hard.some(h => far(h.i, b.i) * d < 24))), doubt = soft.filter(b => !b.node && (b.l > lim * .9 || b.c > lim * .9));
    /* raio local da forma, para detalhe pequeno ganhar tolerância pequena */
    const cu = new Float64Array(n), cw = Math.max(2, Math.round(5 / d)); for (let i = 0; i < n; i++) { const a = G(i - cw), b = G(i + cw); if (!cyc && (i < cw || i > n - 1 - cw)) continue; cu[i] = wrap(Math.atan2(pre[1][b] - pre[1][i], pre[0][b] - pre[0][i]) - Math.atan2(pre[1][i] - pre[1][a], pre[0][i] - pre[0][a])) / (cw * d); }
    for (const b of hard) for (let j = -Math.round(9 / d); j <= 9 / d; j++) if (cyc || (b.i + j >= 0 && b.i + j < n)) cu[G(b.i + j)] = 0;
    const cs = gauss(cu, 6 / d, cyc), T0 = 8.5 * Math.pow(.7 / 8.5, o.prec) * (.45 + .75 * o.k) * clamp(.3 + .7 * sg / .8, .3, 1.35), kd = lerp(.17, .02, o.det), ld = lerp(.85, .33, o.det), w0 = Float64Array.from(one); let tol = new Float64Array(n), nb = Math.round(9 / d); for (let i = 0; i < n; i++) { let m = 1e-4; for (let j = -nb; j <= nb; j++) if (cyc || (i + j >= 0 && i + j < n)) m = Math.max(m, Math.abs(cs[G(i + j)])); tol[i] = Math.min(T0, .22 + kd / m); w0[i] = Math.max(1, WL * m / (2 * Math.PI * ld)) ** 6; }
    /* trechos entre pontos ligados: a curva passa pelos pontos e o que era reta entre eles acompanha */
    const marks = B.map(b => b.i), near = (i, s) => { let m = cyc ? n : s < 0 ? i : n - 1 - i; for (const k of marks) if (k !== i) { let v = (k - i) * s; if (cyc) v = (v + n) % n; if (v > 0 && v < m) m = v; } return m; }, flat = (a, len, s) => { const A = q[a], Z = q[G(a + s * len)], c = H(Z[0] - A[0], Z[1] - A[1]) || 1; let m = 0; for (let j = 0; j <= len; j += 2) { const p = q[G(a + s * j)]; m = Math.max(m, Math.abs((p[0] - A[0]) * (Z[1] - A[1]) - (p[1] - A[1]) * (Z[0] - A[0])) / c); } return m / c < .055; };
    const through = []; for (const b of doubt) for (let j = -Math.round(26 / d); j <= 26 / d; j++) { const k = G(b.i + j); w0[k] = Math.max(w0[k], 1 + 60 * fade(Math.abs(j) * d / 26)); }   // quase canto: fica com a volta curta que a mão fez
    for (const b of soft) if (!doubt.includes(b)) for (const s of [-1, 1]) { const L = near(b.i, s), len = L * d, pt = b.node && len > 14 && flat(b.i, L, s), reach = pt ? L : Math.min(L * .5, lerp(10, 80, o.cant) / d), ww = (WL / (pt ? Math.max(WL, len * 2.6) : Math.max(WL * 1.35, reach * d * 4))) ** 6; if (pt) through.push(b); for (let j = 0; j <= reach; j++) { const i = b.i + j * s; if (!cyc && (i < 0 || i >= n)) break; const k = G(i), v = pt ? ww : lerp(ww, w0[k], 1 - fade(j / reach)); w0[k] = Math.min(w0[k], v); tol[k] = Math.max(tol[k], pt ? len * .2 : tol[k] + (reach * d) * Math.tan(Math.min(b.c, 100) * D2R / 2) * .16 * fade(j / reach)); } }
    for (const b of through) { w0[b.i] = 40; w0[G(b.i - 1)] = Math.max(w0[G(b.i - 1)], 4); w0[G(b.i + 1)] = Math.max(w0[G(b.i + 1)], 4); }
    if (hold) for (let i = 0; i < n; i++) if (i * d < hold[0] * Lp || i * d > hold[1] * Lp) w0[i] = 1e5;
    /* 4. trechos entre cantos, cada um com a sua curva */
    let cuts = hard.map(b => b.i), pieces = []; if (!cuts.length) pieces = [{ a: 0, n, cyc }]; else if (cyc) cuts.forEach((c, i) => pieces.push({ a: c, n: ((cuts[(i + 1) % cuts.length] - c + n - 1) % n) + 2 })); else [0, ...cuts, n - 1].reduce((a, b) => { pieces.push({ a, n: b - a + 1 }); return b; });
    /* o vértice do canto é o encontro das duas bordas, não o ponto já arredondado pela mão */
    const V = new Map(); for (const b of hard) { const r = s => Math.min(near(b.i, s) * .8, 16 / d), e = s => [pre[0][G(Math.round(b.i + s * r(s)))], pre[1][G(Math.round(b.i + s * r(s)))]], m = s => { const k = Math.max(2, Math.min(5 / d, r(s) * .4)); return [pre[0][G(Math.round(b.i + s * k))], pre[1][G(Math.round(b.i + s * k))]]; }, x = b.c < 150 ? cross(e(-1), m(-1), e(1), m(1)) : null, c = q[b.i]; V.set(b.i, x && H(x[0] - c[0], x[1] - c[1]) < 5 ? x : [c[0], c[1]]); }
    const out = []; let anchors = 0; const eps = lerp(.55, .16, o.prec);
    for (const s of pieces) {
      const id = i => G(s.a + i), m = s.n, x = new Float64Array(m), y = new Float64Array(m), w = new Float64Array(m), t = new Float64Array(m); for (let i = 0; i < m; i++) { const k = id(i); x[i] = X[k]; y[i] = Y[k]; w[i] = w0[k]; t[i] = tol[k]; }
      if (!s.cyc) { const pin = (i, k) => { const v = V.get(k); if (!v) { const f = Lp > 60 && !hold; w[i] = f ? w[i] * 1.5 : Math.max(w[i], 5); if (f) for (let j = 1; j < 7 / d; j++) w[i ? i - j : j] *= .25; return; } /* ganchinho de pousar e levantar a mão pesa pouco */ const R = Math.min(m * .4, 9 / d), dx = v[0] - x[i], dy = v[1] - y[i]; for (let j = 0; j < R; j++) { const c = i ? i - j : j, f = fade(j / R); x[c] += dx * f; y[c] += dy * f; } w[i] = 400; }; pin(0, id(0)); pin(m - 1, id(m - 1)); }
      const wl = Math.min(Math.max(WL, 0), m * d * (s.cyc ? 1.1 : 1.6)); let gp = 0; for (let i = 0; i < m; i++) gp += gap[id(i)] / m; const wv = Math.max(wl, Math.min(gp * 2.2, m * d * .8)); let R, base = Float64Array.from(w);
      for (let it = 0; it < 7; it++) { R = solve([x, y], w, wv, d, s.cyc); const rx = x.map((v, i) => v - R[0][i]), ry = y.map((v, i) => v - R[1][i]), ex = gauss(rx, 7 / d, s.cyc), ey = gauss(ry, 7 / d, s.cyc), fx = gauss(rx, 2.4 / d, s.cyc), fy = gauss(ry, 2.4 / d, s.cyc); let bad = 0; const lw = new Float64Array(m); for (let i = 0; i < m; i++) { const v = Math.max(H(ex[i], ey[i]) / t[i], H(fx[i], fy[i]) / (t[i] * 1.25 + sg * 1.1)); if (v > 1.06) bad = Math.max(bad, v); lw[i] = Math.log(w[i]) + (v > 1 ? Math.log(v) * 1.5 : 0); } if (!bad || it === 6) break; const l2 = gauss(lw, 7 / d, s.cyc); for (let i = 0; i < m; i++) w[i] = Math.max(base[i], Math.min(1e5, Math.exp(Math.max(l2[i], lw[i] - 1.2)))); }
      const Q = Array.from({ length: m }, (_, i) => [R[0][i], R[1][i]]); if (!s.cyc) { const v0 = V.get(id(0)), v1 = V.get(id(m - 1)); if (v0) Q[0] = [...v0]; if (v1) Q[m - 1] = [...v1]; } else Q.push([...Q[0]]);
      const e = Q.length - 1, tan = i => { const r = 2, a = s.cyc ? Q[(i - r + e) % e] : Q[Math.max(0, i - r)], b = s.cyc ? Q[(i + r) % e] : Q[Math.min(e, i + r)], h = H(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / h, (b[1] - a[1]) / h]; };
      const pr = gauss(Float64Array.from({ length: e + 1 }, (_, i) => q[id(i)][2]), Math.min(16 / d, m / 4), s.cyc), bz = []; let from = 0, to = e; if (hold) { from = Math.round(hold[0] * Lp / d) - s.a; to = Math.round(hold[1] * Lp / d) - s.a; if (to < 2 || from > e - 2) continue; from = clamp(from, 0, e - 2); to = clamp(to, from + 2, e); }
      /* arcos longos começam divididos em curvas de menos de 100°, que é o que uma cúbica acompanha bem */
      let c0 = from, acc = 0, ps = [from]; for (let i = from + 1; i < to; i++) { const a = tan(i - 1), b = tan(i); acc += Math.abs(wrap(Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]))); if (acc > 1.7 && i - c0 > 4 && to - i > 4) { ps.push(i); c0 = i; acc = 0; } } ps.push(to); for (let i = 1; i < ps.length; i++) fitBez(Q, tan, ps[i - 1], ps[i], tan(ps[i - 1]), tan(ps[i]), eps, bz);
      out.push({ bz, pr, cyc: s.cyc }); anchors += bz.length;
    }
    return { ...pack(out, z, cyc), closed: cyc, anchors: anchors + (cyc ? 0 : 1), corners: hard.length, raw: P.length, sg, bez: out.flatMap(s => s.bz.map(b => b.B.map(p => [p[0] / z, p[1] / z]))) };
  };
  /* Béziers → pontos do app. A caneta desenha por quadráticas entre os pontos, então bastam poucos: mais juntos na curva fechada, mais soltos na aberta.
     Canto = ponto repetido, que é como o app marca uma quina viva */
  const pack = (S0, z, cyc) => {
    const p = [], put = (x, y, w) => p.push(U.r2(x / z), U.r2(y / z), U.r2(w)); S0.forEach((s, si) => { let last = null; s.bz.forEach(({ B, a, b }, bi) => {
      const L = H(B[1][0] - B[0][0], B[1][1] - B[0][1]) + H(B[2][0] - B[1][0], B[2][1] - B[1][1]) + H(B[3][0] - B[2][0], B[3][1] - B[2][1]), M = Math.max(4, Math.ceil(L / 1.2)), T = []; for (let i = 0; i <= M; i++) T.push(bezAt(B, i / M)); if (!last) { put(...B[0], s.pr[a]); last = { d: 0 }; }
      for (let i = 1; i <= M; i++) { const c = T[i], v = T[i - 1], e = T[Math.min(M, i + 1)], h = H(c[0] - v[0], c[1] - v[1]); last.d += h; const k = i < M ? Math.abs(wrap(Math.atan2(e[1] - c[1], e[0] - c[0]) - Math.atan2(c[1] - v[1], c[0] - v[0]))) / (h || 1) : last.k || 0; last.k = k; const need = clamp(Math.sqrt(.55 / Math.max(k, 1e-3)), 1.8, 9), end = i === M && bi === s.bz.length - 1; if (last.d >= need || end) { if (end && last.d < need * .4 && p.length > 6 && last.n) p.length -= 3; const f = a + (b - a) * i / M; put(...c, s.pr[Math.min(s.pr.length - 1, Math.round(f))]); last.d = 0; last.n = true; } }
    }); if (si < S0.length - 1) p.push(...p.slice(-3)); }); if (cyc) { const n = p.length; p[n - 3] = p[0]; p[n - 2] = p[1]; p[n - 1] = p[2]; } return { p };
  };

  /* ---------- enquanto se desenha ----------
     filtro que se adapta à velocidade: devagar, segura o tremor; depressa, quase não atrasa. Conta em ms, então dá o mesmo resultado
     com mouse de 60 leituras por segundo e com caneta de 240 */
  S.pen = (k, z) => { let x, y, t0, vx = 0, vy = 0, lx, ly; const f0 = lerp(6, .8, k), b = lerp(.04, .009, k); return (px, py, t) => { if (t0 == null) { x = lx = px; y = ly = py; t0 = t; return [x, y]; } const dt = clamp(t - t0, 1, 60) / 1000, a = c => 1 - Math.exp(-2 * Math.PI * c * dt); t0 = t; vx += ((px - lx) * z / dt - vx) * a(4); vy += ((py - ly) * z / dt - vy) * a(4); lx = px; ly = py; const c = a(f0 + b * H(vx, vy)); x += (px - x) * c; y += (py - y) * c; return [x, y]; }; };

  /* ---------- traços que se encontram ---------- */
  const rev = p => { const o = []; for (let i = p.length - 3; i >= 0; i -= 3) o.push(p[i], p[i + 1], p[i + 2]); return o; }, size = p => { let L = 0; for (let i = 3; i < p.length; i += 3) L += H(p[i] - p[i - 3], p[i + 1] - p[i - 2]); return L; };
  /* direção em que o caminho segue nos primeiros px */
  const head = (p, w) => { let i = 3, L = 0; for (; i < p.length - 3 && L < w; i += 3) L += H(p[i] - p[i - 3], p[i + 1] - p[i - 2]); return Math.atan2(p[i + 1] - p[1], p[i] - p[0]); };
  /* leva o começo do caminho até c; o resto acompanha cada vez menos */
  const lead = (p, c, R) => { const o = [...p], dx = c[0] - p[0], dy = c[1] - p[1]; for (let i = 0, L = 0; i < p.length && L < R; i += 3) { if (i) L += H(p[i] - p[i - 3], p[i + 1] - p[i - 2]); const f = fade(L / R); o[i] += dx * f; o[i + 1] += dy * f; } return o; };
  /* list = [{ p, j? }] na mesma escala; o primeiro puxa os outros. any: aceita também encontro em canto. Devolve o caminho único, os pontos de ligação e quem entrou */
  S.chain = (list, z, o, { near = 10, part = .12, any = false } = {}) => {
    o = { ...S.def, ...o }; const lim = (30 + 88 * o.cant + 18) * D2R; let p = list[0].p, j = [...(list[0].j || [])]; const left = list.map((_, i) => i).slice(1), used = [0];
    for (let go = true; go && left.length;) {
      go = false; let b = null; const Lp = size(p); for (const i of left) { const q = list[i].p, t = Math.min(near / z, Math.min(Lp, size(q)) * part), n = p.length, m = q.length; for (const [a, c, fa, fq] of [[n - 3, 0, 0, 0], [n - 3, m - 3, 0, 1], [0, 0, 1, 0], [0, m - 3, 1, 1]]) { const d = H(p[a] - q[c], p[a + 1] - q[c + 1]); if (d > t || (b && d >= b.d)) continue; const w = Math.min(18 / z, Math.min(Lp, size(q)) * .3), u = head(fa ? p : rev(p), w) + Math.PI, v = head(fq ? rev(q) : q, w); if (!any && Math.abs(wrap(v - u)) > lim) continue; b = { d, i, fa, fq }; } }
      if (!b) break; go = true; left.splice(left.indexOf(b.i), 1); used.push(b.i); let q = b.fq ? rev(list[b.i].p) : [...list[b.i].p], jq = (list[b.i].j || []).map(k => b.fq ? q.length / 3 - 1 - k : k), A = b.fa ? rev(p) : [...p], jA = b.fa ? j.map(k => A.length / 3 - 1 - k) : j; const e = A.length - 3, c = [(A[e] + q[0]) / 2, (A[e + 1] + q[1]) / 2], R = Math.max(b.d * 3, 24 / z);
      A = rev(lead(rev(A), c, Math.min(R, size(A) * .4))); q = lead(q, c, Math.min(R, size(q) * .4)); const k = A.length / 3 - 1; A[k * 3 + 2] = (A[k * 3 + 2] + q[2]) / 2; p = [...A, ...q.slice(3)]; j = [...jA, k, ...jq.map(x => x + k)];
    } return { p, j, used };
  };
  /* quantos pontos do começo repetir no fim, para cobrir a emenda do contorno fechado */
  S.cover = (p, w) => { const o = [...p], n = p.length / 3, L = size(p); let z = 0; for (let i = 1, d = 0; i < n - 1; i++) { d += H(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]); if (z && d > Math.min(w, L * .25)) break; o.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); z++; } return { p: o, z }; };

  /* ---------- um trecho do traço (sub) ----------
     sub.p = curva pronta; sub.o = caminho da mão, para refazer com outros ajustes sem somar suavização; sub.j = pontos de ligação;
     sub.q = [zoom do desenho, assinatura de p]: se p mudou por outro caminho (puxar uma ponta), o.original deixa de valer */
  const sig = p => U.r2(p.length + p[0] * 3 + p[1] * 5 + p[p.length - 3] * 7 + p[p.length - 2] * 11), core = u => u.z ? u.p.slice(0, u.p.length - u.z * 3) : u.p;
  S.raw = u => u.o && u.q && Math.abs(u.q[1] - sig(u.p)) < .02 ? u.o : null; S.core = core;
  S.make = (c, raw, z, o, w, { nodes = [], loop, keep = raw } = {}) => { const r = S.run(raw, z, o, { nodes, loop }), f = r.closed ? S.cover(r.p, w) : { p: r.p }, u = { c, p: f.p.map(U.r2) }; if (f.z) u.z = f.z; if (keep) { u.o = keep.map((v, i) => i % 3 === 2 ? U.r2(v) : Math.round(v * 20) / 20); if (nodes.length) u.j = nodes; u.q = [U.r2(z), sig(u.p)]; } u.info = r; return u; };
  S.redo = (u, z, o, w) => { const raw = S.raw(u); return raw ? S.make(u.c, raw, u.q[0], o, w, { nodes: u.j || [] }) : S.make(u.c, core(u), z, o, w, { loop: u.z ? true : undefined }); };
  /* só o que está em `inside(x, y)`: o resto do traço não muda um ponto sequer, e a curva entra e sai dele na mesma direção */
  S.part = (u, z, o, inside, w) => {
    let p = [...core(u)], n = p.length / 3, hit = []; for (let i = 0; i < n; i++) hit.push(inside(p[i * 3], p[i * 3 + 1])); if (!hit.some(Boolean)) return null; if (u.z && hit.every(Boolean)) return S.redo({ ...u, o: null }, z, o, w);
    if (u.z) { let a = 0, best = 0; for (let i = 0; i < n - 1; i++) { let k = 0; while (k < n && !hit[(i + k) % (n - 1)]) k++; if (k > best) { best = k; a = (i + (k >> 1)) % (n - 1); } } p = [...p.slice(a * 3, -3), ...p.slice(0, a * 3 + 3)]; hit = [...hit.slice(a, -1), ...hit.slice(0, a + 1)]; }
    const D = [0]; for (let i = 1; i < n; i++) D.push(D[i - 1] + H(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2])); const runs = []; for (let i = 0; i < n; i++) if (hit[i]) { const l = runs[runs.length - 1]; if (l && (D[i] - D[l[1]]) * z < 14) l[1] = i; else runs.push([i, i]); }
    let any = false; for (const [a, b] of runs.reverse()) { if (b - a < 2 || (D[b] - D[a]) * z < 8) continue; let L = 0; for (let i = 3; i < p.length; i += 3) L += H(p[i] - p[i - 3], p[i + 1] - p[i - 2]); const r = S.run(p, z, o, { loop: false, hold: [D[a] / L, D[b] / L] }); if (!r.p.length || r.p.length < 6) continue; any = true; p = [...p.slice(0, a * 3), ...r.p, ...p.slice(b * 3 + 3)]; }
    if (!any) return null; const f = u.z ? S.cover(p, w) : { p }, v = { c: u.c, p: f.p.map(U.r2) }; if (f.z) v.z = f.z; return v;
  };
})();
;
/* ===== js/tray.js ===== */
/* Folha — bandeja de instrumentos, propriedades contextuais, cores e paletas. */
(function () {
  const F = window.Folha, U = F.u, C = F.col, B = F.brush, { el, $, ico } = F, { clamp } = U;
  const T = F.tray = { tool: 'tinteiro', color: '#1f2a44', prev: '#d9553f', recents: [], pal: 0, set: {}, press: true };

  const DOCK = [['mao', 'grafite', 'cor', 'cera'], ['esfero', 'fina', 'tinteiro', 'caligrafia', 'marcador', 'marcatexto'], ['pincel', 'aquarela', 'pintura'], ['borracha', 'mistura'], ['balde', 'formas', 'texto', 'tesoura'], ['regua', 'imagem']];
  /* ---------- definição das ferramentas (instrumentos do motor + ferramentas de edição) ---------- */
  const tools = T.tools = { ...B.all,
    borracha: { nome: 'Borracha', tam: [6, 220, 46], def: { op: 1, int: .7 }, pontas: ['Precisa', 'Macia', 'Traço inteiro'] },
    balde: { nome: 'Preenchimento', def: { op: 1, int: .35 }, pontas: ['Toque', 'Contorno livre'], intNome: 'Tolerância' },
    mistura: { nome: 'Esfuminho', tam: [14, 220, 70], def: { int: .5 }, pontas: ['Arrastar', 'Esfumar'] },
    formas: { nome: 'Formas', tam: [1, 40, 5], def: { op: 1 }, pontas: ['Inteligente', 'Linha', 'Seta', 'Círculo', 'Retângulo', 'Triângulo'] },
    texto: { nome: 'Texto', tam: [18, 260, 80], def: { f: 'caveat', b: 0, al: 0 } }, mao: { nome: 'Selecionar', def: {} }, tesoura: { nome: 'Tesoura', def: {}, pontas: ['Recortar', 'Selecionar', 'Adesivo'] }, regua: { nome: 'Régua', toggle: true }, cores: { nome: 'Cores' }, imagem: { nome: 'Imagem' }, papel: { nome: 'Papel' }
  };
  T.order = ['borracha', ...B.order, 'mistura', 'balde', 'formas', 'texto', 'tesoura', 'regua', 'cores', 'imagem', 'papel'];
  const cfg = T.cfg = id => T.set[id] ||= { size: tools[id].tam?.[2], tip: 0, ...tools[id].def };
  T.cur = () => ({ id: T.tool, d: tools[T.tool], ...cfg(T.tool), op: 1, c: T.colorOf(T.tool) });   // a transparência fica só nas camadas
  T.colorOf = id => id === 'marcatexto' ? (cfg(id).c || B.all.marcatexto.cor) : T.color;
  T.drawing = () => !!B.all[T.tool];

  /* ---------- arte dos instrumentos (desenhos próprios em SVG; --k é a cor escolhida) ---------- */
  const cyl = (x, y, w, h, f, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#cyl)"/>`, P = (d, f, e = '') => `<path d="${d}" fill="${f}" ${e}/>`, sh = d => P(d, 'url(#cyl)');
  const cone = (y0, y1, w0, w1, f, c = 24) => { const d = `M${c - w0} ${y0}L${c + w0} ${y0}L${c + w1} ${y1}L${c - w1} ${y1}Z`; return P(d, f) + sh(d); }, K = 'var(--k)';
  const wood = (y0, y1, w0, w) => cone(y0, y1, w0, w, '#e6c79c') + P(`M${24 - w} ${y1}q${w / 3} -5 ${w * .667} 0q${w / 3} -6 ${w * .667} 0q${w / 3} -5 ${w * .667} 0v3h-${w * 2}z`, 'var(--b)');
  const ART = {
    borracha: cyl(6, 22, 36, 34, '#efe9ea', 9) + P('M6 40h36v16H6z', '#efe9ea') + cyl(4, 50, 40, 90, '#4f6f8f', 3) + P('M4 62h40v7H4zM4 74h40v3H4z', '#f3e6d3'),
    grafite: cone(6, 17, .8, 4, '#3d3d44') + wood(17, 38, 4, 11).replace('var(--b)', '#33474f') + cyl(13, 38, 22, 100, '#33474f') + P('M20.300 38h7.400v100h-7.400z', '#ffffff', 'opacity=".1"') + P('M13 92h22v5H13z', '#d9c08a'),
    cor: cone(6, 19, 1.2, 4.6, K) + `<g style="--b:${K}">${wood(19, 38, 4.6, 11)}</g>` + cyl(13, 38, 22, 100, K) + P('M20.300 38h7.400v100h-7.400z', '#fff', 'opacity=".14"') + P('M13 96h22v3H13z', '#fff', 'opacity=".55"'),
    cera: cone(9, 30, 4.500, 10, K) + cyl(12, 30, 24, 10, K) + cyl(9, 40, 30, 100, K, 2) + P('M9 44h30v4H9zM9 52h30v26H9z', '#00000038') + P('M13 60q5.500 -6 11 0t11 0', 'none', 'stroke="#fff" stroke-width="2.4" opacity=".7"'),
    esfero: cone(8, 14, 1, 2.2, '#cfd2d8') + cone(14, 36, 2.6, 8, '#b98d4e') + cyl(15, 36, 18, 100, '#dfe6ee', 2) + P('M21.500 36h5v100h-5z', K) + P('M15 36h4v100h-4z', '#fff', 'opacity=".5"') + P('M15 88h18v2H15z', '#0002'),
    fina: P('M23 6h2v12h-2z', '#c9ccd2') + cone(18, 30, 2.4, 5, '#8d9099') + cyl(16, 30, 16, 16, '#5b5e68', 2) + cyl(13, 46, 22, 96, '#e9e6e1', 3) + P('M13 60h22v9H13z', K) + P('M13 50h22v1.500H13z', '#0002'),
    tinteiro: P('M24 5C27 17 32 27 32.500 40L28 50H20L15.500 40C16 27 21 17 24 5Z', '#d8b56a') + sh('M24 5C27 17 32 27 32.500 40L28 50H20L15.500 40C16 27 21 17 24 5Z') + P('M23.500 8h1v24h-1z', '#5d4517') + P('M24 30a2.600 2.600 0 100 5.200 2.600 2.600 0 000-5.200', '#5d4517') + P('M24 5l1.700 7h-3.400z', K) + cyl(16, 49, 16, 22, '#26232d', 3) + cyl(13, 71, 22, 70, '#6b2f45', 3) + P('M13 73h22v3.500H13z', '#d8b56a'),
    caligrafia: P('M15 12L33 6V22C33 32 30 40 28 46H20C18 40 15 32 15 22Z', '#b9c0c8') + sh('M15 12L33 6V22C33 32 30 40 28 46H20C18 40 15 32 15 22Z') + P('M15 12L33 6v5L15 17z', K) + P('M23.500 14h1v18h-1z', '#4d535b') + cyl(17, 45, 14, 14, '#4d535b', 2) + P('M17 59C12 74 13 100 17 140H31C35 100 36 74 31 59Z', '#a86f43') + sh('M17 59C12 74 13 100 17 140H31C35 100 36 74 31 59Z'),
    marcador: P('M17 22L31 11V34H17Z', K) + P('M17 22L31 11v23h-5V18z', '#fff', 'opacity=".22"') + cone(34, 44, 9, 13, '#3a3741') + cyl(7, 44, 34, 100, '#f0ece6', 4) + P('M7 58h34v24H7z', K) + P('M7 86h34v2H7z', '#0002'),
    marcatexto: P('M16 16L32 9V32H16Z', K) + cone(32, 46, 10, 14, '#fff8', 24) + cyl(6, 46, 36, 100, K, 7) + P('M11 50h5v90h-5z', '#fff', 'opacity=".4"') + P('M6 88h36v18H6z', '#0003'),
    pincel: P('M24 4C31 18 33 28 31 42H17C15 28 17 18 24 4Z', '#2b2730') + P('M24 4C27.500 11 29.500 17 30.500 23C27 27 21 27 17.500 23C18.500 17 20.500 11 24 4Z', K) + sh('M24 4C31 18 33 28 31 42H17C15 28 17 18 24 4Z') + cyl(16, 41, 16, 22, '#c9a45c', 1) + P('M16 46h16v1.600H16zM16 56h16v1.600H16z', '#0003') + P('M16 63C18 90 20 110 20 140H28C28 110 30 90 32 63Z', '#a5333f') + sh('M16 63C18 90 20 110 20 140H28C28 110 30 90 32 63Z'),
    aquarela: P('M24 3C35 18 39 30 33 44H15C9 30 13 18 24 3Z', '#8a6248') + P('M24 3C31 12 36 22 35.500 32C28 38 19 28 12.500 31C12.800 21 17.500 11 24 3Z', K, 'opacity=".9"') + sh('M24 3C35 18 39 30 33 44H15C9 30 13 18 24 3Z') + cyl(14, 43, 20, 16, '#dfe3e8', 1) + P('M14 48h20v1.500H14zM14 53h20v1.500H14z', '#0003') + P('M15 59C19 82 20 110 20.500 140H27.500C28 110 29 82 33 59Z', '#3f7f86') + sh('M15 59C19 82 20 110 20.500 140H27.500C28 110 29 82 33 59Z'),
    pintura: P('M9 9q4-4 7 0t7-1 7 1 9 0L38 40H10Z', '#d9b98a') + P('M9 9q4-4 7 0t7-1 7 1 9 0l-.5 15q-5 5-9 0t-9 1-11-1Z', K) + P('M14 12v26M20 11v27M26 12v26M32 11v27', 'none', 'stroke="#0002" stroke-width="1.2"') + cyl(9, 38, 30, 22, '#b9bec6', 2) + P('M9 43h30v2H9zM9 53h30v2H9z', '#0003') + P('M11 60C16 72 18 90 19 140H29C30 90 32 72 37 60Z', '#e2b04a') + sh('M11 60C16 72 18 90 19 140H29C30 90 32 72 37 60Z'),
    mistura: cone(7, 40, 1.6, 9, '#b9b3aa') + P('M24 7l1.600 0 3 12q-4.500 4-9.400 0L22.400 7z', '#6d6870') + cyl(15, 40, 18, 100, '#e4ded4') + P('M15 48l18-8M15 66l18-8M15 84l18-8M15 102l18-8M15 120l18-8', 'none', 'stroke="#0002" stroke-width="1.500"'),
    balde: P('M10 40a14 20 0 0128 0', 'none', 'stroke="#aeb3bb" stroke-width="2.6"') + cyl(6, 40, 36, 100, '#c9ced6', 3) + P('M6 46h36v3H6z', '#0002') + `<ellipse cx="24" cy="41" rx="18" ry="6.500" fill="${K}"/><ellipse cx="24" cy="41" rx="18" ry="6.500" fill="none" stroke="#e9edf2" stroke-width="2"/>` + P('M12 43q0 5 3 5v14a3.500 3.500 0 007 0V52q0-3 3-3h4v8a3 3 0 006 0V44z', K),
    formas: P('M8 18h32v122H8z', '#7fc4b4', 'opacity=".9"') + P('M8 18h5v122H8z', '#fff', 'opacity=".25"') + '<circle cx="25" cy="38" r="9.500" fill="#2a2630"/>' + P('M16 56h18v18H16z', '#2a2630') + P('M25 82l10.500 18h-21z', '#2a2630'),
    tesoura: '<g transform="rotate(15 24 58)">' + P('M20 4Q28 30 28 60L20 64Z', '#aab1ba') + '</g><g transform="rotate(-15 24 58)">' + P('M28 4Q20 30 20 60L28 64Z', '#e4e8ec') + sh('M28 4Q20 30 20 60L28 64Z') + '</g><circle cx="24" cy="59" r="3" fill="#59606a"/>' + P('M26 62C32 66 44 74 43 90S30 104 28 92 25 74 21 66Z', '#d9553f') + P('M22 62C16 66 4 74 5 90S18 104 20 92 23 74 27 66Z', '#c2432f') + '<ellipse cx="35.500" cy="87" rx="4" ry="8" fill="#2a2630"/><ellipse cx="12.500" cy="87" rx="4" ry="8" fill="#2a2630"/>',
    texto: cyl(4, 18, 40, 118, '#f1ece1', 6) + P('M11 27h26v10h-3.500q-.8-5-5-5h-1.300v18q0 3.500 4 3.500v3H16.800v-3q4 0 4-3.500V32h-1.300q-4.200 0-5 5H11z', K),
    mao: P('M14 14v62l14.500-14 9.500 21 9-4-9.500-20.500H57z', '#fff', 'stroke="#2a2630" stroke-width="4" stroke-linejoin="round" transform="translate(-7 4) scale(.9)"'),
    regua: P('M12 12h24v130H12z', '#e7c37e') + P('M12 12h5v130h-5z', '#fff', 'opacity=".25"') + P(Array.from({ length: 24 }, (_, i) => `M36 ${18 + i * 5}h-${i % 5 ? 5 : 10}`).join(''), 'none', 'stroke="#5e4316" stroke-width="1.2"'),
    imagem: '<g transform="rotate(-7 34 60)"><rect x="6" y="20" width="56" height="66" rx="3" fill="#d8d2c8"/></g><g transform="rotate(4 34 60)"><rect x="6" y="18" width="56" height="68" rx="3" fill="#faf7f1"/><rect x="11" y="23" width="46" height="46" fill="#9cc3cf"/><circle cx="45" cy="35" r="6" fill="#f6d98f"/><path d="M11 69V56l12-13 11 12 8-7 15 14v7z" fill="#3f6d63"/></g>',
    papel: '<rect x="12" y="16" width="50" height="80" rx="4" fill="#cfc8bc"/><rect x="8" y="20" width="50" height="80" rx="4" fill="#e6e0d5"/><path d="M4 28a4 4 0 014-4h32l14 14v66H4z" fill="#faf7f1"/><path d="M40 24v10a4 4 0 004 4h10z" fill="#d8d0c2"/><path d="M11 50h36M11 60h36M11 70h36M11 80h36" stroke="#a9c0d6" stroke-width="1.500"/>'
  };

  /* ---------- montagem: barra de vidro com seis instrumentos, cores e ajustes rápidos ---------- */
  let root, dock, slots, wells, bar, more, pop, sheet = null; const small = () => F.scr().small, land = () => F.scr().land, wide = () => F.scr().wide, FIX = 'borracha';
  T.favs = ['tinteiro', 'grafite', 'marcador', 'aquarela', 'pintura', FIX]; T.lru = []; T.bar = null; T.kinds = [['Lápis', ['grafite', 'cor', 'cera']], ['Canetas', ['esfero', 'fina', 'tinteiro', 'caligrafia', 'marcador', 'marcatexto']], ['Pincéis', ['pincel', 'aquarela', 'pintura']], ['Outros', ['texto', 'mao', 'borracha', 'mistura', 'balde', 'formas', 'tesoura', 'regua', 'imagem', 'papel']]];
  const art = (id, w) => { const wide = id === 'imagem' || id === 'papel', vb = wide ? 68 : 48; return `<svg viewBox="0 0 ${vb} 130" width="${w}" height="${w * 130 / vb}" aria-hidden="true">${ART[id]}</svg>`; };
  T.mount = parent => {
    if (T.bar == null) T.bar = !small(); bar = el('div', { class: 'gl sz' }); wells = el('div', { class: 'wells', role: 'group', 'aria-label': 'Cores' }); slots = el('div', { class: 'slots' }); slots.addEventListener('scroll', edges, { passive: true }); slots.addEventListener('wheel', e => { if (small() && !e.deltaX) slots.scrollLeft += e.deltaY; }, { passive: true }); more = F.btn('plus', 'Todos os instrumentos', () => T.sheet());
    root = el('div', { id: 'tray', role: 'toolbar', 'aria-label': 'Instrumentos' }, bar, dock = el('div', { class: 'gl dock' }, slots, more)); parent.append(root, el('button', { id: 'trayup', type: 'button', 'aria-label': 'Mostrar instrumentos', onclick: () => T.toggle(true) }, el('span')));
    const fit = () => { const s = small() || land(); if (s && wells.parentNode !== root) { root.insertBefore(wells, dock); wells.classList.add('gl'); } else if (!s && wells.parentNode !== dock) { wells.classList.remove('gl'); dock.append(wells); } T.paint(); }; F.on('screen', () => { T.closePop(); T.closeSheet(); fit(); }); fit();
  };
  T.toggle = on => { on ??= document.body.classList.contains('notray'); document.body.classList.toggle('notray', !on); T.closePop(); F.emit('tray', on); };

  /* celular: todos os instrumentos numa fila que desliza. O último usado fica em primeiro; os outros não mudam de ordem.
     A troca espera um instante, para dois toques seguidos caírem sempre no mesmo instrumento. */
  const strip = () => small() || land(); let first = null, lateT; const later = () => { clearTimeout(lateT); lateT = setTimeout(() => arrange(true), 750); };
  const order = () => { const f = T.lru[0] && tools[T.lru[0]] ? T.lru[0] : T.tool === 'mao' ? T.favs[0] : T.tool; return [f, ...DOCK.flat().filter(x => x !== f)]; };
  const arrange = slow => {
    clearTimeout(lateT); lateT = 0; if (!slots || !strip() || slots.matches(':active') && slow) return slow && strip() && later(); const ids = order(); if (first === ids[0] && slots.firstChild?.dataset.t === first) { if (slow) slots.scrollTo({ left: 0, top: 0, behavior: F.calm ? 'auto' : 'smooth' }); return; }
    const k = [...slots.children], was = slow && !F.calm ? k.map(b => b.getBoundingClientRect()) : null; first = ids[0]; slots.append(...ids.map(id => k.find(b => b.dataset.t === id)).filter(Boolean)); for (const b of k) b.classList.toggle('fst', b.dataset.t === first); slots.scrollLeft = slots.scrollTop = 0; edges();
    if (was) k.forEach((b, i) => { const r = b.getBoundingClientRect(), x = was[i].left - r.left, y = was[i].top - r.top; if (x || y) b.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  };
  const edges = () => { const s = slots, h = small(); s.classList.toggle('m0', strip() && (h ? s.scrollLeft : s.scrollTop) > 3); s.classList.toggle('m1', strip() && (h ? s.scrollWidth - s.clientWidth - s.scrollLeft : s.scrollHeight - s.clientHeight - s.scrollTop) > 3); };

  /* toque seleciona; toque de novo mostra ou esconde os ajustes; arrastar para cima/baixo muda a espessura */
  function bindTool(b, id) {
    let y0 = null, s0, mv = false; const d = tools[id];
    b.addEventListener('pointerdown', e => { y0 = e.clientY; b.x0 = e.clientX; s0 = cfg(id).size; mv = false; });
    b.addEventListener('pointermove', e => { if (y0 == null || !d.tam || (land() && e.pointerType !== 'mouse')) return; const dy = y0 - e.clientY; if (!mv && (Math.abs(dy) < 9 || Math.abs(e.clientX - b.x0) > Math.abs(dy))) return; if (!mv) { mv = true; b.setPointerCapture(e.pointerId); if (T.tool !== id) T.pick(id); } const [a, z] = d.tam; cfg(id).size = U.r2(clamp(a * Math.pow(z / a, clamp(Math.log(s0 / a) / Math.log(z / a) + dy / 190, 0, 1)), a, z)); bubble(b, id); });
    const up = () => { if (mv) { save(); F.emit('tool'); drawBar(); setTimeout(() => $('.bub')?.remove(), 500); } y0 = null; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('click', () => { if (strip()) later(); if (mv) { mv = false; return; } T.closePop(); if (T.tool === id) { const n = performance.now(); if (n - (b.t0 || 0) < 340) { b.t0 = 0; T.bar = !T.bar; return T.free(); } if (id === 'mao' && T.loose) { b.t0 = n; return T.pick(id); } b.t0 = n; T.bar = !T.bar; save(); drawBar(); } else T.pick(id); }); b.addEventListener('contextmenu', e => { e.preventDefault(); if (T.tool !== id) T.pick(id); T.props(id, slots.querySelector(`[data-t=${id}]`)); });
  }
  /* solto: nada ativo e nada selecionável; deslizar o dedo vira a folha. Escolher o laço ou o retângulo volta a selecionar */
  T.free = () => T.pick('mao', true); T.isLoose = () => T.tool === 'mao' && !!T.loose;
  T.rulerToggle = () => { T.ruler = !T.ruler; F.emit('ruler', T.ruler); };
  const run = id => { if (id === 'imagem') return F.emit('image'); if (id === 'papel') return F.emit('paper'); if (id === 'regua') return T.rulerToggle(); T.pick(id); };
  /* o instrumento escolhido entra na barra no lugar do que está há mais tempo sem uso */
  T.pick = (id, loose) => { T.loose = !!loose; if (T.tool !== id) T.last = T.tool; T.tool = id; if (id !== 'mao') T.lru = [id, ...T.lru.filter(x => x !== id)]; if (id !== 'mao' && !T.favs.includes(id)) { const age = x => { const i = T.lru.indexOf(x); return i < 0 ? 99 : i; }, out = T.favs.filter(x => x !== FIX).sort((a, b) => age(b) - age(a))[0]; T.favs[T.favs.indexOf(out)] = id; } save(); T.paint(); F.emit('tool'); if (id === 'texto') F.toast('Toque na página para escrever.'); };
  T.use = c => { if (T.tool === 'marcatexto') { cfg('marcatexto').c = c; } else { if (c !== T.color) T.prev = T.color; T.color = c; } T.recents = [c, ...T.recents.filter(x => x !== c)].slice(0, 14); save(); T.paint(); if (!T.drawing() && !['balde', 'formas', 'texto'].includes(T.tool) && !F.edit?.sel) T.pick(T.last && B.all[T.last] ? T.last : 'tinteiro'); F.emit('color', c); };
  const bubble = (b, id) => { let u = $('.bub'); if (!u) document.body.append(u = el('div', { class: 'bub' }, el('i'))); const r = b.getBoundingClientRect(), s = Math.max(2, cfg(id).size * (F.edit?.v?.s || 1)); u.style.left = r.left + r.width / 2 + 'px'; u.style.bottom = innerHeight - r.top + 20 + 'px'; u.firstChild.style.cssText = `width:${s}px;height:${s}px;background:${B.all[id] ? T.colorOf(id) : '#fff'}`; };
  let drawn = ''; T.paint = () => {
    if (!root) return; root.style.setProperty('--k', T.color); root.style.setProperty('--k2', T.prev); const w = wide(), W = innerWidth, n = land() ? innerHeight < 360 ? 5 : 8 : w ? W > 1240 ? 7 : W > 1080 ? 5 : 4 : W > 820 ? 3 : small() ? 6 : 1, TW = F.light ? 46 : 40;
    /* tela larga: quase todos os instrumentos à vista, sempre na mesma ordem; se não couberem, saem os menos usados */
    let ids = strip() ? order() : T.favs, all = false; if (w) { const cap = Math.floor((W - 24 - 24 - 5 * 10 - 42 - (n + 1) * 32 - 14) / TW), full = DOCK.flat(); all = full.length <= cap + 1; if (all) ids = full; else { const rank = x => { const i = T.lru.indexOf(x), f = T.favs.includes(x) ? 0 : 100; return f + (i < 0 ? 50 + full.indexOf(x) : i); }, keep = new Set([...full].sort((a, b) => rank(a) - rank(b)).slice(0, cap)); ids = full.filter(x => keep.has(x)); } }
    more.style.display = all ? 'none' : ''; slots.style.setProperty('--tw', TW + 'px'); const key = strip() ? 'fila' + small() : ids.join() + w;
    if (key !== drawn) { drawn = key; let last = -1; slots.replaceChildren(...ids.map(id => { const gi = w ? DOCK.findIndex(g => g.includes(id)) : 0, sep = last >= 0 && gi !== last; last = gi; const b = el('button', { type: 'button', class: 'ts' + (sep ? ' sep' : ''), 'data-t': id, 'aria-label': tools[id].nome, title: tools[id].nome, html: art(id, w ? id === 'imagem' ? 30 : id === 'mao' ? 24 : 33 : strip() ? id === 'mao' ? 22 : id === 'imagem' ? 32 : 36 : 54) }); if (id === 'regua' || id === 'imagem') b.onclick = () => { T.closePop(); run(id); T.paint(); }; else bindTool(b, id); return b; })); first = null; if (strip()) { arrange(); requestAnimationFrame(edges); } else slots.classList.remove('m0', 'm1'); } else if (strip() && !lateT) arrange();
    for (const b of slots.children) { const on = b.dataset.t === 'regua' ? !!T.ruler : b.dataset.t === T.tool && !T.isLoose(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (b.dataset.t === 'marcatexto') b.style.setProperty('--k', T.colorOf('marcatexto')); }
    const p = T.pals[T.pal] || T.pals[0], cur = T.colorOf(T.tool);
    wells.replaceChildren(...(p?.c || []).slice(0, n).map(c => el('button', { type: 'button', class: 'cw' + (c === cur ? ' on' : ''), style: `--c:${c}`, 'aria-label': 'Cor ' + c, title: c, onclick: () => T.use(c) })), el('button', { type: 'button', class: 'cw rbw', id: 'orb', 'data-keep': '', 'aria-label': 'Mais cores e paletas', title: 'Mais cores e paletas', style: `--c:${cur}`, onclick: e => T.colors(e.currentTarget) })); drawBar();
  };
  /* formato da seleção: à mão livre ou deslizando um retângulo (vale para a tesoura e para a mão livre) */
  T.boxed = () => !!cfg('tesoura').box; T.lens = () => T.tool === 'borracha' && cfg('borracha').lupa !== false;
  const area = () => { const w = el('div', { class: 'ars', role: 'group', 'aria-label': 'Formato da seleção' }); [['lasso', 'Contorno livre'], ['rect', 'Retângulo']].forEach(([ic, n], i) => { const on = !T.isLoose() && T.boxed() === !!i, b = F.btn(ic, n, () => { if (on && T.tool === 'mao') return T.free(); cfg('tesoura').box = !!i; if (T.isLoose()) return T.pick('mao'); save(); F.emit('tool'); drawBar(); }, on ? 'on' : ''); b.setAttribute('aria-pressed', on); w.append(b); }); return w; };
  const fontBtn = c => { F.text.load(c.f); return el('button', { type: 'button', class: 'pst', 'data-keep': '', title: 'Escolher fonte', style: `font:500 18px ${F.text.css({ f: c.f }, 18).split('px ')[1]}`, onclick: e => { const b = e.currentTarget; pop?.dataset.k === 'texto' ? T.closePop() : T.props('texto', b); } }, (F.text.fonts[c.f] || F.text.fonts.inter)[0]); };
  /* no celular os modos viram um botão só, com menu: assim a barra cabe em qualquer tela */
  const modeBtn = (d, c) => el('button', { type: 'button', class: 'pst md', 'data-keep': '', 'aria-haspopup': 'menu', 'aria-label': 'Modo: ' + d.pontas[c.tip || 0], onclick: e => { if (pop?.dataset.k === 'modo') return T.closePop(); T.openPop('modo', e.currentTarget, ...d.pontas.map((n, i) => el('button', { type: 'button', class: 'mi' + (i === (c.tip || 0) ? ' cur' : ''), 'aria-pressed': i === (c.tip || 0), onclick: () => { T.closePop(); c.tip = i; save(); F.emit('tool'); drawBar(); } }, el('span', null, n), i === (c.tip || 0) ? el('i', { html: ico('check', 17) }) : ''))); } }, el('span', null, d.pontas[c.tip || 0]), el('i', { html: ico('down', 13) }));
  /* ajustes rápidos: quatro espessuras (ou modo) e acesso às propriedades completas */
  const drawBar = () => {
    if (!bar) return; const id = T.tool, d = tools[id], c = cfg(id), on = !!T.bar || id === 'mao', modes = !B.all[id] && d.pontas; bar.classList.toggle('on', on); bar.inert = !on; if (!on) return; if (id === 'mao') return bar.replaceChildren(...(small() && F.edit?.hasClip() ? [] : [el('span', { class: 'frh' }, T.isLoose() ? small() ? 'Deslize as folhas' : 'Deslize para virar as folhas' : small() ? 'Toque ou circule' : 'Toque em um objeto ou circule vários')]), ...(F.edit?.hasClip() ? [el('button', { type: 'button', class: 'pst', html: ico('paste', 18), onclick: () => F.edit.paste() }, 'Colar')] : []), area(), (() => { const on = !!F.edit?.page?.hold, b = F.btn(on ? 'lock' : 'unlock', on ? 'Desbloquear página' : 'Bloquear página', () => F.app.hold(), on ? 'act' : ''); b.setAttribute('aria-pressed', on); return b; })(), F.btn('pen', 'Voltar a desenhar', () => T.pick(T.last && T.last !== 'mao' ? T.last : 'tinteiro'))); const kids = [];
    if (modes && (land() || small() && id !== 'tesoura' && id !== 'balde')) kids.push(modeBtn(d, c)); else if (modes) kids.push(T.chips(d.pontas, c.tip, i => { c.tip = i; save(); F.emit('tool'); drawBar(); })); if (id === 'tesoura') kids.push(area());
    if (d.tam && !(id === 'borracha' && c.tip === 2)) { const [a, z] = d.tam, m = d.tam[2], ps = [clamp(m * .42, a, z), clamp(m * .7, a, z), m, clamp(m * 1.9, a, z)].map(U.r2), near = ps.reduce((q, v, i) => Math.abs(Math.log(v / c.size)) < Math.abs(Math.log(ps[q] / c.size)) ? i : q, 0); if (id === 'texto') kids.push(fontBtn(c)); kids.push(el('div', { class: 'dots', role: 'group', 'aria-label': id === 'texto' ? 'Tamanho' : 'Espessura' }, ps.map((v, i) => el('button', { type: 'button', class: i === near ? 'on' : '', 'aria-label': 'Espessura ' + v, 'aria-pressed': i === near, title: 'Espessura ' + String(v).replace('.', ','), onclick: () => { c.size = v; save(); F.emit('tool'); drawBar(); } }, el('i', { style: `width:${[6, 10, 15, 21][i]}px;height:${[6, 10, 15, 21][i]}px` }))))); }
    if (land() && B.all[id] && d.pontas) kids.push(modeBtn(d, c)); else if (wide() && B.all[id] && d.pontas) kids.push(T.chips(d.pontas, c.tip, i => { c.tip = i; save(); F.emit('tool'); drawBar(); }));
    if (d.suave) { const b = F.btn('calm', c.sm ? 'Escrita suave ligada' : 'Escrita suave', () => { c.sm = !c.sm; save(); F.emit('tool'); drawBar(); F.toast(c.sm ? 'Escrita suave ligada.' : 'Escrita suave desligada.'); }, c.sm ? 'act' : ''); b.setAttribute('aria-pressed', !!c.sm); kids.push(b); }
    if (id !== 'tesoura' && id !== 'texto') kids.push(F.btn('tune', 'Todos os ajustes', e => { const b = e.currentTarget; pop?.dataset.k === id ? T.closePop() : T.props(id, b); })); const last = kids[kids.length - 1]; last.dataset && (last.dataset.keep = ''); bar.replaceChildren(...kids);
  };

  /* ---------- painel com todos os instrumentos, cada um ao lado do traço que faz ---------- */
  const card = (id, w) => {
    const d = B.all[id], on = id === T.tool || (id === 'regua' && T.ruler), b = el('button', { type: 'button', class: 'cd' + (on ? ' on' : '') + (d ? '' : ' tool'), 'aria-label': tools[id].nome, 'aria-pressed': on, onclick: () => { T.closeSheet(); run(id); } });
    if (d) { const c = id === 'marcatexto' ? T.colorOf(id) : d.cor, k = 2, cv = F.cv(w * k, 96 * k), z = { grafite: 7, cor: 9, cera: 16, esfero: 3, fina: 3.5, tinteiro: 13, caligrafia: 15, marcador: 18, marcatexto: 20, pincel: 22, aquarela: 34, pintura: 26 }[id] || Math.min(24, d.tam[2]), p = [], L = w - 112; for (let j = 0; j <= 40; j++) { const t = j / 40; p.push(24 + t * (L - 14), 44 + Math.sin(t * 7.2) * 13, .3 + .5 * Math.sin(t * 3.14)); }
      B.render({ tool: id, size: z, tip: 0, ...d.def, seed: 4, subs: [{ c, p }] }, cv.getContext('2d'), { x: 0, y: 0, s: k, w: cv.width, h: cv.height }); cv.style.cssText = `width:${w}px;height:96px;opacity:${d.alfa}`; b.append(cv); const s = el('span', { class: 'ar', html: art(id, 42), style: `--k:${c};left:${p[p.length - 3] - 17}px;top:${p[p.length - 2] + 10}px` }); b.append(s); }
    else b.append(el('span', { class: 'ar st', html: art(id, id === 'imagem' || id === 'papel' ? 66 : 50) }));
    b.append(el('b', null, { grafite: 'Grafite', esfero: 'Esferográfica', fina: 'Ponta fina', tinteiro: 'Tinteiro', caligrafia: 'Caligrafia', pintura: 'Pintura' }[id] || tools[id].nome)); if (on) b.append(el('em', { html: ico('check', 15) })); return b;
  };
  T.sheet = (k = 0) => {
    T.closePop(); if (sheet) return T.closeSheet(); const w = Math.min(innerWidth, 900), cols = innerWidth < 700 ? 2 : 4, cw = Math.floor((w - (cols === 2 ? 40 : 56) - 14 * (cols - 1)) / cols), body = el('div', { class: 'cards', style: `grid-template-columns:repeat(${cols},minmax(0,1fr))` }), seg = el('div', { class: 'seg', role: 'tablist' }), grab = el('div', { class: 'grab' }), box = el('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Instrumentos' }, grab, el('div', { class: 'shh' }, el('h2', null, 'Instrumentos'), F.btn('x', 'Fechar', () => T.closeSheet(), 'fx')), seg, body);
    const show = i => { [...seg.children].forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-selected', i === j); }); const l = i ? T.kinds[i - 1][1] : T.kinds.flatMap(x => x[1]); body.replaceChildren(...l.map(id => card(id, cw))); body.scrollTop = 0; }; ['Todos', ...T.kinds.map(x => x[0])].forEach((n, i) => seg.append(el('button', { type: 'button', role: 'tab', onclick: () => show(i) }, n)));
    sheet = el('div', { class: 'scrim' }, box); sheet.addEventListener('pointerdown', e => { if (e.target === sheet) T.closeSheet(); }); document.body.append(sheet); show(k); F.dragClose(grab, box, T.closeSheet); requestAnimationFrame(() => sheet?.classList.add('in'));
  };
  T.closeSheet = () => { if (!sheet) return false; const s = sheet; sheet = null; s.classList.remove('in'); setTimeout(() => s.remove(), 320); return true; };

  /* ---------- balão contextual ---------- */
  T.closePop = () => { if (!pop) return; const p = pop; pop = null; p.classList.remove('in'); setTimeout(() => p.remove(), 160); };
  T.openPop = (key, anchor, ...body) => {
    T.closePop(); pop = el('div', { class: 'pop' + (/cores|papel/.test(key) ? ' wide' : /^(vm|ex|mm|pm|sm|hm|lm|lp)$/.test(key) ? ' mn' : ''), 'data-k': key, role: 'dialog' }, ...body); document.body.append(pop); const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, x = clamp(r.left + r.width / 2 - w / 2, 10, innerWidth - w - 10); pop.style.left = x + 'px'; if (r.top > innerHeight / 2) { pop.style.bottom = innerHeight - r.top + 12 + 'px'; pop.style.maxHeight = r.top - 24 + 'px'; pop.style.transformOrigin = `${r.left + r.width / 2 - x}px 100%`; } else { pop.style.top = r.bottom + 10 + 'px'; pop.style.maxHeight = innerHeight - r.bottom - 24 + 'px'; pop.style.transformOrigin = `${r.left + r.width / 2 - x}px 0`; } requestAnimationFrame(() => pop?.classList.add('in')); return pop;
  };
  addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && !e.target.closest?.('[data-keep]')) T.closePop(); }, true);

  const slider = (name, v, on, fmt, bg) => { const o = el('output', null, fmt(v)), i = el('input', { type: 'range', min: '0', max: '1', step: '0.005', 'aria-label': name }); i.value = v; const pt = () => i.style.setProperty('--v', i.value * 100 + '%'); if (bg) i.style.setProperty('--bg', bg), i.classList.add('hue'); pt(); i.oninput = () => { o.textContent = fmt(+i.value); pt(); on(+i.value); }; i.onchange = () => { save(); F.emit('tool'); T.paint(); }; const r = el('label', { class: 'sl' }, el('span', null, name), i, o); r.inp = i; r.out = o; r.pt = pt; return r; };
  T.slider = slider; const pct = v => Math.round(v * 100) + '%';
  T.chips = (list, cur, on) => { const w = el('div', { class: 'chips', role: 'group' }); list.forEach((n, i) => w.append(el('button', { type: 'button', class: i === cur ? 'on' : '', 'aria-pressed': i === cur, onclick: e => { [...w.children].forEach(k => { k.classList.toggle('on', k === e.currentTarget); k.setAttribute('aria-pressed', k === e.currentTarget); }); on(i); } }, n))); return w; };
  T.props = (id, b) => {
    const d = tools[id], c = cfg(id), pv = el('canvas', { class: 'pv', width: '560', height: '150' }), draw = () => preview(pv, id), ch = (k, f = v => v) => v => { c[k] = f(v); draw(); }, body = [el('h3', null, d.nome)];
    if (B.all[id]) body.push(pv);
    if (d.tam && !(id === 'borracha' && c.tip === 2)) { const [a, z] = d.tam, e = v => a * Math.pow(z / a, v); body.push(slider(id === 'texto' ? 'Tamanho' : 'Espessura', Math.log(c.size / a) / Math.log(z / a), ch('size', v => U.r2(e(v))), v => (e(v) < 10 ? e(v).toFixed(1).replace('.', ',') : Math.round(e(v))))); }
    if (d.def.int != null && !(id === 'borracha')) body.push(slider(d.intNome || 'Intensidade', c.int, ch('int'), pct)); if (id === 'borracha' && c.tip === 1) body.push(slider('Força', c.int, ch('int', v => Math.max(.08, v)), pct)); if (d.def.tex != null && id !== 'fina') body.push(slider('Textura', c.tex, ch('tex'), pct));
    if (d.pontas) body.push(el('p', { class: 'cap' }, id === 'borracha' || id === 'balde' || id === 'tesoura' || id === 'mistura' ? 'Modo' : id === 'formas' ? 'Forma' : 'Ponta'), T.chips(d.pontas, c.tip, i => { c.tip = i; save(); F.emit('tool'); if (id === 'borracha') return T.props(id, b); draw(); }));
    if (id === 'texto') body.push(el('p', { class: 'cap' }, 'Fonte'), el('div', { class: 'fnts' }, F.text.order.map(f => { F.text.load(f); return el('button', { type: 'button', class: f === c.f ? 'on' : '', 'aria-pressed': f === c.f, style: `font-family:${F.text.css({ f }, 18).split('px ')[1]}`, onclick: () => { c.f = f; save(); T.closePop(); drawBar(); } }, F.text.fonts[f][0]); })));
    if (d.suave) {
      const o = () => F.smooth.opts(c), set = (k, v) => { c.sf = { ...o(), [k]: v }; draw(); }, sl = (n, k) => slider(n, o()[k], v => set(k, U.r2(v)), pct), tg = (n, k) => el('label', { class: 'tg' }, el('input', { type: 'checkbox', checked: o()[k], onchange: e => { set(k, e.target.checked); save(); F.emit('tool'); } }), n);
      const box = el('div', { style: 'margin-top:8px' }, sl('Suavidade', 'k'), sl('Detalhes', 'det'), sl('Precisão', 'prec'), sl('Cantos', 'cant'), el('p', { class: 'hint', style: 'margin:6px 0 0' }, 'Detalhes protege o que é pequeno. Precisão segue mais de perto a sua mão. Cantos arredonda as quinas.'), tg('Suavizar enquanto desenha', 'live'), tg('Ligar traços que se encontram', 'join')), see = () => { box.style.display = c.sm ? '' : 'none'; }; see();
      body.push(el('label', { class: 'tg' }, el('input', { type: 'checkbox', checked: !!c.sm, onchange: e => { c.sm = e.target.checked; see(); save(); F.emit('tool'); draw(); drawBar(); } }), 'Escrita suave'), box, el('button', { type: 'button', class: 'tb', onclick: () => { T.closePop(); F.edit.refineLast(); } }, 'Suavizar o último traço'));
    }
    if (B.all[id]) body.push(el('label', { class: 'tg' }, el('input', { type: 'checkbox', checked: T.press, onchange: e => { T.press = e.target.checked; save(); } }), 'Usar a pressão da caneta'));
    if (id === 'borracha') body.push(el('p', { class: 'cap' }, 'Lupa ao apagar com o dedo'), T.chips(['Ligada', 'Desligada'], +(c.lupa === false), i => { c.lupa = !i; save(); }));
    if (id === 'tesoura') body.push(el('p', { class: 'cap' }, 'Formato'), T.chips(['Contorno livre', 'Retângulo'], +T.boxed(), i => { c.box = !!i; save(); F.emit('tool'); drawBar(); }), el('button', { type: 'button', class: 'tb', onclick: () => { T.closePop(); F.emit('paste'); } }, 'Colar')); if (id === 'formas') body.push(el('p', { class: 'hint' }, 'Com qualquer instrumento: desenhe e segure parado no fim do traço para corrigir a forma.'));
    T.openPop(id, b, ...body); draw();
  };
  const preview = (cv, id) => { if (!B.all[id]) return; const g = cv.getContext('2d'), c = cfg(id), d = B.all[id], S = cv.width / 280, k = Math.min(1, 40 / c.size), w = F.cv(cv.width, cv.height), p = []; for (let i = 0; i <= 50; i++) { const t = i / 50; p.push((26 + t * 228) / k, (37 + Math.sin(t * 6.6) * 17) / k, .15 + .75 * Math.sin(t * Math.PI)); } const calm = d.suave && c.sm, hand = [];
    if (calm) { const r = U.rng(11), n = 150; let a = 0, b = 0; for (let i = 0; i <= n; i++) { const t = i / n; a = a * .55 + (r() - .5) * 2.6; b = b * .55 + (r() - .5) * 2.6; hand.push((22 + t * 236 + a) / k, (t < .62 ? 37 + Math.sin(t * 10.1) * 19 : t < .8 ? 37 - (t - .62) * 116 + 0 : 16 + (t - .8) * 190) / k + b / k, .5); } p.splice(0, p.length, ...F.smooth.run(hand, k, F.smooth.opts(c), { loop: false }).p); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#f7f5f1'; g.fillRect(0, 0, cv.width, cv.height); B.render({ t: 'stroke', tool: id, ...c, op: 1, seed: 5, subs: [{ c: T.colorOf(id), p }] }, w.getContext('2d'), { x: 0, y: 0, s: S * k, w: w.width, h: w.height }); if (calm) { g.setTransform(S * k, 0, 0, S * k, 0, 0); g.strokeStyle = '#b9b4ab'; g.lineWidth = 1.1 / k; g.beginPath(); for (let i = 0; i < hand.length; i += 3) g.lineTo(hand[i], hand[i + 1] + 9 / k); g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0); } g.globalAlpha = c.op * d.alfa; g.drawImage(w, 0, 0); };

  /* ---------- cores ---------- */
  T.pals = [
    { n: 'Tinta e papel', c: ['#1f2a44', '#d9553f', '#e9a93a', '#5f8f6e', '#7fb3c4', '#8f8b92', '#ffffff'] }, { n: 'Jardim', c: ['#17352f', '#2f6b52', '#8fb573', '#e3d38a', '#e58a6c', '#a5333f', '#f6ede0'] },
    { n: 'Fim de tarde', c: ['#2b2350', '#5b4b8a', '#a35a8a', '#e0705f', '#f2a65a', '#f7d08a', '#fbeee2'] }, { n: 'Pele e terra', c: ['#2d1c18', '#5c3427', '#8d5a3c', '#b98058', '#d9a77f', '#efcfb0', '#a2543f'] },
    { n: 'Praia', c: ['#103b52', '#1f7a8c', '#6cc0bd', '#c9e4d8', '#f4e2bd', '#e8a26b', '#d2584a'] }, { n: 'Cinzas', c: ['#141418', '#36363d', '#5d5d66', '#8a8a93', '#b5b5bc', '#dcdce0', '#ffffff'] }
  ];
  T.colors = anchor => {
    if (pop?.dataset.k === 'cores') return T.closePop(); let [h, s, v] = C.hsv(T.colorOf(T.tool)); const now = () => C.fromHsv(h, s, v), start = now();
    const sv = el('div', { class: 'sv', tabindex: '0', role: 'slider', 'aria-label': 'Saturação e brilho', 'aria-valuetext': '' }, el('i')), hex = el('input', { class: 'hex', type: 'text', maxlength: '7', spellcheck: 'false', 'aria-label': 'Código hexadecimal' }), chip = el('span', { class: 'chipc' }), mix = el('div', { class: 'mix', role: 'group', 'aria-label': 'Mistura entre a cor anterior e a atual' }), rec = el('div', { class: 'recs' }), pals = el('div', { class: 'pals' });
    const sH = slider('Matiz', h / 360, x => { h = Math.min(359.9, x * 360); upd(); }, x => Math.round(x * 360) + '°', 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'), sS = slider('Saturação', s, x => { s = x; upd(); }, pct, 'x'), sV = slider('Brilho', v, x => { v = x; upd(); }, pct, 'x');
    const upd = (silent) => { const c = now(); sv.style.setProperty('--h', `hsl(${h} 100% 50%)`); sv.firstChild.style.left = s * 100 + '%'; sv.firstChild.style.top = (1 - v) * 100 + '%'; sv.firstChild.style.background = c; sv.setAttribute('aria-valuetext', c); hex.value = c; chip.style.background = c; for (const [k, x] of [[sH, h / 360], [sS, s], [sV, v]]) { k.inp.value = x; k.pt(); } sH.out.textContent = Math.round(h) + '°'; sS.out.textContent = pct(s); sV.out.textContent = pct(v); sS.inp.style.setProperty('--bg', `linear-gradient(90deg,${C.fromHsv(h, 0, v)},${C.fromHsv(h, 1, v)})`); sV.inp.style.setProperty('--bg', `linear-gradient(90deg,#000,${C.fromHsv(h, s, 1)})`); mix.replaceChildren(...Array.from({ length: 9 }, (_, i) => { const m = C.pig(T.prev, c, i / 8); return el('button', { type: 'button', style: `background:${m}`, 'aria-label': 'Mistura ' + m, title: m, onclick: () => take(m) }); })); if (!silent) live(c); };
    const live = c => { if (T.tool === 'marcatexto') cfg('marcatexto').c = c; else T.color = c; root.style.setProperty('--k', T.color); }, done = () => { const c = now(); if (c !== start && T.color === c) T.prev = start; T.use(c); drawRec(); };
    const take = c => { [h, s, v] = C.hsv(c); T.use(c); upd(true); drawRec(); };
    const mv = e => { const r = sv.getBoundingClientRect(); s = clamp((e.clientX - r.left) / r.width, 0, 1); v = 1 - clamp((e.clientY - r.top) / r.height, 0, 1); upd(); }; sv.onpointerdown = e => { sv.setPointerCapture(e.pointerId); mv(e); sv.onpointermove = mv; }; sv.onpointerup = () => { sv.onpointermove = null; done(); }; sv.onkeydown = e => { const k = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); s = clamp(s + k[0], 0, 1); v = clamp(v + k[1], 0, 1); upd(); } }; for (const k of [sH, sS, sV]) k.inp.onchange = done; hex.onchange = () => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.value.trim()); m ? take(C.hex(...C.rgb(m[1]))) : (hex.value = now()); };
    const drawRec = () => rec.replaceChildren(...T.recents.slice(0, 12).map(c => el('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'Cor recente ' + c, onclick: () => take(c) })));
    const drawPals = () => pals.replaceChildren(...T.pals.map((p, i) => {
      const nm = el('input', { class: 'pn', type: 'text', maxlength: '28', 'aria-label': 'Nome da paleta', onchange: e => { p.n = e.target.value.trim() || 'Paleta'; e.target.value = p.n; save(); } }); nm.value = p.n;
      return el('div', { class: 'pal' + (i === T.pal ? ' on' : '') }, el('div', { class: 'ph' }, nm, el('button', { type: 'button', class: 'mini', title: 'Usar na bandeja', 'aria-label': 'Usar paleta ' + p.n + ' na bandeja', 'aria-pressed': i === T.pal, html: ico('check', 15), onclick: () => { T.pal = i; save(); T.paint(); drawPals(); } }), el('button', { type: 'button', class: 'mini', title: 'Excluir paleta', 'aria-label': 'Excluir paleta ' + p.n, html: ico('trash', 15), onclick: () => { if (T.pals.length < 2) return F.toast('Mantenha ao menos uma paleta.'); const x = T.pals.splice(i, 1)[0], o = T.pal; T.pal = clamp(T.pal > i ? T.pal - 1 : T.pal, 0, T.pals.length - 1); save(); T.paint(); drawPals(); F.toast('Paleta excluída.', 'Desfazer', () => { T.pals.splice(i, 0, x); T.pal = o; save(); T.paint(); if (pals.isConnected) drawPals(); }); } })),
        el('div', { class: 'pc' }, p.c.map((c, j) => el('span', { class: 'pw' }, el('button', { type: 'button', class: 'dot', style: `--c:${c}`, 'aria-label': 'Cor ' + c, onclick: () => take(c) }), el('button', { type: 'button', class: 'rm', 'aria-label': 'Remover ' + c + ' da paleta', onclick: () => { p.c.splice(j, 1); save(); T.paint(); drawPals(); } }, '×'))), p.c.length < 10 && el('button', { type: 'button', class: 'dot add', title: 'Guardar a cor atual aqui', 'aria-label': 'Guardar a cor atual nesta paleta', html: ico('plus', 13), onclick: () => { const c = now(); if (!p.c.includes(c)) p.c.push(c); save(); T.paint(); drawPals(); } })));
    }));
    T.openPop('cores', anchor, el('div', { class: 'c1' }, sv, el('div', { class: 'c2' }, el('div', { class: 'hx' }, chip, hex, el('button', { type: 'button', class: 'mini', title: 'Conta-gotas (I)', 'aria-label': 'Conta-gotas', html: ico('pick', 18), onclick: () => { T.closePop(); F.emit('eyedrop'); } })), sH, sS, sV)), el('p', { class: 'cap' }, 'Misturar com a cor anterior'), mix, el('p', { class: 'cap' }, 'Recentes'), rec, el('div', { class: 'cap row' }, 'Paletas', el('button', { type: 'button', class: 'lk', onclick: () => { T.pals.unshift({ n: 'Nova paleta', c: [now()] }); T.pal = 0; save(); T.paint(); drawPals(); pals.querySelector('.pn')?.select(); } }, 'Criar paleta')), pals); upd(true); drawRec(); drawPals();
  };

  /* ---------- lembrar preferências ---------- */
  const save = T.save = F.debounce(() => F.db.kv('bandeja', { tool: T.tool, color: T.color, prev: T.prev, recents: T.recents, pal: T.pal, pals: T.pals, set: T.set, press: T.press, favs: T.favs, lru: T.lru, bar: T.bar }).catch(() => { }), 300);
  T.load = async () => { const s = await F.db.kv('bandeja'); if (s) { for (const k in s.set) if (!tools[k]) delete s.set[k]; Object.assign(T, s); if (!tools[T.tool]) T.tool = 'tinteiro'; if (!Array.isArray(T.favs) || T.favs.length !== 6 || T.favs.some(f => !tools[f])) T.favs = ['tinteiro', 'grafite', 'marcador', 'aquarela', 'pintura', FIX]; if (T.tool === 'mao') T.tool = T.favs[0]; if (!T.favs.includes(T.tool)) T.pick(T.tool); } if (!T.recents.length) T.recents = [T.color, T.prev]; };
})();
;
/* ===== js/join.js ===== */
/* Folha — pontas de um traço: puxar uma ponta, juntar as duas e abrir de novo.
   O desenho da mão fica como está: só o trecho perto da ponta acompanha o movimento.
   Traço fechado = sub.z pontos repetidos no fim, que cobrem a emenda. */
(() => {
  const F = window.Folha, U = F.u, J = F.join = {}, fade = t => t >= 1 ? 0 : (Math.cos(Math.PI * Math.max(0, t)) + 1) / 2, H = Math.hypot;
  J.core = u => u.z ? u.p.slice(0, u.p.length - u.z * 3) : [...u.p];
  const along = p => { const d = [0]; for (let i = 3; i < p.length; i += 3) d.push(d[d.length - 1] + H(p[i] - p[i - 3], p[i + 1] - p[i - 2])); return d; };
  J.len = p => along(p).at(-1);
  J.can = u => u.p.length >= 12;
  const flipP = p => { const o = []; for (let i = p.length - 3; i >= 0; i -= 3) o.push(p[i], p[i + 1], p[i + 2]); return o; }, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  /* direção em que a mão ia ao chegar na ponta final, já contando a curva do traço */
  const aim = (p, size) => { const d = along(p), L = d.at(-1), w = Math.min(L * .16, Math.max(size, L * .05)), at = t => { let i = d.length - 1; while (i > 1 && d[i - 1] > t) i--; const f = (t - d[i - 1]) / (d[i] - d[i - 1] || 1), j = i * 3; return [p[j - 3] + (p[j] - p[j - 3]) * f, p[j - 2] + (p[j + 1] - p[j - 2]) * f]; }, a = at(L - 2 * w), b = at(L - w), c = at(L), u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]), t = turn(u, v); const r = v + (Math.abs(t) < .9 ? t / 2 : 0); aim.k = Math.abs(t) / w; return r; };
  /* continua o traço pela própria curva até q (dir = direção de chegada); null se q não estiver à frente */
  const reach = (p, q, size, dir, lim = 1.25) => {
    const e = p.length - 3, dx = q[0] - p[e], dy = q[1] - p[e + 1], g = H(dx, dy), ch = Math.atan2(dy, dx), a = aim(p, size), s = turn(ch, a); if (g < 1e-3 || Math.abs(s) > lim) return null; const r = dir == null ? -s * .6 : turn(ch, dir); if (Math.abs(r) > lim) return null;
    const h = t => g * 2 / 3 / (1 + Math.cos(t)), h0 = h(s), h1 = h(r), x1 = p[e] + Math.cos(a) * h0, y1 = p[e + 1] + Math.sin(a) * h0, x2 = q[0] - Math.cos(ch + r) * h1, y2 = q[1] - Math.sin(ch + r) * h1, n = Math.max(4, Math.min(90, Math.ceil(g / Math.max(3, along(p).at(-1) / (p.length / 3))))), o = [...p], pr = q[2] ?? p[e + 2];
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; o.push(A * p[e] + B * x1 + C * x2 + D * q[0], A * p[e + 1] + B * y1 + C * y2 + D * q[1], p[e + 2] + (pr - p[e + 2]) * t); } return o;
  };
  /* leva a ponta (0 = começo, 1 = fim) até q: para a frente, o traço continua; para os lados ou para trás, o trecho final acompanha */
  J.pull = (p, end, q, size) => { const s = end ? p : flipP(p), o = reach(s, q, size); return o ? end ? o : flipP(o) : bend(p, end, q); };
  const bend = (p, end, q) => {
    const d = along(p), L = d.at(-1) || 1, n = d.length, k = end ? (n - 1) * 3 : 0, dx = q[0] - p[k], dy = q[1] - p[k + 1], R = Math.min(L * .9, Math.max(H(dx, dy) * 3.5, L * .18)), o = [...p];
    for (let i = 0; i < n; i++) { const w = fade((end ? L - d[i] : d[i]) / R); if (w) { o[i * 3] += dx * w; o[i * 3 + 1] += dy * w; } } return o;
  };
  /* as pontas passaram uma da outra: corta as sobras no cruzamento */
  const trim = p => {
    const d = along(p), L = d.at(-1), n = d.length; let best = null;
    for (let i = 0; i < n - 1 && d[i] < L * .22; i++) for (let j = n - 2; j > i + 2 && L - d[j + 1] < L * .22; j--) {
      const a = i * 3, b = j * 3, rx = p[a + 3] - p[a], ry = p[a + 4] - p[a + 1], sx = p[b + 3] - p[b], sy = p[b + 4] - p[b + 1], z = rx * sy - ry * sx; if (!z) continue;
      const qx = p[b] - p[a], qy = p[b + 1] - p[a + 1], t = (qx * sy - qy * sx) / z, u = (qx * ry - qy * rx) / z; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const c = d[i] + L - d[j]; if (!best || c < best.c) best = { c, i, j, x: p[a] + rx * t, y: p[a + 1] + ry * t };
    }
    return best && [best.x, best.y, p[best.i * 3 + 2], ...p.slice(best.i * 3 + 3, best.j * 3 + 3), best.x, best.y, p[best.j * 3 + 2]];
  };
  /* liga o fim ao começo sem mexer no resto: canto vivo, curva contínua, curva depois de tirar a sobra, ou reta */
  const link = (p, both, end, size) => {
    const L = J.len(p), back = q => { const a = aim(flipP(q), size) + Math.PI; return [a, aim.k]; }, line = (o, x, y, pr) => { const e = o.length - 3, a = [o[e], o[e + 1], o[e + 2]], n = Math.max(2, Math.min(90, Math.ceil(H(x - a[0], y - a[1]) / Math.max(3, L / (p.length / 3))))); for (let i = 1; i <= n; i++) o.push(a[0] + (x - a[0]) * i / n, a[1] + (y - a[1]) * i / n, a[2] + (pr - a[2]) * i / n); return o; };
    const e = p.length - 3, g = H(p[0] - p[e], p[1] - p[e + 1]); if (g < 1e-3) return null; const [r, k0] = back(p), a = aim(p, size), k = Math.max(k0, aim.k), t = Math.abs(turn(a, r));
    if (t > .9 && t > k * g * 2 + .5) { const z = Math.sin(r - a), dx = p[0] - p[e], dy = p[1] - p[e + 1], u = (dx * Math.sin(r) - dy * Math.cos(r)) / z, v = (dx * Math.sin(a) - dy * Math.cos(a)) / -z; if (u > 0 && v > 0 && u + v < g * 2.2) return line(line([...p], p[e] + Math.cos(a) * u, p[e + 1] + Math.sin(a) * u, p[e + 2]), p[0], p[1], p[2]); }
    const o = reach(p, p, size, r); if (o) return o;
    if (g < L * .2 && t < .95) { const d = along(p), n = d.length; for (const lim of [.2, .45]) for (let f = .02; f < .27; f += .015) { let i = 0, j = n - 1; if (both || end) while (j > 4 && L - d[j] < L * f) j--; if (both || !end) while (i < j - 4 && d[i] < L * f) i++; const q = p.slice(i * 3, j * 3 + 3), c = reach(q, q, size, back(q)[0], lim); if (c) return c; } }
    return g > L * .16 ? line([...p], p[0], p[1], p[2]) : null;
  };
  /* junta as pontas; cover = quanto a emenda se sobrepõe; both = as duas andam até o meio */
  J.close = (p, cover, both, end, size) => {
    const cut = both && trim(p); let o = cut || [...p]; const e = o.length - 3; const br = cut ? null : link(o, both, end, size); if (br) o = br; else if (!cut) { if (both) { const m = [(o[0] + o[e]) / 2, (o[1] + o[e + 1]) / 2]; o = bend(bend(o, 0, m), 1, m); } else o = end ? bend(o, 1, [o[0], o[1]]) : bend(o, 0, [o[e], o[e + 1]]); }
    o[o.length - 3] = o[0]; o[o.length - 2] = o[1]; let d = along(o), n = d.length, L = d.at(-1), w = Math.min(L * .09, Math.max(cover, L * .04)), m = 0; for (let i = 0; i < n; i++) m += o[i * 3 + 2] / n;
    /* a emenda segue a curva, a não ser que ali exista um canto de propósito (coração, estrela) */
    const at = t => { let i = 1; while (i < n - 1 && d[i] < t) i++; return [o[i * 3], o[i * 3 + 1]]; }, a = at(w), b = at(L - w), c = [o[0], o[1]], cos = ((c[0] - b[0]) * (a[0] - c[0]) + (c[1] - b[1]) * (a[1] - c[1])) / ((H(c[0] - b[0], c[1] - b[1]) * H(a[0] - c[0], a[1] - c[1])) || 1);
    if (!br && cos > .55 && n > 8) for (let r = 0; r < 14; r++) { const s = [...o]; for (let i = 0; i < n - 1; i++) { const f = fade(Math.min(d[i], L - d[i]) / w); if (!f) continue; const h = (i ? i - 1 : n - 2) * 3, k = (i + 1) * 3, j = i * 3, da = H(s[j] - s[h], s[j + 1] - s[h + 1]), db = H(s[k] - s[j], s[k + 1] - s[j + 1]), z = da + db || 1; for (const x of [0, 1]) o[j + x] += ((s[h + x] * db + s[k + x] * da) / z - s[j + x]) * f * .5; } o[(n - 1) * 3] = o[0]; o[(n - 1) * 3 + 1] = o[1]; }
    d = along(o); L = d.at(-1); for (let i = 0; i < n; i++) { const f = fade(Math.min(d[i], L - d[i]) / w); o[i * 3 + 2] += (m - o[i * 3 + 2]) * f; }
    let z = 0; const lim = Math.min(cover, L * .25); for (let i = 1; i < n - 1 && (z < 1 || d[i] <= lim); i++) { o.push(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); z++; }
    return { p: o.map(U.r2), z };
  };
})();
;
/* ===== js/align.js ===== */
/* Folha — alinhamento: guias com ímã ao mover e redimensionar, e as contas do menu Alinhar.
   A página aberta são duas folhas lado a lado: meio da página em PW/2, meio de cada folha em PW/4 e 3·PW/4. */
(() => {
  const F = window.Folha, A = F.align = {}, PW = 1600, PH = 1200;
  A.areas = { pg: { x: 0, y: 0, w: PW, h: PH }, fe: { x: 0, y: 0, w: PW / 2, h: PH }, fd: { x: PW / 2, y: 0, w: PW / 2, h: PH } };
  const LX = [{ v: PW / 2, t: 'Meio da página', p: 1 }, { v: PW / 4, t: 'Meio da folha esquerda', p: 1, c: 1 }, { v: PW * .75, t: 'Meio da folha direita', p: 1, c: 1 }, { v: 0 }, { v: PW }], LY = [{ v: PH / 2, t: 'Meio da página', p: 1 }, { v: 0 }, { v: PH }];
  A.prep = others => { const o = others.filter(b => b.w > 1 && b.h > 1 && !(b.w > PW * .95 && b.h > PH * .95)).slice(0, 160); return { o, x: [...LX, ...o.flatMap(b => [{ v: b.x }, { v: b.x + b.w / 2 }, { v: b.x + b.w }])], y: [...LY, ...o.flatMap(b => [{ v: b.y }, { v: b.y + b.h / 2 }, { v: b.y + b.h }])] }; };
  const K = { x: ['x', 'w', 'y', 'h'], y: ['y', 'h', 'x', 'w'] };
  const line = (ax, l) => ({ l: ax === 'x' ? [l.v, 0, l.v, PH] : [0, l.v, PW, l.v], t: l.t, p: l.p, ax });
  /* linhas discretas que ficam à vista enquanto se move um objeto */
  A.base = () => [...LX.filter(l => l.p).map(l => ({ ...line('x', l), t: null, f: 1 })), ...LY.filter(l => l.p).map(l => ({ ...line('y', l), t: null, f: 1 }))];
  /* espaços iguais: entre dois vizinhos, ou repetindo a distância que dois objetos já têm */
  const gaps = (ax, b, S) => {
    const [p, s, q, r] = K[ax], O = S.o.filter(o => o[q] < b[q] + b[r] && o[q] + o[r] > b[q]).sort((m, n) => m[p] - n[p]), out = []; for (let i = 0; i < O.length - 1; i++) { const m = O[i], n = O[i + 1], e = m[p] + m[s], g = n[p] - e; if (g < 2) continue; if (g > b[s] + 2) { const v = e + (g - b[s]) / 2; out.push({ v, g: [[e, v], [v + b[s], n[p]]] }); } const f = n[p] + n[s]; out.push({ v: f + g, g: [[e, n[p]], [f, f + g]] }, { v: m[p] - g - b[s], g: [[m[p] - g, m[p]], [e, n[p]]] }); } return out;
  };
  A.move = (b0, dx, dy, t, S, lock) => {
    const d = { x: dx, y: dy }, g = [], hit = {}; for (const ax of ['x', 'y']) {
      if (lock === ax) continue; const [p, s] = K[ax], b = { x: b0.x + d.x, y: b0.y + d.y, w: b0.w, h: b0.h }; let best = t, h = null; for (const l of S[ax]) for (const o of l.c ? [.5] : [.5, 0, 1]) { const e = l.v - b[p] - b[s] * o; if (Math.abs(e) + (l.p ? -.6 : 0) < best - 1e-6) { best = Math.abs(e); h = { e, l }; } }
      for (const c of gaps(ax, b, S)) { const e = c.v - b[p]; if (Math.abs(e) < best - .4) { best = Math.abs(e); h = { e, c }; } } if (h) { d[ax] += h.e; hit[ax] = h; } }
    const b = { x: b0.x + d.x, y: b0.y + d.y, w: b0.w, h: b0.h }; for (const ax of ['x', 'y']) { const h = hit[ax]; if (!h) continue; if (h.l) g.push(line(ax, h.l)); else { const [, , q, r] = K[ax], m = b[q] + b[r] / 2; h.c.g.forEach((z, i) => g.push({ g: ax === 'x' ? [z[0], m, z[1], m] : [m, z[0], m, z[1]], ax, t: i ? null : 'Espaços iguais' })); } }
    return { dx: d.x, dy: d.y, g };
  };
  /* ao mudar o tamanho: encosta a borda numa linha ou iguala a medida de outro objeto. edge = borda atual, len = tamanho atual */
  A.size = (ax, edge, len, t, S) => { const [, s] = K[ax]; let best = null; const put = c => { if (Math.abs(c.d) < t && (!best || Math.abs(c.d) < Math.abs(best.d) - 1e-6)) best = c; }; for (const o of S.o) put({ d: o[s] - len, len: o[s], g: { b: o, t: ax === 'x' ? 'Mesma largura' : 'Mesma altura' } }); if (edge != null) for (const l of S[ax]) if (!l.c) put({ d: l.v - edge, edge: l.v, g: line(ax, l) }); return best; };
  /* menu Alinhar: b = caixas; devolve o deslocamento de cada uma */
  const MG = 48; A.to = (bs, k, area) => { const inner = area || bs.reduce((u, b) => { const x = Math.min(u.x, b.x), y = Math.min(u.y, b.y); return { x, y, w: Math.max(u.x + u.w, b.x + b.w) - x, h: Math.max(u.y + u.h, b.y + b.h) - y }; }), m = area ? MG : 0, one = b => ({ l: [inner.x + m - b.x, 0], c: [inner.x + inner.w / 2 - b.x - b.w / 2, 0], r: [inner.x + inner.w - m - b.x - b.w, 0], t: [0, inner.y + m - b.y], m: [0, inner.y + inner.h / 2 - b.y - b.h / 2], b: [0, inner.y + inner.h - m - b.y - b.h] }[k]); return bs.map(one); };
  A.spread = (bs, ax) => { const [p, s] = K[ax], o = bs.map((b, i) => ({ b, i })).sort((m, n) => m.b[p] + m.b[s] / 2 - n.b[p] - n.b[s] / 2), a = o[0].b[p], z = Math.max(...bs.map(b => b[p] + b[s])), g = (z - a - bs.reduce((t, b) => t + b[s], 0)) / (bs.length - 1), out = bs.map(() => [0, 0]); let at = a; for (const { b, i } of o) { out[i] = ax === 'x' ? [at - b.x, 0] : [0, at - b.y]; at += b[s] + g; } return out; };
})();
;
/* ===== js/text.js ===== */
/* Folha — texto: fontes, quebra de linha, desenho no papel e a tela de escrita.
   Item = { t:'text', txt, f, b, s, al, c, wr, fx, ln:[linhas], pe:[linhas que fecham parágrafo], w, h, m }. `s` é o corpo em unidades da página, `wr` a largura máxima em corpos
   e `fx` diz que a caixa tem exatamente essa largura. al: 0 esquerda, 1 centro, 2 direita, 3 justificado. */
(function () {
  const F = window.Folha, U = F.u, M = F.m, { el, btn } = F, { clamp } = U, X = F.text = {};
  /* id: nome, arquivo, tem negrito próprio, altura de linha, subida e descida da letra (em corpos) */
  X.fonts = {
    inter: ['Moderna', null, 1, 1.25, .97, .24], nunito: ['Redonda', 'nunito', 1, 1.3, 1.01, .35], lora: ['Livro', 'lora', 1, 1.3, 1.01, .27], playfair: ['Elegante', 'playfair-display', 1, 1.28, 1.08, .25],
    courier: ['Máquina', 'courier-prime', 1, 1.2, .78, .34], bebas: ['Cartaz', 'bebas-neue', 0, 1.08, .9, .3], caveat: ['Caderno', 'caveat', 1, 1.15, .96, .3], patrick: ['Letra de forma', 'patrick-hand', 0, 1.22, 1.04, .31],
    kalam: ['Rascunho', 'kalam', 1, 1.4, 1.06, .53], dancing: ['Cursiva', 'dancing-script', 1, 1.22, .92, .28], pacifico: ['Pincel', 'pacifico', 0, 1.6, 1.3, .45], marker: ['Marcador', 'permanent-marker', 0, 1.25, 1.11, .32], amatic: ['Fininha', 'amatic-sc', 1, 1.12, 1.02, .24],
    /* letra de caneta, como a de quem escreve à mão */
    carta: ['Carta', 'homemade-apple', 0, 1.72, 1.21, 0.84], bilhete: ['Bilhete', 'nothing-you-could-do', 0, 1.3, 0.94, 0.4], diario: ['Diário', 'la-belle-aurore', 0, 1.45, 1.05, 0.62], recado: ['Recado', 'zeyada', 0, 1.18, 0.84, 0.5], fina: ['Caneta fina', 'square-peg', 0, 1.08, 0.84, 0.41], esfero: ['Tinta', 'beth-ellen', 0, 1.5, 1.18, 0.44], anota: ['Anotação', 'mynerve', 0, 1.25, 0.9, 0.37], lembrete: ['Lembrete', 'reenie-beanie', 0, 1.06, 0.83, 0.25], assina: ['Assinatura', 'vujahday-script', 0, 1.2, 0.88, 0.37]
  };
  X.order = ['caveat', 'carta', 'bilhete', 'diario', 'recado', 'fina', 'esfero', 'anota', 'lembrete', 'assina', 'patrick', 'kalam', 'dancing', 'pacifico', 'marker', 'amatic', 'inter', 'nunito', 'lora', 'playfair', 'courier', 'bebas'];
  const def = id => X.fonts[id] || X.fonts.inter, fam = id => id === 'inter' || !X.fonts[id] ? 'Inter' : 'Folha ' + id, css = (it, s) => `${it.b ? 700 : 400} ${s}px "${fam(it.f)}",sans-serif`; X.css = css;
  const got = new Map(); X.load = (id, b) => {                       // cada fonte só é carregada quando usada
    const d = def(id), w = b && d[2] ? 700 : 400, k = fam(id) + w; if (got.has(k)) return got.get(k);
    const p = (d[1] ? new FontFace(fam(id), `url(vendor/fontes/${d[1]}-${w}.woff2)`, { weight: String(w) }).load().then(f => { document.fonts.add(f); }) : document.fonts.load(`${w} 20px Inter`)).catch(() => { got.delete(k); }); got.set(k, p); return p;
  };
  X.ready = items => Promise.all(items.filter(i => i.t === 'text').map(i => X.load(i.f, i.b)));

  /* ---------- disposição e desenho ---------- */
  let mg; X.layout = it => {
    mg ||= F.cv(4, 4).getContext('2d'); mg.font = css(it, 100); const W = t => mg.measureText(t).width / 100, max = (it.wr || 99) + 1e-4, ln = [], pe = [];
    for (const par of it.txt.replace(/\r/g, '').split('\n')) {
      let cur = ''; for (const tk of par.match(/\s+|\S+/g) || ['']) { if (W((cur + tk).trimEnd()) <= max) { cur += tk; continue; } if (cur.trim()) { ln.push(cur.trimEnd()); cur = ''; } if (!tk.trim()) continue; cur = tk; while (W(cur) > max && cur.length > 1) { let k = cur.length - 1; while (k > 1 && W(cur.slice(0, k)) > max) k--; ln.push(cur.slice(0, k)); cur = cur.slice(k); } } ln.push(cur.trimEnd()); pe.push(ln.length - 1);
    }
    const lh = def(it.f)[3]; return { ...it, ln, pe, w: U.r2(((it.fx || it.al === 3) && it.wr && it.wr < 90 ? it.wr : Math.max(.3, ...ln.map(W))) * it.s), h: U.r2(ln.length * lh * it.s) };
  };
  X.off = al => al === 3 ? 0 : (al || 0) / 2;                         // de que lado o texto cresce
  X.pad = it => it.s * .22;                                          // letras cursivas passam um pouco da própria caixa
  X.paint = (it, g) => { const d = def(it.f), lh = d[3] * it.s, y0 = (lh - (d[4] + d[5]) * it.s) / 2 + d[4] * it.s; g.font = css(it, it.s); g.fillStyle = it.c; g.textBaseline = 'alphabetic'; g.textAlign = ['left', 'center', 'right', 'left'][it.al || 0]; const x = it.w * X.off(it.al); it.ln.forEach((t, i) => {
    const y = i * lh + y0, ws = it.al === 3 && !it.pe?.includes(i) ? t.trim().split(/\s+/) : 0; if (!(ws.length > 1)) return g.fillText(t, x, y);
    const l = ws.map(k => g.measureText(k).width), gap = (it.w - l.reduce((a, b) => a + b, 0)) / (ws.length - 1); let at = 0; ws.forEach((k, j) => { g.fillText(k, at, y); at += l[j] + gap; }); }); };

  /* ---------- tela de escrita: o teclado do celular não cobre nada, porque tudo se ajusta à área visível ---------- */
  X.aligns = (get, set, keep = b => b) => { const w = el('div', { class: 'tal', role: 'group', 'aria-label': 'Alinhar texto' }, ...[['txL', 'à esquerda'], ['txC', 'ao centro'], ['txR', 'à direita'], ['txJ', 'justificado']].map(([ic, n], i) => keep(btn(ic, 'Texto ' + n, () => { set(i); w.look(); })))); w.look = () => [...w.children].forEach((b, i) => { b.classList.toggle('act', i === get()); b.setAttribute('aria-pressed', i === get()); }); w.look(); return w; };
  let cur = null; X.isOpen = () => !!cur; X.finish = () => cur?.done(true);
  X.open = (it, paper, done) => {                                    // it: { txt, f, b, al, c, wr? }; done(novo | null)
    if (cur) cur.done(true); const T = F.tray, st = { txt: '', f: 'caveat', b: 0, al: 0, ...it }, ta = el('textarea', { class: 'txa', rows: '1', spellcheck: 'false', placeholder: 'Escreva aqui', 'aria-label': 'Texto', autocapitalize: 'sentences' }); ta.value = st.txt;
    const mid = el('div', { class: 'txm' }, ta), strip = el('div', { class: 'txf', role: 'group', 'aria-label': 'Fonte' }), cols = el('div', { class: 'txc', role: 'group', 'aria-label': 'Cor do texto' });
    const keep = b => { b.addEventListener('pointerdown', e => e.preventDefault()); return b; };     // tocar nos botões não fecha o teclado
    const al = X.aligns(() => st.al, i => { st.al = i; look(); }, keep), bo = keep(el('button', { type: 'button', class: 'ib', 'aria-label': 'Negrito', title: 'Negrito', html: '<b style="font:800 19px Inter">N</b>', onclick: () => { st.b = st.b ? 0 : 1; look(); } }));
    const box = el('div', { id: 'txt', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Escrever texto', style: `--pp:${paper}` }, el('div', { class: 'txt' }, el('div', { class: 'gl' }, btn('x', 'Cancelar', () => cur.done(false))), el('div', { class: 'gl' }, al, bo), el('div', { class: 'gl fl' }, btn('check', 'Concluir', () => cur.done(true)))), mid, el('div', { class: 'txb' }, cols, strip));
    const size = () => { const a = mid.clientWidth - 32, big = innerWidth < 700 ? 30 : 38; st.px = st.wr ? Math.min(big, a / st.wr) : big; ta.style.width = (st.wr ? st.wr * st.px : a) + 'px'; }, grow = () => { ta.style.height = '0'; ta.style.height = Math.min(ta.scrollHeight, mid.clientHeight - 8) + 'px'; };
    const look = async () => { al.look(); bo.classList.toggle('act', !!st.b); bo.setAttribute('aria-pressed', !!st.b); for (const b of strip.children) { const on = b.dataset.f === st.f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } for (const b of cols.children) b.classList.toggle('on', b.title === st.c); size(); ta.style.color = st.c; ta.style.caretColor = st.c; ta.style.textAlign = ['left', 'center', 'right', 'justify'][st.al]; ta.style.font = css(st, st.px); ta.style.lineHeight = def(st.f)[3]; grow(); await X.load(st.f, st.b); grow(); };
    for (const id of X.order) { X.load(id); strip.append(keep(el('button', { type: 'button', 'data-f': id, title: X.fonts[id][0], style: `font-family:"${fam(id)}",sans-serif`, onclick: () => { st.f = id; look(); } }, X.fonts[id][0]))); }
    for (const c of [...new Set([st.c, ...(T.pals[T.pal] || T.pals[0]).c, ...T.recents])].slice(0, 14)) cols.append(keep(el('button', { type: 'button', class: 'cw', title: c, 'aria-label': 'Cor ' + c, style: `--c:${c}`, onclick: () => { st.c = c; look(); } })));
    const vv = window.visualViewport, fit = () => { if (vv) { box.style.top = vv.offsetTop + 'px'; box.style.height = vv.height + 'px'; } size(); grow(); };
    cur = { done: async ok => { if (!cur) return; const n = { ...st, txt: ta.value.replace(/\s+$/, ''), wr: st.wr || (ta.clientWidth - 28) / st.px }; cur = null; vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); ta.blur(); box.classList.remove('in'); setTimeout(() => box.remove(), 180); if (!ok) return done(null); await X.load(n.f, n.b); delete n.px; done(n); } };
    ta.addEventListener('input', grow); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); cur?.done(true); } }); mid.addEventListener('click', e => { if (e.target === mid) ta.value.trim() ? cur?.done(true) : ta.focus(); });
    F.$('.toast')?.remove(); document.body.append(box); look(); fit(); vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); requestAnimationFrame(() => box.classList.add('in')); strip.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
})();
;
/* ===== js/editor.js ===== */
/* Folha — editor: superfície de desenho, gestos, borracha, seleção, recorte, formas, régua, histórico e salvamento automático. */
(function () {
  const F = window.Folha, U = F.u, M = F.m, X = F.box, R = F.render, B = F.brush, T = F.tray, { el, $ } = F, { clamp } = U, PW = F.PW, PH = F.PH;
  const E = F.edit = { page: null, v: { s: 1, x: 0, y: 0 }, sel: null, fingers: false }, RAD = 68;
  let root, finE, sheet, paperC, inkC, lowC, topC, over, glassT, dB, dA, glass, veil, dP, dI, live, selC, ov, cur, BS = 1, dpr = 1, W = 1, H = 1, fit = { s: 1, x: 0, y: 0 }, ruler, bar;
  let act = null, wet = null, field = null, token = 0, building = null, fast = false, pause = false, sharpOn = false, ck = null, pick = false, space = false; const ptr = new Map(), hist = new Map(); let clip = null;
  const items = () => slice(AL()), ctx = c => c.getContext('2d'), bg = () => F.finish.tone(F.paperColor(E.page.paper), sh?.f);
  let sh = null; const desk = () => F.drawPaper(ctx(paperC), E.page.paper, BS, 0, 0, 1, sh);   // sh: folha do acabamento do caderno, lida ao abrir a página

  E.mount = parent => {
    root = el('div', { id: 'editor' }); sheet = el('div', { id: 'sheet' }, paperC = el('canvas'), lowC = el('canvas'), inkC = el('canvas')); over = el('div', { id: 'over' }, topC = el('canvas')); glassT = el('div', { id: 'glasst' }, dA = el('canvas')); glass = el('div', { id: 'glass' }, dP = el('canvas'), dB = el('canvas'), dI = el('canvas'), selC = el('canvas', { id: 'selc' })); veil = el('div', { id: 'veil' }, live = el('canvas', { id: 'live' }));
    ov = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ov.id = 'ov'; ov.setAttribute('aria-hidden', 'true'); cur = el('div', { id: 'cur' }); ruler = makeRuler(); lens = el('canvas', { id: 'lens', 'aria-hidden': 'true' }); bar = el('div', { id: 'sbar', class: 'gl', role: 'toolbar', 'aria-label': 'Ações da seleção', 'data-keep': '' }); root.append(sheet, glass, veil, over, glassT, finE = el('div', { id: 'finish', 'aria-hidden': 'true' }), ov, cur, ruler, lens, bar); parent.append(root);
    root.tabIndex = 0; root.setAttribute('role', 'application'); root.setAttribute('aria-label', 'Página de desenho'); root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', cancelPtr); root.addEventListener('wheel', wheel, { passive: false }); root.addEventListener('contextmenu', menu); root.addEventListener('pointerleave', () => { cur.style.opacity = 0; }); root.addEventListener('dragover', e => e.preventDefault());
    root.addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); if (f.length) return E.addImages(f, toPage(e)); const t = e.dataTransfer.getData('text/plain'); if (t.trim() && F.mode === 'edit') E.addText(t, toPage(e)); });
    let was = T.tool; F.on('tool', () => { flushWet(); if (E.sel && T.tool !== 'tesoura' && T.tool !== 'mao') E.deselect(); if (T.tool === 'tesoura' && E.sel && !E.sel.more) aim(); else if (T.tool === 'tesoura' && was !== 'tesoura' && T.cur().tip !== 1 && E.page && F.mode === 'edit') F.toast('Toque no objeto que você quer cortar.'); else if (E.sel) { E.sel.fresh = true; drawSel(); } was = T.tool; cursor(); }); F.on('tray', () => { if (E.page) { const atFit = Math.abs(E.v.s - fit.s) < .01; layout(); if (atFit) glide(fit, 260); } }); F.on('ruler', on => { ruler.classList.toggle('on', on); if (on) { rl.x = W / 2; rl.y = H * .42; placeRuler(); } });
    F.on('eyedrop', () => { pick = true; cursor(); F.toast('Toque na página para capturar uma cor.'); }); F.on('paste', () => E.paste()); F.on('color', c => { if (E.sel) E.selColor(c); });
    E.mountText(); F.on('screen', reflow);
  };

  /* ---------- geometria da vista ---------- */
  const layout = () => {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5); const { land, small, wide } = F.scr(), tray = !document.body.classList.contains('notray'), pan = F.layers?.on, sv = document.body.classList.contains('sving'); let l = 58, q = 58, top = 18, bot = !tray ? 18 : H < 960 ? wide ? 138 : 164 : 18;
    if (land) { l = tray ? 126 : 12; q = pan ? 250 : tray ? 126 : 12; top = bot = 8; } else if (small) { l = q = 8; top = pan ? 76 : 124; bot = tray ? 166 : 18; if (pan) { const h = clamp(H - 76 - (W - 16) * PH / PW - 26, 236, 460); root.parentNode.style.setProperty('--lh', h + 'px'); bot = h + 18; } } else if (pan) q = 330; if (sv) { if (small) { top = 76; bot = (svp?.offsetHeight || 320) + 22; } else { q = Math.max(q, 356); if (!land) bot = 18; } }
    const s = Math.max(.05, Math.min((W - l - q) / PW, (H - top - bot) / PH)); fit = { s, x: l + (W - l - q - PW * s) / 2, y: top + (H - top - bot - PH * s) / 2 };
  };
  /* a tela girou ou mudou de tamanho: mantém o ponto do desenho que estava no centro e o zoom relativo */
  let rfT; const reflow = () => {
    clearTimeout(rfT); if (!E.page) return; if (F.mode !== 'edit' || F.text.isOpen() || swapping) { if (F.mode !== 'library' && F.mode !== 'book') rfT = setTimeout(reflow, 220); return; }
    if (act) abort(); ptr.clear(); flushWet(); const v = E.v, k = v.s / fit.s, c = [(W / 2 - v.x) / v.s, (H / 2 - v.y) / v.s], b0 = BS; layout(); if (Math.abs(k - 1) < .03) setView(fit); else { const z = fit.s * k; setView(bound({ s: z, x: W / 2 - c[0] * z, y: H / 2 - c[1] * z })); } zoomTag();
    if (scaleOf() !== b0) base(); if (E.sel) { renderSel(); drawBar(); drawSel(); } rl.x = clamp(rl.x, 40, W - 40); rl.y = clamp(rl.y, 40, H - 40); if (T.ruler) placeRuler();
  };
  E.reframe = () => { if (!E.page || F.mode !== 'edit') return; const at = Math.abs(E.v.s - fit.s) < .01; layout(); if (at) glide(fit, 260); };
  const scaleOf = () => clamp(Math.ceil(fit.s * dpr * 4) / 4, 1, F.light ? 1.5 : 2);
  E.rect = () => { layout(); return { x: fit.x, y: fit.y, w: PW * fit.s, h: PH * fit.s }; };
  const toPage = e => [(e.clientX - E.v.x) / E.v.s, (e.clientY - E.v.y) / E.v.s];
  const setView = v => { E.v = { ...v }; document.body.classList.toggle('zoomed', v.s > fit.s * 1.04 && F.mode === 'edit'); const mt = `translate(${v.x}px,${v.y}px) scale(${v.s})`; over.style.transform = sheet.style.transform = mt; finE.style.setProperty('--m', mt); const r = RAD * v.s; glassT.style.clipPath = glass.style.clipPath = veil.style.clipPath = `inset(${Math.max(0, v.y)}px ${Math.max(0, W - v.x - PW * v.s)}px ${Math.max(0, H - v.y - PH * v.s)}px ${Math.max(0, v.x)}px round ${v.x >= 0 && v.y >= 0 ? r : 0}px)`; if (sharpOn) { sharpOn = false; for (const c of [dP, dB, dI, dA]) c.style.display = 'none'; topC.style.visibility = inkC.style.visibility = ''; } sharpen(); drawSel(); };
  const glide = (to, ms = 240) => { const a = { ...E.v }; return F.tween(ms, e => setView({ s: U.lerp(a.s, to.s, e), x: U.lerp(a.x, to.x, e), y: U.lerp(a.y, to.y, e) }), F.ease.out); };
  const bound = v => { const w = PW * v.s, h = PH * v.s, mx = Math.min(W * .4, 220), my = Math.min(H * .4, 200); return { s: v.s, x: w < W ? clamp(v.x, -w * .3, W - w * .7) : clamp(v.x, W - w - mx, mx), y: h < H - 120 ? clamp(v.y, -h * .3, H - h * .7) : clamp(v.y, H - h - my, my) }; };
  const zoomAt = (px, py, s) => { s = clamp(s, fit.s * .4, fit.s * 10); const k = s / E.v.s; setView({ s, x: px - (px - E.v.x) * k, y: py - (py - E.v.y) * k }); zoomTag(); };
  let zt; const zoomTag = () => { let z = $('#zoom'); if (!z) root.append(z = el('button', { id: 'zoom', class: 'gl', type: 'button', title: 'Voltar ao tamanho da tela (0)', onclick: () => E.fit() })); z.textContent = Math.round(E.v.s / fit.s * 100) + '%'; z.classList.add('on'); clearTimeout(zt); if (Math.abs(E.v.s / fit.s - 1) < .02) zt = setTimeout(() => z.classList.remove('on'), 700); };
  E.fit = () => glide(fit).then(zoomTag); E.zoom = k => zoomAt(W / 2, H / 2, E.v.s * k);

  /* ---------- camadas ----------
     Só a camada ativa está "viva" em inkC; as de baixo e as de cima ficam achatadas em lowC e topC. `items()` é sempre o conteúdo da ativa,
     então borracha, tesoura, balde e seleção agem só nela. RC guarda as últimas camadas já desenhadas, para trocar rápido. */
  let slices = null, swapping = false, oTok = 0; const RC = [], TH = new WeakMap(), CAP = F.light ? 3 : 8;
  const LY = () => E.page.layers || R.ONE, AL = () => { const l = LY().l; return l.some(x => x.id === E.page.al) ? E.page.al : l[l.length - 1].id; }, layer = id => LY().l.find(l => l.id === (id || AL()));
  const slice = id => { const P = E.page.items; if (slices?.src !== P) slices = { src: P, m: new Map() }; let q = slices.m.get(id); if (!q) slices.m.set(id, q = LY().l.length === 1 ? P : P.filter(i => R.layOf(i) === id)); return q; };
  const keepRaster = (l, c) => { const i = RC.findIndex(x => x.l === l); if (i >= 0) RC.splice(i, 1); RC.unshift({ l, c }); RC.length = Math.min(RC.length, CAP); const t = F.cv(112, 84), g = ctx(t); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 112, 84); TH.set(l, t); };
  const stash = () => { if (building || E.sel || wet || LY().l.length < 2 || !inkC.width || RC.some(x => x.l === items())) return; const c = F.cv(inkC.width, inkC.height); ctx(c).drawImage(inkC, 0, 0); keepRaster(items(), c); };
  const raster = async (list, tick) => { const h = RC.find(x => x.l === list); if (h) return h.c; const c = await R.paint(list, BS, PW * BS, PH * BS, 0, 0, null, tick); if (c) keepRaster(list, c); return c; };
  const applyLayer = () => { const st = R.layState(LY(), layer()), o = st.hid ? 0 : st.op; for (const c of [inkC, dI, veil, selC]) c.style.opacity = o === 1 ? '' : o; };
  /* junta em lowC e topC as camadas que não são a ativa */
  const gather = async () => {
    const my = ++oTok, L = LY(), id = AL(), k = L.l.findIndex(l => l.id === id), out = [null, null]; let t = performance.now(); const tick = async () => { if (performance.now() - t > 28) { await F.wait(0); t = performance.now(); return my === oTok; } };
    for (let i = 0; i < L.l.length; i++) { const l = L.l[i], st = R.layState(L, l), q = slice(l.id); if (i === k || st.hid || !st.op || !q.length) continue; const c = await raster(q, tick); if (!c || my !== oTok) return null; const z = +(i > k), g = ctx(out[z] ||= F.cv(PW * BS, PH * BS)); g.globalAlpha = st.op; g.drawImage(c, 0, 0); } return out;
  };
  const swapSides = o => { [lowC, topC].forEach((c, z) => { c.on = !!o[z]; if (!o[z]) { c.width = c.height = 0; } else { c.width = o[z].width; c.height = o[z].height; ctx(c).drawImage(o[z], 0, 0); } }); over.style.display = topC.on ? 'block' : 'none'; if (sharpOn) setView(E.v); };
  const others = async () => { const o = await gather(); if (o) swapSides(o); return !!o; };
  /* troca de camada ou mudança de ordem: prepara tudo antes e mostra de uma vez, para não piscar */
  const recompose = async () => { const pg = E.page; swapping = true; try { if (items().length) await raster(items()); const o = await gather(); if (!o || E.page !== pg) return; swapSides(o); applyLayer(); ck = null; await rebuild(); } finally { swapping = false; F.emit('layers'); } };
  const usable = () => { const st = R.layState(LY(), layer()); if (st.hid) { F.toast('Esta camada está escondida.', 'Mostrar', () => E.setLayer([AL()], { hid: false })); return false; } if (st.lock) { F.toast('Esta camada está bloqueada.', 'Desbloquear', () => E.setLayer([AL()], { lock: false })); return false; } return true; };
  const elsewhere = p => { const L = LY(); for (let i = L.l.length - 1; i >= 0; i--) { const l = L.l[i]; if (l.id === AL() || R.layState(L, l).hid) continue; if (slice(l.id).some(x => R.hit(x, p[0], p[1], 8 / E.v.s, true))) return F.toast('Isto está em “' + l.name + '”.', 'Ir para lá', () => E.useLayer(l.id)); } };
  E.lay = () => ({ ...LY(), al: AL(), n: id => slice(id).filter(i => i.t !== 'erase' && i.t !== 'blend').length, st: l => R.layState(LY(), l) });
  E.layThumb = id => { const q = slice(id), t = F.cv(112, 84), g = ctx(t); g.imageSmoothingQuality = 'high'; if (id === AL()) { g.drawImage(inkC, 0, 0, 112, 84); if (E.sel) for (const it of q) if (E.sel.set.has(it)) R.item(g, it, 112 / PW); } else if (TH.get(q)) g.drawImage(TH.get(q), 0, 0); else if (q.length) R.paint(q, .25, 400, 300).then(c => { TH.set(q, t); g.drawImage(c, 0, 0, 112, 84); }); return t; };
  E.useLayer = async id => { if (id === AL() || act || swapping) return; flushWet(); const had = !!E.sel; E.deselect(true); while (building) await F.wait(10); had || stash(); E.page.al = id; saveRec(); F.emit('layers'); await recompose(); };
  /* aplica uma nova pilha: L = { l, g }, lists = conteúdo trocado de algumas camadas */
  const relay = async (L, lists, al, quiet) => {
    flushWet(); const had = !!E.sel; E.deselect(true); while (building || swapping) await F.wait(10); had || stash(); const old = new Map(LY().l.map(l => [l.id, slice(l.id)])), used = new Set(L.l.map(l => l.g).filter(Boolean)); L = { l: L.l.map(l => l.g && !L.g.some(g => g.id === l.g) ? { ...l, g: undefined } : l), g: L.g.filter(g => used.has(g.id)) };
    const m = new Map(L.l.map(l => [l.id, lists?.get(l.id) || old.get(l.id) || []])), want = al || AL(); E.page.layers = L; E.page.items = L.l.flatMap(l => m.get(l.id)); slices = { src: E.page.items, m }; E.page.al = L.l.some(l => l.id === want) ? want : L.l[L.l.length - 1].id; push(); dirty(); F.emit('hist'); F.emit('layers'); if (!quiet) await recompose();
  };
  const newName = (base = 'Camada') => { let n = LY().l.length + 1; while (LY().l.some(l => l.name === base + ' ' + n)) n++; return base + ' ' + n; }, MAX = 24;
  const stamp = (list, id) => list.map(i => { const { ly, ...o } = i; return id === R.BASE ? o : { ...o, ly: id }; });
  E.addLayer = () => { const L = LY(), k = L.l.findIndex(l => l.id === AL()), n = { id: U.uid(), name: newName(), ...(L.l[k].g ? { g: L.l[k].g } : {}) }; if (L.l.length >= MAX) return F.toast('Cada página aceita até ' + MAX + ' camadas.'); return relay({ l: [...L.l.slice(0, k + 1), n, ...L.l.slice(k + 1)], g: L.g }, null, n.id); };
  E.setLayer = (ids, o, live) => {                                   // propriedades de camadas ou de um grupo; `live`: prévia enquanto a opacidade desliza
    const s = new Set(ids), f = x => s.has(x.id) ? { ...x, ...o } : x, L = { l: LY().l.map(f), g: LY().g.map(f) }; if (!live) { if (E.live0) { E.page.layers = E.live0; E.live0 = null; } return relay(L); } E.live0 ||= LY(); E.page.layers = L; applyLayer(); if (!(ids.length === 1 && ids[0] === AL())) others();
  };
  E.delLayers = ids => { const s = new Set(ids), L = LY(), l = L.l.filter(x => !s.has(x.id)); if (!l.length) return F.toast('A página precisa de pelo menos uma camada.'); const k = L.l.findIndex(x => x.id === AL()), al = s.has(AL()) ? (l.filter(x => L.l.indexOf(x) < k).pop() || l[0]).id : AL(); F.toast(ids.length > 1 ? ids.length + ' camadas excluídas.' : 'Camada excluída.', 'Desfazer', E.undo); return relay({ l, g: L.g }, null, al); };
  E.dupLayers = ids => { const L = LY(), s = new Set(ids), lists = new Map(), l = []; if (L.l.length + ids.length > MAX) return F.toast('Cada página aceita até ' + MAX + ' camadas.'); let al; for (const x of L.l) { l.push(x); if (!s.has(x.id)) continue; const n = { ...x, id: U.uid(), name: x.name + ' cópia' }; al = n.id; lists.set(n.id, stamp(slice(x.id), n.id)); l.push(n); } return relay({ l, g: L.g }, lists, al); };
  /* mesclar: a opacidade de cada camada passa para os objetos, e as borrachas das de cima continuam sem alcançar as de baixo */
  E.mergeLayers = ids => {
    const L = LY(), s = new Set(ids), q = L.l.filter(l => s.has(l.id)); if (q.length < 2) return; if (q.some(l => R.layState(L, l).hid)) return F.toast('Mostre as camadas escondidas antes de mesclar.'); if (q.some(l => R.layState(L, l).lock)) return F.toast('Desbloqueie as camadas antes de mesclar.');
    const to = q[0]; let out = []; for (const l of q) { const k = l.op ?? 1; let up = slice(l.id).map(i => k === 1 || i.t === 'erase' || i.t === 'blend' ? { ...i } : { ...i, op: U.r2((i.op ?? 1) * k) }); if (out.length && up.some(i => i.t === 'erase' || i.t === 'blend')) { out = out.map(i => i.k || i.t === 'erase' || i.t === 'blend' ? i : { ...i, k: U.uid() }); const ks = out.map(i => i.k).filter(Boolean); up = up.map(i => i.t === 'erase' || i.t === 'blend' ? { ...i, ex: [...(i.ex || []), ...ks] } : i); } out.push(...up); }
    const { op, ...t } = to; F.toast(q.length + ' camadas mescladas.', 'Desfazer', E.undo); return relay({ l: L.l.filter(l => l === to || !s.has(l.id)).map(l => l === to ? t : l), g: L.g }, new Map([[to.id, stamp(out, to.id)]]), to.id);
  };
  /* agrupar: as camadas escolhidas ficam juntas, na altura da mais alta */
  E.groupLayers = ids => { const L = LY(), s = new Set(ids), g = { id: U.uid(), name: 'Grupo ' + (L.g.length + 1) }, q = L.l.filter(l => s.has(l.id)).map(l => ({ ...l, g: g.id })), top = L.l.reduce((a, l, i) => s.has(l.id) ? i : a, 0), l = []; if (!q.length) return; L.l.forEach((x, i) => { if (!s.has(x.id)) l.push(x); if (i === top) l.push(...q); }); return relay({ l: tidy(l), g: [...L.g, g] }).then(() => g.id); };
  const tidy = l => { const out = []; for (const x of l) { if (!x.g) { out.push(x); continue; } const k = out.map(y => y.g).lastIndexOf(x.g); k < 0 ? out.push(x) : out.splice(k + 1, 0, x); } return out; };   // membros de um grupo sempre seguidos
  E.ungroupLayers = id => { const L = LY(), g = L.g.find(x => x.id === id), k = g?.op ?? 1; if (!g) return; return relay({ l: L.l.map(l => { if (l.g !== id) return l; const { g: _, ...o } = l; return { ...o, ...(k !== 1 ? { op: (l.op ?? 1) * k } : {}), ...(g.hid ? { hid: true } : {}), ...(g.lock ? { lock: true } : {}) }; }), g: L.g.filter(x => x.id !== id) }); };
  E.stackLayers = l => relay({ l: tidy(l), g: LY().g });             // nova ordem, de baixo para cima
  E.toLayer = id => { const s = E.sel; if (!s || s.lock || id === AL()) return; let L = LY(); if (!id) { if (L.l.length >= MAX) return F.toast('Cada página aceita até ' + MAX + ' camadas.'); id = U.uid(); const k = L.l.findIndex(l => l.id === AL()); L = { l: [...L.l.slice(0, k + 1), { id, name: newName(), ...(L.l[k].g ? { g: L.l[k].g } : {}) }, ...L.l.slice(k + 1)], g: L.g }; } const t = L.l.find(l => l.id === id); if (!t || R.layState(L, t).lock) return F.toast('A camada de destino está bloqueada.'); const from = AL(), mv = items().filter(i => s.set.has(i)), nw = stamp(mv, id), rest = items().filter(i => !s.set.has(i)); return relay(L, new Map([[from, rest], [id, [...(LY().l.some(l => l.id === id) ? slice(id) : []), ...nw]]]), id).then(() => { E.select(nw); F.toast('Agora em “' + t.name + '”.', 'Desfazer', E.undo); }); };

  /* ---------- abrir / fechar página ---------- */
  E.open = async page => {
    pause = false; flushWet(); E.deselect(true); E.page = page; ck = null; token++; layout(); await F.readyPage(page); sh = await F.lib.sheet(page.id); F.finish.dress(finE, sh.f); if (!hist.has(page.id)) hist.set(page.id, { s: [{ items: page.items, paper: page.paper, layers: page.layers, al: AL(), c: (items(), slices) }], i: 0 }); setView(fit); await base(page.items.length > 60 && LY().l.length === 1); F.emit('hist'); F.emit('layers'); if (clip?.fresh && clip.page !== page.id) setTimeout(() => { if (E.page === page && clip?.fresh && F.mode === 'edit') F.toast(clip.l.length > 1 ? 'Objetos copiados.' : 'Objeto copiado.', 'Colar aqui', E.paste); }, 500);
  };
  /* `quick`: páginas muito cheias mostram a última imagem salva e já aceitam traços enquanto os itens são recompostos */
  const base = async quick => { BS = scaleOf(); for (const c of [paperC, inkC]) { c.width = PW * BS; c.height = PH * BS; } ck = null; RC.length = 0; oTok++; swapSides([null, null]); applyLayer(); desk(); if (quick) { const t = await F.db.get('thumbs', E.page.id); if (t && (t.tn || '') === sh.key) { ctx(inkC).drawImage(await F.loadImg(t.blob), 0, 0, inkC.width, inkC.height); fast = true; rebuild().finally(() => { fast = false; }); return; } } await rebuild(); await others(); };
  E.finish = () => sh?.f || null;
  E.setPaper = async (p, silent) => { await (p.img ? F.bitmap(p.img) : 0); flushWet(); E.page.paper = p; desk(); sharpen(); if (!silent) commit(items()); F.emit('desk'); };
  /* composição completa; páginas longas são processadas em fatias para não travar a mão */
  async function rebuild() {
    const my = ++token, skip = E.sel && E.sel.set, list = items().filter(i => !(skip && skip.has(i))); const hit = !skip && RC.find(x => x.l === items()); let c = F.cv(PW * BS, PH * BS), g = ctx(c), i = 0, t = performance.now(); building = list; if (hit) { g.drawImage(hit.c, 0, 0); i = list.length; }
    if (!hit && ck && ck.b === BS && ck.items.length <= list.length && ck.items.every((x, k) => x === list[k])) { g.drawImage(ck.c, 0, 0); i = ck.items.length; }
    if (!hit && R.layered(list)) { const l = await R.layers(list, BS, c.width, c.height, 0, 0, null, false, async () => { if (performance.now() - t > 30) { await F.wait(0); if (my !== token) return false; t = performance.now(); } }); if (!l || my !== token) return; R.merge(g, l); i = list.length; }
    for (; i < list.length; i++) { R.item(g, list[i], BS); if (list.length - i === 9 && i > 10) { const k = F.cv(c.width, c.height); ctx(k).drawImage(c, 0, 0); ck = { b: BS, items: list.slice(0, i + 1), c: k }; } if (performance.now() - t > 30) { await F.wait(0); if (my !== token) return; t = performance.now(); } }
    if (my !== token) return; const k = ctx(inkC); k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'copy'; k.drawImage(c, 0, 0); k.globalCompositeOperation = 'source-over'; building = null; if (act?.k === 'erase' || act?.k === 'blend') act.redo = true; sharpen();
  }
  /* camada nítida: quando o zoom passa da resolução base, a janela visível é redesenhada na resolução da tela */
  let sTok = 0; const sharpen = F.debounce(async () => {
    if (!E.page || E.v.s * dpr <= BS * 1.03 || F.mode !== 'edit') return; const my = ++sTok, tk = token, v = E.v, S = v.s * dpr, ox = -v.x / v.s, oy = -v.y / v.s, skip = E.sel && E.sel.set, a = F.cv(W * dpr, H * dpr), g = ctx(a), view = { x: ox, y: oy, w: W / v.s, h: H / v.s }; let t = performance.now();
    const tick = async () => { if (performance.now() - t > 24) { await F.wait(0); if (my !== sTok || tk !== token || v !== E.v) return false; t = performance.now(); } }, L = LY(), ai = L.l.findIndex(l => l.id === AL()), sides = [null, null];
    const ink = await R.paint(items().filter(i => !(skip && skip.has(i))), S, a.width, a.height, ox, oy, view, tick); if (!ink) return; g.drawImage(ink, 0, 0);
    for (let k = 0; k < L.l.length; k++) { const l = L.l[k], st = R.layState(L, l); if (k === ai || st.hid || !st.op || !slice(l.id).length) continue; const q = await R.paint(slice(l.id), S, a.width, a.height, ox, oy, view, tick); if (!q) return; const z = +(k > ai), o = sides[z] ||= F.cv(a.width, a.height), og = ctx(o); og.globalAlpha = st.op; og.drawImage(q, 0, 0); }
    if (my !== sTok || v !== E.v || act?.k === 'stroke') return act && sharpen(); for (const c of [dP, dI]) { c.width = a.width; c.height = a.height; c.style.display = 'block'; } F.drawPaper(ctx(dP), E.page.paper, S, ox, oy, 1, sh); ctx(dI).drawImage(a, 0, 0); [dB, dA].forEach((c, k) => { if (!sides[k]) return; c.width = a.width; c.height = a.height; ctx(c).drawImage(sides[k], 0, 0); c.style.display = 'block'; }); topC.style.visibility = inkC.style.visibility = 'hidden'; sharpOn = true;
  }, 140);
  const targets = () => sharpOn ? [[ctx(inkC), BS, 0, 0], [ctx(dI), E.v.s * dpr, -E.v.x / E.v.s, -E.v.y / E.v.s]] : [[ctx(inkC), BS, 0, 0]];
  const view = () => ({ x: -E.v.x / E.v.s, y: -E.v.y / E.v.s, w: W / E.v.s, h: H / E.v.s });

  /* ---------- histórico e gravação ---------- */
  const snap = () => ({ items: E.page.items, paper: E.page.paper, layers: E.page.layers, al: AL(), c: slices });
  function setItems(list) {                                          // troca o conteúdo da camada ativa e mantém as listas das outras
    const id = AL(), L = LY().l; for (const i of list) if (R.layOf(i) !== id) { if (id === R.BASE) delete i.ly; else i.ly = id; }
    if (L.length === 1) { E.page.items = list; slices = { src: list, m: new Map([[id, list]]) }; return; } const m = new Map(L.map(l => [l.id, l.id === id ? list : slice(l.id)])); E.page.items = L.flatMap(l => m.get(l.id)); slices = { src: E.page.items, m };
  }
  const push = () => { const h = hist.get(E.page.id); h.s.length = h.i + 1; h.s.push(snap()); if (h.s.length > 240) h.s.shift(); h.i = h.s.length - 1; };
  function commit(list, noSave) { setItems(list); push(); if (!noSave) dirty(); F.emit('hist'); }
  const add = it => { if (building) building.push(it); commit([...items(), it]); for (const [g, S, x, y] of targets()) R.item(g, it, S, x, y, S === BS ? null : view()); };
  E.can = () => { const h = hist.get(E.page?.id); return { undo: !!wet || h?.i > 0, redo: h && h.i < h.s.length - 1 }; };
  const step = d => { flushWet(); if (act || swapping || pause) return; const had = !!E.sel; E.deselect(true); const h = hist.get(E.page.id), n = h.i + d; if (n < 0 || n >= h.s.length) return; const from = h.s[h.i]; h.i = n; const s = h.s[n], pp = s.paper !== E.page.paper, ly0 = E.page.layers, al0 = AL(), others0 = slices; had || stash(); E.page.items = s.items; E.page.layers = s.layers; slices = s.c?.src === s.items ? s.c : null; { const want = d < 0 ? from.al : s.al; E.page.al = LY().l.some(l => l.id === want) ? want : s.al; } if (ly0 !== s.layers || al0 !== AL() || LY().l.some(l => l.id !== AL() && others0?.m.get(l.id) !== slice(l.id))) { applyLayer(); others(); F.emit('layers'); } if (pp) { E.page.paper = s.paper; desk(); F.emit('desk'); } rebuild(); dirty(); F.emit('hist'); };
  E.undo = () => step(-1); E.redo = () => step(1); E.forgetHist = id => hist.delete(id);
  /* tudo o que aparece na página, sem o papel. ink: a camada ativa já refeita por inteiro */
  const flat = (g, w, h, sel, ink) => { const st = R.layState(LY(), layer()); g.save(); g.imageSmoothingQuality = 'high'; if (lowC.on) g.drawImage(lowC, 0, 0, w, h); if (!st.hid) { g.globalAlpha = st.op; g.drawImage(ink || inkC, 0, 0, w, h); if (sel && E.sel && !ink) { const c = F.cv(w, h), k = ctx(c); for (const it of items()) if (E.sel.set.has(it)) R.item(k, it, w / PW); g.drawImage(c, 0, 0); } g.globalAlpha = 1; } if (topC.on) g.drawImage(topC, 0, 0, w, h); g.restore(); };
  E.snapshot = (w, ink) => { const c = F.cv(w, w * .75), g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(paperC, 0, 0, c.width, c.height); flat(g, c.width, c.height, true, ink); return c; };
  let need = false; const saveRec = F.debounce(() => { const p = E.page; if (p) F.db.put('pages', Object.assign(p, { updated: Date.now() })).catch(() => { }); }, 350), saveAll = F.debounce(() => E.save(), 1600), dirty = () => { need = true; saveRec(); saveAll(); F.emit('dirty', E.page); };
  /* o desenho é gravado primeiro; a miniatura vem depois. Se a folha virar antes de a página acabar de se compor, a miniatura é refeita à parte.
     Com algo selecionado, a camada é refeita na ordem certa, porque a seleção fica fora dela enquanto se move */
  let saving = null; E.save = async () => { const mine = store(), before = saving; saving = mine.catch(() => { }); await before; return mine; };       // quem sai da página espera também a gravação que já estava em curso
  const store = async () => {
    flushWet(); saveRec.cancel(); saveAll.cancel(); if (!need || !E.page) return; need = false; const p = E.page; let ink = null;
    if (building || swapping || E.sel) {
      await F.db.put('pages', Object.assign(p, { updated: Date.now() })); while ((building || swapping) && E.page === p && F.mode === 'edit') await F.wait(20);
      if (E.page === p && !building && !swapping && E.sel) { let t = performance.now(); ink = await R.paint(items(), 1200 / PW, 1200, 900, 0, 0, null, async () => { if (performance.now() - t > 24) { await F.wait(0); t = performance.now(); return E.page === p && F.mode === 'edit'; } }); }
      if (E.page !== p || building || swapping || (E.sel && !ink)) return void F.lib.redo(p.id);
    }
    await F.savePage(p, E.snapshot(1200, ink), sh?.key);
  };
  /* antes de sair ou virar a folha: o que estava selecionado volta para a página, senão ele sumiria da folha no caderno */
  E.settle = async () => { pause = true; flushWet(); if (E.sel) { const s = E.sel.sv; E.deselect(); if (s) await F.wait(F.calm ? 20 : 280); } const t = performance.now(); while (building && !fast && performance.now() - t < 2500) await F.wait(10); };
  addEventListener('visibilitychange', () => { if (document.hidden && E.page) { flushWet(); saveRec.flush(); if (need) E.save(); } }); addEventListener('pagehide', () => { flushWet(); saveRec.flush(); });

  /* ---------- entrada ---------- */
  const zoomed = () => E.v.s > fit.s * 1.04;
  const inside = ([x, y], m = 0) => x >= -m && y >= -m && x <= PW + m && y <= PH + m;
  function down(e) {
    if (F.mode !== 'edit' || swapping || pause || e.target.closest('#sbar,#zoom,#ruler')) return; root.focus({ preventScroll: true }); if (e.pointerType === 'pen') E.pen = true; try { root.setPointerCapture(e.pointerId); } catch (x) { } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.pointerType, t0: e.timeStamp });
    const touches = [...ptr.values()].filter(p => p.t === 'touch'); if (touches.length > 1) { if (act && act.k !== 'pinch') abort(); if (!act) startPinch(e); act && (act.n = Math.max(act.n || 0, touches.length)); return; } if (act) return;
    const p = toPage(e), tool = T.cur();
    if (space || e.button === 1 || (e.pointerType === 'touch' && E.pen && !E.fingers && !(T.isLoose() && !zoomed())) || (T.isLoose() && zoomed() && !E.sel)) { act = { k: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY, v: { ...E.v } }; return hold(e, p); } if (e.button === 2 || (e.ctrlKey && e.pointerType === 'mouse' && /Mac/.test(navigator.platform))) { ptr.delete(e.pointerId); const it = E.itemAt(...p, 4); return it && !it.lock ? E.sel?.set.has(it) || E.select([it]) : inside(p) && holdMenu(e, p, it); }
    if (pick) return void (act = { k: 'pick', id: e.pointerId }, pickAt(e)); if (E.sel?.sv) { const s = E.sel.sv; if (s.part) { s.marks.push([...p]); act = { k: 'sv', id: e.pointerId, q: s.marks[s.marks.length - 1] }; drawSel(); } else act = { k: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY, v: { ...E.v } }; return; } if (E.sel) { if (E.sel.more) return void (act = { ...lasso(e, p), more: true, tol: e.pointerType === 'mouse' ? 7 : 16 }); if (cutting()) { act = { ...lasso(e, p), cut: true }; return hold(e, p); } if (e.shiftKey && !E.sel.lock) { const it = E.itemAt(...p); if (it && !it.lock && !E.sel.set.has(it)) return E.select([...E.sel.set, it]); } const u = endAt(e); if (u) return startEnd(e, u); const h = handleAt(e); if (h) return startXform(e, h, p); E.deselect(); if (T.tool !== 'tesoura' && T.tool !== 'mao') act = { k: 'none', id: e.pointerId }; }
    if (act) return hold(e, p); if (!inside(p, T.tool === 'tesoura' || T.tool === 'mao' || T.tool === 'balde' ? 0 : 6) && !sharpOn) { act = { k: 'turn', id: e.pointerId, x: e.clientX, dir: e.clientX < W / 2 ? -1 : 1, on: false }; return; }
    if (T.isLoose()) { act = { k: 'turn', id: e.pointerId, x: e.clientX, y: e.clientY, dir: 0, p, on: false }; return hold(e, p); }
    if (!usable()) return; if (B.all[T.tool]) startStroke(e, p, tool); else if (T.tool === 'borracha') startErase(e, p, tool); else if (T.tool === 'mistura') startBlend(e, p, tool); else if (T.tool === 'balde') act = { k: 'fill', id: e.pointerId, p: [...p], tool }; else if (T.tool === 'formas') startShape(e, p, tool); else if (T.tool === 'mao') { const it = E.itemAt(...p, e.pointerType === 'mouse' ? 7 : 16); if (it) { E.select([it]); if (!it.lock) startXform(e, 'mv', p); } else act = lasso(e, p); } else if (T.tool === 'tesoura') act = lasso(e, p); else if (T.tool === 'texto') act = { k: 'text', id: e.pointerId, p, x: e.clientX, y: e.clientY };
    hold(e, p);
  }
  /* segurar o toque parado: sobre um objeto, seleciona; num ponto vazio (ou sobre algo bloqueado), abre as opções de colar */
  function hold(e, p) {
    if (!act || e.pointerType === 'mouse' || !['stroke', 'erase', 'blend', 'shape', 'lasso', 'text', 'fill', 'pan', 'none', 'turn'].includes(act.k)) return; const a = act, id = e.pointerId;
    a.hold = setTimeout(() => {
      const q = ptr.get(id); if (act !== a || !q || q.far || Math.hypot(q.x - q.x0, q.y - q.y0) > 9) return; const it = E.itemAt(...p, 14); if (!it && !inside(p)) return; abort(); ptr.clear(); navigator.vibrate?.(12); if (it && !it.lock) E.select([it]); else holdMenu(e, p, it);
    }, 620);
  }
  function holdMenu(e, p, it) {
    const x = e.clientX, y = e.clientY, mi = (ic, t, f) => F.el('button', { type: 'button', class: 'mi', html: F.ico(ic, 18), onclick: () => { T.closePop(); f(); } }, F.el('span', null, t)); if (E.sel) E.deselect(); cur.style.opacity = 0;
    T.openPop('hm', { getBoundingClientRect: () => new DOMRect(x, y - 6, 0, 12) }, ...(clipNow() ? [mi('copy', 'Colar objeto do Folha', () => E.paste(p))] : []), mi('paste', 'Colar texto ou imagem', () => E.pasteOut(p)), mi('pen', 'Escrever aqui', () => writeText({ p })), ...(it?.lock ? [mi('lock', 'Selecionar objeto bloqueado', () => E.select([it]))] : []));
  }
  const lasso = (e, p) => ({ k: 'lasso', id: e.pointerId, p: [...p], o: T.boxed() ? [...p] : null });
  function move(e) {
    const q = ptr.get(e.pointerId); if (!act) { if (e.pointerType !== 'touch') showCur(e); return; } if (q) { q.x = e.clientX; q.y = e.clientY; if (Math.hypot(q.x - q.x0, q.y - q.y0) > 9) q.far = true; } if (act.k === 'pinch') return pinch(); if (e.pointerId !== act.id) return; showCur(e); const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : []; const evs = ev.length ? ev : [e];
    switch (act.k) {
      case 'stroke': for (const c of evs) strokeTo(c); schedule(); break; case 'erase': for (const c of evs) eraseTo(c); lensAt(e); break; case 'blend': for (const c of evs) blendTo(c); break;
      case 'shape': shapeTo(e, evs); break; case 'pan': setView(bound({ s: act.v.s, x: act.v.x + e.clientX - act.x, y: act.v.y + e.clientY - act.y })); break; case 'pick': pickAt(e); break;
      case 'lasso': case 'fill': { const p = toPage(e); if (act.o) { const [x, y] = act.o; let dx = clamp(p[0], 0, PW) - x, dy = clamp(p[1], 0, PH) - y; if (e.shiftKey) { const d = Math.min(Math.abs(dx), Math.abs(dy)); dx = d * Math.sign(dx); dy = d * Math.sign(dy); } act.p = [x, y, x + dx, y, x + dx, y + dy, x, y + dy]; drawLasso(act.p); break; } const a = act.p, n = a.length; if (Math.hypot(p[0] - a[n - 2], p[1] - a[n - 1]) > 2.5 / E.v.s) a.push(...p); if (act.k === 'lasso' || T.cur().tip === 1 || spread(a) > 26 / E.v.s) drawLasso(a, act.k === 'fill' ? T.color : null); break; }
      case 'sv': for (const c of evs) { const p = toPage(c), q = act.q, n = q.length; if (Math.hypot(p[0] - q[n - 2], p[1] - q[n - 1]) > 3 / E.v.s) q.push(...p); } svRun(); break; case 'end': moveEnd(e); break; case 'xform': xform(e); break; case 'turn': { const dx = e.clientX - act.x; if (!act.on && Math.abs(dx) > 14 && (act.dir || Math.abs(dx) > Math.abs(e.clientY - act.y))) { clearTimeout(act.hold); act.on = true; F.emit('scrub', 'start'); } if (act.on) F.emit('scrub', 'move', dx / (PW * E.v.s)); break; }
    }
  }
  function up(e) { document.body.classList.remove('under');
    const q = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (!act) return; if (act.k === 'pinch') { if (![...ptr.values()].some(p => p.t === 'touch')) endPinch(e); return; } if (e.pointerId !== act.id) return; const a = act; clearTimeout(a.hold);
    switch (a.k) {
      case 'stroke': endStroke(e); break; case 'erase': act = null; lensOff(); endErase(a); break; case 'blend': act = null; if (a.it.subs[0].p.length > 3) { commit([...items(), a.it]); if (a.guard) LL = null; if (building || a.redo) rebuild(); } else rebuild(); break; case 'shape': endShape(a); break; case 'pick': act = null; pick = false; $('#loupe')?.remove(); if (a.c) { T.use(a.c); } cursor(); break;
      case 'lasso': act = null; ov.replaceChildren(); if (a.more) return endMore(a); endLasso(a.p, a.o && a.p.length > 2); if (cutting()) drawSel(); break; case 'fill': act = null; ov.replaceChildren(); (a.tool.tip === 1 || spread(a.p) > 26 / E.v.s) ? freeFill(a.p, a.tool) : fillAt(a.p[0], a.p[1], a.tool); break; case 'sv': act = null; svRun(); break; case 'end': act = null; endEnd(a); break; case 'xform': { act = null; if (a.txt) { replaceSel(() => a.txt); break; } const o = E.sel?.one, n = performance.now(); if (!a.mv && a.h === 'mv' && o?.t === 'text' && (T.tool === 'texto' || n - (E.tapT || 0) < 420)) wantText({ it: o }); E.tapT = a.mv ? 0 : n; endXform(); break; }
      case 'text': act = null; if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 14) { const it = E.itemAt(...a.p, e.pointerType === 'mouse' ? 4 : 10); wantText(it?.t === 'text' && !it.lock ? { it } : { p: a.p }); } break;
      case 'turn': act = null; if (a.on) F.emit('scrub', 'end', (e.clientX - a.x) / (PW * E.v.s)); else if (a.dir) F.emit('turn', a.dir); else if (!E.looseTip && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 10 && E.itemAt(...a.p, 8)) { E.looseTip = true; F.toast('Para selecionar, escolha o laço ou o retângulo.', 'Selecionar', () => T.pick('mao')); } break; default: act = null;
    }
  }
  const cancelPtr = e => { ptr.delete(e.pointerId); if (act?.k === 'turn' && act.on) F.emit('scrub', 'end', 0); if (act && act.k !== 'pinch') abort(); else act = null; };
  function abort() { document.body.classList.remove('under'); const a = act; act = null; if (!a) return; lensOff(); if (a.k === 'sv') { const s = E.sel?.sv; if (s) { s.marks = s.marks.filter(q => q !== a.q); svRun(); } return; } if (a.k === 'end') { selC.style.opacity = ''; if (E.sel) { renderSel(); drawSel(); } return; } if (a.txt && E.sel?.one) { const o = E.sel.one; E.sel.box = R.local(o); E.sel.F = o.m || M.id(); renderSel(); drawSel(); return; } clearTimeout(a.hold); if (a.cut && E.sel) return drawSel(); if (a.k !== 'xform') clearTimeout(a.snap); if (a.k === 'stroke') { if (a.more) { a.it.subs.pop(); const it = a.it; clearLive(); if (it.subs.length) { replayWet(it); } else wet = null; } else clearLive(); } else if (a.k === 'erase' || a.k === 'blend') rebuild(); else if (a.k === 'shape') clearLive(); ov.replaceChildren(); }
  const spread = a => { const b = X.of(a, 2); return Math.max(b.w, b.h); };

  /* pinça: zoom e deslocamento; com seleção ativa, escala e gira o que está selecionado */
  function startPinch() { const t = [...ptr.values()].filter(p => p.t === 'touch').slice(0, 2), a = mid(t); act = { k: 'pinch', a, v: { ...E.v }, t0: performance.now(), mv: 0, n: 2, sel: E.sel && !E.sel.more && !E.sel.lock && !E.sel.sv && !cutting() && { m: [...E.sel.d] } }; }
  const mid = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, r: Math.atan2(b.y - a.y, b.x - a.x) });
  function pinch() { const t = [...ptr.values()].filter(p => p.t === 'touch'); if (t.length < 2) return; const m = mid(t), a = act.a, k = m.d / a.d; act.mv = Math.max(act.mv, Math.abs(m.x - a.x), Math.abs(m.y - a.y), Math.abs(m.d - a.d)); if (act.mv < 9) return; if (act.sel) { const c = [(a.x - E.v.x) / E.v.s, (a.y - E.v.y) / E.v.s]; E.sel.d = M.mul(M.tr((m.x - a.x) / E.v.s, (m.y - a.y) / E.v.s), M.mul(M.about(c[0], c[1], k, k, m.r - a.r), act.sel.m)); return drawSel(); } const s = clamp(act.v.s * k, fit.s * .35, fit.s * 10), q = s / act.v.s; setView({ s, x: m.x - (a.x - act.v.x) * q, y: m.y - (a.y - act.v.y) * q }); zoomTag(); }
  function endPinch() { const a = act; act = null; if (a.mv < 9 && performance.now() - a.t0 < 420) return a.n >= 3 ? E.redo() : E.undo(); if (a.sel) return endXform(); if (E.v.s < fit.s * .74) return F.emit('leave'); if (E.v.s < fit.s * 1.02) return E.fit(); glide(bound(E.v), 160); }
  function wheel(e) { if (e.target.closest('#ruler')) return; e.preventDefault(); if (act) return; if (e.ctrlKey || e.metaKey) { zoomAt(e.clientX, e.clientY, E.v.s * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0085))); if (E.v.s < fit.s * .62) F.emit('leave'); } else if (E.v.s > fit.s * 1.03) setView(bound({ s: E.v.s, x: E.v.x - e.deltaX, y: E.v.y - e.deltaY })); else if (Math.abs(e.deltaX) > 34 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2) { const n = performance.now(); if (n - (E.wt || 0) > 900) { E.wt = n; F.emit('turn', Math.sign(e.deltaX)); } } }
  const menu = e => e.preventDefault();                              // toque longo e botão direito são tratados em `down`
  E.itemAt = (x, y, tol = 7) => { flushWet(); for (const t of tol > 5 ? [5, tol] : [tol]) for (let i = items().length - 1; i >= 0; i--) if (R.hit(items()[i], x, y, t / E.v.s, true)) return items()[i]; return null; };

  /* ---------- cursor ---------- */
  const cursor = () => { root.style.cursor = space || T.isLoose() ? 'grab' : pick ? 'crosshair' : ''; cur.style.opacity = 0; root.dataset.tool = T.tool; };
  /* ao desenhar perto dos controles, eles somem e deixam o traço passar por baixo */
  const near2 = e => { const t = $('#tray')?.getBoundingClientRect(); document.body.classList.toggle('under', !!t && (e.clientY > t.top - 34 && e.clientX > t.left - 34 && e.clientX < t.right + 34 || e.clientY < 96)); };
  function showCur(e) { if (act && act.k !== 'pinch') near2(e); const t = T.cur(), big = ['borracha', 'mistura', 'aquarela', 'pintura', 'marcador', 'marcatexto', 'pincel', 'cera'].includes(t.id), d = (t.size || 6) * E.v.s; const on = !pick && !space && (big && d > 9) && inside(toPage(e), 0) && !E.sel; root.classList.toggle('ring', on); cur.style.opacity = on ? 1 : 0; if (on) cur.style.cssText += `;width:${d}px;height:${d}px;transform:translate(${e.clientX - d / 2}px,${e.clientY - d / 2}px)`; }
  function pickAt(e) { const p = toPage(e); if (!inside(p)) return; const x = clamp(p[0] * BS | 0, 0, PW * BS - 1), y = clamp(p[1] * BS | 0, 0, PH * BS - 1), c = F.cv(1, 1), g = ctx(c); g.drawImage(paperC, x, y, 1, 1, 0, 0, 1, 1); { const st = R.layState(LY(), layer()); if (lowC.on) g.drawImage(lowC, x, y, 1, 1, 0, 0, 1, 1); if (!st.hid) { g.globalAlpha = st.op; g.drawImage(inkC, x, y, 1, 1, 0, 0, 1, 1); if (E.sel?.b) g.drawImage(selC, Math.floor((p[0] - E.sel.b.x) * E.sel.S), Math.floor((p[1] - E.sel.b.y) * E.sel.S), 1, 1, 0, 0, 1, 1); g.globalAlpha = 1; } if (topC.on) g.drawImage(topC, x, y, 1, 1, 0, 0, 1, 1); } const d = g.getImageData(0, 0, 1, 1).data; act.c = F.col.hex(d[0], d[1], d[2]); let l = $('#loupe'); if (!l) root.append(l = el('div', { id: 'loupe' })); l.style.cssText = `background:${act.c};transform:translate(${e.clientX - 32}px,${e.clientY - 96}px)`; }

  /* ---------- traços ---------- */
  const liveWin = S => ({ x: -E.v.x / E.v.s, y: -E.v.y / E.v.s, s: S, w: Math.ceil(W / E.v.s * S), h: Math.ceil(H / E.v.s * S) });
  const setLive = (win, it) => { if (live.width !== win.w || live.height !== win.h) { live.width = win.w; live.height = win.h; } else { const g = ctx(live); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, win.w, win.h); } live.style.width = win.w / win.s * E.v.s + 'px'; live.style.height = win.h / win.s * E.v.s + 'px'; live.style.opacity = R.alphaOf(it); veil.style.mixBlendMode = R.mixOf(it) === 'multiply' ? 'multiply' : ''; live.style.display = 'block'; };
  const clearLive = () => { clearTimeout(wet?.t); const g = ctx(live); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, live.width, live.height); live.style.display = 'none'; field && field.dirtyBy?.release(); if (field) field.dirtyBy = null; };
  const newRun = it => { let S = Math.min(R.scaleFor(it, E.v.s * dpr), Math.sqrt(5.2e6 / (W * H)) * E.v.s); if (B.all[it.tool].motor === 'tinta') S = E.v.s * dpr; const win = liveWin(S); setLive(win, it); const n = B.all[it.tool].canais || 1; let f = null; if (B.all[it.tool].motor === 'campo') { if (!field || field.w !== win.w || field.h !== win.h || field.n < n) { field = new B.Field(win.w, win.h, n); field.n = n; } f = field; } const r = new B.Stroke(it, ctx(live), win, f); if (f) f.dirtyBy = r; return r; };
  const dyn = (a, e, x, y) => {                                      // pressão real da caneta ou, sem ela, a velocidade do gesto
    const d = B.all[a.tool.id].dinamica, now = e.timeStamp, dt = Math.max(1, now - a.lt), v = Math.hypot(e.clientX - a.lx, e.clientY - a.ly) / dt; a.v = a.v * .72 + v * .28; a.lt = now; a.lx = e.clientX; a.ly = e.clientY; let p; if (T.press && e.pointerType === 'pen' && e.pressure > 0) { p = Math.pow(e.pressure, .8); if (d === 'rapida') p = p * .85 + Math.min(.15, a.v * .06); if (d === 'fixa') p = .5; } else p = d === 'rapida' ? clamp(.12 + a.v * .42, .08, 1) : d === 'leve' ? clamp(.74 - a.v * .13, .3, .74) : d === 'fixa' ? .5 : clamp(.62 - a.v * .05, .42, .62); return a.p = a.p == null ? (d === 'rapida' && e.pointerType !== 'pen' ? .12 : p) : a.p + (p - a.p) * .32;
  };
  function startStroke(e, p, t) {
    const near = wet && t.id === 'aquarela' && wet.it.size === t.size && wet.it.tip === t.tip && wet.it.op === t.op && wet.it.int === t.int && wet.it.tex === t.tex && wet.view === E.v && X.has((b => ({ x: b.x - t.size * .4, y: b.y - t.size * .4, w: b.w + t.size * .8, h: b.h + t.size * .8 }))(X.uni(...wet.it.subs.map(s => X.of(s.p, 3, t.size * .5)).reduce((a, b) => [X.uni(a[0], b), null], [null, null]))), p[0], p[1]); if (wet && !near) flushWet();
    const a = act = { k: 'stroke', id: e.pointerId, tool: t, v: 0, lt: e.timeStamp, lx: e.clientX, ly: e.clientY, len: 0, raw: [...p], more: near, s: [...p], line: E.rulerLine(e) };
    if (near) { clearTimeout(wet.t); a.it = wet.it; a.run = wet.run; a.it.subs = [...a.it.subs, { c: t.c, p: [] }]; } else { a.it = { t: 'stroke', tool: t.id, size: t.size, op: t.op, int: t.int, tex: t.tex, tip: t.tip, ...(t.sm && t.d.suave ? { sm: 1 } : {}), seed: U.seed(), subs: [{ c: t.c, p: [] }] }; a.run = newRun(a.it); }
    a.pts = a.it.subs[a.it.subs.length - 1].p; a.run.sub(t.c); if (a.it.sm && !a.line) { a.so = SM.opts(t); a.pen = a.so.live ? SM.pen(a.so.k, E.v.s) : (x, y) => [x, y]; a.pen(...p, e.timeStamp); } if (a.line) a.s = a.line(...p); const q = dyn(a, e); feed(a, a.s[0], a.s[1], q); schedule(); root.classList.add('busy');
  }
  const feed = (a, x, y, p) => { x = U.r2(x); y = U.r2(y); p = U.r2(p); a.pts.push(x, y, p); a.run.push(x, y, p); };
  function strokeTo(e) {
    const a = act; let p = toPage(e); if (a.line) p = a.line(...p); const L = Math.hypot(p[0] - a.raw[a.raw.length - 2], p[1] - a.raw[a.raw.length - 1]); if (L * E.v.s > 2.5) holdSnap(a); if (a.done || L * E.v.s < .8) return; a.len += L; a.raw.push(...p); const k = a.line ? 1 : 1 - (B.all[a.tool.id].estab ?? .34) * .92; a.s = a.pen ? a.pen(...p, e.timeStamp) : [a.s[0] + (p[0] - a.s[0]) * k, a.s[1] + (p[1] - a.s[1]) * k]; feed(a, a.s[0], a.s[1], dyn(a, e));
  }
  let raf = 0; const schedule = () => { raf ||= requestAnimationFrame(() => { raf = 0; act?.run && act.run.flush(); }); };
  /* segurar parado no fim do traço corrige a forma, com qualquer instrumento */
  const holdSnap = a => { clearTimeout(a.snap); if (a.done || a.more) return; a.snap = setTimeout(() => { if (act !== a || a.len * E.v.s < 40) return; const s = R.recognize(a.raw); if (!s || s.k === 'curve') return; const w = R.walkShape(s, .55); a.run.release(); a.it = { ...a.it, subs: w.map(p => ({ c: a.tool.c, p: p.map(U.r2) })) }; a.run = newRun(a.it); for (const u of a.it.subs) { a.run.sub(u.c); for (let i = 0; i < u.p.length; i += 3) a.run.push(u.p[i], u.p[i + 1], u.p[i + 2]); a.run.endSub(); } a.run.flush(); a.done = true; navigator.vibrate?.(10); }, 520); };
  /* escrita suave: enquanto se desenha, um filtro segura o tremor; ao soltar, o caminho da mão é refeito em curvas (js/smooth.js) */
  const SM = F.smooth, handOf = a => { const o = [], n = a.raw.length / 2, m = a.pts.length / 3; for (let i = 0; i < n; i++) o.push(a.raw[i * 2], a.raw[i * 2 + 1], a.pts[Math.min(i, m - 1) * 3 + 2]); return o; };
  const plainM = i => !i.m || i.m[0] === 1 && !i.m[1] && !i.m[2] && i.m[3] === 1, moved = (p, m) => m ? p.map((v, i) => i % 3 === 0 ? v + m[4] : i % 3 === 1 ? v + m[5] : v) : p, styleOf = i => [i.tool, i.size, i.op, i.int, i.tex, i.tip, i.sm, i.subs[0].c].join();
  const single = i => i.t === 'stroke' && i.subs.length === 1 && !i.lock && !i.er && !i.clip && !i.k && plainM(i);
  /* o traço novo encosta na ponta de outro, seguindo na mesma direção? Então os dois viram um só, sem emenda. Canto continua separado */
  const meeting = (it, raw, z, o, near) => {
    const L = items(), old = [], key = styleOf(it); for (let i = L.length - 1; i >= 0 && L.length - i < 60; i--) { const x = L[i]; if (x.t === 'erase' || x.t === 'blend') break; if (!single(x) || x.g || !x.sm || styleOf(x) !== key) continue; const u = x.subs[0], h = SM.raw(u); if (!h || u.z || h.length > 12000 || Math.abs(Math.log(u.q[0] / z)) > .55) continue; old.push({ x, p: moved(h, x.m), j: u.j }); }
    if (!old.length) return null; const c = SM.chain([{ p: raw }, ...old], z, o, { near }); return c.used.length > 1 ? { ...c, from: c.used.slice(1).map(k => old[k - 1].x) } : null;
  };
  const cover = it => it.size * (B.all[it.tool].motor === 'tinta' ? 3 : .7), bare = u => { const { info, ...o } = u; return o; };
  function endStroke(e) {
    const a = act; act = null; clearTimeout(a.snap); root.classList.remove('busy'); if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (!a.done) { const l = [a.raw[a.raw.length - 2], a.raw[a.raw.length - 1]]; if (a.len > 0 && !a.line && Math.hypot(l[0] - a.s[0], l[1] - a.s[1]) > .8) feed(a, (l[0] + a.s[0]) / 2, (l[1] + a.s[1]) / 2, a.p), feed(a, l[0], l[1], a.p * .9); a.run.endSub(); a.run.flush(); if (a.pen && a.len * E.v.s > 5) {
      const z = E.v.s, raw = handOf(a), w = cover(a.it), c = a.so.join && meeting(a.it, raw, z, a.so, e.pointerType === 'touch' ? 14 : 10); a.it = { ...a.it, subs: [bare(SM.make(a.tool.c, c ? c.p : raw, z, a.so, w, c ? { nodes: c.j } : {}))] };
      if (c) { const g = new Set(c.from); commit([...items().filter(i => !g.has(i)), a.it]); rebuild().then(() => { if (act?.k !== 'stroke' && act?.k !== 'shape') clearLive(); }); return; }
    } }
    if (a.tool.id === 'aquarela' && !a.done) { wet = { it: a.it, run: a.run, view: E.v, n0: wet?.n0 ?? 0 }; wet.t = setTimeout(flushWet, 2400); F.emit('hist'); return; } add(a.it); clearLive();
  }
  /* aquarela úmida: traços próximos em menos de 2,4 s entram na mesma poça e as cores se fundem */
  function flushWet() { if (!wet || act?.more) return; clearTimeout(wet.t); const it = wet.it, n = it.subs.length; wet = null; for (let i = 1; i < n; i++) { const h = [...items(), { ...it, subs: it.subs.slice(0, i) }], b = items(); commit(h, true); setItems(b); } add({ ...it }); clearLive(); }
  E.flush = () => flushWet(); const replayWet = it => { const run = newRun(it); for (const u of it.subs) { run.sub(u.c); for (let i = 0; i < u.p.length; i += 3) run.push(u.p[i], u.p[i + 1], u.p[i + 2]); run.endSub(); } run.flush(); wet = { it, run, view: E.v }; wet.t = setTimeout(flushWet, 1600); };

  /* ---------- borracha ---------- */
  /* com objetos bloqueados, borracha e esfuminho trabalham só nas camadas livres e a tela é remontada no trecho tocado */
  const locked = () => items().some(i => i.lock), lockKeys = () => items().filter(i => i.lock).map(i => i.k); let LL = null;
  const guard = async a => { if (!locked()) return; a.guard = true; const list = items(), v = E.v, n = sharpOn; if (!(LL && LL.items === list && LL.v === v && LL.n === n)) { const T0 = []; for (const [g, S, x, y] of targets()) T0.push({ g, S, x, y, L: await R.layers(list, S, g.canvas.width, g.canvas.height, x, y, S === BS ? null : view(), true) }); LL = { items: list, v, n, T: T0 }; } a.LL = LL; a.ready && a.ready(); };
  const wipe = (a, n) => { if (!a.LL) return; const e = a.e, p = e.p, from = a.at || 0; a.at = p.length; if (from >= p.length) return; const b = X.of(p.slice(Math.max(0, from - 2)), 2, e.r + 2); for (const t of a.LL.T) { for (const l of t.L) if (!l.lock) { l.g.save(); l.g.setTransform(t.S, 0, 0, t.S, -t.x * t.S, -t.y * t.S); R.eraseSeg(l.g, e, from); l.g.restore(); } R.merge(t.g, t.L, (b.x - t.x) * t.S, (b.y - t.y) * t.S, b.w * t.S + 2, b.h * t.S + 2); } };
  function startErase(e, p, t) { flushWet(); const a0 = { ready: () => wipe(act === a0 ? act : a0) }; act = Object.assign(a0, { k: 'erase', id: e.pointerId, tool: t, e: { r: t.size / 2, k: t.int, soft: t.tip === 1, p: [] }, len: 0, gone: new Set() }); if (t.tip !== 2) a0.wait = guard(a0); eraseTo(e, true); }
  function eraseTo(e, first) {
    const a = act, p = toPage(e), q = a.e.p, n = q.length; if (!first) { const d = Math.hypot(p[0] - q[n - 2], p[1] - q[n - 1]); if (d * E.v.s < 1.2) return; a.len += d; } q.push(U.r2(p[0]), U.r2(p[1])); if (a.tool.tip === 2) { const pt = n ? [q[n - 2], q[n - 1], ...p] : p; let hit = false; for (const it of items()) if (!it.lock && !a.gone.has(it) && it.t !== 'blend' && it.t !== 'erase' && (it.t === 'stroke' ? R.touches(it, pt, 3) && near(it, pt) : R.hit(it, p[0], p[1], 5))) { for (const j of E.mates([it])) if (!j.lock) a.gone.add(j); hit = true; } if (hit) { const k = items(); setItems(k.filter(i => !a.gone.has(i))); rebuild(); setItems(k); } return; }
    if (a.guard) return wipe(a);
    for (const [g, S, x, y] of targets()) { g.save(); g.setTransform(S, 0, 0, S, -x * S, -y * S); R.eraseSeg(g, a.e, n); g.restore(); }
  }
  const near = (it, p) => { for (let i = 0; i < p.length; i += 2) if (R.hit(it, p[i], p[i + 1], 6 / E.v.s + 2)) return true; return false; };
  function endErase(a) {
    if (a.tool.tip === 2) { if (!a.gone.size && items().some(i => i.lock && R.touches(i, a.e.p, 3))) lockTip(); if (a.gone.size) commit(items().filter(i => !a.gone.has(i))); return; } let hit = false, sm = false, held = false; const out = [];
    for (const it of items()) { if (it.lock) { held ||= !hit && R.touches(it, a.e.p, a.e.r); out.push(it); continue; } if (it.t === 'blend') { sm ||= X.hit(R.box(it), X.of(a.e.p, 2, a.e.r)); out.push(it); continue; } if (!R.touches(it, a.e.p, a.e.r)) { out.push(it); continue; } hit = true; const m = it.m || M.id(), inv = M.inv(m); out.push({ ...it, er: [...(it.er || []), { r: a.e.r / M.sc(m), k: a.e.k, soft: a.e.soft, p: M.poly(inv, a.e.p).map(U.r2) }] }); }
    if (sm) out.push({ t: 'erase', e: a.e, ...(a.guard ? { ex: lockKeys() } : {}) }); if (held && !hit && !sm) lockTip(); if (!hit && !sm) return building && rebuild(); commit(out); if (building || a.redo) rebuild(); else if (a.guard) a.wait.then(() => { if (LL && LL === a.LL && items() === out) LL.items = out; }); setTimeout(() => { if (!E.page || act || items() !== out) return; const keep = out.filter(i => !i.er || i.t === 'blend' || !R.empty(i)); if (keep.length !== out.length) { const h = hist.get(E.page.id); setItems(keep); h.s[h.i] = snap(); dirty(); } }, 120);
  }

  /* ---------- esfuminho ---------- */
  function startBlend(e, p, t) { flushWet(); const it = { t: 'blend', size: t.size, int: t.int, tip: t.tip, subs: [{ p: [] }], ...(locked() ? { ex: lockKeys() } : {}) }; const a = act = { k: 'blend', id: e.pointerId, it, len: 0, runs: null }; if (locked()) { a.ready = () => { a.runs = a.LL.T.flatMap(t => t.L.filter(l => !l.lock).map(l => R.blendRun(l.g, it, t.S, t.x, t.y))); smear(a); }; a.wait = guard(a); } else a.runs = targets().map(([g, S, x, y]) => R.blendRun(g, it, S, x, y)); blendTo(e); }
  const smear = a => { if (!a.runs) return; const q = a.it.subs[0].p, from = a.at || 0; for (let i = from; i < q.length; i += 3) for (const r of a.runs) r(q[i], q[i + 1]); a.at = q.length; if (a.guard && from < q.length) { const b = X.of(q.slice(Math.max(0, from - 3)), 3, a.it.size * .6 + 3); for (const t of a.LL.T) R.merge(t.g, t.L, (b.x - t.x) * t.S, (b.y - t.y) * t.S, b.w * t.S + 2, b.h * t.S + 2); } };
  function blendTo(e) { const a = act, p = toPage(e), q = a.it.subs[0].p, n = q.length; if (n) { const d = Math.hypot(p[0] - q[n - 3], p[1] - q[n - 2]); if (d * E.v.s < 1) return; a.len += d; } p[0] = U.r2(p[0]); p[1] = U.r2(p[1]); q.push(p[0], p[1], .5); smear(a); }

  /* ---------- preenchimento ---------- */
  const belowInk = (list, it) => { let i = list.findIndex(x => x.t !== 'img' && x.t !== 'fill'); if (i < 0) i = list.length; return [...list.slice(0, i), it, ...list.slice(i)]; };
  async function fillAt(x, y, t) {
    flushWet(); while (building) await F.wait(10); const L = items(); let top = null; for (let i = L.length - 1; i >= 0; i--) if (!L[i].lock && R.hit(L[i], x, y, 1.2)) { top = L[i]; break; }
    const swap = (a, b) => { commit(L.map(i => i === a ? b : i)); rebuild(); }; if (top?.t === 'text') return top.c === t.c ? 0 : swap(top, { ...top, c: t.c }); if (top?.t === 'fill') return top.c === t.c && top.op === t.op ? 0 : swap(top, { ...top, c: t.c, op: t.op });
    if (top?.t === 'shape' && top.fill) return swap(top, { ...top, fill: t.c }); const c = F.cv(PW, PH), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = bg(); g.fillRect(0, 0, PW, PH); flat(g, PW, PH);
    const img = g.getImageData(0, 0, PW, PH), sx = clamp(x | 0, 0, PW - 1), sy = clamp(y | 0, 0, PH - 1), r = R.flood(img, PW, PH, sx, sy, 10 + t.int * 90); if (r.n < 12) return;
    if (!top) for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if (s.lock || s.t !== 'shape' || s.k === 'line' || s.k === 'curve') continue; const q = M.poly(s.m || M.id(), R.shapePts(s)); if (!U.inPoly(q, x, y)) continue; let ar = 0; for (let j = 0; j < q.length; j += 2) { const k = (j + 2) % q.length; ar += q[j] * q[k + 1] - q[k] * q[j + 1]; } if (Math.abs(r.n / Math.abs(ar / 2) - 1) < .22) return swap(s, { ...s, fill: t.c }); break; }
    const loops = R.trace(R.grow(r.m, PW, PH, 2), PW, PH, 1); if (!loops.length) return; const it = { t: 'fill', c: t.c, op: t.op, loops }; commit(top ? [...L, it] : belowInk(L, it)); rebuild();
  }
  const freeFill = (p, t) => { flushWet(); const l = R.simplify(p, 1.1, true).map(U.r2); if (l.length < 6) return; commit(belowInk(items(), { t: 'fill', c: t.c, op: t.op, loops: [l] })); rebuild(); };

  /* ---------- formas ---------- */
  function startShape(e, p, t) { flushWet(); act = { k: 'shape', id: e.pointerId, tool: t, a: p, raw: [...p], len: 0 }; }
  const shapeOf = (a, p, sh) => { const [x0, y0] = a.a, [x1, y1] = p, t = a.tool, o = { t: 'shape', c: t.c, w: t.size, op: t.op }, near1 = (a, b) => Math.abs(Math.abs(a) - Math.abs(b)) < Math.max(Math.abs(a), Math.abs(b)) * .07, sq = sh || near1(x1 - x0, y1 - y0); let dx = x1 - x0, dy = y1 - y0; if (t.tip === 1 || t.tip === 2) { let g = Math.atan2(dy, dx); const s = Math.round(g / (Math.PI / 12)) * Math.PI / 12, d = Math.hypot(dx, dy); if (sh || Math.abs(g - s) < .035) g = s; return { ...o, k: 'line', pts: [x0, y0, x0 + Math.cos(g) * d, y0 + Math.sin(g) * d], heads: t.tip - 1 }; } if (sq) { const d = Math.max(Math.abs(dx), Math.abs(dy)); dx = d * Math.sign(dx || 1); dy = d * Math.sign(dy || 1); } if (t.tip === 3) return { ...o, k: 'ellipse', cx: x0 + dx / 2, cy: y0 + dy / 2, rx: Math.abs(dx / 2), ry: Math.abs(dy / 2), rot: 0 }; if (t.tip === 4) return { ...o, k: 'poly', pts: [x0, y0, x0 + dx, y0, x0 + dx, y0 + dy, x0, y0 + dy] }; return { ...o, k: 'poly', pts: [x0 + dx / 2, y0, x0 + dx, y0 + dy, x0, y0 + dy] }; };
  const liveItem = it => { const S = E.v.s * dpr, w = liveWin(S); setLive(w, it); R.item(ctx(live), { ...it, op: 1 }, S, w.x, w.y, view()); };
  function shapeTo(e, evs) { const a = act; for (const c of evs) { const p = toPage(c), n = a.raw.length; a.len += Math.hypot(p[0] - a.raw[n - 2], p[1] - a.raw[n - 1]); a.raw.push(...p); } a.it = a.tool.tip === 0 ? { t: 'shape', k: 'curve', pts: a.raw.length > 5 ? a.raw : [...a.raw, ...a.raw], c: a.tool.c, w: a.tool.size, op: a.tool.op } : shapeOf(a, toPage(e), e.shiftKey); if (a.len > 1) liveItem(a.it); }
  function endShape(a) { act = null; let it = a.it; if (it && a.len * E.v.s > 6) { if (a.tool.tip === 0) { const s = R.recognize(a.raw); it = s ? { t: 'shape', c: a.tool.c, w: a.tool.size, op: a.tool.op, ...s } : it; } for (const k of ['cx', 'cy', 'rx', 'ry']) if (it[k] != null) it[k] = U.r2(it[k]); if (it.pts) it.pts = it.pts.map(U.r2); add(it); } clearLive(); }

  /* ---------- régua ---------- */
  const rl = { x: 400, y: 300, a: 0, w: 640, h: 74 }; const placeRuler = () => { ruler.style.transform = `translate(${rl.x - rl.w / 2}px,${rl.y - rl.h / 2}px) rotate(${rl.a}rad)`; ruler.querySelector('output').textContent = Math.round(((-rl.a * 180 / Math.PI) % 180 + 180) % 180) + '°'; };
  function makeRuler() { const r = el('div', { id: 'ruler', style: `width:${rl.w}px;height:${rl.h}px` }, el('i', { class: 'e1' }), el('output'), el('i', { class: 'e2' })); let d = null; r.addEventListener('pointerdown', e => { e.stopPropagation(); r.setPointerCapture(e.pointerId); d = { x: e.clientX, y: e.clientY, r: { ...rl }, end: e.target.tagName === 'I' ? (e.target.className === 'e1' ? -1 : 1) : 0 }; }); r.addEventListener('pointermove', e => { if (!d) return; e.stopPropagation(); if (d.end) { let a = Math.atan2(e.clientY - rl.y, e.clientX - rl.x) + (d.end < 0 ? Math.PI : 0); const s = Math.round(a / (Math.PI / 12)) * Math.PI / 12; rl.a = Math.abs(a - s) < .03 ? s : a; } else { rl.x = d.r.x + e.clientX - d.x; rl.y = d.r.y + e.clientY - d.y; } placeRuler(); }); for (const k of ['pointerup', 'pointercancel']) r.addEventListener(k, () => { d = null; }); r.addEventListener('wheel', e => { e.preventDefault(); rl.a += Math.sign(e.deltaY) * Math.PI / 180; placeRuler(); }, { passive: false }); return r; }
  E.rulerLine = e => { if (!T.ruler) return null; const c = Math.cos(rl.a), s = Math.sin(rl.a), dx = e.clientX - rl.x, dy = e.clientY - rl.y, u = dx * c + dy * s, v = -dx * s + dy * c; if (Math.abs(u) > rl.w / 2 + 30 || Math.abs(v) > rl.h / 2 + 30) return null; const side = Math.sign(v) * (rl.h / 2 + 1), t = T.cur(), off = Math.sign(v) * (t.size * E.v.s * .3); return (x, y) => { const X0 = x * E.v.s + E.v.x - rl.x, Y0 = y * E.v.s + E.v.y - rl.y, q = X0 * c + Y0 * s, w = side + off; return [(rl.x + q * c - w * s - E.v.x) / E.v.s, (rl.y + q * s + w * c - E.v.y) / E.v.s]; }; };

  /* ---------- laço, recorte e seleção ---------- */
  const NS = 'http://www.w3.org/2000/svg', S1 = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; }, scr = ([x, y]) => [x * E.v.s + E.v.x, y * E.v.s + E.v.y];
  /* lupa da borracha: amplia o papel em volta do ponto que está sendo apagado, sempre fora do dedo */
  let lens, lensRaf = 0; const LR = 62, lensOff = () => { cancelAnimationFrame(lensRaf); lensRaf = 0; lens?.classList.remove('on'); };
  const lensAt = e => { if (!T.lens() || act.k === 'erase' && (e.pointerType === 'mouse' || Math.hypot(e.clientX - (act.x0 ??= e.clientX), e.clientY - (act.y0 ??= e.clientY)) < 5 && !lens.classList.contains('on'))) return; const x = e.clientX, y = e.clientY, a = act, mouse = e.pointerType === 'mouse'; lensRaf ||= requestAnimationFrame(() => {
    lensRaf = 0; if (act !== a || a.k !== 'erase') return; const rr = a.tool.tip !== 2 ? a.e.r : 0, n = LR * 2, k = Math.min(3, Math.max(2, dpr)), z = Math.max(E.v.s, Math.min(E.v.s * 2.3, rr ? LR * .72 / rr : 1e9)), c = toPage({ clientX: x, clientY: y }); if (lens.width !== n * k) lens.width = lens.height = n * k; const g = ctx(lens), set = () => g.setTransform(k * z, 0, 0, k * z, k * (LR - c[0] * z), k * (LR - c[1] * z));
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillRect(0, 0, n * k, n * k); set(); g.imageSmoothingQuality = 'high'; g.drawImage(paperC, 0, 0, PW, PH); flat(g, PW, PH); if (E.finish()) { g.save(); g.beginPath(); g.rect(0, 0, PW, PH); g.clip(); F.finish.over(g, PW, PH, E.finish()); g.restore(); }
    const tint = getComputedStyle(document.documentElement).getPropertyValue('--tint') || '#2f6f5e'; g.beginPath(); if (rr) g.arc(c[0], c[1], rr, 0, 7); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 4.5 / z; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(); g.lineWidth = 2.2 / z; g.strokeStyle = tint; g.stroke();
    g.setTransform(k, 0, 0, k, 0, 0); for (const [w, s] of [[3.5, 'rgba(255,255,255,.9)'], [1.4, '#16181d']]) { g.beginPath(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(LR + i * 4, LR + j * 4); g.lineTo(LR + i * 12, LR + j * 12); } g.lineWidth = w; g.strokeStyle = s; g.stroke(); }
    const gap = mouse ? 26 : 46; let lx = x, ly = y - gap - LR; if (ly < LR + 8) { ly = Math.max(LR + 8, y - 20); lx = x + (x > W / 2 ? -1 : 1) * (gap + LR + 8); } lens.style.transform = `translate(${clamp(lx, LR + 8, W - LR - 8) - LR}px,${ly - LR}px)`; lens.classList.add('on');
  }); };
  const drawLasso = (a, fill) => { let d = ''; for (let i = 0; i < a.length; i += 2) d += (i ? 'L' : 'M') + scr([a[i], a[i + 1]]).map(v => v.toFixed(1)).join(' '); const f = cutting() && fpts(); ov.replaceChildren(...(f ? [S1('path', { d: `M${f.nw}L${f.ne}L${f.se}L${f.sw}Z`, class: 'fr cr' })] : []), S1('path', { d: d + 'Z', class: fill ? 'ff' : 'la', ...(fill ? { fill } : {}) })); };
  /* tesoura: só corta o objeto escolhido. Enquanto ele é o alvo, a barra de ações e as alças somem para deixar o espaço livre;
     depois do corte, a parte recortada volta a ser uma seleção comum (fresh), pronta para mover */
  const cutting = () => !!E.sel && T.tool === 'tesoura' && !E.sel.fresh && !E.sel.more && T.cur().tip !== 1, aim = () => { E.sel.fresh = false; E.sel.crop = false; selC.style.clipPath = ''; drawBar(); drawSel(); };
  const tapCut = q => { const it = E.itemAt(q[0], q[1], 10); if (!it) { if (E.sel) E.deselect(); else elsewhere(q); return; } if (it.lock) return lockTip(); if (cutting() && E.sel.set.has(it)) { if (T.cur().tip === 2 && ![...E.sel.set].some(i => i.rim)) sticker(items(), [...E.sel.set]); return; } E.select([it]); aim(); if (T.cur().tip === 2) F.toast('Circule a parte, ou toque de novo para usar tudo.'); };
  function endLasso(raw, rect, more) {
    const cut = !more && T.tool === 'tesoura' && T.cur().tip !== 1, only = cut && E.sel ? new Set(E.sel.set) : null; if (cut) { if (spread(raw) < 14 / E.v.s) return tapCut(raw); if (!only) return F.toast('Toque primeiro no objeto que você quer cortar.'); }
    const stick = !more && T.tool === 'tesoura' && T.cur().tip === 2; let p = rect ? raw.map(U.r2) : R.simplify(raw, 1, true).map(U.r2); if (spread(raw) < 14 / E.v.s) { if (T.tool === 'mao') return elsewhere(raw); const it = E.itemAt(raw[0], raw[1]); if (!it) return elsewhere(raw); if (it) stick && !it.lock && !E.mates([it]).some(i => i.rim) ? sticker(items(), E.mates([it])) : E.select([it]); return; } if (stick) p = R.soften(p, rect ? clamp(Math.min(X.of(p, 2).w, X.of(p, 2).h) * .07, 7, 24) : clamp(spread(raw) * .042, 6, 26)).map(U.r2); if (p.length < 6) return; const whole = more || T.tool === 'mao' || T.cur().tip === 1, box = X.of(p, 2), out = [], sel = [], pr = probe(p); let held = false;
    for (const it of items()) { if (only && !only.has(it)) { out.push(it); continue; } if (it.lock) { held ||= X.hit(R.box(it), box); out.push(it); continue; }
      if (it.t === 'erase' || !X.hit(R.box(it), box)) { out.push(it); continue; } const m = it.m || M.id(), q = it.t === 'stroke' || it.t === 'blend' ? it.subs.flatMap(s => { const o = []; for (let i = 0; i < s.p.length; i += 3) o.push(...M.ap(m, s.p[i], s.p[i + 1])); return o; }) : M.poly(m, it.t === 'fill' ? it.loops.flat() : it.t === 'shape' ? R.shapePts(it) : X.pts(R.local(it))); let inn = 0; const n = q.length / 2; for (let i = 0; i < n; i++) if (U.inPoly(p, q[i * 2], q[i * 2 + 1])) inn++;
      if (it.t === 'blend') { out.push(it); if (inn > n / 2) sel.push(it); continue; } let full = inn === n; if (full && it.t === 'stroke') { const b = R.box(it); full = X.pts(b).reduce((a, _, i, l) => i % 2 ? a : a + (U.inPoly(p, l[i], l[i + 1]) ? 1 : 0), 0) === 4 || edge(q, p) > B.all[it.tool].raio(it.size, it.tip) * M.sc(m) * .7; } if (full) { out.push(it); sel.push(it); continue; }
      let hit = inn > 0; if (!hit) for (let i = 0; i < pr.length && !hit; i += 2) hit = R.hit(it, pr[i], pr[i + 1], 3); if (!hit) { const c = X.cut(R.box(it), box); hit = U.inPoly(p, c.x + c.w / 2, c.y + c.h / 2) && R.hit(it, c.x + c.w / 2, c.y + c.h / 2, 2); } if (!hit) { out.push(it); continue; } if (whole) { out.push(it); sel.push(it); continue; }
      const lp = M.poly(M.inv(m), p).map(U.r2), a = { ...it, clip: [...(it.clip || []), { p: lp, out: true }] }, b = { ...it, clip: [...(it.clip || []), { p: lp }] }, ea = R.empty(a), eb = R.empty(b); if (eb) out.push(it); else if (ea) { out.push(it); sel.push(it); } else { out.push(a, b); sel.push(b); }
    }
    if (!sel.some(i => i.t !== 'blend')) return held ? lockTip() : cut && F.toast('O corte não passou pelo objeto selecionado.'), more && drawSel(); if (more) return setMore([...E.sel.set, ...sel]); if (!whole) split(out, sel); if (stick) return sticker(out, sel); if (out.length !== items().length) commit(out); E.select(sel);
  }

  /* somar objetos à seleção: cada toque põe ou tira um objeto; circular soma tudo o que estiver dentro */
  const units = s => { const u = new Map(); for (const i of s) if (i.t !== 'blend') { const k = i.g ? i.g[0] : i; u.set(k, X.uni(u.get(k), R.box(i))); } return [...u.values()]; };
  const setMore = list => { E.select(list); E.sel.more = true; drawBar(); drawSel(); };
  function endMore(a) { if (!E.sel) return; if (spread(a.p) >= 14 / E.v.s) return endLasso(a.p, a.o && a.p.length > 2, true); const it = E.itemAt(a.p[0], a.p[1], a.tol); if (!it) return drawSel(); if (it.lock) return lockTip(), drawSel(); const m = new Set(E.mates([it])), s = E.sel.set; if (!s.has(it)) return setMore([...s, ...m]); const l = [...s].filter(i => !m.has(i)); l.some(i => i.t !== 'blend') ? setMore(l) : E.deselect(); }
  E.more = on => { const s = E.sel; if (!s || s.lock) return; s.more = on ?? !s.more; s.crop = false; drawBar(); drawSel(); if (s.more) F.toast('Toque nos outros objetos para somar.'); };
  E.ungroup = () => { const s = E.sel; if (!s || s.lock || ![...s.set].some(i => i.g)) return; s.more = false; replaceSel(i => { if (!i.g) return i; const { g, ...o } = i; return g.length > 1 ? { ...o, g: g.slice(1) } : o; }); F.toast('Desagrupado.', 'Desfazer', E.undo); };

  /* grupos: `g` guarda os grupos do item, do mais externo ao mais interno. O que está no mesmo grupo é selecionado junto. */
  E.mates = list => { const s = new Set(list), g = new Set(list.map(i => i.g?.[0]).filter(Boolean)); return items().filter(i => s.has(i) || g.has(i.g?.[0])); };
  const regroup = list => { const n = new Map(); return list.map(i => { if (!i.g) return i; const k = i.g[0]; if (!n.has(k)) n.set(k, U.uid()); return { ...i, g: [n.get(k), ...i.g.slice(1)] }; }); };
  /* quando a tesoura leva só uma parte de um grupo, essa parte passa a ser um grupo próprio */
  const split = (out, sel) => { const s = new Set(sel), part = new Set(out.filter(i => i.g && !s.has(i)).map(i => i.g[0])), old = sel.filter(i => i.g && part.has(i.g[0])), nw = regroup(old); old.forEach((o, i) => { out[out.indexOf(o)] = nw[i]; sel[sel.indexOf(o)] = nw[i]; }); };

  /* adesivo: arredonda as bordas do recorte e põe por baixo uma silhueta branca um pouco maior */
  function sticker(list, sel) {
    const pcs = sel.filter(i => !i.rim), solid = pcs.filter(i => i.t !== 'blend'); if (!solid.length) return; const loops = R.outline(solid); if (!loops.length) return; const b = loops.reduce((a, l) => X.uni(a, X.of(l, 2)), null), id = U.uid(), gone = new Set(sel.filter(i => i.rim));
    const path = loops.flatMap((l, i) => i ? [loops[0][0], loops[0][1], ...l, l[0], l[1], loops[0][0], loops[0][1]] : [...l, l[0], l[1]]), map = new Map(pcs.map(i => [i, { ...i, g: [id, ...(gone.size ? [] : i.g || [])], ...(i.t === 'img' ? { clip: [...(i.clip || []), { p: M.poly(M.inv(i.m || M.id()), path).map(U.r2) }] } : {}) }]));
    const rim = { t: 'fill', c: '#ffffff', op: 1, rim: U.r2(clamp(Math.max(b.w, b.h) * .017, 5.5, 11)), loops, g: [id] }, out = []; let put = false; for (const i of list) { if (gone.has(i)) continue; const n = map.get(i); if (n && !put) { put = true; out.push(rim); } out.push(n || i); }
    commit(out); E.select([rim]); F.toast('Adesivo criado. Escolha uma cor para mudar o contorno.');
  }
  const probe = p => { const o = [], b = X.of(p, 2), st = Math.max(7, (b.w + b.h) / 160), n = p.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], k = Math.max(1, Math.round(Math.hypot(dx, dy) / st)); for (let q = 0; q < k; q++) o.push(p[i] + dx * q / k, p[i + 1] + dy * q / k); } return o; };
  const edge = (q, p) => { let d = 1e9; for (let i = 0; i < q.length; i += 8) for (let j = 0; j < p.length; j += 2) { const k = (j + 2) % p.length; d = Math.min(d, U.segDist(q[i], q[i + 1], p[j], p[j + 1], p[k], p[k + 1])); } return d; };
  E.select = list => { flushWet(); list = E.mates(list); if (!list.length) return; if (E.sel) E.deselect(true); const one = list.length === 1 && list[0].t !== 'stroke' ? list[0] : null; let b = null; for (const i of list) b = X.uni(b, R.box(i)); E.sel = { lock: list.some(i => i.lock) || R.layState(LY(), layer()).lock, set: new Set(list), d: M.id(), F: one ? one.m || M.id() : M.id(), box: one ? R.local(one) : b, one, crop: false, fresh: true }; rebuild(); renderSel(); drawBar(); drawSel(); root.classList.add('selon'); F.emit('sel'); };
  E.deselect = quiet => { if (!E.sel) return; if (E.sel.sv) svClose(); E.sel = null; ov.replaceChildren(); bar.classList.remove('on'); root.classList.remove('selon'); const hide = () => { if (!E.sel) selC.style.display = 'none'; }; if (!quiet && E.page) rebuild().then(hide); else hide(); F.emit('sel'); };
  const renderSel = tmp => { const s = E.sel; if (!s) return; if (!tmp && s.sv) tmp = svShown(); const list = tmp || items().filter(i => s.set.has(i)); let b = null; for (const i of list) b = X.uni(b, R.box(i)); s.b = b; let S = Math.min(E.v.s * dpr, Math.sqrt(12e6 / Math.max(1, b.w * b.h))); selC.width = Math.ceil(b.w * S) + 2; selC.height = Math.ceil(b.h * S) + 2; s.S = S; const g = ctx(selC); for (const it of list) R.item(g, it, S, b.x, b.y); selC.style.display = 'block'; };
  const fpts = () => { const s = E.sel, m = M.mul(s.d, s.F), b = s.box, q = (x, y) => scr(M.ap(m, b.x + b.w * x, b.y + b.h * y)); return { nw: q(0, 0), ne: q(1, 0), se: q(1, 1), sw: q(0, 1), n: q(.5, 0), e: q(1, .5), s: q(.5, 1), w: q(0, .5), c: q(.5, .5) }; };
  const knob = f => { const a = Math.atan2(f.n[1] - f.c[1], f.n[0] - f.c[0]); return [f.n[0] + Math.cos(a) * 32, f.n[1] + Math.sin(a) * 32]; };
  const sides = () => { const t = E.sel.one?.t; return t === 'text' ? ['e', 'w'] : t === 'img' || t === 'shape' || t === 'fill' ? ['n', 'e', 's', 'w'] : []; };
  /* em texto baixinho, as alças dos lados ficam um pouco para fora, longe dos cantos */
  const grip = (f, h) => { if (E.sel.one?.t !== 'text' || !'ew'.includes(h) || Math.hypot(f.sw[0] - f.nw[0], f.sw[1] - f.nw[1]) > 46) return f[h]; const a = Math.atan2(f.e[1] - f.w[1], f.e[0] - f.w[0]), k = h === 'e' ? 17 : -17; return [f[h][0] + Math.cos(a) * k, f[h][1] + Math.sin(a) * k]; };
  /* guia: linha de lado a lado, medida entre objetos ou contorno do objeto de mesmo tamanho, com o nome ao lado */
  const guide = (g, n) => {
    const tag = (x, y, t) => { const w = t.length * 6.7 + 20, q = S1('text', { x: clamp(x, w / 2 + 6, W - w / 2 - 6), y: clamp(y, 18, H - 12) + 4.500, class: 'gt' }); q.textContent = t; n.push(S1('rect', { x: q.getAttribute('x') - w / 2, y: q.getAttribute('y') - 16, width: w, height: 23, rx: 11.500, class: 'gtb' }), q); }, x = g.ax === 'x';
    if (g.l) { const a = scr([g.l[0], g.l[1]]), b = scr([g.l[2], g.l[3]]); n.push(S1('path', { d: `M${a}L${b}`, class: g.f ? 'gd f' : g.p ? 'gd p' : 'gd' })); if (g.t) x ? tag(a[0], Math.max(a[1], F.scr().small ? 0 : 76) + 20, g.t) : tag(a[0] + 74, a[1], g.t); }
    else if (g.g) { const a = scr([g.g[0], g.g[1]]), b = scr([g.g[2], g.g[3]]), k = x ? [0, 6] : [6, 0]; n.push(S1('path', { d: `M${a}L${b}M${a[0] - k[0]} ${a[1] - k[1]}L${a[0] + k[0]} ${a[1] + k[1]}M${b[0] - k[0]} ${b[1] - k[1]}L${b[0] + k[0]} ${b[1] + k[1]}`, class: 'gd p' })); if (g.t) x ? tag((a[0] + b[0]) / 2, a[1] - 24, g.t) : tag(a[0] + 68, (a[1] + b[1]) / 2, g.t); }
    else if (g.b) { const a = scr([g.b.x, g.b.y]), b = scr([g.b.x + g.b.w, g.b.y + g.b.h]); n.push(S1('rect', { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1], rx: 3, class: 'gz' })); tag((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (g.t.includes('alt') ? 26 : 0), g.t); }
  };
  function drawSel(guides) {
    const s = E.sel; if (!s) return; const v = E.v, m = M.mul([v.s, 0, 0, v.s, v.x, v.y], M.mul(s.d, [1 / s.S, 0, 0, 1 / s.S, s.b.x, s.b.y])); selC.style.transform = `matrix(${m.join(',')})`; if (s.sv) return drawSv(); if (s.more) { ov.replaceChildren(...units(s.set).map(b => { const p = X.pts(b), q = i => scr([p[i], p[i + 1]]); return S1('path', { d: `M${q(0)}L${q(2)}L${q(4)}L${q(6)}Z`, class: 'fr cr' }); })); const f = fpts(); return placeBar(f, f.n); } const calm = s.lock || cutting(), f = fpts(), k = knob(f), n = [S1('path', { d: `M${f.nw}L${f.ne}L${f.se}L${f.sw}Z`, class: s.crop || calm ? 'fr cr' : 'fr' })]; if (!s.crop && !calm) n.push(S1('path', { d: `M${f.n}L${k}`, class: 'fr' }), S1('circle', { cx: k[0], cy: k[1], r: 6, class: 'hd' })); for (const h of calm ? [] : s.crop ? ['n', 'e', 's', 'w'] : ['nw', 'ne', 'se', 'sw', ...sides()]) if (h.length < 2 && s.one?.t === 'text') { const a = Math.atan2(f.sw[1] - f.nw[1], f.sw[0] - f.nw[0]), z = 8, o = grip(f, h), d = `M${o[0] - Math.cos(a) * z} ${o[1] - Math.sin(a) * z}L${o[0] + Math.cos(a) * z} ${o[1] + Math.sin(a) * z}`; n.push(S1('path', { d, class: 'pl' }), S1('path', { d, class: 'pl in' })); } else n.push(S1('circle', { cx: f[h][0], cy: f[h][1], r: h.length > 1 ? 6 : 4.5, class: 'hd' })); for (const h of ends()) n.push(S1('circle', { cx: h.q[0], cy: h.q[1], r: 7, class: h.z ? 'en on' : 'en' })); for (const g of guides || []) guide(g, n); ov.replaceChildren(...n); placeBar(f, k);
  }
  const placeBar = (f, k) => { if (!bar.childElementCount) return; const all = [f.nw, f.ne, f.se, f.sw, k], x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1])), w = bar.offsetWidth, ld = F.scr().land, lo = ld ? 6 : 56, lim = H - (ld ? 70 : document.body.classList.contains('notray') ? 60 : 230); let y = y0 - bar.offsetHeight - 10; if (y < lo) y = Math.min(y1 + 14, lim); bar.style.transform = `translate(${clamp((x0 + x1) / 2 - w / 2, 8, W - w - 8)}px,${Math.max(y, lo)}px)`; bar.classList.toggle('on', act?.k !== 'xform' && act?.k !== 'pinch' && act?.k !== 'end' && !cutting()); };
  function drawBar() { if (E.sel.sv) return bar.replaceChildren(); const s = E.sel, o = s.one, b = (i, l, f, t) => { const q = F.btn(i, l, f); if (t) q.append(F.el('span', null, t)); return q; }; bar.classList.toggle('lb', !s.more && !s.crop); if (s.lock) { bar.replaceChildren(b('unlock', 'Desbloquear (L)', () => E.lockSel(false), 'Desbloquear'), b('copy', 'Copiar (Ctrl+C)', E.copy, 'Copiar'), b('dup', 'Duplicar sem bloqueio', () => E.dup(), 'Duplicar')); return; } const n = units(s.set).length;
    if (s.more) return bar.replaceChildren(F.el('span', { class: 'lkd' }, n > 1 ? n + ' objetos' : '1 objeto'), b('check', 'Concluir', () => E.more(false)));
    if (s.crop) return bar.replaceChildren(F.el('span', { class: 'lkd' }, 'Arraste as bordas'), b('check', 'Concluir corte', () => { s.crop = false; drawBar(); drawSel(); }));
    const small = W < 900, tight = small, crop = () => { s.crop = true; drawBar(); drawSel(); }, flip = () => { const f = X.of(X.pts(s.b), 2), c = f.x + f.w / 2; s.d = M.mul([-1, 0, 0, 1, 2 * c, 0], s.d); endXform(); };
    const ink = smoothable().length > 0, more = [...(ink && small ? [['align', 'Alinhar', () => alignMenu(bar)]] : []), ...(tight ? [['lock', 'Bloquear', () => E.lockSel(true)]] : []), ['front', 'Trazer para a frente', () => E.order(1), 'Frente'], ['back', 'Enviar para trás', () => E.order(-1), 'Trás'], ['flip', 'Espelhar', flip], ['layers', 'Mudar de camada', e => F.layers.pick(bar), 'Camada'], ...(o?.t === 'img' ? [['crop', 'Cortar bordas', crop, 'Cortar']] : []), ...([...s.set].some(i => (i.op ?? 1) < 1) ? [['dim', 'Tirar transparência', () => replaceSel(i => i.op == null ? i : { ...i, op: 1 }), 'Opaco']] : []), ...(s.set.size > 1 && [...s.set].some(i => i.g) ? [['ungroup', 'Separar objetos', E.ungroup, 'Separar']] : []), ...(o?.k === 'line' ? [['arrow', 'Ponta de seta', () => replaceSel(i => ({ ...i, heads: ((i.heads || 0) + 1) % 3 })), 'Seta']] : []), ...(o?.t === 'shape' && ['ellipse', 'poly'].includes(o.k) ? [['bucket', o.fill ? 'Tirar preenchimento' : 'Preencher', () => replaceSel(i => ({ ...i, fill: i.fill ? null : T.color })), o.fill ? 'Sem cor' : 'Preencher']] : [])];
    const menu = e => { if (document.querySelector('.pop[data-k=sm]')) return T.closePop(); T.openPop('sm', e.currentTarget, ...more.map(([ic, t, f]) => F.el('button', { type: 'button', class: 'mi', html: F.ico(ic, 18), onclick: e => { T.closePop(); f(e); } }, F.el('span', null, t)))); };
    bar.replaceChildren(...(o?.t === 'text' ? [b('pen', 'Editar texto', () => writeText({ it: o }), 'Editar')] : []), b('copy', 'Copiar (Ctrl+C)', E.copy, 'Copiar'), b('dup', 'Duplicar (Ctrl+D)', () => E.dup(), 'Duplicar'), ...(ink ? [b('calm', 'Suavizar (Y)', E.refine, 'Suavizar')] : []), ...(canUnite() ? [b('join', 'Unir as pontas (J)', unite, 'Unir')] : []), b('multi', 'Selecionar mais objetos', () => E.more(true), 'Vários'), ...(ink && small ? [] : [b('align', 'Alinhar e igualar tamanhos', e => alignMenu(e.currentTarget), 'Alinhar')]),
      ...(tight ? [] : [b('lock', 'Bloquear (L)', () => E.lockSel(true), 'Bloquear')]),
      ...(small ? [b('dots', 'Mais opções', menu, 'Mais')] : more.map(([ic, t, f, l]) => b(ic, t, f, l || t))), b('trash', 'Excluir (Delete)', () => E.del(), 'Excluir'));
  }
  /* ---------- alinhar: na página, em uma das folhas ou entre os objetos escolhidos; um grupo conta como um objeto só ---------- */
  let area = 'pg'; const parts = () => { const u = new Map(); for (const i of items()) if (E.sel.set.has(i) && i.t !== 'blend' && i.t !== 'erase') { const k = i.g ? i.g[0] : i; (u.get(k) || u.set(k, []).get(k)).push(i); } return [...u.values()].map(l => ({ l, b: l.reduce((b, i) => X.uni(b, R.box(i)), null) })); };
  const r5 = m => m.map(v => Math.round(v * 1e5) / 1e5), put = P => { const by = new Map(); P.forEach(({ l, D, one }) => l.forEach(i => by.set(i, one || { ...i, m: r5(M.mul(D, i.m || M.id())) }))); if (E.sel.set.size === 1) replaceSel(i => by.get(i) || i); else { replaceSel(i => by.get(i) || i); refit(); } placeAl(); };
  E.align = (k, where = 'pg') => { if (!E.sel || E.sel.lock) return; const P = parts(), d = F.align.to(P.map(p => p.b), k, F.align.areas[where]); put(P.map((p, i) => ({ l: p.l, D: M.tr(...d[i]) }))); };
  E.spread = ax => { const P = parts(); if (P.length < 3) return; const d = F.align.spread(P.map(p => p.b), ax); put(P.map((p, i) => ({ l: p.l, D: M.tr(...d[i]) }))); };
  /* a maior medida vale para todos. Foto nunca é esticada: em "mesmo tamanho", a sobra é cortada (e volta em Cortar) */
  E.same = k => {
    const P = parts(); if (P.length < 2) return; const mw = Math.max(...P.map(p => p.b.w)), mh = Math.max(...P.map(p => p.b.h));
    put(P.map(({ l, b }) => { const c = [b.x + b.w / 2, b.y + b.h / 2], q = l[0]; if (k !== 'b') { const z = k === 'w' ? mw / b.w : mh / b.h; return { l, D: M.about(c[0], c[1], z, z, 0) }; }
      const flat = l.length === 1 && (m => Math.abs(m[1]) + Math.abs(m[2]) < 1e-3)(q.m || M.id()); if (flat && q.t === 'img' && !q.clip) { const o = R.local(q), z = mw / mh, w = Math.min(o.w, o.h * z), h = w / z, crop = { x: o.x + (o.w - w) / 2, y: o.y + (o.h - h) / 2, w, h }, m = q.m || M.id(), sx = Math.sign(m[0]) * mw / w, sy = Math.sign(m[3]) * mh / h; return { l, one: { ...q, crop, m: r5([sx, 0, 0, sy, c[0] - sx * (crop.x + w / 2), c[1] - sy * (crop.y + h / 2)]) } }; }
      if (flat && (q.t === 'shape' || q.t === 'fill')) return { l, D: M.about(c[0], c[1], mw / b.w, mh / b.h, 0) }; const z = Math.min(mw / b.w, mh / b.h); return { l, D: M.about(c[0], c[1], z, z, 0) }; }));
  };
  const placeAl = () => {
    const pop = document.querySelector('.pop[data-k=al]'); if (!pop || !E.sel) return; const w = pop.offsetWidth, st = pop.style, f = fpts(), xs = [f.nw, f.ne, f.se, f.sw].map(p => p[0]), ys = [f.nw, f.ne, f.se, f.sw].map(p => p[1]), l = Math.min(...xs), rr = Math.max(...xs), g = F.scr();
    st.maxHeight = H - 20 + 'px'; if (g.small) Object.assign(st, { left: '8px', right: '8px', width: 'auto', maxWidth: 'none', top: 'auto', bottom: '8px', maxHeight: H * .62 + 'px' }); else { const x = W - rr > w + 34 ? rr + 26 : l > w + 34 ? l - w - 26 : (l + rr) / 2 > W / 2 ? 12 : W - w - 12; st.bottom = 'auto'; st.left = x + 'px'; st.top = clamp((Math.min(...ys) + Math.max(...ys)) / 2 - pop.offsetHeight / 2, 10, Math.max(10, H - pop.offsetHeight - 10)) + 'px'; }
  };
  function alignMenu(at) {
    if (document.querySelector('.pop[data-k=al]')) return T.closePop(); const n = parts().length, tx = [...E.sel.set].filter(i => i.t === 'text'), names = [['pg', 'Página'], ['fe', 'Folha esq.'], ['fd', 'Folha dir.'], ...(n > 1 ? [['', 'Entre si']] : [])]; if (n > 1 && area === 'pg') area = ''; if (n < 2 && !area) area = 'pg';
    const row = (...l) => F.el('div', { class: 'alr' }, ...l.map(([ic, t, f]) => { const q = F.btn(ic, t, () => { if (E.sel && !E.sel.lock) f(); }); return q; })), cap = t => F.el('p', { class: 'cap' }, t), cur = tx[0]?.al || 0; let al = cur;
    T.openPop('al', at, F.el('h3', null, 'Alinhar'), T.chips(names.map(x => x[1]), Math.max(0, names.findIndex(x => x[0] === area)), i => { area = names[i][0]; }),
      row(['alL', 'À esquerda', () => E.align('l', area)], ['alC', 'Ao centro, na horizontal', () => E.align('c', area)], ['alR', 'À direita', () => E.align('r', area)], ['alT', 'No topo', () => E.align('t', area)], ['alM', 'Ao meio, na vertical', () => E.align('m', area)], ['alB', 'Embaixo', () => E.align('b', area)]),
      ...(n > 1 ? [cap('Igualar pelo maior'), row(['szW', 'Mesma largura', () => E.same('w')], ['szH', 'Mesma altura', () => E.same('h')], ['szB', 'Mesmo tamanho', () => E.same('b')])] : []), ...(n > 2 ? [cap('Espaços iguais'), row(['dsH', 'Distribuir na horizontal', () => E.spread('x')], ['dsV', 'Distribuir na vertical', () => E.spread('y')])] : []),
      ...(tx.length ? [cap('Linhas do texto'), F.text.aligns(() => al, i => { al = i; replaceSel(t => { if (t.t !== 'text') return t; const k = F.text.layout({ ...t, al: i }); k.m = r5(M.mul(t.m || M.id(), M.tr((t.w - k.w) * F.text.off(i), 0))); return k; }); if (E.sel.set.size > 1) refit(); })] : []));
    /* o menu fica ao lado da seleção (ou embaixo, no celular em pé) para não cobrir o que está sendo alinhado */
    placeAl();
  }
  const replaceSel = fn => { const s = E.sel, map = new Map(); for (const i of s.set) map.set(i, fn(i)); const list = items().map(i => map.get(i) || i); s.set = new Set(map.values()); if (s.one) { s.one = map.get(s.one); s.box = R.local(s.one); s.F = s.one.m || M.id(); } commit(list); s.d = M.id(); renderSel(); drawBar(); drawSel(); };
  /* ---------- pontas do traço: arrastar uma até a outra fecha o desenho, sem mudar a forma feita à mão ---------- */
  const JN = F.join, lone = () => { const s = E.sel; if (!s || s.lock || s.more || cutting() || s.set.size !== 1) return null; const it = [...s.set][0]; return it.t === 'stroke' && it.subs.length <= 6 ? it : null; }, closed = u => u.z || JN.len(u.p) > 0 && Math.hypot(u.p[0] - u.p[u.p.length - 3], u.p[1] - u.p[u.p.length - 2]) < .5;
  const ends = () => { const it = lone(); if (!it) return []; const m = M.mul(E.sel.d, it.m || M.id()), o = []; it.subs.forEach((u, k) => { if (!JN.can(u)) return; const p = JN.core(u), n = p.length; if (!u.z) o.push({ it, k, e: 0, q: scr(M.ap(m, p[0], p[1])) }); o.push({ it, k, e: 1, z: u.z, q: scr(M.ap(m, p[n - 3], p[n - 2])) }); }); return o; };
  const endAt = e => { let t = e.pointerType === 'mouse' ? 11 : 24, b = null; if (E.sel.b) t = Math.min(t, Math.max(8, Math.max(E.sel.b.w, E.sel.b.h) * E.v.s * .24)); for (const h of ends()) { const d = Math.hypot(e.clientX - h.q[0], e.clientY - h.q[1]); if (d < t) { t = d; b = h; } } return b; };
  function startEnd(e, h) {
    const u = h.it.subs[h.k], m = h.it.m || M.id(), p = JN.core(u), n = p.length, mine = [M.ap(m, ...(h.e ? [p[0], p[1]] : [p[n - 3], p[n - 2]]))], near = []; for (const it of items()) if (it !== h.it && it.t === 'stroke' && near.length < 400) for (const s of it.subs) if (s.p.length > 5 && !s.z) { const c = it.m || M.id(); near.push(Object.assign(M.ap(c, s.p[0], s.p[1]), { it }), Object.assign(M.ap(c, s.p[s.p.length - 3], s.p[s.p.length - 2]), { it })); }
    const g = toPage(e), f = M.ap(m, ...(h.e ? [p[n - 3], p[n - 2]] : [p[0], p[1]])); act = { k: 'end', id: e.pointerId, h, p, m, mine, near, off: [f[0] - g[0], f[1] - g[1]], sx: e.clientX, sy: e.clientY, t: e.pointerType === 'mouse' ? 13 : 20, ms: 0 }; bar.classList.remove('on');
  }
  const endItem = a => { const u = a.h.it.subs[a.h.k], q = M.ap(M.inv(a.m), ...a.q); let r; if (a.on === 2) r = JN.close(a.p, cover(a.h.it), false, a.h.e, a.h.it.size); else r = { p: JN.pull(a.p, a.h.e, q, a.h.it.size).map(U.r2) }; const v = { ...u, ...r }; if (a.on !== 2) delete v.z; return { ...a.h.it, subs: a.h.it.subs.map((s, i) => i === a.h.k ? v : s) }; };
  let endRaf = 0; function moveEnd(e) {
    const a = act; if (!a.mv && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) < 3) return; a.mv = true; const g = toPage(e); let q = [g[0] + a.off[0], g[1] + a.off[1]], on = 0, t = a.t / E.v.s; if (!e.ctrlKey && !e.metaKey) for (const [l, w] of [[a.near, 1], [a.mine, 2]]) for (const c of l) { const d = Math.hypot(c[0] - g[0] - a.off[0], c[1] - g[1] - a.off[1]); if (d < t) { t = d; q = c; on = w; } }
    if (on && !a.on) navigator.vibrate?.(8); a.on = on; a.q = q; a.to = on === 1 ? q.it : null; endRaf ||= requestAnimationFrame(() => { endRaf = 0; if (act === a) showEnd(a); });
  }
  /* o traço é refeito de verdade enquanto se arrasta; nos instrumentos pesados, uma linha guia mostra o caminho */
  function showEnd(a) {
    const it = endItem(a), n = []; if (a.ms < 34) { const t0 = performance.now(); renderSel([it]); a.ms = a.ms * .6 + (performance.now() - t0) * .4; const s = E.sel, v = E.v; selC.style.transform = `matrix(${[v.s / s.S, 0, 0, v.s / s.S, v.x + s.b.x * v.s, v.y + s.b.y * v.s].join(',')})`; }
    else { selC.style.opacity = .25; const p = JN.core(it.subs[a.h.k]); let d = ''; for (let i = 0; i < p.length; i += 3) { const c = scr(M.ap(a.m, p[i], p[i + 1])); d += (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1); } n.push(S1('path', { d, class: 'gl' })); }
    const o = scr(a.mine[0]), c = scr(a.q); n.push(S1('circle', { cx: o[0], cy: o[1], r: a.on === 2 ? 12 : 7, class: a.on === 2 ? 'en on' : 'en' }), S1('circle', { cx: c[0], cy: c[1], r: 7, class: 'en' })); if (a.on === 1) n.push(S1('circle', { cx: c[0], cy: c[1], r: 12, class: 'en on' })); ov.replaceChildren(...n);
  }
  const endEnd = a => { selC.style.opacity = ''; if (!a.mv) { renderSel(); return drawSel(); } let it = endItem(a); E.sel.d = M.id(); if (it.sm && a.on) { const o = SM.opts(T.cfg(it.tool)), z = E.v.s;
      if (a.on === 2) it = sealed(it, o); else if (a.to && single(it) && single(a.to) && !it.g && !a.to.g && a.to.sm && styleOf(it) === styleOf(a.to) && !a.to.subs[0].z) { const c = SM.chain([{ p: moved(it.subs[0].p, it.m) }, { p: moved(a.to.subs[0].p, a.to.m) }], z, o, { near: 4, part: .4 }); if (c.used.length > 1) { const { m, ...q } = it, n = { ...q, subs: [bare(SM.make(it.subs[0].c, c.p, z, o, cover(it), { nodes: c.j }))] }, old = a.h.it, to = a.to; E.deselect(true); commit(items().filter(i => i !== to).map(i => i === old ? n : i)); return E.select([n]); } } }
    replaceSel(() => it); refit(); };
  /* contorno que acabou de ser fechado: a emenda deixa de existir como ponto especial e a curva passa por ela */
  const sealed = (it, o) => ({ ...it, subs: it.subs.map(u => u.z ? bare(SM.make(u.c, SM.core(u), E.v.s * M.sc(it.m || M.id()), o, cover(it), { loop: true, keep: null })) : u) });
  const refit = () => { E.sel.box = E.sel.b; E.sel.F = M.id(); drawSel(); };
  const unite = () => { const it = lone(); if (!it) return; replaceSel(i => { const n = { ...i, subs: i.subs.map(u => ({ ...u, ...JN.close(JN.core(u), cover(i), true, 1, i.size) })) }; return i.sm ? sealed(n, SM.opts(T.cfg(i.tool))) : n; }); refit(); };
  const canUnite = () => { const it = lone(); return it && it.subs.length === 1 && JN.can(it.subs[0]) && !closed(it.subs[0]) && (p => { const L = JN.len(p); return L > it.size * 3 && Math.hypot(p[0] - p[p.length - 3], p[1] - p[p.length - 2]) < L * .7; })(it.subs[0].p); };
  /* ---------- suavizar traços já prontos: o traço inteiro ou só o trecho por onde se passa o dedo ----------
     Nada é gravado até Aplicar. O original aparece ao lado do resultado, e desfazer volta tudo de uma vez */
  const smoothable = () => E.sel && !E.sel.lock && !E.sel.more && !cutting() ? [...E.sel.set].filter(i => i.t === 'stroke' && !i.lock && i.subs.some(u => u.p.length >= 9)) : [];
  const BR = 17, svZ = i => E.v.s * M.sc(i.m || M.id());
  const svWork = s => {
    const o = s.o, out = []; let n0 = 0, n1 = 0; const count = (i, info) => { for (const u of i.subs) n0 += (SM.raw(u) || SM.core(u)).length / 3; n1 += info; };
    if (s.part) { const r = BR / E.v.s, mk = s.marks; for (const i of s.list) { const m = i.m || M.id(), ins = (x, y) => { const c = M.ap(m, x, y); for (const q of mk) for (let k = 0; k < q.length; k += 2) { const e = k + 3 < q.length ? k + 2 : k; if (U.segDist(c[0], c[1], q[k], q[k + 1], q[e], q[e + 1]) < r) return true; } return false; }; let any = false; const subs = i.subs.map(u => { const v = u.p.length >= 9 && mk.length ? SM.part(u, svZ(i), o, ins, cover(i)) : null; if (v) any = true; return v || u; }); if (any) out.push({ from: [i], to: { ...i, subs } }); } s.out = out; s.n = null; return; }
    const solo = [], by = new Map(); for (const i of s.list) if (s.list.length > 1 && single(i)) { const k = styleOf(i) + '|' + (i.g || ''); (by.get(k) || by.set(k, []).get(k)).push(i); } else solo.push(i);
    for (const l of by.values()) { let left = l; while (left.length) { const c = left.length > 1 ? SM.chain(left.map(i => { const u = i.subs[0], h = SM.raw(u); return { p: moved(h || SM.core(u), i.m), j: h ? u.j : [], z: u.z }; }).map((q, k) => k && q.z ? { ...q, p: [1e7, 1e7, 0, 1e7 + 1, 1e7, 0, 1e7 + 2, 1e7, 0] } : q), E.v.s, o, { near: 18, part: .25, any: true }) : { used: [0] }; if (c.used.length < 2 || left[0].subs[0].z) { solo.push(left[0]); left = left.slice(1); continue; } const from = c.used.map(k => left[k]), { m, ...q } = from[0], u = SM.make(q.subs[0].c, c.p, E.v.s, o, cover(q), { nodes: c.j }); from.forEach((f, k) => count(f, k ? 0 : u.info.anchors)); out.push({ from, to: { ...q, subs: [bare(u)] } }); left = left.filter(i => !from.includes(i)); } }
    for (const i of solo) { let a = 0; const subs = i.subs.map(u => { if (u.p.length < 9) return u; const v = SM.redo(u, svZ(i), o, cover(i)); a += v.info.anchors; return bare(v); }); count(i, a); out.push({ from: [i], to: { ...i, subs } }); } s.out = out; s.n = [n0, n1];
  };
  const svShown = () => { const s = E.sel.sv; if (s.view === 1) return s.list.concat([...E.sel.set].filter(i => !s.list.includes(i))); const gone = new Map(); for (const r of s.out) r.from.forEach((f, k) => gone.set(f, k ? null : r.to)); return items().filter(i => E.sel.set.has(i)).map(i => gone.has(i) ? gone.get(i) : i).filter(Boolean); };
  let svRaf = 0; const svRun = () => { svRaf ||= requestAnimationFrame(() => { svRaf = 0; if (!E.sel?.sv) return; svWork(E.sel.sv); renderSel(); drawSel(); svPaint(); }); };
  /* a mesma curva que a caneta desenha (quadráticas pelos pontos médios), em SVG */
  const svLine = (i, p) => { const m = i.m || M.id(), n = p.length, f = c => c.map(v => v.toFixed(1)).join(' '), at = k => scr(M.ap(m, p[k], p[k + 1])); if (n < 6) return ''; let d = 'M' + f(at(0)); for (let k = 3; k < n - 3; k += 3) { const a = at(k), b = at(k + 3); d += 'Q' + f(a) + ' ' + f([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } return d + 'L' + f(at(n - 3)); };
  const drawSv = () => {
    const s = E.sel.sv, n = []; if (s.part) for (const q of s.marks) { let d = ''; for (let i = 0; i < q.length; i += 2) d += (i ? 'L' : 'M') + scr([q[i], q[i + 1]]).map(v => v.toFixed(1)); if (q.length < 4) d += 'l.1 0'; n.push(S1('path', { d, class: 'svb', 'stroke-width': BR * 2 })); }
    if (s.view === 2) for (const i of s.list) for (const u of i.subs) { const d = svLine(i, SM.raw(u) || SM.core(u)); if (d) n.push(S1('path', { d, class: 'svo' })); }
    ov.replaceChildren(...n);
  };
  let svp = null, svPaint = () => { };
  E.refine = () => {
    if (E.sel?.sv) return; const list = smoothable(); if (!list.length) return F.toast('Selecione um traço para suavizar.'); T.closePop(); const c = T.cfg(list[0].tool), s = E.sel.sv = { list, o: { ...SM.opts(c), live: true }, part: false, marks: [], view: 0, out: [], n: null }; s.o0 = { ...s.o }; drawBar(); bar.classList.remove('on');
    const pct = v => Math.round(v * 100) + '%', sl = (name, k) => { const r = T.slider(name, s.o[k], v => { s.o[k] = v; svRun(); }, pct); r.inp.onchange = () => svRun(); return r; }, n = el('output', { class: 'svn' }), hint = el('p', { class: 'hint' }), clear = el('button', { type: 'button', class: 'lk', onclick: () => { s.marks = []; svRun(); } }, 'Limpar'), row = el('div', { class: 'svh' }, hint, clear), ok = el('button', { type: 'button', class: 'big', onclick: () => E.refineOk() }, 'Aplicar');
    svp = el('div', { id: 'svp', role: 'dialog', 'aria-label': 'Suavizar traço' }, el('div', { class: 'svt' }, el('h3', null, 'Suavizar'), n), T.chips(['Traço inteiro', 'Só um trecho'], 0, i => { s.part = !!i; svRun(); }), row, el('div', { class: 'svs' }, sl('Suavidade', 'k'), sl('Detalhes', 'det'), sl('Precisão', 'prec'), sl('Cantos', 'cant')), el('div', { class: 'svc' }, T.chips(['Suavizado', 'Original', 'Os dois'], 0, i => { s.view = i; renderSel(); drawSel(); })), el('div', { class: 'svf' }, el('button', { type: 'button', class: 'tb', onclick: () => E.refineOff() }, 'Cancelar'), ok));
    svPaint = () => { row.style.display = s.part ? '' : 'none'; hint.textContent = s.marks.length ? s.out.length ? 'Passe de novo para somar outro trecho.' : 'Passe por cima do traço.' : 'Passe sobre o trecho que você quer suavizar.'; clear.style.visibility = s.marks.length ? '' : 'hidden'; n.textContent = s.n ? `${s.n[0]} → ${s.n[1]} pontos` : ''; ok.disabled = !s.out.length; };
    root.parentNode.append(svp); document.body.classList.add('sving'); root.parentNode.style.setProperty('--svh', svp.offsetHeight + 'px'); svWork(s); renderSel(); drawSel(); svPaint(); E.reframe();
  };
  const svClose = () => { if (!svp) return; svp.remove(); svp = null; document.body.classList.remove('sving'); if (E.sel) delete E.sel.sv; if (E.page && F.mode === 'edit') E.reframe(); };
  E.refineOff = () => { if (!E.sel?.sv) return; svClose(); ov.replaceChildren(); renderSel(); drawBar(); drawSel(); };
  E.refineOk = () => {
    const s = E.sel?.sv; if (!s || act) return; if (svRaf) { cancelAnimationFrame(svRaf); svRaf = 0; svWork(s); } if (!s.out.length) return E.refineOff(); const map = new Map(), keep = []; for (const r of s.out) { const top = r.from.reduce((a, b) => items().indexOf(a) > items().indexOf(b) ? a : b); for (const f of r.from) map.set(f, f === top ? r.to : null); }
    const list = items().map(i => map.has(i) ? map.get(i) : i).filter(Boolean); for (const i of E.sel.set) { const v = map.has(i) ? map.get(i) : i; if (v) keep.push(v); } svClose(); E.deselect(true); commit(list); E.select(keep); F.toast('Traço suavizado.', 'Desfazer', E.undo);
  };
  /* atalho dos ajustes do instrumento: escolhe o último traço da camada e já abre os ajustes */
  E.refineLast = () => { if (F.mode !== 'edit' || !usable()) return; flushWet(); const it = [...items()].reverse().find(i => i.t === 'stroke' && !i.lock && i.subs.some(u => u.p.length >= 9)); if (!it) return F.toast('Desenhe um traço primeiro.'); E.select([it]); E.refine(); };
  function handleAt(e) { if (E.sel.lock) return null; const f = fpts(), k = knob(f), t = e.pointerType === 'mouse' ? 11 : 22, d = p => Math.hypot(e.clientX - p[0], e.clientY - p[1]); const s = E.sel; if (!s.crop && d(k) < t) return 'rot'; { const L = [...(s.crop ? [] : ['nw', 'ne', 'se', 'sw']), ...(s.crop ? ['n', 'e', 's', 'w'] : sides())], ins = U.inPoly([...f.nw, ...f.ne, ...f.se, ...f.sw], e.clientX, e.clientY), lim = ins ? Math.min(t, Math.max(8, Math.hypot(f.e[0] - f.w[0], f.e[1] - f.w[1]) * .28)) : t; let b = null, m = lim; for (const h of L) { const q = d(grip(f, h)); if (q < m) { m = q; b = h; } } if (b) return b; } const q = [...f.nw, ...f.ne, ...f.se, ...f.sw]; if (U.inPoly(q, e.clientX, e.clientY)) return 'mv'; for (const h of [[f.nw, f.ne], [f.ne, f.se], [f.se, f.sw], [f.sw, f.nw]]) if (U.segDist(e.clientX, e.clientY, ...h[0], ...h[1]) < t) return 'mv'; return null; }
  function startXform(e, h, p) { const s = E.sel; act = { k: 'xform', id: e.pointerId, h, p, d: [...s.d], f: M.mul(s.d, s.F), box: { ...s.box }, sb: s.b, mv: false, snap: h === 'rot' || s.crop ? null : snapLines() }; if (e.altKey && h === 'mv') { act = null; E.dup(true); act = { k: 'xform', id: e.pointerId, h, p, d: M.id(), f: E.sel.F, box: { ...E.sel.box }, sb: E.sel.b, snap: snapLines() }; } bar.classList.remove('on'); }
  const snapLines = () => F.align.prep(units(items().filter(i => !E.sel.set.has(i) && i.t !== 'erase')));
  const tol = e => (e.pointerType === 'mouse' ? 7 : 9) / E.v.s, tick = (a, g) => { const k = g.filter(x => !x.f).map(x => (x.t || '') + (x.l || x.g || '')).join('|'); if (k && k !== a.tk) navigator.vibrate?.(6); a.tk = k; };
  /* puxar o lado de um texto muda a largura da caixa: as linhas se refazem e a letra continua do mesmo tamanho */
  function widen(e, a, p) {
    const s = E.sel, it = s.one, m = it.m || M.id(), inv = M.inv(m), q = M.ap(inv, ...p), q0 = M.ap(inv, ...a.p), R1 = a.h === 'e', pad = F.text.pad(it), k = Math.hypot(m[0], m[1]), flat = Math.abs(m[1]) + Math.abs(m[2]) < 1e-3 && m[0] > 0; let w = clamp(it.w + (q[0] - q0[0]) * (R1 ? 1 : -1), it.s * 1.5, 4000), gd = [];
    if (!e.ctrlKey && !e.metaKey) { const c = F.align.size('x', flat ? m[4] + k * (R1 ? w + pad : it.w - w - pad) : null, (w + 2 * pad) * k, tol(e), a.snap); if (c) { w = Math.max(it.s * 1.5, c.len ? c.len / k - 2 * pad : R1 ? (c.edge - m[4]) / k - pad : it.w - (c.edge - m[4]) / k - pad); gd.push(c.g); } tick(a, gd); }
    const n = F.text.layout({ ...it, wr: Math.round(w / it.s * 1e4) / 1e4, fx: 1 }); if (!R1) n.m = M.mul(m, M.tr(it.w - n.w, 0)).map(v => Math.round(v * 1e5) / 1e5); a.txt = n; s.d = M.id(); s.box = R.local(n); s.F = n.m || M.id(); renderSel([n]); drawSel(gd);
  }
  function xform(e) {
    const a = act, s = E.sel, p = toPage(e), b = a.box; a.mv = true; let gd = [];
    if (a.h === 'mv') { let dx = p[0] - a.p[0], dy = p[1] - a.p[1]; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0; const bb = X.of(M.poly(a.f, X.pts(b)), 2); gd = F.align.base(); if (!e.ctrlKey && !e.metaKey) { const r = F.align.move(bb, dx, dy, tol(e), a.snap, e.shiftKey ? (dy === 0 ? 'y' : 'x') : null); dx = r.dx; dy = r.dy; gd.push(...r.g); tick(a, r.g); } s.d = M.mul(M.tr(dx, dy), a.d); }
    else if (s.one?.t === 'text' && (a.h === 'e' || a.h === 'w')) return widen(e, a, p);
    else if (a.h === 'rot') { const c = M.ap(a.f, b.x + b.w / 2, b.y + b.h / 2); let r = Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(a.p[1] - c[1], a.p[0] - c[0]); const f0 = Math.atan2(a.f[1], a.f[0]), q = Math.PI / (e.shiftKey ? 12 : 4), n = Math.round((f0 + r) / q) * q; if (e.shiftKey || Math.abs(f0 + r - n) < .05) r = n - f0; s.d = M.mul(M.about(c[0], c[1], 1, 1, r), a.d); }
    else if (s.crop) { const it = s.one, q = M.ap(M.inv(it.m || M.id()), ...p), c = { ...b }, g = 20; if (a.h === 'w') { const x = clamp(q[0], 0, c.x + c.w - g); c.w += c.x - x; c.x = x; } if (a.h === 'e') c.w = clamp(q[0], c.x + g, it.w) - c.x; if (a.h === 'n') { const y = clamp(q[1], 0, c.y + c.h - g); c.h += c.y - y; c.y = y; } if (a.h === 's') c.h = clamp(q[1], c.y + g, it.h) - c.y; a.crop = c; s.box = c; selC.style.clipPath = ''; }
    else { const inv = M.inv(a.f), q = M.ap(inv, ...p), q0 = M.ap(inv, ...a.p), hx = a.h.includes('w') ? 0 : a.h.includes('e') ? 1 : .5, hy = a.h.includes('n') ? 0 : a.h.includes('s') ? 1 : .5, ax = b.x + b.w * (e.altKey ? .5 : 1 - hx), ay = b.y + b.h * (e.altKey ? .5 : 1 - hy), px = b.x + b.w * hx + q[0] - q0[0], py = b.y + b.h * hy + q[1] - q0[1]; let sx = hx === .5 ? 1 : (px - ax) / (b.x + b.w * hx - ax), sy = hy === .5 ? 1 : (py - ay) / (b.y + b.h * hy - ay); if (a.h.length > 1 && !e.shiftKey) { const vx = b.x + b.w * hx - ax, vy = b.y + b.h * hy - ay; sx = sy = ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy); } if (a.snap && !e.ctrlKey && !e.metaKey) {
        const f = a.f, flat = Math.abs(f[1]) + Math.abs(f[2]) < 1e-3 && f[0] > 0 && f[3] > 0, C = {}; for (const [A, hh, k, off, o0, sz, ctr, v] of [['x', hx, Math.hypot(f[0], f[1]), f[4], b.x + b.w * hx, b.w, ax, sx], ['y', hy, Math.hypot(f[2], f[3]), f[5], b.y + b.h * hy, b.h, ay, sy]]) if (hh !== .5 && v > 0) { const c = F.align.size(A, flat ? k * (ctr + (o0 - ctr) * v) + off : null, sz * v * k, tol(e), a.snap); if (c) C[A] = { ...c, to: c.len ? c.len / (sz * k) : ((c.edge - off) / k - ctr) / (o0 - ctr) }; }
        if (a.h.length > 1 && !e.shiftKey) { const c = C.x && C.y ? Math.abs(C.x.d) <= Math.abs(C.y.d) ? C.x : C.y : C.x || C.y; if (c) { sx = sy = c.to; gd.push(c.g); } } else { if (C.x) { sx = C.x.to; gd.push(C.x.g); } if (C.y) { sy = C.y.to; gd.push(C.y.g); } } tick(a, gd); }
      const lim = v => Math.abs(v) < .04 ? .04 * Math.sign(v || 1) : v; sx = lim(sx); sy = lim(sy); if (a.h.length > 1 && !e.shiftKey) sx = sy = Math.max(.04, sx); const L = [sx, 0, 0, sy, ax - ax * sx, ay - ay * sy]; s.d = M.mul(M.mul(M.mul(a.f, L), inv), a.d); }
    drawSel(gd);
    if (a.crop) { const m = s.one.m || M.id(), f = M.poly(m, X.pts(a.crop)).map((v, i) => (v - (i % 2 ? s.b.y : s.b.x)) * s.S); selC.style.clipPath = `polygon(${[0, 2, 4, 6].map(i => f[i] + 'px ' + f[i + 1] + 'px').join(',')})`; }
  }
  function endXform() { const s = E.sel; if (!s) return; const a = s.box; selC.style.clipPath = ''; if (s.crop && s.one && s.one.crop !== a && JSON.stringify(R.local(s.one)) !== JSON.stringify(a)) return replaceSel(i => ({ ...i, crop: { ...a } })); if (s.d.every((v, i) => Math.abs(v - [1, 0, 0, 1, 0, 0][i]) < 1e-6)) return drawSel(); const d = s.d, nF = M.mul(d, s.F); replaceSel(i => ({ ...i, m: M.mul(d, i.m || M.id()).map(v => Math.round(v * 1e5) / 1e5) })); if (!s.one) { s.F = nF; drawSel(); } }
  E.selColor = c => !E.sel.lock && replaceSel([...E.sel.set].some(i => i.rim) ? i => i.rim ? { ...i, c } : i : i => i.t === 'stroke' ? { ...i, subs: i.subs.map(s => ({ ...s, c })) } : i.t === 'fill' || i.t === 'text' ? { ...i, c } : i.t === 'shape' ? (i.fill && !i.w ? { ...i, fill: c } : { ...i, c, ...(i.fill ? { fill: F.col.mix(c, bg(), .45) } : {}) }) : i);
  E.del = () => { const s = E.sel; if (!s) return; if (s.lock) return lockTip(); const l = items().filter(i => !s.set.has(i)); E.deselect(true); commit(l); rebuild(); };
  const place = (list, off, oy = off) => { if (!usable()) return; const n = regroup(list).map(({ lock, k, ...i }) => ({ ...i, m: M.mul(M.tr(off, oy), i.m || M.id()) })); commit([...items(), ...n]); E.select(n); };
  /* o que foi copiado vale por uma hora, mesmo com o app fechado; depois some da memória e do aparelho */
  const KEEP = 3600e3, MARK = 'Objeto copiado no Folha'; let clipT, stale = false; const clipWatch = () => { clearTimeout(clipT); stale = false; if (clip) clipT = setTimeout(clipNow, Math.max(0, clip.at + KEEP - Date.now()) + 50); };
  const clipNow = () => { if (clip && Math.abs(Date.now() - clip.at) >= KEEP) { clip = null; stale = true; clearTimeout(clipT); F.db.kv('copiado', null).catch(() => { }); T.paint(); } return clip; };
  addEventListener('visibilitychange', () => { if (!document.hidden) clipNow(); }); addEventListener('pageshow', () => clipNow());
  const clipGone = () => F.toast(stale ? 'A cópia expirou depois de 1 hora. Copie de novo.' : 'Selecione um objeto e toque em Copiar primeiro.');
  E.dup = same => { if (E.sel) place(items().filter(i => E.sel.set.has(i)), same ? 0 : 36); }; E.copy = () => { if (!E.sel) return; flushWet(); clip = { l: items().filter(i => E.sel.set.has(i)), page: E.page.id, n: 0, fresh: true, at: Date.now() }; clipWatch(); { const l = clip.l.filter(i => i.t !== 'blend'), c = clip; c.mark = l.every(i => i.t === 'text') ? l.map(i => i.txt).join('\n') : MARK; const w = navigator.clipboard?.writeText?.(c.mark); w ? w.catch(() => { c.mark = null; }) : c.mark = null; } F.db.kv('copiado', clip).catch(() => { }); T.paint(); F.toast('Copiado. Abra outra página e toque em Colar.'); };
  E.cut = () => { if (E.sel?.lock) return lockTip(); E.copy(); E.del(); };
  /* em outra página, entra no mesmo lugar; na mesma, um pouco ao lado da anterior */
  E.paste = async at => { if (!clipNow()) return clipGone(); if (F.mode !== 'edit') return; const c = clip, pg = E.page; if (c.page !== pg.id) { c.page = pg.id; c.n = 0; } else c.n++; c.fresh = false; await F.readyPage({ items: c.l, paper: {} }); if (E.page !== pg || act) return; flushWet(); if (!at) return place(c.l, c.n * 28); let b = null; for (const i of c.l) if (i.t !== 'blend') b = X.uni(b, R.box(i)); b ||= { x: 0, y: 0, w: 0, h: 0 }; place(c.l, at[0] - b.x - b.w / 2, at[1] - b.y - b.h / 2); };

  /* colar de fora: imagem ou texto copiados em outro aplicativo. O navegador pode pedir confirmação; se ele não deixar ler, abre um campo para colar à mão */
  const isImg = f => f.type.startsWith('image/'), plain = h => new DOMParser().parseFromString(h.replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)[^>]*>/gi, '$&\n'), 'text/html').body.textContent.replace(/\n{3,}/g, '\n\n');
  const ofData = d => ({ files: [...(d?.files || [])].filter(isImg), text: d?.getData('text/plain') || plain(d?.getData('text/html') || '') });
  const take = ({ files, text }, at) => {                            // uma imagem copiada da web costuma vir com o endereço junto: a imagem vale mais
    const t = (text || '').trim(); if (files.length && (!t || /^(https?|file|data|blob|content):\S+$/i.test(t))) return E.addImages(files, at); if (!t) return files.length ? E.addImages(files, at) : F.toast('Não há texto nem imagem para colar.'); if (clipNow()?.mark && t === clip.mark.trim()) return E.paste(at); if (t === MARK) return clip ? E.paste(at) : clipGone(); E.addText(text, at);
  };
  E.pasteOut = async at => {
    const pg = E.page; let r; try { const l = await navigator.clipboard.read(); r = { files: [], text: '' }; for (const i of l) { const im = i.types.find(t => t.startsWith('image/')); if (im) r.files.push(new File([await i.getType(im)], 'imagem colada', { type: im })); if (i.types.includes('text/plain')) r.text += await (await i.getType('text/plain')).text(); else if (i.types.includes('text/html')) r.text += plain(await (await i.getType('text/html')).text()); } } catch (e) { r = null; }
    if (E.page !== pg || F.mode !== 'edit') return; r ? take(r, at) : pasteBox(at);
  };
  function pasteBox(at) {
    const done = d => { box.remove(); root.focus({ preventScroll: true }); if (d) take(d, at); }, fld = el('div', { class: 'pbx', contenteditable: 'true', role: 'textbox', 'aria-label': 'Campo para colar' });
    const go = el('button', { type: 'button', class: 'big', onclick: () => done({ files: [], text: fld.innerText }) }, 'Pôr na página'), box = el('div', { id: 'ask', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'askt' }, el('div', null, el('h2', { id: 'askt' }, 'Cole aqui'), el('p', null, F.light ? 'Segure o dedo no campo e toque em Colar.' : 'Clique no campo e pressione Ctrl+V.'), fld, go, el('button', { type: 'button', class: 'lk', onclick: () => done() }, 'Cancelar')));
    fld.addEventListener('paste', e => { e.preventDefault(); e.stopPropagation(); done(ofData(e.clipboardData)); }); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') done(); }); box.addEventListener('pointerdown', e => { if (e.target === box) done(); }); document.body.append(box); fld.focus({ preventScroll: true });
  }
  /* texto vindo de fora: usa a fonte e a cor atuais e diminui o corpo até caber na página */
  E.addText = async (text, at) => { if (!usable()) return;
    let t = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').replace(/[\u200b\ufeff]/g, '').replace(/^\n+|\s+$/g, ''); if (!t) return; const pg = E.page, c = T.cfg('texto'), f = c.f || 'caveat', long = t.length > 6000; if (long) t = t.slice(0, 6000); await F.text.load(f, 0); if (E.page !== pg) return; flushWet();
    let s = c.size, n; for (; ; s *= .88) { n = F.text.layout({ t: 'text', op: 1, s: U.r2(s), txt: t, f, b: 0, al: 0, c: T.color, wr: Math.min(PW - 120, Math.max(900, s * 16)) / s }); if (n.h <= PH - 80 || s < 13) break; } const k = Math.min(1, (PH - 60) / n.h), w = n.w * k, h = n.h * k, [x, y] = at || [PW / 2 - w / 2, PH / 2 - h / 2];
    n.m = [k, 0, 0, k, U.r2(clamp(x, 40, Math.max(40, PW - 40 - w))), U.r2(clamp(at ? y - n.s * k * .6 : y, 30, Math.max(30, PH - 30 - h)))]; commit([...items(), n]); E.select([n]); if (long) F.toast('Texto muito longo: colei os primeiros 6 mil caracteres.');
  };
  E.loadClip = async () => { clip = await F.db.kv('copiado') || null; if (clip) { clip.fresh = false; clip.at ||= 0; } clipWatch(); clipNow(); T.paint(); };
  E.hasClip = () => !!clipNow();
  E.order = d => { const s = E.sel; if (!s || s.lock) return; const a = items().filter(i => s.set.has(i)), b = items().filter(i => !s.set.has(i)); commit(d > 0 ? [...b, ...a] : [...a, ...b]); F.toast(d > 0 ? 'Na frente de tudo.' : 'Atrás de tudo.'); rebuild(); }; E.all = () => { flushWet(); const l = items().filter(i => !i.lock); if (l.some(i => i.t !== 'blend' && i.t !== 'erase')) { T.pick('mao'); E.select(l.filter(i => i.t !== 'erase')); } else if (items().length) lockTip(); };
  E.clear = () => { flushWet(); const keep = items().filter(i => i.lock); if (items().length && keep.length === items().length) return lockTip(); if (items().length) { E.deselect(true); commit(keep); rebuild(); F.toast('Página limpa.', 'Desfazer', E.undo); } };

  /* ---------- bloquear objetos ---------- */
  let tipT = 0; const lockTip = () => { const n = performance.now(); if (n - tipT < 2500) return; tipT = n; F.toast('Bloqueado. Segure nele para desbloquear.'); };
  const setLock = (i, on) => { if (i.t === 'blend' || i.t === 'erase') return i; const { lock, ...o } = i; return on ? { ...o, k: i.k || U.uid(), lock: true } : o; };
  E.lockSel = on => { if (!E.sel) return; const n = [...E.sel.set].filter(i => i.t !== 'blend').length; replaceSel(i => setLock(i, on)); E.deselect(); LL = null; F.toast(on ? (n > 1 ? n + ' objetos bloqueados.' : 'Objeto bloqueado.') : 'Desbloqueado.', on ? 'Desfazer' : null, E.undo); };
  E.lockState = () => { const l = (flushWet(), items()).filter(i => i.t !== 'blend' && i.t !== 'erase'), k = l.filter(i => i.lock).length; return { locked: k, free: l.length - k }; };
  E.lockAll = on => { flushWet(); E.deselect(true); commit(items().map(i => setLock(i, on))); rebuild(); LL = null; F.toast(on ? 'Desenho bloqueado.' : 'Tudo desbloqueado.', 'Desfazer', E.undo); };
  E.lockKey = () => { if (E.sel) return E.lockSel(!E.sel.lock); const s = E.lockState(); if (s.free) E.lockAll(true); else if (s.locked) E.lockAll(false); };

  /* ---------- texto ---------- */
  /* o campo abre no `click` que encerra o toque: antes disso o navegador do celular tira o foco e o teclado não sobe */
  let want = null; const wantText = w => { want = w; setTimeout(() => { if (want === w) openText(); }, 90); }, openText = () => { const w = want; want = null; if (w && E.page && F.mode === 'edit') writeText(w); };
  E.mountText = () => root.addEventListener('click', () => { if (want) openText(); });
  function writeText({ it, p }) { if (!usable()) return;
    const c = T.cfg('texto'), pg = E.page; flushWet(); if (!it) E.deselect(); F.text.open(it ? { txt: it.txt, f: it.f, b: it.b, al: it.al, c: it.c, wr: it.wr } : { f: c.f, b: c.b, al: c.al, c: T.color }, bg(), r => {
      if (!r || E.page !== pg) return; Object.assign(c, { f: r.f, b: r.b, al: r.al }); T.save(); const L = items();
      if (it) { if (!L.includes(it)) return; if (!r.txt.trim()) { E.deselect(true); commit(L.filter(i => i !== it)); return void rebuild(); } const n = F.text.layout({ ...it, ...r }); n.m = M.mul(it.m || M.id(), M.tr((it.w - n.w) * F.text.off(n.al), 0)).map(v => Math.round(v * 1e5) / 1e5); E.deselect(true); commit(L.map(i => i === it ? n : i)); return E.select([n]); }
      if (!r.txt.trim()) return; const n = F.text.layout({ t: 'text', op: 1, s: c.size, ...r }), k = Math.min(1, (PW - 60) / n.w, (PH - 60) / n.h), w = n.w * k, h = n.h * k, x = clamp(p[0] - w * F.text.off(n.al), 30, PW - 30 - w), y = clamp(p[1] - Math.min(h, n.s * k * 1.2) / 2, 30, PH - 30 - h); n.m = [k, 0, 0, k, U.r2(x), U.r2(y)]; commit([...L, n]); E.select([n]);
    });
  }

  /* ---------- imagens ---------- */
  E.addImages = async (files, at) => { if (!usable()) return; flushWet(); const add = []; let k = 0; for (const f of files) { try { const b0 = await F.loadImg(f), q = Math.min(1, 2400 / Math.max(b0.width, b0.height)); let blob = f; if (q < 1 || /heic|svg/.test(f.type)) { const c = F.cv(b0.width * q, b0.height * q); ctx(c).drawImage(b0, 0, 0, c.width, c.height); blob = await F.toBlob(c, /png|svg/.test(f.type) ? 'image/png' : 'image/jpeg', .92); } const id = await F.addBlob(blob), b = await F.bitmap(id), s = Math.min(PW * .5 / b.width, PH * .6 / b.height, 1.5), w = b.width * s, h = b.height * s, c = at ? [clamp(at[0], Math.min(w / 2, PW / 2), Math.max(PW - w / 2, PW / 2)), clamp(at[1], Math.min(h / 2, PH / 2), Math.max(PH - h / 2, PH / 2))] : [PW / 2, PH / 2]; add.push({ t: 'img', blob: id, w: U.r2(w), h: U.r2(h), op: 1, m: M.tr(U.r2(c[0] - w / 2 + k * 40), U.r2(c[1] - h / 2 + k * 40)) }); k++; } catch (e) { F.toast('Não consegui ler ' + (f.name || 'a imagem') + '.'); } } if (!add.length) return; let l = items(); for (const i of add) l = belowInk(l, i); commit(l); T.pick('mao'); E.select(add); };
  addEventListener('paste', e => { if (F.mode !== 'edit' || F.text.isOpen() || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return; const d = ofData(e.clipboardData); e.preventDefault(); if (!d.files.length && clipNow() && (!clip.mark || !d.text.trim())) return E.paste(); take(d); });
  E.unite = () => canUnite() && unite(); E.space = on => { space = on; cursor(); }; E.key = e => { if (E.sel?.sv) { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') E.refineOk(); return e.key !== ' ' && /^(Arrow|Page|Delete|Backspace|.$)/.test(e.key); } if (E.sel && !E.sel.lock) { const s = e.shiftKey ? 20 : 2, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (k) { E.sel.d = M.tr(...k); endXform(); return true; } } return false; }; E.busy = () => !!act; E.pickOff = () => { pick = false; cursor(); };
  E.debug = () => ({ sharpOn, BS, wet: !!wet, building: !!building, items: items().length });
})();
;
/* ===== js/layers.js ===== */
/* Folha — painel de camadas. No celular em pé ocupa o lugar dos instrumentos; deitado ou em tela larga, vira uma coluna à direita. A página
   sempre se ajusta ao espaço que sobra, para o desenho nunca ficar coberto. */
(function () {
  const F = window.Folha, T = F.tray, E = F.edit, { el, btn, ico } = F, P = F.layers = { on: false };
  let root, list, foot, head, slide, out, name, multi = null, focus = null, drag = null;
  const pct = v => Math.round(v * 100) + '%', shut = new Set();

  P.mount = parent => {
    slide = el('input', { type: 'range', min: '0', max: '1', step: '.01', class: 'op', 'aria-label': 'Opacidade da camada' }); slide.style.setProperty('--k', 'var(--ink)'); out = el('output', { class: 'opo' }); name = el('span', { class: 'lon' });
    root = el('div', { id: 'lays', role: 'region', 'aria-label': 'Camadas', 'data-keep': '' }, head = el('div', { class: 'lh' }), el('div', { class: 'lo' }, name, slide, out), list = el('div', { class: 'll' }), foot = el('div', { class: 'lf' })); parent.append(root);
    slide.oninput = () => { out.textContent = pct(slide.value); E.setLayer(ids(), { op: +slide.value }, true); }; slide.onchange = () => E.setLayer(ids(), { op: +slide.value });
    F.on('layers', () => { if (P.on) draw(); }); const thumbs = F.debounce(() => { if (!P.on || !E.page || drag) return; const L = E.lay(), r = list.querySelector(`[data-id="${L.al}"]`); if (!r) return; r.querySelector('canvas')?.replaceWith(E.layThumb(L.al)); const l = L.l.find(x => x.id === L.al); r.querySelector('small').textContent = info(L, l); }, 260); F.on('hist', thumbs);
  };
  P.toggle = on => { P.on = on ?? !P.on; multi = focus = null; document.body.classList.toggle('lay', P.on); F.$('#blay')?.classList.toggle('act', P.on); T.closePop(); if (P.on) draw(); E.reframe(); };

  /* alvo da opacidade e das ações: as marcadas, o grupo tocado ou a camada ativa */
  const ids = () => multi ? [...multi] : focus ? [focus] : [E.lay().al];
  const info = (L, l) => { const n = L.n(l.id), s = [n ? n + (n > 1 ? ' objetos' : ' objeto') : 'vazia']; if ((l.op ?? 1) < 1) s.push(pct(l.op)); if (l.lock) s.push('bloqueada'); return s.join(' · '); };
  const icon = (n, label, fn, c) => btn(n, label, e => { e.stopPropagation(); fn(e); }, c);

  function draw() {
    if (!E.page || drag) return; const L = E.lay(), y = list.scrollTop, seen = new Set(), rows = []; if (focus && !L.g.some(g => g.id === focus)) focus = null; if (multi) for (const i of multi) if (!L.l.some(l => l.id === i)) multi.delete(i);
    head.replaceChildren(el('h2', null, multi ? (multi.size || 'Nenhuma') + (multi.size > 1 ? ' marcadas' : ' marcada') : 'Camadas'), el('button', { type: 'button', class: 'lk', onclick: () => { multi = multi ? null : new Set([L.al]); focus = null; draw(); } }, multi ? 'Pronto' : 'Selecionar'), ...(multi ? [] : [btn('plus', 'Nova camada', E.addLayer)]), btn('x', 'Fechar camadas', () => P.toggle(false)));
    for (const l of [...L.l].reverse()) { const g = l.g && L.g.find(x => x.id === l.g); if (g && !seen.has(g.id)) { seen.add(g.id); rows.push(group(L, g)); } if (g && shut.has(g.id)) continue; rows.push(row(L, l, g)); } list.replaceChildren(...rows); list.scrollTop = y;
    const t = ids(), a = [...L.l, ...L.g].find(x => x.id === t[0]), v = a?.op ?? 1; slide.disabled = !t.length; slide.value = v; out.textContent = pct(v); name.textContent = 'Opacidade';
    const act = (ic, t, f, n = 1) => { const b = btn(ic, t, () => { const s = [...multi]; multi = null; f(s); }); b.append(el('span', null, t)); b.disabled = multi.size < n; return b; };
    foot.style.display = multi ? '' : 'none'; if (multi) foot.replaceChildren(act('group', 'Agrupar', s => { E.groupLayers(s)?.then(g => { focus = g; draw(); }); }, 2), act('merge', 'Mesclar', E.mergeLayers, 2), act('dup', 'Duplicar', E.dupLayers), act('trash', 'Excluir', E.delLayers));
  }
  const mark = id => { multi.has(id) ? multi.delete(id) : multi.add(id); draw(); };
  const eye = (x, off) => icon(x.hid ? 'eyeoff' : 'eye', x.hid ? 'Mostrar' : 'Esconder', () => E.setLayer([x.id], { hid: !x.hid }), 'ey' + (x.hid || off ? ' off' : ''));
  function row(L, l, g) {
    const on = !focus && !multi && l.id === L.al, r = el('div', { class: 'lr' + (on ? ' on' : '') + (multi?.has(l.id) ? ' mk' : '') + (g ? ' in' : ''), 'data-id': l.id }, multi ? el('span', { class: 'ck', html: multi.has(l.id) ? ico('check', 15) : '' }) : eye(l, g?.hid), E.layThumb(l.id), el('button', { type: 'button', class: 'ln', 'aria-pressed': multi ? multi.has(l.id) : on }, el('b', null, l.name), el('small', null, info(L, l))), on && icon('dots', 'Opções da camada', e => menu(e.currentTarget, l)), !multi && grip(l.id));
    r.addEventListener('click', () => { if (multi) return mark(l.id); if (focus) { focus = null; if (l.id === L.al) return draw(); } if (l.id !== L.al) E.useLayer(l.id); }); return r;
  }
  function group(L, g) {
    const m = L.l.filter(l => l.g === g.id), closed = shut.has(g.id), all = multi && m.every(l => multi.has(l.id)), r = el('div', { class: 'lr gr' + (focus === g.id ? ' on' : '') + (all ? ' mk' : ''), 'data-g': g.id }, multi ? el('span', { class: 'ck', html: all ? ico('check', 15) : '' }) : eye(g), icon('right', closed ? 'Abrir grupo' : 'Fechar grupo', () => { closed ? shut.delete(g.id) : shut.add(g.id); draw(); }, 'cv' + (closed ? '' : ' op1')), el('button', { type: 'button', class: 'ln' }, el('b', null, g.name), el('small', null, m.length + (m.length > 1 ? ' camadas' : ' camada') + ((g.op ?? 1) < 1 ? ' · ' + pct(g.op) : '') + (g.lock ? ' · bloqueado' : ''))), focus === g.id && icon('dots', 'Opções do grupo', e => gmenu(e.currentTarget, g, m)), !multi && grip(null, g.id));
    r.addEventListener('click', () => { if (multi) { for (const l of m) all ? multi.delete(l.id) : multi.add(l.id); } else focus = g.id; draw(); }); return r;
  }

  /* ---------- menus ---------- */
  const mi = (ic, t, f) => el('button', { type: 'button', class: 'mi', html: ico(ic, 18), onclick: () => { T.closePop(); f(); } }, el('span', null, t));
  const rename = x => F.ask('Nome', x.name, v => E.setLayer([x.id], { name: v }));
  function menu(a, l) { const L = E.lay(), k = L.l.findIndex(x => x.id === l.id), under = L.l[k - 1]; T.openPop('lm', a, mi('pen', 'Mudar o nome', () => rename(l)), mi('dup', 'Duplicar', () => E.dupLayers([l.id])), under && mi('merge', 'Mesclar com a de baixo', () => E.mergeLayers([under.id, l.id])), mi(l.lock ? 'unlock' : 'lock', l.lock ? 'Desbloquear' : 'Bloquear', () => E.setLayer([l.id], { lock: !l.lock })), l.g && mi('ungroup', 'Tirar do grupo', () => E.stackLayers(E.lay().l.map(x => x.id === l.id ? { ...x, g: undefined } : x))), L.l.length > 1 && mi('trash', 'Excluir', () => E.delLayers([l.id]))); }
  function gmenu(a, g, m) { T.openPop('lm', a, mi('pen', 'Mudar o nome', () => rename(g)), mi(g.lock ? 'unlock' : 'lock', g.lock ? 'Desbloquear' : 'Bloquear', () => E.setLayer([g.id], { lock: !g.lock })), m.length > 1 && mi('merge', 'Mesclar o grupo', () => { focus = null; E.mergeLayers(m.map(l => l.id)); }), mi('ungroup', 'Desagrupar', () => { focus = null; E.ungroupLayers(g.id); }), mi('trash', 'Excluir o grupo', () => { focus = null; E.delLayers(m.map(l => l.id)); })); }
  /* escolher para onde vão os objetos selecionados */
  P.pick = a => { const L = E.lay(); T.openPop('lp', a, el('p', { class: 'cap' }, 'Mandar para'), ...[...L.l].reverse().filter(l => l.id !== L.al).map(l => mi('layers', l.name, () => E.toLayer(l.id))), mi('plus', 'Nova camada', () => E.toLayer())); };

  /* ---------- mudar a ordem arrastando pela alça ---------- */
  function grip(id, g) {
    const h = el('span', { class: 'gp0', html: ico('grip', 20), title: 'Arraste para mudar a ordem' });
    h.addEventListener('click', e => e.stopPropagation());
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); if (drag) return; T.closePop(); h.setPointerCapture(e.pointerId); const L = E.lay(), all = [...list.children], me = h.closest('.lr'), mine = x => x === me || (g && L.l.some(l => l.id === x.dataset.id && l.g === g)), rest = all.filter(x => !mine(x)), line = el('div', { class: 'lin' }); drag = { y: e.clientY, k: -1, t0: list.scrollTop }; for (const x of all) if (mine(x)) x.classList.add('mv'); list.append(line);
      const move = e => { const b = list.getBoundingClientRect(); if (e.clientY < b.top + 26) list.scrollTop -= 9; if (e.clientY > b.bottom - 26) list.scrollTop += 9; const dy = e.clientY - drag.y + list.scrollTop - drag.t0; for (const x of all) if (mine(x)) x.style.transform = `translateY(${dy}px)`; const y = e.clientY - b.top + list.scrollTop; let k = rest.findIndex(x => y < x.offsetTop + x.offsetHeight / 2); if (k < 0) k = rest.length; drag.k = k; drag.mv ||= Math.abs(dy) > 5; const r = rest[k], p = rest[k - 1]; line.style.top = (r ? r.offsetTop : p ? p.offsetTop + p.offsetHeight : 0) - 1 + 'px'; };
      const end = ok => { h.removeEventListener('pointermove', move); const k = drag.k, go = ok && drag.mv && k >= 0; drag = null; if (!go) return draw(); const up = rest[k - 1], dn = rest[k], gOf = x => x?.dataset.g || L.l.find(l => l.id === x?.dataset.id)?.g; let ng = g; if (!g) { const cur = L.l.find(l => l.id === id).g; ng = up?.dataset.g && !shut.has(up.dataset.g) ? up.dataset.g : up && !up.dataset.g && gOf(up) && (gOf(dn) === gOf(up) && !dn.dataset.g || cur === gOf(up)) ? gOf(up) : undefined; }
        const ex = x => x.dataset.id ? [L.l.find(l => l.id === x.dataset.id)] : shut.has(x.dataset.g) ? L.l.filter(l => l.g === x.dataset.g).reverse() : [], own = g ? L.l.filter(l => l.g === g).reverse() : [{ ...L.l.find(l => l.id === id), g: ng }], o = [...rest.slice(0, k).flatMap(ex), ...own, ...rest.slice(k).flatMap(ex)].reverse(); if (o.every((l, i) => l.id === L.l[i].id && l.g === L.l[i].g)) return draw(); E.stackLayers(o); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', () => end(true), { once: true }); h.addEventListener('pointercancel', () => drag && end(false), { once: true });
    }); return h;
  }
})();
;
/* ===== js/library.js ===== */
/* Folha — interface da biblioteca e do caderno: títulos, ações, busca, capas, papéis, visão geral das páginas e exportação. */
(function () {
  const F = window.Folha, U = F.u, S = F.scene, T = F.tray, E = F.edit, R = F.render, { el, $, btn, ico } = F, { clamp } = U;
  const L = F.lib = { books: [], sort: 'manual', only: false }, urls = new Map(); let ui = {}, sheetEl = null;
  const pl = n => n + (n === 1 ? ' página' : ' páginas');
  L.saveBook = b => F.db.put('books', b); const saveOrder = () => L.books.forEach((b, i) => { if (b.ord !== i) { b.ord = i; L.saveBook(b); } });
  L.shown = () => { let a = [...L.books]; if (L.only) a = a.filter(b => b.fav); if (L.sort === 'recentes') a.sort((p, q) => q.opened - p.opened); if (L.sort === 'nome') a.sort((p, q) => p.title.localeCompare(q.title, 'pt')); return a; };
  L.sync = id => { const l = L.shown(); S.setBooks(l); if (id) { const i = l.findIndex(b => b.id === id); if (i >= 0) S.focus(i); } L.paint(); };
  L.cur = () => F.app.book || S.focused();

  /* ---------- moldura ---------- */
  L.base = 'manual'; const tab = () => L.only ? 2 : L.sort === 'recentes' ? 1 : 0, setTab = i => { L.only = i === 2; L.sort = i === 1 ? 'recentes' : L.base; L.sync(); S.focus(0); if (S.view !== 'table') S.scroll = Math.min(S.scroll, 1.2); L.paint(); };
  L.mount = parent => {
    ui.big = el('h1', { id: 'big' }, 'Cadernos'); ui.left = el('div', { class: 'bar0', id: 'tl' }); ui.right = el('div', { class: 'gl bar0', id: 'tr' }); ui.title = el('input', { id: 'title', type: 'text', maxlength: '60', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Nome do caderno (toque para renomear)' }); ui.sub = el('span', { id: 'sub' }); ui.more = F.btn('dots', 'Ações do caderno', () => L.context(S.focused()), 'mo'); ui.head = el('header', { id: 'head' }, ui.title, el('div', { class: 'sr' }, ui.sub, ui.more));
    ui.tabs = el('nav', { id: 'tabs', class: 'gl', 'aria-label': 'Seções' }, [['book', 'Cadernos'], ['clock', 'Recentes'], ['star', 'Favoritos'], ['search', 'Buscar']].map(([i, n], k) => el('button', { type: 'button', html: ico(i, 25) + `<span>${n}</span>`, onclick: () => k === 3 ? L.search() : setTab(k) }))); ui.roll = el('div', { class: 'roll', 'aria-label': 'Páginas' }); ui.strip = el('div', { id: 'strip', class: 'gl' }, ui.roll, el('i', { class: 'dv' }), btn('plus', 'Nova página', () => F.app.addPage(F.app.idx() + 1, true), 'tn')); ui.labels = el('div', { id: 'labels' }); ui.empty = el('p', { id: 'empty' }); parent.append(ui.labels, ui.big, ui.left, ui.right, ui.head, ui.tabs, ui.strip, ui.empty);
    ui.title.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ui.title.blur(); if (e.key === 'Escape') { ui.title.value = L.cur()?.title || ''; ui.title.blur(); } }); ui.title.addEventListener('focus', () => ui.title.select()); ui.title.addEventListener('input', () => size()); ui.title.addEventListener('change', () => { const b = L.cur(); if (!b) return; b.title = ui.title.value.trim() || 'Sem título'; L.saveBook(b); S.refresh(b); L.paint(); }); ui.roll.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) ui.roll.scrollLeft += e.deltaY; }, { passive: true }); S.onFrame = track;
  };
  const ruler = document.createElement('canvas').getContext('2d'), size = () => { const c = getComputedStyle(ui.title); ruler.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; ui.title.style.width = Math.ceil(ruler.measureText(ui.title.value || 'Sem título').width + 26) + 'px'; }, day = t => { const d = new Date(t), n = new Date(), k = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return k <= 0 ? 'aberto hoje' : k === 1 ? 'aberto ontem' : k < 7 ? `aberto há ${k} dias` : 'aberto em ' + d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }); };
  L.toggleFav = b => { b.fav = !b.fav; L.saveBook(b); F.toast(b.fav ? 'Marcado como favorito.' : 'Retirado dos favoritos.'); L.only ? L.sync() : L.paint(); };
  let shown = null; const text = b => { ui.sub.innerHTML = (b.fav ? `<i class="fv">${ico('star', 13)}</i>` : '') + (F.mode === 'library' ? `${pl(b.pages.length)} · ${day(b.opened)}` : `Página ${clamp(Math.round(S.pos), 0, b.pages.length - 1) + 1} de ${b.pages.length}`); };
  L.paint = () => {
    const m = F.mode, b = m === 'library' ? S.focused() : F.app.book; if (document.activeElement !== ui.title) ui.title.value = b ? b.title : ''; shown = b?.id; if (b) { text(b); F.theme.tint(b); size(); } ui.head.style.visibility = b ? '' : 'hidden';
    ui.empty.textContent = m === 'library' && !b ? (L.only ? 'Nenhum favorito ainda. Segure um caderno e toque em Favoritar.' : 'Sua estante está vazia. Toque em + para criar o primeiro caderno.') : ''; [...ui.tabs.children].forEach((k, i) => { k.classList.toggle('on', i === tab()); k.setAttribute('aria-current', i === tab()); }); ui.big.textContent = ['Cadernos', 'Recentes', 'Favoritos'][tab()];
    if (m === 'library') { ui.left.replaceChildren(F.nuvem?.badge() || ''); ui.right.replaceChildren(ui.share ||= el('claude-share'), btn({ row: 'row', table: 'grid', shelf: 'shelf' }[S.view], 'Organização dos cadernos', e => L.viewMenu(e.currentTarget)), btn('dots', 'Ordenar, aparência, importar e backup', e => L.menu(e.currentTarget)), btn('plus', 'Novo caderno', L.newBook, 'tn')); }
    else if (m === 'book' || m === 'grid') { const g = m === 'grid', k = btn('grid', 'Visão geral das páginas (G)', () => F.app.toGrid(!g), g ? 'tn' : ''); k.setAttribute('aria-pressed', g); ui.left.replaceChildren(el('div', { class: 'gl' }, btn('left', g ? 'Voltar a folhear (Esc)' : 'Fechar caderno (Esc)', () => g ? F.app.toGrid(false) : F.app.closeBook()))); ui.right.replaceChildren(btn('share', 'Exportar', e => L.exportMenu(e.currentTarget, b, F.app.idx())), k, btn('dots', 'Ações da página', e => L.pageMenu(e.currentTarget, F.app.idx())), g && btn('plus', 'Nova página', () => F.app.addPage(b.pages.length), 'tn') || ''); if (!g) strip(); }
    table();
  };
  /* fita de miniaturas: carrega só o que aparece e acompanha a folha atual */
  let sKey = ''; const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); L.thumb(e.target.dataset.id).then(u => { e.target.firstChild.src = u; }); } }), { rootMargin: '200px' }) : null;
  const strip = () => { const b = F.app.book, k = b.id + b.pages.join(); if (k !== sKey) { sKey = k; ui.roll.replaceChildren(...b.pages.map((id, i) => { const t = el('button', { type: 'button', 'data-id': id, 'aria-label': 'Ir para a página ' + (i + 1), onclick: () => { const n = F.app.book.pages.indexOf(id); n === F.app.idx() ? F.app.enter(n) : S.go(n).then(L.paint); } }, el('img', { alt: '', draggable: 'false' })); if (io) io.observe(t); else L.thumb(id).then(u => { t.firstChild.src = u; }); return t; })); } mark2(); };
  const mark2 = () => { const i = F.app.idx(); [...ui.roll.children].forEach((t, k) => t.classList.toggle('on', k === i)); const t = ui.roll.children[i]; if (t) ui.roll.scrollTo({ left: t.offsetLeft - ui.roll.clientWidth / 2 + t.offsetWidth / 2, behavior: F.calm ? 'auto' : 'smooth' }); };
  F.on('thumb', id => { const t = ui.roll && [...ui.roll.children].find(x => x.dataset.id === id); if (t?.firstChild.hasAttribute('src')) setTimeout(() => L.thumb(id).then(u => { t.firstChild.src = u; }), 0); });
  /* acompanha a cena a cada quadro: legenda sob o caderno em foco, página atual e legendas da mesa */
  let capY = 0; function track() {
    if (F.mode !== 'library') { if (F.mode === 'book' && ui.sub.dataset.p !== String(Math.round(S.pos))) { ui.sub.dataset.p = Math.round(S.pos); if (F.app.book) { text(F.app.book); mark2(); } } return; }
    const i = Math.round(clamp(S.scroll, 0, S.books.length - 1)), b = S.view === 'table' ? S.focused() : S.books[i]; if (b && b.id !== shown) { S.drag || L.paint(); if (S.drag) { shown = b.id; ui.title.value = b.title; text(b); size(); F.theme.tint(b); } }
    const x = b && S.box(b.id); if (x && S.view !== 'table' && (!capY || Math.abs(S.scroll - S.target) < .02 && !S.drag && !S.holding)) { const y = Math.min(x.y + x.h + (S.view === 'shelf' ? 34 : 22), innerHeight - 178); if (Math.abs(y - capY) > .5) { capY = y; ui.head.style.setProperty('--y', y + 'px'); } }
    if (S.view === 'table') for (const k of ui.labels.children) { const q = S.box(k.dataset.id); if (q) k.style.transform = `translate(${q.x + q.w / 2}px,${q.y + q.h + 12}px) translateX(-50%)`; }
  }
  const table = () => { const on = F.mode === 'library' && S.view === 'table'; document.body.dataset.view = S.view; capY = 0; ui.labels.replaceChildren(...(on ? S.books.map(b => el('div', { 'data-id': b.id, class: b === S.focused() ? 'on' : '' }, el('b', null, b.title), el('span', null, pl(b.pages.length)))) : [])); S.kick(); };
  L.viewMenu = a => T.openPop('vm', a, ...[['row', 'row', 'Carrossel'], ['table', 'grid', 'Sobre a mesa'], ['shelf', 'shelf', 'Estante']].map(([id, ic, n]) => { const k = item(ic, n, () => { S.setView(id); F.db.kv('vista', id); L.paint(); }); if (S.view === id) k.append(el('i', { class: 'ck', html: ico('check', 17) })); return k; }));

  /* menu contextual: o caderno sobe, o resto desfoca */
  L.context = b => {
    if (!b || $('#ctx')) return; const s = S.capture(b.id), q = S.box(b.id); if (!s) return; const small = innerWidth < 760, close = fn => { box.classList.remove('in'); box.inert = true; setTimeout(() => box.remove(), 240); fn && setTimeout(fn, 60); }, mi = (ic, n, fn, c) => el('button', { type: 'button', class: 'mi ' + (c || ''), html: ico(ic, 20), onclick: () => close(fn) }, el('span', null, n));
    const menu = el('div', { class: 'gl cm', role: 'menu' }, mi('book', 'Abrir', () => F.app.openBook(b)), mi('pen', 'Renomear', () => { S.focus(S.books.indexOf(b)); setTimeout(() => { L.paint(); S.view === 'table' ? L.coverSheet(b) : ui.title.focus(); }, 320); }), mi('brush', 'Editar caderno', () => L.coverSheet(b)), mi('star', b.fav ? 'Tirar dos favoritos' : 'Favoritar', () => L.toggleFav(b)), el('hr'), mi('copy', 'Duplicar', () => L.dupBook(b)), mi('share', 'Exportar', () => L.exportMenu(ui.more.offsetParent && S.view !== 'table' ? ui.more : ui.right, b)), el('hr'), mi('trash', 'Apagar', () => L.removeBook(b), 'red'));
    s.c.className = 'cb'; const box = el('div', { id: 'ctx' }, s.c, menu); box.addEventListener('pointerdown', e => { if (e.target === box || e.target === s.c) close(); }); document.body.append(box); L.closeCtx = () => { if (!box.isConnected || box.inert) return false; close(); return true; };
    const mh = menu.offsetHeight, mw = menu.offsetWidth; let k = 1.05, x = s.x, y = s.y, mx, my; if (small) { k = Math.min(1.02, (innerHeight - mh - 96) / s.h); x = (innerWidth - s.w) / 2; y = 34 + (s.h * k - s.h) / 2; mx = (innerWidth - mw) / 2; my = 34 + s.h * k + 18; } else { mx = q.x + q.w * 1.03 + 26; if (mx + mw > innerWidth - 14) mx = q.x - q.w * .03 - mw - 26; my = clamp(q.y + 4, 14, innerHeight - mh - 14); }
    s.c.style.cssText = `width:${s.w}px;height:${s.h}px;left:${s.x}px;top:${s.y}px;--dx:${x - s.x}px;--dy:${y - s.y}px;--k:${k}`; menu.style.left = mx + 'px'; menu.style.top = my + 'px'; requestAnimationFrame(() => box.classList.add('in')); menu.querySelector('button').focus({ preventScroll: true });
  };

  /* ---------- cadernos ---------- */
  L.newBook = async () => { const c = F.randomCover(), b = F.newBook('Caderno novo', c), at = L.sort === 'manual' && S.books.length ? L.books.indexOf(S.focused()) + 1 : L.books.length; for (let i = 0; i < 6; i++) { const p = F.newPage(b.id, b.paper); b.pages.push(p.id); await F.db.put('pages', p); } L.books.splice(at, 0, b); L.only = false; saveOrder(); await L.saveBook(b); L.sync(b.id); L.coverSheet(b, true); };
  L.removeBook = async b => { const i = L.books.indexOf(b); L.books.splice(i, 1); saveOrder(); const N = F.local; await N.trashBook(b); L.sync(); const t = N.on ? 0 : setTimeout(async () => { for (const p of b.pages) await F.dropPage(p); }, 7000); F.toast(N.on ? `“${b.title}” foi para a lixeira.` : `“${b.title}” foi excluído.`, 'Desfazer', async () => { clearTimeout(t); if (N.on) await N.restore('b', b.id); L.books.splice(Math.min(i, L.books.length), 0, b); await L.saveBook(b); saveOrder(); L.sync(b.id); }, 6000); };
  L.dupBook = async b => { const n = { ...structuredClone(b), id: U.uid(), title: b.title + ' (cópia)', pages: [], created: Date.now(), opened: Date.now() }; for (const id of b.pages) { const p = await F.db.get('pages', id); if (p) n.pages.push((await F.clonePage(p, n.id)).id); } L.books.splice(L.books.indexOf(b) + 1, 0, n); saveOrder(); await L.saveBook(n); L.sync(n.id); F.toast('Caderno duplicado.'); };
  L.reorder = (from, to) => { const s = S.books, a = s[from]; if (L.sort !== 'manual' || L.only) { L.books = [...s, ...L.books.filter(b => !s.includes(b))]; L.sort = 'manual'; } const o = s.filter(b => b !== a); o.splice(to, 0, a); L.books = [...o, ...L.books.filter(b => !o.includes(b))]; saveOrder(); S.setBooks(L.shown()); };

  const item = (ic, n, fn, cls = '') => el('button', { type: 'button', class: 'mi ' + cls, html: ico(ic, 18), onclick: () => { T.closePop(); fn(); } }, el('span', null, n));
  L.exportMenu = (a, b, i) => T.openPop('ex', a, i != null && item('page', 'Página em PNG', () => L.png(b, i)), item('page', 'Caderno em PDF', () => L.pdf(b)), item('share', 'Projeto editável (.json)', () => L.project([b])), F.nuvem?.canSend() && item('cloud', 'Projeto no Google Drive', () => F.nuvem.sendProject(b)), el('p', { class: 'hint' }, 'O projeto guarda tudo editável e pode ser importado em outro navegador.'));
  L.menu = a => T.openPop('mm', a, el('p', { class: 'cap' }, 'Ordem em Cadernos'), T.chips(['A minha', 'Por nome'], +(L.base === 'nome'), i => { L.base = i ? 'nome' : 'manual'; F.db.kv('ordem', L.base); L.sort = L.base; L.only = false; L.sync(); S.focus(0); L.paint(); }), el('p', { class: 'cap' }, 'Aparência'), T.chips(['Automática', 'Clara', 'Escura'], ['auto', 'claro', 'escuro'].indexOf(F.theme.pref), i => F.theme.set(['auto', 'claro', 'escuro'][i])), el('label', { class: 'mi tg', html: ico('sound', 18) }, el('span', null, 'Sons do caderno'), el('input', { type: 'checkbox', checked: F.sons.on, onchange: e => F.sons.set(e.target.checked) })), el('hr'), F.nuvem && item('cloud', 'Armazenamento e sincronização', () => F.nuvem.open()), F.nuvem && item('trash', 'Lixeira', () => F.nuvem.bin()), el('hr'), item('down', 'Importar projeto', L.import), item('share', 'Backup da biblioteca', () => L.project(L.books, 'Biblioteca Folha')), item('help', 'Gestos e atalhos', L.help), F.web.canFull() && item('full', 'Tela cheia', F.web.full), F.web.canInstall() && item('down', 'Instalar o Folha', F.web.install));
  L.pageMenu = (a, i) => { const b = F.app.book; T.openPop('pm', a, el('label', { class: 'fld' }, 'Nome da página', (() => { const n = el('input', { type: 'text', maxlength: '60', placeholder: 'Página ' + (i + 1) }); F.app.page(b.pages[i]).then(p => { n.value = p.name; n.onchange = () => { p.name = n.value.trim(); F.db.put('pages', p); F.emit('pagename'); }; }); n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { n.blur(); T.closePop(); } }; return n; })()), item('star', 'Favoritar ou desfavoritar', async () => { const p = await F.app.page(b.pages[i]); p.fav = !p.fav; F.db.put('pages', p); F.toast(p.fav ? 'Página nos favoritos.' : 'Página fora dos favoritos.'); F.emit('pagename'); }), item('dup', 'Duplicar página', () => F.app.dupPage(i)), item('page', 'Exportar em PNG', () => L.png(b, i)), F.nuvem && F.local.on && item('clock', 'Versões desta página', async () => { if (F.mode === 'edit') await F.app.leave(); F.nuvem.versions(b.pages[i]); }), F.mode === 'edit' && E.hasClip() && item('paste', 'Colar objeto copiado', E.paste), F.mode === 'edit' && item('paste', 'Colar texto ou imagem', () => E.pasteOut()), F.mode === 'edit' && item(E.page.hold ? 'unlock' : 'lock', E.page.hold ? 'Desbloquear página' : 'Bloquear página', () => F.app.hold()), F.mode === 'edit' && item('plus', 'Nova página depois desta', () => F.emit('newpage')), F.mode === 'edit' && E.lockState().free > 0 && item('lock', 'Bloquear desenho atual', () => E.lockAll(true)), F.mode === 'edit' && E.lockState().locked > 0 && item('unlock', 'Desbloquear tudo', () => E.lockAll(false)), F.mode === 'edit' && item('x', 'Limpar página', E.clear), F.mode !== 'edit' && item('brush', 'Editar caderno', () => L.coverSheet(b)), item('trash', 'Excluir página', () => F.app.removePage(i)), F.mode === 'edit' && item('eyeoff', 'Ocultar instrumentos (Q)', () => T.toggle(false)), F.mode === 'edit' && F.web.canFull() && item('full', 'Tela cheia', F.web.full), F.mode === 'edit' && item('help', 'Gestos e atalhos', L.help)); };

  /* ---------- exportar / importar ---------- */
  const busy = m => { let b = $('#busy'); if (m == null) return b?.remove(); if (!b) document.body.append(b = el('div', { id: 'busy', role: 'status' })); b.textContent = m; };
  L.png = async (b, i) => { busy('Preparando a imagem…'); try { await E.save(); const s = await L.sheet(b.pages[i]), c = F.finish.on(await R.page(await F.app.page(b.pages[i]), 3200, false, s), s.f), bl = await F.toBlob(c); busy(); await F.saveFile(`${b.title} - página ${i + 1}.png`, bl, true); } catch (e) { F.toast('A imagem não pôde ser criada.'); } finally { busy(); } };
  L.pdf = async b => { try { await E.save(); const bl = await F.makePDF(b.title, b.pages.length, async i => { const s = await L.sheet(b.pages[i]); return F.finish.on(await R.page(await F.app.page(b.pages[i]), 2000, false, s), s.f); }, i => busy(`Compondo página ${i + 1} de ${b.pages.length}…`)); busy(); await F.saveFile(b.title + '.pdf', bl, true); } catch (e) { F.toast('O PDF não pôde ser criado.'); } finally { busy(); } };
  L.project = async (list, name) => { if (!list.length) return F.toast('Não há cadernos para exportar.'); busy('Reunindo páginas e imagens…'); try { await E.save(); const bl = await F.exportBooks(list); busy(); await F.saveFile((name || list[0].title) + '.folha.json', bl, true); } catch (e) { F.toast('O projeto não pôde ser exportado.'); } finally { busy(); } };
  L.import = async () => { const [f] = await F.openFile('.json,application/json'); if (f) await L.importFile(f); };
  L.importFile = async f => { busy('Importando…'); try { const n = await F.importBooks(f); for (const b of n) { if (b.cover.img) await F.bitmap(b.cover.img); L.books.push(b); } saveOrder(); L.only = false; L.sync(n[0].id); F.toast(n.length === 1 ? 'Caderno importado.' : n.length + ' cadernos importados.'); } catch (e) { F.toast(e.message || 'Importação não concluída.'); } finally { busy(); } };

  /* ---------- painel lateral (capa, ajuda) ---------- */
  const panel = (title, ...body) => { L.closeSheet(); sheetEl = el('aside', { class: 'panel', role: 'dialog', 'aria-label': title }, el('div', { class: 'ph0' }, el('h2', null, title), btn('x', 'Fechar', L.closeSheet)), el('div', { class: 'pb' }, ...body)); document.body.append(sheetEl); requestAnimationFrame(() => sheetEl?.classList.add('in')); return sheetEl; };
  L.panel = panel;
  L.closeSheet = () => { if (!sheetEl) return false; const s = sheetEl; sheetEl = null; s.classList.remove('in'); setTimeout(() => s.remove(), 260); return true; };
  L.coverSheet = (b, fresh) => {
    if (!b) return; const c = b.cover, upd = F.debounce(() => { S.refresh(b); L.saveBook(b); L.paint(); }, 40), mg = el('div', { class: 'mots' }), sg = el('div', { class: 'sch' }), cols = el('div', { class: 'cols' });
    const mini = m => { const t = F.drawCover({ ...c, m, img: null, label: false }, ''), k = F.cv(96, 144); k.getContext('2d').drawImage(t, 0, 0, 96, 144); return k; };
    const draw = () => { mg.replaceChildren(...Object.keys(F.motifs).map(m => { const x = el('button', { type: 'button', class: !c.img && c.m === m ? 'on' : '', 'aria-label': F.motifs[m][0], title: F.motifs[m][0], onclick: () => { c.m = m; c.img = null; upd(); draw(); } }); x.append(mini(m)); return x; }), el('button', { type: 'button', class: 'up' + (c.img ? ' on' : ''), title: 'Usar uma imagem sua', 'aria-label': 'Usar uma imagem sua', html: ico('plus', 20) + '<small>Sua foto</small>', onclick: async () => { const [f] = await F.openFile('image/*'); if (!f) return; try { const im = await F.loadImg(f), q = Math.min(1, 1400 / Math.max(im.width, im.height)), k = F.cv(im.width * q, im.height * q); k.getContext('2d').drawImage(im, 0, 0, k.width, k.height); c.img = await F.addBlob(await F.toBlob(k, 'image/jpeg', .9)); await F.bitmap(c.img); upd(); draw(); } catch (e) { F.toast('Não consegui ler essa imagem.'); } } }));
      sg.replaceChildren(...F.schemes.map(s => el('button', { type: 'button', class: s.join() === c.c.join() ? 'on' : '', 'aria-label': 'Combinação de cores', style: `background:linear-gradient(90deg,${s.map((k, i) => `${k} ${i * 20}% ${i * 20 + 20}%`).join(',')})`, onclick: () => { c.c = [...s]; c.s = s[2]; upd(); draw(); } })));
      const one = (n, get, set) => { const i = el('input', { type: 'color', 'aria-label': n }); i.value = get(); i.oninput = () => { set(i.value); upd(); }; i.onchange = draw; return el('label', null, i, n); }; cols.replaceChildren(one('Fundo', () => c.c[0], v => c.c[0] = v), one('Lombada', () => c.s, v => c.s = v), ...[1, 2, 3, 4].map(k => one('Tom ' + k, () => c.c[k], v => c.c[k] = v))); };
    const nm = el('input', { type: 'text', maxlength: '60' }); nm.value = b.title; nm.oninput = () => { b.title = nm.value.trim() || 'Sem título'; upd(); }; nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') L.closeSheet(); };
    /* papel e linhas: valem na hora para as páginas que seguem o papel do caderno; as que têm papel próprio só mudam pelo botão */
    const fin = finishBox(b), say = n => n === 1 ? 'Papel aplicado a 1 página.' : `Papel aplicado a ${n} páginas.`, ph = el('p', { class: 'hint fh' }, 'Papel e linhas valem para as páginas que usam o papel do caderno e para as novas.'), rest = el('button', { type: 'button', class: 'tb', hidden: true, onclick: () => use(b.paper, true) });
    const left = async () => { const n = await L.otherPapers(b); rest.hidden = !n; rest.textContent = n === 1 ? 'Usar também na outra página' : `Usar também nas outras ${n} páginas`; }, after = () => { fin.redraw(); left(); };
    const use = async (q, all) => { const u = await L.setPaper(b, q, all, fin.redraw); after(); if (u.n && !fresh) F.toast(say(u.n), 'Desfazer', async () => { await u.undo(); pg.redraw(b.paper); after(); }, 6000); }, pg = paperGrid(b.paper, q => use(q)); left();
    const p = panel(fresh ? 'Novo caderno' : 'Editar caderno', el('label', { class: 'fld' }, 'Nome', nm), el('label', { class: 'tg' }, el('input', { type: 'checkbox', checked: !!c.label, onchange: e => { c.label = e.target.checked; upd(); } }), 'Etiqueta com o nome na capa'), el('p', { class: 'cap' }, 'Estampa'), mg, el('p', { class: 'cap' }, 'Combinações'), sg, el('p', { class: 'cap' }, 'Cores'), cols, pg, ph, rest, ...fin); draw(); if (fresh) setTimeout(() => nm.select(), 300); return p;
  };
  L.help = () => { const k = (a, b) => el('div', { class: 'kb' }, el('span', null, a), el('b', null, b)); panel('Gestos e atalhos', el('p', { class: 'cap' }, 'Na biblioteca'), k('Folhear cadernos', 'Arrastar, rolagem ou ← →'), k('Abrir', 'Toque no caderno central ou Enter'), k('Menu do caderno', 'Segurar ou botão direito'), k('Mudar a ordem', 'Segurar e arrastar'), k('Lixeira', 'No menu da biblioteca: o que foi apagado fica lá pelo prazo que você escolher'), k('Usar em vários aparelhos', 'Armazenamento e sincronização, no menu da biblioteca'), el('p', { class: 'cap' }, 'No caderno'), k('Virar a folha', 'Arrastar ou ← →'), k('Desenhar na página', 'Toque nela'), k('Visão geral', 'G'), el('p', { class: 'cap' }, 'Na página'), k('Zoom e deslocar', 'Pinça, Ctrl + rolagem, espaço + arrastar'), k('Desfazer / refazer', 'Toque com 2 / 3 dedos, Ctrl+Z / Ctrl+Shift+Z'), k('Virar a folha', 'Arrastar pela margem externa, Page Up / Down'), k('Voltar ao caderno', 'Fechar a pinça ou Esc'), k('Mais instrumentos', 'No celular, deslize a barra para o lado. O último usado fica em primeiro'), k('Espessura', 'Arrastar o instrumento para cima ou baixo, [ ]'), k('Escrita suave', 'Botão da onda, no grafite, na esferográfica e na ponta fina. Traços que se encontram seguindo a mesma direção viram um só'), k('Suavizar um traço pronto', 'Selecione o traço e toque em Suavizar (Y): inteiro ou só um trecho, com comparação antes de aplicar'), k('Ajustes rápidos', 'Toque de novo no instrumento'), k('Bloquear página', 'Solte o instrumento e toque no cadeado: ela não vira, e sair pede confirmação'), k('Bloquear objeto', 'Selecione e toque no cadeado, ou L'), k('Juntar as pontas de um traço', 'Selecione o traço e arraste uma ponta até a outra, ou toque em Unir (J)'), k('Estilo de papel', 'Em Editar caderno: nove acabamentos, do fosco ao vegetal, com intensidade. Vale para o caderno inteiro'), k('Largura do texto', 'Selecione o texto e puxe a alça de um dos lados'), k('Alinhar', 'Ao mover, as guias mostram o meio da página e de cada folha. O botão Alinhar também iguala tamanhos e espaços'), k('Mover sem ímã', 'Segure Ctrl ou ⌘ enquanto arrasta'), k('Selecionar vários', 'Selecione um, toque em Vários e depois nos outros, ou Shift + clique'), k('Opacidade e grupos', 'Ficam no painel de Camadas'), k('Recorte adesivo', 'Tesoura > Adesivo: circule a parte da foto'), k('Cortar com a tesoura', 'Toque no objeto e circule a parte. Só ele é cortado'), k('Lupa', 'Aparece ao apagar com o dedo; liga e desliga nos ajustes da borracha'), k('Seleção em retângulo', 'Botão tracejado ao lado dos modos da tesoura'), k('Escrever texto', 'Ferramenta Texto: toque na página. Toque de novo no texto para editar'), k('Colar de fora', 'Segure o toque num ponto vazio (ou botão direito) e escolha Colar texto ou imagem'), k('Camadas', 'Botão das folhas empilhadas (D). Você desenha e apaga só na camada destacada'), k('Corrigir forma', 'Segurar parado no fim do traço'), k('Soltar o instrumento', 'Dois toques nele: deslizar passa a virar as folhas'), k('Selecionar objetos', 'Com o instrumento solto, escolha o laço ou o retângulo, ou tecle A'), k('Pegar um desenho', 'Segurar o dedo ou botão direito'), k('Levar para outra página', 'Selecione, toque em Copiar, abra a outra página e toque em Colar'), k('Copiar, colar, duplicar', 'Ctrl+C, Ctrl+V, Ctrl+D. A cópia vale por 1 hora'), k('Instrumentos', 'P grafite · C cor · Z cera · B esfero · F fina · T tinteiro · K caligrafia · M marcador · H marca-texto · N pincel · W aquarela · O pintura'), k('Outras ferramentas', 'A selecionar · E borracha · S esfuminho · G balde · U formas · X texto · V tesoura · R régua · I conta-gotas · Q bandeja')); };

  /* ---------- estilo de papel: nove amostras, intensidade e prévia com uma página do próprio caderno ---------- */
  const swatches = new Map(); function finishBox(b) {
    const Z = F.finish, grid = el('div', { class: 'fins', role: 'group', 'aria-label': 'Acabamentos' }), off = el('button', { type: 'button', class: 'lk', onclick: () => pick('') }, 'Sem acabamento'), more = el('div', { class: 'find' }), name = el('b'), about = el('p'), what = el('p', { class: 'cap' }), pv = el('canvas', { class: 'finp', width: '640', height: '480', role: 'img' });
    let cur = Z.of(b), src = null; const slide = T.slider('Intensidade', cur?.k ?? .6, v => { if (!cur) return; cur.k = U.r2(v); L.setFinish(b, cur.t, cur.k, true); show(); }, v => Math.round(v * 100) + '%'); slide.inp.step = '.01'; slide.inp.addEventListener('change', () => cur && L.setFinish(b, cur.t, cur.k));
    /* a prévia usa a folha aberta ou a primeira com desenho; a tinta é composta uma vez e reaproveitada */
    const load = async () => { const at = clamp(F.app.book === b ? F.app.idx() : b.last || 0, 0, b.pages.length - 1); let p = await F.app.page(b.pages[at]), i = at; if (!p?.items.length) for (let k = 0; k < Math.min(b.pages.length, 40); k++) { const q = await F.db.get('pages', b.pages[k]); if (q?.items.length) { p = q; i = k; break; } } if (!p) return null; pv.setAttribute('aria-label', `Prévia: página ${i + 1} com o acabamento escolhido`); return { p, ink: await R.page(p, 640, true) }; };
    let raf = 0; const show = () => { raf ||= requestAnimationFrame(async () => { raf = 0; const s = await (src ||= load()).catch(() => null); if (!s || !cur) return; const sh = Z.sees(cur) ? await L.sheet(s.p.id) : { back: null }, g = pv.getContext('2d'); F.drawPaper(g, s.p.paper, .4, 0, 0, 1, { f: cur, back: sh.back }); g.drawImage(s.ink, 0, 0); Z.over(g, 640, 480, cur); }); };
    const paint = () => { for (const x of grid.children) { const on = x.dataset.t === cur?.t; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); } off.classList.toggle('no', !cur); more.classList.toggle('on', !!cur); more.inert = !cur; if (!cur) return; const d = Z.all[cur.t]; name.textContent = `${d.nome} · ${d.en}`; about.textContent = d.x; what.textContent = d.o; slide.inp.value = cur.k; slide.out.textContent = Math.round(cur.k * 100) + '%'; slide.pt(); show(); };
    const pick = t => { if (t === (cur?.t || '')) return; cur = t ? { t, k: Z.kOf(b, t) } : null; L.setFinish(b, t, cur?.k); paint(); if (t) setTimeout(() => more.isConnected && more.scrollIntoView({ block: 'nearest', behavior: F.calm ? 'auto' : 'smooth' }), 260); };
    for (const t of Z.order) { const d = Z.all[t], x = el('button', { type: 'button', 'data-t': t, title: `${d.nome} (${d.en})`, onclick: () => pick(t) }, el('span', { class: 'sw' }, el('i', { html: ico('check', 13) })), el('b', null, d.nome), el('small', null, d.d)); grid.append(x); }
    (async () => { await F.wait(320); for (const x of grid.children) { const t = x.dataset.t; if (!swatches.has(t)) { if (!grid.isConnected) return; swatches.set(t, F.finish.swatch(t)); await F.wait(0); } const s = swatches.get(t), c = F.cv(s.width, s.height); c.getContext('2d').drawImage(s, 0, 0); x.firstChild.prepend(c); requestAnimationFrame(() => c.classList.add('in')); } })();
    more.append(el('div', null, el('div', { class: 'finx', 'aria-live': 'polite' }, name, about), pv, what, slide)); paint(); const out = [el('div', { class: 'cap row fh2' }, 'Estilo de papel', off), grid, more]; out.redraw = () => cur && show(); return out;
  }

  /* ---------- papéis ---------- */
  L.templates = []; const thumbPaper = p => { const c = F.cv(240, 180), d = F.papers[p.t], k = d.group === 'Linhas' && !p.img ? .36 : .15; F.drawPaper(c.getContext('2d'), { ...p, l: F.col.mix(p.l || d.l, '#4a5568', .3) }, k, 0, 0, k < .2 ? 3.4 : 1.4); return c; };
  function paperGrid(cur, on) { const w = el('div', { class: 'paps' }); const draw = () => { const groups = {}; for (const p of F.paperMenu()) (groups[p.group] ||= []).push({ t: p.id }); const cell = (p, name, mine) => { const x = el('button', { type: 'button', class: (p.img || '') === (cur.img || '') && p.t === cur.t ? 'on' : '', title: name, 'aria-label': name, onclick: () => { cur = { ...p }; on(cur); draw(); } }); x.append(thumbPaper(p), el('small', null, name)); return mine ? el('span', { class: 'mine' }, x, el('button', { type: 'button', class: 'rm', 'aria-label': 'Excluir modelo ' + name, onclick: () => { L.templates = L.templates.filter(t => t !== mine); F.db.kv('templates', L.templates); draw(); } }, '×')) : x; }; w.replaceChildren(...Object.entries(groups).flatMap(([g, l]) => [el('h4', null, g), el('div', null, ...l.map(p => cell(p, F.papers[p.t].name)))]), ...(L.templates.length ? [el('h4', null, 'Seus modelos'), el('div', null, ...L.templates.map(t => cell(t.paper, t.name, t)))] : [])); }; draw(); w.redraw = (c) => { if (c) cur = c; draw(); }; return w; }
  /* troca o papel do caderno e das páginas que o seguem (ou de todas). O conteúdo não muda, e a miniatura guardada é marcada como velha
     para ser refeita só quando a página aparecer. Uma troca espera a outra terminar */
  const same = (p, q) => ['t', 'c', 'l', 'g', 'img'].every(k => (p?.[k] || '') === (q?.[k] || '')); let papers = Promise.resolve();
  const repaper = async (b, list, seen) => {                               // list: [[página, papel]]
    for (const [p, q] of list) { p.paper = { ...q }; stale.add(p.id); E.forgetHist(p.id); } seen?.(); for (const [p] of list) F.emit('thumb', p.id); if (F.app.book === b) { retouch(list.map(([p]) => p.id)); if (F.mode === 'grid') setTimeout(L.grid, 30); }
    await Promise.all(list.map(async ([p]) => { await F.db.put('pages', p); const t = await F.db.get('thumbs', p.id); if (t && stale.has(p.id)) await F.db.put('thumbs', { id: p.id, blob: t.blob, tn: 'velha' }); stale.delete(p.id); }));
  };
  L.setPaper = (b, q, all, seen) => {                              // seen: chamado assim que as páginas mudam, antes de gravar
    const from = b.paper; b.paper = { ...q }; L.saveBook(b); const job = papers.then(async () => {
      if (q.img) await F.bitmap(q.img); const pages = (await Promise.all(b.pages.map(F.app.page))).filter(Boolean); let old = pages.filter(p => all || same(p.paper, from));
      if (!old.length) { const g = []; for (const p of pages) { const h = g.find(x => same(x[0].paper, p.paper)); h ? h.push(p) : g.push([p]); } old = g.sort((x, y) => y.length - x.length)[0] || []; }     // o papel do caderno já tinha mudado sem levar as páginas: segue o da maioria
      old = old.filter(p => !same(p.paper, q)); const was = old.map(p => [p, p.paper]); await repaper(b, old.map(p => [p, q]), seen); return { n: old.length, undo: () => { b.paper = from; L.saveBook(b); return repaper(b, was.filter(([p]) => b.pages.includes(p.id))); } };
    }); papers = job.catch(() => { }); return job;
  };
  L.otherPapers = async b => { await papers; let n = 0; for (const id of [...b.pages]) { const p = await F.db.get('pages', id); if (p && !same(p.paper, b.paper)) n++; } return n; };
  L.paperPop = a => {
    a ||= $('#bpaper');
    const pg = E.page; let p = { ...pg.paper }; const apply = q => { p = q; E.setPaper(q); opts(); }, box = el('div', { class: 'cols' }), g = paperGrid(p, apply), nm = el('input', { type: 'text', maxlength: '28', placeholder: 'Nome do modelo', 'aria-label': 'Nome do modelo' }); nm.onkeydown = e => e.stopPropagation();
    const opts = () => { const d = F.papers[p.t], col = (n, k, df) => { const i = el('input', { type: 'color', 'aria-label': n }); i.value = p[k] || df; i.onchange = () => { p = { ...p, [k]: i.value }; E.setPaper(p); }; i.oninput = () => { E.setPaper({ ...p, [k]: i.value }, true); }; return el('label', null, i, n); }; box.replaceChildren(col('Papel', 'c', d.c), ...(p.img || !d.g && d.group === 'Papel' ? [] : [col('Linhas', 'l', d.l)])); if (d.g && !p.img) { const a = d.g * .4, z = d.g * 2.6; box.append(T.slider('Espaço', ((p.g || d.g) - a) / (z - a), v => { p = { ...p, g: Math.round(a + (z - a) * v) }; E.setPaper(p, true); }, v => Math.round(a + (z - a) * v))); box.lastChild.inp.addEventListener('change', () => E.setPaper({ ...p })); } };
    const addT = q => { L.templates.unshift({ name: nm.value.trim() || 'Modelo ' + (L.templates.length + 1), paper: q }); F.db.kv('templates', L.templates); nm.value = ''; g.redraw(); F.toast('Modelo guardado.'); };
    T.openPop('papel', a, el('h3', null, 'Papel'), g, el('p', { class: 'cap' }, 'Ajustar'), box, el('p', { class: 'cap' }, 'Aplicar também'), el('div', { class: 'chips' }, el('button', { type: 'button', onclick: async () => { const b = F.app.book; busy('Aplicando…'); for (const id of b.pages) { const q = await F.app.page(id); if (q === pg) continue; q.paper = { ...p }; E.forgetHist(id); const s = await L.sheet(id); await F.savePage(q, await R.page(q, 1200, false, s), s.key); S.dropPageTexture(id); } b.paper = { ...p }; L.saveBook(b); busy(); F.toast('Papel aplicado a todas as páginas.'); } }, 'Todas as páginas'), el('button', { type: 'button', onclick: () => { F.app.book.paper = { ...p }; L.saveBook(F.app.book); F.toast('As próximas páginas usarão este papel.'); } }, 'Próximas páginas')), el('p', { class: 'cap' }, 'Criar modelo'), el('div', { class: 'mk' }, nm, el('div', { class: 'chips' }, el('button', { type: 'button', onclick: () => addT({ ...p }) }, 'Guardar este papel'), el('button', { type: 'button', onclick: async () => { const c = await R.page({ ...pg, paper: { t: 'branco', c: '#ffffff' } }, 1600, true); addT({ t: 'branco', c: F.paperColor(p), img: await F.addBlob(await F.toBlob(c)), name: nm.value.trim() }); } }, 'Capturar o desenho')))); opts();
  };

  /* ---------- busca ---------- */
  L.search = async () => {
    if ($('#search')) return; const inp = el('input', { type: 'search', placeholder: 'Buscar cadernos e páginas', 'aria-label': 'Buscar cadernos e páginas', autocomplete: 'off' }), out = el('div', { class: 'res' }), box = el('div', { id: 'search', role: 'dialog', 'aria-label': 'Busca' }, el('div', { class: 'si', html: ico('search', 22) }, inp, btn('x', 'Fechar busca', () => close())), out), close = () => box.remove(); document.body.append(box); inp.focus(); const pages = await F.db.all('pages'), byId = new Map(pages.map(p => [p.id, p])), nz = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    box.addEventListener('pointerdown', e => { if (e.target === box) close(); }); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Enter') out.querySelector('button')?.click(); });
    const go = (b, i) => { close(); F.app.goto(b, i); }, draw = async () => { const q = nz(inp.value.trim()), bs = L.books.filter(b => !q || nz(b.title).includes(q)).sort((a, b) => b.opened - a.opened).slice(0, q ? 30 : 6), ps = []; for (const b of L.books) b.pages.forEach((id, i) => { const p = byId.get(id); if (!p) return; const t = nz([p.name, 'pagina ' + (i + 1), F.paperName(p.paper), p.fav ? 'favorita' : '', ...p.items.filter(x => x.t === 'text').map(x => x.txt)].join(' ')); if (q ? t.includes(q) || (nz(b.title).includes(q) && p.items.length) : p.fav || p.name) ps.push([b, i, p]); }); const cards = await Promise.all(ps.slice(0, 40).map(async ([b, i, p]) => { const u = await L.thumb(p.id); return el('button', { type: 'button', class: 'rp', onclick: () => go(b, i) }, el('img', { src: u, alt: '' }), el('b', null, p.name || 'Página ' + (i + 1)), el('span', null, b.title)); })); if (!box.isConnected || nz(inp.value.trim()) !== q) return; out.replaceChildren(...(bs.length ? [el('h3', null, q ? 'Cadernos' : 'Abertos recentemente'), el('div', { class: 'rb' }, ...bs.map(b => { const c = F.cv(56, 84); c.getContext('2d').drawImage(F.drawCover(b.cover, b.title), 0, 0, 56, 84); return el('button', { type: 'button', onclick: () => go(b) }, c, el('span', null, el('b', null, b.title), el('small', null, pl(b.pages.length)))); }))] : []), ...(cards.length ? [el('h3', null, q ? 'Páginas' : 'Páginas com nome ou favoritas'), el('div', { class: 'rps' }, ...cards)] : []), ...(!bs.length && !cards.length ? [el('p', { class: 'none' }, 'Nada encontrado. Dê nomes às páginas para achá-las por aqui.')] : [])); }; inp.oninput = F.debounce(draw, 90); draw();
  };

  /* ---------- miniaturas e visão geral ---------- */
  /* estilo de papel: vale para o caderno inteiro e pode ser trocado a qualquer momento. As páginas guardadas não mudam; o que muda é como aparecem.
     L.sheet diz como é a folha de uma página: { f: acabamento, back: tinta da página de trás (só no vegetal), key: como a miniatura foi feita } */
  const Z = F.finish, bookOf = id => F.app.book?.pages.includes(id) ? F.app.book : L.books.find(b => b.pages.includes(id)), backs = new Map(), texSig = new Map(), urlSig = new Map();
  const behind = async (b, id) => { const n = b.pages[b.pages.indexOf(id) + 1], p = n && await F.app.page(n); return p?.items.length ? p : null; }, stamp = p => p ? p.id + ':' + p.updated : '';
  const keyOf = async id => { const b = bookOf(id), f = Z.of(b), p = Z.sees(f) ? await behind(b, id) : null; return { f, p, key: Z.key(f, stamp(p)) }; }, sig = q => q.f ? q.f.t + q.f.k + '|' + q.key : '';
  L.sheet = async id => { const { f, p, key } = await keyOf(id); let back = null; if (p) { let g = backs.get(p.id); if (g?.at !== stamp(p)) { backs.delete(p.id); backs.set(p.id, g = { at: stamp(p), c: R.page(p, 480, true) }); if (backs.size > 14) backs.delete(backs.keys().next().value); } back = await g.c; } return { f, back, key }; };
  /* página sem a superfície: usa a miniatura guardada e só recompõe quando a cor da folha mudou, uma por vez para não pesar */
  const stale = new Set(); let line = Promise.resolve(); const plain = async (id, sh) => {
    const t = await F.db.get('thumbs', id); if (t && !stale.has(id) && (t.tn || '') === sh.key) return F.loadImg(t.blob); const p = await F.app.page(id); if (!p) return null;
    if (!p.items.length) { const c = F.cv(1200, 900); await F.readyPage(p); F.drawPaper(c.getContext('2d'), p.paper, .75, 0, 0, 1, sh); return c; }
    const at = p.updated, job = line.then(async () => { const pp = p.paper, c = await R.page(p, 1200, false, sh); if (p.updated === at && p.paper === pp && p !== E.page) { const blob = await F.toBlob(c, 'image/webp', .9).catch(() => F.toBlob(c)); if (p.paper === pp) { stale.delete(id); await F.db.put('thumbs', { id, blob, tn: sh.key }); } } return c; }); line = job.catch(() => { }); return job;
  };
  L.face = async (id, w, tex) => { const sh = await L.sheet(id), im = await plain(id, sh), c = F.cv(w, w * .75), g = c.getContext('2d'); if (tex) texSig.set(id, sig(sh)); g.imageSmoothingQuality = 'high'; if (im) g.drawImage(im, 0, 0, c.width, c.height); else { g.fillStyle = '#f7f5f1'; g.fillRect(0, 0, c.width, c.height); } return Z.on(c, sh.f); };
  /* refaz as folhas que estão na cena, a partir da que está aberta, sem deixar nenhuma em branco no caminho */
  const due = new Set(); let working = null; const retouch = ids => {
    for (const id of ids) due.add(id); return working ||= (async () => {
      try {
        while (due.size) { const b = F.app.book, on = new Set(S.pageTextures()); let id = null, near = 1e9; for (const x of [...due]) { const k = b && on.has(x) ? b.pages.indexOf(x) : -1; if (k < 0) due.delete(x); else if (Math.abs(k - S.pos) < near) { near = Math.abs(k - S.pos); id = x; } } if (!id) break; due.delete(id); const c = await L.face(id, 1200, true).catch(() => null); if (c && !due.has(id) && F.app.book === b && E.page?.id !== id && S.pageTextures().includes(id)) S.setPageTexture(id, c); await F.wait(0); }
      } finally { working = null; }
    })();
  };
  /* a página foi gravada sem miniatura nova: marca a antiga como velha e refaz a folha */
  L.redo = async id => { stale.add(id); const t = await F.db.get('thumbs', id); if (t) await F.db.put('thumbs', { id, blob: t.blob, tn: 'velha' }); if (F.app.book?.pages.includes(id)) await retouch([id]); F.emit('thumb', id); };
  /* no vegetal a folha mostra a de trás: quando a vizinha muda, ou a ordem muda, a da frente acompanha */
  const recheck = F.debounce(async () => { const b = F.app.book; if (!b || !Z.sees(Z.of(b))) return; const old = []; for (const id of S.pageTextures()) if (texSig.has(id) && b.pages.includes(id) && texSig.get(id) !== sig(await keyOf(id))) old.push(id); for (const id of old) { texSig.delete(id); if (F.mode === 'edit' || F.mode === 'turning') S.dropPageTexture(id); } if (old.length) retouch(old); for (const t of ui.roll?.children || []) if (urlSig.has(t.dataset.id) && t.firstChild.hasAttribute('src') && urlSig.get(t.dataset.id) !== sig(await keyOf(t.dataset.id))) L.thumb(t.dataset.id).then(u => { t.firstChild.src = u; }); }, 60);
  const moved = S.pagesChanged; S.pagesChanged = p => { moved(p); recheck(); };
  /* t: acabamento ('' tira); live: enquanto o controle de intensidade desliza, só a folha aberta acompanha */
  const saveSoon = F.debounce(b => L.saveBook(b), 300);
  L.setFinish = async (b, t, k, live) => {
    Z.put(b, t, k); if (live) { saveSoon(b); if (F.app.book === b && F.mode === 'book' && !Z.all[t].cor) retouch([b.pages[F.app.idx()]]); return; }
    saveSoon.cancel(); L.saveBook(b); if (F.app.book !== b) return; retouch(b.pages); for (const id of b.pages) F.emit('thumb', id); if (F.mode === 'grid') setTimeout(L.grid, 30);
  };
  L.thumb = async id => { const q = await keyOf(id), s = sig(q); if (urls.has(id) && urlSig.get(id) === s) return urls.get(id); const t = q.f ? null : await F.db.get('thumbs', id), b = t && !t.tn && !stale.has(id) ? t.blob : await F.toBlob(await L.face(id, 800), 'image/jpeg', .9), u = URL.createObjectURL(b), o = urls.get(id); if (o) setTimeout(() => URL.revokeObjectURL(o), 4000); urls.set(id, u); urlSig.set(id, s); return u; };
  F.on('thumb', id => { const u = urls.get(id); if (u) URL.revokeObjectURL(u); urls.delete(id); if (F.app.book?.pages.includes(id)) recheck(); });
  L.grid = async () => {
    const b = F.app.book, g = $('#grid'); g.replaceChildren(...(await Promise.all(b.pages.map(async (id, i) => { const p = await F.app.page(id), u = await L.thumb(id); return el('div', { class: 'gp' + (i === F.app.idx() ? ' on' : ''), 'data-id': id, tabindex: '0', role: 'button', 'aria-label': 'Abrir ' + (p?.name || 'página ' + (i + 1)) }, el('img', { src: u, alt: '', draggable: 'false' }), el('div', { class: 'gc' }, el('span', { class: 'gn' }, (p?.fav ? '★ ' : '') + (p?.name || String(i + 1))), btn('dots', 'Ações da página', e => { e.stopPropagation(); S.pos = b.pages.indexOf(id); mark(); L.pageMenu(e.currentTarget, S.pos); }))); }))), el('button', { type: 'button', class: 'gp new', 'aria-label': 'Nova página', html: ico('plus', 26), onclick: () => F.app.addPage(b.pages.length) }));
  };
  const mark = () => [...$('#grid').children].forEach((c, i) => c.classList.toggle('on', i === F.app.idx())); L.mark = mark;
  F.on('pagename', () => F.mode === 'grid' && L.grid());
  /* arrastar e soltar para reorganizar, com os vizinhos abrindo espaço */
  L.gridInput = g => {
    let d = null; const cells = () => [...g.querySelectorAll('.gp:not(.new)')];
    g.addEventListener('pointerdown', e => { const c = e.target.closest('.gp:not(.new)'); if (!c || e.target.closest('.ib') || e.button) return; d = { c, x: e.clientX, y: e.clientY, id: e.pointerId, on: false }; const lift = () => { if (!d || d.on) return; d.on = true; try { g.setPointerCapture(d.id); } catch (x) { } d.list = cells(); d.r = d.list.map(k => { const q = k.getBoundingClientRect(); return { x: q.left, y: q.top + g.scrollTop, w: q.width, h: q.height }; }); d.from = d.to = d.list.indexOf(c); c.classList.add('drag'); g.classList.add('dragging'); }; d.lift = lift; d.t = setTimeout(lift, e.pointerType === 'touch' ? 320 : 1e6); });
    g.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) > 7) { if (e.pointerType === 'touch') { clearTimeout(d.t); d = null; } else d.lift(); } if (!d?.on) return; } e.preventDefault(); d.c.style.transform = `translate(${dx}px,${dy + 0}px) scale(1.06) rotate(${clamp(dx * .02, -3, 3)}deg)`; const cx = e.clientX, cy = e.clientY + g.scrollTop; let best = d.to, bd = 1e9; d.r.forEach((r, i) => { const q = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy); if (q < bd) { bd = q; best = i; } }); if (best !== d.to) { d.to = best; d.list.forEach((k, i) => { if (i === d.from) return; const j = i > d.from && i <= best ? i - 1 : i < d.from && i >= best ? i + 1 : i; k.style.transform = j === i ? '' : `translate(${d.r[j].x - d.r[i].x}px,${d.r[j].y - d.r[i].y}px)`; }); } if (e.clientY < 110) g.scrollTop -= 9; if (e.clientY > innerHeight - 90) g.scrollTop += 9; });
    g.addEventListener('touchmove', e => { if (d?.on) e.preventDefault(); }, { passive: false }); const end = async e => { if (!d || e.pointerId !== d.id) return; const q = d; d = null; clearTimeout(q.t); if (!q.on) { if (e.type === 'pointerup') { S.pos = F.app.book.pages.indexOf(q.c.dataset.id); F.app.enter(S.pos); } return; } g.classList.remove('dragging'); if (q.to !== q.from && e.type === 'pointerup') { const b = F.app.book, cur = b.pages[F.app.idx()], [p] = b.pages.splice(q.from, 1); b.pages.splice(q.to, 0, p); L.saveBook(b); S.pagesChanged(b.pages.indexOf(cur)); } await L.grid(); }; g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('keydown', e => { const c = e.target.closest('.gp:not(.new)'); if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); F.app.enter(F.app.book.pages.indexOf(c.dataset.id)); } });
  };
})();
;
/* ===== js/demo.js ===== */
/* Folha — cadernos de exemplo do primeiro acesso, desenhados com os próprios instrumentos (tudo editável). */
(function () {
  const F = window.Folha, U = F.u, M = F.m, B = F.brush, R = F.render, TAU = Math.PI * 2;
  let rnd = U.rng(77); const r = (a, b) => a + rnd() * (b - a);
  const G = { A: '062046|1434', B: '06003041423303|3344453606', C: '4130100105163645', D: '00204145260600', E: '40000646|0333', F: '400006|0333', G: '41301001051636454323', H: '0006|4046|0343', I: '2026', J: '4045361605', K: '0006|400346', L: '000646', M: '0600234046', N: '06004640', O: '103041453616050110', P: '06003041423303', Q: '103041453616050110|3446', R: '06003041423303|2346', S: '413010010213334445361605', T: '0040|2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046|4006', Y: '002340|2326', Z: '00400646', 0: '103041453616050110', 1: '112026', 2: '01103041420646', 3: '0040234445361605', 4: '300444|3236', 5: '4000033344453606', 6: '30100105163645443303', 7: '004016', 8: '103041423313020110|130405163645443313', 9: '413010010213334140|4146', '-': '1333', '.': '2525', ',': '2517', '!': '2024|2626', '?': '01103041422324|2626' };
  const MK = { '\u0301': [[2, -1], [3, -2]], '\u0303': [[1, -1], [1.7, -1.6], [2.4, -1], [3.1, -1.6]], '\u0302': [[1, -1], [2, -2], [3, -1]], '\u0327': [[2.2, 6], [2.3, 7], [1.5, 7.4]] };
  const dense = (a, n = 4) => { const o = [a[0]]; for (let i = 1; i < a.length; i++) for (let k = 1; k <= n; k++) o.push([U.lerp(a[i - 1][0], a[i][0], k / n), U.lerp(a[i - 1][1], a[i][1], k / n)]); return o; };
  class Pg {
    constructor(paper) { this.paper = typeof paper === 'string' ? { t: paper } : paper; this.items = []; this.name = ''; }
    s(tool, c, size, subs, o = {}) { const d = B.all[tool]; if (typeof subs[0][0] === 'number') subs = [subs]; const { p: _, ...q0 } = o; this.items.push({ t: 'stroke', tool, size, tip: 0, ...d.def, seed: rnd() * 1e9 | 0, ...q0, subs: subs.map((a, k) => ({ c: Array.isArray(c) ? c[k % c.length] : c, p: a.flatMap((q, i) => [U.r2(q[0]), U.r2(q[1]), U.r2(q[2] ?? (typeof o.p === 'function' ? o.p(i / (a.length - 1 || 1)) : o.p ?? .55))]) })) }); return this; }
    txt(x, y, s, h, tool = 'tinteiro', c = '#1f2a44', size = h * .1, o = {}) { let X = x; const k = h / 6; for (const ch of s.normalize('NFD').toUpperCase()) { if (MK[ch]) { this.s(tool, c, size, dense(MK[ch].map(([a, b]) => [X - 4.9 * k + a * k * .86, y + b * k]), 2), { p: .4, ...o }); continue; } if (ch === ' ') { X += 3.2 * k; continue; } const g = G[ch]; if (!g) continue; for (const l of g.split('|')) { const a = []; for (let i = 0; i < l.length; i += 2) a.push([X + (+l[i] - (ch === 'I' || ch === '1' ? 1.4 : 0) + r(-.16, .16)) * k * .86, y + (+l[i + 1] + r(-.14, .14)) * k]); if (a.length > 1 && a[0][0] === a[1][0]) a[1][0] += .4; this.s(tool, c, size, dense(a), { p: t => .3 + .35 * Math.sin(t * Math.PI), ...o }); } X += (ch === 'I' ? 2.6 : ch === '1' ? 3.4 : '.,!'.includes(ch) ? 2.6 : 'MW'.includes(ch) ? 5.4 : 4.9) * k; } return X; }
    shape(o) { this.items.push({ t: 'shape', op: 1, w: 4, c: '#1f2a44', ...o }); return this; }
    fill(c, a, op = 1) { if (a.length < 12) a = dense([...a, a[0]], 7).slice(0, -1); this.items.push({ t: 'fill', c, op, loops: [a.flat().map(U.r2)] }); return this; }
  }
  const line = (x0, y0, x1, y1, w = 3, n = 14) => Array.from({ length: n + 1 }, (_, i) => [U.lerp(x0, x1, i / n) + r(-w, w) * .5, U.lerp(y0, y1, i / n) + r(-w, w) * .5]), arc = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 40, w = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = U.lerp(a0, a1, i / n); return [cx + Math.cos(a) * rx + r(-w, w), cy + Math.sin(a) * ry + r(-w, w)]; }), wave = (x0, x1, y, a, f, n = 40, ph = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [U.lerp(x0, x1, t), y + Math.sin(t * f * TAU + ph) * a]; }), hatch = (x, y, w, h, n) => { const o = []; for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6), k = i / 6 % 2; o.push([x + t * w, y + (k < 1 ? k : 2 - k) * h]); } return o; }, blob = (cx, cy, rx, ry, w, n = 26, sd = r(0, 9)) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = 1 + Math.sin(a * 3 + sd) * w + Math.sin(a * 5 + sd * 2) * w * .5; return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]; });

  /* ---------- páginas ---------- */
  const ola = () => { const p = new Pg('desenho'); p.name = 'Bem-vindo';
    p.s('aquarela', ['#58b3ad', '#7fb3c4', '#e9b44c', '#e0705f'], 210, [wave(260, 640, 400, 40, 1), wave(520, 900, 470, 34, .8), wave(840, 1130, 420, 40, .8), wave(1060, 1330, 500, 30, .8)], { int: .42, p: .7 });
    p.txt(390, 330, 'FOLHA', 210, 'caligrafia', '#1f2a44', 30, { p: .7 }); p.s('pincel', '#d9553f', 30, wave(420, 1180, 650, 10, 1.4), { p: t => .25 + .6 * Math.sin(t * 3), int: .9 }); p.txt(470, 760, 'um caderno para cada ideia', 34, 'tinteiro', '#1f2a44', 5);
    p.s('grafite', '#3b3b41', 5, line(560, 930, 1030, 930, 4)); p.txt(560, 880, 'vire a folha', 30, 'grafite', '#3b3b41', 6); p.s('grafite', '#3b3b41', 5, [line(1030, 930, 1000, 908, 1, 4), line(1030, 930, 1000, 952, 1, 4)]); return p; };
  const amostras = () => { const p = new Pg('branco'); p.name = 'Amostras dos instrumentos'; const C = ['#3b3b41', '#d9553f', '#e58a2f', '#23419a', '#1d1c22', '#1f2a44', '#26222c', '#4f9d9a', '#f6e73c', '#2b2730', '#4a90a4', '#c9503c'], N = ['grafite', 'lápis de cor', 'cera', 'esfero', 'ponta fina', 'tinteiro', 'caligrafia', 'marcador', 'marca-texto', 'pincel', 'aquarela', 'pintura'];
    B.order.forEach((id, i) => { const x = 110 + (i % 3) * 490, y = 110 + (i / 3 | 0) * 265, d = B.all[id], z = d.tam[2], big = z > 20; p.txt(x, y, N[i], 21, 'fina', '#5d5d66', 2.4); p.s(id, C[i], z, wave(x + 14, x + 220, y + 110, 30, 1), { p: t => .25 + .6 * Math.abs(Math.sin(t * 5)) }); p.s(id, C[i], z, hatch(x + 256, y + 66, 130, 86, big ? 4 : 10), { p: t => .35 + .4 * t }); }); return p; };
  const planta = () => { const p = new Pg('desenho'); p.name = 'Ramo de oliveira';
    const st = Array.from({ length: 30 }, (_, i) => { const t = i / 29; return [470 + t * 700, 930 - t * 640 + Math.sin(t * 3) * 60]; }); const leafs = []; for (let i = 3; i < 28; i += 2) { const [x, y] = st[i], s = i % 4 < 2 ? 1 : -1, a = -.74 + s * 1.05, L = 185 - i * 3; leafs.push([x, y, a, L]); }
    for (const [x, y, a, L] of leafs) p.s('aquarela', F.col.mix('#5f8f6e', '#a9bd77', rnd()), 58, Array.from({ length: 9 }, (_, i) => [x + Math.cos(a) * L * (.12 + i / 9 * .8), y + Math.sin(a) * L * (.12 + i / 9 * .8), .25 + .6 * Math.sin((i + 1) / 10 * Math.PI)]), { int: .55 });
    p.s('tinteiro', '#33432f', 8, st, { p: t => .7 - t * .5 }); for (const [x, y, a, L] of leafs) { const e = [x + Math.cos(a) * L, y + Math.sin(a) * L], side = k => Array.from({ length: 13 }, (_, i) => { const t = i / 12, w = Math.sin(t * Math.PI) * 25 * k; return [x + (e[0] - x) * t - Math.sin(a) * w, y + (e[1] - y) * t + Math.cos(a) * w, .15 + .3 * t]; }); p.s('tinteiro', '#33432f', 5, side(1)); p.s('tinteiro', '#33432f', 5, side(-1)); p.s('fina', '#33432f', 1.6, line(x, y, U.lerp(x, e[0], .8), U.lerp(y, e[1], .8), 1, 6)); }
    for (const [x, y] of [[700, 640], [900, 470], [820, 690]]) { p.s('aquarela', ['#5b4b6a', '#a35a6a'], 62, [arc(x, y, 9, 13, 0, 5, 8), arc(x + 8, y + 8, 4, 6, 0, 5, 6)], { int: .85 }); p.s('tinteiro', '#33432f', 4, arc(x, y, 27, 33, .4, 6.4, 30, 1), { p: .25 }); } p.txt(180, 190, 'oliveira', 44, 'tinteiro', '#33432f', 6); p.txt(182, 262, 'quintal, fim de tarde', 22, 'grafite', '#3b3b41', 5); return p; };
  const serra = () => { const p = new Pg('branco'); p.name = 'Serra ao amanhecer'; p.s('aquarela', ['#f2c08a', '#eaa08a', '#a9b9d0'], 240, [wave(90, 1510, 400, 14, 1, 24), wave(90, 1510, 260, 12, 1, 24), wave(90, 1510, 130, 10, 1, 24)], { int: .34, p: .8 }); p.s('aquarela', '#e0705f', 130, arc(1080, 330, 14, 14, 0, 9, 14), { int: .7, tex: .3 });
    [['#8fa9bd', 560, 60, .42], ['#6b8f9c', 680, 70, .5], ['#3f6d6b', 820, 50, .62], ['#274a45', 980, 34, .75]].forEach(([c, y, a, k], j) => p.s('aquarela', c, 190, [Array.from({ length: 34 }, (_, i) => { const t = i / 33; return [90 + t * 1420, y + Math.sin(t * 7 + j * 2) * a + Math.sin(t * 17 + j) * a * .35, .65]; }), wave(90, 1510, y + 120, 8, 1, 24)], { int: k }));
    for (let i = 0; i < 26; i++) { const x = r(120, 1480), y = 1010 + r(-40, 70), h = r(60, 130); p.s('pincel', '#1b332f', 30, Array.from({ length: 12 }, (_, k) => [x + (k % 2 ? 1 : -1) * k * 2.2, y - h + k * h / 12, .12 + k * .05]), { tip: 2 }); } return p; };
  const caneca = () => { const p = new Pg('branco'); p.name = 'Café da manhã'; p.fill('#e9a93a', blob(800, 860, 520, 110, .03), .95); p.fill('#d9553f', [[560, 420], [1000, 420], [975, 780], [930, 850], [630, 850], [585, 780]], 1); p.fill('#5c3427', arc(780, 425, 212, 44, 0, TAU, 30), 1); p.s('pincel', '#1d1c22', 22, [...arc(780, 425, 220, 48, 0, TAU + .3, 40, 1.5)], { tip: 2, p: .55, int: 1 }); p.s('pincel', '#1d1c22', 24, [[560, 430], [566, 560], [585, 770], [640, 850], [780, 862], [925, 850], [975, 770], [994, 560], [1000, 430]].map(q => [...q, .6]), { tip: 2, int: 1 }); p.s('pincel', '#1d1c22', 26, arc(1040, 590, 110, 120, -1.7, 1.9, 24, 1), { tip: 2, p: .6, int: 1 }); for (const x of [690, 780, 870]) p.s('tinteiro', '#8f8b92', 14, Array.from({ length: 14 }, (_, i) => [x + Math.sin(i * .62) * 20, 350 - i * 15, .5 - i * .03])); for (let i = 0; i < 9; i++) p.s('cera', '#ffffff', 14, line(640 + i * 34, 560 + (i % 3) * 60, 652 + i * 34, 640 + (i % 3) * 60, 2, 5), { op: .8 }); p.txt(180, 990, 'segunda, 7h12', 34, 'tinteiro', '#1f2a44', 5); return p; };
  const casa = () => { const p = new Pg('quadriculado'); p.name = 'Planta do estúdio'; const c = '#23419a', w = 9; for (const q of [[200, 200, 1360, 200], [1360, 200, 1360, 960], [1360, 960, 880, 960], [740, 960, 200, 960], [200, 960, 200, 200], [760, 200, 760, 480], [760, 640, 760, 960], [200, 600, 440, 600], [580, 600, 760, 600]]) p.s('marcador', c, 12, line(...q, 3), { tip: 1 }); p.s('esfero', c, 2.4, arc(880, 960, 140, 140, Math.PI, 1.5 * Math.PI, 20)); p.s('esfero', c, 2.4, arc(440, 600, 140, 140, 0, Math.PI / 2, 20)); p.s('cor', '#d9553f', 13, hatch(920, 280, 340, 150, 26)); p.s('fina', '#1d1c22', 3, [[920, 280], [1260, 280], [1260, 430], [920, 430], [920, 280]].flatMap((q, i, a) => i ? dense([a[i - 1], q], 6).slice(1) : [q])); p.s('cor', '#5f8f6e', 13, hatch(260, 260, 200, 120, 16)); p.s('fina', '#1d1c22', 3, arc(1080, 700, 110, 74, 0, TAU, 40, 1)); for (const a of [.4, 1.6, 2.9, 4.2, 5.4]) p.s('fina', '#1d1c22', 3, arc(1080 + Math.cos(a) * 160, 700 + Math.sin(a) * 122, 24, 24, 0, TAU, 18, 1)); p.s('fina', '#1d1c22', 3, arc(330, 780, 60, 60, 0, TAU, 30, 1)); p.txt(960, 470, 'bancada', 26, 'esfero', c, 2.6); p.txt(1000, 860, 'mesa de papel', 24, 'esfero', c, 2.6); p.txt(480, 300, 'horta', 24, 'esfero', c, 2.6); p.s('marcatexto', '#f6e73c', 40, line(470, 316, 610, 316, 1, 5), { p: .5 }); p.txt(200, 1010, '11,6 m', 28, 'grafite', '#3b3b41', 6); return p; };
  const luminaria = () => { const p = new Pg('pontilhado'); p.name = 'Luminária'; p.fill('#f4d58d', [[560, 420], [430, 940], [1060, 940], [760, 380]], .5); p.fill('#2f6b52', [[520, 430], [800, 340], [860, 470], [500, 560]], 1); p.s('tinteiro', '#17352f', 10, dense([[520, 430], [800, 340], [860, 470], [500, 560], [520, 430]], 5), { p: .4 }); p.s('marcador', '#36363d', 20, dense([[820, 370], [1080, 520], [960, 900]], 8), { tip: 1 }); p.s('marcador', '#36363d', 34, line(840, 910, 1100, 910, 2), { tip: 1 }); p.s('pintura', '#d9553f', 40, arc(1080, 520, 10, 10, 0, 6, 10), { tip: 1 }); p.shape({ k: 'line', pts: [1250, 520, 1110, 520], heads: 1, w: 3.5 }); p.txt(1270, 500, 'mola', 30, 'fina', '#1d1c22', 3); p.shape({ k: 'line', pts: [330, 480, 470, 490], heads: 1, w: 3.5 }); p.txt(150, 466, 'alumínio', 28, 'fina', '#1d1c22', 3); p.shape({ k: 'line', pts: [1180, 330, 1180, 910], heads: 2, w: 2.5, c: '#d9553f' }); p.txt(1200, 640, '48 cm', 26, 'fina', '#d9553f', 3); return p; };
  const mapa = () => { const p = new Pg('branco'); p.name = 'Mapa do projeto'; const nodes = [[800, 560, 210, 110, '#e9a93a', 'ideia'], [360, 300, 170, 86, '#7fb3c4', 'pesquisa'], [1240, 300, 170, 86, '#e58a6c', 'esboço'], [360, 860, 170, 86, '#8fb573', 'teste'], [1240, 860, 170, 86, '#c9b3dd', 'entrega']]; for (const n of nodes.slice(1)) { const a = Math.atan2(n[1] - 560, n[0] - 800), c = Math.cos(a), s = Math.sin(a); p.shape({ k: 'line', pts: [800 + c * 215, 560 + s * 150, n[0] - c * 178, n[1] - s * 116].map(U.r2), heads: 1, w: 5 }); } for (const [x, y, a, b, c, t] of nodes) { p.shape({ k: 'ellipse', cx: x, cy: y, rx: a, ry: b, rot: 0, fill: c, w: 5 }); p.txt(x - t.length * 4.6 * (b * .36 / 6) / 2, y - b * .18, t, b * .36, 'tinteiro', '#1f2a44', 5); } p.s('grafite', '#3b3b41', 6, hatch(1010, 620, 90, 40, 8), { tip: 3 }); return p; };
  const quadros = () => { const p = new Pg('branco'); p.name = 'Curta: o barco'; const X = i => 90 + (i % 3) * 490, Y = i => 90 + (i / 3 | 0) * 530; for (let i = 0; i < 6; i++) p.shape({ k: 'poly', pts: [X(i), Y(i), X(i) + 440, Y(i), X(i) + 440, Y(i) + 290, X(i), Y(i) + 290], w: 2.5, c: '#a7abb5' }); for (let i = 0; i < 4; i++) { const x = X(i), y = Y(i); p.s('marcador', '#7fb3c4', 60, hatch(x + 40, y + 200, 360, 50, 7), { tip: 1, op: .8 }); if (i < 3) { const bx = x + 90 + i * 70, s = 1 - i * .16; p.fill('#d9553f', [[bx, y + 170], [bx + 130 * s, y + 170], [bx + 105 * s, y + 208], [bx + 26 * s, y + 208]], 1); p.s('tinteiro', '#1f2a44', 8, dense([[bx, y + 170], [bx + 130 * s, y + 170], [bx + 105 * s, y + 208], [bx + 26 * s, y + 208], [bx, y + 170]], 4), { p: .35 }); p.s('tinteiro', '#1f2a44', 8, dense([[bx + 60 * s, y + 168], [bx + 60 * s, y + 60], [bx + 120 * s, y + 150], [bx + 60 * s, y + 150]], 4), { p: .35 }); } else { p.s('marcador', '#e9a93a', 90, arc(x + 220, y + 130, 6, 6, 0, 6, 8), { tip: 1 }); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; p.s('pincel', '#e0705f', 14, line(x + 220 + Math.cos(a) * 66, y + 130 + Math.sin(a) * 66, x + 220 + Math.cos(a) * 100, y + 130 + Math.sin(a) * 100, 1, 6), { tip: 2, p: .6 }); } } p.txt(x + 4, y + 312, ['ele parte', 'o mar cresce', 'quase some', 'manhã'][i], 22, 'grafite', '#3b3b41', 5); } return p; };
  const lua = () => { const p = new Pg({ t: 'noite' }); p.name = 'Noite clara'; p.s('cera', '#f4e2bd', 60, [...arc(1080, 380, 90, 90, 0, 14, 60, 4), ...arc(1080, 380, 40, 40, 0, 9, 24, 4)], { p: .7, int: .8 }); for (let i = 0; i < 46; i++) { const x = r(90, 1510), y = r(80, 700), s = r(3, 12); p.s('cera', ['#f4e2bd', '#e8a26b', '#ffffff'][i % 3], 9, [line(x - s, y, x + s, y, .5, 3), line(x, y - s, x, y + s, .5, 3)], { p: .5 }); } for (let j = 0; j < 4; j++) p.s('cera', ['#4c6f8f', '#3f5f73', '#5b7fa0', '#7fa6c0'][j], 34, wave(80, 1520, 850 + j * 76, 16, 3, 60, j), { p: .4, int: .6 }); p.s('cor', '#f4e2bd', 20, hatch(1010, 850, 150, 230, 14), { p: .5 }); return p; };
  const cores = () => { const p = new Pg('branco'); p.name = 'Úmido sobre úmido'; const P = [['#58b3ad', '#c9566b'], ['#e9b44c', '#d9553f'], ['#5b4b8a', '#7fb3c4'], ['#8fb573', '#e9b44c'], ['#a5333f', '#5b4b8a'], ['#1f7a8c', '#e8a26b']]; P.forEach(([a, b], i) => { const x = 330 + (i % 3) * 470, y = 340 + (i / 3 | 0) * 480; p.s('aquarela', [a, b], 170, [wave(x - 130, x + 30, y - 30, 20, .7, 14), wave(x - 10, x + 140, y + 40, 20, .7, 14)], { int: .62, p: .75 }); p.txt(x - 60, y + 175, 'n ' + (i + 1), 26, 'grafite', '#3b3b41', 6); }); return p; };
  const tinta = () => { const p = new Pg('envelhecido'); p.name = 'Estudo de pincel'; for (let i = 0; i < 6; i++) { const x = 260 + i * 200 + r(-20, 20), top = r(90, 260), n = 4; for (let k = 0; k < n; k++) { const y0 = top + k * 215; p.s('pincel', '#22212b', 40, line(x + k * 9, y0, x + (k + 1) * 9, y0 + 196, 3, 12), { p: t => .62 + .3 * Math.abs(t - .5), int: .5 + rnd() * .4 }); } for (let l = 0; l < 7; l++) { const y = r(top, top + 640), s = rnd() < .5 ? -1 : 1, L = r(110, 190); p.s('pincel', '#22212b', 34, Array.from({ length: 10 }, (_, q) => [x + 20 + s * q / 9 * L, y + q * q * .9 * r(.6, 1), .55 * Math.sin((q + 1) / 11 * Math.PI)]), { tip: 2, int: 1 }); } } p.s('pintura', '#a5333f', 74, line(1360, 960, 1420, 960, 1, 4), { tip: 0 }); return p; };
  const vazio = t => new Pg(t);

  F.demo = async () => {
    const set = [
      ['Comece aqui', { m: 'dunas', c: [...F.schemes[1]], s: '#2f4b45' }, 'branco', [ola(), amostras(), mapa(), vazio('branco'), vazio('branco'), vazio('branco')]],
      ['Caderno de campo', { m: 'folhagem', c: [...F.schemes[3]], s: '#17352f' }, 'desenho', [planta(), serra(), vazio('desenho'), ...Array.from({ length: 15 }, () => vazio('desenho'))]],
      ['Projeto da casa', { m: 'arcos', c: [...F.schemes[4]], s: '#3b3355' }, 'pontilhado', [casa(), luminaria(), ...Array.from({ length: 8 }, () => vazio('pontilhado'))]],
      ['Estudos de cor', { m: 'marmore', c: [...F.schemes[5]], s: '#2e2853' }, 'branco', [cores(), caneca(), tinta(), ...Array.from({ length: 21 }, () => vazio('branco'))]],
      ['Storyboards', { m: 'listras', c: [...F.schemes[7]], s: '#d85c4a' }, 'branco', [quadros(), ...Array.from({ length: 5 }, () => vazio('branco'))]],
      ['Sonhos', { m: 'noite', c: ['#2b2350', '#f4e2bd', '#e8a26b', '#f7e6cf', '#5b4b8a'], s: '#17132f' }, 'noite', [lua(), ...Array.from({ length: 9 }, () => vazio('noite'))]]
    ], out = [], t0 = Date.now(); let k = 0; const N = set.length;
    for (const [title, cover, paper, pgs] of set) {
      const b = F.newBook(title, cover); b.paper = { t: paper }; b.ord = k; b.opened = t0 - k * 1000; k++; const L = F.$('#load'); if (L) L.textContent = `Preparando seus cadernos… ${k} de ${N}`; await F.wait(0);
      for (const g of pgs) { const p = F.newPage(b.id, g.paper); p.items = g.items; p.name = g.name; b.pages.push(p.id); if (p.items.length) await F.savePage(p, await R.page(p, 1200)); else await F.db.put('pages', p); } await F.db.put('books', b); out.push(b);
    } R.forget(); return out;
  };
  F.demoPages = { ola, amostras, planta, serra, caneca, casa, luminaria, mapa, quadros, lua, cores, tinta };
})();
;
/* ===== js/main.js ===== */
/* Folha — aplicação: estados (biblioteca → caderno → página), transições contínuas, navegação e atalhos. */
(function () {
  const F = window.Folha, U = F.u, S = F.scene, L = F.lib, E = F.edit, T = F.tray, R = F.render, { el, $, btn } = F, { clamp } = U, DB = F.db;
  const A = F.app = { book: null }, pages = new Map(); let gl, busy = false; F.mode = 'busy';
  const mode = m => { F.mode = m; if (m !== 'edit') document.body.classList.remove('zoomed'); document.body.dataset.mode = m; if (m !== 'edit') { T.closePop(); T.closeSheet(); } if (['library', 'book', 'grid', 'edit'].includes(m)) queueMicrotask(() => F.web?.track()); F.emit('mode', m); };
  A.idx = () => clamp(Math.round(S.pos), 0, (A.book?.pages.length || 1) - 1);
  A.page = async id => { if (E.page?.id === id) return E.page; if (pages.has(id)) return pages.get(id); const p = await DB.get('pages', id); if (p) pages.set(id, p); return p; };
  A.forget = id => { pages.delete(id); E.forgetHist(id); };                 // o conteúdo mudou por fora (chegou do Drive ou voltou de uma versão)
  S.pageCanvas = id => L.face(id, 1200, true);

  /* ---------- transições ---------- */
  A.openBook = async (b, k) => { if (busy || F.mode !== 'library') return; busy = true; L.closeSheet(); const i = S.books.indexOf(b); if (Math.round(S.target) !== i) S.focus(i); A.book = b; b.opened = Date.now(); L.saveBook(b); mode('opening'); await S.openBook(b.id, k ?? b.last ?? 0); mode('book'); busy = false; L.paint(); };
  A.closeBook = async () => { if (busy || !A.book) return; if (F.mode === 'grid') { await A.toGrid(false); } if (F.mode !== 'book') return; busy = true; const b = A.book; b.last = A.idx(); L.saveBook(b); L.closeSheet(); mode('closing'); if (L.sort === 'recentes') S.setBooks(L.shown()); await S.closeBook(); A.book = null; pages.clear(); mode('library'); busy = false; L.paint(); };
  const showGL = () => { gl.classList.remove('off'); S.start(); S.renderNow(); }, hideGL = () => { gl.classList.add('off'); S.stop(); };
  A.enter = async k => {
    if (busy || !A.book) return; busy = true; const b = A.book, g = F.mode === 'grid'; k = clamp(k, 0, b.pages.length - 1); if (g) { S.pos = k; S.pagesChanged(k); showGL(); $('#grid').classList.remove('in'); } mode('opening'); if (Math.abs(S.pos - k) > .01) await S.go(k); const p = await A.page(b.pages[k]); const zoom = S.zoomIn(E.rect()); await zoom; F.mode = 'edit'; await E.open(p); mode('edit'); await F.wait(60); hideGL(); busy = false; b.last = k; b.opened = Date.now(); L.saveBook(b); chrome();
  };
  const texNow = () => { S.setPageTexture(E.page.id, F.finish.on(E.snapshot(1600), E.finish())); };
  A.leave = async () => {
    if (busy) { if (F.mode === 'edit') setTimeout(A.leave, 70); return; } if (F.mode !== 'edit') return; busy = true; await E.settle(); const v = E.v, p = E.page; await new Promise(r => requestAnimationFrame(r)); texNow(); const rect = { x: v.x, y: v.y, w: F.PW * v.s, h: F.PH * v.s }; S.flat = 1; S.rect = rect; S.pos = A.book.pages.indexOf(p.id); showGL(); mode('closing'); await S.zoomOut(rect); await E.save(); pages.set(p.id, p); E.page = null; mode('book'); busy = false; L.paint();
  };
  /* página bloqueada: não vira nem fecha sem querer; sair pede confirmação. Fica guardado na própria página */
  A.held = () => F.mode === 'edit' && !!E.page?.hold;
  const heldMark = () => { document.body.classList.toggle('held', !!E.page?.hold); T.paint(); };
  A.hold = on => { const p = E.page; if (!p) return; p.hold = on ?? !p.hold; DB.put('pages', p).catch(() => { }); heldMark(); F.toast(p.hold ? 'Página bloqueada. Ela não vira, e sair pede confirmação.' : 'Página desbloqueada.'); };
  const heldTip = () => F.toast('Esta página está bloqueada.', 'Desbloquear', () => A.hold(false));
  let asking = null; A.exit = () => {                                // devolve true quando a pessoa decide sair
    if (!A.held()) return A.leave().then(() => true); return asking ||= new Promise(ok => {
      const was = document.activeElement, done = v => { removeEventListener('keydown', key, true); box.remove(); asking = null; was?.focus?.({ preventScroll: true }); ok(v); if (v) A.leave(); }, stay = el('button', { type: 'button', class: 'big', onclick: () => done(false) }, 'Continuar nesta página'), go = el('button', { type: 'button', class: 'lk', onclick: () => done(true) }, 'Sair da página');
      const key = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === stay ? go : stay).focus(); } };
      const box = el('div', { id: 'ask', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'askt' }, el('div', null, el('h2', { id: 'askt' }, 'Quer mesmo sair desta página?'), el('p', null, 'Ela está bloqueada para você não sair sem querer. Seu desenho fica salvo.'), stay, go)); box.addEventListener('pointerdown', e => { if (e.target === box) done(false); });
      T.closePop(); T.closeSheet(); L.closeSheet(); addEventListener('keydown', key, true); document.body.append(box); stay.focus();
    });
  };
  /* virar a folha sem sair da página: a cena 3D assume, com a folha curvando em tamanho real */
  const lend = async () => { await E.settle(); texNow(); E.save(); const v = E.v; S.flat = 1; S.rect = { x: v.x, y: v.y, w: F.PW * v.s, h: F.PH * v.s }; S.pos = A.book.pages.indexOf(E.page.id); showGL(); mode('turning'); };
  const land = async k => { const p = await A.page(A.book.pages[k]); await E.save(); if (E.page && E.page !== p) pages.set(E.page.id, E.page); F.mode = 'edit'; await E.open(p); mode('edit'); await F.wait(50); hideGL(); A.book.last = k; L.saveBook(A.book); chrome(); };
  const fitFirst = async () => { const r = E.rect(); if (Math.abs(E.v.x - r.x) + Math.abs(E.v.y - r.y) + Math.abs(E.v.s * F.PW - r.w) > 1) await E.fit(); };
  A.turn = async (d, fresh) => { if (busy || F.mode !== 'edit') return; if (!fresh && A.held()) return heldTip(); const k = A.book.pages.indexOf(E.page.id) + d; if (k < 0) return F.toast('Esta é a primeira página.'); if (k >= A.book.pages.length) return F.toast('Você está na última página.', 'Criar página', () => A.addPage(k, true)); busy = true; await fitFirst(); await lend(); if (fresh) S.pagesChanged(k - d); await S.go(k, 720); await land(k); busy = false; };
  let sc = null; F.on('scrub', async (w, dx) => {
    if (w === 'start') { if (busy) return; if (A.held()) return heldTip(); busy = true; sc = { x: 0, k: A.book.pages.indexOf(E.page.id), v: 0, t: 0 }; const s = sc; await fitFirst(); await lend(); s.ready = true; S.scrub(s.k - s.x); if (s.end) s.end(); }
    else if (w === 'move' && sc) { const n = performance.now(); sc.v = sc.v * .6 + (dx - sc.x) / Math.max(1, n - sc.t) * .4 * 1000; sc.t = n; sc.x = dx * 1.6; if (sc.ready) S.scrub(sc.k - sc.x); }
    else if (w === 'end' && sc) { const s = sc, f = async () => { sc = null; let k = Math.abs(s.x) > .32 || Math.abs(s.v) > .7 ? s.k - Math.sign(s.x) : s.k; const last = k > S.max(); k = clamp(k, 0, S.max()); await S.go(k, 420); await land(k); busy = false; if (last) F.toast('Você está na última página.', 'Criar página', () => A.addPage(k + 1, true)); }; s.ready ? f() : s.end = f; }
  });
  F.on('turn', d => A.turn(d)); F.on('leave', () => { if (A.held()) { E.fit(); heldTip(); } else A.leave(); }); F.on('newpage', () => A.addPage(A.book.pages.indexOf(E.page.id) + 1, true));
  A.toGrid = async on => { if (busy || on === (F.mode === 'grid')) return; busy = true; if (on) { await L.grid(); mode('grid'); $('#grid').classList.add('in'); $('#grid .on')?.scrollIntoView({ block: 'center' }); hideGL(); } else { S.pagesChanged(A.idx()); showGL(); $('#grid').classList.remove('in'); mode('book'); } busy = false; L.paint(); };
  A.goto = async (b, i) => { if (busy) return; if (F.mode === 'edit') await A.leave(); if (A.book && A.book !== b) await A.closeBook(); if (F.mode === 'library') { L.only = false; if (!S.books.includes(b)) S.setBooks(L.shown()); S.focus(S.books.indexOf(b)); await F.wait(F.calm ? 10 : 420); await A.openBook(b, i); if (i != null) await A.enter(i); } else if (i != null) { if (F.mode === 'grid') await A.enter(i); else await A.enter(i); } };

  /* ---------- páginas ---------- */
  A.addPage = async (at, go) => { const b = A.book, p = F.newPage(b.id, b.paper); await DB.put('pages', p); pages.set(p.id, p); b.pages.splice(at, 0, p.id); L.saveBook(b); if (F.mode === 'edit') return go && A.turn(at - b.pages.indexOf(E.page.id), true); S.pagesChanged(A.idx()); if (F.mode === 'grid') { await L.grid(); $('#grid').lastChild.scrollIntoView({ behavior: 'smooth' }); } else if (go) await S.go(at); L.paint(); };
  A.dupPage = async i => { const b = A.book; await E.save(); const p = await F.clonePage(await A.page(b.pages[i])); pages.set(p.id, p); b.pages.splice(i + 1, 0, p.id); L.saveBook(b); if (F.mode === 'edit') { await A.turn(1, true); } else { S.pagesChanged(A.idx()); if (F.mode === 'grid') await L.grid(); else await S.go(i + 1); } L.paint(); F.toast('Página duplicada.'); };
  A.removePage = async i => {
    const b = A.book, id = b.pages[i], ed = F.mode === 'edit'; let spare = null; if (ed) await A.leave(); if (b.pages.length === 1) { const n = F.newPage(b.id, b.paper); await DB.put('pages', n); b.pages.push(n.id); spare = n.id; } b.pages.splice(i, 1); b.last = clamp(b.last, 0, b.pages.length - 1); L.saveBook(b); F.sons.tear(); S.pagesChanged(clamp(i, 0, b.pages.length - 1)); if (F.mode === 'grid') L.grid(); L.paint(); const N = F.local, t = N.on ? 0 : setTimeout(() => F.dropPage(id), 7000); await N.trashPage(id, b, i); pages.delete(id); E.forgetHist(id); S.dropPageTexture(id);
    F.toast(N.on ? 'Página na lixeira.' : 'Página excluída.', 'Desfazer', async () => { clearTimeout(t); if (N.on) await N.restore('p', id); else b.pages.splice(i, 0, id); if (spare && b.pages.length === 2 && !(await A.page(spare))?.items.length && E.page?.id !== spare) { b.pages = [id]; b.last = 0; DB.del('pages', spare); pages.delete(spare); } L.saveBook(b); if (A.book === b) { S.pagesChanged(i); if (F.mode === 'grid') L.grid(); } else S.refresh(b); L.paint(); }, 6000);
  };

  /* ---------- moldura do editor ---------- */
  let eu, er, en, et; const chrome = () => { if (!E.page) return; if (document.body.classList.contains('held') !== !!E.page.hold) heldMark(); const h = E.can(); eu.disabled = !h.undo; er.disabled = !h.redo; const i = A.book.pages.indexOf(E.page.id); en.textContent = (i + 1) + ' de ' + A.book.pages.length + (E.page.name ? ' · ' + E.page.name : ''); $('#prev').disabled = i === 0; if (en.dataset.p !== E.page.id) { en.dataset.p = E.page.id; en.classList.add('on'); clearTimeout(et); et = setTimeout(() => en.classList.remove('on'), 1900); } };
  const idx = () => A.book.pages.indexOf(E.page.id), mountEd = p => {
    const paper = btn('paper', 'Papel desta página', e => L.paperPop(e.currentTarget)); paper.id = 'bpaper'; paper.dataset.keep = '';
    p.append(el('div', { id: 'el', class: 'bar0' }, el('div', { class: 'gl' }, btn('left', 'Voltar ao caderno (Esc)', () => A.exit())), el('div', { class: 'gl' }, eu = btn('undo', 'Desfazer (Ctrl+Z)', E.undo), er = btn('redo', 'Refazer (Ctrl+Shift+Z)', E.redo))), en = el('div', { id: 'en', class: 'gl' }), el('div', { id: 'er', class: 'bar0' }, el('div', { class: 'gl' }, paper, (() => { const b = btn('layers', 'Camadas (D)', () => F.layers.toggle()); b.id = 'blay'; b.dataset.keep = ''; return b; })(), btn('share', 'Exportar', e => L.exportMenu(e.currentTarget, A.book, idx()), 'xs'), btn('dots', 'Mais ações da página', e => L.pageMenu(e.currentTarget, idx()))), el('div', { class: 'gl fl xs' }, btn('check', 'Concluir', () => A.exit()))), el('button', { id: 'prev', class: 'side', type: 'button', 'aria-label': 'Página anterior', html: F.ico('left', 22), onclick: () => A.turn(-1) }), el('button', { id: 'next', class: 'side', type: 'button', 'aria-label': 'Próxima página', html: F.ico('right', 22), onclick: () => A.turn(1) }));
  };
  F.on('hist', chrome); F.on('pagename', chrome); F.on('paper', a => L.paperPop(a)); F.on('image', async () => { const f = await F.openFile('image/*', true); if (f.length) E.addImages(f); });

  /* ---------- gestos sobre a cena 3D ---------- */
  function sceneInput() {
    let d = null; gl.addEventListener('pointerdown', e => { if (busy || e.button) return; document.activeElement?.blur?.(); try { gl.setPointerCapture(e.pointerId); } catch (x) { } if (d) { d.multi = true; return; } const m = F.mode; d = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, vx: 0, vy: 0, m, s0: S.scroll, p0: S.pos, mv: false }; if (m === 'library') { const h = S.pick(e.clientX, e.clientY); d.hit = h?.book; if (h) d.hold = setTimeout(() => { if (!d || d.mv) return; d.held = true; S.holding = true; S.hold(d.hit, d.x, d.y - 14); navigator.vibrate?.(12); }, 380); S.target = S.scroll; } });
    gl.addEventListener('pointermove', e => {
      if (!d) { if (e.pointerType === 'mouse' && !busy) { const h = S.pick(e.clientX, e.clientY); gl.style.cursor = h ? 'pointer' : ''; } return; } if (e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(1, e.timeStamp - d.t); d.vx = d.vx * .6 + (e.clientX - d.lx) / dt * .4; d.vy = d.vy * .6 + (e.clientY - d.ly) / dt * .4; const sy = e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY; d.t = e.timeStamp;
      if (d.held) { if (Math.hypot(dx, dy) > 12) d.far = true; if (!d.far) return; S.hold(d.hit, e.clientX, e.clientY - 14); const from = S.books.findIndex(b => b.id === d.hit), to = S.slotAt(e.clientX, e.clientY); if (to !== from) { const keep = S.scroll; L.reorder(from, to); S.target = keep; } if (S.view !== 'table') { if (e.clientX < 60) S.target = clamp(S.target - .04, 0, S.books.length - 1); if (e.clientX > innerWidth - 60) S.target = clamp(S.target + .04, 0, S.books.length - 1); } return; }
      if (!d.mv && Math.hypot(dx, dy) < 7) return; d.mv = true; clearTimeout(d.hold); if (d.m === 'library') { if (S.view === 'table') return S.scrollRows(-sy / S.pxPerRowUnit()); S.drag = true; let q = d.s0 - dx / S.pxPerSlot(); const M = S.books.length - 1; if (q < 0) q = -.35 * (1 - Math.exp(q)); if (q > M) q = M + .35 * (1 - Math.exp(M - q)); S.target = q; } else if (d.m === 'book') S.scrub(d.p0 - dx / Math.min(innerWidth * .42, 430));
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return; const q = d; d = null; clearTimeout(q.hold); S.drag = false; if (q.held) { S.holding = false; S.hold(q.hit); const i = S.books.findIndex(b => b.id === q.hit); S.focus(i); L.paint(); if (!q.far && e.type === 'pointerup') setTimeout(() => F.mode === 'library' && L.context(S.books[i]), S.view === 'table' ? 180 : 430); return; } const go = e.type === 'pointerup';
      if (q.m === 'library') { if (q.mv) { if (S.view !== 'table') S.focus(Math.round(S.scroll - q.vx * 260 / S.pxPerSlot())); else S.focus(S.target); return L.paint(); } if (!go) return; S.focus(Math.round(S.target)); if (!q.hit) return; const i = S.books.findIndex(b => b.id === q.hit), on = i === Math.round(q.s0); if (on || S.view === 'table') { S.focus(i); A.openBook(S.books[i]); } else { S.focus(i); L.paint(); } }
      else if (q.m === 'book') { if (q.mv) { const p = S.pos, k = clamp(Math.round(p - q.vx * .55), Math.floor(q.p0) - 3, Math.ceil(q.p0) + 3); let to = Math.round(p); if (Math.abs(q.vx) > .25) to = q.vx < 0 ? Math.max(Math.ceil(p), k) : Math.min(Math.floor(p), k); return S.go(clamp(to, 0, S.max())).then(L.paint); } if (!go) return; const h = S.pick(e.clientX, e.clientY); if (!h) return A.closeBook(); h.page === A.idx() ? A.enter(h.page) : S.go(clamp(h.page, 0, S.max())).then(L.paint); }
    }; gl.addEventListener('pointerup', end); gl.addEventListener('pointercancel', end);
    gl.addEventListener('contextmenu', e => { e.preventDefault(); if (busy || F.mode !== 'library' || d) return; const h = S.pick(e.clientX, e.clientY); if (!h) return; const i = S.books.findIndex(b => b.id === h.book), far = i !== Math.round(S.target); S.focus(i); L.paint(); setTimeout(() => L.context(S.books[i]), far && S.view !== 'table' ? 480 : 40); });
    let acc = 0, at = 0; gl.addEventListener('wheel', e => { e.preventDefault(); if (busy) return; const q = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, u = e.deltaMode ? 30 : 1; if (F.mode === 'library' && S.view === 'table') return S.scrollRows(e.deltaY * u / S.pxPerRowUnit()); if (e.ctrlKey && F.mode === 'book') { if (e.deltaY < -3) A.enter(A.idx()); if (e.deltaY > 6) A.closeBook(); return; } const n = performance.now(); if (n - at > 220) acc = 0; at = n; acc += q * u; const lim = 46; if (Math.abs(acc) >= lim) { const s = Math.sign(acc); acc = 0; if (F.mode === 'library') { S.focus(Math.round(S.target) + s); L.paint(); } else if (F.mode === 'book') { A.wt = clamp((A.wt ?? A.idx()) + s, 0, S.max()); S.go(A.wt, 420).then(ok => { if (ok) { A.wt = null; L.paint(); } }); } } }, { passive: false });
  }

  /* ---------- teclado ---------- */
  const KEY = { p: 'grafite', c: 'cor', z: 'cera', b: 'esfero', f: 'fina', t: 'tinteiro', k: 'caligrafia', m: 'marcador', h: 'marcatexto', n: 'pincel', w: 'aquarela', o: 'pintura', e: 'borracha', s: 'mistura', g: 'balde', u: 'formas', v: 'tesoura', a: 'mao', x: 'texto' };
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, m = F.mode, no = () => e.preventDefault(); if (e.key === 'Escape') { if (L.closeCtx?.()) return; if ($('.pop')) return T.closePop(); if (T.closeSheet() || L.closeSheet()) return; if (m === 'edit') { if (E.sel) return E.deselect(); E.pickOff(); return A.exit(); } if (m === 'grid') return A.toGrid(false); if (m === 'book') return A.closeBook(); return; } if (k === '/' && !c && m !== 'edit') { no(); return L.search(); } if (k === '?') return L.help(); if (e.target.type === 'range') return;
    if (e.key === 'Enter' && $('.panel') && e.target.tagName !== 'BUTTON') return L.closeSheet();
    if (m === 'library') { if (e.target.tagName === 'BUTTON' && e.key === 'Enter') return; if (k === 'arrowleft') { S.focus(Math.round(S.target) - 1); L.paint(); } if (k === 'arrowright') { S.focus(Math.round(S.target) + 1); L.paint(); } if (k === 'enter' && S.focused()) A.openBook(S.focused()); if (k === 'n' && !c) L.newBook(); }
    else if (m === 'book') { if (e.target.tagName === 'BUTTON' && e.key === 'Enter') return; if (k === 'arrowleft' || k === 'arrowright') { A.wt = clamp((A.wt ?? A.idx()) + (k === 'arrowleft' ? -1 : 1), 0, S.max()); S.go(A.wt, 520).then(ok => { if (ok) { A.wt = null; L.paint(); } }); } if (k === 'enter') A.enter(A.idx()); if (k === 'g') A.toGrid(true); }
    else if (m === 'grid') { if (k === 'g') A.toGrid(false); }
    else if (m === 'edit') {
      if (c) { if (k === 'g') { no(); if (e.shiftKey) E.ungroup(); } else if (k === 'z') { no(); e.shiftKey ? E.redo() : E.undo(); } else if (k === 'y') { no(); E.redo(); } else if (k === 'c' && E.sel) { no(); E.copy(); } else if (k === 'x' && E.sel) { no(); E.cut(); } else if (k === 'd') { no(); E.dup(); } else if (k === 'a') { no(); E.all(); } else if (k === '=' || k === '+') { no(); E.zoom(1.3); } else if (k === '-') { no(); E.zoom(1 / 1.3); } else if (k === '0') { no(); E.fit(); } return; }
      if (E.key(e)) return no(); if (k === ' ') { no(); return E.space(true); } if (k === 'delete' || k === 'backspace') { no(); return E.del(); } if (k === 'pagedown' || (k === 'arrowright' && !E.sel)) return A.turn(1); if (k === 'pageup' || (k === 'arrowleft' && !E.sel)) return A.turn(-1); if (k === '0') return E.fit(); if (k === 'd') return F.layers.toggle(); if (k === 'q') return T.toggle(); if (k === 'i') return F.emit('eyedrop'); if (k === 'r') return T.rulerToggle(); if (k === 'l') return E.lockKey(); if (k === 'j') return E.unite(); if (k === 'y') return E.refine(); if (k === '[' || k === ']') { const t = T.cfg(T.tool), a = T.tools[T.tool].tam; if (a) { t.size = U.r2(clamp(t.size * (k === ']' ? 1.18 : 1 / 1.18), ...a)); T.save(); F.emit('tool'); F.toast('Espessura ' + String(Math.round(t.size * 10) / 10).replace('.', ',')); } return; } if (KEY[k]) T.pick(KEY[k]);
    }
  });
  addEventListener('keyup', e => { if (e.key === ' ') E.space(false); });

  /* ---------- início ---------- */
  (async () => {
    gl = $('#gl'); await DB.open(); try { await Promise.all([document.fonts.load('700 40px Grotesk'), document.fonts.load('600 16px Inter')]); } catch (e) { }
    const ok = S.init(gl); await F.theme.init(); await F.sons.init(); L.mount($('#ui')); E.mount($('#ed')); mountEd($('#ed')); F.layers.mount($('#ed')); await T.load(); T.mount($('#ed')); E.loadClip().catch(() => { }); L.gridInput($('#grid')); sceneInput();
    L.templates = await DB.kv('templates') || []; for (const t of L.templates) if (t.paper.img) await F.bitmap(t.paper.img); L.base = await DB.kv('ordem') === 'nome' ? 'nome' : 'manual'; L.sort = L.base; S.view = await DB.kv('vista') || 'row';
    L.books = (await DB.all('books')).sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)); if (!L.books.length && !(await DB.kv('visto'))) { $('#load').textContent = 'Preparando seus cadernos…'; await F.wait(30); try { L.books = await F.demo(); await DB.kv('visto', 1); } catch (e) { console.error(e); L.books = await DB.all('books'); } }
    for (const b of L.books) { if (b.cover.img) await F.bitmap(b.cover.img); if (b.paper.img) await F.bitmap(b.paper.img); }
    await F.sweep().catch(() => { });
    if (!ok) { $('#load').textContent = 'Este navegador está sem WebGL, necessário para os cadernos 3D. Ative a aceleração gráfica e recarregue.'; return; }
    mode('library'); L.sync(); const i0 = L.shown().reduce((m, b, i, a) => b.opened > a[m].opened ? i : m, 0); S.scroll = Math.max(0, i0 - .8); S.focus(L.books.length ? i0 : 0); L.paint(); S.start(); $('#load').remove(); if (!DB.persistent()) F.toast('Este navegador bloqueou o armazenamento: exporte seus cadernos antes de sair.', null, null, 7000); navigator.storage?.persist?.().catch(() => { }); F.ready = true; F.web?.start();
    addEventListener('dragover', e => { if (F.mode === 'library') e.preventDefault(); }); addEventListener('drop', e => { if (F.mode !== 'library') return; e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /json$/.test(f.name)); if (f) L.importFile(f); });
  })();
})();
;
/* ===== js/web.js ===== */
/* Folha — camada web: endereço de cada caderno e página, botão Voltar, instalação, uso sem internet e proteção entre abas. */
(function () {
  const F = window.Folha, A = F.app, L = F.lib, S = F.scene, inClaude = !!(window.claude && window.claude.use), W = F.web = {};
  const http = /^https?:$/.test(location.protocol);

  const alone = () => matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone, ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const held = F.light || ios;                                       // celular e tablet: o gesto ou botão de voltar do sistema não muda de tela

  /* ---------- endereço: #c-<caderno> e #c-<caderno>-<página>; recarregar volta ao mesmo lugar ---------- */
  const parse = h => { const m = /^#c-([a-z0-9]+)(?:-(\d+))?$/.exec(h || ''); return m ? { id: m[1], n: m[2] ? +m[2] - 1 : null } : null; };
  const now = () => { const b = A.book; if (!b) return ''; return '#c-' + b.id + (F.mode === 'edit' && F.edit.page ? '-' + (b.pages.indexOf(F.edit.page.id) + 1) : ''); };
  const depth = h => { const p = parse(h); return !p ? 0 : p.n == null ? 1 : 2; };
  let last = '', going = false, skip = false;
  W.track = () => {                                                  // chamado a cada mudança de estado estável
    if (going || inClaude || !F.ready) return; const h = now(); if (h === last) return; if (held) { try { history.replaceState(history.state, '', h || location.pathname + location.search); } catch (e) { } last = h; document.title = A.book ? A.book.title + ' · Folha' : 'Folha: cadernos de desenho'; return; } const d = depth(h) - depth(last), url = h || location.pathname + location.search;
    try { if (d > 0) { if (d === 2) history.pushState({ d: 1 }, '', h.replace(/-\d+$/, '')); history.pushState({ d: depth(h) }, '', url); } else if (d < 0) { skip = true; history.go(d); setTimeout(() => { skip = false; }, 600); } else history.replaceState({ d: depth(h) }, '', url); } catch (e) { } last = h;
    const b = A.book; document.title = b ? b.title + ' · Folha' : 'Folha: cadernos de desenho';
  };
  const settle = async () => { for (let i = 0; i < 160 && !['library', 'book', 'grid', 'edit'].includes(F.mode); i++) await F.wait(50); await F.wait(90); };
  W.goto = async h => {
    going = true; try { await settle(); const p = parse(h), b = p && L.books.find(x => x.id === p.id);
      if (!b) { if (F.mode === 'edit') await A.leave(); if (A.book) await A.closeBook(); }
      else { if (F.mode === 'edit' && (p.n == null || A.book !== b || A.book.pages.indexOf(F.edit.page.id) !== p.n)) await A.leave(); if (A.book !== b) { await A.goto(b, p.n == null ? undefined : p.n); } else if (p.n != null && F.mode !== 'edit') await A.enter(p.n); }
      last = now();
    } finally { going = false; }
  };
  if (!inClaude) addEventListener('popstate', e => { if (F.text.isOpen()) { F.text.finish(); if (held && e.state?.base) return shield(); } if (held && e.state?.base) { shield(); if (A.held()) A.exit(); return; } if (skip) { skip = false; return; } if (A.held()) { history.pushState({ d: 2 }, '', now()); A.exit(); return; } document.querySelector('#search')?.remove(); L.closeSheet(); L.closeCtx?.(); F.tray.closeSheet(); F.tray.closePop(); W.goto(location.hash); });

  /* ---------- toque: deslizar da borda não volta página ----------
     iPhone e iPad: o gesto é cancelado no primeiro toque junto à borda. Android: o gesto é do sistema e a página não consegue
     impedi-lo, então uma entrada de proteção no histórico o absorve e o caderno continua onde estava. */
  const shield = () => { try { history.pushState({ guard: 1 }, '', now() || location.pathname + location.search); } catch (e) { } };
  const arm = () => { if (!held || inClaude || (ios && (alone() || history.length < 2)) || history.state?.guard) return; try { history.replaceState({ base: 1 }, '', location.href); } catch (e) { } shield(); };
  if (held) {
    const EDGE = 26; let tap = null;
    addEventListener('touchstart', e => { tap = null; const t = e.changedTouches[0]; if (!e.cancelable || (t.clientX > EDGE && t.clientX < innerWidth - EDGE) || t.target.closest?.('input,textarea')) return; e.preventDefault(); const b = t.target.closest?.('button,a,label'); if (b && e.touches.length === 1) tap = { b, x: t.clientX, y: t.clientY }; }, { passive: false, capture: true });
    addEventListener('touchend', e => { const q = tap, t = e.changedTouches[0]; tap = null; if (q && Math.hypot(t.clientX - q.x, t.clientY - q.y) < 10 && !q.b.disabled) q.b.click(); }, { capture: true });        // o toque curto num botão junto à borda continua valendo
    addEventListener('touchcancel', () => { tap = null; }, { capture: true });
  }

  /* ---------- duas abas gravando a mesma biblioteca ---------- */
  const guard = () => { if (!navigator.locks) return; navigator.locks.request('folha-biblioteca', { ifAvailable: true }, k => { if (k) return new Promise(() => { }); if (inClaude) return F.toast('O Folha está aberto em outra janela. Desenhe em uma de cada vez.', null, null, 5000); const box = F.el('div', { id: 'dup', role: 'alertdialog', 'aria-label': 'Folha aberto em outra aba' }, F.el('div', null, F.el('h2', null, 'O Folha já está aberto em outra aba'), F.el('p', null, 'Desenhar nas duas ao mesmo tempo pode sobrescrever páginas. Feche a outra aba e continue por aqui.'), F.el('button', { type: 'button', class: 'big', onclick: () => location.reload() }, 'Já fechei, continuar'), F.el('button', { type: 'button', class: 'lk', onclick: () => box.remove() }, 'Só consultar'))); document.body.append(box); }).catch(() => { }); };

  /* ---------- instalar, tela cheia e uso sem internet ---------- */
  let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { ask = null; F.toast('Folha instalado. Abra pelo ícone, mesmo sem internet.'); });
  W.canInstall = () => !inClaude && http && !alone() && (!!ask || ios); W.install = async () => { if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); } else F.toast('No Safari: toque em Compartilhar e depois em Adicionar à Tela de Início.', null, null, 7000); };
  W.canFull = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !alone(); W.full = () => { const d = document, r = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else Promise.resolve((r.requestFullscreen || r.webkitRequestFullscreen).call(r)).catch(() => F.toast('A tela cheia não está disponível aqui.')); };
  const worker = () => {
    if (inClaude || !http || !('serviceWorker' in navigator)) return; const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => { const wait = w => F.toast('Há uma versão nova do Folha.', 'Atualizar', async () => { await F.edit.save(); w.postMessage('agora'); }, 9000); if (r.waiting && had) wait(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && had) wait(w); }); }); }).catch(() => { });
    let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re) { re = true; location.reload(); } });
  };
  /* após o início: retoma o endereço pedido */
  W.start = async () => { guard(); worker(); const h = location.hash; if (!inClaude && parse(h)) { last = ''; try { history.replaceState(held ? history.state : { d: 0 }, '', location.pathname + location.search); } catch (e) { } await W.goto(h); last = ''; W.track(); } arm(); };
})();
;
/* ===== js/nuvem.js ===== */
/* Folha — a parte visível do armazenamento: indicador na biblioteca, painel "Armazenamento e sincronização", lixeira, versões, conflitos
   e cópias. Também liga a sincronização ao aplicativo: decide quando é seguro trocar uma folha que está na memória. */
(function () {
  const F = window.Folha, U = F.u, DB = F.db, K = F.cofre, C = F.mescla, N = F.local, G = F.google, Y = F.sinc, P = F.copias, L = F.lib, A = F.app, S = F.scene, E = F.edit, T = F.tray, { el, ico, $ } = F, V = F.nuvem = {};
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, size = b => b == null ? '' : b < 1e3 ? b + ' B' : b < 1e6 ? Math.round(b / 1e3) + ' KB' : b < 1e9 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : (b / 1e9).toFixed(1).replace('.', ',') + ' GB';
  const ago = t => { if (!t) return 'ainda não'; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : new Date(t).toDateString() === new Date().toDateString() ? 'hoje, ' + hour(t) : day(t) + ', ' + hour(t); }, hour = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), day = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  const tb = (t, fn, c = '') => el('button', { type: 'button', class: 'tb ' + c, onclick: fn }, t), big = (t, fn) => el('button', { type: 'button', class: 'big', onclick: fn }, t), kv = (a, b) => el('div', { class: 'kv' }, el('span', null, a), typeof b === 'string' ? el('b', null, b) : b), p = (...t) => el('p', null, ...t), tgl = (t, on, fn) => el('label', { class: 'tg' }, el('input', { type: 'checkbox', checked: !!on, onchange: e => fn(e.target.checked) }), t);
  const fail = e => { if (e?.code !== 'cancelada') F.toast(e?.message || 'Não deu certo. Tente de novo.', null, null, 6000); };

  /* ---------- janela de pergunta: devolve o texto digitado, true, o valor de uma opção, ou null ---------- */
  const talk = ({ t, x, field, type = 'text', ph = '', val = '', ok = 'Continuar', bad, more = [], check, again }) => new Promise(done => {
    const was = document.activeElement, err = el('p', { class: 'err', role: 'alert' }), i = field && el('input', { type, placeholder: ph, 'aria-label': field, autocomplete: type === 'password' ? 'new-password' : 'off', maxlength: '200' }), j = again && el('input', { type, placeholder: again, 'aria-label': again, autocomplete: 'new-password', maxlength: '200' }), end = v => { removeEventListener('keydown', key, true); box.remove(); was?.focus?.({ preventScroll: true }); done(v); }; if (i) i.value = val;
    const form = el('form', { onsubmit: async e => { e.preventDefault(); const v = i ? i.value.trim() : true; if (i && !v) return i.focus(); if (j && j.value.trim() !== v) { err.textContent = 'As duas senhas não são iguais.'; return j.focus(); } if (check) { go.disabled = true; try { await check(v); } catch (q) { err.textContent = q.message; go.disabled = false; return i?.focus(); } } end(v); } }), go = el('button', { type: 'submit', class: 'big' + (bad ? ' bad' : '') }, ok);
    form.append(...[el('h2', { id: 'dlgt' }, t), ...[].concat(x || []).map(s => typeof s === 'string' ? el('p', null, s) : s), i, j, err, go, ...more.map(([n, v]) => el('button', { type: 'button', class: 'tb', onclick: () => end(v) }, n)), el('button', { type: 'button', class: 'lk', onclick: () => end(null) }, 'Cancelar')].filter(Boolean));
    const key = e => { if (!box.contains(e.target) && e.key !== 'Escape' && e.key !== 'Tab') return; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(null); } if (e.key === 'Tab') { const f = [...form.querySelectorAll('input,button:not(:disabled)')], k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }, box = el('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlgt' }, form); addEventListener('keydown', key, true); document.body.append(box); (i || go).focus();
  }); V.talk = talk;

  /* ---------- ligação com o aplicativo ---------- */
  let touch = 0, late = false, warned = ''; for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(t, () => { touch = Date.now(); }, { capture: true, passive: true });
  V.STILL = 4000; const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && !/range|checkbox/.test(document.activeElement.type) && !document.activeElement.closest('.nuv,.dlg');
  Y.app.may = (k, book, del) => {
    const m = F.mode; if (!F.ready || !['library', 'book', 'grid', 'edit'].includes(m) || $('#ctx') || $('#ask') || $('#txt')) return false; const id = k.slice(2), open = A.book?.id === book;
    if (del && open && (k[0] === 'b' || (m === 'edit' && E.page?.id === id))) { if (warned !== k) { warned = k; F.toast(k[0] === 'b' ? 'Este caderno foi apagado em outro aparelho. Ele vai para a lixeira quando você fechar.' : 'Esta página foi apagada em outro aparelho. Ela vai para a lixeira quando você sair dela.', null, null, 7000); } return false; }
    if (k[0] === 'b' && ($('.panel:not(.nuv)') || typing())) return false; if (k[0] === 'p' && m === 'edit' && E.page?.id === id) return Date.now() - touch > V.STILL && !E.sel && !F.text.isOpen(); return true;
  };
  const seen = async b => { if (b.cover?.img) { F.dropBitmap(b.cover.img); await F.bitmap(b.cover.img); } if (b.paper?.img) { F.dropBitmap(b.paper.img); await F.bitmap(b.paper.img); } };
  const copy = (to, from, keepKeys = []) => { for (const k of Object.keys(to)) if (!(k in from) && !keepKeys.includes(k)) delete to[k]; Object.assign(to, from); };
  Y.app.page = async pg => {
    for (const i of F.blobIds({ items: pg.items || [], paper: pg.paper || {} })) F.dropBitmap(i);
    if (F.mode === 'edit' && E.page?.id === pg.id) { const o = E.page; copy(o, pg, ['al']); E.forgetHist(o.id); await E.open(o); F.toast('Página atualizada com o que mudou em outro aparelho.'); return; }
    A.forget(pg.id); if (A.book?.pages.includes(pg.id)) await L.redo(pg.id).catch(() => { }); else F.emit('thumb', pg.id);
  };
  Y.app.book = async b => {
    if (!await DB.get('books', b.id)) return; await seen(b); const o = L.books.find(x => x.id === b.id); if (!o) { await shelf(); return; } const was = o.pages.join(), { opened, last, ...x } = structuredClone(b); copy(o, x, ['opened', 'last']); o.last = Math.min(o.last || 0, o.pages.length - 1); S.refresh(o);
    if (A.book === o && was !== o.pages.join()) { S.pagesChanged(F.mode === 'edit' ? o.pages.indexOf(E.page.id) : Math.min(A.idx(), o.pages.length - 1)); if (F.mode === 'grid') await L.grid(); } if (A.book === o) F.emit('hist'); if (F.mode !== 'edit') L.paint();
  };
  /* a estante segue o banco: quem saiu, quem entrou e a ordem */
  const shelf = Y.app.lib = async () => {
    const all = (await DB.all('books')).sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)), live = new Map(L.books.map(b => [b.id, b])), out = []; for (const b of all) { const o = live.get(b.id); if (o) { o.ord = b.ord; out.push(o); } else { await seen(b); out.push(b); } }
    if (A.book && !out.includes(A.book)) return; L.books = out; L.templates = await DB.kv('templates') || []; if (F.mode === 'library') { late = false; const f = S.focused()?.id; L.sync(f && out.some(b => b.id === f) ? f : undefined); } else late = true;
  };
  Y.app.cover = async b => { await seen(b); const c = F.drawCover(b.cover, b.title); return F.toBlob(c, 'image/webp', .85).catch(() => F.toBlob(c)); };
  Y.app.tools = async () => { const t = await DB.kv('bandeja'); return t ? { tool: t.tool, color: t.color, set: t.set, favs: t.favs, pal: t.pal, pals: t.pals } : null; };
  const open0 = E.open; E.open = async pg => { C.ident(pg.items); if (pg.items.length) N.keep(pg, 'antes de editar').catch(() => { }); return open0(pg); };
  F.on('mode', m => { if (m !== 'edit' && on && Y.auto && Y.pend) Y.soon(1200); if (m === 'library') { warned = ''; if (late) queueMicrotask(shelf); if (Y.st === 'espera' && on) Y.soon(300); } });

  /* ---------- quando sincronizar ---------- */
  let on = false, tick = 0, saved = 0; const auto = async () => await K.conf('auto') ?? true;
  F.on('gravou', () => { clearTimeout(saved); saved = setTimeout(async () => { await Y.count(); if (on && Y.auto) Y.soon(F.mode === 'edit' ? 15000 : 3000); else F.emit('sinc'); }, 400); });     // desenhando, junta 15 s de traços num envio só; ao sair da página, envia logo
  const wake = async () => { if (!on || !Y.auto || document.hidden) return; if (!G.ok() && navigator.onLine !== false && F.mode === 'library' && Date.now() - hid > 3e5 && await G.silent(() => F.mode === 'library' && !$('.panel') && !$('.dlg'))) return; Y.soon(200); }; let hid = 0;
  /* o acesso do Google vence em 1 hora. Com a estante parada, o Folha renova sozinho onde o navegador deixa */
  const calm = () => F.mode === 'library' && !document.hidden && Date.now() - touch > 15000 && !$('.panel') && !$('.dlg');
  const poll = () => { clearInterval(tick); if (on && Y.auto && !document.hidden) tick = setInterval(() => { if (navigator.onLine === false) return; if (G.ok()) Y.soon(0); else G.silent(calm); }, 30000); };
  V.start = async () => {
    if (!N.on) { V.dead = true; return; } on = !!await K.conf('ligado'); Y.auto = await auto(); Y.last = await K.conf('ultima') || 0; Y.quota = await K.conf('espaco') || null; await G.load(); await Y.count(); if (!on) { await N.expire(); F.emit('sinc'); } else { Y.st = G.ok() ? 'espera' : 'entrar'; F.emit('sinc'); if (G.ok()) { if (Y.auto) Y.soon(1200); } else if (Y.auto && await G.silent(() => Date.now() - touch > 4000 && ['busy', 'library'].includes(F.mode))) return; }
    addEventListener('online', () => { F.emit('sinc'); wake(); }); addEventListener('offline', () => F.emit('sinc')); document.addEventListener('visibilitychange', () => { poll(); if (document.hidden) { hid = Date.now(); if (on && Y.auto && Y.pend && G.ok()) Y.run(); } else wake(); }); poll(); setTimeout(() => P.auto().then(ok => ok && F.emit('copias')), 25000);
  };

  /* ---------- indicador ---------- */
  let badge = null; const look = () => { if (V.dead) return ['warn', 'Sem armazenamento', 'bad']; if (!on) return G.works() && G.id ? ['cloud', 'Entrar com Google', 'act'] : ['check', 'Salvo localmente', '']; if (navigator.onLine === false) return ['cloudoff', 'Offline', '']; return { sinc: ['sync', 'Sincronizando', 'go'], ok: ['cloud', 'Sincronizado', ''], espera: ['check', 'Salvo localmente', ''], off: ['cloudoff', 'Offline', ''], entrar: ['sync', 'Tocar para atualizar', 'act'], erro: ['warn', 'Erro de sincronização', 'bad'], pausa: ['warn', 'Precisa de você', 'act'], local: ['check', 'Salvo localmente', ''] }[Y.st]; };
  const paint = () => { if (!badge) return; const [i, t, c] = look(), full = t + (on && Y.pend && Y.st !== 'sinc' ? `. ${pl(Y.pend, 'alteração pendente', 'alterações pendentes')}` : '') + '. Abrir Armazenamento e sincronização'; badge.className = 'syn gl ' + c; if (badge.dataset.k !== i + t) { badge.dataset.k = i + t; badge.innerHTML = ico(i, 20); badge.append(el('span', null, t)); } badge.setAttribute('aria-label', full); badge.title = full; };
  V.badge = () => { badge ||= el('button', { type: 'button', onclick: () => (on ? Y.st === 'entrar' : G.works() && G.id) && navigator.onLine !== false ? connect() : V.open() }); paint(); return badge; };

  /* ---------- conectar ---------- */
  const connect = pick => {                                                     // direto no toque, sem espera antes: o navegador só abre a janela assim
    const go = G.connect(pick); F.emit('sinc'); go.then(async () => { on = true; await K.conf('ligado', true); G.retry(); Y.ask = null; poll(); await Y.run(); draw(); }).catch(fail).finally(() => F.emit('sinc')); setTimeout(() => F.emit('sinc'), 6000);
  };
  const off = async () => { if (!await talk({ t: 'Desconectar a conta Google?', x: ['Os cadernos continuam neste aparelho e no Drive. Só param de se atualizar um com o outro.', 'Para tirar também a permissão do Folha na sua conta, use “Revogar acesso”.'], ok: 'Desconectar' })) return; on = false; await Y.leave(); poll(); draw(); };
  const revoke = async () => { if (!await talk({ t: 'Revogar o acesso do Folha?', x: ['A permissão sai da sua conta Google em todos os aparelhos. Os arquivos continuam no Drive.', 'Se depois você conectar de novo e o Folha não enxergar a pasta antiga, ele para e pergunta antes de criar outra.'], ok: 'Revogar acesso', bad: true })) return; on = false; if (!G.ok()) F.toast('O acesso já venceu. Confira também em myaccount.google.com/connections.', null, null, 7000); await G.revoke(); await Y.leave(); draw(); };

  /* ---------- o que precisa da pessoa ---------- */
  const ask = () => {
    const a = Y.ask; if (!a) return null; const box = (t, x, ...b) => el('div', { class: 'card', role: 'alert' }, el('h3', null, t), ...[].concat(x).map(s => p(s)), ...b), say = (v, x) => Y.answer(a.tipo, v, x).then(draw, fail);
    return {
      raiz: () => a.como === 'lixeira' ? box('A pasta principal está na lixeira do Drive', 'Nada foi apagado deste aparelho.', big('Tirar da lixeira do Drive', () => say('restaurar')), tb('Criar uma pasta nova com os cadernos daqui', () => say('recriar'))) : box('Não encontrei a pasta principal no Drive', 'Ela pode ter sido apagada, ou esta credencial do Google não é a mesma de antes. Nada foi apagado deste aparelho.', tb('Procurar de novo', () => { Y.ask = null; Y.run({ scan: true }).then(draw); }), tb('Criar uma pasta nova com os cadernos daqui', async () => { if (await talk({ t: 'Criar uma pasta nova no Drive?', x: 'Os cadernos deste aparelho serão enviados para ela. Se a pasta antiga ainda existir, ela fica como está.', ok: 'Criar pasta' })) say('recriar'); })),
      massa: () => box('Muita coisa sumiu do Drive de uma vez', [a.cadernos ? `${pl(a.cadernos, 'caderno foi apagado', 'cadernos foram apagados')} direto no Drive: ${a.nomes.join(', ')}${a.cadernos > a.nomes.length ? '…' : ''}.` : `${pl(a.folhas, 'folha foi apagada', 'folhas foram apagadas')} direto no Drive.`, 'Foi de propósito?'], big('Não, devolver ao Drive', () => say('manter')), tb('Sim, mandar para a lixeira aqui também', () => say('apagar'))),
      conta: () => box('Esta é outra conta Google', [`Estes cadernos sincronizam com ${a.antiga}. Você entrou com ${a.nova}. Nada foi enviado nem apagado.`], big('Entrar com a conta de antes', () => connect(true)), tb('Passar a usar a conta nova', async () => { if (await talk({ t: 'Usar ' + a.nova + '?', x: ['Os cadernos deste aparelho vão para o Drive dessa conta, junto com os que já estiverem lá.', 'Na conta anterior tudo fica como está. Uma cópia de segurança é feita antes.'], ok: 'Usar esta conta' })) Y.useNew().then(() => Y.run()).then(draw, fail); })),
      senha: () => box('Os cadernos do Drive estão cifrados', 'Digite a senha da criptografia para este aparelho ler e enviar.', big('Digitar a senha', async () => { if (await talk({ t: 'Senha da criptografia', field: 'Senha', type: 'password', ph: 'Senha', ok: 'Abrir', check: v => Y.answer('senha', '', v) })) draw(); })),
      copia: () => box('Não coube uma cópia de segurança aqui', 'Antes da primeira sincronização, o Folha guarda uma cópia de tudo. Este navegador não tem espaço para ela. Baixe a cópia para outro lugar e continue.', big('Baixar a cópia', async () => { await V.export(); }), tb('Já baixei, continuar', () => say('ok'))),
      versao: () => box('Atualize o Folha neste aparelho', 'Os cadernos do Drive foram gravados por uma versão mais nova. Nada foi mudado aqui.', big('Atualizar', () => location.reload())),
      removido: () => box('Este aparelho foi removido da sincronização', 'Os cadernos continuam aqui. Para voltar a sincronizar, conecte a conta de novo.')
    }[a.tipo]?.() || null;
  };

  /* ---------- painel ---------- */
  let panel = null, opened = new Set(); const fold = (k, t, ...ch) => { const d = el('details', null, el('summary', null, t), el('div', { class: 'rows' }, ...ch)); d.open = opened.has(k); d.addEventListener('toggle', () => { d.open ? opened.add(k) : opened.delete(k); }); return d; };
  const steps = () => el('div', null, el('ol', null, el('li', null, 'Entre com a conta Google do seu Drive em ', el('a', { href: 'https://console.cloud.google.com/auth/overview/personal', target: '_blank', rel: 'noopener noreferrer' }, 'Modo pessoal do Google Cloud'), '.'), el('li', null, 'Em ', el('b', null, 'Application type'), ', escolha ', el('b', null, 'Web application'), '.'), el('li', null, 'Em ', el('b', null, 'Authorized redirect URIs'), ', cole este endereço:', el('code', null, G.here())), el('li', null, 'Se houver ', el('b', null, 'Authorized JavaScript origins'), ', cole este:', el('code', null, location.origin)), el('li', null, 'Aceite os termos, conclua e copie o ', el('b', null, 'Client ID'), '. O Client secret não é usado: não cole aqui.'), el('li', null, 'Ative a ', el('a', { href: 'https://console.cloud.google.com/apis/library/drive.googleapis.com', target: '_blank', rel: 'noopener noreferrer' }, 'Google Drive API'), ' no mesmo projeto.')));
  const setId = async () => { const v = await talk({ t: 'ID de cliente do Google', x: 'Cole o Client ID que o Google Cloud mostrou. Ele não é secreto.', field: 'ID de cliente', ph: '….apps.googleusercontent.com', val: G.id, ok: 'Guardar', check: s => G.setId(s) }); if (v) draw(); };
  async function body() {
    const web = G.works(), out = [], conta = await K.conf('conta'), q = Y.quota, plan = await P.plan(), trash = N.on ? await N.trash() : [], clashes = await K.conf('conflitos') || [], err = Y.st === 'erro';
    if (!N.on) return [p('Este navegador bloqueou o armazenamento, então não há como sincronizar nem guardar cópias. Exporte seus cadernos antes de sair.')];
    const a = ask(); if (a) out.push(a); if (clashes.length) out.push(el('div', { class: 'card' }, el('h3', null, pl(clashes.length, 'mudança para você conferir', 'mudanças para você conferir')), p('O mesmo lugar foi editado em dois aparelhos. As duas versões estão guardadas.'), big('Ver as duas versões', V.clashes)));
    /* conta */
    out.push(el('h3', null, 'Conta')); if (!web) out.push(p(!window.claude ? 'Aberto como arquivo, o Folha guarda os cadernos só neste navegador. A sincronização funciona no endereço do seu site.' : 'Aqui dentro do Claude, o Folha guarda os cadernos só neste navegador: esta página não pode falar com o Google. A sincronização funciona no seu site.'), p('Para levar os cadernos, use “Exportar tudo” aqui e “Restaurar de um arquivo” no site, uma vez só, em um aparelho.'));
    else if (!G.id) out.push(p('Seus cadernos ficam salvos neste aparelho. Com o Google Drive, eles aparecem também nos outros. O Folha só enxerga os arquivos que ele mesmo criar no seu Drive.'), big('Colar o ID de cliente', setId), fold('passos', 'Como conseguir o ID de cliente', steps()));
    else if (!on) out.push(p('Entre com a mesma conta em cada aparelho. O que você fizer em um aparece no outro, e tudo fica guardado no seu Google Drive.'), big(G.waiting() ? 'Abrir a janela do Google de novo' : 'Entrar com Google', () => connect()), paste(), p('O Folha só enxerga os arquivos que ele mesmo criar no seu Drive.'), !G.site && fold('cred', 'Credencial do Google', p('ID de cliente: ', el('b', null, G.id)), tb('Trocar o ID de cliente', setId), steps()));
    else { const root = Y.live('r'); out.push(kv('Google', G.ok() ? 'conectado' : 'acesso vencido'), kv('E-mail', conta?.email || '…'), kv('Pasta principal', el('b', null, root?.name || Y.NAME, ' ', root && G.ok() && el('button', { type: 'button', onclick: async () => { const v = await talk({ t: 'Nome da pasta principal', x: 'A pasta também pode ser movida para qualquer lugar do seu Drive: o Folha continua achando.', field: 'Nome', val: root.name, ok: 'Renomear' }); if (v) Y.renameRoot(v).then(draw, fail); } }, 'Renomear'))), kv('Espaço disponível', q?.limit ? `${size(q.limit - q.usage)} de ${size(+q.limit)}` : q ? 'sem limite' : '…')); if (!G.ok()) out.push(big('Entrar de novo', () => connect()), paste(), p('O Google libera o acesso por cerca de 1 hora. Suas mudanças ficam salvas aqui enquanto isso.')); out.push(el('div', { class: 'two' }, tb('Verificar conexão', async () => { F.toast('Verificando…'); const ok = await Y.run({ scan: true }); F.toast(ok ? 'Conexão funcionando.' : Y.step && Y.st !== 'pausa' ? Y.step : 'Veja o que falta no painel.', null, null, 5000); draw(); }), tb('Desconectar', off)), fold('cred', G.site ? 'Conta e permissão' : 'Permissão e credencial', !G.site && p('ID de cliente: ', el('b', null, G.id)), el('div', { class: 'two' }, tb('Trocar conta', () => connect(true)), tb('Revogar acesso', revoke, 'red')), !G.site && tb('Trocar o ID de cliente', setId))); }
    /* sincronização */
    if (web && on) {
      const devs = Object.entries(await K.conf('aparelhos') || {}).filter(([, d]) => !d.fora), me = (await N.device()).id, hist = (await N.history()).slice(0, 40), ligada = !!Y.live('k');
      out.push(el('h3', null, 'Sincronização'), tgl('Sincronização automática', Y.auto, async v => { Y.auto = v; await K.conf('auto', v); poll(); v ? Y.soon(100) : Y.quiet(); }), kv('Última sincronização', ago(Y.last)), kv('Alterações pendentes', String(Y.pend)), Y.st === 'sinc' && kv('Progresso', Y.step || 'Sincronizando'), err && p(Y.step), Object.assign(big('Sincronizar agora', () => G.ok() ? Y.run().then(draw) : connect()), { disabled: Y.st === 'sinc' }));
      out.push(fold('disp', 'Aparelhos', ...devs.map(([id, d]) => row(d.nome + (id === me ? ' (este)' : ''), 'visto ' + ago(d.visto), id === me ? ['Renomear', async () => { const v = await talk({ t: 'Nome deste aparelho', field: 'Nome', val: d.nome, ok: 'Guardar' }); if (v) { await N.rename(v); draw(); } }] : ['Remover', async () => { if (await talk({ t: `Remover ${d.nome}?`, x: ['Quando esse aparelho abrir o Folha, ele para de sincronizar. Os cadernos que já estão nele continuam lá.', 'Se ele foi perdido ou roubado, revogue também o acesso na sua conta Google.'], ok: 'Remover', bad: true })) { await Y.expel(id); Y.soon(100); draw(); } }, 'red']))), fold('hist', 'Histórico', ...(hist.length ? hist.map(h => row(h.txt, ago(h.at))) : [p('Nada ainda.')])));
      out.push(fold('cif', 'Criptografia', p(ligada ? 'Ligada. O conteúdo sai deste aparelho já cifrado, e no Drive aparecem só nomes sem sentido.' : 'Desligada. Os arquivos ficam legíveis no seu Drive. Com ela ligada, nem o Google consegue ler, mas você precisa da senha em cada aparelho.'), ligada ? el('div', { class: 'two' }, tb('Trocar a senha', async () => { const o = await talk({ t: 'Senha atual', field: 'Senha atual', type: 'password', ok: 'Continuar' }); if (!o) return; if (await talk({ t: 'Senha nova', field: 'Senha nova', type: 'password', ph: 'Senha nova', again: 'Repita a senha', ok: 'Trocar', check: v => { if (v.length < 8) throw new Error('Use pelo menos 8 caracteres.'); return Y.repass(o, v); } })) F.toast('Senha trocada.'); }), tb('Desligar', async () => { if (await talk({ t: 'Desligar a criptografia?', x: 'Os cadernos serão reenviados sem cifra e poderão ser lidos por quem tiver acesso ao seu Drive.', ok: 'Desligar' })) Y.decrypt().then(draw, fail); })) : tb('Ligar a criptografia', async () => { if (await talk({ t: 'Criar uma senha', x: ['Sem esta senha, ninguém lê os arquivos do Drive, nem você. Ela não é guardada em lugar nenhum e não dá para recuperar.', 'Todos os cadernos serão enviados de novo, cifrados.'], field: 'Senha', type: 'password', ph: 'Pelo menos 8 caracteres', again: 'Repita a senha', ok: 'Ligar', check: v => { if (v.length < 8) throw new Error('Use pelo menos 8 caracteres.'); if (!G.ok()) throw new Error('Entre no Google primeiro.'); } }).then(v => v && Y.encrypt(v).then(draw, fail))) draw(); })));
    }
    /* armazenamento */
    const est = await navigator.storage?.estimate?.().catch(() => null), st = web && on ? await Y.stats() : null; out.push(el('h3', null, 'Armazenamento'), est && kv('Neste aparelho', size(est.usage)), st && kv('Cadernos no Drive', size(st.bytes)), st && kv('Arquivos no Drive', String(st.arquivos)), st && kv('Pendentes', String(Y.pend)), st && st.copias > 0 && kv('Cópias no Drive', size(st.copias)), kv('Na lixeira', el('b', null, pl(trash.length, 'item', 'itens'), ' ', el('button', { type: 'button', onclick: () => V.bin() }, 'Abrir'))), st && tb('Limpar arquivos sem uso', async () => { if (!G.ok()) return F.toast('Entre no Google primeiro.'); await Y.run({ scan: true, tidy: true }); F.toast('Limpeza feita. Imagens que saíram há pouco esperam o prazo da lixeira.', null, null, 5000); draw(); }));
    /* cópias */
    const loc = await P.local(), dr = web && on ? P.drive() : []; out.push(el('h3', null, 'Backup'), p('Uma cópia guarda a biblioteca como ela está agora. Ela não muda quando você edita ou apaga um caderno.'), el('div', { class: 'two' }, tb('Criar backup', make), tb('Exportar tudo', V.export)), el('p', { class: 'cap' }, 'Backup automático'), T.chips(['Nunca', 'Por dia', 'Por semana', 'Por mês'], ['nunca', 'dia', 'semana', 'mes'].indexOf(plan.freq), i => P.setPlan({ freq: ['nunca', 'dia', 'semana', 'mes'][i] })), web && on && tgl('Guardar também no Drive', plan.drive, v => P.setPlan({ drive: v })), fold('cop', `Restaurar (${loc.length + dr.length})`, ...loc.map(c => copyRow(c, 'neste aparelho', () => P.load(c.id), () => P.remove(c.id))), ...dr.map(c => copyRow({ ...c, why: c.auto ? 'automática' : 'feita por você' }, 'no Drive', () => P.fromDrive(c.id), () => P.dropDrive(c.id))), tb('Restaurar de um arquivo', async () => { const [f] = await F.openFile(P.EXT + ',application/octet-stream'); if (f) restore(async () => f); })));
    return out.filter(Boolean);
  }
  const paste = () => G.waiting() ? tb('Colar código', async () => { if (await talk({ t: 'Colar código', x: 'Use só se a janela do Google mostrou um código para copiar.', field: 'Código', ph: 'FOLHA-…', ok: 'Conectar', check: v => G.code(v) })) draw(); }) : '';
  const row = (t, s, ...acts) => el('div', { class: 'row' }, el('b', null, t), el('small', null, s), acts.length ? el('div', { class: 'acts' }, ...acts.map(([n, f, c]) => el('button', { type: 'button', class: c || '', onclick: f }, n))) : null);
  const copyRow = (c, onde, get, del) => row(day(c.at) + ', ' + hour(c.at), `${c.why} · ${size(c.bytes)} · ${onde}${c.cif ? ' · com senha' : ''}`, ['Usar', () => restore(get)], ['Baixar', async () => { try { await F.saveFile(P.name(c.at), await get(), true); } catch (e) { fail(e); } }], ['×', async () => { if (await talk({ t: 'Excluir este backup?', x: 'Os cadernos não mudam. Só esta cópia deixa de existir.', ok: 'Excluir', bad: true })) { await del().catch(fail); draw(); } }, 'red']);
  const busy = async (m, f) => { const b = el('div', { id: 'busy', role: 'status' }, m); document.body.append(b); try { return await f(); } finally { b.remove(); } };
  const make = async () => { const pass = el('input', { type: 'checkbox' }), dv = el('input', { type: 'checkbox' }), ok = await talk({ t: 'Criar backup', x: ['A cópia fica neste aparelho.', el('label', { class: 'tg' }, pass, 'Proteger com senha'), ...(on && G.ok() ? [el('label', { class: 'tg' }, dv, 'Guardar também no Drive')] : [])], ok: 'Criar' }); if (!ok) return; let s; if (pass.checked) { s = await talk({ t: 'Senha do backup', x: 'Sem ela, a cópia não abre. Não dá para recuperar.', field: 'Senha', type: 'password', ph: 'Senha', again: 'Repita a senha', ok: 'Criar' }); if (!s) return; } try { await busy('Criando backup…', () => P.create({ pass: s, drive: dv.checked })); F.toast('Backup criado e conferido.'); } catch (e) { fail(e); } draw(); };
  V.export = async () => { const pass = el('input', { type: 'checkbox' }); if (!await talk({ t: 'Exportar tudo', x: ['Um arquivo com todos os cadernos, para guardar em outro lugar ou em um disco externo.', el('label', { class: 'tg' }, pass, 'Proteger com senha')], ok: 'Exportar' })) return; let s; if (pass.checked) { s = await talk({ t: 'Senha do arquivo', x: 'Sem ela, o arquivo não abre.', field: 'Senha', type: 'password', ph: 'Senha', again: 'Repita a senha', ok: 'Exportar' }); if (!s) return; } try { const c = await busy('Reunindo páginas e imagens…', () => P.make('exportada', { pass: s })); await F.saveFile(P.name(c.at), c.blob, true); } catch (e) { fail(e); } };
  const restore = V.restore = async get => {
    let b, c, s; try { b = await busy('Abrindo o backup…', get); try { c = await P.open(b); } catch (e) { if (e.code !== 'senha') throw e; s = await talk({ t: 'Senha do backup', field: 'Senha', type: 'password', ok: 'Abrir', check: async v => { c = await P.open(b, v); } }); if (!s) return; } } catch (e) { return fail(e); }
    const names = c.cadernos.map(x => x.nome), mode = await talk({ t: `Backup de ${day(c.criada)}, ${hour(c.criada)}`, x: [`${pl(names.length, 'caderno', 'cadernos')}: ${names.slice(0, 6).join(', ')}${names.length > 6 ? '…' : ''}.`, '“Voltar” deixa estes cadernos como estavam na cópia. Cadernos criados depois não mudam, e o estado de agora fica guardado em um backup.'], ok: 'Voltar estes cadernos', more: [['Trazer como cadernos novos', 'juntar'], ['Só conferir se está inteiro', 'ver']] }); if (!mode) return;
    if (mode === 'ver') { try { const r = await busy('Conferindo…', () => P.verify(b, s)); F.toast(`Backup inteiro: ${pl(r.cadernos, 'caderno', 'cadernos')}, ${r.partes} partes conferidas.`, null, null, 5000); } catch (e) { fail(e); } return; }
    try { if (F.mode === 'edit') await A.leave(); if (A.book) await A.closeBook(); const n = await busy('Restaurando…', () => P.restore(b, { pass: s, mode: mode === 'juntar' ? 'juntar' : 'voltar' })); for (const k of L.books) for (const id of k.pages) { A.forget(id); F.emit('thumb', id); } const all = await DB.all('books'); for (const k of all) { const o = L.books.find(x => x.id === k.id); if (o) { copy(o, k); S.refresh(o); } } await shelf(); F.toast(pl(n, 'caderno restaurado.', 'cadernos restaurados.')); } catch (e) { if (e.ask) e = new Error('Não há espaço para guardar o estado de agora antes de restaurar. Exporte e libere espaço.'); fail(e); } draw();
  };
  let queued = false; const draw = async () => { paint(); if (!panel?.isConnected || panel.dataset.k !== 'conta') return; if (queued) return; queued = true; await F.wait(30); queued = false; const b = panel?.querySelector('.pb'); if (!b) return; const y = b.scrollTop, act = document.activeElement?.closest?.('.pb') ? [...b.querySelectorAll('button,summary,input')].indexOf(document.activeElement) : -1, ch = await body(); if (panel?.dataset.k !== 'conta' || !b.isConnected) return; b.replaceChildren(...ch); b.scrollTop = y; if (act >= 0) b.querySelectorAll('button,summary,input')[act]?.focus({ preventScroll: true }); };
  const show = (k, t, ...ch) => { panel = L.panel(t, ...ch); panel.classList.add('nuv'); panel.dataset.k = k; return panel; };
  V.open = async () => show('conta', 'Armazenamento e sincronização', ...await body()); const slow = F.debounce(draw, 250); for (const e of ['sinc', 'copias', 'lixo', 'conflito']) F.on(e, () => { if (Y.ask?.tipo === 'removido') { on = false; poll(); } paint(); slow(); });

  /* ---------- lixeira ---------- */
  const DAYS = [1, 7, 15, 30]; V.bin = async () => {
    if (!N.on) return F.toast('Este navegador bloqueou o armazenamento, então não há lixeira.'); const l = await N.trash(), d = await N.days(), again = () => V.bin(), left = v => { const n = Math.ceil((v.at + d * 864e5 - Date.now()) / 864e5); return n > 1 ? `apaga em ${n} dias` : 'apaga em até 1 dia'; };
    const back = async v => { try { if (v.vazio) { if (!on || !G.ok()) return F.toast('O conteúdo está só no Drive. Conecte a conta para restaurar aqui.', null, null, 5000); if (!await busy('Buscando no Drive…', () => Y.bring(v))) return F.toast('O conteúdo não está mais no Drive. Restaure no aparelho em que foi apagado.', null, null, 6000); } const b = await N.restore(v.k, v.id); if (!b) return F.toast('O caderno desta folha também foi apagado. Restaure o caderno primeiro.', null, null, 5000); await shelf(); if (v.k === 'p') { S.refresh(b); if (A.book === b) { S.pagesChanged(A.idx()); if (F.mode === 'grid') L.grid(); } L.paint(); } F.toast('Restaurado.'); again(); } catch (e) { fail(e); } };
    const kill = async v => { if (!await talk({ t: v.k === 'b' ? `Apagar “${v.t}” de vez?` : 'Apagar esta folha de vez?', x: [`${v.k === 'b' ? 'O caderno, as folhas e as imagens que só ele usa' : 'A folha e as imagens que só ela usa'} somem deste aparelho${on ? ', do Google Drive e dos seus outros aparelhos' : ''}. Não dá para desfazer.`, 'Backups que você já fez não mudam.'], ok: 'Apagar de vez', bad: true })) return; await N.purge(v.k, v.id, 'def'); if (on) Y.soon(100); F.toast('Apagado de vez.'); again(); };
    show('lixo', 'Lixeira', p(l.length ? 'O que você apagou fica aqui até o prazo acabar.' : 'A lixeira está vazia.'), el('p', { class: 'cap' }, 'Prazo'), T.chips(DAYS.map(n => pl(n, 'dia', 'dias')), DAYS.indexOf(d), async i => { if (DAYS[i] < d && l.some(v => Date.now() - v.at > DAYS[i] * 864e5) && !await talk({ t: `Mudar o prazo para ${pl(DAYS[i], 'dia', 'dias')}?`, x: 'O que já passou desse prazo será apagado de vez.', ok: 'Mudar', bad: true })) return again(); await N.setDays(DAYS[i]); if (!on) await N.expire(); again(); }), el('div', { class: 'rows' }, ...l.map(v => row(v.k === 'b' ? v.t : `${v.t || 'Folha ' + ((v.i ?? 0) + 1)} · ${v.bt || ''}`, `${ago(v.at)}${v.by ? ' · ' + v.by : ''} · ${left(v)}`, ['Restaurar', () => back(v)], ['Apagar', () => kill(v), 'red']))), l.length ? tb('Esvaziar a lixeira', async () => { if (!await talk({ t: 'Esvaziar a lixeira?', x: [`${pl(l.length, 'item some', 'itens somem')} de vez deste aparelho${on ? ', do Google Drive e dos seus outros aparelhos' : ''}. Não dá para desfazer.`, 'Backups que você já fez não mudam.'], ok: 'Esvaziar', bad: true })) return; for (const v of await N.trash()) await N.purge(v.k, v.id, 'def'); if (on) Y.soon(100); again(); }, 'red') : '');
  };

  /* ---------- versões e conflitos ---------- */
  const pic = pg => { const c = el('canvas', { width: '320', height: '240' }); F.render.page(pg, 320).then(k => c.getContext('2d').drawImage(k, 0, 0, 320, 240)).catch(() => { }); return c; };
  const use = async (id, pg, why = 'antes de voltar') => { const cur = await DB.get('pages', id); if (!cur) throw new Error('Esta folha não existe mais.'); if (!Y.app.may('p:' + id, cur.bookId)) throw new Error('Saia da página antes de trocar a versão.'); await N.keep(cur, why, { force: true }); const n = { ...structuredClone(pg), id, bookId: cur.bookId, updated: Date.now() }; await DB.put('pages', n); await DB.del('thumbs', id); await Y.app.page(n); };
  V.versions = async id => { const l = await N.versions(id); show('ver', 'Versões desta página', p(l.length ? 'O Folha guarda como a página estava antes de cada edição. São até 12 por página.' : 'Ainda não há versões. A primeira aparece depois que você editar esta página de novo.'), el('div', { class: 'vs' }, ...l.map(v => el('div', null, pic(v.page), el('b', null, `${day(v.at)}, ${hour(v.at)}`), el('small', null, v.why), el('button', { type: 'button', onclick: async () => { try { await use(id, v.page); F.toast('Versão recuperada. A de antes continua na lista.'); V.versions(id); } catch (e) { fail(e); } } }, 'Voltar a esta'))))); };
  const settle = async c => { const l = (await K.conf('conflitos') || []).filter(x => x.id !== c.id); await K.conf('conflitos', l); for (const k of [c.minha, c.outra]) if (k) { const v = await K.get('vers', k); if (v) { delete v.pend; await K.put('vers', v); } } l.length ? V.clashes() : V.open(); };
  const REG = { title: 'Nome', cover: 'Capa', paper: 'Papel', finish: 'Acabamento', film: 'Acabamento' }, tell = v => typeof v === 'string' ? `“${v}”` : 'esta versão';
  V.clashes = async () => {
    const l = await K.conf('conflitos') || [], out = []; for (const c of l) {
      if (c.k === 'p') { const [a, b, cur] = [await K.get('vers', c.minha), await K.get('vers', c.outra), await DB.get('pages', c.doc)], bk = await DB.get('books', c.b); if (!a || !b || !cur || !bk) { await K.conf('conflitos', (await K.conf('conflitos')).filter(x => x.id !== c.id)); continue; } const go = f => async () => { try { await f(); await settle(c); } catch (e) { fail(e); } };
        out.push(el('div', { class: 'card' }, el('h3', null, `${bk.title}, folha ${bk.pages.indexOf(c.doc) + 1}`), p(ago(c.at)), el('div', { class: 'vs' }, el('div', null, pic(a.page), el('small', null, 'Neste aparelho'), el('button', { type: 'button', onclick: go(() => use(c.doc, a.page)) }, 'Usar esta')), el('div', null, pic(b.page), el('small', null, c.de), el('button', { type: 'button', onclick: go(() => use(c.doc, b.page)) }, 'Usar esta'))), tb('Ficar com as duas (cria uma folha)', go(async () => { if (A.book?.id === bk.id) throw new Error('Feche o caderno antes.'); await use(c.doc, a.page); const n = { ...structuredClone(b.page), id: U.uid(), bookId: bk.id, updated: Date.now() }; await DB.put('pages', n); const o = L.books.find(x => x.id === bk.id) || bk; o.pages.splice(o.pages.indexOf(c.doc) + 1, 0, n.id); await L.saveBook(o); S.refresh(o); })), tb('Deixar como está agora, com as duas juntadas', go(async () => { })))); }
      else { const o = L.books.find(x => x.id === c.doc); if (!o) { await K.conf('conflitos', (await K.conf('conflitos')).filter(x => x.id !== c.id)); continue; } const pick = side => async () => { try { for (const r of c.regs) o[r.reg] = r[side]; await L.saveBook(o); await seen(o); S.refresh(o); L.paint(); await settle(c); } catch (e) { fail(e); } }; out.push(el('div', { class: 'card' }, el('h3', null, o.title), p(c.regs.map(r => (REG[r.reg] || 'Ajuste') + (typeof r.a === 'string' ? `: ${tell(r.a)} aqui, ${tell(r.b)} em ${c.de}` : ' diferente nos dois aparelhos')).join('. ') + '.'), el('div', { class: 'two' }, tb('Usar o deste aparelho', pick('a')), tb('Usar o de ' + c.de, pick('b'))))); }
    }
    show('conf', 'Duas versões', ...(out.length ? out : [p('Nada para resolver.')]));
  };

  /* ---------- projeto avulso na pasta Projetos ---------- */
  V.canSend = () => on && G.ok() && !Y.crypto() && Y.st !== 'pausa';
  V.sendProject = async b => { try { await E.save(); const bl = await busy('Enviando ao Drive…', async () => { const x = await F.exportBooks([b]), dir = await (await Y.base()).projetos(); return Y.store('j:' + U.uid(), { name: `${b.title} ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.folha.json`, parent: dir.id, bytes: new Uint8Array(await x.arrayBuffer()), mime: 'application/json' }); }); F.toast(`Guardado em Projetos: ${bl.name}`, null, null, 5000); } catch (e) { fail(e.k ? new Error('O Drive não recebeu o projeto. Tente de novo.') : e); } };

  (async () => { for (let i = 0; i < 1200 && !F.ready; i++) await F.wait(50); if (F.ready) { await V.start(); if (F.mode === 'library') L.paint(); } })();
})();
;
