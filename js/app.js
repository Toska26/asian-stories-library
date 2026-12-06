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

  const inputEntidad = document.getElementById("in-entidad-search");
  const codigoEntidad = document.getElementById("in-entidad-codigo");
  if (inputEntidad && codigoEntidad) {
    inputEntidad.value = "";
    codigoEntidad.value = "";
    actualizarFuncionesEntidadSeleccionada();
  }
}

function filtrarBuscadorEntidad() {
  const input = document.getElementById("in-entidad-search");
  const codigoInput = document.getElementById("in-entidad-codigo");
  const dropdown = document.getElementById("entidad-search-dropdown");
  if (!input || !codigoInput || !dropdown) return;

  // Si el usuario modifica el texto tras seleccionar, invalida la selección anterior.
  codigoInput.value = "";
  const contenedorFunciones = document.getElementById("in-entidad-funciones");
  if (contenedorFunciones) contenedorFunciones.innerHTML = '<span class="empty-list-note">Selecciona una entidad para ver sus funciones.</span>';

  const q = normalizarTextoBusqueda(input.value);
  const entidades = (maestros.ENTIDADES || []).filter(e => {
    const campos = [e.codigo, e.nombre, e.pais, ...(Array.isArray(e.alias) ? e.alias : []), ...(Array.isArray(e.tipos) ? e.tipos : [e.tipos || ""])]
      .map(normalizarTextoBusqueda);
    return !q || campos.some(c => c.includes(q));
  }).slice(0, 25);

  dropdown.innerHTML = entidades.length ? entidades.map(e => {
    const tipos = Array.isArray(e.tipos) ? e.tipos.join(", ") : (e.tipos || "Sin función definida");
    return `
      <div class="search-result-item" data-codigo="${escaparHtml(e.codigo)}" data-nombre="${escaparHtml(e.nombre || e.codigo)}"
           onmousedown="event.preventDefault(); seleccionarEntidadBuscador(this.dataset.codigo, this.dataset.nombre)">
        <div>
          <div><strong>${escaparHtml(e.nombre || e.codigo)}</strong> <span class="badge">${escaparHtml(e.codigo || "")}</span></div>
          <div class="search-result-meta">${escaparHtml(tipos)}${e.pais ? " · " + escaparHtml(e.pais) : ""}</div>
        </div>
      </div>
    `;
  }).join("") : '<div class="search-result-item search-result-meta">No se encontraron entidades.</div>';
  dropdown.classList.add("open");
}

function seleccionarEntidadBuscador(codigo, nombre) {
  const input = document.getElementById("in-entidad-search");
  const codigoInput = document.getElementById("in-entidad-codigo");
  if (!input || !codigoInput) return;
  codigoInput.value = codigo;
  input.value = `${codigo} · ${nombre}`;
  cerrarTodosLosDropdowns();
  actualizarFuncionesEntidadSeleccionada();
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
  const sel=document.getElementById("inv-pais"),selMDL=document.getElementById("inv-mdl-pais");
  if(!sel)return;
  const paises=(maestros.PAISES||[]).filter(p=>p&&p.activo!==false).sort((a,b)=>String(a.nombre||"").localeCompare(String(b.nombre||""),"es"));
  const opciones=paises.map(p=>'<option value="'+escaparHtml(p.codigo)+'">'+escaparHtml(p.bandera||"")+' '+escaparHtml(p.nombre||p.codigo)+'</option>').join("");
  if(!sel.dataset.inicializado){sel.innerHTML='<option value="">-- Seleccionar país --</option>'+opciones;sel.dataset.inicializado="1";}
  if(selMDL&&!selMDL.dataset.inicializado){selMDL.innerHTML='<option value="">Todos los países</option>'+opciones;selMDL.dataset.inicializado="1";}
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
  const anio=document.getElementById("inv-busqueda-anio").value.trim(),q=normalizarTextoBusqueda(document.getElementById("inv-texto").value);
  const lista=indicesInvestigacion.filter(d=>(d.pais||[]).includes(pais)&&(!anio||String(d.anio)===anio)&&coincideTextoInvestigacion(d,q)).sort((a,b)=>String(b.anio).localeCompare(String(a.anio))||String(a.titulo).localeCompare(String(b.titulo),"es"));
  meta.textContent=lista.length+" coincidencia(s) · "+obtenerNombrePaisInvestigacion(pais)+(anio?" · "+anio:"")+(q?' · "'+q+'"':"");
  if(!lista.length){cont.innerHTML='<div class="empty-list-note">No hay coincidencias con estos filtros en los índices cargados.</div>';return;}
  const mostrar=lista.slice(0,100);
  cont.innerHTML='<div class="investigation-list">'+mostrar.map(d=>'<div class="investigation-item"><div class="investigation-item-main"><strong>'+escaparHtml(d.titulo||"Sin título")+'</strong><span class="investigation-original">'+escaparHtml(d.tituloOriginal||"")+'</span><span class="investigation-meta">'+escaparHtml(d.codigo)+' · '+escaparHtml(d.anio||"—")+' · '+escaparHtml(d.estreno||"Sin fecha")+'</span></div><span class="investigation-code">'+escaparHtml(d.codigo)+'</span></div>').join("")+'</div>'+(lista.length>mostrar.length?'<div class="investigation-muted">Se muestran 100 de '+lista.length+'. Añade un año o un título para afinar.</div>':"");
}

