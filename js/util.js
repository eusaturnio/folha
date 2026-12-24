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
    x: 'M5 5l14 14M19 5L5 19', plus: 'M12 4v16M4 12h16', trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
    dots: 'M5 12h.01M12 12h.01M19 12h.01', share: 'M12 15V3M7.5 7.5L12 3l4.500 4.500M5 13v7h14v-7', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3', redo: 'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 000 11h3',
    search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21', menu: 'M4 7h16M4 12h16M4 17h16', tune: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.800v4.400M9 13.800v4.400',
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
