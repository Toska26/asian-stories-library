let reporteAuditoria = null;
let categoriaActual = "repartoSinVincular";
let colaRevision = [];
let indiceCola = -1;

const TIPO_AUDITORIA_INICIAL = "fechas_desfasadas";

function obtenerClaveCategoriaAuditoria(item) {
  const raw = String(
    item?.tipo ||
    item?.categoria ||
    item?.codigoTipo ||
    item?.regla ||
    item?.motivoTipo ||
    ""
  )
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_");

  if (raw.includes("fecha") && raw.includes("desfas")) return "fechas_desfasadas";
  if (raw.includes("reparto") || raw.includes("sin_pr") || raw.includes("persona")) return "reparto_sin_pr";
  return raw || "general";
}

function aplicarFiltroInicialFechasDesfasadas(listaIncidencias = []) {
  // Si el estado tiene un selector de categoría/filtro activo, lo fijamos en fechas_desfasadas
  if (typeof categoriaAuditoriaActiva !== "undefined") {
    categoriaAuditoriaActiva = TIPO_AUDITORIA_INICIAL;
  }
  if (typeof filtroTipoAuditoria !== "undefined") {
    filtroTipoAuditoria = TIPO_AUDITORIA_INICIAL;
  }

  const soloFechas = listaIncidencias.filter(
    item => obtenerClaveCategoriaAuditoria(item) === TIPO_AUDITORIA_INICIAL
  );

  const elTitulo = document.getElementById("audit-table-title");
  if (elTitulo) {
    elTitulo.textContent = "Listado de incidencias · Fechas desfasadas";
  }

  return soloFechas.length > 0 ? soloFechas : listaIncidencias;
}
function obtenerClaveFechasDesfasadas() {
  if (reporteAuditoria && reporteAuditoria.listas) {
    if (Object.prototype.hasOwnProperty.call(reporteAuditoria.listas, "fechas_desfasadas")) {
      return "fechas_desfasadas";
    }
    const claveEncontrada = Object.keys(reporteAuditoria.listas).find(k =>
      k.toLowerCase().includes("fecha") && k.toLowerCase().includes("desfas")
    );
    if (claveEncontrada) return claveEncontrada;
  }

  if (typeof ETIQUETAS_CATEGORIAS === "object" && ETIQUETAS_CATEGORIAS) {
    const claveEtiqueta = Object.keys(ETIQUETAS_CATEGORIAS).find(k => {
      const lbl = String(ETIQUETAS_CATEGORIAS[k] || "").toLowerCase();
      return k.toLowerCase().includes("fecha") || lbl.includes("fecha");
    });
    if (claveEtiqueta) return claveEtiqueta;
  }

  return "fechas_desfasadas";
}

async function cargarAuditoria() {
  const metaEl = document.getElementById("audit-meta");
  try {
    reporteAuditoria = await fetchJsonSinCache("auditoria/pendientes.json");
  } catch (e) {
    reporteAuditoria = {
      fechaReferencia: new Date().toISOString().slice(0, 10),
      totalDramas: maestros.BIBLIOTECA.length,
      resumen: {},
      listas: {}
    };
  }

  if (!reporteAuditoria.resumen) reporteAuditoria.resumen = {};
  if (!reporteAuditoria.listas) reporteAuditoria.listas = {};

  metaEl.textContent = `Última auditoría: ${reporteAuditoria.fechaReferencia || "—"} · Total catálogo: ${maestros.BIBLIOTECA.length} fichas`;

  await detectarRepartoSinVincular(false, false);

  if (!categoriaActual || categoriaActual === "repartoSinVincular") {
    categoriaActual = obtenerClaveFechasDesfasadas();
  }

  renderizarKpisAuditoria();
  renderizarTablaAuditoria();
}

