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
