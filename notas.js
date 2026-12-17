// notas.js — Notas de los exámenes: media (ponderada si hay pesos), nota necesaria para aprobar y aviso de notas pendientes.
export function initNotas(C) {
  const $ = C.$, esc = C.esc;
  const S = () => C.S;
  const pass = () => S().settings.pass ?? 5;
  const f = n => (Math.round(n * 100) / 100).toLocaleString('es-ES');
  const on10 = e => e.grade / (e.max || 10) * 10;
  C.fnum = f;
  C.parseNum = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };
  C.setGrade = (id, g, max) => {
    const e = S().exams.find(x => x.id === id); if (!e) return false;
    if (g === null) { delete e.grade; C.save(); C.render(); return true; }
    max = max > 0 ? max : 10;
    if (!(g >= 0 && g <= max)) { C.toast(`La nota debe estar entre 0 y ${f(max)}`); return false; }
    e.grade = g; e.max = max; C.save(); C.render(); C.toast(on10(e) >= pass() ? '¡Aprobado! Nota guardada' : 'Nota guardada'); return true;
  };
  C.gradeForm = e => `<form class="gform" data-gf="${esc(e.id)}"><input name="g" inputmode="decimal" placeholder="Nota" aria-label="Nota" value="${e.grade != null ? esc(f(e.grade)) : ''}"><span class="mut">sobre</span><input name="m" inputmode="decimal" aria-label="Nota máxima" value="${esc(f(e.max || 10))}" style="width:72px"><button class="pri x">Guardar</button>${e.grade != null ? '<button type="button" class="x" data-gclr>Quitar nota</button>' : ''}</form>`;
  // un solo manejador para todos los formularios de nota de la app
  document.addEventListener('submit', e => {
    const fm = e.target.closest('[data-gf]'); if (!fm) return; e.preventDefault();
    const g = C.parseNum(fm.g.value), m = C.parseNum(fm.m.value) || 10;
    if (g === null) { C.toast('Escribe la nota, p. ej. 7,5'); return; }
    if (C.setGrade(fm.dataset.gf, g, m)) C.gradeEditing = null;
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-gclr]'); if (!b) return; const fm = b.closest('[data-gf]'); C.gradeEditing = null; C.setGrade(fm.dataset.gf, null); });

  $('#gradesRoot').innerHTML = `<style>
.grade{font:600 15px/1 "Geist Mono",ui-monospace,monospace}.grade.ok{color:var(--ok)}.grade.ko{color:var(--bad)}
.gform{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.gform input{width:90px}
.gsub{padding:14px 0;border-top:1px solid var(--line)}.gsub:first-of-type{border:0}
.gscale{position:relative;height:10px;border-radius:9px;background:var(--bg);margin:10px 0 4px}.gscale i{position:absolute;top:0;bottom:0;left:0;border-radius:9px}.gscale b{position:absolute;top:-4px;width:2px;height:18px;background:var(--ink)}
.gticks{display:flex;justify-content:space-between;font-size:12px;color:var(--mut)}
.gbig{font:500 30px/1 "Geist Mono",ui-monospace,monospace}
.gex{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.gex span{border:1px solid var(--line);border-radius:99px;padding:4px 10px;font-size:14px}
</style>
<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><h2 style="margin:0">Notas</h2><label class="row" style="font-size:14px;color:var(--mut)">Se aprueba con<input id="gPass" inputmode="decimal" style="width:64px;min-height:36px"></label></div>
<div id="gSummary" style="margin-top:10px"></div><div id="gList"></div>
<p class="mut" style="margin:10px 0 0">Pon el <b>peso (%)</b> de cada examen al crearlo o editarlo para ver la nota ponderada y lo que necesitas sacar en lo que queda.</p></div>`;
  $('#hoyNotas').innerHTML = '';

  function subjectGrade(sid) {
    const ex = S().exams.filter(e => e.subjectId === sid);
    const graded = ex.filter(e => e.grade != null), withW = ex.filter(e => +e.weight > 0);
    if (!graded.length && !withW.length) return null;
    const r = { graded, ex };
    if (withW.length && graded.every(e => +e.weight > 0)) {
      r.mode = 'w';
      r.doneW = graded.reduce((a, e) => a + +e.weight, 0);
      r.pts = graded.reduce((a, e) => a + on10(e) * e.weight / 100, 0);
      r.pend = withW.filter(e => e.grade == null);
      r.pendW = Math.max(0, 100 - r.doneW); // lo que falta hasta el 100 %, aunque aún no hayas creado esos exámenes
      r.cur = r.doneW ? r.pts / r.doneW * 100 : null; // media de lo hecho
      r.final = r.pendW <= 0.01 ? r.pts : null;
      r.need = r.pendW > 0 ? (pass() - r.pts) / (r.pendW / 100) : null;
    } else if (graded.length) {
      r.mode = 'avg'; r.cur = graded.reduce((a, e) => a + on10(e), 0) / graded.length;
    } else return null;
    return r;
  }
  C.subjectGrade = subjectGrade;

  function render() {
    $('#gPass').value = f(pass());
    const rows = S().subjects.map(s => ({ s, r: subjectGrade(s.id) })).filter(x => x.r);
    const finals = rows.map(x => x.r.mode === 'w' ? (x.r.final ?? x.r.cur) : x.r.cur).filter(v => v != null);
    const pending = S().exams.filter(e => e.grade == null && C.daysLeft(e.date) < 0 && C.sub(e.subjectId));
    $('#gSummary').innerHTML = finals.length ? `<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:end"><div><div class="gbig">${f(finals.reduce((a, b) => a + b, 0) / finals.length)}</div><span class="mut">media de tus asignaturas</span></div><div><div class="gbig" style="color:var(--ok)">${finals.filter(v => v >= pass()).length}</div><span class="mut">por encima del ${f(pass())}</span></div>${pending.length ? `<div><div class="gbig" style="color:var(--acc)">${pending.length}</div><span class="mut">notas sin poner</span></div>` : ''}</div>` : `<p class="mut">${pending.length ? `Tienes ${pending.length} ${pending.length === 1 ? 'examen hecho' : 'exámenes hechos'} sin nota: ponla en la lista de arriba (botón Nota).` : 'Cuando hagas un examen, apunta aquí su nota con el botón Nota.'}</p>`;
    $('#gList').innerHTML = rows.map(({ s, r }) => {
      const show = r.mode === 'w' ? (r.final ?? r.cur) : r.cur, col = esc(s.color);
      let status = '';
      if (r.mode === 'w') {
        if (r.final != null) status = r.final >= pass() ? `<b style="color:var(--ok)">Aprobada con un ${f(r.final)}</b>` : `<b style="color:var(--bad)">Nota final: ${f(r.final)}</b>`;
        else if (r.need <= 0) status = `<b style="color:var(--ok)">Ya tienes el aprobado asegurado</b> (llevas ${f(r.pts)} puntos de 10 con el ${f(r.doneW)}% evaluado).`;
        else if (r.need > 10) status = `<b style="color:var(--bad)">No llegas al ${f(pass())} con lo que queda</b> (necesitarías un ${f(r.need)} en el ${f(r.pendW)}% restante).`;
        else status = `Llevas <b>${f(r.pts)}</b> puntos de 10 con el ${f(r.doneW)}% evaluado. <b>Necesitas un ${f(Math.max(0, r.need))}</b> de media en lo que queda (${f(r.pendW)}%${r.pend.length ? ': ' + r.pend.map(e => esc(e.kind || 'examen')).join(', ') : ''}) para aprobar.`;
      } else status = `Media de ${r.graded.length} ${r.graded.length === 1 ? 'examen' : 'exámenes'}.`;
      const pct = show == null ? 0 : Math.max(0, Math.min(100, show * 10));
      return `<div class="gsub"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b><span class="dot" style="background:${col}"></span> ${esc(s.name)}</b>${show != null ? `<span class="grade ${show >= pass() ? 'ok' : 'ko'}" style="font-size:20px">${f(show)}</span>` : ''}</div>
      ${show != null ? `<div class="gscale"><i style="width:${pct}%;background:${col}"></i><b style="left:calc(${pass() * 10}% - 1px)" title="Aprobado"></b></div><div class="gticks"><span>0</span><span>${f(pass())}</span><span>10</span></div>` : ''}
      <p style="margin:8px 0 0">${status}</p>
      <div class="gex">${r.graded.map(e => `<span>${esc(e.kind || 'Examen')}${e.weight ? ' · ' + f(+e.weight) + '%' : ''}: <b class="grade ${on10(e) >= pass() ? 'ok' : 'ko'}">${f(e.grade)}${(e.max || 10) !== 10 ? '/' + f(e.max) : ''}</b></span>`).join('')}</div></div>`;
    }).join('');
    // aviso en Hoy: exámenes hechos (últimos 60 días) sin nota
    const recent = pending.filter(e => C.daysLeft(e.date) >= -60).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    $('#hoyNotas').innerHTML = recent.length ? `<div class="card"><h2>¿Qué tal fueron?</h2><p class="mut" style="margin-top:0">Apunta la nota de tus últimos exámenes para llevar la cuenta.</p>${recent.map(e => `<div style="padding:8px 0;border-top:1px solid var(--line)"><b><span class="dot" style="background:${esc(C.scol(e.subjectId))}"></span> ${esc(C.sname(e.subjectId))}</b> <span class="mut">· ${esc(e.kind || 'Examen')} · ${esc(C.fdate(e.date))}</span>${C.gradeForm(e)}</div>`).join('')}</div>` : '';
  }
  $('#gPass').onchange = e => { const v = C.parseNum(e.target.value); if (v > 0 && v <= 10) { S().settings.pass = v; C.save(); C.render(); } else e.target.value = f(pass()); };
  C.onRender(render);
}
