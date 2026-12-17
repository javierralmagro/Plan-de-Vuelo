// tiempo.js — Gestión del tiempo por asignatura (según exámenes u objetivos semanales) e historial de sesiones editable.
export function initTiempo(C) {
  const $ = C.$, esc = C.esc;
  const S = () => C.S;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = () => addDays(C.today0(), -((C.today0().getDay() + 6) % 7));
  let day = C.dkey(Date.now());

  $('#tiempoCard').innerHTML = `<style>
.tmrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 0;border-top:1px solid var(--line);align-items:center}.tmrow:first-child{border:0}
.tmrow .nm{background:none;border:0;padding:0;min-height:0;text-align:left;font:inherit;color:inherit;cursor:pointer;display:flex;gap:6px;align-items:center}
.tmrow .wk{display:flex;gap:6px;align-items:center;font-size:14px;color:var(--mut)}.tmrow .wk input{width:68px;min-height:36px;padding:4px 8px;text-align:right}
.tmrow .meta{grid-column:1/-1;display:flex;justify-content:space-between;gap:10px;font-size:14px;color:var(--mut)}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.seg button{border:0;border-radius:0;min-height:38px;font-size:15px}.seg button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
</style>
<h2>Tiempo por asignatura</h2>
<div class="seg" id="tmMode" style="margin-bottom:10px"><button data-m="exam">Según exámenes</button><button data-m="week">Objetivos semanales</button></div>
<div id="tmTop"></div><div id="tmList"></div><div id="tmFoot"></div>`;

  $('#sesCard').innerHTML = `<style>
.sday{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.sday b{flex:1;min-width:150px}.sday input{width:auto}
.srow{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.srow:first-child{border:0}
.srow select{flex:1 1 120px;width:auto;min-height:38px}.srow input{width:80px;min-height:38px;text-align:right}.srow .mut{min-width:42px}
</style>
<h2>Sesiones</h2>
<div class="sday"><button class="x" id="sdPrev" aria-label="Día anterior">‹</button><b id="sdT"></b><button class="x" id="sdNext" aria-label="Día siguiente">›</button><input type="date" id="sdPick" aria-label="Elegir día"></div>
<div id="sdList"></div>
<form id="sdAdd" class="form" style="margin-top:12px"><label>Asignatura<select id="sdSub"></select></label><label>Minutos<input type="number" id="sdMin" min="1" max="720" value="30" inputmode="numeric"></label><button>Añadir sesión</button></form>
<p class="mut" style="margin:8px 0 0">Corrige aquí sesiones mal cronometradas o añade lo que estudiaste sin el temporizador. Los cambios cuentan en el plan, la racha y Progreso.</p>`;

  const mode = () => S().settings.tmMode || 'exam';
  const minsBetween = (from, to, sid) => S().sessions.filter(x => x.d >= from && x.d <= to && (!sid || x.s === sid)).reduce((a, x) => a + x.m, 0);
  function studyDaysLeftThisWeek() {
    const days = S().calCfg?.days || [0, 1, 2, 3, 4, 5, 6]; let n = 0;
    for (let d = C.today0(), end = addDays(monday(), 7); d < end; d = addDays(d, 1)) if (days.includes(d.getDay())) n++;
    return Math.max(1, n);
  }
  function examWeights() {
    const w = {};
    for (const e of S().exams) { const d = C.daysLeft(e.date); if (d >= 0 && d <= 60 && C.sub(e.subjectId)) w[e.subjectId] = Math.max(w[e.subjectId] || 0, 1 / Math.max(d, 0.5)); }
    return w;
  }

  function render() {
    const td = C.dkey(Date.now()), m = mode();
    $('#tmMode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
    if (m === 'exam') {
      $('#tmTop').innerHTML = `<div class="set" style="margin-bottom:6px"><label>Horas disponibles hoy<input type="number" id="tmDaily" min="0.5" max="16" step="0.5" inputmode="decimal" value="${S().settings.dailyH}"></label></div><p class="mut" style="margin:4px 0 6px">Reparto según lo cerca que está cada examen. Toca una asignatura para empezar con ella.</p>`;
      const w = examWeights(), tot = Object.values(w).reduce((a, b) => a + b, 0);
      $('#tmList').innerHTML = tot ? Object.entries(w).sort((a, b) => b[1] - a[1]).map(([sid, v]) => {
        const goal = Math.max(5, Math.round(S().settings.dailyH * 60 * v / tot / 5) * 5), done = C.minsOn(td, sid);
        return `<div class="tmrow"><button class="nm" data-s="${esc(sid)}"><span class="dot" style="background:${esc(C.scol(sid))}"></span>${esc(C.sname(sid))}</button><span class="num">${C.fmin(done)} / ${C.fmin(goal)}</span><span class="bar" style="grid-column:1/-1"><i style="width:${Math.min(100, 100 * done / goal)}%;background:${esc(C.scol(sid))}"></i></span></div>`;
      }).join('') : '<p class="mut">Añade fechas de examen en Plan, o cambia a "Objetivos semanales" para fijar tú las horas de cada asignatura.</p>';
      $('#tmFoot').innerHTML = '';
    } else {
      const mon = C.dkey(monday()), left = studyDaysLeftThisWeek();
      $('#tmTop').innerHTML = `<p class="mut" style="margin:0 0 6px">Fija cuántas horas a la semana quieres dedicar a cada asignatura. La app te dice cuánto te toca hoy para llegar el domingo.</p>`;
      let totGoal = 0, totDone = 0;
      $('#tmList').innerHTML = S().subjects.length ? S().subjects.map(s => {
        const goal = (+s.weekH || 0) * 60, done = minsBetween(mon, td, s.id), today = C.minsOn(td, s.id);
        totGoal += goal; totDone += done;
        const beforeToday = done - today, perDay = goal ? Math.max(0, (goal - beforeToday) / left) : 0;
        const meta = !goal ? 'Sin objetivo' : done >= goal ? '¡Objetivo semanal cumplido!' : `Hoy: ${C.fmin(today)} de ${C.fmin(Math.max(5, Math.round(perDay / 5) * 5))}`;
        return `<div class="tmrow"><button class="nm" data-s="${esc(s.id)}"><span class="dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</button><span class="wk"><input type="number" min="0" max="80" step="0.5" inputmode="decimal" data-wh="${esc(s.id)}" value="${s.weekH ?? ''}" placeholder="0" aria-label="Horas por semana de ${esc(s.name)}">h/sem</span>
        <span class="bar" style="grid-column:1/-1"><i style="width:${goal ? Math.min(100, 100 * done / goal) : 0}%;background:${esc(s.color)}"></i></span>
        <span class="meta"><span>Semana: <b class="num" style="color:var(--ink)">${C.fmin(done)}</b>${goal ? ' de ' + C.fmin(goal) : ''}</span><span>${meta}</span></span></div>`;
      }).join('') : '<p class="mut">Añade tus asignaturas en Plan.</p>';
      $('#tmFoot').innerHTML = S().subjects.length ? `<p style="margin:10px 0 0">Total semana: <b class="num">${C.fmin(totDone)}</b>${totGoal ? ' de ' + C.fmin(totGoal) : ''} <span class="mut">· quedan ${left} ${left === 1 ? 'día' : 'días'} de estudio</span></p>
      <form id="tmAuto" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px"><label>Repartir horas semanales<input type="number" id="tmTotal" min="1" max="100" step="1" value="${Math.round(totGoal / 60) || 20}" inputmode="numeric" style="width:100px"></label><button>Repartir según exámenes</button></form>` : '';
    }
    // sesiones del día elegido
    const d = C.pday(day), lab = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    $('#sdT').textContent = (day === td ? 'Hoy, ' : '') + lab;
    $('#sdNext').disabled = day >= td; $('#sdPick').value = day; $('#sdPick').max = td;
    const opts = sel => S().subjects.map(s => `<option value="${esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const list = S().sessions.filter(x => x.d === day).sort((a, b) => a.t - b.t);
    $('#sdList').innerHTML = list.length ? list.map(x => `<div class="srow"><span class="mut num">${new Date(x.t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span><select data-ss="${esc(x.id)}" aria-label="Asignatura">${opts(x.s)}${C.sub(x.s) ? '' : '<option selected>Sin asignatura</option>'}</select><input type="number" min="1" max="720" inputmode="numeric" data-sm="${esc(x.id)}" value="${x.m}" aria-label="Minutos"><span class="mut">min</span><button class="x" data-sx="${esc(x.id)}">Borrar</button></div>`).join('') + `<p style="margin:8px 0 0">Total del día: <b class="num">${C.fmin(list.reduce((a, x) => a + x.m, 0))}</b></p>` : '<p class="mut">Sin sesiones este día.</p>';
    const ss = $('#sdSub'), v = ss.value; ss.innerHTML = opts(v); if ([...ss.options].some(o => o.value === v)) ss.value = v;
  }

  $('#tmMode').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; S().settings.tmMode = b.dataset.m; C.save(); render(); };
  $('#tiempoCard').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'tmDaily') { const v = Math.min(16, Math.max(.5, C.parseNum(t.value) || S().settings.dailyH)); S().settings.dailyH = v; C.save(); C.render(); }
    if (t.dataset.wh) { const s = C.sub(t.dataset.wh); const v = C.parseNum(t.value); s.weekH = v > 0 ? Math.min(80, v) : 0; C.save(); C.render(); }
  });
  $('#tiempoCard').addEventListener('click', e => { const b = e.target.closest('.nm[data-s]'); if (b) C.startWith(b.dataset.s); });
  $('#tiempoCard').addEventListener('submit', e => {
    if (e.target.id !== 'tmAuto') return; e.preventDefault();
    const total = Math.max(1, C.parseNum($('#tmTotal').value) || 20), w = examWeights(), subs = S().subjects;
    const base = subs.map(s => ({ s, v: 0.15 + (w[s.id] ? 1 + 10 * w[s.id] : 0) })); const sum = base.reduce((a, x) => a + x.v, 0);
    for (const { s, v } of base) s.weekH = Math.round(total * v / sum * 2) / 2;
    C.save(); C.render(); C.toast('Horas repartidas: ajústalas si quieres');
  });
  const setDay = k => { const td = C.dkey(Date.now()); day = k > td ? td : k; render(); };
  $('#sdPrev').onclick = () => setDay(C.dkey(addDays(C.pday(day), -1)));
  $('#sdNext').onclick = () => setDay(C.dkey(addDays(C.pday(day), 1)));
  $('#sdPick').onchange = e => { if (e.target.value) setDay(e.target.value); };
  $('#sdList').addEventListener('change', e => {
    const t = e.target, id = t.dataset.ss || t.dataset.sm, x = S().sessions.find(s => s.id === id); if (!x) return;
    if (t.dataset.ss) x.s = t.value;
    if (t.dataset.sm) { const v = Math.round(C.parseNum(t.value)); if (v >= 1 && v <= 720) x.m = v; else { t.value = x.m; return; } }
    C.save(); C.render(); C.toast('Sesión actualizada');
  });
  $('#sdList').addEventListener('click', e => { const b = e.target.closest('[data-sx]'); if (b) C.snapThen(() => { S().sessions = S().sessions.filter(x => x.id !== b.dataset.sx); }, 'Sesión borrada'); });
  $('#sdAdd').onsubmit = e => {
    e.preventDefault(); const sid = $('#sdSub').value, m = Math.round(C.parseNum($('#sdMin').value));
    if (!sid) { C.toast('Primero añade una asignatura en Plan'); return; }
    if (!(m >= 1 && m <= 720)) { C.toast('Minutos entre 1 y 720'); return; }
    const td = C.dkey(Date.now()), t = day === td ? Date.now() : C.pday(day).getTime() + 18 * 3600e3;
    S().sessions.push({ id: C.uid(), s: sid, d: day, m, t }); C.save(); C.render(); C.toast('Sesión añadida');
  };
  C.onRender(render);
}
