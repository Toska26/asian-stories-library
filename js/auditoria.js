let reporteAuditoria = null;
let categoriaActual = "fechasDesfasadas";
let categoriaMantenimientoActual = "especialesPorMigrar";
let colaRevision = [];
let indiceCola = -1;

const CATEGORIAS_AUDITORIA = {
  fechasDesfasadas: "Fechas desfasadas",
  enEmision: "En emisión",
  proximosYAnunciados: "Próximos / Anunciados"
};

const CATEGORIAS_MANTENIMIENTO = {
  especialesPorMigrar: "Especiales por migrar",
  repartoSinPR: "Reparto sin PR",
  sinPortada: "Sin portada",
  sinSinopsis: "Sin sinopsis",
  sinPersonas: "Sin reparto",
  sinEntidades: "Sin entidades",
  codigosRotos: "Códigos rotos",
  erroresJson: "Errores en JSON",
  revisados: "Dramas revisados"
};

const ETIQUETAS_CATEGORIAS = {
  ...CATEGORIAS_AUDITORIA,
  ...CATEGORIAS_MANTENIMIENTO
};

function obtenerTotalDramasReferencia() {
  if (reporteAuditoria && typeof reporteAuditoria.totalDramas === "number" && reporteAuditoria.totalDramas > 0) {
    return reporteAuditoria.totalDramas;
  }
  return Array.isArray(maestros?.BIBLIOTECA) ? maestros.BIBLIOTECA.length : 0;
}

function obtenerConteoCategoria(clave) {
  if (!reporteAuditoria) return 0;
  const total = obtenerTotalDramasReferencia();

  if (clave === "revisados") {
    const rev = (reporteAuditoria.resumen && typeof reporteAuditoria.resumen.revisados === "number")
      ? reporteAuditoria.resumen.revisados
      : ((reporteAuditoria.listas && Array.isArray(reporteAuditoria.listas.revisados))
          ? reporteAuditoria.listas.revisados.length
          : (typeof reporteAuditoria.totalRevisados === "number" ? reporteAuditoria.totalRevisados : 0));
    return `${rev} / ${total}`;
  }

  if (reporteAuditoria.resumen && typeof reporteAuditoria.resumen[clave] === "number") {
    return reporteAuditoria.resumen[clave];
  }
  if (reporteAuditoria.listas && Array.isArray(reporteAuditoria.listas[clave])) {
    return reporteAuditoria.listas[clave].length;
  }
  return 0;
}

async function cargarAuditoria() {
  const metaEl = document.getElementById("audit-meta");
  const mantMetaEl = document.getElementById("mant-meta");
  const totalCatalogo = Array.isArray(maestros?.BIBLIOTECA) ? maestros.BIBLIOTECA.length : 0;

  try {
    reporteAuditoria = await fetchJsonSinCache("auditoria/pendientes.json");
  } catch (e) {
    reporteAuditoria = {
      fechaReferencia: new Date().toISOString().slice(0, 10),
      totalDramas: totalCatalogo,
      resumen: {},
      listas: {}
    };
  }

  if (!reporteAuditoria.resumen || typeof reporteAuditoria.resumen !== "object") {
    reporteAuditoria.resumen = {};
  }
  if (!reporteAuditoria.listas || typeof reporteAuditoria.listas !== "object") {
    reporteAuditoria.listas = {};
  }

  // Compatibilidad con claves previas si existieran
  if (reporteAuditoria.listas.repartoSinVincular && !reporteAuditoria.listas.repartoSinPR) {
    reporteAuditoria.listas.repartoSinPR = reporteAuditoria.listas.repartoSinVincular;
  }
  if (typeof reporteAuditoria.resumen.repartoSinVincular === "number" && typeof reporteAuditoria.resumen.repartoSinPR !== "number") {
    reporteAuditoria.resumen.repartoSinPR = reporteAuditoria.resumen.repartoSinVincular;
  }

  const totalReferencia = obtenerTotalDramasReferencia();
  const textoMeta = `Última auditoría: ${reporteAuditoria.fechaReferencia || "—"} · Total catálogo: ${totalReferencia} fichas`;
  if (metaEl) metaEl.textContent = textoMeta;
  if (mantMetaEl) mantMetaEl.textContent = textoMeta;

  if (!Object.prototype.hasOwnProperty.call(CATEGORIAS_AUDITORIA, categoriaActual)) {
    categoriaActual = "fechasDesfasadas";
  }
  if (!Object.prototype.hasOwnProperty.call(CATEGORIAS_MANTENIMIENTO, categoriaMantenimientoActual)) {
    categoriaMantenimientoActual = "especialesPorMigrar";
  }

  renderizarKpisAuditoria();
  renderizarTablaAuditoria();
  renderizarKpisMantenimiento();
  renderizarTablaMantenimiento();
}

