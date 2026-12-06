// progreso.js — Racha, objetivo diario, mapa de calor, horas por asignatura y notas de los tests.
export function initProgreso(C) {
  const $ = C.$, esc = C.esc;
  $('#v-progreso').innerHTML = `<style>
.kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;text-align:center}@media(max-width:520px){.kpi{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:16px}}
.kpi b{display:block;font:500 clamp(30px,8vw,44px)/1.05 "Geist Mono",ui-monospace,monospace}.kpi span{font-size:13px;color:var(--mut)}.kpi .hot b{color:var(--acc)}
.heatw{overflow-x:auto;padding-bottom:4px}.heat{display:grid;grid-template-rows:repeat(7,14px);grid-auto-flow:column;grid-auto-columns:14px;gap:3px;width:max-content}
.heat i{border-radius:3px;background:var(--bg);cursor:pointer}.heat i.l1{background:color-mix(in srgb,var(--acc) 25%,var(--bg))}.heat i.l2{background:color-mix(in srgb,var(--acc) 50%,var(--bg))}.heat i.l3{background:color-mix(in srgb,var(--acc) 78%,var(--bg))}.heat i.l4{background:var(--acc)}
.heat i.fut{visibility:hidden}.heat i.sel{outline:2px solid var(--ink);outline-offset:1px}.heat i.td{box-shadow:inset 0 0 0 2px var(--ink)}
.hmon{display:grid;grid-auto-flow:column;grid-auto-columns:17px;font-size:12px;color:var(--mut);height:18px;width:max-content;margin-left:18px}.hmon span{white-space:nowrap}
.hwrap{display:flex;gap:4px}.hdays{display:grid;grid-template-rows:repeat(7,14px);gap:3px;font-size:11px;color:var(--mut);width:14px}
.legend{display:flex;gap:4px;align-items:center;font-size:12px;color:var(--mut);margin-top:8px}.legend i{width:12px;height:12px;border-radius:3px;display:inline-block}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-bottom:10px}.seg button{border:0;border-radius:0;min-height:38px;font-size:15px}.seg button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.fig{position:relative;min-height:220px}.fig>svg{position:absolute;inset:0;width:100%;height:100%}
.trend{font-family:"Geist Mono",ui-monospace,monospace;font-size:14px}
</style>
<h1>Progreso</h1>
<div class="card"><div class="kpi">
 <div class="hot"><b id="kStreak">0</b><span>días de racha</span></div>
 <div><b id="kBest">0</b><span>mejor racha</span></div>
 <div><b id="kToday">0</b><span id="kTodayL">min hoy</span></div>
 <div><b id="kWeek">0</b><span>horas esta semana</span></div></div>
 <p class="mut" id="kMsg" style="margin:14px 0 0;text-align:center"></p></div>
<div class="card"><h2>Objetivo diario</h2><div class="set"><label>Minutos al día<input type="number" id="pGoal" min="10" max="720" step="5" inputmode="numeric"></label></div>
<p class="mut" style="margin:8px 0 0">Un día cuenta para la racha si llegas al objetivo. Si hoy aún no has llegado, la racha sigue viva hasta medianoche.</p></div>
<div class="card"><h2>Mapa de estudio</h2><div class="heatw"><div class="hmon" id="hMon"></div><div class="hwrap"><div class="hdays"><span>L</span><span></span><span>X</span><span></span><span>V</span><span></span><span>D</span></div><div class="heat" id="heat"></div></div></div>
<div class="legend">Menos <i style="background:var(--bg);border:1px solid var(--line)"></i><i class="l1" style="background:color-mix(in srgb,var(--acc) 25%,var(--bg))"></i><i style="background:color-mix(in srgb,var(--acc) 50%,var(--bg))"></i><i style="background:color-mix(in srgb,var(--acc) 78%,var(--bg))"></i><i style="background:var(--acc)"></i> Más</div>
<p id="hInfo" style="margin:10px 0 0">Toca un día para ver qué estudiaste.</p></div>
<div class="card"><h2>Horas por asignatura</h2><div class="seg" id="rSeg"><button data-r="7" aria-pressed="true">7 días</button><button data-r="30" aria-pressed="false">30 días</button><button data-r="0" aria-pressed="false">Todo</button></div><div id="bySub"></div></div>
<div class="card"><h2>Notas de los tests</h2><div class="chips" id="scSubs" style="margin-bottom:10px"></div><div class="fig" id="scFig"><svg id="scSvg" role="img" aria-label="Evolución de las notas"></svg></div><div id="scList" style="margin-top:10px"></div></div>
<div class="card"><h2>¿Qué días estudias más?</h2><p class="mut" style="margin-top:0">Media de las últimas 8 semanas.</p><div id="wdays"></div></div>`;

  let range = 7, scSel = '', selDay = null;
  const goal = () => C.S.settings.goal || 60;
  const totals = () => { const m = {}; for (const x of C.S.sessions) m[x.d] = (m[x.d] || 0) + x.m; return m; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  function streaks(tot) {
    const g = goal(), td = C.today0(); let cur = 0, d = td;
    if ((tot[C.dkey(d)] || 0) < g) d = addDays(d, -1);
    while ((tot[C.dkey(d)] || 0) >= g) { cur++; d = addDays(d, -1); }
    const ok = Object.keys(tot).filter(k => tot[k] >= g).sort(); let best = 0, run = 0, prev = null;
    for (const k of ok) { const dd = C.pday(k); run = prev && Math.round((dd - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = dd; }
    return { cur, best: Math.max(best, cur), todayOk: (tot[C.dkey(td)] || 0) >= g };
  }
  C.streak = () => streaks(totals());

  function render() {
    const tot = totals(), g = goal(), td = C.dkey(Date.now()), s = streaks(tot);
    $('#pGoal').value = g;
    $('#kStreak').textContent = s.cur; $('#kBest').textContent = s.best;
    $('#kToday').textContent = Math.round(tot[td] || 0); $('#kTodayL').textContent = `de ${g} min hoy`;
    const mon = addDays(C.today0(), -((C.today0().getDay() + 6) % 7)); let wk = 0; for (let i = 0; i < 7; i++) wk += tot[C.dkey(addDays(mon, i))] || 0;
    $('#kWeek').textContent = (Math.round(wk / 6) / 10).toLocaleString('es-ES');
    const left = Math.max(0, g - (tot[td] || 0));
    $('#kMsg').textContent = s.todayOk ? '¡Objetivo de hoy cumplido! La racha suma un día más.' : s.cur ? `Te faltan ${Math.round(left)} min hoy para mantener la racha de ${s.cur} ${s.cur === 1 ? 'día' : 'días'}.` : `Estudia ${Math.round(left)} min hoy para empezar una racha.`;
    // mapa de calor: 18 semanas
    const W = 18, start = addDays(mon, -7 * (W - 1)); let cells = '', months = ''; let lastM = -1;
    for (let w = 0; w < W; w++) {
      const d0 = addDays(start, w * 7); const m = d0.getMonth();
      months += `<span>${m !== lastM ? new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(d0).replace('.', '') : ''}</span>`; lastM = m;
      for (let i = 0; i < 7; i++) {
        const d = addDays(d0, i), k = C.dkey(d), v = tot[k] || 0, fut = d > C.today0();
        const l = !v ? 0 : v < g / 2 ? 1 : v < g ? 2 : v < 2 * g ? 3 : 4;
        cells += `<i class="${fut ? 'fut' : 'l' + l}${k === td ? ' td' : ''}${k === selDay ? ' sel' : ''}" data-d="${k}" title="${k}: ${C.fmin(v)}"></i>`;
      }
    }
    $('#heat').innerHTML = cells; $('#hMon').innerHTML = months;
    const hw = $('#heat').closest('.heatw'); hw.scrollLeft = hw.scrollWidth;
    dayInfo();
    // horas por asignatura
    const from = range ? C.dkey(addDays(C.today0(), -(range - 1))) : '0000';
    const bs = {}; for (const x of C.S.sessions) if (x.d >= from) bs[x.s] = (bs[x.s] || 0) + x.m;
    const mx = Math.max(1, ...Object.values(bs)), all = Object.values(bs).reduce((a, b) => a + b, 0);
    $('#bySub').innerHTML = Object.keys(bs).length ? Object.entries(bs).sort((a, b) => b[1] - a[1]).map(([sid, m]) => `<div class="prow"><span><span class="dot" style="background:${esc(C.scol(sid))}"></span> ${esc(C.sname(sid))}</span><span class="num">${C.fmin(m)} <span class="mut">· ${Math.round(100 * m / all)}%</span></span><span class="bar"><i style="width:${100 * m / mx}%;background:${esc(C.scol(sid))}"></i></span></div>`).join('') + `<p class="mut" style="margin:10px 0 0">Total: <b class="num">${C.fmin(all)}</b></p>` : '<p class="mut">Sin sesiones en este periodo.</p>';
    // notas
    const qz = C.S.quizzes.filter(q => C.sub(q.subjectId)).sort((a, b) => a.date - b.date);
    const subs = [...new Set(qz.map(q => q.subjectId))];
    if (scSel && !subs.includes(scSel)) scSel = '';
    $('#scSubs').innerHTML = subs.length > 1 ? `<button class="chip" data-sc="" aria-pressed="${!scSel}">Todas</button>` + subs.map(id => `<button class="chip" data-sc="${esc(id)}" aria-pressed="${scSel === id}"><span class="dot" style="background:${esc(C.scol(id))}"></span>${esc(C.sname(id))}</button>`).join('') : '';
    $('#scList').innerHTML = subs.length ? subs.filter(id => !scSel || id === scSel).map(id => {
      const a = qz.filter(q => q.subjectId === id).map(q => 100 * q.score / q.total), avg = a.reduce((x, y) => x + y, 0) / a.length;
      const last3 = a.slice(-3), prev3 = a.slice(-6, -3); let tr = '';
      if (prev3.length) { const dlt = Math.round(last3.reduce((x, y) => x + y, 0) / last3.length - prev3.reduce((x, y) => x + y, 0) / prev3.length); tr = `<span class="trend" style="color:${dlt >= 0 ? 'var(--ok)' : 'var(--bad)'}">${dlt >= 0 ? '↑ +' : '↓ '}${dlt} pts</span>`; }
      return `<div class="prow"><span><span class="dot" style="background:${esc(C.scol(id))}"></span> ${esc(C.sname(id))} <span class="mut">· ${a.length} ${a.length === 1 ? 'test' : 'tests'}</span></span><span class="num">media <b>${Math.round(avg)}%</b> ${tr}</span></div>`;
    }).join('') : '<p class="mut">Cuando hagas tests, aquí verás cómo evolucionan tus notas.</p>';
    $('#scFig').hidden = !qz.length;
    drawChart();
    // días de la semana
    const wd = Array(7).fill(0); for (let i = 0; i < 56; i++) { const d = addDays(C.today0(), -i); wd[(d.getDay() + 6) % 7] += tot[C.dkey(d)] || 0; }
    const avg = wd.map(v => v / 8), wm = Math.max(1, ...avg), N = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    $('#wdays').innerHTML = avg.map((v, i) => `<div class="prow"><span>${N[i]}</span><span class="num">${C.fmin(Math.round(v))}</span><span class="bar"><i style="width:${100 * v / wm}%;background:var(--acc)"></i></span></div>`).join('');
  }
  function dayInfo() {
    if (!selDay) return;
    const ss = C.S.sessions.filter(x => x.d === selDay), by = {}; ss.forEach(x => by[x.s] = (by[x.s] || 0) + x.m);
    const t = Object.values(by).reduce((a, b) => a + b, 0);
    const f = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(C.pday(selDay));
    $('#hInfo').innerHTML = `<b>${esc(f.charAt(0).toUpperCase() + f.slice(1))}</b>: ${t ? C.fmin(t) : 'sin estudio'}` + (t ? '<br>' + Object.entries(by).map(([sid, m]) => `<span class="dot" style="background:${esc(C.scol(sid))}"></span> ${esc(C.sname(sid))} ${C.fmin(m)}`).join(' · ') : '');
  }
  function drawChart() {
    const svg = $('#scSvg'), W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const qz = C.S.quizzes.filter(q => C.sub(q.subjectId) && (!scSel || q.subjectId === scSel)).sort((a, b) => a.date - b.date);
    if (!qz.length) { svg.innerHTML = ''; return; }
    const L = 38, R = 12, T = 10, B = 28, iw = W - L - R, ih = H - T - B;
    const t0 = qz[0].date, t1 = qz[qz.length - 1].date, span = Math.max(1, t1 - t0);
    const X = t => L + (qz.length === 1 ? iw / 2 : (t - t0) / span * iw), Y = p => T + ih - p / 100 * ih;
    let g = '';
    for (const p of [0, 50, 100]) g += `<line x1="${L}" x2="${W - R}" y1="${Y(p)}" y2="${Y(p)}" stroke="var(--line)" ${p === 50 ? 'stroke-dasharray="4 4"' : ''}/><text x="${L - 6}" y="${Y(p) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${p}%</text>`;
    const fd = t => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    g += `<text x="${L}" y="${H - 8}" font-size="12" fill="var(--mut)">${fd(t0)}</text>`;
    if (qz.length > 1 && W > 300) g += `<text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="12" fill="var(--mut)">${fd(t1)}</text>`;
    const subs = [...new Set(qz.map(q => q.subjectId))];
    for (const id of subs) {
      const pts = qz.filter(q => q.subjectId === id).map(q => [X(q.date), Y(100 * q.score / q.total)]), c = esc(C.scol(id));
      if (pts.length > 1) g += `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>`;
      g += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${c}" stroke="var(--card)" stroke-width="1.5"/>`).join('');
    }
    svg.innerHTML = g;
  }
  new ResizeObserver(drawChart).observe($('#scFig'));
  $('#pGoal').onchange = e => { const v = Math.min(720, Math.max(10, +e.target.value || 60)); C.S.settings.goal = v; C.save(); C.render(); };
  $('#heat').onclick = e => { const c = e.target.closest('[data-d]'); if (!c || c.classList.contains('fut')) return; selDay = c.dataset.d; $('#heat').querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); dayInfo(); };
  $('#rSeg').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; range = +b.dataset.r; $('#rSeg').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); };
  $('#scSubs').onclick = e => { const b = e.target.closest('[data-sc]'); if (!b) return; scSel = b.dataset.sc; render(); };
  C.onRender(render);
}
