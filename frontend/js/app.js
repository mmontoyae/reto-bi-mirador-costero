/* ============================================================
   Mirador Costero BI — lógica del tablero
   Consume la API del backend (conexión real a PostgreSQL).
   ============================================================ */
"use strict";

const C = {
  rec: "#0aac23", noRec: "#8795a8",
  escBase: "#338ced", escAltera: "#e76624", escConserva: "#00a888",
  teal: "#2dd4bf", ink: "#eaf0f7", ink2: "#9fb0c3",
  grid: "#2a3850", baseline: "#3a4a63", surface: "#1b2433",
};
const ESC_COLOR = { base: C.escBase, prueba_altera: C.escAltera, prueba_conserva: C.escConserva };
const KPI_COLOR = { evaluados: "#338ced", recomendados: "#0aac23", tasa: "#2dd4bf",
                    indice: "#9887ef", lluvia: "#e76624", variacion: "#fbb315" };

// Estado de la interfaz
const estado = {
  escenario: "base", provincias: [], clasificacion: "todos",
  uLluvia: 90, uPoblacion: 30000, default: { lluvia: 90, poblacion: 30000 },
};
const charts = {};

// ---------- utilidades ----------
const $ = (s) => document.querySelector(s);
const api = async (url) => {
  const r = await fetch(url);
  if (!r.ok) {
    let d = "Error de servicio";
    try { d = (await r.json()).detail || d; } catch (e) {}
    throw new Error(d);
  }
  return r.json();
};
const nfmt = (n) => (n === null || n === undefined) ? "—" : n.toLocaleString("es-EC");
const corto = (c) => c.replace("Cantón ", "");

function mostrarCarga(v) { $("#estado-carga").classList.toggle("oculto", !v); }
function mostrarError(msg) {
  $("#error-texto").textContent = msg;
  $("#estado-error").classList.toggle("oculto", !msg);
  $("#contenido").classList.toggle("oculto", !!msg);
}

// ---------- inicialización ----------
async function init() {
  Chart.defaults.color = C.ink2;
  Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', sans-serif";
  Chart.defaults.font.size = 12;
  Chart.register(lineasUmbral);

  try {
    const salud = await api("/api/salud");
    marcarConexion(salud.estado === "ok");
  } catch (e) { marcarConexion(false); }

  try {
    const meta = await api("/api/meta");
    estado.default = meta.umbrales_default;
    estado.uLluvia = meta.umbrales_default.lluvia;
    estado.uPoblacion = meta.umbrales_default.poblacion;
    poblarControles(meta);
    $("#chip-actualizacion").textContent = "actualizado " + meta.actualizacion.replace("T", " ");
  } catch (e) { mostrarError("No se pudo conectar con la base de datos. " + e.message); return; }

  conectarEventos();
  await refrescar();
  await cargarComparacion();
}

function marcarConexion(ok) {
  const el = $("#estado-conexion");
  el.textContent = ok ? "base de datos conectada" : "sin conexión";
  el.className = "chip " + (ok ? "chip-ok" : "chip-bad");
}

function poblarControles(meta) {
  const se = $("#sel-escenario");
  se.innerHTML = meta.escenarios.map(e => `<option value="${e.id}">${e.nombre}</option>`).join("");
  const sp = $("#sel-provincia");
  sp.innerHTML = meta.provincias.map(p => `<option value="${p}">${p}</option>`).join("");
  sp.size = Math.min(meta.provincias.length, 4);
  $("#sl-lluvia").value = estado.uLluvia; $("#val-lluvia").textContent = estado.uLluvia;
  $("#sl-poblacion").value = estado.uPoblacion; $("#val-poblacion").textContent = nfmt(estado.uPoblacion);
}

