/* Folha — texto: fontes, quebra de linha, desenho no papel e a tela de escrita.
   Item = { t:'text', txt, f, b, s, al, c, wr, ln:[linhas], w, h, m }. `s` é o corpo em unidades da página e `wr` a largura máxima em corpos. */
(function () {
  const F = window.Folha, U = F.u, M = F.m, { el, btn } = F, { clamp } = U, X = F.text = {};
  /* id: nome, arquivo, tem negrito próprio, altura de linha, subida e descida da letra (em corpos) */
  X.fonts = {
    inter: ['Moderna', null, 1, 1.25, .97, .24], nunito: ['Redonda', 'nunito', 1, 1.3, 1.01, .35], lora: ['Livro', 'lora', 1, 1.3, 1.01, .27], playfair: ['Elegante', 'playfair-display', 1, 1.28, 1.08, .25],
    courier: ['Máquina', 'courier-prime', 1, 1.2, .78, .34], bebas: ['Cartaz', 'bebas-neue', 0, 1.08, .9, .3], caveat: ['Caderno', 'caveat', 1, 1.15, .96, .3], patrick: ['Letra de forma', 'patrick-hand', 0, 1.22, 1.04, .31],
    kalam: ['Rascunho', 'kalam', 1, 1.4, 1.06, .53], dancing: ['Cursiva', 'dancing-script', 1, 1.22, .92, .28], pacifico: ['Pincel', 'pacifico', 0, 1.6, 1.3, .45], marker: ['Marcador', 'permanent-marker', 0, 1.25, 1.11, .32], amatic: ['Fininha', 'amatic-sc', 1, 1.12, 1.02, .24]
  };
  X.order = ['caveat', 'patrick', 'kalam', 'dancing', 'pacifico', 'marker', 'amatic', 'inter', 'nunito', 'lora', 'playfair', 'courier', 'bebas'];
  const def = id => X.fonts[id] || X.fonts.inter, fam = id => id === 'inter' || !X.fonts[id] ? 'Inter' : 'Folha ' + id, css = (it, s) => `${it.b ? 700 : 400} ${s}px "${fam(it.f)}",sans-serif`; X.css = css;
  const got = new Map(); X.load = (id, b) => {                       // cada fonte só é carregada quando usada
    const d = def(id), w = b && d[2] ? 700 : 400, k = fam(id) + w; if (got.has(k)) return got.get(k);
    const p = (d[1] ? new FontFace(fam(id), `url(vendor/fontes/${d[1]}-${w}.woff2)`, { weight: String(w) }).load().then(f => { document.fonts.add(f); }) : document.fonts.load(`${w} 20px Inter`)).catch(() => { got.delete(k); }); got.set(k, p); return p;
  };
  X.ready = items => Promise.all(items.filter(i => i.t === 'text').map(i => X.load(i.f, i.b)));

  /* ---------- disposição e desenho ---------- */
  let mg; X.layout = it => {
    mg ||= F.cv(4, 4).getContext('2d'); mg.font = css(it, 100); const W = t => mg.measureText(t).width / 100, max = it.wr || 99, ln = [];
    for (const par of it.txt.replace(/\r/g, '').split('\n')) {
      let cur = ''; for (const tk of par.match(/\s+|\S+/g) || ['']) { if (W((cur + tk).trimEnd()) <= max) { cur += tk; continue; } if (cur.trim()) { ln.push(cur.trimEnd()); cur = ''; } if (!tk.trim()) continue; cur = tk; while (W(cur) > max && cur.length > 1) { let k = cur.length - 1; while (k > 1 && W(cur.slice(0, k)) > max) k--; ln.push(cur.slice(0, k)); cur = cur.slice(k); } } ln.push(cur.trimEnd());
    }
    const lh = def(it.f)[3]; return { ...it, ln, w: U.r2(Math.max(.3, ...ln.map(W)) * it.s), h: U.r2(ln.length * lh * it.s) };
  };
  X.pad = it => it.s * .22;                                          // letras cursivas passam um pouco da própria caixa
  X.paint = (it, g) => { const d = def(it.f), lh = d[3] * it.s, y0 = (lh - (d[4] + d[5]) * it.s) / 2 + d[4] * it.s; g.font = css(it, it.s); g.fillStyle = it.c; g.textBaseline = 'alphabetic'; g.textAlign = ['left', 'center', 'right'][it.al || 0]; const x = [0, it.w / 2, it.w][it.al || 0]; it.ln.forEach((t, i) => g.fillText(t, x, i * lh + y0)); };

  /* ---------- tela de escrita: o teclado do celular não cobre nada, porque tudo se ajusta à área visível ---------- */
  let cur = null; X.isOpen = () => !!cur; X.finish = () => cur?.done(true);
  X.open = (it, paper, done) => {                                    // it: { txt, f, b, al, c, wr? }; done(novo | null)
    if (cur) cur.done(true); const T = F.tray, st = { txt: '', f: 'caveat', b: 0, al: 0, ...it }, ta = el('textarea', { class: 'txa', rows: '1', spellcheck: 'false', placeholder: 'Escreva aqui', 'aria-label': 'Texto', autocapitalize: 'sentences' }); ta.value = st.txt;
    const mid = el('div', { class: 'txm' }, ta), strip = el('div', { class: 'txf', role: 'group', 'aria-label': 'Fonte' }), cols = el('div', { class: 'txc', role: 'group', 'aria-label': 'Cor do texto' });
    const keep = b => { b.addEventListener('pointerdown', e => e.preventDefault()); return b; };     // tocar nos botões não fecha o teclado
    const AL = [['left', 'M4 6h16M4 11h10M4 16h13M4 21h8'], ['center', 'M4 6h16M7 11h10M5.500 16h13M8 21h8'], ['right', 'M4 6h16M10 11h10M7 16h13M12 21h8']], svg = d => `<svg viewBox="0 0 24 26" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const al = keep(el('button', { type: 'button', class: 'ib', onclick: () => { st.al = (st.al + 1) % 3; look(); } })), bo = keep(el('button', { type: 'button', class: 'ib', 'aria-label': 'Negrito', title: 'Negrito', html: '<b style="font:800 19px Inter">N</b>', onclick: () => { st.b = st.b ? 0 : 1; look(); } }));
    const box = el('div', { id: 'txt', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Escrever texto', style: `--pp:${paper}` }, el('div', { class: 'txt' }, el('div', { class: 'gl' }, btn('x', 'Cancelar', () => cur.done(false))), el('div', { class: 'gl' }, al, bo), el('div', { class: 'gl fl' }, btn('check', 'Concluir', () => cur.done(true)))), mid, el('div', { class: 'txb' }, cols, strip));
    const size = () => { const a = mid.clientWidth - 32, big = innerWidth < 700 ? 30 : 38; st.px = st.wr ? Math.min(big, a / st.wr) : big; ta.style.width = (st.wr ? st.wr * st.px : a) + 'px'; }, grow = () => { ta.style.height = '0'; ta.style.height = Math.min(ta.scrollHeight, mid.clientHeight - 8) + 'px'; };
    const look = async () => { al.innerHTML = svg(AL[st.al][1]); const n = 'Alinhar: ' + ['à esquerda', 'ao centro', 'à direita'][st.al]; al.title = n; al.setAttribute('aria-label', n); bo.classList.toggle('act', !!st.b); bo.setAttribute('aria-pressed', !!st.b); for (const b of strip.children) { const on = b.dataset.f === st.f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } for (const b of cols.children) b.classList.toggle('on', b.title === st.c); size(); ta.style.color = st.c; ta.style.caretColor = st.c; ta.style.textAlign = AL[st.al][0]; ta.style.font = css(st, st.px); ta.style.lineHeight = def(st.f)[3]; grow(); await X.load(st.f, st.b); grow(); };
    for (const id of X.order) { X.load(id); strip.append(keep(el('button', { type: 'button', 'data-f': id, title: X.fonts[id][0], style: `font-family:"${fam(id)}",sans-serif`, onclick: () => { st.f = id; look(); } }, X.fonts[id][0]))); }
    for (const c of [...new Set([st.c, ...(T.pals[T.pal] || T.pals[0]).c, ...T.recents])].slice(0, 14)) cols.append(keep(el('button', { type: 'button', class: 'cw', title: c, 'aria-label': 'Cor ' + c, style: `--c:${c}`, onclick: () => { st.c = c; look(); } })));
    const vv = window.visualViewport, fit = () => { if (vv) { box.style.top = vv.offsetTop + 'px'; box.style.height = vv.height + 'px'; } size(); grow(); };
    cur = { done: async ok => { if (!cur) return; const n = { ...st, txt: ta.value.replace(/\s+$/, ''), wr: st.wr || ta.clientWidth / st.px }; cur = null; vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); ta.blur(); box.classList.remove('in'); setTimeout(() => box.remove(), 180); if (!ok) return done(null); await X.load(n.f, n.b); delete n.px; done(n); } };
    ta.addEventListener('input', grow); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); cur?.done(true); } }); mid.addEventListener('click', e => { if (e.target === mid) ta.value.trim() ? cur?.done(true) : ta.focus(); });
    F.$('.toast')?.remove(); document.body.append(box); look(); fit(); vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); requestAnimationFrame(() => box.classList.add('in')); strip.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
})();
