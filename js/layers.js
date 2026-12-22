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
