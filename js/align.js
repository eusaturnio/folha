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
