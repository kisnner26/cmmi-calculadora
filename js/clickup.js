/* Estado del sprint en ClickUp: lee datos/clickup.json, generado por una acción programada
   con el token guardado como secreto de GitHub. El navegador nunca ve ninguna credencial. */
(() => {
  const fecha = new Intl.DateTimeFormat('es-NI', { dateStyle: 'short', timeStyle: 'short' });
  const estados = { completed: 'Completadas', Closed: 'Cerradas', 'in review': 'En revisión', 'in progress': 'En progreso', Open: 'Abiertas', pending: 'Pendientes', blocked: 'Bloqueadas' };
  const orden = ['completed', 'Closed', 'in review', 'in progress', 'Open', 'pending', 'blocked'];

  class EstadoClickUp extends HTMLElement {
    connectedCallback() {
      this.innerHTML = '<section class="actividad clickup"><div class="actividad-cab"><div><p class="micro">ClickUp · sprint 03</p><h3>Seguimiento de tareas</h3></div></div><p class="micro" role="status">Cargando…</p><div class="cu-cuerpo"></div></section>';
      this.cargar();
    }

    async cargar() {
      const estado = this.querySelector('[role=status]');
      try {
        const res = await fetch('datos/clickup.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error(String(res.status));
        const d = await res.json();
        estado.textContent = 'Instantánea del ' + fecha.format(new Date(d.generado)) + ' · se actualiza cada 6 horas, sin nombres ni títulos.';
        this.querySelector('.cu-cuerpo').replaceChildren(...this.armar(d));
      } catch {
        estado.textContent = 'Aún no hay una instantánea de ClickUp publicada. Consulta el corte del sprint debajo.';
      }
    }

    armar(d) {
      const cifras = document.createElement('div');
      cifras.className = 'cu-cifras';
      for (const [valor, rotulo] of [[d.tareas, 'tareas'], [d.completadas_pct + ' %', 'completadas'], [d.bloqueadas, 'bloqueadas'], [d.vencidas_abiertas, 'vencidas y abiertas'], [d.automaticas_bot, 'creadas por el bot']]) {
        const c = document.createElement('div');
        const v = document.createElement('strong');
        v.textContent = valor;
        const r = document.createElement('span');
        r.textContent = rotulo;
        c.append(v, r);
        cifras.append(c);
      }
      const barras = document.createElement('ul');
      barras.className = 'cu-barras';
      const max = Math.max(1, ...Object.values(d.por_estado));
      for (const k of orden.filter((x) => d.por_estado[x] !== undefined)) {
        const li = document.createElement('li');
        const nom = document.createElement('span');
        nom.textContent = estados[k];
        const barra = document.createElement('i');
        barra.style.setProperty('--w', (100 * d.por_estado[k] / max).toFixed(1) + '%');
        const n = document.createElement('b');
        n.textContent = d.por_estado[k];
        li.append(nom, barra, n);
        barras.append(li);
      }
      return [cifras, barras];
    }
  }

  customElements.define('estado-clickup', EstadoClickUp);
})();
