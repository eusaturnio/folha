/* Folha — película fosca: véu claro, luz difusa e textura fina por cima da página pronta.
   Só muda o que se vê (e o que se exporta): desenho, miniaturas guardadas e conta-gotas continuam com as cores originais. */
(() => {
  const F = window.Folha, TU = 400, TP = 640, W = 1600, H = 1200; let tile, veil, urls;
  /* textura que se repete sem emenda: ruído filtrado, com luz de um lado só, como o relevo do papel fotográfico */
  const grain = () => {
    if (tile) return tile; let s = 9127; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, n = TP * TP, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rnd() + rnd() + rnd() - 1.5;
    const pass = (src, r, dx) => { const o = new Float32Array(n), k = 1 / (2 * r + 1); for (let j = 0; j < TP; j++) { const at = dx ? i => src[j * TP + (i + TP) % TP] : i => src[((i + TP) % TP) * TP + j]; let t = 0; for (let i = -r; i <= r; i++) t += at(i); for (let i = 0; i < TP; i++) { o[dx ? j * TP + i : i * TP + j] = t * k; t += at(i + r + 1) - at(i - r); } } return o; }, blur = (x, r) => { for (let k = 0; k < 2; k++) x = pass(pass(x, r, true), r, false); return x; };
    const p = blur(a, 1), q = blur(a, 3), f = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) f[i] = p[i] - q[i]; const e = new Float32Array(n); for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) { const i = y * TP + x, v = f[i] - f[((y + TP - 2) % TP) * TP + (x + TP - 2) % TP]; e[i] = v; m += v * v; } m = Math.sqrt(m / n);
    tile = F.cv(TP, TP); const g = tile.getContext('2d'), d = g.createImageData(TP, TP); for (let i = 0; i < n; i++) { const v = e[i] / m; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v > 0 ? 255 : 30; d.data[i * 4 + 3] = Math.min(60, Math.abs(v) * 6.2); } g.putImageData(d, 0, 0); return tile;
  };
  const light = () => {
    if (veil) return veil; veil = F.cv(200, 150); const g = veil.getContext('2d'); g.scale(200 / W, 150 / H); const x = .5547, y = .832, l = g.createLinearGradient(480 - x * 446, 216 - y * 446, 480 + x * 1440, 216 + y * 1440);
    for (let k = 0; k <= 16; k++) { const d = -.402 + 1.7 * k / 16; l.addColorStop(k / 16, `rgba(238,240,241,${(.155 + .06 * Math.exp(-((d / .42) ** 2))).toFixed(4)})`); } g.fillStyle = l; g.fillRect(0, 0, W, H); return veil;
  };
  /* cobre um contexto que mede w × h com a página inteira */
  F.film = (g, w, h) => { g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(light(), 0, 0, w, h); const s = w / W * TU, t = grain(); for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(t, x, y, s, s); g.restore(); };
  F.filmed = (c, on) => { if (on) F.film(c.getContext('2d'), c.width, c.height); return c; };
  /* camada do editor: fica acima de tudo o que é desenho e abaixo das alças e botões */
  F.filmEl = e => { urls ||= [grain().toDataURL(), light().toDataURL()]; e.style.background = `url(${urls[0]}) 0 0/${TU}px ${TU}px,url(${urls[1]}) 0 0/100% 100%`; };
})();
