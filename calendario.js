// calendario.js — Temas por asignatura y reparto por días hasta el examen, con días de repaso.
export function initCalendario(C) {
  const $ = C.$, esc = C.esc;
  const S = () => C.S;
  const cfg = () => (S().calCfg ||= { days: [1, 2, 3, 4, 5, 6, 0], rev: 2 });
  const topics = sid => ((S().topics ||= {})[sid] ||= []);
  const cal = () => (S().cal ||= []);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const W = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], WD = [1, 2, 3, 4, 5, 6, 0];
  let month = (() => { const d = C.today0(); d.setDate(1); return d; })(), selDay = C.dkey(Date.now()), suggest = null;

  $('#calRoot').innerHTML = `<style>
.calnav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.calnav b{font-size:17px}
.calg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.calg .h{text-align:center;font-size:12px;color:var(--mut);padding:2px 0}
.cday{min-height:58px;border:1px solid var(--line);border-radius:9px;padding:4px;background:var(--card);text-align:left;display:flex;flex-direction:column;gap:3px;font-size:13px;line-height:1}
.cday.out{opacity:.35}.cday.td{border-color:var(--ink);border-width:2px}.cday.sel{background:var(--ink);color:var(--bg)}.cday.ex{box-shadow:inset 0 -4px 0 var(--acc)}
.cday .dots{display:flex;flex-wrap:wrap;gap:2px}.cday .dots i{width:7px;height:7px;border-radius:50%;display:block}.cday .exl{font-size:9px;font-weight:700;color:var(--acc);overflow:hidden;white-space:nowrap}.cday.sel .exl{color:#ffb38f}
.agenda li label{display:flex;gap:10px;align-items:center;flex:1;color:var(--ink);font-size:15px}.agenda li.done .tt{text-decoration:line-through;color:var(--mut)}.late{font-size:12px;color:var(--bad);font-weight:600}
.trow{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.trow:first-child{border:0}.trow input.g{flex:1 1 calc(100% - 40px)}.trow select{margin-left:30px}@media(min-width:620px){.trow input.g{flex:1 1 0}.trow select{margin-left:0}}.trow select{width:auto;flex:none}.trow .x{min-width:36px;padding:0 8px}
.wchips .chip{min-width:42px;justify-content:center}
.sugg{display:grid;gap:6px;max-height:280px;overflow:auto;margin:8px 0}
</style>
<div class="card"><h2>Calendario de estudio</h2>
<div class="calnav"><button class="x" id="cPrev" aria-label="Mes anterior">‹</button><b id="cMon"></b><button class="x" id="cNext" aria-label="Mes siguiente">›</button></div>
<div class="calg" id="cGrid"></div>
<h2 id="cDayT" style="margin:16px 0 6px;font-size:16px"></h2><ul class="l agenda" id="cDay"></ul></div>
<div class="card"><h2>Temas de cada asignatura</h2>
<p class="mut" style="margin-top:0">Ponlos en el orden en que quieres estudiarlos. La dificultad hace que un tema reciba más tiempo.</p>
<label>Asignatura<select id="tSub"></select></label>
<div id="tList" style="margin:10px 0"></div>
<form id="tAdd" style="display:flex;gap:8px;flex-wrap:wrap"><input id="tName" placeholder="Nuevo tema (p. ej. Tema 3: Capa límite)" maxlength="90" style="flex:1;min-width:180px"><select id="tW" style="width:auto"><option value="1">Fácil</option><option value="2" selected>Normal</option><option value="3">Difícil</option></select><button class="pri">Añadir</button></form>
<div class="btns" style="margin-top:10px"><button id="tPdf" type="button">Sacar temas de mis PDF</button></div><div id="tSug"></div></div>
<div class="card"><h2>Reparto</h2>
<p class="mut" style="margin-top:0">Días en los que estudias</p><div class="chips wchips" id="cWd"></div>
<label style="margin-top:12px;max-width:320px">Días de repaso antes de cada examen<select id="cRev"><option value="0">Ninguno</option><option value="1">1 día</option><option value="2">2 días</option><option value="3">3 días</option></select></label>
<div class="btns" style="margin-top:14px"><button class="pri" id="cGen">Crear / actualizar calendario</button></div><div id="cMsg" class="prog"></div>
<p class="mut" style="margin:10px 0 0">Al actualizar se respeta lo que ya has marcado como hecho y se reparten de nuevo los temas pendientes desde hoy.</p></div>`;

  $('#hoyToca').innerHTML = `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">Hoy toca</h2><a href="#examenes" class="mut" id="htCal">Ver calendario →</a></div><ul class="l agenda" id="htList" style="margin-top:8px"></ul><div class="btns" id="htBtns" style="margin-top:10px"></div></div>`;

  function nextExam(sid) { const t = C.dkey(Date.now()); return S().exams.filter(e => e.subjectId === sid && e.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0]; }
  function generate() {
    const msgs = [], td = C.today0(), tdk = C.dkey(td), c = cfg();
    for (const s of S().subjects) {
      const ex = nextExam(s.id), ts = topics(s.id), pend = ts.filter(t => !t.done);
      if (!ex) { if (pend.length) msgs.push(`${s.name}: no tiene examen próximo, no se reparte.`); continue; }
      if (!ts.length) { msgs.push(`${s.name}: añade sus temas para repartirlos.`); continue; }
      S().cal = cal().filter(i => i.s !== s.id || i.done || i.d < tdk && i.k === 'repaso');
      const end = C.pday(ex.date); const days = [];
      for (let d = new Date(td); d < end; d = addDays(d, 1)) if (c.days.includes(d.getDay())) days.push(C.dkey(d));
      if (!days.length) days.push(tdk);
      const rev = Math.min(c.rev, Math.max(0, days.length - 1));
      const revDays = rev ? days.slice(-rev) : [], study = days.slice(0, days.length - rev);
      const U = pend.reduce((a, t) => a + (t.w || 2), 0); let cum = 0;
      for (const t of pend) { const i = Math.min(study.length - 1, Math.floor(cum / U * study.length)); cal().push({ id: C.uid(), s: s.id, t: t.id, d: study[i], k: 'tema', done: false }); cum += t.w || 2; }
      for (const d of revDays) if (!cal().some(i => i.s === s.id && i.k === 'repaso' && i.d === d)) cal().push({ id: C.uid(), s: s.id, t: null, d, k: 'repaso', done: false });
      const nd = C.daysLeft(ex.date);
      msgs.push(`${s.name}: ${pend.length} ${pend.length === 1 ? 'tema' : 'temas'} en ${study.length} ${study.length === 1 ? 'día' : 'días'}${revDays.length ? ` + ${revDays.length} de repaso` : ''} (examen en ${nd} ${nd === 1 ? 'día' : 'días'})${pend.length / Math.max(1, study.length) > 2 ? '. Ojo: más de 2 temas por día.' : '.'}`);
    }
    C.save(); C.render();
    return msgs;
  }
  const itemText = i => i.k === 'repaso' ? 'Repaso general + test' : (topics(i.s).find(t => t.id === i.t)?.name || 'Tema borrado');
  function setDone(id, v) {
    const it = cal().find(i => i.id === id); if (!it) return; it.done = v;
    if (it.k === 'tema') { const t = topics(it.s).find(t => t.id === it.t); if (t) t.done = v; }
    C.save(); C.render();
  }
  function itemLi(i, late) {
    return `<li class="${i.done ? 'done' : ''}"><label><input type="checkbox" data-ci="${esc(i.id)}" ${i.done ? 'checked' : ''}><span class="dot" style="background:${esc(C.scol(i.s))}"></span><span class="tt"><b>${esc(C.sname(i.s))}</b> · ${esc(itemText(i))}${late ? ' <span class="late">atrasado</span>' : ''}</span></label>${i.k === 'repaso' ? `<button class="x" data-ct="${esc(i.s)}">Test</button>` : `<button class="x" data-cs="${esc(i.s)}">Estudiar</button>`}</li>`;
  }

  function render() {
    const tdk = C.dkey(Date.now()), c = cfg();
    // selector de asignatura
    const sel = $('#tSub'), v = sel.value; sel.innerHTML = S().subjects.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join(''); if ([...sel.options].some(o => o.value === v)) sel.value = v;
    const sid = sel.value, ts = sid ? topics(sid) : [];
    $('#tList').innerHTML = !S().subjects.length ? '<p class="mut">Primero añade tus asignaturas arriba.</p>' : ts.length ? ts.map((t, k) => `<div class="trow"><input type="checkbox" data-td="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Hecho"><input class="g" data-tn="${esc(t.id)}" value="${esc(t.name)}" aria-label="Nombre del tema"><select data-tw="${esc(t.id)}" aria-label="Dificultad"><option value="1" ${t.w == 1 ? 'selected' : ''}>Fácil</option><option value="2" ${t.w == 2 ? 'selected' : ''}>Normal</option><option value="3" ${t.w == 3 ? 'selected' : ''}>Difícil</option></select><button class="x" data-tu="${k}" aria-label="Subir" ${k ? '' : 'disabled'}>↑</button><button class="x" data-tx="${esc(t.id)}" aria-label="Borrar tema">✕</button></div>`).join('') + `<p class="mut" style="margin:8px 0 0">${ts.filter(t => t.done).length} de ${ts.length} hechos</p>` : '<p class="mut">Sin temas todavía.</p>';
    $('#cWd').innerHTML = WD.map((d, i) => `<button class="chip" data-wd="${d}" aria-pressed="${c.days.includes(d)}">${W[i]}</button>`).join('');
    $('#cRev').value = c.rev;
    // mes
    { const t = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(month); $('#cMon').textContent = t.charAt(0).toUpperCase() + t.slice(1); }
    const first = new Date(month), start = addDays(first, -((first.getDay() + 6) % 7));
    const byDay = {}; for (const i of cal()) (byDay[i.d] ||= []).push(i);
    const exDay = {}; for (const e of S().exams) if (C.sub(e.subjectId)) (exDay[e.date] ||= []).push(e);
    let g = W.map(w => `<div class="h">${w}</div>`).join('');
    for (let k = 0; k < 42; k++) {
      const d = addDays(start, k), key = C.dkey(d); if (k >= 35 && d.getMonth() !== month.getMonth()) break;
      const its = byDay[key] || [], ex = exDay[key];
      g += `<button class="cday${d.getMonth() !== month.getMonth() ? ' out' : ''}${key === tdk ? ' td' : ''}${key === selDay ? ' sel' : ''}${ex ? ' ex' : ''}" data-cd="${key}"><span>${d.getDate()}</span>${ex ? '<span class="exl">EXAMEN</span>' : ''}<span class="dots">${its.slice(0, 6).map(i => `<i style="background:${esc(C.scol(i.s))};${i.done ? 'opacity:.35' : ''}"></i>`).join('')}</span></button>`;
    }
    $('#cGrid').innerHTML = g;
    const f = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(C.pday(selDay));
    $('#cDayT').textContent = f.charAt(0).toUpperCase() + f.slice(1);
    const its = (byDay[selDay] || []), exs = exDay[selDay] || [];
    $('#cDay').innerHTML = exs.map(e => `<li><span class="dot" style="background:${esc(C.scol(e.subjectId))}"></span><span class="g"><b style="color:var(--acc)">Examen</b> · ${esc(C.sname(e.subjectId))}${e.time ? ' · ' + esc(e.time) : ''}</span></li>`).join('') + its.map(i => itemLi(i, false)).join('') || '<li class="mut">Nada planificado este día.</li>';
    // hoy toca
    const late = cal().filter(i => !i.done && i.d < tdk && i.d >= C.dkey(addDays(C.today0(), -21)) && nextExam(i.s));
    const today = cal().filter(i => i.d === tdk);
    $('#htList').innerHTML = today.map(i => itemLi(i, false)).join('') + late.map(i => itemLi(i, true)).join('') || `<li class="mut">${cal().length ? 'Hoy no tienes temas planificados.' : 'Aún no tienes calendario. Créalo en la pestaña Plan.'}</li>`;
    $('#htBtns').innerHTML = late.length ? '<button id="htRe">Reprogramar lo atrasado</button>' : '';
    // progreso de temas en la lista de exámenes
    document.querySelectorAll('[data-exs]').forEach(el => { const t = topics(el.dataset.exs); if (!t.length) { el.innerHTML = ''; return; } const dn = t.filter(x => x.done).length; el.innerHTML = `<span class="mut">${dn}/${t.length} temas</span><span class="bar" style="display:block;margin-top:4px"><i style="width:${100 * dn / t.length}%;background:${esc(C.scol(el.dataset.exs))}"></i></span>`; });
  }

  // eventos
  $('#cPrev').onclick = () => { month.setMonth(month.getMonth() - 1); render(); };
  $('#cNext').onclick = () => { month.setMonth(month.getMonth() + 1); render(); };
  $('#cGrid').onclick = e => { const b = e.target.closest('[data-cd]'); if (!b) return; selDay = b.dataset.cd; const d = C.pday(selDay); if (d.getMonth() !== month.getMonth()) { month = new Date(d.getFullYear(), d.getMonth(), 1); } render(); };
  const agendaClick = e => {
    const cb = e.target.closest('[data-ci]'); if (cb) { setDone(cb.dataset.ci, cb.checked); return; }
    const t = e.target.closest('[data-ct]'); if (t) { C.goTests(t.dataset.ct); return; }
    const s = e.target.closest('[data-cs]'); if (s) { C.startWith(s.dataset.cs); return; }
    if (e.target.id === 'htRe') { const m = generate(); C.toast('Calendario reprogramado'); $('#cMsg').textContent = m.join('\n'); }
  };
  $('#cDay').onclick = agendaClick; $('#hoyToca').onclick = agendaClick;
  $('#tSub').onchange = () => { suggest = null; $('#tSug').innerHTML = ''; render(); };
  $('#tAdd').onsubmit = e => { e.preventDefault(); const sid = $('#tSub').value, n = $('#tName').value.trim(); if (!sid || !n) return; topics(sid).push({ id: C.uid(), name: n, w: +$('#tW').value, done: false }); $('#tName').value = ''; C.save(); render(); $('#tName').focus(); };
  $('#tList').onchange = e => {
    const el = e.target, sid = $('#tSub').value, ts = topics(sid);
    if (el.dataset.td) { const t = ts.find(x => x.id === el.dataset.td); t.done = el.checked; cal().filter(i => i.t === t.id).forEach(i => i.done = el.checked); }
    if (el.dataset.tn) { const t = ts.find(x => x.id === el.dataset.tn); if (el.value.trim()) t.name = el.value.trim(); }
    if (el.dataset.tw) { const t = ts.find(x => x.id === el.dataset.tw); t.w = +el.value; }
    C.save(); C.render();
  };
  $('#tList').onclick = e => {
    const sid = $('#tSub').value, ts = topics(sid);
    const u = e.target.closest('[data-tu]'); if (u) { const k = +u.dataset.tu; [ts[k - 1], ts[k]] = [ts[k], ts[k - 1]]; C.save(); render(); return; }
    const x = e.target.closest('[data-tx]'); if (x) { const id = x.dataset.tx; C.snapThen(() => { S().topics[sid] = ts.filter(t => t.id !== id); S().cal = cal().filter(i => i.t !== id); }, 'Tema borrado'); }
  };
  $('#tPdf').onclick = async () => {
    const sid = $('#tSub').value; if (!sid) return;
    const docs = S().docs.filter(d => d.subjectId === sid);
    if (!docs.length) { $('#tSug').innerHTML = '<p class="mut">No hay PDF de esta asignatura. Súbelos en Apuntes.</p>'; return; }
    const seen = new Set(topics(sid).map(t => C.norm(t.name))), out = [];
    for (const d of docs) for (const s of await C.docSents(d.id)) {
      const h = (s.h || '').trim(), k = C.norm(h);
      if (!h || h.length < 3 || h.length > 80 || seen.has(k)) continue; seen.add(k); out.push({ h, top: !/^\d+\.\d+/.test(h), doc: d.name, p: s.p });
    }
    if (!out.length) { $('#tSug').innerHTML = '<p class="mut">No he encontrado títulos claros en esos PDF. Añade los temas a mano.</p>'; return; }
    const many = out.length > 15; suggest = out;
    $('#tSug').innerHTML = `<p class="mut" style="margin:10px 0 0">Títulos encontrados en tus PDF. Marca los que sean temas:</p><div class="sugg">${out.map((o, i) => `<label class="row"><input type="checkbox" data-sg="${i}" ${!many || o.top ? 'checked' : ''}>${esc(o.h)} <span class="mut">· pág. ${o.p}</span></label>`).join('')}</div><div class="btns"><button class="pri" id="sgAdd" type="button">Añadir marcados</button><button id="sgNo" type="button">Cancelar</button></div>`;
  };
  $('#tSug').onclick = e => {
    if (e.target.id === 'sgNo') { suggest = null; $('#tSug').innerHTML = ''; }
    if (e.target.id === 'sgAdd' && suggest) {
      const sid = $('#tSub').value, idx = [...$('#tSug').querySelectorAll('[data-sg]:checked')].map(x => +x.dataset.sg);
      idx.forEach(i => topics(sid).push({ id: C.uid(), name: suggest[i].h, w: 2, done: false }));
      suggest = null; $('#tSug').innerHTML = ''; C.save(); render(); C.toast(idx.length + ' temas añadidos');
    }
  };
  $('#cWd').onclick = e => { const b = e.target.closest('[data-wd]'); if (!b) return; const d = +b.dataset.wd, c = cfg(); c.days = c.days.includes(d) ? c.days.filter(x => x !== d) : [...c.days, d]; if (!c.days.length) c.days = [d]; C.save(); render(); };
  $('#cRev').onchange = e => { cfg().rev = +e.target.value; C.save(); };
  $('#cGen').onclick = () => { const m = generate(); $('#cMsg').textContent = m.length ? m.join('\n') : 'Añade un examen y sus temas para crear el calendario.'; selDay = C.dkey(Date.now()); month = C.today0(); month.setDate(1); render(); };
  C.onRender(render);
  C.onDeleteSubject(id => { if (S().topics) delete S().topics[id]; S().cal = cal().filter(i => i.s !== id); });
}