function renderizarKpisAuditoria() {
  const kpiCont = document.getElementById("kpi-container");
  if (!kpiCont || !reporteAuditoria) return;

  const claves = Object.keys(CATEGORIAS_AUDITORIA);
  if (!claves.includes(categoriaActual)) {
    categoriaActual = claves[0];
  }

  kpiCont.innerHTML = claves.map(clave => {
    const count = obtenerConteoCategoria(clave);
    const active = clave === categoriaActual ? "active" : "";
    return `
      <button type="button" class="kpi-btn ${active}" onclick="seleccionarCategoria('${escaparHtml(clave)}')">
        <span class="num">${escaparHtml(String(count))}</span>
        <span class="lbl">${escaparHtml(CATEGORIAS_AUDITORIA[clave])}</span>
      </button>
    `;
  }).join("");
}

function seleccionarCategoria(clave) {
  if (!Object.prototype.hasOwnProperty.call(CATEGORIAS_AUDITORIA, clave)) return;
  categoriaActual = clave;
  renderizarKpisAuditoria();
  renderizarTablaAuditoria();
}

function renderizarTablaAuditoria() {
  const tbody = document.getElementById("audit-tbody");
  const titleEl = document.getElementById("audit-table-title");
  if (!tbody || !reporteAuditoria) return;

  const inputFiltro = document.getElementById("audit-filter-input");
  const filtro = normalizarTextoBusqueda(inputFiltro ? inputFiltro.value : "");
  const lista = (reporteAuditoria.listas && Array.isArray(reporteAuditoria.listas[categoriaActual]))
    ? reporteAuditoria.listas[categoriaActual]
    : [];

  if (titleEl) {
    titleEl.textContent = `${CATEGORIAS_AUDITORIA[categoriaActual] || categoriaActual} (${lista.length})`;
  }

  const filtrada = filtro
    ? lista.filter(item =>
        [item.codigo, item.titulo, item.motivo, item.estado]
          .map(normalizarTextoBusqueda)
          .some(v => v.includes(filtro))
      )
    : lista;

  if (filtrada.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:20px;">No hay elementos en esta categoría.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrada.map(item => `
    <tr>
      <td><strong>${escaparHtml(item.codigo || "—")}</strong></td>
      <td>${escaparHtml(item.titulo || "—")}</td>
      <td>${escaparHtml(item.anio || "—")}</td>
      <td><span class="badge">${escaparHtml(item.estado || "—")}</span></td>
      <td>${escaparHtml(item.motivo || "")}</td>
      <td>
        <button type="button" class="btn btn-primary btn-sm" onclick="abrirDesdeAuditoria('${escaparHtml(item.codigo)}')">✏️ Editar aquí</button>
      </td>
    </tr>
  `).join("");
}

function renderizarKpisMantenimiento() {
  const kpiCont = document.getElementById("mant-kpi-container");
  if (!kpiCont || !reporteAuditoria) return;

  const claves = Object.keys(CATEGORIAS_MANTENIMIENTO);
  if (!claves.includes(categoriaMantenimientoActual)) {
    categoriaMantenimientoActual = claves[0];
  }

  kpiCont.innerHTML = claves.map(clave => {
    const count = obtenerConteoCategoria(clave);
    const active = clave === categoriaMantenimientoActual ? "active" : "";
    return `
      <button type="button" class="kpi-btn ${active}" onclick="seleccionarCategoriaMantenimiento('${escaparHtml(clave)}')">
        <span class="num">${escaparHtml(String(count))}</span>
        <span class="lbl">${escaparHtml(CATEGORIAS_MANTENIMIENTO[clave])}</span>
      </button>
    `;
  }).join("");
}

function seleccionarCategoriaMantenimiento(clave) {
  if (!Object.prototype.hasOwnProperty.call(CATEGORIAS_MANTENIMIENTO, clave)) return;
  categoriaMantenimientoActual = clave;
  renderizarKpisMantenimiento();
  renderizarTablaMantenimiento();
}

function renderizarTablaMantenimiento() {
  const tbody = document.getElementById("mant-tbody");
  const titleEl = document.getElementById("mant-table-title");
  if (!tbody || !reporteAuditoria) return;

  const inputFiltro = document.getElementById("mant-filter-input");
  const filtro = normalizarTextoBusqueda(inputFiltro ? inputFiltro.value : "");
  const lista = (reporteAuditoria.listas && Array.isArray(reporteAuditoria.listas[categoriaMantenimientoActual]))
    ? reporteAuditoria.listas[categoriaMantenimientoActual]
    : [];

  if (titleEl) {
    titleEl.textContent = `${CATEGORIAS_MANTENIMIENTO[categoriaMantenimientoActual] || categoriaMantenimientoActual} (${lista.length})`;
  }

  const filtrada = filtro
    ? lista.filter(item =>
        [item.codigo, item.titulo, item.motivo, item.estado]
          .map(normalizarTextoBusqueda)
          .some(v => v.includes(filtro))
      )
    : lista;

  if (filtrada.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:20px;">No hay elementos en esta categoría.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrada.map(item => `
    <tr>
      <td><strong>${escaparHtml(item.codigo || "—")}</strong></td>
      <td>${escaparHtml(item.titulo || "—")}</td>
      <td>${escaparHtml(item.anio || "—")}</td>
      <td><span class="badge">${escaparHtml(item.estado || "—")}</span></td>
      <td>${escaparHtml(item.motivo || "")}</td>
      <td>
        <button type="button" class="btn btn-primary btn-sm" onclick="abrirDesdeAuditoria('${escaparHtml(item.codigo)}')">✏️ Editar aquí</button>
      </td>
    </tr>
  `).join("");
}

async function ejecutarWorkflowAuditoria(workflowFile = "auditoria_mantenimiento.yml", ref = "main") {
  const token = typeof obtenerToken === "function"
    ? obtenerToken()
    : (localStorage.getItem("github_token") || "").trim();

  const btns = [
    document.getElementById("btn-lanzar-workflow-audit"),
    document.getElementById("btn-lanzar-workflow-mant")
  ].filter(Boolean);

  const metaEl = document.getElementById("audit-meta");
  const mantMetaEl = document.getElementById("mant-meta");

  if (!token) {
    alert("Conecta primero tu GitHub Token arriba a la derecha para ejecutar el workflow.");
    return;
  }

  const repoOwner = typeof GITHUB_OWNER !== "undefined" ? GITHUB_OWNER : "Toska26";
  const repoName = typeof GITHUB_REPO !== "undefined" ? GITHUB_REPO : "asian-stories-library";
  const rama = typeof GITHUB_BRANCH !== "undefined" ? GITHUB_BRANCH : ref;

  try {
    btns.forEach(b => { b.disabled = true; });
    if (metaEl) metaEl.textContent = "⏳ Solicitando ejecución del workflow en GitHub Actions...";
    if (mantMetaEl) mantMetaEl.textContent = "⏳ Solicitando ejecución del workflow en GitHub Actions...";

    const res = await fetch(
      `https://api.github.com/repos/${repoOwner}/${repoName}/actions/workflows/${workflowFile}/dispatches`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Accept": "application/vnd.github+json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ ref: rama })
      }
    );

    if (!res.ok) {
      const detalle = await res.text().catch(() => "");
      throw new Error(`Error ${res.status} al disparar ${workflowFile}: ${detalle || res.statusText}`);
    }

    const aviso = "✅ Workflow lanzado en GitHub Actions. Cuando termine, pulsa 'Recargar informe' para ver pendientes.json actualizado.";
    if (metaEl) metaEl.textContent = aviso;
    if (mantMetaEl) mantMetaEl.textContent = aviso;
    alert("Workflow lanzado en GitHub Actions. Espera unos segundos a que finalice y pulsa 'Recargar informe'.");
  } catch (err) {
    const msg = `❌ ${err.message}`;
    if (metaEl) metaEl.textContent = msg;
    if (mantMetaEl) mantMetaEl.textContent = msg;
    alert(msg);
  } finally {
    btns.forEach(b => { b.disabled = false; });
  }
}

