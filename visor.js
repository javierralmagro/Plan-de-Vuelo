// visor.js — Visor de PDF dentro de la app (pdf.js), con zoom, páginas y frase resaltada.
export function initVisor(C) {
  const $ = C.$;
  document.body.insertAdjacentHTML('beforeend', `<style>
.pv{position:fixed;inset:0;z-index:30;background:var(--bg);display:flex;flex-direction:column}.pv[hidden]{display:none}
.pvbar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:max(8px,env(safe-area-inset-top)) 10px 8px;background:var(--card);border-bottom:1px solid var(--line)}
.pvt{flex:1;min-width:120px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pvnav{display:flex;gap:6px;align-items:center}.pvnav .x{min-width:40px;font-size:18px}.pvnav input{width:58px;min-height:36px;padding:4px 6px;text-align:center}
.pvbody{flex:1;overflow:auto;padding:10px 8px calc(16px + env(safe-area-inset-bottom));touch-action:pan-x pan-y pinch-zoom}
.pvpage{position:relative;margin:0 auto;background:#fff;box-shadow:0 1px 8px rgba(0,0,0,.18)}.pvpage canvas{display:block}
.pvhl{position:absolute;inset:0;pointer-events:none}.pvhl i{position:absolute;background:rgba(255,79,0,.32);border-radius:2px}
.pvmsg{max-width:560px;margin:30px auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px}
.pvspin{text-align:center;color:var(--mut);padding:40px 0}
</style>
<div class="pv" id="pv" hidden role="dialog" aria-label="Visor de PDF">
 <div class="pvbar"><button class="x" id="pvClose">← Volver</button><div class="pvt" id="pvTitle"></div>
  <div class="pvnav"><button class="x" id="pvPrev" aria-label="Página anterior">‹</button><span class="num"><input id="pvPg" type="number" inputmode="numeric" min="1" aria-label="Página"> / <span id="pvN">–</span></span><button class="x" id="pvNext" aria-label="Página siguiente">›</button><button class="x" id="pvOut" aria-label="Alejar">−</button><button class="x" id="pvIn" aria-label="Acercar">+</button></div></div>
 <div class="pvbody" id="pvBody"><div class="pvspin" id="pvSpin" hidden>Cargando…</div><div class="pvpage" id="pvPage"><canvas id="pvCv"></canvas><div class="pvhl" id="pvHl"></div></div><div class="pvmsg" id="pvMsg" hidden></div></div>
</div>`);
  const ZS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3];
  const st = { id: null, doc: null, n: 0, pg: 1, zi: 1, hl: '', hlPage: 0, task: null, pushed: false, busy: 0 };
  const open = () => !$('#pv').hidden;

  async function loadDoc(id) {
    if (st.id === id && st.doc) return true;
    if (st.doc) { try { await st.doc.destroy(); } catch (e) { } st.doc = null; }
    st.id = id;
    const rec = await C.idb.get('pdf', id).catch(() => null);
    if (!rec?.blob) return false;
    const lib = await C.pdfjs();
    for (let pw; ;) {
      try { st.doc = await lib.getDocument({ ...C.pdfOpt, data: new Uint8Array(await rec.blob.arrayBuffer()), password: pw }).promise; break; }
      catch (e) { if (e?.name !== 'PasswordException') throw e; const x = prompt((pw ? 'Contraseña incorrecta. ' : '') + 'Este PDF está protegido. Escribe su contraseña:'); if (x === null) throw new Error('está protegido con contraseña'); pw = x; }
    }
    st.n = st.doc.numPages;
    return true;
  }
  function missing(meta) {
    $('#pvPage').hidden = true; const m = $('#pvMsg'); m.hidden = false;
    m.innerHTML = `<h2>Falta el archivo original</h2><p>Este PDF se subió con una versión anterior de la app, que solo guardaba el texto. Vuelve a elegir <b>${C.esc(meta.name)}.pdf</b> para poder verlo aquí. Tus preguntas y estadísticas se mantienen.</p><span class="file"><button class="pri" type="button" tabindex="-1">Elegir el PDF</button><input type="file" id="pvAttach" accept="application/pdf,.pdf"></span><p class="mut" id="pvAttMsg"></p>`;
    $('#pvAttach').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const lib = await C.pdfjs();
        const d = await lib.getDocument({ ...C.pdfOpt, data: new Uint8Array(await f.arrayBuffer()) }).promise;
        const n = d.numPages; await d.destroy();
        if (meta.pages && n !== meta.pages && !confirmLike(n, meta.pages)) { $('#pvAttMsg').textContent = `Ese PDF tiene ${n} páginas y el original ${meta.pages}. ¿Es el mismo archivo?`; return; }
        await C.idb.put('pdf', { id: meta.id, blob: f });
        st.id = null; show(meta.id, st.pg, st.hlRaw);
      } catch (er) { $('#pvAttMsg').textContent = 'No se pudo abrir: ' + (er.message || er); }
    };
  }
  const confirmLike = (a, b) => Math.abs(a - b) <= 1;

  async function draw() {
    if (!st.doc) return;
    const n = st.pg = Math.min(Math.max(1, st.pg | 0), st.n), my = ++st.busy;
    $('#pvPg').value = n; $('#pvN').textContent = st.n;
    $('#pvPrev').disabled = n <= 1; $('#pvNext').disabled = n >= st.n; $('#pvOut').disabled = st.zi <= 0; $('#pvIn').disabled = st.zi >= ZS.length - 1;
    const page = await st.doc.getPage(n); if (my !== st.busy) return;
    const base = page.getViewport({ scale: 1 });
    const W = Math.max(200, $('#pvBody').clientWidth - 16);
    const scale = W / base.width * ZS[st.zi], vp = page.getViewport({ scale });
    const cv = $('#pvCv'), dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (st.task) { try { st.task.cancel(); } catch (e) { } }
    const off = document.createElement('canvas'); off.width = Math.floor(vp.width * dpr); off.height = Math.floor(vp.height * dpr);
    const task = st.task = page.render({ canvasContext: off.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
    try { await task.promise; } catch (e) { if (e?.name === 'RenderingCancelledException') return; throw e; }
    if (my !== st.busy) return;
    cv.width = off.width; cv.height = off.height; cv.getContext('2d').drawImage(off, 0, 0);
    cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
    const P = $('#pvPage'); P.style.width = vp.width + 'px'; P.style.height = vp.height + 'px'; P.hidden = false; $('#pvSpin').hidden = true;
    let firstY = null; const out = [];
    if (st.hl && n === st.hlPage) {
      const lib = await C.pdfjs(); const tc = await page.getTextContent();
      const items = tc.items.filter(i => 'str' in i && i.str.trim());
      const ok = items.map(i => { const s = C.norm(i.str).replace(/\s+/g, ' ').trim(); return s.length >= 3 && st.hl.includes(s); });
      items.forEach((it, k) => {
        if (!ok[k]) return; const s = C.norm(it.str).trim();
        if (s.length < 14 && !ok[k - 1] && !ok[k + 1]) return;
        const tx = lib.Util.transform(vp.transform, it.transform), h = Math.hypot(tx[2], tx[3]);
        const x = tx[4], y = tx[5] - h * 0.9, w = (it.width || 0) * scale;
        out.push(`<i style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${(h * 1.2).toFixed(1)}px"></i>`);
        if (firstY === null || y < firstY) firstY = y;
      });
    }
    $('#pvHl').innerHTML = out.join('');
    const B = $('#pvBody');
    if (firstY !== null) B.scrollTo({ top: Math.max(0, firstY - 140), behavior: 'smooth' }); else B.scrollTo(0, 0);
  }

  async function show(id, page = 1, sentence = '') {
    const meta = C.S.docs.find(d => d.id === id);
    if (!meta) { C.toast('No encuentro ese PDF en este dispositivo'); return; }
    st.pg = page || 1; st.hlRaw = sentence; st.hl = sentence ? C.norm(sentence).replace(/\s+/g, ' ') : ''; st.hlPage = page; st.zi = 1;
    $('#pvTitle').textContent = meta.name; $('#pv').hidden = false; document.body.style.overflow = 'hidden';
    if (location.hash !== '#pdf') { st.pushed = true; location.hash = 'pdf'; }
    $('#pvMsg').hidden = true; $('#pvPage').hidden = true; $('#pvSpin').hidden = false; $('#pvN').textContent = meta.pages || '–';
    try { if (!(await loadDoc(id))) { $('#pvSpin').hidden = true; missing(meta); return; } await draw(); }
    catch (e) { $('#pvSpin').hidden = true; $('#pvMsg').hidden = false; $('#pvMsg').textContent = 'No se pudo abrir el PDF: ' + (e.message || e); }
  }
  function hide() { $('#pv').hidden = true; document.body.style.overflow = ''; if (st.task) { try { st.task.cancel(); } catch (e) { } } }
  function close() { if (st.pushed) { st.pushed = false; history.back(); } else { hide(); C.go('apuntes'); } }
  addEventListener('hashchange', () => { if (location.hash !== '#pdf' && open()) { st.pushed = false; hide(); } });

  const go = d => { if (!st.doc) return; st.pg += d; draw(); };
  $('#pvClose').onclick = close;
  $('#pvPrev').onclick = () => go(-1); $('#pvNext').onclick = () => go(1);
  $('#pvIn').onclick = () => { if (st.zi < ZS.length - 1) { st.zi++; draw(); } };
  $('#pvOut').onclick = () => { if (st.zi > 0) { st.zi--; draw(); } };
  $('#pvPg').onchange = e => { st.pg = +e.target.value || 1; draw(); };
  document.addEventListener('keydown', e => {
    if (!open() || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1); else if (e.key === 'Escape') close();
  });
  let tx0 = null, ty0 = 0;
  $('#pvBody').addEventListener('touchstart', e => { if (e.touches.length === 1) { tx0 = e.touches[0].clientX; ty0 = e.touches[0].clientY; } else tx0 = null; }, { passive: true });
  $('#pvBody').addEventListener('touchend', e => {
    if (tx0 === null || ZS[st.zi] > 1) return; const t = e.changedTouches[0], dx = t.clientX - tx0, dy = t.clientY - ty0; tx0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 60) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  let lastW = 0, rt;
  new ResizeObserver(() => { const w = $('#pvBody').clientWidth; if (open() && Math.abs(w - lastW) > 30) { lastW = w; clearTimeout(rt); rt = setTimeout(draw, 150); } }).observe($('#pvBody'));

  // botones "Ver en el PDF" en toda la app
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pdf]'); if (!b) return;
    e.preventDefault(); show(b.dataset.pdf, +b.dataset.pg || 1, b.dataset.t || '');
  });
  return { show, isOpen: open };
}
