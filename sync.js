// sync.js — Sincronización entre dispositivos usando un repositorio PRIVADO de GitHub del propio usuario.
// Guarda: data/estado.json (todo menos los apuntes), data/docs/<id>.json (texto de cada PDF) y data/pdf/<id>.pdf.
// Fusiona los cambios de los dos lados (fusión a tres bandas contra la última versión sincronizada).

const keyOf = x => x && typeof x === 'object' ? (x.id ?? x.q?.key ?? x.key) : undefined;
const isKeyed = a => Array.isArray(a) && a.every(x => keyOf(x) !== undefined);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function merge3(b, l, r) {
  if (eq(l, r)) return l;
  if (b !== undefined && eq(b, l)) return r;
  if (b !== undefined && eq(b, r)) return l;
  if (isKeyed(l) && isKeyed(r) && (b === undefined || isKeyed(b))) {
    const B = new Map((b || []).map(x => [keyOf(x), x])), L = new Map(l.map(x => [keyOf(x), x])), R = new Map(r.map(x => [keyOf(x), x]));
    const out = [];
    for (const k of new Set([...L.keys(), ...R.keys()])) {
      const inL = L.has(k), inR = R.has(k), inB = B.has(k);
      if (inL && inR) out.push(merge3(B.get(k), L.get(k), R.get(k)));
      else if (inL) { if (!(inB && eq(B.get(k), L.get(k)))) out.push(L.get(k)); }      // borrado en el otro lado y sin cambios aquí → se borra
      else if (!(inB && eq(B.get(k), R.get(k)))) out.push(R.get(k));
    }
    return out;
  }
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (obj(l) && obj(r)) {
    const bo = obj(b) ? b : {}, out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const inL = k in l, inR = k in r, inB = k in bo;
      if (inL && inR) out[k] = merge3(bo[k], l[k], r[k]);
      else if (inL) { if (!(inB && eq(bo[k], l[k]))) out[k] = l[k]; }
      else if (!(inB && eq(bo[k], r[k]))) out[k] = r[k];
    }
    return out;
  }
  return l; // los dos cambiaron lo mismo: gana este dispositivo
}