function conectarEventos() {
  $("#sel-escenario").addEventListener("change", e => { estado.escenario = e.target.value; refrescar(); });
  $("#sel-provincia").addEventListener("change", e => {
    estado.provincias = Array.from(e.target.selectedOptions).map(o => o.value); refrescar();
  });
  $("#sel-clasificacion").addEventListener("change", e => { estado.clasificacion = e.target.value; refrescar(); });
  $("#btn-reset").addEventListener("click", resetTodo);
  $("#btn-reintentar").addEventListener("click", () => { mostrarError(""); refrescar(); });

  const onSlider = () => {
    estado.uLluvia = +$("#sl-lluvia").value;
    estado.uPoblacion = +$("#sl-poblacion").value;
    $("#val-lluvia").textContent = estado.uLluvia;
    $("#val-poblacion").textContent = nfmt(estado.uPoblacion);
    refrescar();
  };
  $("#sl-lluvia").addEventListener("input", debounce(onSlider_wrap, 120));
  $("#sl-poblacion").addEventListener("input", debounce(onSlider_wrap, 120));
  function onSlider_wrap() { onSlider(); }
  $("#btn-reset-sim").addEventListener("click", () => {
    estado.uLluvia = estado.default.lluvia; estado.uPoblacion = estado.default.poblacion;
    $("#sl-lluvia").value = estado.uLluvia; $("#sl-poblacion").value = estado.uPoblacion;
    $("#val-lluvia").textContent = estado.uLluvia; $("#val-poblacion").textContent = nfmt(estado.uPoblacion);
    refrescar();
  });
  $("#drill-cerrar").addEventListener("click", cerrarDrill);
  $("#drill-fondo").addEventListener("click", cerrarDrill);
}

