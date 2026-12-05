function escaparHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizarTextoBusqueda(txt) {
  return String(txt || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function cambiarPestana(nombre) {
  ["auditoria", "mantenimiento", "editor", "maestros", "investigacion"].forEach(p => {
    const panel = document.getElementById(`panel-${p}`);
    const tab = document.getElementById(`tab-${p}`);
    if (panel) panel.classList.toggle("hidden", p !== nombre);
    if (tab) tab.classList.toggle("active", p === nombre);
  });

  if (nombre === "auditoria") {
    if (typeof renderizarKpisAuditoria === "function") renderizarKpisAuditoria();
    if (typeof renderizarTablaAuditoria === "function") renderizarTablaAuditoria();
  } else if (nombre === "mantenimiento") {
    if (typeof renderizarKpisMantenimiento === "function") renderizarKpisMantenimiento();
    if (typeof renderizarTablaMantenimiento === "function") renderizarTablaMantenimiento();
  } else if (nombre === "investigacion") {
    inicializarInvestigacion();
  }
}

async function cargarMaestros() {
  const archivos = [
    { key: "PERSONAS", ruta: "datos/PERSONAS.json", claves: ["personas", "items"], esJs: false },
    { key: "ENTIDADES", ruta: "datos/ENTIDADES.json", claves: ["entidades", "items"], esJs: false },
    { key: "FRANQUICIAS", ruta: "datos/FRANQUICIAS.json", claves: ["franquicias", "items"], esJs: false },
    { key: "SHIPS", ruta: "datos/SHIPS.json", claves: ["ships", "items"], esJs: false },
    { key: "UNIVERSOS", ruta: "datos/UNIVERSOS.json", claves: ["universos", "items"], esJs: false },
    { key: "PAISES", ruta: "datos/PAISES.json", claves: ["paises", "items"], esJs: false },
    { key: "TIPOS", ruta: "datos/TIPOS.json", claves: ["tipos", "items"], esJs: false },
    { key: "TIPOS_ENTIDADES", ruta: "datos/TIPOS_ENTIDADES.json", claves: ["tipos_entidades", "tiposEntidades", "items"], esJs: false },
    { key: "TIPOS_PROFESIONES", ruta: "datos/TIPOS_PROFESIONES.json", claves: ["tipos_profesiones", "tiposProfesiones", "profesiones", "items"], esJs: false },
    { key: "GENERO_PERSONA", ruta: "datos/GENERO_PERSONA.json", claves: ["generos", "genero_persona", "items"], esJs: false },
    { key: "REDES_SOCIALES", ruta: "datos/REDES_SOCIALES.json", claves: ["redes_sociales", "redesSociales", "items"], esJs: false },
    { key: "ESTADOS", ruta: "datos/ESTADOS.json", claves: ["estados", "items"], esJs: false },
    { key: "TIPOS_RELACIONES", ruta: "datos/TIPOS_RELACIONES.json", claves: ["tipos_relaciones", "tiposRelaciones", "relaciones", "items"], esJs: false },
    { key: "BIBLIOTECA", ruta: "datos/biblioteca.js", claves: ["dramas", "items", "biblioteca"], esJs: true }
  ];

  await Promise.all(archivos.map(async a => {
    try {
      if (a.esJs) {
        maestros[a.key] = await fetchJsBibliotecaSinCache(a.ruta);
      } else {
        const raw = await fetchJsonSinCache(a.ruta);
        maestros[a.key] = extraerArrayDeJson(raw, a.claves);
      }
    } catch (e) {
      console.warn(`No se pudo cargar ${a.ruta}:`, e);
      maestros[a.key] = [];
    }
  }));

  poblarSelectsMaestros();
}

function asegurarOpcionEstado(valor) {
  const selEstado = document.getElementById("f-estado");
  if (!selEstado || !valor) return;
  const valorTexto = String(valor);
  if ([...selEstado.options].some(opcion => opcion.value === valorTexto)) return;
  const opcion = document.createElement("option");
  opcion.value = valorTexto;
  opcion.textContent = `${valorTexto} (estado antiguo o no catalogado)`;
  selEstado.appendChild(opcion);
}

function normalizarOpcionCatalogo(item) {
  if (typeof item === "string") {
    return { valor: item, etiqueta: item };
  }
  const valor = item.codigo || item.id || item.clave || item.tipo || item.nombre || "";
  const nombre = item.nombre || item.etiqueta || item.titulo || valor;
  const etiqueta = valor && nombre && valor !== nombre ? `${valor} (${nombre})` : (nombre || valor);
  return { valor, etiqueta };
}

function poblarSelectsMaestros() {
  const selPais = document.getElementById("sel-pais");
  if (selPais) {
    selPais.innerHTML = `<option value="">-- Seleccionar país --</option>` +
      (maestros.PAISES || []).map(p => {
        const cod = typeof p === "string" ? p : p.codigo;
        const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
        return `<option value="${escaparHtml(cod)}">${escaparHtml(nom)}</option>`;
      }).join("");
  }

  if (typeof actualizarOpcionesSelectIdioma === "function") {
    actualizarOpcionesSelectIdioma(typeof dramaActual === "object" && dramaActual ? dramaActual.idioma : "");
  }

  const selEstado = document.getElementById("f-estado");
  if (selEstado && Array.isArray(maestros.ESTADOS) && maestros.ESTADOS.length > 0) {
    const valorPrevioEstado = selEstado.value;
    selEstado.innerHTML = maestros.ESTADOS.map(estado =>
      `<option value="${escaparHtml(estado.id)}">${escaparHtml(estado.nombre || estado.id)}</option>`
    ).join("");
    if (valorPrevioEstado && !maestros.ESTADOS.some(estado => estado.id === valorPrevioEstado)) {
      asegurarOpcionEstado(valorPrevioEstado);
    }
    if (valorPrevioEstado) selEstado.value = valorPrevioEstado;
  }

  const selTipo = document.getElementById("f-tipo");
  if (selTipo && Array.isArray(maestros.TIPOS) && maestros.TIPOS.length > 0) {
    const valorPrevio = selTipo.value || "DR";
    selTipo.innerHTML = maestros.TIPOS.map(t => {
      const { valor, etiqueta } = normalizarOpcionCatalogo(t);
      return `<option value="${escaparHtml(valor)}">${escaparHtml(etiqueta)}</option>`;
    }).join("");
    if ([...selTipo.options].some(o => o.value === valorPrevio)) {
      selTipo.value = valorPrevio;
    }
  }

  const selRel = document.getElementById("in-rel-tipo");
  if (selRel && Array.isArray(maestros.TIPOS_RELACIONES) && maestros.TIPOS_RELACIONES.length > 0) {
    const valorPrevioRel = selRel.value;
    selRel.innerHTML = maestros.TIPOS_RELACIONES.map(r => {
      const { valor, etiqueta } = normalizarOpcionCatalogo(r);
      return `<option value="${escaparHtml(valor)}">${escaparHtml(etiqueta)}</option>`;
    }).join("");
    if (valorPrevioRel && [...selRel.options].some(o => o.value === valorPrevioRel)) {
      selRel.value = valorPrevioRel;
    }
  }

  const selFran = document.getElementById("f-franquicia");
  if (selFran) {
    selFran.innerHTML = `<option value="">(Sin franquicia)</option>` +
      (maestros.FRANQUICIAS || []).map(f =>
        `<option value="${escaparHtml(f.codigo)}">${escaparHtml(f.codigo)} · ${escaparHtml(f.nombre || "")}</option>`
      ).join("");
  }

  const selUniverso = document.getElementById("f-universo");
  if (selUniverso) {
    selUniverso.innerHTML = `<option value="">(Sin universo)</option>` +
      (maestros.UNIVERSOS || []).map(u =>
        `<option value="${escaparHtml(u.codigo)}">${escaparHtml(u.codigo)} · ${escaparHtml(u.nombre || "")}</option>`
      ).join("");
  }

  const selShip = document.getElementById("in-ship-codigo");
  if (selShip) {
    const valorPrevioShip = selShip.value;
    selShip.innerHTML = `<option value="">-- Pareja sin ficha SH oficial --</option>` +
      (maestros.SHIPS || []).map(ship =>
        `<option value="${escaparHtml(ship.codigo)}">${escaparHtml(ship.codigo)} · ${escaparHtml(ship.nombre || "")}</option>`
      ).join("");
    if ([...selShip.options].some(o => o.value === valorPrevioShip)) selShip.value = valorPrevioShip;
  }

  const selEnt = document.getElementById("in-entidad-codigo");
  if (selEnt) {
    selEnt.innerHTML = `<option value="">-- Seleccionar entidad --</option>` +
      (maestros.ENTIDADES || []).map(e =>
        `<option value="${escaparHtml(e.codigo)}">${escaparHtml(e.codigo)} · ${escaparHtml(e.nombre || "")}</option>`
      ).join("");
    actualizarFuncionesEntidadSeleccionada();
  }
}

function actualizarFuncionesEntidadSeleccionada() {
  const contenedor = document.getElementById("in-entidad-funciones");
  const selector = document.getElementById("in-entidad-codigo");
  if (!contenedor || !selector) return;

  const codigo = selector.value;
  const entidad = (maestros.ENTIDADES || []).find(e => String(e.codigo || "") === codigo);
  if (!entidad) {
    contenedor.innerHTML = '<span class="empty-list-note">Selecciona una entidad para ver sus funciones.</span>';
    return;
  }

  const definidas = Array.isArray(entidad.tipos)
    ? entidad.tipos
    : (entidad.tipos ? [entidad.tipos] : []);
  const funciones = [...new Set(definidas.map(x => String(x || "").trim()).filter(Boolean))];

  if (!funciones.length) {
    contenedor.innerHTML = '<span class="empty-list-note">Esta entidad no tiene funciones definidas en ENTIDADES.json.</span>';
    return;
  }

  contenedor.innerHTML = funciones.map((funcion, i) => {
    const marcada = funciones.length === 1 ? " checked" : "";
    return `
      <label class="entity-function-option" for="in-entidad-funcion-${i}">
        <input type="checkbox" id="in-entidad-funcion-${i}" value="${escaparHtml(funcion)}"${marcada}>
        <span>${escaparHtml(funcion)}</span>
      </label>
    `;
  }).join("");
}

function buscarEnBiblioteca(texto, max = 18) {
  const q = normalizarTextoBusqueda(texto);
  const lista = maestros.BIBLIOTECA || [];
  if (!q) return lista.slice(0, max);
  return lista.filter(d => {
    const campos = [
      d.codigo, d.titulo, d.tituloOriginal, d.serie,
      ...(Array.isArray(d.alias) ? d.alias : [])
    ].map(normalizarTextoBusqueda);
    return campos.some(c => c.includes(q));
  }).slice(0, max);
}

function filtrarBuscadorDramas() {
  const inp = document.getElementById("drama-search-input");
  const dd = document.getElementById("drama-search-dropdown");
  const res = buscarEnBiblioteca(inp.value, 20);

  dd.innerHTML = res.length
    ? res.map(d => `
        <div class="search-result-item" onmousedown="event.preventDefault(); cargarDrama('${escaparHtml(d.codigo)}'); cerrarTodosLosDropdowns();">
          <div>
            <div><strong>${escaparHtml(d.titulo || d.codigo)}</strong> <span class="badge">${escaparHtml(d.codigo)}</span></div>
            <div class="search-result-meta">${escaparHtml(d.tituloOriginal || "")} · ${escaparHtml(d.anio || "—")} · ${escaparHtml(d.tipo || "DR")}</div>
          </div>
        </div>
      `).join("")
    : `<div class="search-empty-action">Sin coincidencias en biblioteca.json</div>`;
  dd.classList.add("open");
}

function filtrarBuscadorSerie() {
  const inp = document.getElementById("f-serie");
  const dd = document.getElementById("serie-search-dropdown");
  const res = buscarEnBiblioteca(inp.value, 15);
  const codActual = dramaActual && dramaActual.codigo ? dramaActual.codigo.toUpperCase() : "";
  const srPropio = codActual ? `SR${codActual.replace(/^DR/i, "")}` : "";

  let html = "";
  if (srPropio) {
    html += `
      <div class="search-result-item" style="background:#f0fdf4;" onmousedown="event.preventDefault(); seleccionarCodigoSerie('${srPropio}')">
        <div>
          <div><strong>✨ Usar código de serie propia: ${srPropio}</strong></div>
          <div class="search-result-meta">Para temporada 1 o serie independiente</div>
        </div>
      </div>
    `;
  }

  html += res.map(d => {
    const sr = d.serie || `SR${String(d.codigo || "").replace(/^DR/i, "")}`;
    return `
      <div class="search-result-item" onmousedown="event.preventDefault(); seleccionarCodigoSerie('${escaparHtml(sr)}')">
        <div>
          <div><strong>${escaparHtml(sr)}</strong> — ${escaparHtml(d.titulo || d.codigo)}</div>
          <div class="search-result-meta">Ficha ${escaparHtml(d.codigo)} · Temp. ${escaparHtml(d.temporada || 1)}/${escaparHtml(d.temporadas || 1)}</div>
        </div>
      </div>
    `;
  }).join("");

  dd.innerHTML = html;
  dd.classList.add("open");
}

function seleccionarCodigoSerie(sr) {
  document.getElementById("f-serie").value = sr;
  sincronizarFormularioADrama();
  cerrarTodosLosDropdowns();
}

function obtenerCodigoContinuidad(valor) {
  if (valor && typeof valor === "object") return String(valor.codigo || "").trim().toUpperCase();
  return String(valor || "").trim().toUpperCase();
}

function crearResumenContinuidad(titulo, fichas, vacio, actualCodigo) {
  if (!fichas.length) return vacio;
  return `<strong>${titulo}</strong><div class="continuity-linked-list">${fichas.map(d => {
    const esActual = String(d.codigo || "").toUpperCase() === actualCodigo;
    const detalle = [d.anio || "", d.temporada ? `T${d.temporada}` : ""].filter(Boolean).join(" · ");
    return `<span class="continuity-linked-item${esActual ? " is-current" : ""}"><b>${escaparHtml(d.codigo || "")}</b> · ${escaparHtml(d.titulo || "Sin título")}${detalle ? ` <small>${escaparHtml(detalle)}</small>` : ""}${esActual ? ' <em>Ficha actual</em>' : ""}</span>`;
  }).join("")}</div>`;
}

function actualizarInfoSerieHelper() {
  const biblioteca = maestros.BIBLIOTECA || [];
  const actualCodigo = String(dramaActual?.codigo || "").toUpperCase();

  const sr = document.getElementById("f-serie")?.value.trim().toUpperCase() || "";
  const serieHelper = document.getElementById("serie-info-helper");
  if (serieHelper) {
    if (!sr) serieHelper.innerHTML = '<span class="continuity-empty">Sin serie asignada</span>';
    else {
      const vinculados = biblioteca.filter(d => String(d.serie || "").toUpperCase() === sr);
      serieHelper.innerHTML = crearResumenContinuidad("Fichas de esta serie", vinculados, `No hay otras fichas indexadas con ${escaparHtml(sr)}.`, actualCodigo);
    }
  }

  const rem = document.getElementById("f-remake-codigo")?.value.trim().toUpperCase() || "";
  const remakeHelper = document.getElementById("remake-info-helper");
  if (remakeHelper) {
    const original = rem ? biblioteca.find(d => String(d.codigo || "").toUpperCase() === rem) : null;
    remakeHelper.innerHTML = original
      ? crearResumenContinuidad("Obra original", [original], "", actualCodigo)
      : rem ? `<span class="continuity-empty">No se encuentra ${escaparHtml(rem)} en la biblioteca cargada.</span>`
      : '<span class="continuity-empty">Sin remake asignado</span>';
  }

  const fran = obtenerCodigoContinuidad(document.getElementById("f-franquicia")?.value || "");
  const franHelper = document.getElementById("franquicia-info-helper");
  if (franHelper) {
    if (!fran) franHelper.innerHTML = '<span class="continuity-empty">Sin franquicia asignada</span>';
    else {
      const vinculados = biblioteca
        .filter(d => obtenerCodigoContinuidad(d.franquicia) === fran)
        .sort((a, b) => {
          const ordenA = Number(a.franquicia && typeof a.franquicia === "object" ? a.franquicia.orden : NaN);
          const ordenB = Number(b.franquicia && typeof b.franquicia === "object" ? b.franquicia.orden : NaN);
          const tieneA = Number.isFinite(ordenA);
          const tieneB = Number.isFinite(ordenB);
          if (tieneA && tieneB) return ordenA - ordenB;
          if (tieneA) return -1;
          if (tieneB) return 1;
          return String(a.codigo || "").localeCompare(String(b.codigo || ""));
        });
      franHelper.innerHTML = crearResumenContinuidad("Fichas de esta franquicia", vinculados, "Todavía no hay otras fichas indexadas en esta franquicia.", actualCodigo);
    }
  }

  const universo = obtenerCodigoContinuidad(document.getElementById("f-universo")?.value || "");
  const universoHelper = document.getElementById("universo-info-helper");
  if (universoHelper) {
    if (!universo) universoHelper.innerHTML = '<span class="continuity-empty">Sin universo asignado</span>';
    else {
      const vinculados = biblioteca.filter(d => obtenerCodigoContinuidad(d.universo) === universo);
      universoHelper.innerHTML = crearResumenContinuidad("Fichas de este universo", vinculados, "Todavía no hay otras fichas indexadas en este universo.", actualCodigo);
    }
  }
}

function filtrarBuscadorRemake() {
  const inp = document.getElementById("f-remake-codigo");
  const dd = document.getElementById("remake-search-dropdown");
  const res = buscarEnBiblioteca(inp.value, 15);

  dd.innerHTML = res.length
    ? res.map(d => `
        <div class="search-result-item" onmousedown="event.preventDefault(); seleccionarRemake('${escaparHtml(d.codigo)}')">
          <div>
            <div><strong>${escaparHtml(d.titulo || d.codigo)}</strong> <span class="badge">${escaparHtml(d.codigo)}</span></div>
            <div class="search-result-meta">${escaparHtml((d.pais || []).join(", "))} · ${escaparHtml(d.anio || "—")}</div>
          </div>
        </div>
      `).join("")
    : `<div class="search-empty-action">Sin coincidencias</div>`;
  dd.classList.add("open");
}

function seleccionarRemake(cod) {
  document.getElementById("f-remake-codigo").value = cod;
  if (!document.getElementById("f-remake-orden").value) {
    document.getElementById("f-remake-orden").value = "1";
  }
  sincronizarFormularioADrama();
  cerrarTodosLosDropdowns();
}

function filtrarBuscadorPersonas() {
  const inp = document.getElementById("in-persona-search");
  const dd = document.getElementById("persona-search-dropdown");
  const q = normalizarTextoBusqueda(inp.value);
  const lista = maestros.PERSONAS || [];

  const res = q
    ? lista.filter(p => [
        p.codigo, p.nombre, p.nombreArtistico, p.nombreOriginal, p.nombreNativo,
        ...(Array.isArray(p.alias) ? p.alias : [])
      ].map(normalizarTextoBusqueda).some(c => c.includes(q))).slice(0, 15)
    : lista.slice(0, 15);

  let html = res.map(p => {
    const principal = p.nombreArtistico || p.nombre || p.codigo;
    const extras = [p.nombre !== principal ? p.nombre : "", p.nombreOriginal || p.nombreNativo || ""].filter(Boolean).join(" · ");
    return `
      <div class="search-result-item" onmousedown="event.preventDefault(); seleccionarPersonaBuscador('${escaparHtml(p.codigo)}', '${escaparHtml(principal)}')">
        <div>
          <div><strong>${escaparHtml(principal)}</strong> <span class="badge">${escaparHtml(p.codigo)}</span></div>
          ${extras ? `<div class="search-result-meta">${escaparHtml(extras)}</div>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const txt = inp.value.trim();
  html += `
    <div class="search-empty-action">
      <span>¿No existe en PERSONAS.json?</span>
      <button type="button" class="btn btn-primary btn-sm" onmousedown="event.preventDefault(); abrirModalMaestroConTexto('PERSONAS', '${escaparHtml(txt)}')">✨ Crear${txt ? ` "${escaparHtml(txt)}"` : ""}</button>
    </div>
  `;

  dd.innerHTML = html;
  dd.classList.add("open");
}

function filtrarBuscadorPersonaInline(idx) {
  const input = document.getElementById(`inline-pr-input-${idx}`);
  const dropdown = document.getElementById(`inline-pr-dropdown-${idx}`);
  if (!input || !dropdown) return;

  const q = normalizarTextoBusqueda(input.value);
  const lista = maestros.PERSONAS || [];
  const coincidencias = q
    ? lista.filter(p => [
        p.codigo, p.nombre, p.nombreArtistico, p.nombreOriginal, p.nombreNativo,
        ...(Array.isArray(p.alias) ? p.alias : [])
      ].map(normalizarTextoBusqueda).some(c => c.includes(q))).slice(0, 15)
    : lista.slice(0, 15);

  let html = coincidencias.map(p => {
    const principal = p.nombreArtistico || p.nombre || p.codigo;
    const extras = [
      p.nombre && p.nombre !== principal ? p.nombre : "",
      p.nombreOriginal || p.nombreNativo || ""
    ].filter(Boolean).join(" · ");

    return `
      <div class="search-result-item" onmousedown="event.preventDefault(); asignarPersonaInline(${idx}, '${escaparHtml(p.codigo)}')">
        <div>
          <div><strong>${escaparHtml(principal)}</strong> <span class="badge">${escaparHtml(p.codigo)}</span></div>
          ${extras ? `<div class="search-result-meta">${escaparHtml(extras)}</div>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const txt = input.value.trim();
  html += `
    <div class="search-empty-action">
      <span>¿No existe todavía?</span>
      <button type="button" class="btn btn-primary btn-sm" onmousedown="event.preventDefault(); abrirModalMaestroConTexto('PERSONAS', '${escaparHtml(txt)}')">✨ Crear${txt ? ` "${escaparHtml(txt)}"` : ""}</button>
    </div>
  `;

  dropdown.innerHTML = html;
  dropdown.classList.add("open");
}

function seleccionarPersonaBuscador(cod, nombre) {
  document.getElementById("in-persona-codigo").value = cod;
  document.getElementById("in-persona-search").value = `${cod} · ${nombre}`;
  cerrarTodosLosDropdowns();
}

function filtrarBuscadorRelaciones() {
  const inp = document.getElementById("in-rel-search");
  const dd = document.getElementById("rel-search-dropdown");
  const txt = inp.value.trim();
  const res = buscarEnBiblioteca(txt, 15);

  let html = res.map(d => `
    <div class="search-result-item" onmousedown="event.preventDefault(); seleccionarRelacionExistente('${escaparHtml(d.codigo)}', '${escaparHtml(d.titulo || d.codigo)}')">
      <div>
        <div><strong>${escaparHtml(d.titulo || d.codigo)}</strong> <span class="badge">${escaparHtml(d.codigo)}</span></div>
        <div class="search-result-meta">${escaparHtml(d.tipo || "DR")} · ${escaparHtml(d.anio || "—")}</div>
      </div>
    </div>
  `).join("");

  html += `
    <div class="search-empty-action">
      <span>¿Aún no tiene ficha?</span>
      <button type="button" class="btn btn-primary btn-sm" onmousedown="event.preventDefault(); abrirModalNuevaRelacion('${escaparHtml(txt)}')">✨ Crear ficha${txt ? ` "${escaparHtml(txt)}"` : ""}</button>
    </div>
  `;

  dd.innerHTML = html;
  dd.classList.add("open");
}

function seleccionarRelacionExistente(cod, tit) {
  document.getElementById("in-rel-codigo").value = cod;
  document.getElementById("in-rel-search").value = `${cod} · ${tit}`;
  if (!document.getElementById("in-rel-titulo").value) {
    document.getElementById("in-rel-titulo").value = tit;
  }
  cerrarTodosLosDropdowns();
}

function cerrarTodosLosDropdowns() {
  document.querySelectorAll(".search-results-dropdown.open").forEach(el => el.classList.remove("open"));
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-picker-wrap")) {
    cerrarTodosLosDropdowns();
  }
});

async function inicializar() {
  actualizarUIEstadoToken();
  await cargarMaestros();
  await cargarAuditoria();
  seleccionarTablaMaestro("PERSONAS");
  await iniciarNuevoDrama();
}

window.addEventListener("DOMContentLoaded", inicializar);


let indicesInvestigacion = [];
let indicesInvestigacionCargados = false;
let cargaIndicesInvestigacion = null;
function parsearCsvASL(texto) {
  const filas=[]; let fila=[], campo="", comillas=false; const s=String(texto||"").replace(/^\uFEFF/,"");
  for(let i=0;i<s.length;i++){const ch=s[i],sig=s[i+1];
    if(ch==='"'&&comillas&&sig==='"'){campo+='"';i++;}
    else if(ch==='"')comillas=!comillas;
    else if(ch===';'&&!comillas){fila.push(campo);campo="";}
    else if((ch==='\n'||ch==='\r')&&!comillas){if(ch==='\r'&&sig==='\n')i++;fila.push(campo);campo="";if(fila.some(v=>String(v).trim()))filas.push(fila);fila=[];}
    else campo+=ch;
  }
  if(campo.length||fila.length){fila.push(campo);filas.push(fila);}
  if(filas.length<2)return [];
  const cab=filas.shift().map(normalizarTextoBusqueda),pos=n=>cab.indexOf(normalizarTextoBusqueda(n));
  return filas.map(f=>({codigo:f[pos("Código")]||"",pais:String(f[pos("País")]||"").split(/[,\s|]+/).filter(Boolean),anio:f[pos("Año")]||"",estreno:f[pos("Fecha de estreno")]||"",titulo:f[pos("Título")]||"",tituloOriginal:f[pos("Título original")]||"",alias:String(f[pos("Alias")]||"").split("|").map(x=>x.trim()).filter(Boolean)})).filter(d=>d.codigo);
}
async function cargarIndicesInvestigacion(){
  if(indicesInvestigacionCargados)return;if(cargaIndicesInvestigacion)return cargaIndicesInvestigacion;
  cargaIndicesInvestigacion=(async()=>{
    const rutas=["informacion/indice_dramas_activo_false.csv","informacion/indice_dramas_alfabetico.csv"],mapa=new Map();
    for(const ruta of rutas){const r=await fetch(RAW_BASE+"/"+ruta+"?t="+Date.now());if(!r.ok)throw new Error("No se pudo leer "+ruta+" (HTTP "+r.status+")");parsearCsvASL(await r.text()).forEach(d=>{if(!mapa.has(d.codigo))mapa.set(d.codigo,d);});}
    (maestros.BIBLIOTECA||[]).forEach(d=>{if(!d||!d.codigo)return;mapa.set(d.codigo,{codigo:d.codigo,pais:Array.isArray(d.pais)?d.pais:(d.pais?[d.pais]:[]),anio:d.anio||"",estreno:d.estreno||"",titulo:d.titulo||"",tituloOriginal:d.tituloOriginal||"",alias:Array.isArray(d.alias)?d.alias:[]});});
    indicesInvestigacion=[...mapa.values()];indicesInvestigacionCargados=true;
  })();try{await cargaIndicesInvestigacion;}finally{cargaIndicesInvestigacion=null;}
}
async function inicializarInvestigacion(){
  const sel=document.getElementById("inv-pais");if(!sel)return;
  if(!sel.dataset.inicializado){const paises=(maestros.PAISES||[]).filter(p=>p&&p.activo!==false).sort((a,b)=>String(a.nombre||"").localeCompare(String(b.nombre||""),"es"));
    sel.innerHTML='<option value="">-- Seleccionar país --</option>'+paises.map(p=>'<option value="'+escaparHtml(p.codigo)+'">'+escaparHtml(p.bandera||"")+' '+escaparHtml(p.nombre||p.codigo)+'</option>').join("");sel.dataset.inicializado="1";}
  if(!sel.value&&[...sel.options].some(o=>o.value==="JP"))sel.value="JP";
  try{await cargarIndicesInvestigacion();actualizarResultadosInvestigacion();}
  catch(e){document.getElementById("inv-meta").textContent="No se pudieron cargar los índices.";document.getElementById("inv-resultados").innerHTML='<div class="alert-box alert-err">'+escaparHtml(e.message)+'</div>';}
}
function obtenerNombrePaisInvestigacion(codigo){const p=(maestros.PAISES||[]).find(x=>x.codigo===codigo);return p?(p.nombre||codigo):codigo;}
function coincideTextoInvestigacion(d,q){if(!q)return true;return [d.titulo,d.tituloOriginal,...(d.alias||[])].map(normalizarTextoBusqueda).some(c=>c.includes(q));}
function actualizarResultadosInvestigacion(){
  const sel=document.getElementById("inv-pais"),meta=document.getElementById("inv-meta"),cont=document.getElementById("inv-resultados");if(!sel||!meta||!cont)return;
  const pais=sel.value;if(!pais){meta.textContent="Selecciona un país para consultar los índices de ASL.";cont.innerHTML='<div class="empty-list-note">Selecciona un país para empezar.</div>';return;}
  if(!indicesInvestigacionCargados){meta.textContent="Cargando índices de ASL...";cont.innerHTML='<div class="empty-list-note">Un momento, estamos leyendo los índices.</div>';if(!cargaIndicesInvestigacion)inicializarInvestigacion();return;}
  const anio=document.getElementById("inv-anio").value.trim(),q=normalizarTextoBusqueda(document.getElementById("inv-texto").value);
  const lista=indicesInvestigacion.filter(d=>(d.pais||[]).includes(pais)&&(!anio||String(d.anio)===anio)&&coincideTextoInvestigacion(d,q)).sort((a,b)=>String(b.anio).localeCompare(String(a.anio))||String(a.titulo).localeCompare(String(b.titulo),"es"));
  meta.textContent=lista.length+" coincidencia(s) · "+obtenerNombrePaisInvestigacion(pais)+(anio?" · "+anio:"")+(q?' · "'+q+'"':"");
  if(!lista.length){cont.innerHTML='<div class="empty-list-note">No hay coincidencias con estos filtros en los índices cargados.</div>';return;}
  const mostrar=lista.slice(0,100);
  cont.innerHTML='<div class="investigation-list">'+mostrar.map(d=>'<div class="investigation-item"><div class="investigation-item-main"><strong>'+escaparHtml(d.titulo||"Sin título")+'</strong><span class="investigation-original">'+escaparHtml(d.tituloOriginal||"")+'</span><span class="investigation-meta">'+escaparHtml(d.codigo)+' · '+escaparHtml(d.anio||"—")+' · '+escaparHtml(d.estreno||"Sin fecha")+'</span></div><span class="investigation-code">'+escaparHtml(d.codigo)+'</span></div>').join("")+'</div>'+(lista.length>mostrar.length?'<div class="investigation-muted">Se muestran 100 de '+lista.length+'. Añade un año o un título para afinar.</div>':"");
}

let resultadosTemporadaMDL = [];
async function consultarTemporadaMDL(){
  const paisCodigo=document.getElementById("inv-pais").value;
  const anio=String(document.getElementById("inv-mdl-anio").value||"").trim();
  const trimestre=String(document.getElementById("inv-mdl-trimestre").value||"").trim();
  const estado=document.getElementById("inv-mdl-estado");
  const cont=document.getElementById("inv-mdl-resultados");
  if(!paisCodigo){estado.textContent="Selecciona primero un país.";return;}
  if(!/^\\d{4}$/.test(anio)||Number(anio)<1900||Number(anio)>2100){estado.textContent="Introduce un año válido.";return;}
  if(!["1","2","3","4"].includes(trimestre)){estado.textContent="Selecciona un trimestre válido.";return;}
  estado.textContent="Consultando MyDramaList…";
  cont.innerHTML='<div class="empty-list-note">Cargando títulos de la temporada.</div>';
  try{
    const url="https://kuryana.tbdh.app/seasonal/"+encodeURIComponent(anio)+"/"+encodeURIComponent(trimestre);
    const respuesta=await fetch(url,{headers:{Accept:"application/json"}});
    if(!respuesta.ok)throw new Error("La fuente respondió HTTP "+respuesta.status+".");
    const datos=await respuesta.json();
    const items=Array.isArray(datos)?datos:(Array.isArray(datos.items)?datos.items:(Array.isArray(datos.data)?datos.data:[]));
    if(datos.error)throw new Error(datos.description||"La API ha devuelto un error.");
    resultadosTemporadaMDL=items;
    renderizarResultadosTemporadaMDL(paisCodigo,anio,trimestre);
  }catch(e){
    estado.textContent="No se pudo consultar MDL: "+(e.message||"error de conexión");
    cont.innerHTML='<div class="empty-list-note">Puede que el servicio esté temporalmente fuera de línea o que el navegador bloquee la conexión. No se ha modificado ningún dato de ASL.</div>';
  }
}
function renderizarResultadosTemporadaMDL(paisCodigo,anio,trimestre){
  const estado=document.getElementById("inv-mdl-estado"),cont=document.getElementById("inv-mdl-resultados");
  const pais=(maestros.PAISES||[]).find(p=>p.codigo===paisCodigo);
  const claves=[pais?.nombre,...(Array.isArray(pais?.alias)?pais.alias:[])].filter(Boolean).map(normalizarTextoBusqueda);
  const lista=resultadosTemporadaMDL.filter(d=>{
    const nombre=normalizarTextoBusqueda(d.country||d.pais||"");
    return claves.includes(nombre);
  });
  const meses=["","enero-marzo","abril-junio","julio-septiembre","octubre-diciembre"];
  estado.textContent=lista.length+" título(s) de "+(resultadosTemporadaMDL.length)+" devueltos por MDL · "+(pais?.nombre||paisCodigo)+" · Q"+trimestre+" "+anio;
  if(!lista.length){
    cont.innerHTML='<div class="empty-list-note">La consulta respondió, pero no encontramos títulos para este país en ese trimestre. Comprueba si MDL devuelve el país con otro nombre o si la temporada no contiene resultados.</div>';
    return;
  }
  cont.innerHTML='<div class="investigation-list">'+lista.map(d=>{
    const titulo=d.title||d.titulo||d.name||"Sin título";
    const fecha=d.air_start||d.start_date||d.fecha_inicio||"Fecha no indicada";
    const episodios=d.episodes||d.episode_count||"—";
    let enlace=typeof d.url==="string"&&d.url.startsWith("https://mydramalist.com/")?d.url:"";
    if(!enlace&&typeof d.slug==="string")enlace="https://mydramalist.com/"+d.slug.replace(/^\\//,"");
    if(!enlace&&d.id)enlace="https://mydramalist.com/"+encodeURIComponent(d.id);
    return '<div class="investigation-item"><div class="investigation-item-main"><strong>'+escaparHtml(titulo)+'</strong><span class="investigation-meta">'+escaparHtml(d.country||d.pais||"País no indicado")+' · Inicio: '+escaparHtml(fecha)+' · Episodios: '+escaparHtml(episodios)+'</span></div>'+(enlace?'<a class="btn btn-sm" href="'+escaparHtml(enlace)+'" target="_blank" rel="noopener">Ver en MDL ↗</a>':'')+'</div>';
  }).join("")+'</div>';
}
function construirConsultaInvestigacion(){
  const codigo=document.getElementById("inv-pais").value,modo=document.getElementById("inv-modo").value,anio=document.getElementById("inv-anio").value.trim(),texto=document.getElementById("inv-texto").value.trim();
  if(!codigo){alert("Selecciona primero un país.");return null;}
  const p=(maestros.PAISES||[]).find(x=>x.codigo===codigo);
  // Para buscar en fuentes internacionales usamos el nombre inglés del país,
  // no acumulamos el nombre español, la transliteración y el alfabeto local.
  const pais=(Array.isArray(p?.alias)&&p.alias.length?p.alias[0]:(p?.nombre||codigo));
  const tema=modo==="finalizados"?"completed drama series":"upcoming drama series";
  return [pais,tema,anio,texto].filter(Boolean).join(" ").replace(/\s+/g," ").trim();
}
function buscarInvestigacionWeb(fuente){
  const q=construirConsultaInvestigacion();if(!q)return;let url;
  const parametros="&hl=es&lr=lang_en";
  if(fuente==="mdl")url="https://www.google.com/search?q="+encodeURIComponent(q+" site:mydramalist.com")+parametros;
  else if(fuente==="news")url="https://www.google.com/search?tbm=nws&q="+encodeURIComponent(q)+parametros;
  else url="https://www.google.com/search?q="+encodeURIComponent(q)+parametros;
  window.open(url,"_blank","noopener");
}
