/* Cálculo de madurez CMMI. Módulo puro: sin DOM, sin efectos secundarios.
   Funciona como script clásico (window.Calculo) y como módulo CommonJS (node). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calculo = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var UMBRAL = 0.75;
  var EPS = 1e-9;
  var NOMBRES = ['Incompleto', 'Inicial', 'Gestionado', 'Definido', 'Gestionado cuantitativamente', 'En optimización'];

  function limpio(s) { return typeof s === 'string' ? s.trim() : ''; }

  function tieneEvidencia(r) {
    return !!(r && (limpio(r.texto) || limpio(r.enlace)));
  }

  /* Valor con el que cuenta una respuesta.
     valor: número o null (null = excluida del denominador).
     motivo: por qué baja de «cumple» a parcial, o por qué no puntúa. */
  function valorEfectivo(r) {
    var v = r && r.valor;
    if (v === 'na') return { valor: null, nominal: 'na', motivo: null, na: true };
    if (v === 'no') return { valor: 0, nominal: 'no', motivo: null, na: false };
    if (v === 'parcial') return { valor: 0.5, nominal: 'parcial', motivo: null, na: false };
    if (v === 'cumple') {
      if (!tieneEvidencia(r)) return { valor: 0.5, nominal: 'cumple', motivo: 'sin_evidencia', na: false };
      if (r.tipo === 'ejecucion') return { valor: 1, nominal: 'cumple', motivo: null, na: false };
      return { valor: 0.5, nominal: 'cumple', motivo: r.tipo === 'documento' ? 'solo_documento' : 'sin_tipo', na: false };
    }
    return { valor: 0, nominal: null, motivo: 'sin_responder', na: false };
  }

  function redondear(x) { return x === null ? null : Math.round(x * 10000) / 10000; }

  function agrupar(items, clave) {
    var out = {}, orden = [];
    items.forEach(function (it) {
      var k = clave(it);
      if (!out[k]) { out[k] = { clave: k, puntos: 0, max: 0, score: null, preguntas: 0 }; orden.push(k); }
      out[k].preguntas++;
      if (!it.ef.na) { out[k].puntos += it.ef.valor; out[k].max++; }
    });
    orden.forEach(function (k) {
      var g = out[k];
      g.score = g.max ? redondear(g.puntos / g.max) : null;
    });
    return { mapa: out, orden: orden };
  }

  function evaluarNivel(n, items) {
    var del = items.filter(function (it) { return it.q.nivel === n; });
    var aplicables = del.filter(function (it) { return !it.ef.na; });
    var puntos = aplicables.reduce(function (s, it) { return s + it.ef.valor; }, 0);
    var max = aplicables.length;
    var score = max ? puntos / max : null;
    var criticas = aplicables.filter(function (it) { return it.q.critica; }).map(function (it) {
      return { id: it.q.id, texto: it.q.texto, ok: it.ef.valor === 1, nominal: it.ef.nominal, motivo: it.ef.motivo };
    });
    var criticasOk = criticas.every(function (c) { return c.ok; });
    var exigeScore = n >= 2;
    var scoreOk = !exigeScore || score === null || score >= UMBRAL - EPS;
    var falta = exigeScore && score !== null && !scoreOk ? Math.max(0, UMBRAL * max - puntos) : 0;
    return {
      n: n, nombre: NOMBRES[n], puntos: puntos, max: max, score: redondear(score),
      exigeScore: exigeScore, criticas: criticas, criticasOk: criticasOk,
      scoreOk: scoreOk, falta: redondear(falta), ok: criticasOk && scoreOk
    };
  }

  /* preguntas: array de guia.json; respuestas: { [id]: {valor, texto, enlace, tipo} } */
  function calcular(preguntas, respuestas) {
    respuestas = respuestas || {};
    var efectivos = {};
    var items = preguntas.map(function (q) {
      var ef = valorEfectivo(respuestas[q.id]);
      efectivos[q.id] = ef;
      return { q: q, ef: ef };
    });

    var detalle = {};
    for (var n = 1; n <= 5; n++) detalle[n] = evaluarNivel(n, items);

    var nivel = 0;
    for (var m = 1; m <= 5; m++) {
      if (detalle[m].ok) nivel = m; else break;
    }

    var bloqueo = null;
    if (nivel < 5) {
      var sig = detalle[nivel + 1];
      var motivos = [];
      sig.criticas.forEach(function (c) {
        if (!c.ok) motivos.push({ tipo: 'critica', id: c.id, texto: c.texto, nominal: c.nominal, motivo: c.motivo });
      });
      if (!sig.scoreOk) {
        motivos.push({ tipo: 'puntuacion', score: sig.score, umbral: UMBRAL, falta: sig.falta, puntos: sig.puntos, max: sig.max });
      }
      bloqueo = { siguiente: nivel + 1, nombre: NOMBRES[nivel + 1], motivos: motivos };
    }

    var porNivel = {};
    for (var k = 1; k <= 5; k++) porNivel[k] = { puntos: detalle[k].puntos, max: detalle[k].max, score: detalle[k].score };

    var ga = agrupar(items, function (it) { return it.q.area; });
    var porArea = {};
    ga.orden.forEach(function (a) { porArea[a] = ga.mapa[a]; });

    var sinResponder = items.filter(function (it) { return it.ef.motivo === 'sin_responder'; }).map(function (it) { return it.q.id; });

    return {
      nivel: nivel, nombre: NOMBRES[nivel], umbral: UMBRAL,
      detalle: detalle, porNivel: porNivel, porArea: porArea,
      bloqueo: bloqueo, efectivos: efectivos,
      sinResponder: sinResponder,
      respondidas: preguntas.length - sinResponder.length, total: preguntas.length
    };
  }

  return { UMBRAL: UMBRAL, NOMBRES: NOMBRES, tieneEvidencia: tieneEvidencia, valorEfectivo: valorEfectivo, calcular: calcular };
});