function resetTodo() {
  estado.escenario = "base"; estado.provincias = []; estado.clasificacion = "todos";
  estado.uLluvia = estado.default.lluvia; estado.uPoblacion = estado.default.poblacion;
  $("#sel-escenario").value = "base";
  Array.from($("#sel-provincia").options).forEach(o => o.selected = false);
  $("#sel-clasificacion").value = "todos";
  $("#sl-lluvia").value = estado.uLluvia; $("#sl-poblacion").value = estado.uPoblacion;
  $("#val-lluvia").textContent = estado.uLluvia; $("#val-poblacion").textContent = nfmt(estado.uPoblacion);
  cerrarDrill();
  refrescar();
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// ---------- refresco principal ----------
async function refrescar() {
  mostrarError("");
  const qs = new URLSearchParams({
    escenario: estado.escenario, u_lluvia: estado.uLluvia, u_poblacion: estado.uPoblacion,
    clasificacion: estado.clasificacion,
  });
  if (estado.provincias.length) qs.set("provincias", estado.provincias.join(","));

  mostrarCarga(true);
  try {
    const [t, sim] = await Promise.all([
      api("/api/tablero?" + qs.toString()),
      api("/api/simulador?" + new URLSearchParams({
        escenario: estado.escenario, u_lluvia: estado.uLluvia, u_poblacion: estado.uPoblacion,
        ...(estado.provincias.length ? { provincias: estado.provincias.join(",") } : {}),
      }).toString()),
    ]);
    pintarKpis(t.kpis);
    pintarRanking(t.graficos.ranking);
    pintarDispersion(t.graficos.dispersion);
    pintarProvincia(t.graficos.provincia);
    pintarTabla(t.tabla);
    pintarSimulador(sim);
    pintarHallazgos(t);
    actualizarChips();
  } catch (e) {
    mostrarError(e.message);
  } finally {
    mostrarCarga(false);
  }
}

function actualizarChips() {
  const esSim = estado.uLluvia !== estado.default.lluvia || estado.uPoblacion !== estado.default.poblacion;
  const chip = $("#chip-umbrales");
  chip.textContent = `regla: lluvia ≤ ${estado.uLluvia}% · población ≥ ${nfmt(estado.uPoblacion)}` + (esSim ? "  (simulación)" : "");
  chip.className = "chip " + (esSim ? "chip-ok" : "chip-ghost");
}

// ---------- KPIs ----------
function pintarKpis(kpis) {
  $("#kpis").innerHTML = kpis.map(k => {
    let val, cls = "";
    if (k.formato === "porcentaje") val = `${k.valor}<span class="u">%</span>`;
    else if (k.formato === "signo") { const s = k.valor > 0 ? "+" : ""; val = s + k.valor; cls = k.valor > 0 ? "pos" : (k.valor < 0 ? "neg" : ""); }
    else if (k.formato === "decimal") val = k.valor;
    else val = nfmt(k.valor);
    return `<div class="kpi" style="--c:${KPI_COLOR[k.clave] || C.teal}" title="${k.ayuda}">
      <div class="k-tit">${k.titulo}</div>
      <div class="k-val ${cls}">${val}</div></div>`;
  }).join("");
}

// ---------- Gráfico 1: ranking (barras ordenadas) ----------
function pintarRanking(g) {
  const colores = g.recomendado.map(r => r ? C.rec : C.noRec);
  const data = {
    labels: g.labels,
    datasets: [{ label: "Índice de comodidad", data: g.valores, backgroundColor: colores,
      borderRadius: 4, borderSkipped: false, maxBarThickness: 22 }],
  };
  const opts = ejesComunes({
    indexAxis: "y",
    scales: {
      x: { title: { display: true, text: "Índice de comodidad" }, grid: { color: C.grid }, beginAtZero: true },
      y: { grid: { display: false } },
    },
    plugins: { legend: { display: false }, tooltip: { callbacks: {
      afterLabel: (ctx) => g.recomendado[ctx.dataIndex] ? "✔ Recomendado" : "No recomendado" } } },
  });
  render("g-ranking", "bar", data, opts);
}

// ---------- Gráfico 2: dispersión (mapa de decisión) ----------
function pintarDispersion(g) {
  const rec = g.puntos.filter(p => p.recomendado);
  const no = g.puntos.filter(p => !p.recomendado);
  const mk = (arr) => arr.map(p => ({ x: p.x, y: p.y, canton: p.canton }));
  const data = { datasets: [
    { label: "Recomendado", data: mk(rec), backgroundColor: C.rec, pointRadius: 7, pointHoverRadius: 9 },
    { label: "No recomendado", data: mk(no), backgroundColor: C.noRec, pointRadius: 7, pointHoverRadius: 9 },
  ]};
  const opts = ejesComunes({
    umbrales: { lluvia: g.umbral_lluvia, poblacion: g.umbral_poblacion },
    scales: {
      x: { title: { display: true, text: "Probabilidad de lluvia (%)" }, grid: { color: C.grid }, suggestedMin: 60, suggestedMax: 102 },
      y: { title: { display: true, text: "Población de la cabecera" }, grid: { color: C.grid },
           ticks: { callback: (v) => v >= 1000 ? (v/1000) + "k" : v } },
    },
    plugins: { legend: { display: true, position: "top" }, tooltip: { callbacks: {
      label: (ctx) => `${ctx.raw.canton}: lluvia ${ctx.raw.x}%, población ${nfmt(ctx.raw.y)}` } } },
  });
  render("g-dispersion", "scatter", data, opts);
}

// ---------- Gráfico 3: composición por provincia (barras apiladas) ----------
function pintarProvincia(g) {
  const data = { labels: g.labels, datasets: [
    { label: "Recomendados", data: g.recomendados, backgroundColor: C.rec, borderRadius: 4, borderSkipped: false, stack: "s" },
    { label: "No recomendados", data: g.no_recomendados, backgroundColor: C.noRec, borderRadius: 4, borderSkipped: false, stack: "s" },
  ]};
  const opts = ejesComunes({
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, grid: { color: C.grid }, beginAtZero: true, ticks: { stepSize: 1 },
           title: { display: true, text: "N.º de destinos" } },
    },
    plugins: { legend: { display: true, position: "top" } },
  });
  render("g-provincia", "bar", data, opts);
}

// ---------- Tabla de detalle ----------
function pintarTabla(filas) {
  const vacio = filas.length === 0;
  $("#tabla-vacia").classList.toggle("oculto", !vacio);
  const t = $("#tabla-detalle");
  if (vacio) { t.innerHTML = ""; return; }
  t.innerHTML = `
    <thead><tr>
      <th>#</th><th>Cantón</th><th>Provincia</th>
      <th class="num">Población</th><th class="num">T.máx °C</th>
      <th class="num">Lluvia %</th><th class="num">Índice</th><th>Clasificación</th>
    </tr></thead>
    <tbody>${filas.map(f => `
      <tr data-canton="${corto(f.canton)}">
        <td>${f.prioridad ? `<span class="prio">${f.prioridad}</span>` : "—"}</td>
        <td>${corto(f.canton)}</td><td>${f.provincia}</td>
        <td class="num">${nfmt(f.poblacion_cabecera)}</td>
        <td class="num">${f.temp_max_prom}</td>
        <td class="num">${f.lluvia_prob_max}</td>
        <td class="num">${f.indice_comodidad}</td>
        <td>${f.recomendado ? '<span class="badge badge-si">Recomendado</span>' : '<span class="badge badge-no">No</span>'}</td>
      </tr>`).join("")}</tbody>`;
  t.querySelectorAll("tbody tr").forEach(tr =>
    tr.addEventListener("click", () => abrirDrill(tr.dataset.canton)));
}

