/* Calculadora de autoevaluación CMMI. JS vainilla, sin dependencias. */
(function () {
  'use strict';

  var G = window.GUIA, E = window.EVIDENCIAS, C = window.Calculo;
  var KEY = 'cmmi-calculadora-v1';
  var REPO = 'https://github.com/Nell16/sistema-evaluaciones';
  var NIVEL_NOMBRES = C.NOMBRES;
  var P = G.preguntas;
  var POR_ID = {};
  P.forEach(function (q) { POR_ID[q.id] = q; });

  var PASOS = [
    { n: 1, corto: 'Proceso' }, { n: 2, corto: 'Evidencias' }, { n: 3, corto: 'Autoevaluación' },
    { n: 4, corto: 'Resultado' }, { n: 5, corto: 'Plan de mejora' }, { n: 6, corto: 'Informe' }
  ];

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function num(x) {
    if (x === null || x === undefined) return '—';
    var r = Math.round(x * 100) / 100;
    return String(r);
  }
  function hoy() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function link(u, texto) { return safeUrl(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(texto || u) + '</a>' : esc(texto || u || ''); }

  /* ---------- estado ---------- */
  function inicial() {
    return {
      v: 1, paso: 1,
      meta: { proceso: G.proceso.nombre, alcance: G.proceso.alcance, fuera: G.proceso.fuera, integrante1: '', integrante2: '', fecha: hoy() },
      respuestas: {},
      ediciones: {}, ocultos: {}, snaps: [],
      manuales: { fortalezas: [], brechas: [], acciones: [] }
    };
  }
  function normalizar(o) {
    var base = inicial();
    if (!o || typeof o !== 'object') return base;
    if (o.meta && typeof o.meta === 'object') Object.keys(base.meta).forEach(function (k) { if (typeof o.meta[k] === 'string') base.meta[k] = o.meta[k]; });
    if (o.respuestas && typeof o.respuestas === 'object') {
      Object.keys(o.respuestas).forEach(function (id) {
        if (!POR_ID[id]) return;
        var r = o.respuestas[id] || {};
        base.respuestas[id] = {
          valor: ['cumple', 'parcial', 'no', 'na'].indexOf(r.valor) >= 0 ? r.valor : '',
          texto: typeof r.texto === 'string' ? r.texto : '',
          enlace: typeof r.enlace === 'string' ? r.enlace : '',
          tipo: ['ejecucion', 'documento'].indexOf(r.tipo) >= 0 ? r.tipo : ''
        };
      });
    }
    if (o.ediciones && typeof o.ediciones === 'object') Object.keys(o.ediciones).forEach(function (k) { if (typeof o.ediciones[k] === 'string') base.ediciones[k] = o.ediciones[k]; });
    if (o.ocultos && typeof o.ocultos === 'object') Object.keys(o.ocultos).forEach(function (k) { if (o.ocultos[k]) base.ocultos[k] = true; });
    ['fortalezas', 'brechas', 'acciones'].forEach(function (t) {
      var a = o.manuales && o.manuales[t];
      if (Array.isArray(a)) base.manuales[t] = a.filter(function (x) { return x && typeof x.texto === 'string'; }).map(function (x, i) { return { id: String(x.id || ('m' + Date.now() + i)), texto: x.texto }; });
    });
    if (Array.isArray(o.snaps)) base.snaps = o.snaps.filter(function (s) { return s && typeof s.nombre === 'string' && s.respuestas && typeof s.respuestas === 'object'; }).slice(0, 40).map(function (s, i) {
      return { id: String(s.id || ('s' + i)), nombre: s.nombre.slice(0, 80), fecha: typeof s.fecha === 'string' ? s.fecha : '', respuestas: normalizar({ respuestas: s.respuestas }).respuestas };
    });
    var p = parseInt(o.paso, 10);
    base.paso = p >= 1 && p <= 6 ? p : 1;
    return base;
  }
  var state;
  try { state = normalizar(JSON.parse(localStorage.getItem(KEY))); } catch (e) { state = inicial(); }

  var guardadoTimer;
  function guardar() {
    var lbl = $('#guardado');
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      var d = new Date();
      if (lbl) lbl.textContent = 'Guardado ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
    } catch (e) {
      if (lbl) lbl.textContent = 'Sin almacenamiento local: descarga el JSON';
    }
  }
  function guardarPronto() { clearTimeout(guardadoTimer); guardadoTimer = setTimeout(guardar, 250); }

  var cache = null;
  function calc() { if (!cache) cache = C.calcular(P, state.respuestas); return cache; }
  function invalidar() { cache = null; }

  function toast(t) {
    var el = $('#toast'); el.textContent = t; el.classList.add('ver');
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('ver'); }, 3200);
  }

  /* ---------- datos reales asociados ---------- */
  var DATO_LABEL = {
    'github.prs_fusionados': 'PR fusionados',
    'github.fusionados_con_aprobacion_pct': 'PR fusionados con aprobación',
    'github.titulo_conforme_pct': 'PR con título conforme',
    'github.ci_main_exito_pct': 'Éxito de CI en main',
    'github.migraciones_versiones_unicas': 'Versiones de migración únicas',
    'clickup.con_fecha_limite_pct': 'Tareas de ClickUp con fecha límite',
    'github.gen_bfa_con_testing_ok_pct': 'PR GEN/BFA fusionados con testing-ok',
    'github.releases': 'Releases publicados',
    'github.fusionados_mas_400_lineas_pct': 'PR fusionados de más de 400 líneas',
    'github.docs_proceso': 'Documentos del proceso',
    'github.tareas_con_pr_duplicado_abierto': 'Tareas con más de un PR abierto',
    'github.horas_mediana_primera_revision': 'Mediana de horas hasta la primera revisión',
    'github.prs_cerrados_sin_fusion': 'PR cerrados sin fusionar',
    'clickup.muestra_comentarios': 'Muestra de comentarios en ClickUp'
  };
  var CLAVES_OBJ = { muestra: 'tareas en la muestra', con_comentarios: 'con comentarios', enlace_github: 'con enlace a GitHub', prorroga: 'con prórroga', bot: 'comentarios del bot', reasignada: 'reasignadas', bloqueo: 'con bloqueo' };
  function fmtDato(path, v) {
    if (v === undefined) return 'sin dato';
    if (typeof v === 'boolean') return v ? 'Sí' : 'No';
    if (typeof v === 'number') {
      if (/_pct$/.test(path)) return v + ' %';
      if (/horas/.test(path)) return v + ' h';
      return String(v);
    }
    if (Array.isArray(v)) return v.length + (v.length <= 6 ? ': ' + v.join(', ') : ' elementos');
    if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return (CLAVES_OBJ[k] || k) + ' ' + v[k]; }).join(' · ');
    return String(v);
  }
  function datoDe(q) {
    if (!q.dato) return null;
    var v = get(E, q.dato);
    return { path: q.dato, label: DATO_LABEL[q.dato] || q.dato, valor: v, texto: fmtDato(q.dato, v) };
  }

  /* ---------- componentes de UI ---------- */
  function stairMini(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
    return '<span class="stair" role="img" aria-label="Nivel ' + n + ' de 5">' + s + '</span>';
  }
  function cab(n, l1, l2, lede) {
    var t = (l1 + ' ' + l2).replace(/\.$/, '').split(' ');
    var pal = t.map(function (w, k) { return '<span><i style="animation-delay:' + (k * 22) + 'ms">' + esc(w) + '</i></span>'; }).join(' ');
    return '<header class="cab"><div class="cab-num" aria-hidden="true">' + ('0' + n) + '</div><p class="micro">Paso ' + n + ' de 6 · ' + esc(PASOS[n - 1].corto) + '</p>' +
      '<h2 class="titulo" id="titulo-paso" tabindex="-1">' + pal + '</h2><span class="regla"></span><p class="lede">' + lede + '</p></header>';
  }
  function navPie(n) {
    var ant = n > 1 ? '<button type="button" class="btn btn--ghost btn--sin" data-action="ir" data-paso="' + (n - 1) + '">&larr; ' + esc(PASOS[n - 2].corto) + '</button>' : '<span></span>';
    var sig = n < 6 ? '<button type="button" class="btn" data-action="ir" data-paso="' + (n + 1) + '">' + esc(PASOS[n].corto) + '</button>' : '<span></span>';
    return '<div class="navpie">' + ant + sig + '</div>';
  }
  function medidor(label, pct, alerta, txt) {
    var w = Math.max(0, Math.min(100, pct));
    return '<div class="medidor' + (alerta ? ' alerta' : '') + '"><span class="t">' + esc(label) + '</span><output>' + esc(txt != null ? txt : (pct + ' %')) + '</output><div class="barra-m" aria-hidden="true"><i style="width:' + w + '%"></i></div></div>';
  }
  function cifra(v, l, u) {
    var isN = typeof v === 'number', dec = isN && String(v).indexOf('.') >= 0 ? String(v).split('.')[1].length : 0;
    return '<div class="cifra"><b>' + (isN ? '<span data-count="' + v + '" data-dec="' + dec + '">' + v + '</span>' : esc(v)) + (u ? '<small>' + esc(u) + '</small>' : '') + '</b><span class="micro">' + esc(l) + '</span></div>';
  }
  function si(v) { return v ? '<span class="pill-ok">Sí</span>' : '<span class="pill-no">No</span>'; }
  function bloque(micro, titulo, contenido, links) {
    var ls = (links || []).map(function (l) { return '<li><a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a></li>'; }).join('');
    return '<details class="ev-bloque" open><summary><h3>' + esc(titulo) + '</h3><span class="micro">' + esc(micro) + '</span></summary><div class="ev-cuerpo">' + (ls ? '<ul class="links">' + ls + '</ul>' : '') + contenido + '</div></details>';
  }

  /* ---------- paso 1 ---------- */
  function vistaProceso() {
    var m = state.meta, c = G.contexto;
    var ctx = [['Enfoque', c.enfoque], ['Requisitos', c.requisitos], ['UML', c.uml], ['Pruebas', c.pruebas], ['Gestión', c.gestion]]
      .map(function (x) { return '<li><h3>' + esc(x[0]) + '</h3><p>' + esc(x[1]) + '</p></li>'; }).join('');
    return '<section class="paso" aria-labelledby="titulo-paso">' +
      cab(1, 'Delimita', 'el proceso.', 'Antes de medir, acota. Esta guía evalúa <strong>un solo proceso</strong> del proyecto y nada más: define dónde empieza, dónde termina y quién lo evalúa.') +
      '<div class="rejilla rejilla--2"><div>' +
      '<label class="campo"><span class="micro">Nombre del proceso</span><input type="text" data-f="proceso" value="' + esc(m.proceso) + '"></label>' +
      '<label class="campo"><span class="micro">Alcance</span><textarea data-f="alcance" rows="5">' + esc(m.alcance) + '</textarea></label>' +
      '<label class="campo"><span class="micro">Fuera de alcance</span><textarea data-f="fuera" rows="3">' + esc(m.fuera) + '</textarea></label>' +
      '<div class="dos"><label class="campo"><span class="micro">Integrante 1</span><input type="text" data-f="integrante1" autocomplete="off" value="' + esc(m.integrante1) + '"></label>' +
      '<label class="campo"><span class="micro">Integrante 2</span><input type="text" data-f="integrante2" autocomplete="off" value="' + esc(m.integrante2) + '"></label></div>' +
      '<label class="campo" style="max-width:260px"><span class="micro">Fecha de aplicación</span><input type="date" data-f="fecha" value="' + esc(m.fecha) + '"></label>' +
      '<button type="button" class="enlace micro" data-action="restaurar-guia">Restaurar texto original de la guía</button>' +
      '</div><div>' +
      '<h3 class="rotulo">Contexto del proyecto</h3><ol class="ctx">' + ctx + '</ol>' +
      '</div></div>' +
      '<h3 class="rotulo" style="margin-top:56px">Cómo se usa</h3>' +
      '<ol class="ruta"><li><b>01</b>Delimita el proceso y anota a la pareja.</li><li><b>02</b>Revisa las métricas reales del repositorio, ClickUp y Hilo.</li><li><b>03</b>Responde las ' + P.length + ' preguntas con una evidencia por respuesta.</li><li><b>04</b>Lee el nivel y qué bloquea el siguiente.</li><li><b>05</b>Ajusta fortalezas, brechas y acciones.</li><li><b>06</b>Descarga el informe.</li></ol>' +
      navPie(1) + '</section>';
  }

  /* ---------- paso 2 ---------- */
  function vistaEvidencias() {
    var g = E.github, c = E.clickup, h = E.hilo, rm = g.regla_main;
    var pr = '<div class="cifras">' + cifra(g.prs_total, 'PR en total') + cifra(g.prs_fusionados, 'Fusionados') + cifra(g.prs_abiertos, 'Abiertos') + cifra(g.prs_cerrados_sin_fusion, 'Cerrados sin fusión') +
      cifra(g.horas_mediana_primera_revision, 'Mediana hasta 1.ª revisión', 'h') + cifra(g.horas_p75_primera_revision, 'Percentil 75', 'h') + cifra(g.prs_con_cambios_pedidos, 'PR con cambios pedidos') + cifra(g.tareas_con_pr_duplicado_abierto, 'Tareas con PR duplicado') + '</div>' +
      medidor('Título conforme a la convención', g.titulo_conforme_pct) + medidor('Rama conforme a la convención', g.rama_conforme_pct) +
      medidor('Fusionados con aprobación de otra persona', g.fusionados_con_aprobacion_pct) +
      medidor('PR GEN/BFA fusionados con testing-ok (' + g.gen_bfa_fusionados + ' PR)', g.gen_bfa_con_testing_ok_pct, true) +
      medidor('Fusionados con más de 400 líneas', g.fusionados_mas_400_lineas_pct, true) + medidor('Fusionados con más de 700 líneas', g.fusionados_mas_700_lineas_pct, true);
    var ci = '<div class="cifras">' + cifra(g.ci_main_exito_pct, 'CI en main correcto', '%') + cifra(g.ci_main_ejecuciones, 'Ejecuciones de CI') + cifra(g.despliegue_main_exito_pct, 'Despliegue correcto', '%') + cifra(g.despliegue_ejecuciones, 'Ejecuciones de despliegue') + '</div>' +
      '<h4 class="micro sub">Jobs del flujo</h4><ul class="lista-mono">' + g.ci_jobs.map(function (j) { return '<li>' + esc(j) + '</li>'; }).join('') + '</ul>';
    var regla = '<dl class="defs">' +
      '<dt>Regla activa sobre main</dt><dd>' + si(rm.activa) + '</dd><dt>Excepciones (bypass)</dt><dd>' + rm.bypass + '</dd>' +
      '<dt>Reglas aplicadas</dt><dd>' + esc(rm.reglas.join(' · ')) + '</dd><dt>Aprobaciones requeridas</dt><dd>' + rm.aprobaciones_requeridas + '</dd>' +
      '<dt>Revisión de CODEOWNERS</dt><dd>' + si(rm.revision_codeowners) + '</dd><dt>Descarta aprobaciones obsoletas</dt><dd>' + si(rm.descartar_aprobaciones_obsoletas) + '</dd>' +
      '<dt>Conversaciones resueltas</dt><dd>' + si(rm.conversaciones_resueltas) + '</dd><dt>Checks requeridos</dt><dd>' + esc(rm.checks_requeridos.join(', ')) + '</dd>' +
      '<dt>Rama al día con main</dt><dd>' + si(rm.rama_al_dia) + '</dd>' +
      '<dt>Método de fusión</dt><dd>' + esc(Object.keys(g.metodos_fusion).filter(function (k) { return g.metodos_fusion[k]; }).join(', ')) + '</dd>' +
      '<dt>Releases</dt><dd>' + esc(g.releases.join(', ')) + '</dd></dl>';
    var mig = '<div class="fila" style="margin-bottom:16px"><span class="pill-ok">Versiones únicas: ' + (g.migraciones_versiones_unicas ? 'sí' : 'no') + '</span><span class="pill-ok">Crecientes: ' + (g.migraciones_crecientes ? 'sí' : 'no') + '</span></div>' +
      '<ul class="lista-mono">' + g.migraciones_main.map(function (f) {
        var m = /^(V\d+)__(.+)\.sql$/.exec(f);
        return '<li>' + (m ? '<span class="v">' + esc(m[1]) + '</span>  ' + esc(m[2].replace(/_/g, ' ')) : esc(f)) + '</li>';
      }).join('') + '</ul>' +
      '<h4 class="micro sub">Choques detectados en revisión, antes de integrar</h4><ul class="lista-mono">' + g.colisiones_detectadas_en_revision.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    var maxE = Math.max.apply(null, Object.keys(c.por_estado).map(function (k) { return c.por_estado[k]; }));
    var maxQ = Math.max.apply(null, Object.keys(c.por_equipo).map(function (k) { return c.por_equipo[k]; }));
    var mc = c.muestra_comentarios;
    var cu = '<div class="cifras">' + cifra(c.tareas_sprint03, 'Tareas del sprint 03') + cifra(c.tareas_automaticas_bot, 'Creadas por el bot') + cifra(c.con_dependencias, 'Con dependencias') + cifra(c.con_fecha_limite_pct, 'Con fecha límite', '%') + '</div>' +
      '<h4 class="micro sub">Por estado</h4>' + Object.keys(c.por_estado).map(function (k) { return medidor(k, c.por_estado[k] / maxE * 100, k === 'blocked', String(c.por_estado[k])); }).join('') +
      '<h4 class="micro sub">Por equipo</h4>' + Object.keys(c.por_equipo).map(function (k) { return medidor(k, c.por_equipo[k] / maxQ * 100, false, String(c.por_equipo[k])); }).join('') +
      '<h4 class="micro sub">Muestra de comentarios</h4><dl class="defs">' + Object.keys(mc).map(function (k) { return '<dt>' + esc(CLAVES_OBJ[k] || k) + '</dt><dd>' + mc[k] + '</dd>'; }).join('') + '</dl>';
    var hi = '<dl class="defs"><dt>Reglas de formato verificadas</dt><dd style="text-align:right;max-width:60ch;font-family:var(--body);font-size:14px">' + esc(h.reglas_formato) + '</dd><dt>Revisión previa</dt><dd style="font-family:var(--body);font-size:14px">' + esc(h.revision_previa) + '</dd></dl>';

    return '<section class="paso" aria-labelledby="titulo-paso">' +
      cab(2, 'Evidencias del', 'proyecto', 'Consulta las últimas ejecuciones de integración y contrasta tus respuestas con las evidencias del sprint.') +
      '<actividad-ci></actividad-ci><estado-clickup></estado-clickup><h3 class="rotulo">Corte del sprint · ' + esc(E.generado) + '</h3>' +
      bloque('Fuente / GitHub', 'Pull requests', pr, [['Repositorio', REPO], ['PR fusionados', REPO + '/pulls?q=is%3Apr+is%3Amerged'], ['Con testing-ok', REPO + '/pulls?q=is%3Apr+label%3Atesting-ok']]) +
      bloque('Fuente / GitHub Actions', 'CI y despliegue', ci, [['Flujo de CI', REPO + '/actions/workflows/ci.yml']]) +
      bloque('Fuente / Reglas del repositorio', 'Regla de main', regla, [['Reglas activas', REPO + '/rules'], ['Releases', REPO + '/releases']]) +
      bloque('Fuente / Base de datos', 'Migraciones', mig, [['Carpeta de migraciones', REPO + '/tree/main/database/migrations']]) +
      bloque('Fuente / ClickUp', 'Seguimiento', cu, [['Documentos del proceso', REPO + '/tree/main/docs/equipos'], ['ClickUp', 'https://app.clickup.com']]) +
      bloque('Fuente / Hilo', 'Revisión previa', hi, []) +
      navPie(2) + '</section>';
  }

  /* ---------- utilidades de interfaz ---------- */
  var REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function fmtN(x, dec) { return (+x).toFixed(dec || 0); }
  function num2(x) { return x === null || x === undefined ? '—' : (+x).toFixed(2); }
  function contar(el, to, dec, dur) {
    if (!el) return;
    dec = dec || 0;
    var from = typeof el._v === 'number' ? el._v : 0;
    el._v = to;
    var tok = (el._tok = (el._tok || 0) + 1);
    if (REDUCE || from === to) { el.textContent = fmtN(to, dec); return; }
    var t0 = performance.now(); dur = dur || 800;
    (function paso(t) {
      if (el._tok !== tok) return;
      var p = Math.min(1, (t - t0) / dur); p = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtN(from + (to - from) * p, dec);
      if (p < 1) requestAnimationFrame(paso); else el.textContent = fmtN(to, dec);
    })(t0);
  }
  function animarContadores(ctx) {
    $$('[data-count]', ctx).forEach(function (el) { el._v = 0; contar(el, +el.getAttribute('data-count'), +el.getAttribute('data-dec') || 0, 1000); });
  }
  var STOPS = [[0, [26, 26, 26]], [0.5, [92, 15, 31]], [0.75, [158, 27, 50]], [1, [247, 245, 242]]];
  function colorCelda(s) {
    var i = 0; while (i < STOPS.length - 2 && s > STOPS[i + 1][0]) i++;
    var a = STOPS[i], b = STOPS[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])));
    var c = a[1].map(function (v, k) { return Math.round(v + (b[1][k] - v) * t); });
    var lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
    return { bg: 'rgb(' + c.join(',') + ')', fg: lum > 0.42 ? '#0a0a0a' : '#ffffff' };
  }

  var ui = { guiada: true, filtro: { crit: false, sinResp: false, sinEv: false, difiere: false, area: '', nivel: '', q: '' }, actual: null, abiertos: {}, cmp: { a: '', b: 'actual' }, scrollA: false };
  var VALORES = [['cumple', 'Cumple'], ['parcial', 'Parcial'], ['no', 'No'], ['na', 'No aplica']];
  var VAL_TXT = { cumple: 'Cumple', parcial: 'Parcial', no: 'No', na: 'No aplica', '': 'Sin responder' };
  var MOTIVO_TXT = { sin_evidencia: 'cumple sin evidencia', solo_documento: 'evidencia solo de documento', sin_tipo: 'falta indicar si la evidencia es de ejecución o documento', sin_responder: 'sin responder' };
  function estadoTxt(ef) {
    if (ef.motivo === 'sin_responder') return 'Sin responder';
    if (ef.na) return 'No aplica: queda fuera del cálculo';
    var t = ef.nominal === 'cumple' && ef.valor === 1 ? 'Cumple con evidencia de ejecución' : ef.nominal === 'cumple' ? 'Cumple, pero cuenta como parcial' : ef.nominal === 'parcial' ? 'Parcial' : 'No cumple';
    return t + (ef.motivo ? ' (' + MOTIVO_TXT[ef.motivo] + ')' : '');
  }
  function respuesta(id) { return state.respuestas[id] || (state.respuestas[id] = { valor: '', texto: '', enlace: '', tipo: '' }); }
  function clonarResp() { return JSON.parse(JSON.stringify(state.respuestas)); }
  function difiere(q) { var r = state.respuestas[q.id]; return !!(r && r.valor && r.valor !== q.sugerencia); }

  /* proyección: nivel si se completa la evidencia de ejecución de lo ya marcado como cumple */
  function proyectado() {
    var cl = clonarResp();
    Object.keys(cl).forEach(function (id) {
      var r = cl[id];
      if (r.valor === 'cumple') { if (!C.tieneEvidencia(r)) r.texto = 'proyección'; r.tipo = 'ejecucion'; }
    });
    return C.calcular(P, cl).nivel;
  }

  /* simulador «¿y si...?» */
  function simTxt(id, valor) {
    var antes = calc(), cl = clonarResp(), q = POR_ID[id];
    cl[id] = cl[id] || { valor: '', texto: '', enlace: '', tipo: '' };
    cl[id].valor = valor;
    var des = C.calcular(P, cl), ef = des.efectivos[id], n = q.nivel;
    var t = 'Si marcas «' + VAL_TXT[valor] + '» en ' + id + ': nivel ' + antes.nivel + (antes.nivel === des.nivel ? ' (sin cambio)' : ' → ' + des.nivel) +
      ' · puntuación N' + n + ' ' + num2(antes.detalle[n].score) + ' → ' + num2(des.detalle[n].score);
    if (valor === 'cumple' && ef.motivo) t += ' · aviso: ' + MOTIVO_TXT[ef.motivo] + ', cuenta ' + num(ef.valor);
    return { txt: t, sube: des.nivel > antes.nivel, baja: des.nivel < antes.nivel };
  }
  function mostrarSim(id, valor) {
    var s = simTxt(id, valor), el = $('[data-sim="' + id + '"]'), p = $('#p-sim');
    if (el) el.textContent = s.txt;
    if (p) p.innerHTML = '<b>' + esc(id) + '</b> ' + esc(s.txt.replace(/^Si marcas /, 'Si marcas ').replace(' en ' + id + ':', ':')) + (s.sube ? ' <span class="sube">Sube de nivel.</span>' : s.baja ? ' <span class="sube">Baja de nivel.</span>' : '');
  }
  function limpiarSim(id) {
    var el = $('[data-sim="' + id + '"]'), p = $('#p-sim');
    if (el) el.textContent = '';
    if (p) p.textContent = 'Pasa el cursor o enfoca una opción de respuesta para ver cómo cambiaría el nivel antes de confirmarla.';
  }

  /* camino al siguiente nivel, calculado con calculo.js */
  function accionTxt(q, ef) {
    var o = q.observable;
    if (ef.motivo === 'sin_responder') return q.id + ': responder y respaldar con evidencia de ejecución. ' + o;
    if (ef.motivo === 'sin_evidencia') return q.id + ': añadir evidencia (texto o enlace). ' + o;
    if (ef.motivo === 'solo_documento' || ef.motivo === 'sin_tipo') return q.id + ': demostrar con ejecución real, no solo con documentos. ' + o;
    if (ef.nominal === 'parcial') return q.id + ': completar hasta cumplir y evidenciarlo. ' + o;
    return q.id + ': lograr que se cumpla y evidenciarlo. ' + o;
  }
  function camino() {
    var res = calc();
    if (!res.bloqueo) return { N: null, pasos: [], alcanza: true };
    var N = res.bloqueo.siguiente, r2 = clonarResp(), pasos = [], cur = res;
    function subir(id) {
      var r = r2[id] || (r2[id] = { valor: '', texto: '', enlace: '', tipo: '' });
      r.valor = 'cumple'; r.tipo = 'ejecucion';
      if (!C.tieneEvidencia(r)) r.texto = 'simulado';
    }
    function paso(q, tipo) {
      var prev = cur, ef = prev.efectivos[q.id];
      subir(q.id); cur = C.calcular(P, r2);
      var d = cur.detalle[N].score - prev.detalle[N].score, ef2 = [];
      if (N >= 2 && d > 0.0001) ef2.push('puntuación N' + N + ' ' + num2(prev.detalle[N].score) + ' → ' + num2(cur.detalle[N].score));
      if (tipo === 'critica') ef2.unshift('desbloquea la crítica');
      if (cur.nivel >= N && prev.nivel < N) ef2.push('con este paso se alcanza el nivel ' + N);
      pasos.push({ id: q.id, tipo: tipo, accion: accionTxt(q, ef), efecto: ef2.join(' · ') || 'suma al nivel ' + N });
    }
    res.bloqueo.motivos.filter(function (m) { return m.tipo === 'critica'; }).forEach(function (m) { paso(POR_ID[m.id], 'critica'); });
    var guarda = 0;
    while (cur.nivel < N && guarda++ < 30) {
      var cands = P.filter(function (q) { var e = cur.efectivos[q.id]; return q.nivel === N && !e.na && e.valor < 1; });
      if (!cands.length) break;
      cands.sort(function (a, b) {
        function coste(q) { var e = cur.efectivos[q.id]; return (e.motivo && e.motivo !== 'sin_responder' ? 1 : e.nominal === 'parcial' ? 2 : 3) / (1 - e.valor); }
        return coste(a) - coste(b) || (b.critica - a.critica);
      });
      paso(cands[0], 'puntuacion');
    }
    return { N: N, pasos: pasos, alcanza: cur.nivel >= N };
  }

  /* mapa de calor área x nivel */
  function mapaHTML() {
    var h = '<div class="mapa-g" role="group" aria-label="Mapa de calor de puntuación por área y nivel"><span></span>';
    for (var n = 1; n <= 5; n++) h += '<span class="h">N' + n + '</span>';
    Object.keys(G.areas).forEach(function (a) {
      h += '<span class="area">' + a + '<small>' + esc(G.areas[a]) + '</small></span>';
      for (var n = 1; n <= 5; n++) {
        var cnt = P.filter(function (q) { return q.area === a && q.nivel === n; }).length;
        h += cnt ? '<button type="button" class="celda" data-action="celda" data-area="' + a + '" data-nivel="' + n + '" aria-pressed="false"><b></b><small></small></button>'
          : '<button type="button" class="celda" disabled aria-label="' + a + ' nivel ' + n + ': sin preguntas"><small>·</small></button>';
      }
    });
    return h + '</div>';
  }
  function pintarMapa() {
    var res = calc();
    $$('.celda[data-area]').forEach(function (c) {
      var a = c.getAttribute('data-area'), n = +c.getAttribute('data-nivel');
      var its = P.filter(function (q) { return q.area === a && q.nivel === n; }), ap = 0, pts = 0, rs = 0;
      its.forEach(function (q) { var ef = res.efectivos[q.id]; if (!ef.na) { ap++; pts += ef.valor; } if (ef.motivo !== 'sin_responder') rs++; });
      var sc = ap ? pts / ap : null, col = colorCelda(sc === null ? 0 : sc);
      c.style.background = col.bg; c.style.color = col.fg;
      c.firstChild.textContent = sc === null ? '—' : sc.toFixed(2);
      c.lastChild.textContent = rs + '/' + its.length;
      c.setAttribute('aria-label', a + ' nivel ' + n + ': puntuación ' + (sc === null ? 'sin datos' : sc.toFixed(2)) + ', ' + rs + ' de ' + its.length + ' respondidas. Filtrar.');
      c.setAttribute('aria-pressed', ui.filtro.area === a && ui.filtro.nivel === String(n) ? 'true' : 'false');
    });
  }

  /* ---------- paso 3 ---------- */
  function filaPregunta(q) {
    var r = state.respuestas[q.id] || {}, d = datoDe(q);
    var radios = VALORES.map(function (v, i) {
      return '<label><input type="radio" name="r-' + q.id + '" value="' + v[0] + '" data-q="' + q.id + '" data-k="valor"' + (r.valor === v[0] ? ' checked' : '') + '><span><kbd>' + (i + 1) + '</kbd>' + v[1] + '</span></label>';
    }).join('');
    var tipo = [['ejecucion', 'Ejecución'], ['documento', 'Documento']].map(function (v) {
      return '<label><input type="radio" name="t-' + q.id + '" value="' + v[0] + '" data-q="' + q.id + '" data-k="tipo"' + (r.tipo === v[0] ? ' checked' : '') + '><span>' + v[1] + '</span></label>';
    }).join('');
    var sug = VAL_TXT[q.sugerencia];
    return '<article class="q fila-in" id="q-' + q.id + '" data-id="' + q.id + '" tabindex="-1" aria-label="Pregunta ' + q.id + '">' +
      '<div class="q-top"><span class="q-id">' + esc(q.id) + '</span><span class="tag" title="' + esc(G.areas[q.area]) + '">' + esc(q.area) + '</span>' + (q.critica ? '<span class="tag tag--crit">Crítica</span>' : '') +
      '<span class="tag tag--dif" data-dif="' + q.id + '" hidden>Difiere de la sugerencia</span><span class="q-estado" data-estado="' + q.id + '"></span></div>' +
      '<h4 class="q-texto">' + esc(q.texto) + '</h4>' +
      '<p class="criterio"><strong>Qué observar</strong> ' + esc(q.observable) + '</p>' +
      (d ? '<div class="dato"><strong>' + esc(d.texto) + '</strong><span>' + esc(d.label) + '</span></div>' : '') +
      '<div class="resp"><fieldset><legend class="sr">Respuesta a ' + q.id + '</legend><div class="seg">' + radios + '</div></fieldset>' +
      '<button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="sugerencia" data-id="' + q.id + '">Usar sugerencia: ' + esc(sug) + '</button></div>' +
      '<p class="sim" data-sim="' + q.id + '" aria-live="polite"></p>' +
      '<details class="q-det" data-det="' + q.id + '"><summary><span>Evidencia y detalles</span><span data-evmark="' + q.id + '"></span></summary><div class="q-cuerpo">' +
      '<dl class="q-meta"><div><dt>Evidencia esperada</dt><dd>' + esc(q.evidencia_esperada) + '</dd></div></dl>' +
      '<div class="evid"><label class="campo"><span class="micro">Evidencia (texto)</span><textarea data-q="' + q.id + '" data-k="texto" rows="2" placeholder="Qué se observó, dónde y cuándo.">' + esc(r.texto || '') + '</textarea></label>' +
      '<label class="campo"><span class="micro">Enlace a la evidencia</span><input type="url" inputmode="url" data-q="' + q.id + '" data-k="enlace" placeholder="https://" value="' + esc(r.enlace || '') + '"></label>' +
      '<fieldset class="tipo"><legend>Tipo de evidencia</legend><div class="seg">' + tipo + '</div></fieldset></div>' +
      '<p class="micro">Sugerencia basada en datos: ' + esc(sug) + (q.enlace ? ' · <a href="' + esc(q.enlace) + '" target="_blank" rel="noopener">fuente</a>' : '') + '</p>' +
      '</div></details></article>';
  }
  function pasa(q, res) {
    var f = ui.filtro, ef = res.efectivos[q.id], r = state.respuestas[q.id] || {};
    if (f.crit && !q.critica) return false;
    if (f.sinResp && ef.motivo !== 'sin_responder') return false;
    if (f.sinEv && !(r.valor && r.valor !== 'na' && !C.tieneEvidencia(r))) return false;
    if (f.difiere && !difiere(q)) return false;
    if (f.area && q.area !== f.area) return false;
    if (f.nivel && String(q.nivel) !== f.nivel) return false;
    if (f.q) {
      var t = (q.id + ' ' + q.texto + ' ' + q.observable + ' ' + q.evidencia_esperada + ' ' + q.area + ' ' + (r.texto || '')).toLowerCase();
      if (t.indexOf(f.q.toLowerCase()) < 0) return false;
    }
    return true;
  }
  function vistaGuia() {
    var areas = Object.keys(G.areas).map(function (a) { return '<option value="' + a + '">' + a + ' · ' + esc(G.areas[a]) + '</option>'; }).join('');
    var nvs = G.niveles.map(function (n) { return '<option value="' + n.n + '">Nivel ' + n.n + '</option>'; }).join('');
    return '<section class="paso" aria-labelledby="titulo-paso">' +
      cab(3, 'Responde', 'con pruebas.', 'Un clic por respuesta. «Cumple» exige evidencia de <strong>ejecución</strong>: sin ella, o solo con documentos, cuenta como parcial.') +
      '<details class="det herramientas"><summary>Buscar y filtrar preguntas</summary>' +
      '<div class="filtros no-print" role="search" aria-label="Filtros de la guía">' +
      '<label class="sr" for="f-q">Buscar en las preguntas</label><input type="search" id="f-q" placeholder="Buscar pregunta, área o evidencia" autocomplete="off">' +
      '<button type="button" class="chip" data-action="chip" data-filtro="crit" aria-pressed="false">Críticas</button>' +
      '<button type="button" class="chip" data-action="chip" data-filtro="sinResp" aria-pressed="false">Sin responder</button>' +
      '<button type="button" class="chip" data-action="chip" data-filtro="sinEv" aria-pressed="false">Sin evidencia</button>' +
      '<button type="button" class="chip" data-action="chip" data-filtro="difiere" aria-pressed="false">Difieren de la sugerencia</button>' +
      '<label class="sr" for="f-area">Filtrar por área</label><select id="f-area"><option value="">Todas las áreas</option>' + areas + '</select>' +
      '<label class="sr" for="f-nivel">Filtrar por nivel</label><select id="f-nivel"><option value="">Todos los niveles</option>' + nvs + '</select>' +
      '<button type="button" class="enlace micro" data-action="limpiar-filtros">Limpiar</button><span class="micro" id="f-count" role="status"></span></div>' +
      '</details><div id="recorrido" class="recorrido"></div><div id="lista-q"></div>' +
      '<details class="det mapa" style="margin-top:0"><summary><h3>Mapa de calor</h3><span class="micro">Clic en una celda para filtrar</span></summary>' + mapaHTML() + '</details>' +
      '<p class="atajos no-print"><span><kbd>1</kbd> Cumple</span><span><kbd>2</kbd> Parcial</span><span><kbd>3</kbd> No</span><span><kbd>4</kbd> No aplica</span><span><kbd>J</kbd><kbd>K</kbd> moverse</span><span><kbd>E</kbd> evidencia</span><button type="button" class="enlace micro" data-action="ayuda">Ver ayuda <kbd>?</kbd></button></p>' +
      navPie(3) + '</section>';
  }
  function sincronizarFiltros() {
    var f = ui.filtro;
    $$('[data-filtro]').forEach(function (c) { c.setAttribute('aria-pressed', f[c.getAttribute('data-filtro')] ? 'true' : 'false'); });
    var a = $('#f-area'), n = $('#f-nivel'), q = $('#f-q');
    if (a) a.value = f.area; if (n) n.value = f.nivel; if (q && q.value !== f.q) q.value = f.q;
  }
  function pintarLista() {
    var cont = $('#lista-q'); if (!cont) return;
    var res = calc(), html = '';
    var visibles = P.filter(function (q) { return pasa(q, res); });
    var indice = visibles.findIndex(function (q) { return q.id === ui.actual; });
    if (indice < 0) indice = 0;
    if (ui.guiada && visibles.length) ui.actual = visibles[indice].id;
    $('#recorrido').innerHTML = '<div><span class="micro">' + (ui.guiada && visibles.length ? 'Pregunta ' + (indice + 1) + ' de ' + visibles.length : visibles.length + ' preguntas') + '</span>' +
      '<button type="button" class="enlace micro" data-action="modo-guia">' + (ui.guiada ? 'Ver lista completa' : 'Una por vez') + '</button></div>' +
      (ui.guiada && visibles.length ? '<div><button class="chip" data-action="anterior-q"' + (indice === 0 ? ' disabled' : '') + '>Anterior</button>' +
      (indice + 1 < visibles.length ? '<button class="chip" data-action="siguiente-q">Siguiente</button>' : '<button class="chip" data-action="ir" data-paso="4">Ver resultado</button>') + '</div>' : '');
    var mostradas = ui.guiada ? visibles.slice(indice, indice + 1) : visibles;
    G.niveles.forEach(function (nv) {
      var qs = mostradas.filter(function (q) { return q.nivel === nv.n; });
      if (!qs.length) return;
      html += '<section class="nivel" aria-labelledby="nv-' + nv.n + '"><div class="nivel-cab"><span class="nivel-n" aria-hidden="true">' + nv.n + '</span><h3 id="nv-' + nv.n + '">Nivel ' + nv.n + ' / ' + esc(nv.nombre) + '</h3>' +
        '<div class="nivel-score"><span class="micro" data-nv-txt="' + nv.n + '"></span><div class="barra-m" aria-hidden="true"><i data-nv-bar="' + nv.n + '"></i>' + (nv.n >= 2 ? '<u style="left:75%"></u>' : '') + '</div></div></div>' +
        qs.map(filaPregunta).join('') + '</section>';
    });
    cont.innerHTML = html || '<p class="vacio">Ninguna pregunta coincide con los filtros.</p>';
    $$('.q', cont).forEach(function (e, i) { e.style.setProperty('--i', Math.min(i, 8)); });
    $$('details.q-det', cont).forEach(function (d) { if (ui.abiertos[d.getAttribute('data-det')]) d.open = true; });
    var c = $('#f-count'); if (c) c.textContent = visibles.length + ' de ' + P.length + ' preguntas';
    if (ui.actual && !$('#q-' + ui.actual, cont)) ui.actual = null;
    marcarActual(ui.scrollA); ui.scrollA = false;
    actualizarEstados(); actualizarNiveles();
  }
  function marcarActual(scroll) {
    $$('.q.actual').forEach(function (e) { e.classList.remove('actual'); });
    if (!ui.actual) return;
    var el = $('#q-' + ui.actual); if (!el) return;
    el.classList.add('actual');
    if (scroll) { el.scrollIntoView({ block: 'center', behavior: REDUCE ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); }
  }
  function actualizarEstados() {
    var res = calc();
    $$('[data-estado]').forEach(function (el) {
      var id = el.getAttribute('data-estado'), ef = res.efectivos[id];
      el.innerHTML = '<b>Cuenta ' + (ef.valor === null ? '—' : num(ef.valor)) + '</b> · ' + esc(estadoTxt(ef));
      el.classList.toggle('aviso', ef.nominal === 'cumple' && !!ef.motivo);
    });
    $$('[data-dif]').forEach(function (el) { el.hidden = !difiere(POR_ID[el.getAttribute('data-dif')]); });
    $$('[data-evmark]').forEach(function (el) {
      var r = state.respuestas[el.getAttribute('data-evmark')] || {};
      el.textContent = C.tieneEvidencia(r) ? 'Con evidencia' : 'Sin evidencia';
    });
  }
  function actualizarNiveles() {
    var res = calc();
    for (var n = 1; n <= 5; n++) {
      var d = res.detalle[n], t = $('[data-nv-txt="' + n + '"]'), b = $('[data-nv-bar="' + n + '"]');
      if (t) t.textContent = 'Puntuación ' + num2(d.score) + (n >= 2 ? ' · exige 0.75' : ' · solo críticas') + ' · críticas ' + d.criticas.filter(function (c) { return c.ok; }).length + '/' + d.criticas.length;
      if (b) b.style.width = Math.round((d.score || 0) * 100) + '%';
    }
  }

  /* ---------- panel en vivo ---------- */
  var PREV = { nivel: null };
  function peldanos() { var s = ''; for (var i = 0; i < 5; i++) s += '<i style="--k:' + i + '"></i>'; return s; }
  function initPanel() {
    var pn = '';
    for (var n = 1; n <= 5; n++) pn += '<div class="pn" data-pn="' + n + '"><span>N' + n + '</span><span class="b"><i></i>' + (n >= 2 ? '<u></u>' : '') + '</span><output data-pnv="' + n + '">0.00</output></div>';
    $('#panel').innerHTML =
      '<button type="button" class="panel-asa" id="panel-asa" data-action="panel" aria-expanded="false" aria-controls="panel-cuerpo"><span class="stair" data-stair>' + peldanos() + '</span><span>Nivel <span class="pa-n" data-pc="nivel-m">0</span></span><span class="pa-g" data-pc="resumen-m"></span><span class="sr">Mostrar u ocultar estadísticas</span></button>' +
      '<div class="panel-cuerpo" id="panel-cuerpo">' +
      '<div class="p-sec p-nivel" id="p-nivel"><div><h3>Nivel alcanzado</h3><div class="p-num" data-pc="nivel">0</div></div><div><div class="p-nom" data-pc="nombre">Incompleto</div><div class="stair" data-stair role="img" aria-label="Escalera de nivel">' + peldanos() + '</div></div>' +
      '<p class="p-proy" style="grid-column:1/-1">Proyectado: nivel <b data-pc="proy">0</b> si completas la evidencia de ejecución de lo que ya marcaste como cumple.</p></div>' +
      '<div class="p-sec"><h3>Progreso</h3><div class="p-fila"><span><b data-pc="resp">0</b> de ' + P.length + ' respondidas</span><span data-pc="pct">0 %</span></div><div class="p-prog"><i data-pc="progbar"></i></div></div>' +
      '<div class="p-sec"><h3>Puntuación por nivel · marca en 0.75</h3>' + pn + '</div>' +
      '<div class="p-sec"><div class="p-stats"><div class="p-stat"><b data-pc="crit">0/0</b><span>Críticas cumplidas</span></div><div class="p-stat"><b data-pc="evfalta">0</b><span>Evidencias por completar</span></div><div class="p-stat"><b data-pc="sinr">0</b><span>Sin responder</span></div></div></div>' +
      '<div class="p-sec"><h3 data-pc="faltatitulo">Para el siguiente nivel</h3><ul class="p-falta" data-pc="falta"></ul></div>' +
      '<div class="p-sec"><h3>¿Y si…?</h3><p class="p-sim" id="p-sim" aria-live="polite">Pasa el cursor o enfoca una opción de respuesta para ver cómo cambiaría el nivel antes de confirmarla.</p></div>' +
      '<div class="p-sec p-acc"><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="snap-rapida">Guardar instantánea</button><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="ayuda">Atajos</button></div></div>';
  }
  function actualizarPanel() {
    var res = calc(), pan = $('#panel'); if (!pan) return;
    function set(k, v) { $$('[data-pc="' + k + '"]', pan).forEach(function (e) { e.textContent = v; }); }
    $$('[data-pc="nivel"],[data-pc="nivel-m"]', pan).forEach(function (el) { contar(el, res.nivel, 0, 700); });
    if (PREV.nivel !== null && PREV.nivel !== res.nivel) { var pl = $('#p-nivel'); pl.classList.remove('pulso'); void pl.offsetWidth; pl.classList.add('pulso'); }
    PREV.nivel = res.nivel;
    set('nombre', res.nombre);
    $$('[data-stair]', pan).forEach(function (st) {
      if (st.getAttribute('role')) st.setAttribute('aria-label', 'Nivel ' + res.nivel + ' de 5');
      $$('i', st).forEach(function (i, k) { i.classList.toggle('on', k < res.nivel); });
    });
    var proy = proyectado();
    set('proy', proy);
    var pct = Math.round(res.respondidas / res.total * 100);
    contar($('[data-pc="resp"]', pan), res.respondidas, 0, 500);
    set('pct', pct + ' %');
    $('[data-pc="progbar"]', pan).style.width = pct + '%';
    $('#progreso-barra').style.width = pct + '%';
    set('resumen-m', res.respondidas + '/' + res.total + ' · proyectado ' + proy);
    for (var n = 1; n <= 5; n++) {
      var d = res.detalle[n], row = $('[data-pn="' + n + '"]', pan);
      var salida = $('[data-pnv="' + n + '"]', pan);
      contar(salida, d.score || 0, 2, d.score === null ? 1 : 600);
      if (d.score === null) { salida._tok++; salida.textContent = '—'; }
      $('.b i', row).style.width = Math.round((d.score || 0) * 100) + '%';
      row.classList.toggle('bajo', n >= 2 && !d.scoreOk);
    }
    var crit = 0, critOk = 0, evf = 0;
    P.forEach(function (q) {
      var ef = res.efectivos[q.id];
      if (q.critica) { crit++; if (ef.valor === 1) critOk++; }
      if (ef.motivo && ef.motivo !== 'sin_responder') evf++;
    });
    set('crit', critOk + '/' + crit); set('evfalta', evf); set('sinr', res.sinResponder.length);
    var items = [];
    if (!res.bloqueo) { set('faltatitulo', 'Siguiente nivel'); items.push('<li>Nivel máximo alcanzado.</li>'); }
    else {
      set('faltatitulo', 'Para el nivel ' + res.bloqueo.siguiente);
      var ms = res.bloqueo.motivos;
      ms.slice(0, 5).forEach(function (m) {
        if (m.tipo === 'critica') items.push('<li><button type="button" data-action="ir-pregunta" data-id="' + m.id + '">' + m.id + '</button> ' + esc(estadoTxt(res.efectivos[m.id])) + '</li>');
        else items.push('<li>Puntuación N' + res.bloqueo.siguiente + ': ' + num2(m.score) + ' de 0.75, faltan ' + num(m.falta) + ' puntos</li>');
      });
      if (ms.length > 5) items.push('<li>y ' + (ms.length - 5) + ' más</li>');
      items.push('<li><button type="button" data-action="ir" data-paso="4">Ver camino completo</button></li>');
    }
    $('[data-pc="falta"]', pan).innerHTML = items.join('');
  }
  function actualizarTodo() {
    invalidar();
    actualizarPanel(); actualizarEstados(); actualizarNiveles(); pintarMapa();
  }
  /* ---------- paso 4 ---------- */
  function justificacion(res) {
    var logra = [], bloquea = [];
    if (res.nivel === 0) {
      logra.push('No se alcanza el nivel 1 todavía: el nivel inicial exige que sus preguntas críticas estén en «Cumple» con evidencia.');
    }
    for (var n = 1; n <= res.nivel; n++) {
      var d = res.detalle[n], ids = d.criticas.map(function (c) { return c.id; }).join(', ');
      if (n === 1) logra.push('Nivel 1 (Inicial): las críticas ' + ids + ' están en «Cumple» con evidencia de ejecución.');
      else logra.push('Nivel ' + n + ' (' + d.nombre + '): las críticas ' + ids + ' están en «Cumple» con evidencia de ejecución y la puntuación es ' + num(d.score) + ', igual o superior a 0.75.');
    }
    if (res.bloqueo) {
      res.bloqueo.motivos.forEach(function (m) {
        if (m.tipo === 'critica') {
          var q = POR_ID[m.id];
          bloquea.push('<b>' + esc(m.id) + '</b> (crítica): ' + esc(q.texto) + ' Estado: ' + esc(estadoTxt(res.efectivos[m.id])) + '.');
        } else {
          bloquea.push('<b>Puntuación del nivel ' + res.bloqueo.siguiente + '</b>: es ' + num(m.score) + ' y se exige 0.75; faltan ' + num(m.falta) + ' puntos. Un «parcial» que pasa a «cumple» con evidencia de ejecución suma 0.5, y un «no», 1.');
        }
      });
      if (!res.bloqueo.motivos.length) bloquea.push('Nada bloquea formalmente el nivel ' + res.bloqueo.siguiente + ', pero no se alcanza: revisa las respuestas.');
    }
    return { logra: logra, bloquea: bloquea };
  }
  var CORTOS = ['', 'Inicial', 'Gestionado', 'Definido', 'Cuantitativo', 'Optimización'];
  var AVISO = 'Este resultado no asigna un nivel por tener documentos o herramientas. Un procedimiento escrito, un repositorio o un tablero cuentan solo si hay evidencia de que se ejecutan: PR reales, ejecuciones de CI, tareas con seguimiento.';
  function perfilCualitativo(res) {
    var grupos = [
      { nombre: 'Práctica demostrada', ids: [] },
      { nombre: 'Parcial o sin respaldo suficiente', ids: [] },
      { nombre: 'Práctica ausente', ids: [] },
      { nombre: 'No aplica', ids: [] },
      { nombre: 'Por evaluar', ids: [] }
    ];
    P.forEach(function (q) {
      var ef = res.efectivos[q.id];
      var grupo = ef.na ? 3 : ef.nominal === null ? 4 : ef.valor === 1 ? 0 : ef.valor === 0.5 ? 1 : 2;
      grupos[grupo].ids.push(q.id);
    });
    return '<section class="perfil"><h3 class="rotulo">Perfil de prácticas</h3><dl>' + grupos.map(function (g) {
      var enlaces = g.ids.map(function (id) {
        return '<button type="button" class="chip" data-action="ir-pregunta" data-id="' + id + '">' + id + '</button>';
      }).join(' ');
      return '<div><dt>' + g.nombre + '</dt><dd>' + g.ids.length + '</dd>' +
        (enlaces ? '<details><summary>Revisar preguntas</summary>' + enlaces + '</details>' : '') + '</div>';
    }).join('') + '</dl></section>';
  }

  function vistaResultado() {
    var res = calc(), proy = proyectado(), cm = camino();
    var pasos = '';
    for (var i = 1; i <= 5; i++) pasos += '<div class="peldano" style="--k:' + (i - 1) + '"' + (i <= res.nivel ? ' data-on="1"' : '') + '><b>' + i + '</b><span>' + esc(CORTOS[i]) + '</span></div>';
    var filasN = [1, 2, 3, 4, 5].map(function (n) {
      var d = res.detalle[n];
      return '<div class="punt' + (n > res.nivel && d.score !== null && n === res.nivel + 1 ? ' mal' : '') + '"><span class="t">Nivel ' + n + ' / ' + esc(d.nombre) + '<small>' + d.criticas.filter(function (c) { return c.ok; }).length + ' de ' + d.criticas.length + ' críticas en cumple con ejecución · ' + d.max + ' preguntas' + (n === 1 ? ' · se evalúan las críticas' : '') + '</small></span><output' + (d.score === null ? '' : ' data-count="' + d.score + '" data-dec="2"') + '>' + num2(d.score) + '</output><div class="barra-m" aria-hidden="true"><i style="width:' + Math.round((d.score || 0) * 100) + '%"></i>' + (n >= 2 ? '<u style="left:75%"></u>' : '') + '</div></div>';
    }).join('');
    var filasA = Object.keys(res.porArea).map(function (a) {
      var d = res.porArea[a];
      return '<div class="punt"><span class="t">' + esc(a) + ' / ' + esc(G.areas[a]) + '<small>' + d.preguntas + ' preguntas · ' + num(d.puntos) + ' de ' + d.max + ' puntos</small></span><output' + (d.score === null ? '' : ' data-count="' + d.score + '" data-dec="2"') + '>' + num2(d.score) + '</output><div class="barra-m" aria-hidden="true"><i style="width:' + Math.round((d.score || 0) * 100) + '%"></i></div></div>';
    }).join('');
    var j = justificacion(res);
    var prov = res.sinResponder.length ? '<p class="aviso" style="margin:0 0 24px"><span class="micro">Resultado provisional</span>Quedan ' + res.sinResponder.length + ' preguntas sin responder; cuentan como «no» hasta que las respondas.</p>' : '';
    var camHTML;
    if (!res.bloqueo) camHTML = '<p class="vacio">Nivel máximo alcanzado.</p>';
    else {
      camHTML = '<ol class="camino">' + cm.pasos.map(function (p) {
        return '<li><div><span>' + esc(p.accion) + '</span><span class="ef">' + (p.tipo === 'critica' ? '<b>Crítica</b> · ' : '') + esc(p.efecto) + '</span></div><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="ir-pregunta" data-id="' + p.id + '">Ir</button></li>';
      }).join('') + '<li class="meta-fin"><div><b>' + (cm.alcanza ? 'Con estas acciones se alcanza el nivel ' + cm.N + ' (' + esc(NIVEL_NOMBRES[cm.N]) + ').' : 'Estas acciones no bastan para el nivel ' + cm.N + ': revisa también las preguntas marcadas como no aplica.') + '</b></div></li></ol>';
    }
    var filasS = P.map(function (q) {
      var r = state.respuestas[q.id] || {}, v = r.valor || '', est = !v ? 'Sin responder' : v === q.sugerencia ? 'Coincide' : 'Difiere', d = datoDe(q);
      return '<tr class="' + (est === 'Difiere' ? 'dif' : '') + '"><td>' + q.id + '</td><td>' + VAL_TXT[v] + '</td><td>' + VAL_TXT[q.sugerencia] + '</td><td>' + est + '</td><td>' + (d ? esc(d.label + ': ' + d.texto) : '—') + '</td></tr>';
    }).join('');
    var nd = P.filter(difiere).length;
    return '<section class="paso" aria-labelledby="titulo-paso">' +
      cab(4, 'Tu nivel', 'CMMI.', 'Calculado solo con tus respuestas y evidencias. Los niveles son acumulativos: sin el 2 no hay 3.') + prov +
      '<div class="resultado"><div class="panel-v gran-n"><span class="micro">Nivel alcanzado</span><span class="num' + (res.nivel === 0 ? ' cero' : '') + '" aria-hidden="true" data-count="' + res.nivel + '">' + res.nivel + '</span><h3>' + esc(res.nombre) + '</h3><p>' + esc(res.nivel ? G.niveles[res.nivel - 1].idea : 'Todavía no se cumple lo básico: las preguntas críticas del nivel 1 no tienen evidencia.') + '</p><p class="micro">Proyectado: nivel <b>' + proy + '</b> con la evidencia completa de lo marcado como cumple.</p><p class="sr">Nivel ' + res.nivel + ' de 5, ' + esc(res.nombre) + '.</p></div>' +
      '<div class="panel-v"><span class="micro" style="display:block;margin-bottom:14px">Escalera de madurez</span><div class="escalera" role="img" aria-label="Escalera de 5 peldaños, ' + res.nivel + ' logrados">' + pasos + '</div></div></div>' +
      perfilCualitativo(res) +
      '<h3 class="rotulo">' + (res.bloqueo ? 'Camino al nivel ' + res.bloqueo.siguiente : 'Camino') + '</h3>' + camHTML +
      '<div class="tablas"><div><h3 class="rotulo">Por nivel</h3>' + filasN + '</div><div><h3 class="rotulo">Por área</h3>' + filasA + '</div></div>' +
      '<details class="det" open><summary><h3>Mapa de calor</h3><span class="micro">Clic para filtrar en la guía</span></summary><div class="mapa">' + mapaHTML() + '</div></details>' +
      '<details class="det" open><summary><h3>Justificación</h3></summary><div class="just">' +
      (j.logra.length ? '<h4>Por qué se alcanza</h4><ul>' + j.logra.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      (res.bloqueo ? '<h4>Qué bloquea el nivel ' + res.bloqueo.siguiente + ' (' + esc(res.bloqueo.nombre) + ')</h4><ul class="bloq">' + j.bloquea.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '<p>Se alcanzó el nivel máximo.</p>') +
      '<div class="aviso"><span class="micro">Aviso</span><p>' + esc(AVISO) + '</p></div></div></details>' +
      '<details class="det"><summary><h3>Respuestas frente a los datos</h3><span class="micro">' + nd + ' difieren de la sugerencia</span></summary><div class="tabla-wrap"><table class="tabla"><thead><tr><th>ID</th><th>Tu respuesta</th><th>Sugerencia</th><th>Estado</th><th>Dato real</th></tr></thead><tbody>' + filasS + '</tbody></table></div><p style="margin-top:12px"><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="ver-difieren">Ver solo las que difieren</button></p></details>' +
      navPie(4) + '</section>';
  }
  /* ---------- paso 5: listas ---------- */
  var PRIO = ['Alta', 'Alta', 'Media', 'Media', 'Baja'];
  function prioridad(q, sig) {
    if (q.critica && q.nivel === sig) return 0;
    if (q.critica && q.nivel < sig) return 1;
    if (q.nivel === sig) return 2;
    if (q.critica) return 3;
    return 4;
  }
  function generarAuto() {
    var res = calc(), sig = res.bloqueo ? res.bloqueo.siguiente : 6;
    var fort = [], br = [], ac = [];
    P.forEach(function (q) {
      var ef = res.efectivos[q.id];
      if (ef.na || ef.motivo === 'sin_responder') return;
      var d = datoDe(q), r = state.respuestas[q.id] || {};
      if (d && typeof d.valor === 'object') d = null;
      if (ef.valor === 1) {
        var ev = [r.texto && r.texto.trim(), r.enlace && r.enlace.trim()].filter(Boolean).join(' · ');
        fort.push({ key: 'f:' + q.id, nivel: q.nivel, critica: q.critica, texto: q.id + ' / ' + G.areas[q.area] + '. ' + q.observable + (ev ? ' Evidencia: ' + ev : '') + (d && !(ev && ev.indexOf(d.texto) !== -1) ? ' Dato real: ' + d.label + ' ' + d.texto + '.' : '') });
      } else {
        var p = prioridad(q, sig), est = estadoTxt(ef);
        br.push({ key: 'b:' + q.id, prio: p, nivel: q.nivel, texto: q.id + ' / ' + G.areas[q.area] + '. Pendiente: ' + q.observable + ' Estado: ' + est + '.' + (d ? ' Dato real: ' + d.label + ' ' + d.texto + '.' : '') });
        var verbo = ef.motivo === 'sin_evidencia' ? 'Registrar la evidencia (texto o enlace) de lo que ya ocurre: ' : ef.motivo === 'solo_documento' || ef.motivo === 'sin_tipo' ? 'Demostrar con ejecución real, no solo con documentos: ' : 'Lograr y dejar evidencia de ejecución de que se cumple: ';
        ac.push({ key: 'a:' + q.id, prio: p, nivel: q.nivel, texto: verbo + q.observable + ' Evidencia a reunir: ' + q.evidencia_esperada });
      }
    });
    var ord = function (a, b) { return a.prio - b.prio || a.nivel - b.nivel; };
    fort.sort(function (a, b) { return (b.critica - a.critica) || a.nivel - b.nivel; });
    br.sort(ord); ac.sort(ord);
    return { fortalezas: fort, brechas: br, acciones: ac };
  }
  function listas() {
    var auto = generarAuto(), out = {};
    ['fortalezas', 'brechas', 'acciones'].forEach(function (t) {
      var items = auto[t].filter(function (it) { return !state.ocultos[it.key]; }).map(function (it) {
        var ed = state.ediciones[it.key];
        return { key: it.key, auto: true, editado: typeof ed === 'string', original: it.texto, texto: typeof ed === 'string' ? ed : it.texto, prio: it.prio };
      });
      state.manuales[t].forEach(function (m) { items.push({ key: 'm:' + m.id, id: m.id, auto: false, texto: m.texto }); });
      out[t] = { items: items, ocultos: auto[t].filter(function (it) { return state.ocultos[it.key]; }).length };
    });
    return out;
  }
  var SEC = { fortalezas: ['Fortalezas', 'Cumple con evidencia de ejecución.'], brechas: ['Brechas', 'No, parcial o cumple sin evidencia suficiente. Primero las críticas del siguiente nivel.'], acciones: ['Acciones de mejora', 'Una acción por brecha, redactada desde lo observable.'] };
  function itemLista(t, it) {
    return '<div class="ed-item"><label class="sr" for="ta-' + esc(t + it.key) + '">' + esc(SEC[t][0]) + '</label>' +
      '<textarea id="ta-' + esc(t + it.key) + '" class="auto" rows="2" data-lista="' + t + '" data-key="' + esc(it.key) + '">' + esc(it.texto) + '</textarea>' +
      '<button type="button" class="quitar" data-action="quitar" data-lista="' + t + '" data-key="' + esc(it.key) + '" aria-label="Quitar este elemento de ' + esc(SEC[t][0].toLowerCase()) + '">&times;</button>' +
      '<div class="meta">' + (it.prio !== undefined && t !== 'fortalezas' ? '<span class="prio ' + (it.prio < 2 ? 'alta' : '') + '">Prioridad ' + PRIO[it.prio].toLowerCase() + '</span>' : '') +
      (it.auto ? '<span class="prio">Generado</span>' : '<span class="prio">Añadido por ti</span>') +
      (it.editado ? '<button type="button" class="enlace micro" data-action="restablecer-item" data-key="' + esc(it.key) + '">Restablecer texto generado</button>' : '') + '</div></div>';
  }
  function bloqueLista(t, L) {
    return '<section class="ed" aria-labelledby="ed-' + t + '"><div class="ed-cab"><h3 id="ed-' + t + '">' + SEC[t][0] + '<small>' + L.items.length + '</small></h3><span class="micro">' + esc(SEC[t][1]) + '</span></div>' +
      (L.items.length ? L.items.map(function (it) { return itemLista(t, it); }).join('') : '<p class="vacio">Nada por ahora. ' + (t === 'fortalezas' ? 'Aparecen cuando una respuesta es «Cumple» con evidencia de ejecución.' : 'Aparecen cuando una respuesta no llega a «Cumple» con evidencia de ejecución.') + '</p>') +
      '<div class="nuevo"><label class="campo" style="margin:0"><span class="micro">Añadir a ' + esc(SEC[t][0].toLowerCase()) + '</span><input type="text" id="nuevo-' + t + '" data-nuevo="' + t + '" autocomplete="off"></label><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="agregar" data-lista="' + t + '">Añadir</button></div>' +
      (L.ocultos ? '<button type="button" class="enlace micro" data-action="restaurar-ocultos" data-lista="' + t + '">Restaurar ' + L.ocultos + ' quitado' + (L.ocultos > 1 ? 's' : '') + '</button>' : '') + '</section>';
  }
  function vistaListas() {
    var L = listas();
    return '<section class="paso" aria-labelledby="titulo-paso">' +
      cab(5, 'Fortalezas, brechas', 'y acciones.', 'Se generan solas desde tus respuestas y se actualizan si cambias algo. Edita el texto, quita lo que no aplique o añade lo que falte.') +
      '<div id="listas">' + ['fortalezas', 'brechas', 'acciones'].map(function (t) { return bloqueLista(t, L[t]); }).join('') + '</div>' + navPie(5) + '</section>';
  }
  function recargarListas() {
    var cont = $('#listas'); if (!cont) return;
    var L = listas();
    cont.innerHTML = ['fortalezas', 'brechas', 'acciones'].map(function (t) { return bloqueLista(t, L[t]); }).join('');
    $$('textarea.auto', cont).forEach(autosize);
  }
  function autosize(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  /* ---------- informe ---------- */
    function datosInforme() {
    var res = calc();
    return { meta: state.meta, res: res, j: justificacion(res), listas: listas() };
  }
  function evTxt(r) {
    r = r || {};
    var partes = [];
    if (r.texto && r.texto.trim()) partes.push(r.texto.trim());
    if (r.enlace && r.enlace.trim()) partes.push(r.enlace.trim());
    return partes.join(' | ') + (r.tipo ? ' [' + (r.tipo === 'ejecucion' ? 'ejecución' : 'documento') + ']' : '');
  }
  function stripTags(s) { return String(s).replace(/<[^>]+>/g, ''); }
  function caminoHTMLinf() {
    var cm = camino(); if (!cm.pasos.length) return '';
    return '<h3>Camino al nivel ' + cm.N + '</h3><ol>' + cm.pasos.map(function (p) { return '<li>' + esc(p.accion) + ' (' + esc(p.efecto) + ')</li>'; }).join('') + '</ol>';
  }
  function caminoMD(o) {
    var cm = camino(); if (!cm.pasos.length) return;
    o.push('', '### Camino al nivel ' + cm.N, '');
    cm.pasos.forEach(function (p, i) { o.push((i + 1) + '. ' + p.accion + ' (' + p.efecto + ')'); });
  }
  function informeHTML() {
    var d = datosInforme(), m = d.meta, res = d.res;
    var ctx = Object.keys(G.contexto).map(function (k) { return '<li><b>' + esc(k.charAt(0).toUpperCase() + k.slice(1)) + ':</b> ' + esc(G.contexto[k]) + '</li>'; }).join('');
    var niv = [1, 2, 3, 4, 5].map(function (n) { var x = res.detalle[n]; return '<tr><td>Nivel ' + n + ' ' + esc(x.nombre) + '</td><td>' + num(x.score) + '</td><td>' + x.criticas.filter(function (c) { return c.ok; }).length + ' de ' + x.criticas.length + '</td><td>' + (n <= res.nivel ? 'Logrado' : 'No logrado') + '</td></tr>'; }).join('');
    var are = Object.keys(res.porArea).map(function (a) { var x = res.porArea[a]; return '<tr><td>' + esc(a + ' ' + G.areas[a]) + '</td><td>' + num(x.score) + '</td><td>' + num(x.puntos) + ' de ' + x.max + '</td></tr>'; }).join('');
    var resp = G.niveles.map(function (nv) {
      var filas = P.filter(function (q) { return q.nivel === nv.n; }).map(function (q) {
        var r = state.respuestas[q.id] || {}, ef = res.efectivos[q.id], dt = datoDe(q);
        return '<tr><td>' + esc(q.id) + (q.critica ? ' *' : '') + '</td><td>' + esc(q.texto) + (dt ? '<br><span class="micro">Dato real: ' + esc(dt.label + ' ' + dt.texto) + '</span>' : '') + '</td><td>' + esc(VAL_TXT[r.valor || '']) + '</td><td>' + (ef.valor === null ? '—' : num(ef.valor)) + (ef.motivo && ef.motivo !== 'sin_responder' ? '<br><span class="micro">' + esc(MOTIVO_TXT[ef.motivo]) + '</span>' : '') + '</td><td>' + esc(evTxt(r)).replace(/(https?:\/\/[^\s|\]]+)/g, '<a href="$1">$1</a>') + '</td></tr>';
      }).join('');
      return '<h3>Nivel ' + nv.n + ' / ' + esc(nv.nombre) + '</h3><div class="tabla-wrap"><table><thead><tr><th>ID</th><th>Pregunta</th><th>Respuesta</th><th>Cuenta</th><th>Evidencia</th></tr></thead><tbody>' + filas + '</tbody></table></div>';
    }).join('');
    var lista = function (t) { var it = d.listas[t].items; return it.length ? '<ol>' + it.map(function (x) { return '<li>' + esc(x.texto) + '</li>'; }).join('') + '</ol>' : '<p>Sin elementos.</p>'; };
    var pers = [m.integrante1, m.integrante2].filter(function (x) { return x && x.trim(); }).join(' y ') || 'Pareja sin nombrar';
    return '<div class="portada"><div><span class="micro">Autoevaluación CMMI / UAM Ingeniería de Software</span><h1>' + esc(m.proceso) + '</h1><p><b>' + esc(pers) + '</b> · ' + esc(m.fecha) + '</p><p class="micro">' + esc(G.proyecto) + '</p></div><div style="text-align:right"><span class="micro">Nivel alcanzado</span><div class="nivel-final">' + res.nivel + '</div><b>' + esc(res.nombre) + '</b></div></div>' +
      '<h2>1. Delimitación</h2><p><b>Alcance.</b> ' + esc(m.alcance) + '</p><p><b>Fuera de alcance.</b> ' + esc(m.fuera) + '</p><h3>Contexto</h3><ul>' + ctx + '</ul>' +
      '<h2>2. Evidencias del proyecto</h2><p>Generadas el ' + esc(E.generado) + ' desde ' + esc(E.fuente) + '</p><ul>' +
      '<li>PR: ' + E.github.prs_total + ' en total, ' + E.github.prs_fusionados + ' fusionados, ' + E.github.prs_abiertos + ' abiertos, ' + E.github.prs_cerrados_sin_fusion + ' cerrados sin fusión.</li>' +
      '<li>Fusionados con aprobación: ' + E.github.fusionados_con_aprobacion_pct + ' %. Títulos conformes: ' + E.github.titulo_conforme_pct + ' %. Mediana hasta la primera revisión: ' + E.github.horas_mediana_primera_revision + ' h.</li>' +
      '<li>CI en main correcto: ' + E.github.ci_main_exito_pct + ' % en ' + E.github.ci_main_ejecuciones + ' ejecuciones. Despliegue correcto: ' + E.github.despliegue_main_exito_pct + ' %.</li>' +
      '<li>Regla de main activa con ' + E.github.regla_main.bypass + ' excepciones y check obligatorio ' + esc(E.github.regla_main.checks_requeridos.join(', ')) + '. Migraciones: ' + E.github.migraciones_main.length + ' con versiones únicas y crecientes.</li>' +
      '<li>GEN/BFA fusionados con testing-ok: ' + E.github.gen_bfa_con_testing_ok_pct + ' %. PR de más de 400 líneas: ' + E.github.fusionados_mas_400_lineas_pct + ' %. Tareas con PR duplicado: ' + E.github.tareas_con_pr_duplicado_abierto + '.</li>' +
      '<li>ClickUp: ' + E.clickup.tareas_sprint03 + ' tareas del sprint 03, ' + E.clickup.con_fecha_limite_pct + ' % con fecha límite.</li></ul>' +
      '<h2>3. Resultado</h2><p><b>Nivel ' + res.nivel + ' / ' + esc(res.nombre) + '.</b></p><div class="tabla-wrap"><table><thead><tr><th>Nivel</th><th>Puntuación</th><th>Críticas</th><th>Estado</th></tr></thead><tbody>' + niv + '</tbody></table></div>' +
      '<div class="tabla-wrap"><table><thead><tr><th>Área</th><th>Puntuación</th><th>Puntos</th></tr></thead><tbody>' + are + '</tbody></table></div>' +
      '<h3>Justificación</h3>' + (d.j.logra.length ? '<ul>' + d.j.logra.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      (res.bloqueo ? '<h3>Qué bloquea el nivel ' + res.bloqueo.siguiente + '</h3><ul>' + d.j.bloquea.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '') +
      caminoHTMLinf() + (res.sinResponder.length ? '<p><b>Resultado provisional:</b> ' + res.sinResponder.length + ' preguntas sin responder.</p>' : '') +
      '<div class="aviso"><span class="micro">Aviso</span><p>' + esc(AVISO) + '</p></div>' +
      '<h2>4. Fortalezas</h2>' + lista('fortalezas') + '<h2>5. Brechas</h2>' + lista('brechas') + '<h2>6. Acciones de mejora</h2>' + lista('acciones') +
      '<h2>7. Respuestas y evidencias</h2><p>* pregunta crítica.</p>' + resp;
  }
  function informeMD() {
    var d = datosInforme(), m = d.meta, res = d.res, o = [];
    var pers = [m.integrante1, m.integrante2].filter(function (x) { return x && x.trim(); }).join(' y ') || 'Pareja sin nombrar';
    o.push('# Autoevaluación CMMI: ' + m.proceso, '', '- Pareja: ' + pers, '- Fecha: ' + m.fecha, '- Proyecto: ' + G.proyecto, '- **Nivel alcanzado: ' + res.nivel + ' (' + res.nombre + ')**', '');
    o.push('## 1. Delimitación', '', '**Alcance.** ' + m.alcance, '', '**Fuera de alcance.** ' + m.fuera, '', '### Contexto', '');
    Object.keys(G.contexto).forEach(function (k) { o.push('- **' + k.charAt(0).toUpperCase() + k.slice(1) + ':** ' + G.contexto[k]); });
    var g = E.github;
    o.push('', '## 2. Evidencias del proyecto', '', 'Generadas el ' + E.generado + ' desde ' + E.fuente, '',
      '- PR: ' + g.prs_total + ' en total, ' + g.prs_fusionados + ' fusionados, ' + g.prs_abiertos + ' abiertos, ' + g.prs_cerrados_sin_fusion + ' cerrados sin fusión.',
      '- Fusionados con aprobación: ' + g.fusionados_con_aprobacion_pct + ' %. Títulos conformes: ' + g.titulo_conforme_pct + ' %. Mediana hasta la primera revisión: ' + g.horas_mediana_primera_revision + ' h.',
      '- CI en main correcto: ' + g.ci_main_exito_pct + ' % en ' + g.ci_main_ejecuciones + ' ejecuciones. Despliegue correcto: ' + g.despliegue_main_exito_pct + ' %.',
      '- Regla de main activa, ' + g.regla_main.bypass + ' excepciones, check obligatorio ' + g.regla_main.checks_requeridos.join(', ') + '. Migraciones en main: ' + g.migraciones_main.length + ', versiones únicas y crecientes.',
      '- GEN/BFA con testing-ok: ' + g.gen_bfa_con_testing_ok_pct + ' %. PR de más de 400 líneas: ' + g.fusionados_mas_400_lineas_pct + ' %. Tareas con PR duplicado: ' + g.tareas_con_pr_duplicado_abierto + '.',
      '- ClickUp: ' + E.clickup.tareas_sprint03 + ' tareas del sprint 03, ' + E.clickup.con_fecha_limite_pct + ' % con fecha límite.');
    o.push('', '## 3. Resultado', '', '| Nivel | Puntuación | Críticas en cumple con ejecución | Estado |', '|---|---|---|---|');
    for (var n = 1; n <= 5; n++) { var x = res.detalle[n]; o.push('| ' + n + ' ' + x.nombre + ' | ' + num(x.score) + ' | ' + x.criticas.filter(function (c) { return c.ok; }).length + ' de ' + x.criticas.length + ' | ' + (n <= res.nivel ? 'Logrado' : 'No logrado') + ' |'); }
    o.push('', '| Área | Puntuación | Puntos |', '|---|---|---|');
    Object.keys(res.porArea).forEach(function (a) { var x = res.porArea[a]; o.push('| ' + a + ' ' + G.areas[a] + ' | ' + num(x.score) + ' | ' + num(x.puntos) + ' de ' + x.max + ' |'); });
    o.push('', '### Justificación', '');
    d.j.logra.forEach(function (t) { o.push('- ' + t); });
    if (res.bloqueo) { o.push('', '### Qué bloquea el nivel ' + res.bloqueo.siguiente + ' (' + res.bloqueo.nombre + ')', ''); d.j.bloquea.forEach(function (t) { o.push('- ' + stripTags(t)); }); }
    caminoMD(o);
    if (res.sinResponder.length) o.push('', '> Resultado provisional: ' + res.sinResponder.length + ' preguntas sin responder.');
    o.push('', '> ' + AVISO);
    [['fortalezas', '4. Fortalezas'], ['brechas', '5. Brechas'], ['acciones', '6. Acciones de mejora']].forEach(function (s) {
      o.push('', '## ' + s[1], '');
      var it = d.listas[s[0]].items;
      if (!it.length) o.push('Sin elementos.');
      it.forEach(function (x, i) { o.push((i + 1) + '. ' + x.texto.replace(/\n/g, ' ')); });
    });
    o.push('', '## 7. Respuestas y evidencias', '', '`*` marca las preguntas críticas.');
    G.niveles.forEach(function (nv) {
      o.push('', '### Nivel ' + nv.n + ' ' + nv.nombre, '', '| ID | Pregunta | Respuesta | Cuenta | Evidencia |', '|---|---|---|---|---|');
      P.filter(function (q) { return q.nivel === nv.n; }).forEach(function (q) {
        var r = state.respuestas[q.id] || {}, ef = res.efectivos[q.id], dt = datoDe(q);
        var cel = function (s) { return String(s).replace(/\|/g, '\\|').replace(/\n/g, ' '); };
        o.push('| ' + q.id + (q.critica ? ' *' : '') + ' | ' + cel(q.texto + (dt ? ' (Dato real: ' + dt.label + ' ' + dt.texto + ')' : '')) + ' | ' + VAL_TXT[r.valor || ''] + ' | ' + (ef.valor === null ? '—' : num(ef.valor)) + ' | ' + cel(evTxt(r)) + ' |');
      });
    });
    return o.join('\n') + '\n';
  }
  /* ---------- versiones ---------- */
  function resumenSnap(rs) { var r = C.calcular(P, rs); return r; }
  function fechaTxt(iso) { try { return new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } }
  function respDe(id) {
    if (id === 'actual') return state.respuestas;
    var s = state.snaps.filter(function (x) { return x.id === id; })[0];
    return s ? s.respuestas : null;
  }
  function nombreDe(id) { if (id === 'actual') return 'Estado actual'; var s = state.snaps.filter(function (x) { return x.id === id; })[0]; return s ? s.nombre : '—'; }
  function cmpHTML() {
    var ra = respDe(ui.cmp.a), rb = respDe(ui.cmp.b);
    if (!ra || !rb) return '<p class="vacio">Elige dos versiones para compararlas.</p>';
    var A = C.calcular(P, ra), B = C.calcular(P, rb);
    function dl(x) { var d = Math.round(x * 100) / 100; return d > 0 ? '<span class="mejora">+' + d.toFixed(2) + '</span>' : d < 0 ? '<span class="empeora">' + d.toFixed(2) + '</span>' : '0.00'; }
    var nivT = A.nivel === B.nivel ? 'El nivel no cambia: ' + A.nivel + ' (' + esc(A.nombre) + ').' : 'El nivel pasa de ' + A.nivel + ' (' + esc(A.nombre) + ') a ' + B.nivel + ' (' + esc(B.nombre) + ').';
    var filas = [1, 2, 3, 4, 5].map(function (n) {
      var a = A.detalle[n].score || 0, b = B.detalle[n].score || 0;
      return '<tr><td>Nivel ' + n + '</td><td>' + num2(A.detalle[n].score) + '</td><td>' + num2(B.detalle[n].score) + '</td><td>' + dl(b - a) + '</td></tr>';
    }).join('');
    var cambios = P.filter(function (q) { var x = A.efectivos[q.id], y = B.efectivos[q.id]; return x.nominal !== y.nominal || x.valor !== y.valor; }).map(function (q) {
      var x = A.efectivos[q.id], y = B.efectivos[q.id];
      var vx = x.valor === null ? 0 : x.valor, vy = y.valor === null ? 0 : y.valor;
      return '<tr><td>' + q.id + '</td><td>' + esc(VAL_TXT[x.nominal || '']) + ' (' + (x.valor === null ? '—' : num(x.valor)) + ')</td><td>' + esc(VAL_TXT[y.nominal || '']) + ' (' + (y.valor === null ? '—' : num(y.valor)) + ')</td><td>' + dl(vy - vx) + '</td></tr>';
    }).join('');
    return '<p><b>' + nivT + '</b></p><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Nivel</th><th>' + esc(nombreDe(ui.cmp.a)) + '</th><th>' + esc(nombreDe(ui.cmp.b)) + '</th><th>Cambio</th></tr></thead><tbody>' + filas + '</tbody></table></div>' +
      '<h4 class="micro sub">Preguntas que cambiaron (' + P.filter(function (q) { var x = A.efectivos[q.id], y = B.efectivos[q.id]; return x.nominal !== y.nominal || x.valor !== y.valor; }).length + ')</h4>' +
      (cambios ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>ID</th><th>Antes</th><th>Después</th><th>Cambio</th></tr></thead><tbody>' + cambios + '</tbody></table></div>' : '<p class="vacio">Sin cambios en las respuestas.</p>');
  }
  function snapsHTML() {
    if (!state.snaps.length) return '<p class="vacio">Aún no hay instantáneas. Guarda una antes de cambiar respuestas para poder comparar.</p>';
    var lista = state.snaps.map(function (s) {
      var r = resumenSnap(s.respuestas);
      return '<div class="snap fila-in"><div><b>' + esc(s.nombre) + '</b><br><span class="micro">' + esc(fechaTxt(s.fecha)) + ' · nivel ' + r.nivel + ' · ' + r.respondidas + '/' + r.total + ' respondidas</span></div><div class="acc"><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="snap-restaurar" data-id="' + s.id + '">Restaurar</button><button type="button" class="btn btn--ghost btn--chico btn--sin" data-action="snap-borrar" data-id="' + s.id + '" aria-label="Eliminar ' + esc(s.nombre) + '">Eliminar</button></div></div>';
    }).join('');
    var opts = function (sel) {
      return state.snaps.map(function (s) { return '<option value="' + s.id + '"' + (sel === s.id ? ' selected' : '') + '>' + esc(s.nombre) + '</option>'; }).join('') + '<option value="actual"' + (sel === 'actual' ? ' selected' : '') + '>Estado actual</option>';
    };
    if (!respDe(ui.cmp.a) || ui.cmp.a === 'actual') ui.cmp.a = state.snaps[state.snaps.length - 1].id;
    if (!respDe(ui.cmp.b)) ui.cmp.b = 'actual';
    return lista + '<h4 class="rotulo" style="margin-top:32px">Comparar</h4><div class="cmp"><label class="campo" style="margin:0"><span class="micro">Versión A</span><select id="cmp-a">' + opts(ui.cmp.a) + '</select></label><label class="campo" style="margin:0"><span class="micro">Versión B</span><select id="cmp-b">' + opts(ui.cmp.b) + '</select></label></div><div id="cmp-res" aria-live="polite">' + cmpHTML() + '</div>';
  }
  function vistaExportar() {
    return '<section class="paso no-print" aria-labelledby="titulo-paso">' +
      cab(6, 'El informe', 'final.', 'Todo en un documento: delimitación, evidencias, resultado, brechas y cada respuesta con su evidencia. Debajo, el informe.') +
      '<h3 class="rotulo">Exportar</h3><div class="barra-acciones"><button type="button" class="btn" data-action="imprimir">Imprimir o guardar PDF</button><button type="button" class="btn btn--ghost" data-action="descargar-md">Descargar Markdown</button><button type="button" class="btn btn--ghost" data-action="descargar-json">Descargar respuestas JSON</button>' +
      '<label class="btn btn--ghost import-lab" for="import-json">Cargar respuestas JSON<input type="file" id="import-json" accept="application/json,.json" class="sr"></label></div>' +
      '<h3 class="rotulo" style="margin-top:40px">Versiones de la evaluación</h3>' +
      '<div class="fila" style="align-items:flex-end"><label class="campo" style="margin:0;flex:1 1 240px"><span class="micro">Nombre de la instantánea</span><input type="text" id="snap-nombre" autocomplete="off" placeholder="Por ejemplo: antes de la revisión"></label><button type="button" class="btn btn--chico" data-action="snap-guardar">Guardar versión</button></div>' +
      '<div id="snaps" style="margin-top:16px">' + snapsHTML() + '</div></section>';
  }
  /* ---------- navegación y render ---------- */
  var VISTAS = { 1: vistaProceso, 2: vistaEvidencias, 3: vistaGuia, 4: vistaResultado, 5: vistaListas, 6: vistaExportar };
  function renderNav() {
    var fase = Math.floor((state.paso - 1) / 2);
    $('#fases-nav').innerHTML = ['Preparar', 'Evaluar', 'Presentar'].map(function (nombre, i) {
      return '<li><button type="button" data-action="ir" data-paso="' + (i * 2 + 1) + '" aria-current="' + (fase === i ? 'true' : 'false') + '">' + nombre + '</button></li>';
    }).join('');
    $('#pasos-nav').innerHTML = PASOS.slice(fase * 2, fase * 2 + 2).map(function (p) {
      return '<li><button type="button" data-action="ir" data-paso="' + p.n + '"' + (p.n === state.paso ? ' aria-current="step"' : '') + '><span>' + ('0' + p.n) + '</span>' + p.corto + '</button></li>';
    }).join('');
  }
  function postRender() {
    $$('#vista .cifra,#vista .medidor,#vista .punt,#vista .ed-item,#vista .ctx li,#vista .ruta li,#vista .camino li').forEach(function (e, i) {
      e.classList.add('fila-in'); e.style.setProperty('--i', Math.min(i, 12));
    });
    $$('textarea.auto').forEach(autosize);
    animarContadores($('#vista'));
    setTimeout(function () { $$('.peldano[data-on]').forEach(function (e) { e.classList.add('on'); }); }, 180);
    if (state.paso === 3) { sincronizarFiltros(); pintarLista(); }
    actualizarTodo();
  }
  function render(foco) {
    document.body.setAttribute('data-paso', state.paso);
    $('#vista').innerHTML = VISTAS[state.paso]();
    renderNav();
    $('#informe').innerHTML = state.paso === 6 ? informeHTML() : '';
    postRender();
    if (foco) { window.scrollTo(0, 0); var t = $('#titulo-paso'); if (t) t.focus({ preventScroll: true }); }
  }
  function ir(n) {
    n = Math.max(1, Math.min(6, n));
    if (n === state.paso) return;
    state.paso = n; guardar();
    var h = '#paso-' + n;
    if (location.hash !== h) history.pushState(null, '', h);
    document.title = 'Paso ' + n + ' · Autoevaluación CMMI';
    render(true);
  }
  window.addEventListener('popstate', function () {
    var m = /paso-(\d)/.exec(location.hash);
    if (m && +m[1] !== state.paso) { state.paso = +m[1]; render(true); }
  });
  window.addEventListener('beforeprint', function () { $('#informe').innerHTML = informeHTML(); });

  /* ---------- acciones ---------- */
  function sincronizarPregunta(id) {
    var r = respuesta(id), art = $('#q-' + id); if (!art) return;
    $$('input[type=radio]', art).forEach(function (i) { i.checked = r[i.getAttribute('data-k')] === i.value; });
    $('[data-k=texto]', art).value = r.texto; $('[data-k=enlace]', art).value = r.enlace;
  }
  function realce(id) {
    var a = $('#q-' + id); if (!a) return;
    a.classList.remove('realce'); void a.offsetWidth; a.classList.add('realce');
  }
  function responder(id, valor) {
    respuesta(id).valor = valor;
    sincronizarPregunta(id); actualizarTodo(); guardar(); realce(id); mostrarSim(id, valor);
  }
  function aplicarSugerencia(q) {
    var r = respuesta(q.id); r.valor = q.sugerencia;
    if (q.sugerencia === 'cumple' || q.sugerencia === 'parcial') {
      var d = datoDe(q);
      if (!r.texto.trim() && d) r.texto = 'Dato verificado el ' + E.generado + ': ' + d.label + ' = ' + d.texto + '.';
      if (!r.enlace.trim() && q.enlace) r.enlace = q.enlace;
      if (!r.tipo) r.tipo = 'ejecucion';
    }
    sincronizarPregunta(q.id);
  }
  function descargar(nombre, tipo, contenido) {
    var url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    var a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
  }
  function abrirDlg(id) { var d = $(id); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  function cerrarDlg(id) { var d = $(id); if (d.close) d.close(); else d.removeAttribute('open'); }
  function agregar(tipo) {
    var inp = $('#nuevo-' + tipo), v = inp.value.trim();
    if (!v) { inp.focus(); return; }
    state.manuales[tipo].push({ id: 'm' + Date.now().toString(36), texto: v });
    guardar(); recargarListas(); var n = $('#nuevo-' + tipo); if (n) n.focus();
  }
  function guardarSnap(nombre) {
    state.snaps.push({ id: 's' + Date.now().toString(36), nombre: (nombre || '').trim() || 'Versión ' + (state.snaps.length + 1), fecha: new Date().toISOString(), respuestas: clonarResp() });
    if (state.snaps.length > 40) state.snaps.shift();
    guardar();
  }
  function repintarSnaps() { var c = $('#snaps'); if (c) { c.innerHTML = snapsHTML(); } }
  function mover(d) {
    if (ui.guiada) {
      var visibles = P.filter(function (q) { return pasa(q, calc()); });
      if (!visibles.length) return;
      var actual = visibles.findIndex(function (q) { return q.id === ui.actual; });
      ui.actual = visibles[Math.max(0, Math.min(visibles.length - 1, actual + d))].id;
      ui.scrollA = true; pintarLista(); return;
    }
    var qs = $$('#lista-q .q'); if (!qs.length) return;
    var i = qs.map(function (q) { return q.getAttribute('data-id'); }).indexOf(ui.actual);
    i = i < 0 ? (d > 0 ? 0 : qs.length - 1) : Math.max(0, Math.min(qs.length - 1, i + d));
    ui.actual = qs[i].getAttribute('data-id'); marcarActual(true);
  }
  function limpiarFiltros() { ui.filtro = { crit: false, sinResp: false, sinEv: false, difiere: false, area: '', nivel: '', q: '' }; }
  function refrescarGuia() { sincronizarFiltros(); pintarLista(); pintarMapa(); }

  /* ---------- eventos ---------- */
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'f-q') { ui.filtro.q = t.value; pintarLista(); return; }
    if (t.hasAttribute('data-f')) { state.meta[t.getAttribute('data-f')] = t.value; guardarPronto(); return; }
    if (t.hasAttribute('data-q') && (t.getAttribute('data-k') === 'texto' || t.getAttribute('data-k') === 'enlace')) {
      respuesta(t.getAttribute('data-q'))[t.getAttribute('data-k')] = t.value; actualizarTodo(); guardarPronto(); return;
    }
    if (t.hasAttribute('data-lista')) {
      var key = t.getAttribute('data-key'), tipo = t.getAttribute('data-lista');
      if (key.indexOf('m:') === 0) { var id = key.slice(2); state.manuales[tipo].forEach(function (m) { if (m.id === id) m.texto = t.value; }); }
      else state.ediciones[key] = t.value;
      autosize(t); guardarPronto();
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('input[type=radio][data-q]')) {
      var id = t.getAttribute('data-q');
      respuesta(id)[t.getAttribute('data-k')] = t.value; actualizarTodo(); guardar();
      if (t.getAttribute('data-k') === 'valor') realce(id);
    } else if (t.id === 'f-area') { ui.filtro.area = t.value; refrescarGuia(); }
    else if (t.id === 'f-nivel') { ui.filtro.nivel = t.value; refrescarGuia(); }
    else if (t.id === 'cmp-a' || t.id === 'cmp-b') { ui.cmp[t.id === 'cmp-a' ? 'a' : 'b'] = t.value; $('#cmp-res').innerHTML = cmpHTML(); }
    else if (t.id === 'import-json' && t.files && t.files[0]) {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var o = JSON.parse(rd.result);
          if (!o || typeof o !== 'object' || !o.respuestas) throw new Error('formato');
          state = normalizar(o); state.paso = 6; invalidar(); guardar(); render(true); toast('Respuestas cargadas');
        } catch (err) { toast('El archivo no es un JSON de respuestas válido'); }
      };
      rd.readAsText(t.files[0]);
    }
  });
  document.addEventListener('toggle', function (e) {
    var d = e.target; if (d.classList && d.classList.contains('q-det')) ui.abiertos[d.getAttribute('data-det')] = d.open;
  }, true);
  document.addEventListener('mouseover', function (e) {
    var l = e.target.closest && e.target.closest('.seg label'), i = l && $('input[data-k=valor]', l);
    if (i) mostrarSim(i.getAttribute('data-q'), i.value);
  });
  document.addEventListener('mouseout', function (e) {
    var l = e.target.closest && e.target.closest('.seg label'), i = l && $('input[data-k=valor]', l);
    if (i && !l.contains(e.relatedTarget)) limpiarSim(i.getAttribute('data-q'));
  });
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (t.matches && t.matches('input[data-k=valor]')) mostrarSim(t.getAttribute('data-q'), t.value);
    var q = t.closest && t.closest('.q');
    if (q && q.getAttribute('data-id') !== ui.actual) { ui.actual = q.getAttribute('data-id'); marcarActual(false); }
  });
  document.addEventListener('focusout', function (e) {
    var t = e.target; if (t.matches && t.matches('input[data-k=valor]')) limpiarSim(t.getAttribute('data-q'));
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target, tag = t.tagName;
    if (e.key === 'Enter' && t.hasAttribute && t.hasAttribute('data-nuevo')) { e.preventDefault(); agregar(t.getAttribute('data-nuevo')); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'radio' && t.type !== 'checkbox')) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === '?') { e.preventDefault(); abrirDlg('#dlg-ayuda'); return; }
    if (state.paso !== 3) return;
    var k = e.key.toLowerCase();
    if (k === 'j' || k === 'k') { e.preventDefault(); mover(k === 'j' ? 1 : -1); }
    else if (k.length === 1 && '1234'.indexOf(k) >= 0 && ui.actual) { e.preventDefault(); responder(ui.actual, VALORES[+k - 1][0]); }
    else if (k === 'e' && ui.actual) { var d = $('#q-' + ui.actual + ' details.q-det'); if (d) { e.preventDefault(); d.open = !d.open; } }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]'); if (!b) return;
    var a = b.getAttribute('data-action');
    switch (a) {
      case 'modo-guia': ui.guiada = !ui.guiada; pintarLista(); $('[data-action=modo-guia]').focus(); break;
      case 'anterior-q': mover(-1); break;
      case 'siguiente-q': mover(1); break;
      case 'ir': ir(parseInt(b.getAttribute('data-paso'), 10)); break;
      case 'panel': {
        var p = $('#panel'), ab = p.classList.toggle('abierto'); b.setAttribute('aria-expanded', ab ? 'true' : 'false'); break;
      }
      case 'ayuda': abrirDlg('#dlg-ayuda'); break;
      case 'restaurar-guia':
        state.meta.proceso = G.proceso.nombre; state.meta.alcance = G.proceso.alcance; state.meta.fuera = G.proceso.fuera; guardar(); render(false); toast('Texto original restaurado'); break;
      case 'sugerencia': aplicarSugerencia(POR_ID[b.getAttribute('data-id')]); actualizarTodo(); guardar(); realce(b.getAttribute('data-id')); toast('Sugerencia aplicada: verifica la evidencia'); break;
      case 'chip': { var f = b.getAttribute('data-filtro'); ui.filtro[f] = !ui.filtro[f]; refrescarGuia(); break; }
      case 'limpiar-filtros': limpiarFiltros(); refrescarGuia(); break;
      case 'celda': {
        var ar = b.getAttribute('data-area'), nv = b.getAttribute('data-nivel'), igual = ui.filtro.area === ar && ui.filtro.nivel === nv;
        ui.filtro.area = igual ? '' : ar; ui.filtro.nivel = igual ? '' : nv;
        if (state.paso !== 3) ir(3); else refrescarGuia();
        break;
      }
      case 'ver-difieren': limpiarFiltros(); ui.filtro.difiere = true; ir(3); break;
      case 'ir-pregunta':
        limpiarFiltros(); ui.actual = b.getAttribute('data-id'); ui.scrollA = true;
        if (state.paso !== 3) ir(3); else { refrescarGuia(); }
        break;
      case 'quitar': {
        var key = b.getAttribute('data-key'), tipo = b.getAttribute('data-lista');
        if (key.indexOf('m:') === 0) state.manuales[tipo] = state.manuales[tipo].filter(function (m) { return m.id !== key.slice(2); });
        else state.ocultos[key] = true;
        guardar(); recargarListas(); break;
      }
      case 'restablecer-item': delete state.ediciones[b.getAttribute('data-key')]; guardar(); recargarListas(); break;
      case 'restaurar-ocultos': {
        var pref = { fortalezas: 'f:', brechas: 'b:', acciones: 'a:' }[b.getAttribute('data-lista')];
        Object.keys(state.ocultos).forEach(function (k) { if (k.indexOf(pref) === 0) delete state.ocultos[k]; });
        guardar(); recargarListas(); break;
      }
      case 'agregar': agregar(b.getAttribute('data-lista')); break;
      case 'snap-guardar': { var inp = $('#snap-nombre'); guardarSnap(inp ? inp.value : ''); if (inp) inp.value = ''; repintarSnaps(); toast('Instantánea guardada'); break; }
      case 'snap-rapida': guardarSnap(''); repintarSnaps(); toast('Instantánea guardada'); break;
      case 'snap-borrar': {
        var sid = b.getAttribute('data-id'); state.snaps = state.snaps.filter(function (s) { return s.id !== sid; });
        guardar(); repintarSnaps(); toast('Instantánea eliminada'); break;
      }
      case 'snap-restaurar': {
        var s = state.snaps.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (!s) break;
        guardarSnap('Antes de restaurar «' + s.nombre + '»');
        state.respuestas = JSON.parse(JSON.stringify(s.respuestas)); invalidar(); guardar(); render(false); toast('Versión restaurada'); break;
      }
      case 'imprimir': $('#informe').innerHTML = informeHTML(); window.print(); break;
      case 'descargar-md': descargar('cmmi-informe-' + (state.meta.fecha || hoy()) + '.md', 'text/markdown;charset=utf-8', informeMD()); toast('Informe descargado'); break;
      case 'descargar-json': descargar('cmmi-respuestas-' + (state.meta.fecha || hoy()) + '.json', 'application/json', JSON.stringify(state, null, 2)); toast('Respuestas descargadas'); break;
      case 'pedir-reinicio': abrirDlg('#dlg-reinicio'); break;
      case 'cancelar-reinicio': cerrarDlg('#dlg-reinicio'); break;
      case 'confirmar-reinicio':
        cerrarDlg('#dlg-reinicio'); state = inicial(); invalidar(); limpiarFiltros(); ui.actual = null;
        try { localStorage.removeItem(KEY); } catch (err) {}
        history.replaceState(null, '', '#paso-1'); render(true); toast('Avance reiniciado'); break;
    }
  });

  /* ---------- arranque ---------- */
  initPanel();
  (function () {
    var m = /paso-(\d)/.exec(location.hash);
    if (m && +m[1] >= 1 && +m[1] <= 6) state.paso = +m[1];
    render(false);
    document.title = 'Paso ' + state.paso + ' · Autoevaluación CMMI';
  })();
})();