function abrirDesdeAuditoria(codigo) {
  cambiarPestana("editor");
  cargarDrama(codigo, false);
}

function iniciarColaRevisionConClave(clave) {
  const lista = (reporteAuditoria && reporteAuditoria.listas && Array.isArray(reporteAuditoria.listas[clave]))
    ? reporteAuditoria.listas[clave]
    : [];
  colaRevision = lista.map(x => x.codigo).filter(Boolean);
  if (colaRevision.length === 0) {
    alert("No hay fichas en esta categoría para revisar.");
    return;
  }
  indiceCola = 0;
  actualizarBarraCola();
  cambiarPestana("editor");
  cargarDrama(colaRevision[0], true);
}

function iniciarColaRevision() {
  iniciarColaRevisionConClave(categoriaActual);
}

function iniciarColaRevisionMantenimiento() {
  iniciarColaRevisionConClave(categoriaMantenimientoActual);
}

function actualizarBarraCola() {
  const bar = document.getElementById("queue-bar");
  const txt = document.getElementById("queue-status-text");
  if (!bar || !txt) return;
  if (colaRevision.length > 0 && indiceCola >= 0 && indiceCola < colaRevision.length) {
    bar.classList.add("active");
    txt.textContent = `${indiceCola + 1} de ${colaRevision.length} (${colaRevision[indiceCola]})`;
  } else {
    bar.classList.remove("active");
  }
}

async function guardarYSiguienteCola() {
  const ok = await guardarDirectoEnGitHub();
  if (ok) saltarSiguienteCola();
}

function saltarSiguienteCola() {
  if (indiceCola + 1 < colaRevision.length) {
    indiceCola++;
    actualizarBarraCola();
    cargarDrama(colaRevision[indiceCola], true);
  } else {
    alert("🎉 Has terminado todas las fichas de esta cola.");
    cerrarColaRevision();
  }
}

function cerrarColaRevision() {
  colaRevision = [];
  indiceCola = -1;
  actualizarBarraCola();
}
