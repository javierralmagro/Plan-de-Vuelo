// qgen.js — Generador de preguntas SIN IA a partir del texto de los apuntes.
// Todo sale de frases literales de tus documentos: huecos, verdadero/falso,
// definiciones, relacionar conceptos y respuesta escrita.

export const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const STOP = new Set(('a al algo alguien algun alguna algunas alguno algunos ambos ante antes aqui aquel aquella aquellas aquello aquellos asi aun aunque bajo bien cada casi como con contra cual cuales cualquier cuando cuanto cuya cuyo cuyos cuyas de del desde donde dos tres cuatro cinco durante e el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estas este esto estos estan estar estamos fue fueron ha han hay hasta la las le les lo los mas me mediante menos mi mientras mismo misma mismos mismas mucho mucha muchos muchas muy nada ni no nos nuestra nuestro o u otra otras otro otros para pero poco pocos por porque pues que quien quienes se sea sean segun ser si sido siempre sin sino sobre solo son su sus tal tales tambien tan tanto tantos te tiene tienen tenemos tener todo todos toda todas tras tu un una unas uno unos ya y puede pueden podemos podria puesto dicha dicho dichos dichas parte partes forma formas manera caso casos tipo tipos ejemplo ejemplos figura figuras fig tabla tablas ecuacion ecuaciones ec tema temas capitulo seccion apartado pagina pag lado vez veces cosa cosas modo hace hacen hacer hecho debe deben debido cierto cierta ciertos ciertas primera primer primero segundo segunda tercer tercera ultimo ultima nuevo nueva gran grande grandes general generalmente decir dado dada dados dadas vemos ver visto queda quedan sera seran habra entonces luego sigue siguiente siguientes anterior anteriores respecto traves ademas tambien esto estas cual igual mientras cuyo donde etc aproximadamente siendo tiene tenga tengan hacia hasta mayor menor mejor peor bastante demas otra cuenta lugar punto puntos tiempo veamos vez caso permite permiten usa usar utiliza utilizan utilizar obtiene obtener nota notas importante importantes posible posibles diferentes diferente distintos distintas varios varias total'
  ).split(/\s+/));
