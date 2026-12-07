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
  revisados: "Pendientes de revisión",
  noActivos: "Dramas no activos"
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
    const listaPendientes = reporteAuditoria.listas?.revisados;
    if (Array.isArray(listaPendientes) && listaPendientes.length > 0) return listaPendientes.length;
    return typeof reporteAuditoria.pendientesDeRevision === "number"
      ? reporteAuditoria.pendientesDeRevision
      : (Array.isArray(listaPendientes) ? listaPendientes.length : 0);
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
       <span class="lbl">${escaparHtml(ETIQUETAS_CATEGORIAS[clave] || CATEGORIAS_AUDITORIA[clave])}</span>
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

  tbody.innerHTML = filtrada.map(item => {
    const codigo = String(item.codigo || "");
    const esFechasDesfasadas = categoriaActual === "fechasDesfasadas";
    const esEnEmision = categoriaActual === "enEmision";
    const esProximosYAnunciados = categoriaActual === "proximosYAnunciados";
    const permiteCambioEstado = esFechasDesfasadas || esEnEmision || esProximosYAnunciados;
    const estadoHtml = permiteCambioEstado
      ? `<select class="audit-state-select" aria-label="Cambiar estado de ${escaparHtml(item.titulo || codigo)}"
          data-estado-anterior="${escaparHtml(item.estado || "")}"
          onchange="actualizarEstadoDesdeAuditoria('${escaparHtml(codigo)}', this.value, this)">
          ${crearOpcionesEstadoAuditoria(item.estado)}
        </select>`
      : `<span class="badge">${escaparHtml(item.estado || "—")}</span>`;
    const enlaceMDL = permiteCambioEstado
      ? `<a class="btn btn-sm" href="https://mydramalist.com/search?q=${encodeURIComponent(item.titulo || item.tituloOriginal || codigo)}" target="_blank" rel="noopener">🎬 MDL</a>`
      : "";
    const codigosPais = Array.isArray(item.pais) ? item.pais : (item.pais ? [item.pais] : []);
    const paisesTexto = codigosPais.map(codigoPais => {
      const pais = (maestros.PAISES || []).find(p => p.codigo === codigoPais);
      return pais ? `${pais.bandera ? pais.bandera + " " : ""}${pais.nombre}` : codigoPais;
    }).filter(Boolean).join(", ") || "—";
    const fechaOAnio = esEnEmision
      ? (item.estreno ? String(item.estreno).split("-").reverse().join("/") : "—")
      : (item.anio || "—");
    const fechaFin = item.finalizacion
      ? String(item.finalizacion).split("-").reverse().join("/")
      : "";
    const detalleEmision = [
      fechaFin ? `Finaliza: ${fechaFin}` : "Finalización pendiente",
      item.episodios ? `${item.episodios} episodios` : ""
    ].filter(Boolean).join(" · ");
    const fechaEstrenoDetalle = item.estreno
      ? String(item.estreno).split("-").reverse().join("/")
      : "";
    const detalleNovedad = [
      item.motivo || (item.estado === "anunciado"
        ? "Sin fecha de estreno confirmada"
        : (fechaEstrenoDetalle ? `Estreno previsto: ${fechaEstrenoDetalle}` : "Fecha de estreno pendiente")),
      item.episodios ? `${item.episodios} episodios` : ""
    ].filter(Boolean).join(" · ");
    const detalleFila = esEnEmision ? detalleEmision : (esProximosYAnunciados ? detalleNovedad : (item.motivo || ""));
    const cabeceraDetalle = document.getElementById("audit-col-detail");
    if (cabeceraDetalle) cabeceraDetalle.textContent = esEnEmision ? "Detalle de emisión" : "Motivo / Detalle";
    const cabeceraFecha = document.getElementById("audit-col-year");
    if (cabeceraFecha) cabeceraFecha.textContent = esEnEmision ? "Inicio" : "Año";
    return `
      <tr>
        <td><strong>${escaparHtml(codigo || "—")}</strong></td>
        <td>${escaparHtml(item.titulo || "—")}</td>
        <td>${escaparHtml(paisesTexto)}</td>
        <td>${escaparHtml(fechaOAnio)}</td>
        <td>${estadoHtml}</td>
        <td>${escaparHtml(detalleFila)}</td>
        <td class="audit-row-actions">
          ${enlaceMDL}
          <button type="button" class="btn btn-primary btn-sm" onclick="abrirDesdeAuditoria('${escaparHtml(codigo)}')">✏️ Editar aquí</button>
        </td>
      </tr>
    `;
  }).join("");
}

