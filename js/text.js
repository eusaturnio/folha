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
