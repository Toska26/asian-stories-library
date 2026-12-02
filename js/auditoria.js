let reporteAuditoria = null;
let categoriaActual = "repartoSinVincular";
let colaRevision = [];
let indiceCola = -1;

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

  if (metaEl) {
    metaEl.textContent = `Última auditoría: ${reporteAuditoria.fechaReferencia || "—"} · Reparto sin PR detectados: ${listaFinal.length}`;
  }

  if (seleccionarDespues) categoriaActual = "repartoSinVincular";
  renderizarKpisAuditoria();
  renderizarTablaAuditoria();
}

function renderizarKpisAuditoria() {
  const kpiCont = document.getElementById("kpi-container");
  if (!kpiCont || !reporteAuditoria) return;

  kpiCont.innerHTML = Object.keys(ETIQUETAS_CATEGORIAS).map(clave => {
    const count = (reporteAuditoria.resumen && reporteAuditoria.resumen[clave]) ??
                  ((reporteAuditoria.listas && reporteAuditoria.listas[clave]) ? reporteAuditoria.listas[clave].length : 0);
    const active = clave === categoriaActual ? "active" : "";
    return `
      <button class="kpi-btn ${active}" onclick="seleccionarCategoria('${clave}')">
        <span class="num">${count}</span>
        <span class="lbl">${ETIQUETAS_CATEGORIAS[clave]}</span>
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