// ---------- Simulador ----------
function pintarSimulador(sim) {
  $("#sim-original").textContent = sim.seleccion_original;
  $("#sim-simulada").textContent = sim.seleccion_simulada;
  $("#sim-sub-umbrales").textContent = `umbrales ${sim.umbrales_simulados.lluvia}% · ${nfmt(sim.umbrales_simulados.poblacion)}`;
  $("#sim-entran").textContent = sim.entran.length ? sim.entran.join(", ") : "ninguno";
  $("#sim-salen").textContent = sim.salen.length ? sim.salen.join(", ") : "ninguno";
}

// ---------- Comparación de escenarios ----------
async function cargarComparacion() {
  try {
    const c = await api("/api/comparacion");
    const data = { labels: c.escenarios.map(e => e.nombre), datasets: [{
      label: "Destinos recomendados", data: c.escenarios.map(e => e.recomendados),
      backgroundColor: c.escenarios.map(e => ESC_COLOR[e.id]), borderRadius: 4, borderSkipped: false, maxBarThickness: 64,
    }]};
    const opts = ejesComunes({
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: C.grid }, ticks: { stepSize: 1 },
        title: { display: true, text: "Recomendados" } } },
      plugins: { legend: { display: false }, tooltip: {} },
    });
    render("g-comparacion", "bar", data, opts);

    const t = $("#tabla-comparacion");
    t.innerHTML = `
      <thead><tr><th>Cantón</th><th class="num">Base</th><th class="num">Altera</th><th class="num">Conserva</th></tr></thead>
      <tbody>${c.matriz.map(r => `
        <tr><td>${r.canton}</td>
          <td class="num">${r.base ?? "—"}</td>
          <td class="num ${clsDif(r.dif.prueba_altera)}">${r.prueba_altera ?? "—"}</td>
          <td class="num ${clsDif(r.dif.prueba_conserva)}">${r.prueba_conserva ?? "—"}</td>
        </tr>`).join("")}</tbody>`;
  } catch (e) { /* la comparación no bloquea el tablero */ }
}
function clsDif(d) { return d === "sale" ? "dif-sale" : d === "entra" ? "dif-entra" : d === "cambia" ? "dif-cambia" : ""; }

// ---------- Hallazgos (dinámicos sobre lo mostrado) ----------
function pintarHallazgos(t) {
  const rec = t.tabla.filter(f => f.recomendado).sort((a, b) => a.prioridad - b.prioridad);
  const top = rec[0];
  const esSim = t.es_simulacion;
  let h = "";
  if (top) {
    h += `<div class="hallazgo"><h4>1 · Destino prioritario</h4>
      <p><span class="dato">${corto(top.canton)}</span> encabeza con índice <span class="dato">${top.indice_comodidad}</span>,
      lluvia <span class="dato">${top.lluvia_prob_max}%</span> y población <span class="dato">${nfmt(top.poblacion_cabecera)}</span>.</p>
      <p>Indicador: ranking de comodidad · Escenario: ${t.escenario.nombre}${esSim ? " (simulación)" : ""}.</p></div>`;
  }
  h += `<div class="hallazgo"><h4>2 · Alcance de la regla</h4>
    <p>De <span class="dato">${t.n_evaluados}</span> destinos evaluados, solo <span class="dato">${t.n_recomendados}</span> cumplen
    simultáneamente lluvia ≤ ${t.umbrales.lluvia}% y población ≥ ${nfmt(t.umbrales.poblacion)}.</p>
    <p>Indicador: tasa de recomendación · Limitación: el pronóstico es puntual para el fin de semana.</p></div>`;
  h += `<div class="hallazgo accion"><h4>Acción recomendada</h4>
    <p>Priorizar la salida hacia <span class="dato">${top ? corto(top.canton) : "los destinos recomendados"}</span>
    y mantener como alternativas los demás destinos recomendados. Responsable: quien planifica la salida.
    Reevaluar si el pronóstico de lluvia cambia (los umbrales se ajustan en el simulador).</p>
    <p>No se atribuye causalidad: es una priorización descriptiva a partir de los datos disponibles.</p></div>`;
  $("#hallazgos").innerHTML = h;
}