function crearOpcionesEstadoAuditoria(estadoActual) {
  const estados = Array.isArray(maestros.ESTADOS) ? maestros.ESTADOS : [];
  const opciones = estados.map(estado =>
    `<option value="${escaparHtml(estado.id)}" ${estado.id === estadoActual ? "selected" : ""}>${escaparHtml(estado.nombre || estado.id)}</option>`
  );
  if (estadoActual && !estados.some(estado => estado.id === estadoActual)) {
    opciones.push(`<option value="${escaparHtml(estadoActual)}" selected>${escaparHtml(estadoActual)} (no catalogado)</option>`);
  }
  return opciones.join("");
}

async function actualizarEstadoDesdeAuditoria(codigo, nuevoEstado, select) {
  const codigoNorm = String(codigo || "").trim().toUpperCase();
  const estadoAnterior = select?.dataset.estadoAnterior || "";
  const estadosValidos = (maestros.ESTADOS || []).map(estado => estado.id);
  if (!codigoNorm || !/^DR\d{6}$/i.test(codigoNorm)) {
    alert("No se reconoce el código de la ficha.");
    if (select) select.value = estadoAnterior;
    return;
  }
  if (!estadosValidos.includes(nuevoEstado)) {
    alert("Selecciona un estado del catálogo ESTADOS.json.");
    if (select) select.value = estadoAnterior;
    return;
  }
  const token = typeof obtenerToken === "function" ? obtenerToken() : "";
  if (!token) {
    alert("Conecta tu token de GitHub para cambiar el estado desde el listado.");
    if (select) select.value = estadoAnterior;
    return;
  }
  if (nuevoEstado === estadoAnterior) return;

  const nombreEstado = (maestros.ESTADOS || []).find(estado => estado.id === nuevoEstado)?.nombre || nuevoEstado;
  if (select) select.disabled = true;
  try {
    const ruta = `datos/dramas/${codigoNorm}.json`;
    const drama = await fetchJsonSinCache(ruta);
    if (!drama || String(drama.codigo || "").toUpperCase() !== codigoNorm) {
      throw new Error("La ficha recuperada no coincide con el código solicitado.");
    }
    const respuestaSha = await fetch(`${API_BASE}/${ruta}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json"
      }
    });
    const datosSha = await respuestaSha.json().catch(() => ({}));
    if (!respuestaSha.ok || !datosSha.sha) {
      throw new Error(datosSha.message || "No se pudo obtener la versión actual de la ficha en GitHub.");
    }

    drama.estado = nuevoEstado;
    const respuestaPut = await fetch(`${API_BASE}/${ruta}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `Actualizar estado de ${codigoNorm} a ${nombreEstado}`,
        content: encodeBase64Unicode(JSON.stringify(drama, null, 2) + "\n"),
        sha: datosSha.sha,
        branch: GITHUB_BRANCH
      })
    });
    const resultadoPut = await respuestaPut.json().catch(() => ({}));
    if (!respuestaPut.ok) throw new Error(resultadoPut.message || `Error HTTP ${respuestaPut.status}`);

    const indice = (maestros.BIBLIOTECA || []).findIndex(item => String(item.codigo || "").toUpperCase() === codigoNorm);
    if (indice >= 0) maestros.BIBLIOTECA[indice] = { ...maestros.BIBLIOTECA[indice], estado: nuevoEstado };
    Object.values(reporteAuditoria?.listas || {}).forEach(lista => {
      if (!Array.isArray(lista)) return;
      lista.forEach(item => {
        if (String(item.codigo || "").toUpperCase() === codigoNorm) item.estado = nuevoEstado;
      });
    });
    if (categoriaActual === "enEmision" && nuevoEstado !== "en_emision") {
      const listaEmision = reporteAuditoria.listas.enEmision;
      if (Array.isArray(listaEmision)) {
        reporteAuditoria.listas.enEmision = listaEmision.filter(item => String(item.codigo || "").toUpperCase() !== codigoNorm);
        if (reporteAuditoria.resumen && typeof reporteAuditoria.resumen.enEmision === "number") reporteAuditoria.resumen.enEmision = reporteAuditoria.listas.enEmision.length;
      }
      renderizarKpisAuditoria();
    }
    if (categoriaActual === "proximosYAnunciados" && !["anunciado", "proximo"].includes(nuevoEstado)) {
      const listaProximos = reporteAuditoria.listas.proximosYAnunciados;
      if (Array.isArray(listaProximos)) {
        reporteAuditoria.listas.proximosYAnunciados = listaProximos.filter(item => String(item.codigo || "").toUpperCase() !== codigoNorm);
        if (reporteAuditoria.resumen && typeof reporteAuditoria.resumen.proximosYAnunciados === "number") reporteAuditoria.resumen.proximosYAnunciados = reporteAuditoria.listas.proximosYAnunciados.length;
      }
      renderizarKpisAuditoria();
    }
    if (select) select.dataset.estadoAnterior = nuevoEstado;
    renderizarTablaAuditoria();
    const meta = document.getElementById("audit-meta");
    if (meta) meta.textContent = `Estado actualizado: ${codigoNorm} · ${nombreEstado}. Recarga el informe para actualizar las categorías.`;
  } catch (error) {
    if (select) select.value = estadoAnterior;
    alert(`No se pudo actualizar el estado de ${codigoNorm}: ${error.message}`);
  } finally {
    if (select) select.disabled = false;
  }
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
        <span class="lbl">${escaparHtml(ETIQUETAS_CATEGORIAS[clave] || CATEGORIAS_MANTENIMIENTO[clave])}</span>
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

  if (titleEl) titleEl.textContent = `${CATEGORIAS_MANTENIMIENTO[categoriaMantenimientoActual] || categoriaMantenimientoActual} (${lista.length})`;

  const filtrada = filtro
    ? lista.filter(item => [item.codigo, item.titulo, item.motivo, item.estado, item.anio, ...(Array.isArray(item.pais) ? item.pais : [item.pais || ""])]
        .map(normalizarTextoBusqueda).some(v => v.includes(filtro)))
    : lista;

  if (filtrada.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:20px;">No hay elementos en esta categoría.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrada.map(item => {
    const codigo = String(item.codigo || "");
    const codigosPais = Array.isArray(item.pais) ? item.pais : (item.pais ? [item.pais] : []);
    const paisesTexto = codigosPais.map(codigoPais => {
      const pais = (maestros.PAISES || []).find(p => p.codigo === codigoPais);
      return pais ? `${pais.bandera ? pais.bandera + " " : ""}${pais.nombre}` : codigoPais;
    }).filter(Boolean).join(", ") || "—";
    const detallePorCategoria = {
      sinPortada: "Falta portada",
      sinSinopsis: "Falta sinopsis",
      sinPersonas: "Falta reparto/personas",
      sinEntidades: "Faltan emisoras, productoras o plataformas",
      revisados: "Pendiente de revisión"
    };
    const detalle = item.motivo || detallePorCategoria[categoriaMantenimientoActual] || "Revisar ficha";
    const enlaceMDL = `https://mydramalist.com/search?q=${encodeURIComponent(item.titulo || codigo)}`;
    return `
      <tr>
        <td><strong>${escaparHtml(codigo || "—")}</strong></td>
        <td>${escaparHtml(item.titulo || "—")}</td>
        <td>${escaparHtml(paisesTexto)}</td>
        <td>${escaparHtml(item.anio || "—")}</td>
        <td><span class="badge">${escaparHtml(item.estado || "—")}</span></td>
        <td>${escaparHtml(detalle)}</td>
        <td class="audit-row-actions">
          <a class="btn btn-sm" href="${enlaceMDL}" target="_blank" rel="noopener">🎬 MDL</a>
          <button type="button" class="btn btn-primary btn-sm" data-codigo="${escaparHtml(codigo)}" onclick="abrirDesdeAuditoria(this.dataset.codigo)">✏️ Editar aquí</button>
        </td>
      </tr>
    `;
  }).join("");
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