async function detectarRepartoSinVincular(seleccionarDespues = true, escaneoProfundo = false) {
  if (!reporteAuditoria) return;
  if (!reporteAuditoria.resumen) reporteAuditoria.resumen = {};
  if (!reporteAuditoria.listas) reporteAuditoria.listas = {};

  const metaEl = document.getElementById("audit-meta");
  const btnDetectar = document.getElementById("btn-detectar-sin-pr");
  const detectadosMap = new Map();

  const analizarFicha = (d) => {
    if (!d || typeof d !== "object" || !Array.isArray(d.personas) || d.personas.length === 0) return;
    const sinCodigo = d.personas.filter(p => {
      if (!p || typeof p !== "object") return false;
      const cod = String(p.persona || "").trim().toUpperCase();
      return cod === "" || cod === "PR000000";
    });
    if (sinCodigo.length === 0) return;

    const ejemplos = sinCodigo
      .slice(0, 4)
      .map(p => p.nombre || "(Sin personaje)")
      .join(", ");
    const extra = sinCodigo.length > 4 ? ` (+${sinCodigo.length - 4} más)` : "";
    const codDrama = String(d.codigo || "").toUpperCase();

    detectadosMap.set(codDrama, {
      codigo: codDrama,
      archivo: `${codDrama}.json`,
      titulo: d.titulo || "(Sin título)",
      anio: d.anio || null,
      estado: d.estado || "—",
      motivo: `${sinCodigo.length} de ${d.personas.length} sin código PR: ${ejemplos}${extra}`
    });
  };

  (maestros.BIBLIOTECA || []).forEach(analizarFicha);

  if (escaneoProfundo || detectadosMap.size === 0) {
    try {
      if (btnDetectar) btnDetectar.disabled = true;
      const codigos = await obtenerListadoRealDramas();
      const LOTE = 35;
      for (let i = 0; i < codigos.length; i += LOTE) {
        const bloque = codigos.slice(i, i + LOTE);
        if (metaEl && escaneoProfundo) {
          metaEl.textContent = `⏳ Escaneando fichas en busca de reparto sin PR: ${Math.min(i + bloque.length, codigos.length)} / ${codigos.length}...`;
        }
        const fichas = await Promise.all(
          bloque.map(c => fetchJsonSinCache(`datos/dramas/${c}.json`).catch(() => null))
        );
        fichas.forEach(analizarFicha);
      }
    } catch (e) {
      console.warn("Error escaneando fichas individuales:", e);
    } finally {
      if (btnDetectar) btnDetectar.disabled = false;
    }
  }

  const listaFinal = Array.from(detectadosMap.values()).sort((a, b) => a.codigo.localeCompare(b.codigo));
  reporteAuditoria.resumen.repartoSinVincular = listaFinal.length;
  reporteAuditoria.listas.repartoSinVincular = listaFinal;

  if (seleccionarDespues) {
    categoriaActual = "repartoSinVincular";
    if (metaEl) {
      metaEl.textContent = `Última auditoría: ${reporteAuditoria.fechaReferencia || "—"} · Reparto sin PR detectados: ${listaFinal.length}`;
    }
    renderizarKpisAuditoria();
    renderizarTablaAuditoria();
  }
}

function obtenerClaveInicialCategoria() {
  const claves = Object.keys(ETIQUETAS_CATEGORIAS || {});
  const claveFechas = claves.find(k => {
    const etiqueta = String(ETIQUETAS_CATEGORIAS[k] || "").toLowerCase();
    return k.toLowerCase().includes("fecha") || etiqueta.includes("fecha");
  });
  return claveFechas || claves[0] || "fechasDesfasadas";
}

function renderizarKpisAuditoria() {
  const kpiCont = document.getElementById("kpi-container");
  if (!kpiCont || !reporteAuditoria) return;

  const claves = Object.keys(ETIQUETAS_CATEGORIAS || {});
  if (!categoriaActual || !claves.includes(categoriaActual)) {
    categoriaActual = obtenerClaveInicialCategoria();
  }

  kpiCont.innerHTML = claves.map(clave => {
    const count = (reporteAuditoria.resumen && reporteAuditoria.resumen[clave]) ??
                  ((reporteAuditoria.listas && reporteAuditoria.listas[clave]) ? reporteAuditoria.listas[clave].length : 0);
    const active = clave === categoriaActual ? "active" : "";
    return `
      <button type="button" class="kpi-btn ${active}" onclick="seleccionarCategoria('${escaparHtml(clave)}')">
        <span class="num">${count}</span>
        <span class="lbl">${escaparHtml(ETIQUETAS_CATEGORIAS[clave])}</span>
      </button>
    `;
  }).join("");
}