const enc = new TextEncoder(), dec = new TextDecoder();
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
const textB64 = t => b64(enc.encode(t));
const b64Text = s => { const bin = atob(s.replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return dec.decode(u); };

export function initSync(C) {
  const $ = C.$, esc = C.esc, LS = 'pdv_sync';
  let cfg = {}; try { cfg = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { }
  cfg.up ||= { docs: [], pdf: [] }; cfg.auto ??= true; cfg.pdf ??= true;
  const saveCfg = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (e) { } };
  let running = false, again = false, dirty = false, timer = null, status = '', statusErr = false;
  const ready = () => cfg.repo && cfg.token;

  class GHError extends Error { constructor(m, code) { super(m); this.code = code; } }
  async function api(method, url, body, accept) {
    let r;
    try {
      r = await fetch('https://api.github.com/' + url, {
        method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
        headers: { Authorization: 'Bearer ' + cfg.token, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }
      });
    } catch (e) { throw new GHError('Sin conexión con GitHub', 'net'); }
    if (r.status === 401) throw new GHError('El token no es válido o ha caducado. Crea uno nuevo y vuelve a conectar.', 401);
    if (r.status === 403 || r.status === 429) throw new GHError('GitHub ha rechazado la petición (permisos o límite de uso). Revisa que el token tenga "Contents: Read and write".', 403);
    return r;
  }
  const P = path => `repos/${cfg.repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  async function getText(path) {
    const r = await api('GET', P(path)); if (r.status === 404) return null;
    if (!r.ok) throw new GHError('Error leyendo ' + path + ' (' + r.status + ')', r.status);
    const j = await r.json();
    if (j.content && j.encoding === 'base64') return { sha: j.sha, text: b64Text(j.content) };
    const raw = await api('GET', P(path), null, 'application/vnd.github.raw+json');
    if (!raw.ok) throw new GHError('Error leyendo ' + path, raw.status);
    return { sha: j.sha, text: await raw.text() };
  }
  async function getBlob(path) {
    const r = await api('GET', P(path), null, 'application/vnd.github.raw+json');
    if (r.status === 404) return null; if (!r.ok) throw new GHError('Error descargando ' + path, r.status);
    return new Blob([await r.arrayBuffer()], { type: 'application/pdf' });
  }
  async function put(path, content, sha, msg) {
    const r = await api('PUT', P(path), { message: msg || 'Plan de vuelo: ' + path, content, ...(sha ? { sha } : {}) });
    if (r.status === 409 || (r.status === 422 && sha)) throw new GHError('conflicto', 'conflict');
    if (r.status === 422) return 'exists'; // archivo inmutable ya subido desde otro dispositivo
    if (!r.ok) throw new GHError('Error subiendo ' + path + ' (' + r.status + ')', r.status);
    return (await r.json()).content?.sha;
  }

  async function sync(silent) {
    if (!ready()) return;
    if (running) { again = true; return; }
    running = true; dirty = false; setStatus('Sincronizando…'); let retried = false;
    try {
      for (; ;) {
        try { await syncOnce(); break; }
        catch (e) { if (e.code === 'conflict' && !retried) { retried = true; continue; } throw e; }
      }
      cfg.last = Date.now(); saveCfg(); setStatus('Sincronizado');
    } catch (e) {
      setStatus(e.code === 'net' ? 'Sin conexión: se sincronizará más tarde' : (e.message || String(e)), e.code !== 'net');
      if (!silent && e.code !== 'net') C.toast('No se pudo sincronizar');
    } finally {
      running = false;
      if (again) { again = false; schedule(2000); }
    }
  }
  async function syncOnce() {
    const local = JSON.parse(JSON.stringify(C.S));
    const baseRec = await C.idb.get('meta', 'syncBase').catch(() => null);
    const base = baseRec && baseRec.repo === cfg.repo ? JSON.parse(baseRec.json) : undefined;
    const rem = await getText('data/estado.json');
    let merged = local, R = null;
    if (rem) {
      R = JSON.parse(rem.text);
      if (rem.sha !== cfg.sha || !base) {
        const fresh = !local.subjects.length && !local.sessions.length && !local.exams.length;
        merged = fresh ? R.state : merge3(base, local, R.state);
      }
      const have = new Set((await C.idb.all('quiz')).map(q => q.id));
      for (const q of R.quiz || []) if (!have.has(q.id)) await C.idb.put('quiz', q);
    }
    // aplicar aquí lo que llega del otro dispositivo
    if (!eq(merged, C.S)) C.replaceState(merged);
    const ids = new Set(merged.docs.map(d => d.id));
    for (const r of await C.idb.all('docs')) if (!ids.has(r.id)) { await C.idb.del('docs', r.id); await C.idb.del('pdf', r.id).catch(() => { }); }
    // apuntes y PDF que faltan aquí
    for (const d of merged.docs) {
      if (!(await C.idb.get('docs', d.id))) { setStatus('Descargando apuntes: ' + d.name); const f = await getText(`data/docs/${d.id}.json`); if (f) await C.idb.put('docs', { id: d.id, sents: JSON.parse(f.text).sents }); }
      if (cfg.pdf && !(await C.idb.get('pdf', d.id))) { setStatus('Descargando PDF: ' + d.name); const b = await getBlob(`data/pdf/${d.id}.pdf`); if (b) { await C.idb.put('pdf', { id: d.id, blob: b }); cfg.up.pdf.includes(d.id) || cfg.up.pdf.push(d.id); } }
    }
    // subir apuntes y PDF nuevos de este dispositivo (no cambian nunca, se suben una vez)
    for (const d of merged.docs) {
      if (!cfg.up.docs.includes(d.id)) { const rec = await C.idb.get('docs', d.id); if (rec) { setStatus('Subiendo apuntes: ' + d.name); await put(`data/docs/${d.id}.json`, textB64(JSON.stringify({ sents: rec.sents }))); cfg.up.docs.push(d.id); saveCfg(); } }
      if (cfg.pdf && !cfg.up.pdf.includes(d.id)) {
        const rec = await C.idb.get('pdf', d.id);
        if (rec?.blob && rec.blob.size < 45e6) { setStatus('Subiendo PDF: ' + d.name); await put(`data/pdf/${d.id}.pdf`, b64(new Uint8Array(await rec.blob.arrayBuffer()))); cfg.up.pdf.push(d.id); saveCfg(); }
      }
    }
    // subir el estado si ha cambiado
    const quiz = await C.idb.all('quiz');
    if (!R || !eq(merged, R.state) || (R.quiz || []).length !== quiz.length) {
      setStatus('Subiendo cambios…');
      const sha = await put('data/estado.json', textB64(JSON.stringify({ app: 'plan-de-vuelo', v: 1, at: new Date().toISOString(), state: merged, quiz })), rem?.sha, 'Plan de vuelo: sincronización');
      if (sha === 'exists') throw new GHError('conflicto', 'conflict');
      cfg.sha = sha;
    } else cfg.sha = rem.sha;
    await C.idb.put('meta', { id: 'syncBase', repo: cfg.repo, json: JSON.stringify(merged) });
    saveCfg();
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(() => sync(true), ms); }

  // UI
  $('#syncRoot').innerHTML = `<style>.sst{display:flex;gap:8px;align-items:center;margin:10px 0}.sst i{width:10px;height:10px;border-radius:50%;background:var(--ok);flex:none}.sst.err i{background:var(--bad)}.sst.run i{background:var(--acc)}
#syncRoot details{margin:10px 0}#syncRoot ol{padding-left:22px;display:grid;gap:6px;margin:8px 0}</style>
<div class="card"><h2>Sincronizar entre dispositivos</h2><div id="syBody"></div></div>`;
  function setStatus(t, err) { status = t; statusErr = !!err; const el = $('#syStat'); if (el) { el.className = 'sst' + (err ? ' err' : running ? ' run' : ''); el.querySelector('span').textContent = t; } }
  const ago = t => { if (!t) return 'nunca'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString('es-ES'); };
  function render() {
    if (!ready()) {
      $('#syBody').innerHTML = `<p class="mut" style="margin-top:0">Guarda tus datos en un repositorio <b>privado</b> de tu cuenta de GitHub y tenlos iguales en el móvil y en el ordenador. Si cambias cosas en los dos, la app junta los cambios.</p>
<details><summary><b>Cómo prepararlo (5 minutos, solo la primera vez)</b></summary><ol>
<li>En github.com pulsa <b>+ → New repository</b>. Nombre: <b>plan-de-vuelo-datos</b>. Marca <b>Private</b> y crea el repositorio.</li>
<li>Ve a tu foto → <b>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</b>.</li>
<li>Nombre: <i>Plan de vuelo</i>. Caducidad: la que quieras (por ejemplo, 1 año). En <b>Repository access</b> elige <b>Only select repositories</b> → <b>plan-de-vuelo-datos</b>.</li>
<li>En <b>Permissions → Repository permissions</b>, pon <b>Contents</b> en <b>Read and write</b>. Pulsa <b>Generate token</b> y cópialo.</li>
<li>Pégalo abajo con tu usuario. Haz lo mismo en tus otros dispositivos con el mismo token.</li></ol>
<p class="mut">El token es como una contraseña: se guarda solo en este dispositivo y no se incluye en las copias. No lo compartas con nadie.</p></details>
<form id="syForm" style="display:grid;gap:10px"><label>Repositorio (usuario/nombre)<input id="syRepo" placeholder="tu-usuario/plan-de-vuelo-datos" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(cfg.repo || '')}"></label>
<label>Token<input id="syTok" type="password" autocomplete="off" placeholder="github_pat_…"></label><button class="pri">Conectar</button></form><p class="prog" id="syMsg"></p>`;
      return;
    }
    $('#syBody').innerHTML = `<p style="margin-top:0">Conectado a <b>${esc(cfg.repo)}</b></p>
<div class="sst" id="syStat"><i></i><span></span></div><p class="mut" style="margin:0 0 10px">Última sincronización: ${ago(cfg.last)}</p>
<div style="display:grid;gap:10px;margin-bottom:12px"><label class="row"><input type="checkbox" id="syAuto" ${cfg.auto ? 'checked' : ''}>Sincronizar automáticamente</label><label class="row"><input type="checkbox" id="syPdf" ${cfg.pdf ? 'checked' : ''}>Incluir los PDF originales (para verlos en todos los dispositivos)</label></div>
<div class="btns"><button class="pri" id="syNow">Sincronizar ahora</button><button id="syOff">Desconectar este dispositivo</button></div>`;
    setStatus(status || (cfg.last ? 'Sincronizado' : 'Pendiente'), statusErr);
  }
  $('#syBody').addEventListener('submit', async e => {
    if (e.target.id !== 'syForm') return; e.preventDefault();
    const repo = $('#syRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''), tok = $('#syTok').value.trim(), msg = $('#syMsg');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { msg.textContent = 'Escribe el repositorio como usuario/nombre, por ejemplo lucia/plan-de-vuelo-datos.'; return; }
    if (!tok) { msg.textContent = 'Pega el token.'; return; }
    msg.textContent = 'Comprobando…';
    const old = { ...cfg }; cfg.repo = repo; cfg.token = tok;
    try {
      const r = await api('GET', 'repos/' + repo);
      if (r.status === 404) throw new GHError('No encuentro ese repositorio. Revisa el nombre y que el token tenga acceso a él.');
      if (!r.ok) throw new GHError('GitHub respondió con un error (' + r.status + ').');
      const j = await r.json();
      if (!j.private) throw new GHError('Ese repositorio es público: cualquiera podría ver tus datos. Hazlo privado (Settings → General → Change visibility) o usa otro.');
      cfg.sha = null; cfg.up = { docs: [], pdf: [] }; cfg.last = 0; saveCfg(); status = '';
      await C.idb.del('meta', 'syncBase').catch(() => { });
      render(); await sync(); render(); C.toast('Dispositivo conectado');
    } catch (er) { cfg = old; msg.textContent = er.message || String(er); }
  });
  $('#syBody').addEventListener('click', e => {
    if (e.target.id === 'syNow') sync().then(render);
    if (e.target.id === 'syOff') { cfg = { up: { docs: [], pdf: [] }, auto: true, pdf: true }; saveCfg(); C.idb.del('meta', 'syncBase').catch(() => { }); status = ''; render(); C.toast('Este dispositivo ya no se sincroniza. Tus datos siguen aquí.'); }
  });
  $('#syBody').addEventListener('change', e => {
    if (e.target.id === 'syAuto') { cfg.auto = e.target.checked; saveCfg(); }
    if (e.target.id === 'syPdf') { cfg.pdf = e.target.checked; saveCfg(); if (cfg.pdf) sync(true); }
  });
  // disparadores automáticos
  C.onSave(() => { dirty = true; if (ready() && cfg.auto) schedule(15000); });
  document.addEventListener('visibilitychange', () => { if (!ready() || !cfg.auto) return; if (document.hidden) { if (dirty) sync(true); } else if (Date.now() - (cfg.last || 0) > 60000) sync(true); });
  addEventListener('online', () => { if (ready() && cfg.auto) sync(true); });
  if (ready() && cfg.auto) setTimeout(() => sync(true), 1500);
  C.syncStatus = () => ready() ? { repo: cfg.repo, last: cfg.last, status } : null;
  C.onRender(() => { if (!$('#v-ajustes').hidden) { const s = $('#syStat'); if (!s && ready()) render(); } });
  render();
}