// ---------- Drill-down ----------
async function abrirDrill(cantonCorto) {
  try {
    const qs = new URLSearchParams({ u_lluvia: estado.uLluvia, u_poblacion: estado.uPoblacion });
    const d = await api(`/api/detalle/${estado.escenario}/${encodeURIComponent(cantonCorto)}?` + qs);
    $("#drill-titulo").textContent = corto(d.canton);
    $("#drill-cuerpo").innerHTML = `
      <dl>
        <dt>Provincia</dt><dd>${d.provincia}</dd>
        <dt>Cabecera</dt><dd>${d.cabecera}</dd>
        <dt>Población cabecera</dt><dd>${nfmt(d.poblacion_cabecera)}</dd>
        <dt>Temp. máx. prom.</dt><dd>${d.temp_max_prom} °C</dd>
        <dt>Prob. lluvia máx.</dt><dd>${d.lluvia_prob_max}%</dd>
        <dt>Precip. total</dt><dd>${d.precip_total} mm</dd>
        <dt>Índice de comodidad</dt><dd>${d.indice_comodidad}</dd>
        <dt>Prioridad</dt><dd>${d.prioridad ?? "—"}</dd>
      </dl>
      <div class="motivo ${d.recomendado ? "ok" : "no"}">${d.motivos.texto}</div>`;
    $("#drill").classList.remove("oculto");
    $("#drill-fondo").classList.remove("oculto");
  } catch (e) { /* ignora */ }
}
function cerrarDrill() { $("#drill").classList.add("oculto"); $("#drill-fondo").classList.add("oculto"); }

// ---------- helpers de gráficos ----------
function ejesComunes(extra) {
  const base = {
    responsive: true, maintainAspectRatio: false,
    animation: { duration: 350 },
    plugins: { legend: { labels: { color: C.ink2, usePointStyle: true, boxWidth: 8 } } },
  };
  return deepMerge(base, extra);
}
function render(id, type, data, options) {
  if (charts[id]) { charts[id].data = data; charts[id].options = options; charts[id].update(); return; }
  charts[id] = new Chart(document.getElementById(id), { type, data, options });
}
function deepMerge(a, b) {
  const o = Array.isArray(a) ? [...a] : { ...a };
  for (const k in b) {
    if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && typeof o[k] === "object") o[k] = deepMerge(o[k], b[k]);
    else o[k] = b[k];
  }
  return o;
}

// Plugin: líneas de umbral en el mapa de decisión (muestra la región recomendada)
const lineasUmbral = {
  id: "lineasUmbral",
  afterDatasetsDraw(chart, args, opts) {
    const u = chart.options.umbrales; if (!u) return;
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
    // vertical: umbral de lluvia
    const px = x.getPixelForValue(u.lluvia);
    if (px >= a.left && px <= a.right) {
      ctx.strokeStyle = "rgba(251,179,21,.8)"; ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
      etiqueta(ctx, `lluvia ${u.lluvia}%`, px, a.top + 12, "#fbb315");
    }
    // horizontal: umbral de población
    const py = y.getPixelForValue(u.poblacion);
    if (py >= a.top && py <= a.bottom) {
      ctx.strokeStyle = "rgba(45,212,191,.8)"; ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
      etiqueta(ctx, `pobl. ${(u.poblacion/1000)}k`, a.right - 54, py - 6, "#2dd4bf");
    }
    ctx.restore();
  },
};
function etiqueta(ctx, txt, x, y, color) {
  ctx.setLineDash([]); ctx.font = "11px system-ui"; ctx.fillStyle = color; ctx.fillText(txt, x + 4, y);
}

document.addEventListener("DOMContentLoaded", init);