function seleccionarCategoria(clave) {
  categoriaActual = clave;
  renderizarKpisAuditoria();
  renderizarTablaAuditoria();
}

function renderizarTablaAuditoria() {
  const tbody = document.getElementById("audit-tbody");
  const titleEl = document.getElementById("audit-table-title");
  if (!tbody || !reporteAuditoria) return;

  const filtro = normalizarTextoBusqueda(document.getElementById("audit-filter-input").value);
  const lista = (reporteAuditoria.listas && reporteAuditoria.listas[categoriaActual]) || [];
  titleEl.textContent = `${ETIQUETAS_CATEGORIAS[categoriaActual] || categoriaActual} (${lista.length})`;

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
        <button class="btn btn-primary btn-sm" onclick="abrirDesdeAuditoria('${escaparHtml(item.codigo)}')">✏️ Editar aquí</button>
      </td>
    </tr>
  `).join("");
}

function abrirDesdeAuditoria(codigo) {
  cambiarPestana("editor");
  cargarDrama(codigo, false);
}

function iniciarColaRevision() {
  const lista = (reporteAuditoria && reporteAuditoria.listas && reporteAuditoria.listas[categoriaActual]) || [];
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

function actualizarBarraCola() {
  const bar = document.getElementById("queue-bar");
  const txt = document.getElementById("queue-status-text");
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

function construirPendientesAuditoria() {
  const ahoraIso = new Date().toISOString();
  const biblioteca = Array.isArray(maestros?.BIBLIOTECA) ? maestros.BIBLIOTECA : [];
  const personas = Array.isArray(maestros?.PERSONAS) ? maestros.PERSONAS : [];
  const entidades = Array.isArray(maestros?.ENTIDADES) ? maestros.ENTIDADES : [];
  const franquicias = Array.isArray(maestros?.FRANQUICIAS) ? maestros.FRANQUICIAS : [];
  const ships = Array.isArray(maestros?.SHIPS) ? maestros.SHIPS : [];
  const universos = Array.isArray(maestros?.UNIVERSOS) ? maestros.UNIVERSOS : [];

  const codigosPersonas = new Set(personas.map(p => String(p?.codigo || "").trim().toUpperCase()).filter(Boolean));
  const codigosEntidades = new Set(entidades.map(e => String(e?.codigo || "").trim().toUpperCase()).filter(Boolean));
  const codigosFranquicias = new Set(franquicias.map(f => String(f?.codigo || "").trim().toUpperCase()).filter(Boolean));
  const codigosShips = new Set(ships.map(s => String(s?.codigo || "").trim().toUpperCase()).filter(Boolean));
  const codigosUniversos = new Set(universos.map(u => String(u?.codigo || "").trim().toUpperCase()).filter(Boolean));

  const items = [];

  const agregarItem = (item) => {
    items.push({
      id: item.id,
      tipo: item.tipo,
      severidad: item.severidad || "media",
      entidadTipo: item.entidadTipo || "DRAMA",
      codigo: item.codigo || "",
      titulo: item.titulo || "",
      detalle: item.detalle || "",
      resuelto: false,
      detectadoEn: ahoraIso
    });
  };

  biblioteca.forEach(drama => {
    if (!drama || typeof drama !== "object") return;
    const drCod = String(drama.codigo || "").trim().toUpperCase() || "DR??????";
    const drTit = drama.titulo || "(Sin título)";

    if (!drama.titulo || !String(drama.titulo).trim()) {
      agregarItem({
        id: `${drCod}__SIN_TITULO`,
        tipo: "DATO_FALTANTE",
        severidad: "alta",
        entidadTipo: "DRAMA",
        codigo: drCod,
        titulo: drTit,
        detalle: "La ficha del drama no tiene título definido."
      });
    }

    if (!Array.isArray(drama.personas) || drama.personas.length === 0) {
      agregarItem({
        id: `${drCod}__SIN_PERSONAS`,
        tipo: "REPARTO_VACIO",
        severidad: "media",
        entidadTipo: "DRAMA",
        codigo: drCod,
        titulo: drTit,
        detalle: "La ficha no tiene personas (reparto/equipo) asociadas."
      });
    } else {
      drama.personas.forEach((p, idx) => {
        const prCod = String((p && typeof p === "object" ? p.persona : p) || "").trim().toUpperCase();
        if (!prCod) {
          agregarItem({
            id: `${drCod}__PERSONA_VACIA_${idx}`,
            tipo: "REFERENCIA_VACIA",
            severidad: "alta",
            entidadTipo: "DRAMA",
            codigo: drCod,
            titulo: drTit,
            detalle: `Entrada de persona #${idx + 1} sin código PR.`
          });
        } else if (!codigosPersonas.has(prCod)) {
          agregarItem({
            id: `${drCod}__PR_HUERFANO_${prCod}`,
            tipo: "REFERENCIA_ROTA",
            severidad: "alta",
            entidadTipo: "DRAMA",
            codigo: drCod,
            titulo: drTit,
            detalle: `Referencia a persona inexistente (${prCod}) en PERSONAS.json.`
          });
        }
      });
    }

    if (Array.isArray(drama.entidades)) {
      drama.entidades.forEach(ent => {
        const enCod = String((ent && typeof ent === "object" ? ent.codigo : ent) || "").trim().toUpperCase();
        if (enCod && !codigosEntidades.has(enCod)) {
          agregarItem({
            id: `${drCod}__EN_HUERFANO_${enCod}`,
            tipo: "REFERENCIA_ROTA",
            severidad: "media",
            entidadTipo: "DRAMA",
            codigo: drCod,
            titulo: drTit,
            detalle: `Referencia a entidad inexistente (${enCod}) en ENTIDADES.json.`
          });
        }
      });
    }

    const frCod = String(
      (drama.franquicia && typeof drama.franquicia === "object" ? drama.franquicia.codigo : drama.franquicia) || ""
    ).trim().toUpperCase();
    if (frCod && !codigosFranquicias.has(frCod)) {
      agregarItem({
        id: `${drCod}__FR_HUERFANO_${frCod}`,
        tipo: "REFERENCIA_ROTA",
        severidad: "media",
        entidadTipo: "DRAMA",
        codigo: drCod,
        titulo: drTit,
        detalle: `Referencia a franquicia inexistente (${frCod}) en FRANQUICIAS.json.`
      });
    }

    const unCod = String(
      (drama.universo && typeof drama.universo === "object" ? drama.universo.codigo : drama.universo) || ""
    ).trim().toUpperCase();
    if (unCod && !codigosUniversos.has(unCod)) {
      agregarItem({
        id: `${drCod}__UN_HUERFANO_${unCod}`,
        tipo: "REFERENCIA_ROTA",
        severidad: "media",
        entidadTipo: "DRAMA",
        codigo: drCod,
        titulo: drTit,
        detalle: `Referencia a universo inexistente (${unCod}) en UNIVERSOS.json.`
      });
    }

    const textoDrama = JSON.stringify(drama).toUpperCase();
    const matchesSh = textoDrama.match(/\bSH\d{4,}\b/g) || [];
    [...new Set(matchesSh)].forEach(shCod => {
      if (!codigosShips.has(shCod)) {
        agregarItem({
          id: `${drCod}__SH_HUERFANO_${shCod}`,
          tipo: "REFERENCIA_ROTA",
          severidad: "baja",
          entidadTipo: "DRAMA",
          codigo: drCod,
          titulo: drTit,
          detalle: `Referencia a ship inexistente (${shCod}) en SHIPS.json.`
        });
      }
    });
  });

  personas.forEach(per => {
    if (!per || typeof per !== "object") return;
    const prCod = String(per.codigo || "").trim().toUpperCase() || "PR??????";
    const nombre = per.nombreArtistico || per.nombre || "(Sin nombre)";
    if (!per.nombre || !String(per.nombre).trim()) {
      agregarItem({
        id: `${prCod}__SIN_NOMBRE`,
        tipo: "DATO_FALTANTE",
        severidad: "media",
        entidadTipo: "PERSONAS",
        codigo: prCod,
        titulo: nombre,
        detalle: "El registro en PERSONAS.json no tiene campo 'nombre'."
      });
    }
  });

  return {
    actualizadoEn: ahoraIso,
    totalPendientes: items.length,
    pendientes: items
  };
}

