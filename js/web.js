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
