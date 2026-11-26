# calculadora de autoevaluación cmmi

autoevaluación cmmi del proceso de integración y gestión de configuración del proyecto sistema-evaluaciones (uam, sprint 03). el nivel solo sube con evidencia de ejecución: tener documentos o herramientas no basta.

**[abrir la calculadora](https://kisnner26.github.io/cmmi-calculadora/)**

![delimitación del proceso](docs/img/proceso.jpg)
![resultado](docs/img/resultado.jpg)

## qué hace

- tres fases: preparar el proceso y sus evidencias, evaluar las prácticas y presentar el plan y el informe.
- recorrido de una pregunta por vez o lista completa con filtros. el perfil cualitativo permite volver desde cada categoría a sus preguntas.
- delimita el proceso, su alcance y el contexto (up, requisitos, uml, pruebas y gestión).
- 22 preguntas observables por nivel (1 a 5) y área de práctica, con la evidencia esperada y el dato real del repositorio y de clickup.
- calcula el nivel de forma escalonada: críticas cumplidas con evidencia de ejecución y al menos 75 % por nivel.
- panel en tiempo real, simulador «¿y si…?», mapa de calor, camino al siguiente nivel y versiones comparables.
- fortalezas, brechas y acciones de mejora editables, e informe en markdown, json o impresión.

## datos

en evidencias, la calculadora consulta las cinco ejecuciones más recientes de ci en la rama principal del proyecto evaluado. usa la api pública de github sin credenciales, al abrir la sección y cada minuto mientras está visible. cada ejecución enlaza al registro original. el resultado académico usa las respuestas guardadas y conserva el corte del sprint como referencia.

`datos/evidencias.json` es una instantánea anonimizada (sin nombres de personas) de github, clickup y las reglas de hilo, del 26 de noviembre de 2026.

## pruebas

```bash
node js/calculo.test.mjs
```