const CONNECT = new Set(['de', 'del']);
const GENERIC = new Set(['numero', 'numeros', 'valor', 'valores', 'coeficiente', 'coeficientes', 'relacion', 'termino', 'terminos', 'factor', 'efecto', 'efectos', 'condicion', 'condiciones', 'cantidad', 'nivel', 'zona', 'region', 'medida', 'unidad', 'cociente', 'producto', 'resultado', 'variacion', 'componente', 'componentes', 'sistema', 'sistemas', 'proceso', 'elemento', 'elementos', 'problema']);
const DETS = new Set(['el','la','los','las','un','una','unos','unas','del','al','su','sus','este','esta','estos','estas','ese','esa','cada','otro','otra','dicho','dicha','nuestro','nuestra']);
const ARTS = { el: 'ms', un: 'ms', del: 'ms', al: 'ms', la: 'fs', una: 'fs', los: 'mp', unos: 'mp', las: 'fp', unas: 'fp' };
const MASC_A = new Set(['sistema', 'problema', 'programa', 'teorema', 'esquema', 'diagrama', 'dilema', 'clima', 'tema', 'mapa', 'dia', 'planeta', 'cometa', 'idioma', 'lema', 'prisma', 'axioma', 'sintoma', 'plasma', 'radar']);
const BAD_START = new Set(['este', 'esta', 'esto', 'estos', 'estas', 'ese', 'esa', 'eso', 'ello', 'lo', 'que', 'se', 'tambien', 'ademas', 'asi', 'para', 'en', 'por', 'cuando', 'si', 'como', 'donde', 'dicho', 'dicha', 'cuyo', 'cuya', 'su', 'sus', 'otro', 'otra', 'cada', 'todo', 'toda', 'esto', 'aqui', 'no', 'y', 'o', 'pero', 'sin', 'con', 'el', 'la']);
const ANT = [['aumenta', 'disminuye'], ['aumentan', 'disminuyen'], ['aumentar', 'disminuir'], ['aumento', 'disminución'], ['crece', 'decrece'], ['crecen', 'decrecen'], ['mayor', 'menor'], ['mayores', 'menores'], ['máximo', 'mínimo'], ['máxima', 'mínima'], ['máximos', 'mínimos'], ['superior', 'inferior'], ['superiores', 'inferiores'], ['positivo', 'negativo'], ['positiva', 'negativa'], ['positivos', 'negativos'], ['subsónico', 'supersónico'], ['subsónica', 'supersónica'], ['subsónicos', 'supersónicos'], ['compresible', 'incompresible'], ['directamente', 'inversamente'], ['estable', 'inestable'], ['estabilidad', 'inestabilidad'], ['interior', 'exterior'], ['entrada', 'salida'], ['ascenso', 'descenso'], ['favorable', 'adverso'], ['anterior', 'posterior'], ['delante', 'detrás'], ['más', 'menos'], ['siempre', 'nunca'], ['alta', 'baja'], ['altas', 'bajas'], ['alto', 'bajo'], ['altos', 'bajos'], ['laminar', 'turbulento'], ['turbulenta', 'laminar'], ['expansión', 'compresión'], ['convergente', 'divergente'], ['absorbe', 'cede'], ['sustentación', 'resistencia'], ['tracción', 'compresión'], ['dentro', 'fuera'], ['aceleración', 'deceleración'], ['acelera', 'decelera'], ['ganancia', 'pérdida'], ['norte', 'sur'], ['este', 'oeste']];
const ANTMAP = new Map(); for (const [a, b] of ANT) { if (!ANTMAP.has(norm(a))) ANTMAP.set(norm(a), b); if (!ANTMAP.has(norm(b))) ANTMAP.set(norm(b), a); }
ANTMAP.delete('este'); ANTMAP.delete('oeste'); // demasiado ambiguo en español
const WORD = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9]*(?:[-'’][A-Za-zÀ-ÖØ-öø-ÿ0-9]+)*/g;
const UNITS = '%|º|°C|°|K|km/h|km/s|km|mm|cm|m/s²|m/s|m²|m³|m|s|kg/m³|kg|g|N·m|kN|N|MPa|GPa|kPa|hPa|Pa|bar|atm|kJ|MJ|J|kW|MW|W|Hz|rad/s|rad|kt|nudos|ft|pies|millas|h|min|grados';
const NUMRE = new RegExp(`(?<![\\w.,/])(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:([.,])(\\d+))?(?:\\s?(${UNITS}))?(?![\\w\\d/²³])`, 'g');
const NUM_SKIP = /(fig(?:ura)?|tabla|ec(?:uaci[oó]n)?|tema|cap[ií]tulo|secci[oó]n|apartado|p[aá]g(?:ina)?|p\.|ejemplo|ejercicio|problema|nota|paso|caso|punto|anexo|ap[eé]ndice|parte|n[ºo°]?)\.?\s*\(?$/i;

export const rand = n => Math.floor(Math.random() * n);
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[rand(a.length)];
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isContent = w => { const n = norm(w); return !STOP.has(n) && !/^\d/.test(n) && (n.length >= 4 || /^[A-Z]{2,5}$/.test(w)); };
const isAcr = w => /^[A-Z][A-Z0-9]{1,5}$/.test(w);

/* ===================== 1. Texto del PDF -> frases ===================== */

// pages: [{p, items:[{str, y, h, eol}]}]  (items en el orden que da pdf.js)
export function pagesToLines(pages) {
  const out = pages.map(pg => {
    const lines = []; let cur = '', py = null;
    for (const it of pg.items) {
      const s = it.str ?? '';
      if (py !== null && Math.abs(it.y - py) > Math.max(2, (it.h || 10) * 0.6) && cur.trim()) { lines.push(cur); cur = ''; }
      if (cur && s && !/\s$/.test(cur) && !/^\s/.test(s) && it.gap) cur += ' ';
      cur += s; if (s.trim()) py = it.y;
      if (it.eol) { if (cur.trim()) lines.push(cur); cur = ''; }
    }
    if (cur.trim()) lines.push(cur);
    return { p: pg.p, lines: lines.map(l => l.normalize('NFC').replace(/\s+/g, ' ').trim()).filter(Boolean) };
  });
  // quitar cabeceras y pies que se repiten en muchas páginas
  if (out.length >= 2) {
    const cnt = new Map();
    for (const pg of out) for (const k of new Set(pg.lines.map(l => norm(l).replace(/\d+/g, '#')))) cnt.set(k, (cnt.get(k) || 0) + 1);
    const lim = Math.max(2, out.length * 0.35);
    for (const pg of out) pg.lines = pg.lines.filter(l => (cnt.get(norm(l).replace(/\d+/g, '#')) || 0) < lim);
  }
  for (const pg of out) pg.lines = pg.lines.filter(l => !/^[\d\s.\-–/|]+$/.test(l) && !/^(p[aá]g(ina)?\.?\s*)?\d+(\s*(de|\/)\s*\d+)?$/i.test(l));
  return out;
}

const BULLET = /^([•·▪●◦■□►▶✓✔\-–—*]|\(?[a-z]\)|\d{1,2}[.)](?!\d))\s*/;
const ABBR = /\b(p\. ?ej|etc|fig|figs|ec|ecs|aprox|aprox|pág|págs|vol|núm|dr|sr|sra|ej|cf|vs|máx|mín|max|min|approx|resp|aprox|art|cap|sec|eq)\.$/i;

export function linesToSentences(pages, lenient = false) {
  const sents = []; let heading = '';
  for (const pg of pages) {
    const blocks = []; let cur = null;
    const L = pg.lines;
    for (let i = 0; i < L.length; i++) {
      let line = L[i];
      const next = L[i + 1] || '';
      const words = line.split(' ').length;
      const isHead = words <= 9 && line.length < 70 && !/[.,;:]$/.test(line) && /^(\d+(\.\d+)*\.?\s+)?[A-ZÁÉÍÓÚÑ]/.test(line) && (!next || /^[A-ZÁÉÍÓÚÑ¿¡•·▪●◦■\-–\d]/.test(next)) && !(cur && !/[.:;!?]$/.test(cur.t) && /^[a-záéíóúñ]/.test(line));
      const numHead = /^\d+(\.\d+)*\.?\s+[A-ZÁÉÍÓÚÑ]/.test(line) && words <= 9 && !/[.,;:]$/.test(line);
      if (numHead || (isHead && !BULLET.test(line))) { if (cur) blocks.push(cur); cur = null; heading = line.replace(/\s+/g, ' '); continue; }
      const bullet = BULLET.test(line);
      if (bullet) line = line.replace(BULLET, '');
      if (!cur || bullet || (/[.!?:;]$/.test(cur.t) && /^[A-ZÁÉÍÓÚÑ¿¡"«(]/.test(line))) {
        if (cur) blocks.push(cur);
        cur = { t: line, h: heading };
      } else if (/[A-Za-zÀ-ÿ]-$/.test(cur.t) && /^[a-záéíóúñ]/.test(line)) cur.t = cur.t.slice(0, -1) + line;
      else cur.t += ' ' + line;
    }
    if (cur) blocks.push(cur);
    for (const b of blocks) {
      // partir en frases evitando abreviaturas
      const parts = []; let buf = '';
      const toks = b.t.split(/(?<=[.!?])\s+(?=[¿¡"«(]?[A-ZÁÉÍÓÚÑ0-9])/);
      for (const t of toks) { buf = buf ? buf + ' ' + t : t; if (!ABBR.test(buf.split(' ').pop() || '') || buf.length > 400) { parts.push(buf); buf = ''; } }
      if (buf) parts.push(buf);
      for (let s of parts) {
        s = s.trim().replace(/\s+([,.;:])/g, '$1');
        if (good(s, lenient)) sents.push({ t: s, p: pg.p, h: b.h });
      }
    }
  }
  return sents;
}
function good(s, lenient) {
  if (s.length < (lenient ? 18 : 35) || s.length > 400) return false;
  const words = s.match(WORD) || [];
  if (words.length < (lenient ? 4 : 6)) return false;
  const letters = (s.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (letters / s.length < (lenient ? 0.5 : 0.62)) return false;
  if (/https?:|www\.|@|©|\.{4,}|_{3,}/.test(s)) return false;
  if (words.filter(isContent).length < 2) return false;
  return true;
}

/* ===================== 2. Términos clave ===================== */

function tokens(t) { const r = []; let m; WORD.lastIndex = 0; while ((m = WORD.exec(t))) r.push({ w: m[0], i: m.index, e: m.index + m[0].length }); return r; }
function guessGN(k) {
  const w = k.split(' ')[0];
  const pl = /[^s]s$|es$/.test(w) && w.length > 4;
  const f = !MASC_A.has(w) && /(a|cion|sion|dad|tud|umbre|ie|is)s?$/.test(w) && !/(ema|oma|eta)s?$/.test(w);
  return (f ? 'f' : 'm') + (pl ? 'p' : 's');
}
export function buildTerms(sents) {
  const M = new Map(); const N = sents.length || 1;
  sents.forEach((s, si) => {
    const toks = tokens(s.t), seen = new Set();
    const add = (a, b, prev) => {
      const form = s.t.slice(toks[a].i, toks[b].e), k = norm(form);
      if (seen.has(k)) return; seen.add(k);
      let T = M.get(k); if (!T) M.set(k, T = { k, nw: b - a + 1 - 0, words: k.split(/\s+/), df: 0, forms: new Map(), gn: new Map(), pages: [], docs: new Set() });
      T.df++; T.docs.add(s.d); if (!T.any) T.any = form; if (T.pages.length < 40) T.pages.push(s.p);
      if (a > 0 || !/^[A-ZÁÉÍÓÚÑ]/.test(form) || isAcr(toks[a].w)) T.forms.set(form, (T.forms.get(form) || 0) + 1);
      if (DETS.has(prev)) T.det = (T.det || 0) + 1;
      if (prev && ARTS[prev]) T.gn.set(ARTS[prev], (T.gn.get(ARTS[prev]) || 0) + 1);
    };
    for (let i = 0; i < toks.length; i++) {
      if (!isContent(toks[i].w)) continue;
      const prev = i > 0 ? norm(toks[i - 1].w) : '';
      add(i, i, prev);
      for (let j = i + 1, n = 1; j < toks.length && n < 4; j++) {
        if (s.t.slice(toks[j - 1].e, toks[j].i).trim() !== '') break;
        const nj = norm(toks[j].w);
        if (CONNECT.has(nj)) { if (j - i > 2) break; continue; }
        if (!isContent(toks[j].w)) break;
        n++; add(i, j, prev);
      }
    }
  });
  const terms = [];
  for (const T of M.values()) {
    T.nw = T.k.split(/\s+/).filter(w => !CONNECT.has(w)).length;
    const min = 2;
    if (T.df < min || !T.det) continue;
    if (T.nw === 1 && GENERIC.has(T.k)) continue;
    if (T.words.some(w => /mente$/.test(w))) continue;
    if (T.nw === 1 && T.k.length < 5 && !isAcr([...T.forms.keys()][0] || '')) continue;
    T.form = [...T.forms.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!T.form) { T.form = T.any; if (!isAcr(T.form.split(' ')[0])) T.form = T.form.charAt(0).toLowerCase() + T.form.slice(1); }
    const gnTop = [...T.gn.entries()].sort((a, b) => b[1] - a[1])[0];
    T.g = gnTop && gnTop[1] >= 1 ? gnTop[0] : guessGN(T.k);
    T.pageAvg = T.pages.reduce((a, b) => a + b, 0) / T.pages.length;
    const spread = T.df / N;
    T.score = Math.log2(1 + T.df) * (T.nw > 1 ? 1.6 : 1) * (T.k.length >= 8 ? 1.15 : 1) * (spread > 0.2 ? 0.35 : 1);
    terms.push(T);
  }
  // un término de varias palabras "absorbe" a sus subpartes si aparecen casi siempre juntas
  const byK = new Map(terms.map(t => [t.k, t]));
  for (const t of terms) if (t.nw > 1) for (const w of t.words) { const s = byK.get(w); if (s && s.df <= t.df * 1.3) s.score *= 0.5; }
  terms.sort((a, b) => b.score - a.score);
  return terms;
}

function occurrences(s, terms) {
  const ns = norm(s.t), res = [];
  for (const T of terms) {
    let from = 0, idx, count = 0, first = -1;
    while ((idx = ns.indexOf(T.k, from)) !== -1) {
      const b = ns[idx - 1], a = ns[idx + T.k.length];
      if ((!b || !/[a-z0-9]/.test(b)) && (!a || !/[a-z0-9]/.test(a))) { count++; if (first < 0) first = idx; }
      from = idx + 1;
    }
    if (count === 1) res.push({ T, i: first, e: first + T.k.length });
  }
  // descartar los que quedan dentro de otro candidato más largo
  return res.filter(o => !res.some(p => p !== o && p.i <= o.i && p.e >= o.e && p.e - p.i > o.e - o.i));
}
function prevWord(t, i) { const m = t.slice(0, i).match(/([A-Za-zÀ-ÿ]+)\s*$/); return m ? norm(m[1]) : ''; }
function rootClash(a, b) { const A = a.words.filter(w => w.length > 3), B = b.words.filter(w => w.length > 3); return A.some(x => B.some(y => x.slice(0, 5) === y.slice(0, 5))); }

function distractors(ans, terms, s, n, close, needGN) {
  const ns = norm(s.t);
  let c = terms.filter(t => t !== ans && Math.abs(t.nw - ans.nw) <= (ans.nw > 1 ? 1 : 0) && !ns.includes(t.k) && !rootClash(t, ans) && !t.k.includes(ans.k) && !ans.k.includes(t.k)
    && (!needGN || t.g === needGN) && (isAcr(t.form) === isAcr(ans.form)));
  c = c.map(t => ({ t, d: Math.abs(t.pageAvg - s.p) * (t.docs.has(s.d) ? 1 : 3) + Math.abs(t.k.length - ans.k.length) * 0.8 - t.score * 2 }))
    .sort((a, b) => a.d - b.d).map(x => x.t);
  const pool = shuffle(c.slice(0, close ? 7 : 14)), out = [];
  for (const t of pool) { if (out.length >= n) break; if (out.some(o => rootClash(o, t) || o.k.includes(t.k) || t.k.includes(o.k))) continue; out.push(t); }
  return out;
}
function caseLike(form, atStart) { return atStart ? cap(form) : form; }

/* ===================== 3. Tipos de pregunta ===================== */

function srcOf(s) { return { id: s.d, doc: s.dn, page: s.p, h: s.h, t: s.t }; }

function qCloze(s, terms, lvl, write) {
  const occ = occurrences(s, terms).filter(o => o.T.nw <= (write ? 3 : 4)).sort((a, b) => b.T.score - a.T.score);
  for (const o of occ.slice(0, 3)) {
    const atStart = o.i === 0, orig = s.t.slice(o.i, o.e);
    const pw = prevWord(s.t, o.i), needGN = ARTS[pw] || null;
    const blanked = s.t.slice(0, o.i) + '_____' + s.t.slice(o.e);
    if (write) return { type: 'write', q: blanked, ans: orig, alt: [o.T.form], src: srcOf(s), key: 'w' + hash(s.t + o.T.k) };
    const ds = distractors(o.T, terms, s, 3, lvl === 'difícil', needGN);
    if (ds.length < 2) continue;
    const opts = shuffle([orig, ...ds.map(d => caseLike(d.form, atStart))]);
    return { type: 'mc', q: blanked, opts, c: opts.indexOf(orig), src: srcOf(s), key: 'c' + hash(s.t + o.T.k) };
  }
  return null;
}

function numbersIn(t) { const r = []; let m; NUMRE.lastIndex = 0; while ((m = NUMRE.exec(t))) { if (NUM_SKIP.test(t.slice(Math.max(0, m.index - 14), m.index))) continue; const y = +m[1]; if (!m[3] && !m[4] && y >= 1900 && y <= 2100) continue; r.push({ i: m.index, e: m.index + m[0].length, int: m[1], sep: m[2], dec: m[3], unit: m[4] || '' }); } return r; }
function fakeNumber(n, pool) {
  const same = pool.filter(x => x.unit === n.unit && x.unit && (x.int + (x.dec || '')) !== (n.int + (n.dec || '')));
  if (same.length && Math.random() < .6) { const x = pick(same); return x.int + (x.sep ? x.sep + x.dec : '') + (x.unit ? (n.raw.includes(' ' + n.unit) ? ' ' : '') + x.unit : ''); }
  const v = parseFloat(n.int.replace(/\./g, '') + (n.dec ? '.' + n.dec : ''));
  let w = v;
  for (let k = 0; k < 6 && w === v; k++) { const f = pick([2, 0.5, 3, 10, 0.1, 1.5, 0.75]); w = v * f; }
  if (w === v) w = v + 1;
  const dec = n.dec ? n.dec.length : 0;
  let s = dec ? w.toFixed(Math.min(dec, 4)) : String(Math.round(w) || 1);
  if (n.sep === ',' && dec) s = s.replace('.', ',');
  return s + (n.unit ? (n.raw.includes(' ' + n.unit) ? ' ' : '') + n.unit : '');
}
function qTF(s, terms, numPool) {
  const t = s.t, truth = Math.random() < 0.5;
  const ways = [];
  const nums = numbersIn(t); if (nums.length) ways.push('num');
  const nt = norm(t); const toks = tokens(t).filter(k => ANTMAP.has(norm(k.w)) && !nt.includes(norm(ANTMAP.get(norm(k.w))).slice(0, 6))); if (toks.length) ways.push('ant', 'ant');
  const occ = occurrences(s, terms); if (occ.length) ways.push('term');
  if (!ways.length) return null;
  const way = pick(ways), key = 't' + hash(t + way);
  const base = { type: 'tf', src: srcOf(s), key };
  if (truth) return { ...base, q: t, ans: true };
  if (way === 'num') { const n = pick(nums); n.raw = t.slice(n.i, n.e); return { ...base, q: t.slice(0, n.i) + fakeNumber(n, numPool) + t.slice(n.e), ans: false }; }
  if (way === 'ant') { const k = pick(toks); let r = ANTMAP.get(norm(k.w)); if (/^[A-ZÁÉÍÓÚ]/.test(k.w)) r = cap(r); return { ...base, q: t.slice(0, k.i) + r + t.slice(k.e), ans: false }; }
  const o = occ.sort((a, b) => b.T.score - a.T.score)[0];
  const d = distractors(o.T, terms, s, 1, true, ARTS[prevWord(t, o.i)] || o.T.g)[0];
  if (!d) return { ...base, q: t, ans: true };
  return { ...base, q: t.slice(0, o.i) + caseLike(d.form, o.i === 0) + t.slice(o.e), ans: false };
}

const DEFRE = /^(?:(?:el|la|los|las|un|una)\s+)?([^,;:()]{3,60}?)\s+(?:es|son|se define como|se definen como|se denomina|se denominan|se conoce como|consiste en|representa|se llama|recibe el nombre de)\s+(.{25,})$/i;
export function findDefs(sents) {
  const out = [], seen = new Set();
  for (const s of sents) {
    const m = s.t.match(DEFRE); if (!m) continue;
    const term = m[1].trim(), first = norm(term.split(' ')[0]);
    const nw = term.split(/\s+/).length;
    if (nw > 6 || BAD_START.has(first) || ['de','del','a','al','y','o','en','con','por','para','sin','sobre','entre'].includes(first) || STOP.has(norm(term.split(' ').pop())) || /\d/.test(term)) continue;
    const k = norm(term); if (seen.has(k)) continue; seen.add(k);
    let def = m[2].replace(/[.;:]\s*$/, '');
    if (/^(es|son)$/i.test(m[0].slice(m[0].indexOf(m[1]) + m[1].length).trim().split(/\s+/)[0]) && !/^(el|la|los|las|un|una|aquel|aquella|aquello|lo que|la que|el que)\b/i.test(def)) continue;
    if (norm(def).includes(k)) continue;
    out.push({ term: cap(term), def: cap(def), s });
  }
  return out;
}
function qDef(d, defs, terms) {
  const others = shuffle(defs.filter(x => x !== d && norm(x.term) !== norm(d.term))).slice(0, 3).map(x => x.term);
  if (others.length < 3) { const fake = { k: norm(d.term), words: norm(d.term).split(' '), nw: d.term.split(' ').length, form: d.term, pageAvg: d.s.p, docs: new Set([d.s.d]) }; for (const t of distractors(fake, terms, d.s, 3 - others.length, false, null)) others.push(cap(t.form)); }
  if (others.length < 2) return null;
  const opts = shuffle([d.term, ...others]);
  return { type: 'mc', q: '¿Qué concepto se describe?\n«' + d.def + '»', opts, c: opts.indexOf(d.term), src: srcOf(d.s), key: 'd' + hash(d.s.t) };
}
function qMatch(defs) {
  if (defs.length < 4) return null;
  const four = shuffle(defs).slice(0, 4);
  return { type: 'match', q: 'Relaciona cada definición con su concepto', pairs: four.map(d => ({ def: d.def, term: d.term, src: srcOf(d.s) })), terms: shuffle(four.map(d => d.term)), src: srcOf(four[0].s), key: 'm' + hash(four.map(d => d.term).sort().join('|')) };
}

/* ===================== 4. Montar un test ===================== */

const MIX = {
  'básico': { mc: 6, tf: 4, def: 0, write: 0, match: 0 },
  'examen': { mc: 4, tf: 2.5, def: 1.5, write: 1.5, match: 0.5 },
  'difícil': { mc: 3, tf: 2.5, def: 1, write: 3, match: 0.5 },
};
// docs: [{id,name,sents:[{t,p,h}]}]  opts: {n, level, focus, pFrom, pTo, stats:{key:{s,f}}}
export function makeTest(docs, opts) {
  const all = []; for (const d of docs) for (const s of d.sents) all.push({ ...s, d: d.id, dn: d.name });
  let pool = all;
  if (opts.pFrom || opts.pTo) pool = pool.filter(s => (!opts.pFrom || s.p >= opts.pFrom) && (!opts.pTo || s.p <= opts.pTo));
  if (opts.focus) { const f = norm(opts.focus).split(/[,;]+/).map(x => x.trim()).filter(Boolean); pool = pool.filter(s => { const n = norm(s.t + ' ' + (s.h || '')); return f.some(x => n.includes(x)); }); }
  if (pool.length < 3) return { qs: [], why: pool.length ? 'Hay muy poco texto con esos filtros.' : 'No hay frases que coincidan con los filtros.' };
  const terms = buildTerms(all);
  const numPool = []; for (const s of all) for (const n of numbersIn(s.t)) numPool.push(n);
  const defs = findDefs(pool); const allDefs = defs.length >= 4 ? defs : findDefs(all);
  const stats = opts.stats || {};
  const weight = s => { const st = stats['s' + hash(s.t)]; return Math.random() + (st ? st.f * 1.2 - st.s * 0.35 : 0.4); };
  const order = pool.map(s => ({ s, w: weight(s) })).sort((a, b) => b.w - a.w).map(x => x.s);
  const mix = MIX[opts.level] || MIX.examen, tot = Object.values(mix).reduce((a, b) => a + b, 0);
  const slots = []; for (const [k, v] of Object.entries(mix)) for (let i = 0; i < Math.round(opts.n * v / tot); i++) slots.push(k);
  const pri = { match: 0, def: 1, write: 2, tf: 3, mc: 4 }; slots.sort((a, b) => pri[a] - pri[b]);
  while (slots.length < opts.n) slots.push('mc'); slots.length = opts.n;
  const used = new Set(), qs = [], usedDefs = new Set();
  const take = type => {
    if (type === 'match') { const q = qMatch(allDefs.filter(d => !usedDefs.has(d))); if (q) { q.pairs.forEach(p => usedDefs.add(allDefs.find(d => d.term === p.term))); } return q; }
    if (type === 'def') { for (const d of shuffle(defs)) { if (usedDefs.has(d) || used.has(d.s.t)) continue; const q = qDef(d, allDefs, terms); if (q) { usedDefs.add(d); used.add(d.s.t); return q; } } return null; }
    for (const s of order) {
      if (used.has(s.t)) continue;
      const q = type === 'tf' ? qTF(s, terms, numPool) : qCloze(s, terms, opts.level, type === 'write');
      if (q) { used.add(s.t); return q; }
    }
    return null;
  };
  for (const type of shuffle(slots)) { const q = take(type) || (type !== 'mc' && take('mc')) || take('tf'); if (q) { q.sk = 's' + hash(q.src.t); qs.push(q); } }
  return { qs, why: qs.length ? '' : 'No se han podido sacar preguntas de este texto.' };
}

/* ===================== 5. Corregir ===================== */
function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
export function checkWrite(given, q) {
  const g = norm(given).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return [q.ans, ...(q.alt || [])].some(a => { const x = norm(a).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); return g === x || (x.length >= 6 && lev(g, x) <= Math.floor(x.length / 7)); });
}
export function isRight(q, a) {
  if (a == null) return false;
  if (q.type === 'mc') return a === q.c;
  if (q.type === 'tf') return a === q.ans;
  if (q.type === 'write') return checkWrite(a, q);
  if (q.type === 'match') return q.pairs.every((p, i) => a[i] === p.term);
  return false;
}

/* ===================== 6. Leer un PDF con pdf.js ===================== */
export async function readPdf(pdfjs, data, onp, opts = {}) {
  const task = pdfjs.getDocument({ isEvalSupported: false, ...opts, data }), doc = await task.promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    let px = null, py = null;
    const items = tc.items.filter(i => 'str' in i).map(i => {
      const x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[3]) || i.height || 10;
      const gap = px !== null && (Math.abs(y - py) > h * 0.6 || x - px > h * 0.12);
      if (i.str) { px = x + (i.width || 0); py = y; }
      return { str: i.str, y, h, eol: i.hasEOL, gap };
    });
    pages.push({ p, items });
    onp && onp(p, doc.numPages);
  }
  try { await task.destroy(); } catch (e) { }
  return pages;
}
export function pdfPagesToSents(pages) {
  const lines = pagesToLines(pages), strict = linesToSentences(lines);
  if (strict.length >= Math.max(8, pages.length * 3)) return strict;
  return linesToSentences(lines, true); // apuntes tipo diapositivas: frases más cortas
}
// Calidad del texto de cada página: si casi no hay texto o es "basura" (fuentes sin mapa de caracteres), hace falta OCR.
export function pageStats(pages) {
  return pages.map(pg => {
    const t = pg.items.map(i => i.str).join(' ');
    const letters = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    const vowels = (norm(t).match(/[aeiou]/g) || []).length;
    const weird = (t.match(/[\uE000-\uF8FF\uFFFD\u0000-\u0008]/g) || []).length;
    const garbage = letters > 40 && (vowels / letters < 0.25 || weird / Math.max(1, t.length) > 0.1);
    return { p: pg.p, letters, garbage, needOcr: letters < 40 || garbage };
  });
}
// Convierte el texto reconocido por OCR al mismo formato que da pdf.js
export function ocrToPage(p, text) {
  return { p, items: text.split(/\n/).map((l, i) => ({ str: l.trim(), y: -i * 14, h: 12, eol: true, gap: false })) };
}
