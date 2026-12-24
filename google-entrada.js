/* ===== js/google-base.js ===== */
window.Folha = window.Folha || {};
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
/* ===== js/google-volta.js ===== */
/* Folha — página de ida e volta do Google. Vai só para accounts.google.com, recebe a resposta, tira o acesso do endereço na hora e
   entrega ao Folha: pela janela que a abriu, ou guardando cifrado quando a volta é na própria aba. */
(function () {
  const $ = i => document.getElementById(i), h = location.hash.slice(1), say = (t, p) => { $('t').textContent = t; $('p').textContent = p; }; try { history.replaceState(null, '', location.pathname); } catch (e) { }
  if (h.startsWith('ir=')) { let u = ''; try { u = decodeURIComponent(h.slice(3)); } catch (e) { } if (u.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')) return location.replace(u); return say('Endereço não reconhecido', 'Feche esta página e tente de novo pelo Folha.'); }
  const q = new URLSearchParams(h), m = { folha: 'google', state: q.get('state') || '', error: q.get('error') || undefined, access_token: q.get('access_token') || undefined, expires_in: q.get('expires_in') || undefined, scope: q.get('scope') || undefined };
  if (!m.state || (!m.error && !m.access_token)) return say('Nada para fazer aqui', 'Volte ao Folha.');
  if (m.state.startsWith('s.')) {                                            // volta na própria aba
    (async () => {
      let mine = null, back = ''; try { mine = JSON.parse(localStorage.getItem('folha-ida')); back = sessionStorage.getItem('folha-volta') || ''; } catch (e) { }
      const good = mine && mine.n === m.state && !m.error && String(m.scope || '').split(' ').includes('https://www.googleapis.com/auth/drive.file');
      try { if (good) await Folha.cofre.seal('acesso', { t: m.access_token, exp: Date.now() + (+m.expires_in || 3600) * 1000 }); } catch (e) { }
      try { localStorage.setItem('folha-tentativa', JSON.stringify({ at: Date.now(), no: !good })); localStorage.removeItem('folha-ida'); } catch (e) { }
      location.replace('./' + (/^#c-[a-z0-9-]+$/.test(back) ? back : ''));
    })(); return;
  }
  let heard = false; const ch = 'BroadcastChannel' in window ? new BroadcastChannel('folha-google') : null, ack = d => { if (heard || d?.folha !== 'recebido' || d.state !== m.state) return; heard = true; $('c').hidden = $('b').hidden = true; say(m.error ? 'Não conectou' : 'Conectado', 'Pode voltar ao Folha.'); setTimeout(() => window.close(), 60); };
  if (ch) ch.onmessage = e => ack(e.data); addEventListener('message', e => { if (e.origin === location.origin) ack(e.data); }); const tell = () => { ch?.postMessage(m); try { window.opener?.postMessage(m, location.origin); } catch (e) { } }; tell(); let n = 0; const t = setInterval(() => { if (heard || ++n > 6) return clearInterval(t); tell(); }, 350);
  setTimeout(() => { if (heard) return; if (m.error) return say('Não conectou', 'Volte ao Folha e tente de novo.'); say('Falta um passo', 'O Folha não recebeu a resposta sozinho. Copie o código, volte ao Folha e cole em “Colar código”. Ele vale por 1 hora: não envie para ninguém.'); $('c').value = 'FOLHA-' + Folha.cofre.b64(Folha.cofre.utf(JSON.stringify(m))); $('c').hidden = $('b').hidden = false; $('b').onclick = async () => { try { await navigator.clipboard.writeText($('c').value); $('b').textContent = 'Copiado'; } catch (e) { $('c').select(); } }; }, 2600);
})();
;