async function recalcularYGuardarPendientesAuditoria() {
  const token = typeof obtenerToken === "function" ? obtenerToken() : "";
  const fbEl = document.getElementById("auditoria-feedback") || document.getElementById("modal-maestro-feedback");

  const mostrarEstado = (clase, texto) => {
    if (fbEl) {
      fbEl.className = `alert-box ${clase}`;
      fbEl.textContent = texto;
      fbEl.classList.remove("hidden");
    } else {
      alert(texto);
    }
  };

  if (!token) {
    mostrarEstado("alert-err", "Conecta primero tu Personal Access Token de GitHub arriba a la derecha.");
    return;
  }

  const ruta = "auditoria/pendientes.json";
  const urlApi = `${API_BASE}/${ruta}`;
  const nuevoContenidoObj = construirPendientesAuditoria();

  mostrarEstado("alert-info", `⏳ Recalculando y guardando ${ruta} (${nuevoContenidoObj.totalPendientes} pendiente(s))...`);

  try {
    let shaActual = null;
    let esquemaExistente = null;

    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json"
      }
    });

    if (getRes.ok) {
      const info = await getRes.json();
      shaActual = info.sha;
      try {
        esquemaExistente = JSON.parse(decodeBase64Unicode(info.content));
      } catch (_) {
        esquemaExistente = null;
      }
    } else if (getRes.status !== 404) {
      throw new Error(`HTTP ${getRes.status} leyendo ${ruta}`);
    }

    let payloadFinal = nuevoContenidoObj;
    if (Array.isArray(esquemaExistente)) {
      payloadFinal = nuevoContenidoObj.pendientes;
    } else if (esquemaExistente && typeof esquemaExistente === "object") {
      if (Array.isArray(esquemaExistente.items)) {
        payloadFinal = {
          ...esquemaExistente,
          actualizadoEn: nuevoContenidoObj.actualizadoEn,
          totalPendientes: nuevoContenidoObj.totalPendientes,
          items: nuevoContenidoObj.pendientes
        };
      } else if (Array.isArray(esquemaExistente.pendientes)) {
        payloadFinal = {
          ...esquemaExistente,
          actualizadoEn: nuevoContenidoObj.actualizadoEn,
          totalPendientes: nuevoContenidoObj.totalPendientes,
          pendientes: nuevoContenidoObj.pendientes
        };
      }
    }

    const bodyPut = {
      message: `🔍 Recalcular ${ruta} (${nuevoContenidoObj.totalPendientes} pendientes)`,
      content: encodeBase64Unicode(JSON.stringify(payloadFinal, null, 2) + "\n"),
      branch: GITHUB_BRANCH
    };
    if (shaActual) {
      bodyPut.sha = shaActual;
    }

    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(bodyPut)
    });

    if (!putRes.ok) {
      throw new Error(`HTTP ${putRes.status} guardando ${ruta}`);
    }

    if (typeof maestros === "object" && maestros) {
      maestros.PENDIENTES_AUDITORIA = payloadFinal;
    }
    if (typeof renderizarAuditoria === "function") {
      renderizarAuditoria();
    }

    mostrarEstado("alert-ok", `✅ ${ruta} actualizado en GitHub (${nuevoContenidoObj.totalPendientes} pendiente(s)).`);
  } catch (e) {
    mostrarEstado("alert-err", `❌ Error al guardar ${ruta}: ${e.message}`);
  }
}