function consultarTemporadaMDL(){
  const paisCodigo=document.getElementById("inv-mdl-pais")?.value||"";
  const campoAnio=document.getElementById("inv-anio");
  const anio=campoAnio ? campoAnio.valueAsNumber : NaN;
  const trimestre=String(document.getElementById("inv-trimestre")?.value||"");
  const estado=document.getElementById("inv-mdl-estado");
  const cont=document.getElementById("inv-mdl-resultados");
  if(!estado||!cont)return;
  if(!Number.isInteger(anio)||anio<1900||anio>2100){estado.textContent="Introduce un año válido entre 1900 y 2100.";campoAnio?.focus();return;}
  if(!["1","2","3","4"].includes(trimestre)){estado.textContent="Selecciona un trimestre válido.";return;}
  const pais=(maestros.PAISES||[]).find(p=>p.codigo===paisCodigo);
  const nombreMDL=pais?(Array.isArray(pais.alias)&&pais.alias.length?pais.alias[0]:(pais.nombre||paisCodigo)):"";
  let url="https://mydramalist.com/episode-calendar/q"+trimestre+"-"+String(anio)+"?view=large&scope=all&tz=Europe%2FMadrid&sort=start-date";
  if(paisCodigo)url+="&country%5B%5D="+encodeURIComponent(nombreMDL);
  const etiquetaPais=pais?(pais.nombre||paisCodigo):"todos los países";
  estado.textContent="Abriendo el calendario de MyDramaList · "+etiquetaPais+" · Q"+trimestre+" "+anio;
  cont.innerHTML='<div class="empty-list-note">El calendario se abre directamente en MyDramaList. Allí puedes revisar los títulos y sus fechas de inicio.</div><p style="margin-top:10px;"><a class="btn btn-primary" href="'+escaparHtml(url)+'" target="_blank" rel="noopener">Abrir calendario '+(pais?'filtrado':'global')+' ↗</a></p>';
  window.open(url,"_blank","noopener");
}
function construirConsultaInvestigacion(){
  const codigo=document.getElementById("inv-pais")?.value||"";
  const modo=document.getElementById("inv-modo")?.value||"novedades";
  const anio=document.getElementById("inv-busqueda-anio")?.value.trim()||"";
  const texto=document.getElementById("inv-texto")?.value.trim()||"";
  if(!codigo){alert("Selecciona primero un país.");return null;}
  const p=(maestros.PAISES||[]).find(x=>x.codigo===codigo);
  const pais=(Array.isArray(p?.alias)&&p.alias.length?p.alias[0]:(p?.nombre||codigo));
  const tema=modo==="finalizados"
    ? "drama series completed finale last episode official broadcaster production company"
    : "upcoming new announced drama series premiere official broadcaster production company";
  return [pais,tema,anio,texto].filter(Boolean).join(" ").replace(/\s+/g," ").trim();
}
function buscarInvestigacionWeb(fuente){
  const q=construirConsultaInvestigacion();if(!q)return;
  let url="";
  const parametros="&hl=es";
  if(fuente==="mdl"){
    const consulta=q+" site:mydramalist.com";
    url="https://www.google.com/search?q="+encodeURIComponent(consulta)+parametros;
  }else if(fuente==="news"){
    url="https://www.google.com/search?tbm=nws&q="+encodeURIComponent(q)+parametros;
  }else{
    const consulta=q+" (official OR official website OR press release) -site:mydramalist.com";
    url="https://www.google.com/search?q="+encodeURIComponent(consulta)+parametros;
  }
  window.open(url,"_blank","noopener");
}
