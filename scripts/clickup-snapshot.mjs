// Instantánea anonimizada del sprint en ClickUp: solo conteos y porcentajes, sin nombres ni títulos.
// El token se lee de CLICKUP_TOKEN (secreto de GitHub Actions) o, en local, de ~/.clickup_token.
// Nunca se escribe en el repositorio ni se imprime.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

const LISTA = process.env.CLICKUP_LIST_ID || '1800450000002285';
const SALIDA = new URL('../datos/clickup.json', import.meta.url);

function leerToken() {
  if (process.env.CLICKUP_TOKEN && process.env.CLICKUP_TOKEN.trim()) return process.env.CLICKUP_TOKEN.trim();
  try { return readFileSync(homedir() + '/.clickup_token', 'utf8').trim(); } catch { return ''; }
}

const token = leerToken();
if (!token) {
  console.log('Sin token de ClickUp: no se actualiza datos/clickup.json.');
  process.exit(0);
}

async function pagina(n) {
  const res = await fetch(`https://api.clickup.com/api/v2/list/${LISTA}/task?include_closed=true&subtasks=true&page=${n}`, { headers: { Authorization: token } });
  if (!res.ok) throw new Error('ClickUp respondió ' + res.status);
  return (await res.json()).tasks || [];
}

const tareas = [];
for (let n = 0; n < 50; n++) {
  const t = await pagina(n);
  tareas.push(...t);
  if (t.length < 100) break;
}

const ahora = Date.now();
const contar = (arr) => arr.reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {});
const etiquetas = (t) => (t.tags || []).map((x) => x.name);
const equipos = ['integración', 'desarrollo', 'testing', 'documentación', 'cierre'];
const porcentaje = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);

let vencidasAbiertas = 0;
for (const t of tareas) {
  const vence = t.due_date ? Number(t.due_date) : null;
  const cerrada = ['completed', 'closed'].includes(t.status.status);
  if (!cerrada && vence && vence < ahora) vencidasAbiertas++;
}

const salida = {
  generado: new Date().toISOString(),
  fuente: 'ClickUp, lista del sprint. Solo agregados: sin nombres de personas ni títulos de tareas.',
  tareas: tareas.length,
  por_estado: contar(tareas.map((t) => t.status.status)),
  por_equipo: contar(tareas.flatMap((t) => etiquetas(t).filter((e) => equipos.includes(e)))),
  automaticas_bot: tareas.filter((t) => etiquetas(t).includes('auto')).length,
  con_fecha_limite_pct: porcentaje(tareas.filter((t) => t.due_date).length, tareas.length),
  con_dependencias: tareas.filter((t) => (t.dependencies || []).length).length,
  completadas_pct: porcentaje(tareas.filter((t) => ['completed', 'closed'].includes(t.status.status)).length, tareas.length),
  bloqueadas: tareas.filter((t) => t.status.status === 'blocked').length,
  vencidas_abiertas: vencidasAbiertas,
};
mkdirSync(new URL('../datos/', import.meta.url), { recursive: true });
writeFileSync(SALIDA, JSON.stringify(salida, null, 1) + '\n');
console.log('datos/clickup.json actualizado: ' + salida.tareas + ' tareas.');
