// Ejecutar con: node js/calculo.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const C = require('./calculo.js');
const guia = JSON.parse(readFileSync(join(aqui, '..', 'datos', 'guia.json'), 'utf8'));
const P = guia.preguntas;

const ejec = (valor) => ({ valor, texto: 'Evidencia de prueba', enlace: '', tipo: 'ejecucion' });
function responder(filtro, valor) {
  const r = {};
  P.filter(filtro).forEach((q) => { r[q.id] = ejec(valor); });
  return r;
}
const hasta = (n) => (q) => q.nivel <= n;
let total = 0;
function prueba(nombre, fn) { fn(); total++; console.log('ok  ' + nombre); }

prueba('nivel 0: sin respuestas', () => {
  const r = C.calcular(P, {});
  assert.equal(r.nivel, 0);
  assert.equal(r.nombre, 'Incompleto');
  assert.equal(r.bloqueo.siguiente, 1);
  assert.deepEqual(r.bloqueo.motivos.map((m) => m.id), ['N1-1', 'N1-2']);
  assert.equal(r.sinResponder.length, P.length);
});

prueba('nivel 1: críticas de nivel 1 en cumple con evidencia de ejecución', () => {
  const r = C.calcular(P, responder((q) => q.nivel === 1, 'cumple'));
  assert.equal(r.nivel, 1);
  assert.equal(r.bloqueo.siguiente, 2);
  assert.equal(r.porNivel[2].score, 0);
});

prueba('nivel 2: todo cumple en niveles 1 y 2', () => {
  const r = C.calcular(P, responder(hasta(2), 'cumple'));
  assert.equal(r.nivel, 2);
  assert.equal(r.porNivel[2].score, 1);
  assert.equal(r.bloqueo.siguiente, 3);
  assert.ok(r.bloqueo.motivos.every((m) => m.tipo === 'critica' || m.tipo === 'puntuacion'));
});

prueba('nivel 3: todo cumple en niveles 1 a 3', () => {
  const r = C.calcular(P, responder(hasta(3), 'cumple'));
  assert.equal(r.nivel, 3);
  assert.equal(r.nombre, 'Definido');
  assert.equal(r.bloqueo.siguiente, 4);
});

prueba('acumulativo: nivel 3 perfecto sin nivel 2 no sube', () => {
  const resp = responder((q) => q.nivel === 1 || q.nivel === 3, 'cumple');
  const r = C.calcular(P, resp);
  assert.equal(r.nivel, 1);
});

prueba('crítica que falla bloquea aunque la puntuación sea alta', () => {
  const resp = responder(hasta(2), 'cumple');
  resp['N2-4'] = ejec('parcial');
  const r = C.calcular(P, resp);
  assert.equal(r.nivel, 1);
  assert.ok(r.porNivel[2].score >= 0.75);
  assert.deepEqual(r.bloqueo.motivos.map((m) => m.id), ['N2-4']);
});

prueba('puntuación bajo 0.75 bloquea aunque las críticas cumplan', () => {
  const resp = responder(hasta(2), 'cumple');
  resp['N2-6'] = ejec('no'); resp['N2-7'] = ejec('no'); resp['N2-8'] = ejec('no');
  const r = C.calcular(P, resp);
  assert.equal(r.porNivel[2].score, 0.625);
  assert.equal(r.nivel, 1);
  const m = r.bloqueo.motivos.find((x) => x.tipo === 'puntuacion');
  assert.equal(m.falta, 1);
});

prueba('«cumple» sin evidencia cuenta 0.5', () => {
  const ef = C.valorEfectivo({ valor: 'cumple', texto: '  ', enlace: '', tipo: 'ejecucion' });
  assert.equal(ef.valor, 0.5);
  assert.equal(ef.motivo, 'sin_evidencia');
  const resp = responder((q) => q.nivel === 1, 'cumple');
  resp['N1-1'] = { valor: 'cumple', texto: '', enlace: '', tipo: 'ejecucion' };
  assert.equal(C.calcular(P, resp).nivel, 0);
});

prueba('«cumple» con evidencia solo de documento cuenta 0.5', () => {
  const ef = C.valorEfectivo({ valor: 'cumple', texto: 'Hay un PDF', tipo: 'documento' });
  assert.equal(ef.valor, 0.5);
  assert.equal(ef.motivo, 'solo_documento');
  const resp = responder(hasta(2), 'cumple');
  resp['N2-1'] = { valor: 'cumple', texto: 'Documento del flujo', tipo: 'documento' };
  const r = C.calcular(P, resp);
  assert.equal(r.nivel, 1);
  assert.equal(r.bloqueo.motivos[0].id, 'N2-1');
  assert.equal(r.bloqueo.motivos[0].motivo, 'solo_documento');
});

prueba('«cumple» con enlace y tipo ejecución vale 1', () => {
  const ef = C.valorEfectivo({ valor: 'cumple', texto: '', enlace: 'https://ejemplo.org', tipo: 'ejecucion' });
  assert.equal(ef.valor, 1);
});

prueba('«no aplica» se excluye del denominador', () => {
  const resp = responder(hasta(2), 'cumple');
  resp['N2-6'] = ejec('parcial'); resp['N2-7'] = ejec('na'); resp['N2-8'] = ejec('na');
  const r = C.calcular(P, resp);
  assert.equal(r.detalle[2].max, 6);
  assert.equal(r.porNivel[2].score, 0.9167);
  assert.equal(r.nivel, 2);
  // con «no» en lugar de «na» no se llegaría: 5.5/8 = 0.6875
  resp['N2-7'] = ejec('no'); resp['N2-8'] = ejec('no');
  assert.equal(C.calcular(P, resp).nivel, 1);
});

prueba('una crítica sin ejecución impide acreditar el nivel', () => {
  const resp = responder(hasta(2), 'cumple');
  resp['N2-5'] = ejec('na');
  assert.equal(C.calcular(P, resp).nivel, 1);
  assert.equal(C.calcular(P, responder(hasta(5), 'na')).nivel, 0);
});

prueba('respuestas sugeridas con evidencia de ejecución: nivel 1 y nivel 2 en 0.69', () => {
  const resp = {};
  P.forEach((q) => {
    resp[q.id] = q.sugerencia === 'cumple' ? ejec('cumple') : { valor: q.sugerencia };
  });
  const r = C.calcular(P, resp);
  assert.equal(r.nivel, 1);
  assert.equal(Math.round(r.porNivel[2].score * 100) / 100, 0.69);
  assert.equal(r.bloqueo.siguiente, 2);
  assert.deepEqual(r.bloqueo.motivos.map((m) => m.tipo), ['puntuacion']);
});

console.log('\n' + total + ' pruebas pasaron');
