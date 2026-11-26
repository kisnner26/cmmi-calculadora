/* Actividad pública del flujo de integración. El corte del sprint permanece reproducible. */
(() => {
  const api = 'https://api.github.com/repos/Nell16/sistema-evaluaciones/actions/workflows/ci.yml/runs?branch=main&per_page=5';
  const estados = { success: 'Correcta', failure: 'Fallida', cancelled: 'Cancelada', skipped: 'Omitida', queued: 'En cola', in_progress: 'En curso', timed_out: 'Tiempo agotado', action_required: 'Requiere atención' };
  const fecha = new Intl.DateTimeFormat('es-NI', { dateStyle: 'short', timeStyle: 'short' });
  let ultimaConsulta = null;

  class ActividadCI extends HTMLElement {
    connectedCallback() {
      this.innerHTML = '<section class="actividad"><div class="actividad-cab"><div><p class="micro">GitHub Actions · main</p><h3>Actividad de integración</h3></div><button type="button" class="chip">Actualizar</button></div><p class="micro" role="status"></p><ol></ol></section>';
      this.control = new AbortController();
      this.querySelector('button').onclick = () => this.consultar();
      if (ultimaConsulta) this.mostrar();
      if (!ultimaConsulta || Date.now() - ultimaConsulta.hora >= 60000) this.consultar();
      this.timer = setInterval(() => { if (!document.hidden) this.consultar(); }, 60000);
    }

    disconnectedCallback() {
      clearInterval(this.timer);
      this.control.abort();
    }

    mostrar() {
      const lista = this.querySelector('ol');
      lista.replaceChildren();
      for (const run of ultimaConsulta.runs) {
        const item = document.createElement('li');
        const enlace = document.createElement('a');
        enlace.href = 'https://github.com/Nell16/sistema-evaluaciones/actions/runs/' + run.id;
        enlace.target = '_blank';
        enlace.rel = 'noopener';
        enlace.textContent = 'Ejecución #' + run.run_number;
        const detalle = document.createElement('span');
        detalle.textContent = (estados[run.conclusion || run.status] || 'Otro estado') + ' · ' + fecha.format(new Date(run.created_at));
        item.append(enlace, detalle);
        lista.append(item);
      }
      this.querySelector('[role=status]').textContent = (ultimaConsulta.runs.length ? 'Última consulta' : 'Sin ejecuciones · consulta') + ' ' + fecha.format(ultimaConsulta.hora);
    }

    async consultar() {
      const boton = this.querySelector('button');
      if (boton.disabled) return;
      boton.disabled = true;
      try {
        this.querySelector('[role=status]').textContent = 'Consultando GitHub…';
        const res = await fetch(api, { signal: this.control.signal });
        if (!res.ok) throw new Error(String(res.status));
        const datos = await res.json();
        ultimaConsulta = { hora: Date.now(), runs: datos.workflow_runs };
        this.mostrar();
      } catch (error) {
        if (this.control.signal.aborted) return;
        this.querySelector('[role=status]').textContent = 'GitHub no disponible.' + (ultimaConsulta ? ' Últimos datos del ' + fecha.format(ultimaConsulta.hora) : ' Puedes consultar el corte del sprint debajo.');
      } finally {
        boton.disabled = false;
      }
    }
  }

  customElements.define('actividad-ci', ActividadCI);
})();
