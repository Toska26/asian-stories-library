
function seleccionarPestanaDrama(clave) {
  document.querySelectorAll("[data-drama-tab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.dramaTab === clave);
  });
  document.querySelectorAll("[data-drama-panel]").forEach(panel => {
    panel.classList.toggle("active", panel.dataset.dramaPanel === clave);
  });
}

let dramaActual = null;
let esModoNuevo = true;
let jsonEsValido = true;

const CONFIG_MULTIMEDIA = {
  trailers: {
    claveJson: "trailers",
    clavesLegado: ["trailers", "trailer"],
    inputTituloId: "in-trailer-titulo",
    inputUrlId: "in-trailer-url",
    listaId: "lista-trailers-editor",
    tituloDefecto: "Tráiler"
  },
  teasers: {
    claveJson: "teasers",
    clavesLegado: ["teasers", "teaser"],
    inputTituloId: "in-teaser-titulo",
    inputUrlId: "in-teaser-url",
    listaId: "lista-teasers-editor",
    tituloDefecto: "Teaser"
  },
  pilotos: {
    claveJson: "pilotos",
    clavesLegado: ["pilotos", "piloto", "pilot"],
    inputTituloId: "in-piloto-titulo",
    inputUrlId: "in-piloto-url",
    listaId: "lista-pilotos-editor",
    tituloDefecto: "Piloto"
  },
  ost: {
    claveJson: "ost",
    clavesLegado: ["ost", "OST"],
    inputTituloId: "in-ost-titulo",
    inputUrlId: "in-ost-url",
    listaId: "lista-ost-editor",
    tituloDefecto: "OST"
  },
  videos: {
    claveJson: "videos",
    clavesLegado: ["videos", "video"],
    inputTituloId: "in-videos-titulo",
    inputUrlId: "in-videos-url",
    listaId: "lista-videos-editor",
    tituloDefecto: "Video"
  }
};

function obtenerTipoRelacionCatalogo(codigo) {
  const clave = String(codigo || "").trim().toLowerCase();
  return (maestros.TIPOS_RELACIONES || []).find(item =>
    String(item.codigo || item.id || "").trim().toLowerCase() === clave
  ) || null;
}

function sugerirRelacionInversa(tipoDirecta) {
  const selInversa = document.getElementById("nr-rel-inversa");
  if (!selInversa) return;

  const relacion = obtenerTipoRelacionCatalogo(tipoDirecta);
  const candidata = relacion && relacion.inverso;
  if (!candidata) return;

  const coincidencia = [...selInversa.options].find(o =>
    o.value.toLowerCase() === String(candidata).trim().toLowerCase()
  );
  if (coincidencia) selInversa.value = coincidencia.value;
}

function enlazarEventoRelacionInversaModal() {
  const selDirecta = document.getElementById("nr-rel-directa");
  if (!selDirecta || selDirecta.dataset.boundInverse === "true") return;

  selDirecta.dataset.boundInverse = "true";
  selDirecta.addEventListener("change", () => {
    sugerirRelacionInversa(selDirecta.value);
  });
}

function obtenerIdiomasSugeridosPorPaises(codigosPais) {
  const porIdioma = new Map();

  (codigosPais || []).forEach(codP => {
    const infoPais = (maestros.PAISES || []).find(p =>
      typeof p === "object" && String(p.codigo || "").toUpperCase() === String(codP || "").toUpperCase()
    );
    if (!infoPais) return;

    const listaIdiomas = Array.isArray(infoPais.idioma)
      ? infoPais.idioma
      : (infoPais.idioma ? [infoPais.idioma] : []);

    listaIdiomas.forEach(codId => {
      const idioma = String(codId || "").trim().toLowerCase();
      if (!idioma) return;
      if (!porIdioma.has(idioma)) porIdioma.set(idioma, []);
      const paises = porIdioma.get(idioma);
      const nombre = infoPais.nombre || infoPais.codigo;
      if (!paises.includes(nombre)) paises.push(nombre);
    });
  });

  return Array.from(porIdioma.entries()).map(([idioma, paises]) => ({
    idioma,
    paises,
    etiqueta: `${paises.join(" / ")} (${idioma})`
  }));
}

function actualizarOpcionesSelectIdioma(idiomaActual = "") {
  const selIdioma = document.getElementById("f-idioma");
  if (!selIdioma) return;

  const porIdioma = new Map();
  (maestros.PAISES || []).forEach(p => {
    if (!p || typeof p !== "object") return;
    const listaIdiomas = Array.isArray(p.idioma)
      ? p.idioma
      : (p.idioma ? [p.idioma] : []);

    listaIdiomas.forEach(cod => {
      const idioma = String(cod || "").trim().toLowerCase();
      if (!idioma) return;
      if (!porIdioma.has(idioma)) porIdioma.set(idioma, []);
      const paises = porIdioma.get(idioma);
      const nombre = p.nombre || p.codigo;
      if (!paises.includes(nombre)) paises.push(nombre);
    });
  });

  const actualNorm = String(idiomaActual || "").trim().toLowerCase();
  if (actualNorm && !porIdioma.has(actualNorm)) {
    porIdioma.set(actualNorm, ["Sin país asociado"]);
  }

  selIdioma.innerHTML = `<option value="">-- Seleccionar idioma --</option>` +
    Array.from(porIdioma.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([idioma, paises]) => {
        const etiqueta = `${paises.join(" / ")} (${idioma})`;
        return `<option value="${escaparHtml(idioma)}">${escaparHtml(etiqueta)}</option>`;
      }).join("");

  if (actualNorm) selIdioma.value = actualNorm;
}

function renderizarIdiomasSugeridosPorPais() {
  const cont = document.getElementById("idiomas-sugeridos-pais");
  if (!cont || !dramaActual) return;

  const sugeridos = obtenerIdiomasSugeridosPorPaises(dramaActual.pais || []);
  const idiomaSeleccionado = String(dramaActual.idioma || "").trim().toLowerCase();

  if (sugeridos.length === 0) {
    cont.innerHTML = `<span style="font-size:11px; color:var(--muted);">Selecciona un país para ver sus idiomas asociados.</span>`;
    return;
  }

  cont.innerHTML = `<span style="font-size:11px; color:var(--muted); margin-right:4px;">Idiomas sugeridos:</span>` +
    sugeridos.map(s => {
      const activo = s.idioma === idiomaSeleccionado ? "active" : "";
      return `
        <button type="button" class="lang-suggest-chip ${activo}"
                title="Idioma ${escaparHtml(s.idioma)} asociado a: ${escaparHtml(s.paises.join(", "))}"
                onclick="seleccionarIdiomaSugerido('${escaparHtml(s.idioma)}')">
          ${escaparHtml(s.etiqueta)}
        </button>
      `;
    }).join("");
}

function seleccionarIdiomaSugerido(codIdioma) {
  actualizarOpcionesSelectIdioma(codIdioma);
  document.getElementById("f-idioma").value = codIdioma;
  sincronizarFormularioADrama();
  renderizarIdiomasSugeridosPorPais();
}

async function iniciarNuevoDrama() {
  esModoNuevo = true;
  const banner = document.getElementById("editor-status-banner");
  banner.className = "alert-box alert-info";
  banner.textContent = "⏳ Calculando siguiente código libre real en GitHub...";

  const nuevoCodigo = await obtenerSiguienteCodigoDramaLibre();

  dramaActual = {
    codigo: nuevoCodigo,
    bl: false,
    gl: false,
    titulo: "",
    tituloOriginal: "",
    alias: [],
    pais: [],
    idioma: "",
    anio: new Date().getFullYear(),
    tipo: "DR",
    franquicia: null,
    serie: "",
    temporadas: 1,
    temporada: 1,
    episodios: null,
    duracion: null,
    estado: "finalizado",
    estreno: "",
    finalizacion: "",
    generos: [],
    tags: [],
    personas: [],
    ships: [],
    entidades: [],
    sinopsis: "",
    activo: true,
    revisado: false,
    relaciones: [],
    origen: null,
    especiales: [],
    historias: [],
    remake: null,
    multimedia: { portada: [], trailers: [], teasers: [], pilotos: [], ost: [], videos: [] }
  };

  banner.textContent = `✨ Creando ficha nueva con código libre verificado: ${nuevoCodigo}`;
  volcarDramaAFormulario();
  actualizarBotonEliminarDrama();
}

async function cargarDrama(codigo, mantenerCola = false) {
  const codLim = String(codigo || "").trim().toUpperCase();
  if (!codLim) return;
  if (!mantenerCola) cerrarColaRevision();

  const banner = document.getElementById("editor-status-banner");
  banner.className = "alert-box alert-info";
  banner.textContent = `⏳ Cargando datos/dramas/${codLim}.json...`;

  try {
    const data = await fetchJsonSinCache(`datos/dramas/${codLim}.json`);
    dramaActual = data;
    if (!dramaActual.multimedia || typeof dramaActual.multimedia !== "object" || Array.isArray(dramaActual.multimedia)) {
      dramaActual.multimedia = { portada: [] };
    }
    if (!Array.isArray(dramaActual.multimedia.portada)) dramaActual.multimedia.portada = [];
    if (!Array.isArray(dramaActual.personas)) dramaActual.personas = [];
    if (!Array.isArray(dramaActual.ships)) dramaActual.ships = [];
    if (!Array.isArray(dramaActual.entidades)) dramaActual.entidades = [];
    if (!Array.isArray(dramaActual.relaciones)) dramaActual.relaciones = [];
    if (!Array.isArray(dramaActual.especiales)) dramaActual.especiales = [];
    if (!Array.isArray(dramaActual.historias)) dramaActual.historias = [];
    if (!Array.isArray(dramaActual.generos)) dramaActual.generos = dramaActual.generos ? [dramaActual.generos].flat().filter(Boolean) : [];
    if (!Array.isArray(dramaActual.tags)) dramaActual.tags = dramaActual.tags ? [dramaActual.tags].flat().filter(Boolean) : [];
    if (!Array.isArray(dramaActual.pais)) dramaActual.pais = dramaActual.pais ? [dramaActual.pais] : [];
    if (!Array.isArray(dramaActual.alias)) dramaActual.alias = [];

    Object.keys(CONFIG_MULTIMEDIA).forEach(tipo => asegurarArrayMultimedia(tipo));

    esModoNuevo = false;
    banner.className = "alert-box alert-ok";
    banner.textContent = `✏️ Editando ficha existente: ${codLim} — ${dramaActual.titulo || ""}`;
    volcarDramaAFormulario();
    actualizarBotonEliminarDrama();
  } catch (e) {
    banner.className = "alert-box alert-err";
    banner.textContent = `❌ No se pudo cargar datos/dramas/${codLim}.json: ${e.message}`;
  }
}

function recargarFichaActualDesdeGitHub() {
  if (dramaActual && dramaActual.codigo) {
    cargarDrama(dramaActual.codigo, colaRevision.length > 0);
  }
}

function volcarDramaAFormulario() {
  if (!dramaActual) return;

  document.getElementById("f-codigo").value = dramaActual.codigo || "";
  document.getElementById("f-tipo").value = dramaActual.tipo || "DR";
  document.getElementById("f-bl").checked = Boolean(dramaActual.bl);
  document.getElementById("f-gl").checked = Boolean(dramaActual.gl);
  document.getElementById("f-activo").checked = dramaActual.activo !== false;
  document.getElementById("f-revisado").checked = Boolean(dramaActual.revisado);

  document.getElementById("f-titulo").value = dramaActual.titulo || "";
  document.getElementById("f-tituloOriginal").value = dramaActual.tituloOriginal || "";

  actualizarOpcionesSelectIdioma(dramaActual.idioma || "");
  document.getElementById("f-idioma").value = dramaActual.idioma || "";

  document.getElementById("f-anio").value = dramaActual.anio ?? "";
  const estadoFicha = dramaActual.estado || "finalizado";
  if (typeof asegurarOpcionEstado === "function") asegurarOpcionEstado(estadoFicha);
  document.getElementById("f-estado").value = estadoFicha;
  document.getElementById("f-estreno").value = dramaActual.estreno || "";
  document.getElementById("f-finalizacion").value = dramaActual.finalizacion || "";

  document.getElementById("f-episodios").value = dramaActual.episodios ?? "";
  document.getElementById("f-duracion").value = dramaActual.duracion ?? "";
  document.getElementById("f-temporada").value = dramaActual.temporada ?? "";
  document.getElementById("f-temporadas").value = dramaActual.temporadas ?? "";

  document.getElementById("f-serie").value = dramaActual.serie || "";

  const franCod = dramaActual.franquicia && typeof dramaActual.franquicia === "object"
    ? dramaActual.franquicia.codigo
    : (typeof dramaActual.franquicia === "string" ? dramaActual.franquicia : "");
  const franOrd = dramaActual.franquicia && typeof dramaActual.franquicia === "object"
    ? (dramaActual.franquicia.orden ?? "")
    : "";
  document.getElementById("f-franquicia").value = franCod || "";
  document.getElementById("f-franquicia-orden").value = franOrd;

  const remCod = dramaActual.remake && typeof dramaActual.remake === "object"
    ? dramaActual.remake.codigo
    : (typeof dramaActual.remake === "string" ? dramaActual.remake : "");
  const remOrd = dramaActual.remake && typeof dramaActual.remake === "object"
    ? (dramaActual.remake.orden ?? "")
    : "";
  document.getElementById("f-remake-codigo").value = remCod || "";
  document.getElementById("f-remake-orden").value = remOrd;
  document.getElementById("f-universo").value = dramaActual.universo || "";
  actualizarInfoSerieHelper();

  const elGeneros = document.getElementById("f-generos");
  if (elGeneros) {
    elGeneros.value = Array.isArray(dramaActual.generos) ? dramaActual.generos.join("\n") : (dramaActual.generos || "");
  }

  const elTags = document.getElementById("f-tags");
  if (elTags) {
    elTags.value = Array.isArray(dramaActual.tags) ? dramaActual.tags.join("\n") : (dramaActual.tags || "");
  }

  document.getElementById("f-sinopsis").value = dramaActual.sinopsis || "";

  volcarOrigenAFormulario();
  poblarTiposRelacionEditor();

  renderizarChipsEditor();
  renderizarIdiomasSugeridosPorPais();
  renderizarListasEditor();
  actualizarSalidaJson();
}

function sincronizarFormularioADrama() {
  if (!dramaActual) return;

  dramaActual.codigo = document.getElementById("f-codigo").value.trim().toUpperCase();
  dramaActual.tipo = document.getElementById("f-tipo").value;
  dramaActual.bl = document.getElementById("f-bl").checked;
  dramaActual.gl = document.getElementById("f-gl").checked;
  dramaActual.activo = document.getElementById("f-activo").checked;
  dramaActual.revisado = document.getElementById("f-revisado").checked;

  dramaActual.titulo = document.getElementById("f-titulo").value;
  dramaActual.tituloOriginal = document.getElementById("f-tituloOriginal").value;
  dramaActual.idioma = document.getElementById("f-idioma").value;

  const anioVal = document.getElementById("f-anio").value;
  dramaActual.anio = anioVal !== "" ? Number(anioVal) : null;
  dramaActual.estado = document.getElementById("f-estado").value;
  dramaActual.estreno = document.getElementById("f-estreno").value;
  dramaActual.finalizacion = document.getElementById("f-finalizacion").value;

  const epVal = document.getElementById("f-episodios").value;
  const durVal = document.getElementById("f-duracion").value;
  const tempVal = document.getElementById("f-temporada").value;
  const tempsVal = document.getElementById("f-temporadas").value;
  dramaActual.episodios = epVal !== "" ? Number(epVal) : null;
  dramaActual.duracion = durVal !== "" ? Number(durVal) : null;
  dramaActual.temporada = tempVal !== "" ? Number(tempVal) : null;
  dramaActual.temporadas = tempsVal !== "" ? Number(tempsVal) : null;

  dramaActual.serie = document.getElementById("f-serie").value.trim().toUpperCase();
  const universoVal = document.getElementById("f-universo").value;
  if (universoVal) dramaActual.universo = universoVal;
  else delete dramaActual.universo;
  actualizarInfoSerieHelper();

  const franCod = document.getElementById("f-franquicia").value.trim();
  const franOrd = document.getElementById("f-franquicia-orden").value;
  if (franCod) {
    dramaActual.franquicia = {
      codigo: franCod,
      ...(franOrd !== "" ? { orden: Number(franOrd) } : {})
    };
  } else {
    delete dramaActual.franquicia;
  }

  const remCod = document.getElementById("f-remake-codigo").value.trim().toUpperCase();
  const remOrd = document.getElementById("f-remake-orden").value;
  if (remCod) {
    dramaActual.remake = {
      codigo: remCod,
      ...(remOrd !== "" ? { orden: Number(remOrd) } : {})
    };
  } else {
    delete dramaActual.remake;
  }

  sincronizarCamposExtrasDesdeFormulario();
  sincronizarOrigenDesdeFormulario();
  dramaActual.sinopsis = document.getElementById("f-sinopsis").value;

  renderizarIdiomasSugeridosPorPais();
  actualizarSalidaJson();
}

function agregarPais() {
  const val = document.getElementById("sel-pais").value;
  if (!val || !dramaActual) return;
  if (!Array.isArray(dramaActual.pais)) dramaActual.pais = [];
  if (!dramaActual.pais.includes(val)) {
    dramaActual.pais.push(val);
    const selIdioma = document.getElementById("f-idioma");
    if (!selIdioma.value) {
      const sugeridos = obtenerIdiomasSugeridosPorPaises([val]);
      if (sugeridos.length > 0) {
        actualizarOpcionesSelectIdioma(sugeridos[0].idioma);
        selIdioma.value = sugeridos[0].idioma;
        dramaActual.idioma = sugeridos[0].idioma;
      }
    }
  }
  document.getElementById("sel-pais").value = "";
  renderizarChipsEditor();
  renderizarIdiomasSugeridosPorPais();
  actualizarSalidaJson();
}

function quitarPais(idx) {
  dramaActual.pais.splice(idx, 1);
  renderizarChipsEditor();
  renderizarIdiomasSugeridosPorPais();
  actualizarSalidaJson();
}

function agregarAlias() {
  const inp = document.getElementById("in-alias");
  const val = inp.value.trim();
  if (!val || !dramaActual) return;
  if (!Array.isArray(dramaActual.alias)) dramaActual.alias = [];
  if (!dramaActual.alias.includes(val)) dramaActual.alias.push(val);
  inp.value = "";
  renderizarChipsEditor();
  actualizarSalidaJson();
}

function quitarAlias(idx) {
  dramaActual.alias.splice(idx, 1);
  renderizarChipsEditor();
  actualizarSalidaJson();
}

function renderizarChipsEditor() {
  document.getElementById("chips-pais").innerHTML = (dramaActual.pais || []).map((c, i) => {
    const pObj = (maestros.PAISES || []).find(p => typeof p === "object" && p.codigo === c);
    const etiqueta = pObj ? `${pObj.bandera || ""} ${pObj.nombre} (${c})` : c;
    return `<span class="chip">${escaparHtml(etiqueta)} <button type="button" onclick="quitarPais(${i})">×</button></span>`;
  }).join("");

  document.getElementById("chips-alias").innerHTML = (dramaActual.alias || []).map((a, i) =>
    `<span class="chip">${escaparHtml(a)} <button type="button" onclick="quitarAlias(${i})">×</button></span>`
  ).join("");
}

function agregarPersona() {
  const cod = document.getElementById("in-persona-codigo").value.trim().toUpperCase();
  const personaje = document.getElementById("in-persona-personaje").value.trim();
  const func = document.getElementById("in-persona-funcion").value;
  const principal = document.getElementById("in-persona-principal").checked;

  if (!cod && !personaje) return;

  dramaActual.personas.push({
    ...(cod ? { persona: cod } : {}),
    nombre: personaje,
    funcion: [func],
    principal
  });

  document.getElementById("in-persona-search").value = "";
  document.getElementById("in-persona-codigo").value = "";
  document.getElementById("in-persona-personaje").value = "";
  document.getElementById("in-persona-principal").checked = false;

  renderizarListasEditor();
  actualizarSalidaJson();
}

function autocompletarPersonajesShip() {
  const codigo = document.getElementById("in-ship-codigo")?.value || "";
  const ficha = (maestros.SHIPS || []).find(s => String(s.codigo || "").toUpperCase() === codigo.toUpperCase());
  if (!ficha || !Array.isArray(ficha.personas)) return;
  const nombres = ficha.personas.map(cod => {
    const persona = (dramaActual.personas || []).find(p => String(p.persona || "").toUpperCase() === String(cod).toUpperCase());
    return persona ? String(persona.nombre || "") : "";
  });
  document.getElementById("in-ship-personaje1").value = nombres[0] || "";
  document.getElementById("in-ship-personaje2").value = nombres[1] || "";
}

function agregarShipDrama() {
  const codigo = String(document.getElementById("in-ship-codigo").value || "").trim().toUpperCase();
  const personaje1 = document.getElementById("in-ship-personaje1").value.trim();
  const personaje2 = document.getElementById("in-ship-personaje2").value.trim();
  if (!personaje1 || !personaje2) {
    alert("Indica los dos personajes de la pareja.");
    return;
  }
  const duplicado = (dramaActual.ships || []).some(s =>
    (codigo && String(s.ship || "").toUpperCase() === codigo) ||
    (!codigo && Array.isArray(s.personajes) && s.personajes.map(x => String(x).toLowerCase()).sort().join("|") === [personaje1, personaje2].map(x => x.toLowerCase()).sort().join("|"))
  );
  if (duplicado) {
    alert("Esta pareja ya está añadida a la ficha.");
    return;
  }
  dramaActual.ships.push({
    ...(codigo ? { ship: codigo } : {}),
    personajes: [personaje1, personaje2],
    multimedia: []
  });
  document.getElementById("in-ship-codigo").value = "";
  document.getElementById("in-ship-personaje1").value = "";
  document.getElementById("in-ship-personaje2").value = "";
  renderizarListasEditor();
  actualizarSalidaJson();
}

function asignarPersonaInline(idx, codigoPr) {
  if (!dramaActual || !Array.isArray(dramaActual.personas) || !dramaActual.personas[idx]) return;
  const actual = dramaActual.personas[idx];
  dramaActual.personas[idx] = {
    persona: codigoPr.toUpperCase(),
    nombre: actual.nombre || "",
    funcion: Array.isArray(actual.funcion) ? actual.funcion : ["Actor"],
    principal: Boolean(actual.principal)
  };
  renderizarListasEditor();
  actualizarSalidaJson();
}

function desvincularPersonaFila(idx) {
  if (!dramaActual || !Array.isArray(dramaActual.personas) || !dramaActual.personas[idx]) return;
  dramaActual.personas[idx].persona = "";
  renderizarListasEditor();
  actualizarSalidaJson();
}

function agregarEntidad() {
  const cod = document.getElementById("in-entidad-codigo").value;
  const funciones = [...document.querySelectorAll('#in-entidad-funciones input[type="checkbox"]:checked')]
    .map(input => input.value);
  if (!cod) {
    alert("Selecciona una entidad.");
    return;
  }
  if (!funciones.length) {
    alert("Selecciona al menos una función para la entidad.");
    return;
  }

  const existente = dramaActual.entidades.find(e => e.codigo === cod);
  if (existente) {
    const funcionesActuales = Array.isArray(existente.funcion)
      ? existente.funcion
      : (existente.funcion ? [existente.funcion] : []);
    existente.funcion = [...new Set([...funcionesActuales, ...funciones])];
  } else {
    dramaActual.entidades.push({ codigo: cod, funcion: funciones });
  }

  document.getElementById("in-entidad-codigo").value = "";
  document.getElementById("in-entidad-search").value = "";
  actualizarFuncionesEntidadSeleccionada();
  renderizarListasEditor();
  actualizarSalidaJson();
}

function agregarRelacion() {
  if (!Array.isArray(dramaActual.relaciones)) dramaActual.relaciones = [];
  const tipo = document.getElementById("in-rel-tipo").value;
  const cod = document.getElementById("in-rel-codigo").value.trim().toUpperCase();
  const titulo = document.getElementById("in-rel-titulo").value.trim();
  const desc = document.getElementById("in-rel-desc").value.trim();

  if (!cod && !titulo) return;

  dramaActual.relaciones.push({
    tipo,
    codigos: cod ? [cod] : [],
    titulo: titulo || cod,
    ...(desc ? { descripcion: desc } : {})
  });

  document.getElementById("in-rel-search").value = "";
  document.getElementById("in-rel-codigo").value = "";
  document.getElementById("in-rel-titulo").value = "";
  document.getElementById("in-rel-desc").value = "";

  renderizarListasEditor();
  actualizarSalidaJson();
}

function poblarTiposRelacionEditor(valorActual = "") {
  const sel = document.getElementById("in-rel-tipo");
  if (!sel) return;
  const tipos = Array.isArray(maestros?.TIPOS_RELACIONES) ? [...maestros.TIPOS_RELACIONES] : [];
  tipos.sort((a,b) => Number(a.orden || 999) - Number(b.orden || 999));
  const html = tipos.map(t => {
    const codigo = String(t.codigo || t.id || "");
    return codigo ? `<option value="${escaparHtml(codigo)}">${escaparHtml(t.nombre || codigo)}</option>` : "";
  }).join("");
  sel.innerHTML = html || '<option value="relacionado">Producción relacionada</option>';
  if (valorActual && [...sel.options].some(o => o.value === valorActual)) sel.value = valorActual;
}

function actualizarRelacionExistente(indice, campo, valor) {
  const relacion = dramaActual?.relaciones?.[indice];
  if (!relacion) return;
  if (campo === "codigos") {
    relacion.codigos = String(valor || "").split(/[,;\\n]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  } else {
    relacion[campo] = valor;
    if (campo === "descripcion" && !String(valor || "").trim()) delete relacion.descripcion;
  }
  actualizarSalidaJson();
}

function opcionesTiposRelacion(valorActual) {
  const tipos = Array.isArray(maestros?.TIPOS_RELACIONES) ? [...maestros.TIPOS_RELACIONES] : [];
  tipos.sort((a,b) => Number(a.orden || 999) - Number(b.orden || 999));
  if (valorActual && !tipos.some(t => String(t.codigo || t.id || "") === valorActual)) {
    tipos.unshift({codigo:valorActual,nombre:valorActual});
  }
  return tipos.map(t => {
    const codigo = String(t.codigo || t.id || "");
    return codigo ? `<option value="${escaparHtml(codigo)}" ${codigo === valorActual ? "selected" : ""}>${escaparHtml(t.nombre || codigo)}</option>` : "";
  }).join("") || `<option value="${escaparHtml(valorActual || "relacionado")}" selected>${escaparHtml(valorActual || "Producción relacionada")}</option>`;
}

function sincronizarOrigenDesdeFormulario() {
  if (!dramaActual) return;
  const origen = {
    tipo: document.getElementById("origen-tipo")?.value.trim() || "",
    relacion: document.getElementById("origen-relacion")?.value.trim() || "",
    titulo: document.getElementById("origen-titulo")?.value.trim() || "",
    tituloOriginal: document.getElementById("origen-tituloOriginal")?.value.trim() || "",
    autor: document.getElementById("origen-autor")?.value.trim() || "",
    pais: document.getElementById("origen-pais")?.value.trim().toUpperCase() || ""
  };
  if (Object.values(origen).some(Boolean)) dramaActual.origen = origen;
  else delete dramaActual.origen;
  actualizarSalidaJson();
}

function volcarOrigenAFormulario() {
  const o = dramaActual?.origen && typeof dramaActual.origen === "object" ? dramaActual.origen : {};
  for (const [id, key] of [["tipo","tipo"],["relacion","relacion"],["titulo","titulo"],["tituloOriginal","tituloOriginal"],["autor","autor"],["pais","pais"]]) {
    const el = document.getElementById("origen-" + id);
    if (el) el.value = o[key] || "";
  }
}

function parsearEpisodiosHistoria(valor) {
  return String(valor || "").split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => /^\d+$/.test(x) ? Number(x) : x);
}

function agregarEspecialDrama() {
  const titulo = document.getElementById("esp-titulo").value.trim();
  if (!titulo) { alert("Indica el título del especial."); return; }
  if (!Array.isArray(dramaActual.especiales)) dramaActual.especiales = [];
  const anio = document.getElementById("esp-anio").value;
  const episodios = document.getElementById("esp-episodios").value;
  dramaActual.especiales.push({
    titulo,
    tituloOriginal: document.getElementById("esp-tituloOriginal").value.trim(),
    alias: parsearListaPorLinea(document.getElementById("esp-alias").value),
    tipo: document.getElementById("esp-tipo").value.trim() || "Especial",
    anio: anio ? Number(anio) : null,
    episodios: episodios ? Number(episodios) : null,
    estreno: document.getElementById("esp-estreno").value
  });
  ["esp-titulo","esp-tituloOriginal","esp-alias","esp-anio","esp-episodios","esp-estreno"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("esp-tipo").value = "Especial";
  renderizarListasEditor();
  actualizarSalidaJson();
}

function agregarHistoriaDrama() {
  const titulo = document.getElementById("hist-titulo").value.trim();
  if (!titulo) { alert("Indica el título de la historia."); return; }
  if (!Array.isArray(dramaActual.historias)) dramaActual.historias = [];
  const orden = document.getElementById("hist-orden").value;
  dramaActual.historias.push({
    orden: orden ? Number(orden) : dramaActual.historias.length + 1,
    titulo,
    tituloOriginal: document.getElementById("hist-tituloOriginal").value.trim(),
    pareja: document.getElementById("hist-pareja").value.trim(),
    episodios: parsearEpisodiosHistoria(document.getElementById("hist-episodios").value),
    foto: document.getElementById("hist-foto").value.trim()
  });
  ["hist-orden","hist-titulo","hist-tituloOriginal","hist-pareja","hist-episodios","hist-foto"].forEach(id => document.getElementById(id).value = "");
  renderizarListasEditor();
  actualizarSalidaJson();
}

function actualizarCampoColeccion(campo, indice, propiedad, valor) {
  if (!dramaActual || !Array.isArray(dramaActual[campo]) || !dramaActual[campo][indice]) return;
  let v = valor;
  if (["anio","episodios","orden"].includes(propiedad)) v = valor === "" ? null : Number(valor);
  if (propiedad === "alias" || propiedad === "episodios") {
    v = campo === "historias" ? parsearEpisodiosHistoria(valor) : parsearListaPorLinea(valor);
  }
  dramaActual[campo][indice][propiedad] = v;
  actualizarSalidaJson();
}

function renderizarEspecialesHistorias() {
  const ce = document.getElementById("lista-especiales-editor");
  if (ce) ce.innerHTML = (dramaActual.especiales || []).map((e,i) => `
    <div class="item-row" style="display:block;">
      <div style="display:flex;justify-content:space-between;align-items:center;"><strong>Especial ${i+1}</strong><button type="button" class="btn btn-sm" onclick="eliminarItemLista('especiales', ${i})">✕</button></div>
      <div class="form-grid">
        <div class="form-group"><label>Título</label><input value="${escaparHtml(e.titulo || "")}" oninput="actualizarCampoColeccion('especiales',${i},'titulo',this.value)"></div>
        <div class="form-group"><label>Título original</label><input value="${escaparHtml(e.tituloOriginal || "")}" oninput="actualizarCampoColeccion('especiales',${i},'tituloOriginal',this.value)"></div>
        <div class="form-group"><label>Alias (uno por línea)</label><textarea rows="2" oninput="actualizarCampoColeccion('especiales',${i},'alias',this.value)">${escaparHtml((e.alias || []).join("\n"))}</textarea></div>
        <div class="form-group"><label>Tipo</label><input value="${escaparHtml(e.tipo || "")}" oninput="actualizarCampoColeccion('especiales',${i},'tipo',this.value)"></div>
        <div class="form-group"><label>Año</label><input type="number" value="${e.anio ?? ""}" oninput="actualizarCampoColeccion('especiales',${i},'anio',this.value)"></div>
        <div class="form-group"><label>Episodios</label><input type="number" value="${e.episodios ?? ""}" oninput="actualizarCampoColeccion('especiales',${i},'episodios',this.value)"></div>
        <div class="form-group"><label>Estreno</label><input type="date" value="${escaparHtml(e.estreno || "")}" oninput="actualizarCampoColeccion('especiales',${i},'estreno',this.value)"></div>
      </div>
    </div>`).join("") || '<div class="empty-list-note">No hay especiales añadidos.</div>';

  const ch = document.getElementById("lista-historias-editor");
  if (ch) ch.innerHTML = (dramaActual.historias || []).map((h,i) => `
    <div class="item-row" style="display:block;">
      <div style="display:flex;justify-content:space-between;align-items:center;"><strong>Historia ${i+1}</strong><button type="button" class="btn btn-sm" onclick="eliminarItemLista('historias', ${i})">✕</button></div>
      <div class="form-grid">
        <div class="form-group"><label>Orden</label><input type="number" value="${h.orden ?? i+1}" oninput="actualizarCampoColeccion('historias',${i},'orden',this.value)"></div>
        <div class="form-group"><label>Título</label><input value="${escaparHtml(h.titulo || "")}" oninput="actualizarCampoColeccion('historias',${i},'titulo',this.value)"></div>
        <div class="form-group"><label>Título original</label><input value="${escaparHtml(h.tituloOriginal || "")}" oninput="actualizarCampoColeccion('historias',${i},'tituloOriginal',this.value)"></div>
        <div class="form-group"><label>Pareja / protagonistas</label><input value="${escaparHtml(h.pareja || "")}" oninput="actualizarCampoColeccion('historias',${i},'pareja',this.value)"></div>
        <div class="form-group"><label>Episodios</label><input value="${escaparHtml((h.episodios || []).join(", "))}" oninput="actualizarCampoColeccion('historias',${i},'episodios',this.value)"></div>
        <div class="form-group"><label>Foto (URL)</label><input value="${escaparHtml(h.foto || "")}" oninput="actualizarCampoColeccion('historias',${i},'foto',this.value)"></div>
      </div>
    </div>`).join("") || '<div class="empty-list-note">No hay historias o segmentos añadidos.</div>';
}

function agregarPortada() {
  const inp = document.getElementById("in-portada-url");
  const url = inp.value.trim();
  if (!url) return;
  if (!Array.isArray(dramaActual.multimedia.portada)) dramaActual.multimedia.portada = [];
  dramaActual.multimedia.portada.push(url);
  inp.value = "";
  renderizarListasEditor();
  actualizarSalidaJson();
}

function normalizarEntradasMultimedia(valorRaw, tituloDefecto = "Multimedia") {
  if (!valorRaw) return [];

  const listaOrigen = Array.isArray(valorRaw) ? valorRaw : [valorRaw];
  const resultado = [];

  listaOrigen.forEach((entry, idx) => {
    if (!entry) return;
    if (typeof entry === "string") {
      const limpio = entry.trim();
      if (!limpio) return;
      limpio.split(",").forEach((parte, subIdx) => {
        const url = parte.trim();
        if (url) {
          const sufijo = listaOrigen.length > 1 || limpio.includes(",") ? ` ${idx + subIdx + 1}` : "";
          resultado.push({ titulo: `${tituloDefecto}${sufijo}`, url });
        }
      });
      return;
    }

    if (typeof entry === "object") {
      const titulo = String(entry.titulo || entry.title || entry.nombre || `${tituloDefecto} ${idx + 1}`).trim();
      const url = String(entry.url || entry.enlace || entry.link || entry.src || "").trim();
      if (url) {
        resultado.push({ titulo, url });
      }
    }
  });

  return resultado;
}

function asegurarArrayMultimedia(tipo) {
  const cfg = CONFIG_MULTIMEDIA[tipo];
  if (!cfg || !dramaActual || typeof dramaActual !== "object") return [];

  if (!dramaActual.multimedia || typeof dramaActual.multimedia !== "object" || Array.isArray(dramaActual.multimedia)) {
    dramaActual.multimedia = {};
  }

  if (!Array.isArray(dramaActual.multimedia[cfg.claveJson])) {
    let acumulado = [];
    for (const clave of cfg.clavesLegado) {
      if (dramaActual.multimedia[clave] !== undefined) {
        acumulado = normalizarEntradasMultimedia(dramaActual.multimedia[clave], cfg.tituloDefecto);
        if (clave !== cfg.claveJson) {
          delete dramaActual.multimedia[clave];
        }
        break;
      }
    }
    dramaActual.multimedia[cfg.claveJson] = acumulado;
  }

  return dramaActual.multimedia[cfg.claveJson];
}

function agregarItemMultimedia(tipo) {
  const cfg = CONFIG_MULTIMEDIA[tipo];
  if (!cfg || !dramaActual) return;

  const inpTitulo = document.getElementById(cfg.inputTituloId);
  const inpUrl = document.getElementById(cfg.inputUrlId);

  const titulo = String(inpTitulo?.value || "").trim() || cfg.tituloDefecto;
  const url = String(inpUrl?.value || "").trim();
  if (!url) return;

  const lista = asegurarArrayMultimedia(tipo);
  lista.push({ titulo, url });

  if (inpTitulo) inpTitulo.value = "";
  if (inpUrl) inpUrl.value = "";

  renderizarListaMultimedia(tipo);
  actualizarSalidaJson();
}

function editarItemMultimedia(tipo, index) {
  const cfg = CONFIG_MULTIMEDIA[tipo];
  const lista = asegurarArrayMultimedia(tipo);
  const actual = lista[index];
  if (!cfg || !actual) return;

  const nuevoTitulo = window.prompt(`Título para ${cfg.tituloDefecto}:`, actual.titulo || cfg.tituloDefecto);
  if (nuevoTitulo === null) return;

  const nuevaUrl = window.prompt(`URL para ${cfg.tituloDefecto}:`, actual.url || "");
  if (nuevaUrl === null) return;

  const urlLimpia = nuevaUrl.trim();
  if (!urlLimpia) return;

  lista[index] = {
    titulo: nuevoTitulo.trim() || cfg.tituloDefecto,
    url: urlLimpia
  };

  renderizarListaMultimedia(tipo);
  actualizarSalidaJson();
}

function eliminarItemMultimedia(tipo, index) {
  const lista = asegurarArrayMultimedia(tipo);
  if (index < 0 || index >= lista.length) return;
  lista.splice(index, 1);

  renderizarListaMultimedia(tipo);
  actualizarSalidaJson();
}

function renderizarListaMultimedia(tipo) {
  const cfg = CONFIG_MULTIMEDIA[tipo];
  if (!cfg) return;

  const cont = document.getElementById(cfg.listaId);
  if (!cont) return;

  const lista = asegurarArrayMultimedia(tipo);
  if (lista.length === 0) {
    cont.innerHTML = "";
    return;
  }

  cont.innerHTML = lista.map((item, idx) => {
    const titulo = item?.titulo || `${cfg.tituloDefecto} ${idx + 1}`;
    const url = item?.url || "";
    return `
      <div class="item-row" style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 8px;">
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          <strong>${escaparHtml(titulo)}</strong> · <span>${escaparHtml(url)}</span>
        </span>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button type="button" class="btn btn-sm" onclick="editarItemMultimedia('${tipo}', ${idx})" title="Editar elemento">✏️</button>
          <button type="button" class="btn btn-sm btn-danger" onclick="eliminarItemMultimedia('${tipo}', ${idx})" title="Eliminar elemento">✕</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderizarTodasListasMultimedia() {
  Object.keys(CONFIG_MULTIMEDIA).forEach(tipo => {
    asegurarArrayMultimedia(tipo);
    renderizarListaMultimedia(tipo);
  });
}

function agregarTrailer() {
  agregarItemMultimedia("trailers");
}

function eliminarTrailer(index) {
  eliminarItemMultimedia("trailers", index);
}

function renderizarListaTrailersEditor() {
  renderizarListaMultimedia("trailers");
}

function eliminarItemLista(campo, idx) {
  if (campo === "portada") {
    dramaActual.multimedia.portada.splice(idx, 1);
  } else if (campo === "trailer" || campo === "trailers") {
    eliminarItemMultimedia("trailers", idx);
    return;
  } else {
    dramaActual[campo].splice(idx, 1);
  }
  renderizarListasEditor();
  actualizarSalidaJson();
}

function renderizarListasEditor() {
  const personas = dramaActual.personas || [];
  const renderPersona = (p, i) => {
    const codLim = String(p.persona || "").trim().toUpperCase();
    const sinPr = !codLim || codLim === "PR000000";
    const m = !sinPr ? maestros.PERSONAS.find(x => x.codigo === codLim) : null;

    let bloqueCodigo = "";
    if (sinPr) {
      bloqueCodigo = `
        <span class="badge" style="background:var(--warn-bg); color:var(--warn);">⚠️ Sin PR</span>
        <div class="inline-pr-picker search-picker-wrap">
          <input type="text" id="inline-pr-input-${i}" autocomplete="off"
                 placeholder="Buscar persona para ${escaparHtml(p.nombre || "este rol")}..."
                 onfocus="filtrarBuscadorPersonaInline(${i})"
                 oninput="filtrarBuscadorPersonaInline(${i})">
          <div id="inline-pr-dropdown-${i}" class="search-results-dropdown"></div>
        </div>
      `;
    } else {
      const nombreReal = m ? (m.nombreArtistico || m.nombre) : "⚠️ Código no encontrado en PERSONAS.json";
      bloqueCodigo = `<strong>${escaparHtml(codLim)}</strong> (${escaparHtml(nombreReal)})`;
    }

    return `
      <div class="item-row">
        <span>
          ${bloqueCodigo}
          · <em>${escaparHtml(p.nombre || "Sin personaje")}</em>
          · <span class="badge">${escaparHtml((p.funcion || []).join(", "))}</span>
          ${p.principal ? "⭐" : ""}
        </span>
        <div style="display:flex; gap:5px;">
          ${!sinPr ? `<button type="button" class="btn btn-sm" title="Desvincular código PR para cambiarlo" onclick="desvincularPersonaFila(${i})">🔄</button>` : ""}
          <button type="button" class="btn btn-sm" onclick="eliminarItemLista('personas', ${i})">✕</button>
        </div>
      </div>
    `;
  };
  const personasConPersonaje = personas.map((p, i) => ({ p, i })).filter(({p}) => String(p.nombre || "").trim());
  const personasSinPersonaje = personas.map((p, i) => ({ p, i })).filter(({p}) => !String(p.nombre || "").trim());
  const contReparto = document.getElementById("lista-personas-reparto-editor");
  const contEquipo = document.getElementById("lista-personas-equipo-editor");
  if (contReparto) contReparto.innerHTML = personasConPersonaje.length
    ? personasConPersonaje.map(({p,i}) => renderPersona(p,i)).join("")
    : '<div class="empty-list-note">No hay personas con personaje asignado.</div>';
  if (contEquipo) contEquipo.innerHTML = personasSinPersonaje.length
    ? personasSinPersonaje.map(({p,i}) => renderPersona(p,i)).join("")
    : '<div class="empty-list-note">No hay personal técnico añadido.</div>';

  const contShips = document.getElementById("lista-ships-editor");
  if (contShips) {
    contShips.innerHTML = (dramaActual.ships || []).map((shipItem, i) => {
      const codigoShip = String(shipItem.ship || "").trim().toUpperCase();
      const fichaShip = codigoShip ? (maestros.SHIPS || []).find(x => String(x.codigo || "").toUpperCase() === codigoShip) : null;
      const personajes = Array.isArray(shipItem.personajes) ? shipItem.personajes : [];
      const tituloShip = fichaShip ? fichaShip.nombre : (codigoShip || "Pareja sin ficha oficial");
      return `<div class="item-row ship-item-row">
        <span>
          <strong>${escaparHtml(tituloShip)}</strong>
          ${codigoShip ? `<span class="badge">${escaparHtml(codigoShip)}</span>` : '<span class="badge">Sin código SH</span>'}
          <div class="ship-character-names">${personajes.map(x => escaparHtml(x)).join(" & ")}</div>
        </span>
        <button type="button" class="btn btn-sm" title="Eliminar pareja de esta ficha" onclick="eliminarItemLista('ships', ${i})">✕</button>
      </div>`;
    }).join("") || '<div class="empty-list-note">No hay ships o parejas añadidas.</div>';
  }

  document.getElementById("lista-entidades-editor").innerHTML = (dramaActual.entidades || []).map((e, i) => {
    const m = maestros.ENTIDADES.find(x => x.codigo === e.codigo);
    const funciones = Array.isArray(e.funcion) ? e.funcion : (e.funcion ? [e.funcion] : []);
    return `
      <div class="item-row">
        <span><strong>${escaparHtml(e.codigo)}</strong> (${escaparHtml(m ? m.nombre : "No encontrada")}) · <span class="badge">${escaparHtml(funciones.join(", "))}</span></span>
        <button type="button" class="btn btn-sm" onclick="eliminarItemLista('entidades', ${i})">✕</button>
      </div>
    `;
  }).join("") || '<div class="empty-list-note">No hay entidades añadidas.</div>';

  document.getElementById("lista-relaciones-editor").innerHTML = (dramaActual.relaciones || []).map((r, i) => {
    const codigos = Array.isArray(r.codigos) ? r.codigos : [];
    const etiquetaCodigos = codigos.map(cod => {
      const codigo = String(cod || "").trim().toUpperCase();
      const ficha = (maestros.BIBLIOTECA || []).find(d => String(d.codigo || "").toUpperCase() === codigo);
      return ficha ? `${codigo} · ${ficha.titulo || ficha.tituloOriginal || "Sin título"}` : codigo;
    }).join(", ");
    return `
      <div class="item-row" style="display:block; padding:12px; margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>Relación ${i+1}</strong>
          <button type="button" class="btn btn-sm" onclick="eliminarItemLista('relaciones', ${i})">Eliminar</button>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Tipo de relación</label>
            <select onchange="actualizarRelacionExistente(${i}, 'tipo', this.value)">
              ${opcionesTiposRelacion(String(r.tipo || ""))}
            </select>
          </div>
          <div class="form-group span2">
            <label>Códigos de dramas (separados por comas)</label>
            <input type="text" value="${escaparHtml(codigos.join(", "))}" title="${escaparHtml(etiquetaCodigos)}"
                   onchange="actualizarRelacionExistente(${i}, 'codigos', this.value)" />
            <small class="form-hint">${escaparHtml(etiquetaCodigos || "Sin dramas vinculados")}</small>
          </div>
          <div class="form-group">
            <label>Título mostrado</label>
            <input type="text" value="${escaparHtml(r.titulo || "")}"
                   onchange="actualizarRelacionExistente(${i}, 'titulo', this.value)" />
          </div>
          <div class="form-group span2">
            <label>Descripción</label>
            <input type="text" value="${escaparHtml(r.descripcion || "")}"
                   onchange="actualizarRelacionExistente(${i}, 'descripcion', this.value)" />
          </div>
        </div>
      </div>
    `;
  }).join("") || '<div class="empty-list-note">No hay relaciones añadidas.</div>';
  renderizarEspecialesHistorias();

  document.getElementById("lista-portadas-editor").innerHTML = (dramaActual.multimedia.portada || []).map((u, i) => `
    <div class="item-row">
      <span style="word-break:break-all; font-size:12px;">${escaparHtml(u)}</span>
      <button type="button" class="btn btn-sm" onclick="eliminarItemLista('portada', ${i})">✕</button>
    </div>
  `).join("");

  renderizarTodasListasMultimedia();
}

async function abrirModalNuevaRelacion(tituloInicial) {
  cerrarTodosLosDropdowns();
  const sigCod = await obtenerSiguienteCodigoDramaLibre();
  document.getElementById("nr-codigo").value = sigCod;
  document.getElementById("nr-titulo").value = tituloInicial || "";

  const selTipo = document.getElementById("nr-tipo");
  if (selTipo && Array.isArray(maestros?.TIPOS) && maestros.TIPOS.length > 0) {
    selTipo.innerHTML = maestros.TIPOS.map(t => {
      const op = typeof normalizarOpcionCatalogo === "function"
        ? normalizarOpcionCatalogo(t)
        : (typeof t === "string" ? { valor: t, etiqueta: t } : { valor: t.codigo || t.nombre, etiqueta: t.nombre || t.codigo });
      return `<option value="${escaparHtml(op.valor)}">${escaparHtml(op.etiqueta)}</option>`;
    }).join("");
    if ([...selTipo.options].some(o => o.value === "ES")) {
      selTipo.value = "ES";
    }
  } else if (selTipo) {
    selTipo.value = "ES";
  }

  poblarSelectTiposRelacionModal("especial");
  enlazarEventoRelacionInversaModal();

  document.getElementById("modal-nueva-relacion").classList.add("open");
}

function cerrarModalNuevaRelacion() {
  document.getElementById("modal-nueva-relacion").classList.remove("open");
}

async function confirmarCrearFichaRelacionada() {
  const nuevoCod = document.getElementById("nr-codigo").value.trim().toUpperCase();
  const nuevoTit = document.getElementById("nr-titulo").value.trim();
  const nuevoTipo = document.getElementById("nr-tipo").value;
  const relDirecta = document.getElementById("nr-rel-directa").value;
  const relInversa = document.getElementById("nr-rel-inversa").value;
  const guardarActual = document.getElementById("nr-guardar-actual").checked;

  if (!nuevoCod || !nuevoTit) {
    alert("Indica código y título para la nueva ficha.");
    return;
  }

  const origenCod = dramaActual.codigo;
  const origenTit = dramaActual.titulo || origenCod;
  const paisesHeredados = [...(dramaActual.pais || [])];
  const idiomaHeredado = dramaActual.idioma || "";
  const entidadesHeredadas = JSON.parse(JSON.stringify(dramaActual.entidades || []));

  dramaActual.relaciones.push({
    tipo: relDirecta,
    codigos: [nuevoCod],
    titulo: nuevoTit
  });
  renderizarListasEditor();
  actualizarSalidaJson();
  cerrarModalNuevaRelacion();

  if (guardarActual && obtenerToken()) {
    await guardarDirectoEnGitHub();
  }

  esModoNuevo = true;
  dramaActual = {
    codigo: nuevoCod,
    bl: Boolean(dramaActual.bl),
    titulo: nuevoTit,
    tituloOriginal: "",
    alias: [],
    pais: paisesHeredados,
    idioma: idiomaHeredado,
    anio: new Date().getFullYear(),
    tipo: nuevoTipo,
    serie: "",
    episodios: 1,
    duracion: null,
    estado: "finalizado",
    estreno: "",
    finalizacion: "",
    generos: [],
    tags: [],
    personas: [],
    entidades: entidadesHeredadas,
    sinopsis: "",
    activo: true,
    revisado: false,
    relaciones: [{ tipo: relInversa, codigos: [origenCod], titulo: origenTit }],
    multimedia: { portada: [], trailers: [], teasers: [], pilotos: [], ost: [], videos: [] }
  };

  const banner = document.getElementById("editor-status-banner");
  banner.className = "alert-box alert-info";
  banner.textContent = `✨ Nueva ficha relacionada ${nuevoCod} vinculada con ${origenCod}`;
  volcarDramaAFormulario();
  actualizarBotonEliminarDrama();
}

function actualizarSalidaJson() {
  const out = document.getElementById("json-output");
  out.value = JSON.stringify(dramaActual, null, 2);
  validarJsonTexto(out.value);

  const link = document.getElementById("link-github-file");
  if (dramaActual && dramaActual.codigo) {
    link.href = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/blob/${GITHUB_BRANCH}/datos/dramas/${dramaActual.codigo}.json`;
  }
}

function onEditarJsonManual() {
  const raw = document.getElementById("json-output").value;
  if (validarJsonTexto(raw)) {
    dramaActual = JSON.parse(raw);
  }
}

function validarJsonTexto(raw) {
  const box = document.getElementById("json-validacion-box");
  const btn = document.getElementById("btn-guardar-github");
  try {
    const obj = JSON.parse(raw);
    if (!obj.codigo || !/^DR\d+$/i.test(obj.codigo)) {
      throw new Error("El campo 'codigo' debe tener formato DR000000.");
    }
    jsonEsValido = true;
    box.className = "alert-box alert-ok";
    box.textContent = "✅ JSON válido y listo para guardar";
    btn.disabled = false;
    return true;
  } catch (e) {
    jsonEsValido = false;
    box.className = "alert-box alert-err";
    box.textContent = `❌ Error de sintaxis JSON: ${e.message}`;
    btn.disabled = true;
    return false;
  }
}

function copiarJsonPortapapeles() {
  navigator.clipboard.writeText(document.getElementById("json-output").value);
  mostrarFeedbackGuardado("ok", "📋 JSON copiado al portapapeles.");
}

function mostrarFeedbackGuardado(tipo, html) {
  const box = document.getElementById("save-feedback-box");
  box.className = `alert-box alert-${tipo}`;
  box.innerHTML = html;
  box.classList.remove("hidden");
}

async function guardarDirectoEnGitHub() {
  const raw = document.getElementById("json-output").value;
  if (!validarJsonTexto(raw)) return false;

  const token = obtenerToken();
  if (!token) {
    mostrarFeedbackGuardado("err", "⚠️ Conecta primero tu Personal Access Token arriba a la derecha.");
    document.getElementById("github-token-input").focus();
    return false;
  }

  const obj = JSON.parse(raw);
  const codigo = obj.codigo.trim().toUpperCase();
  const rutaArchivo = `datos/dramas/${codigo}.json`;
  const urlApi = `${API_BASE}/${rutaArchivo}`;
  const btnGuardar = document.getElementById("btn-guardar-github");

  btnGuardar.disabled = true;
  mostrarFeedbackGuardado("info", `⏳ Guardando <strong>${escaparHtml(rutaArchivo)}</strong> en GitHub...`);

  try {
    let shaExistente = null;
    const checkRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (checkRes.ok) {
      const info = await checkRes.json();
      shaExistente = info.sha;
    }

    const contenidoFormateado = JSON.stringify(obj, null, 2) + "\n";
    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `${shaExistente ? "✏️ Actualizar" : "✨ Crear"} ficha ${codigo} (${obj.titulo || ""})`,
        content: encodeBase64Unicode(contenidoFormateado),
        branch: GITHUB_BRANCH,
        ...(shaExistente ? { sha: shaExistente } : {})
      })
    });

    const putData = await putRes.json().catch(() => ({}));
    if (!putRes.ok) throw new Error(putData.message || `Error HTTP ${putRes.status}`);

    const idxBib = maestros.BIBLIOTECA.findIndex(d => String(d.codigo || "").toUpperCase() === codigo);
    if (idxBib >= 0) maestros.BIBLIOTECA[idxBib] = obj;
    else maestros.BIBLIOTECA.push(obj);

    esModoNuevo = false;
    actualizarBotonEliminarDrama();

    const commitUrl = putData.commit && putData.commit.html_url ? putData.commit.html_url : "#";
    mostrarFeedbackGuardado(
      "ok",
      `✅ Guardado correctamente en GitHub. <a href="${commitUrl}" target="_blank" style="color:inherit; text-decoration:underline;">Ver commit</a>`
    );
    return true;
  } catch (e) {
    mostrarFeedbackGuardado("err", `❌ Error al guardar: ${e.message}`);
    return false;
  } finally {
    btnGuardar.disabled = !jsonEsValido;
  }
}

function actualizarBotonEliminarDrama() {
  const btn = document.getElementById("btn-eliminar-drama");
  if (!btn) return;
  const esExistente = !esModoNuevo && dramaActual && /^DR\d+$/i.test(String(dramaActual.codigo || "").trim());
  btn.style.display = esExistente ? "inline-flex" : "none";
}

function buscarReferenciasAlDramaEnCatalogo(codigoObjetivo) {
  const codNorm = String(codigoObjetivo || "").trim().toUpperCase();
  const referencias = [];

  (maestros.BIBLIOTECA || []).forEach(d => {
    if (!d || !d.codigo || d.codigo.toUpperCase() === codNorm) return;
    const motivos = [];

    (Array.isArray(d.relaciones) ? d.relaciones : []).forEach(r => {
      if (Array.isArray(r.codigos) && r.codigos.some(c => String(c).toUpperCase() === codNorm)) {
        motivos.push(`Relación (${r.tipo || "vinculada"})`);
      }
    });

    const remCod = d.remake && typeof d.remake === "object" ? d.remake.codigo : d.remake;
    if (String(remCod || "").toUpperCase() === codNorm) motivos.push("Remake");

    const seriePropia = `SR${codNorm.replace(/^DR/i, "")}`;
    if (String(d.serie || "").toUpperCase() === seriePropia) motivos.push(`Comparte serie (${seriePropia})`);

    if (motivos.length > 0) {
      referencias.push({
        codigo: d.codigo,
        titulo: d.titulo || "(Sin título)",
        motivos: motivos.join(", ")
      });
    }
  });

  return referencias;
}

async function eliminarDramaEnGitHub() {
  if (!dramaActual || !dramaActual.codigo || esModoNuevo) {
    mostrarFeedbackGuardado("err", "⚠️ Solo puedes eliminar fichas que ya estén guardadas en el repositorio.");
    return;
  }

  const token = obtenerToken();
  if (!token) {
    mostrarFeedbackGuardado("err", "⚠️ Conecta primero tu Personal Access Token de GitHub arriba a la derecha.");
    document.getElementById("github-token-input").focus();
    return;
  }

  const codigo = dramaActual.codigo.trim().toUpperCase();
  const titulo = dramaActual.titulo || "(Sin título)";

  const refs = buscarReferenciasAlDramaEnCatalogo(codigo);
  if (refs.length > 0) {
    const detalleRefs = refs
      .map(r => `• <strong>${escaparHtml(r.codigo)}</strong> (${escaparHtml(r.titulo)}) → ${escaparHtml(r.motivos)}`)
      .join("<br>");
    mostrarFeedbackGuardado(
      "err",
      `🚨 <strong>Borrado bloqueado por seguridad:</strong> Hay ${refs.length} ficha(s) que todavía apuntan a <strong>${escaparHtml(codigo)}</strong>:<br>${detalleRefs}<br>Desvincula primero esas referencias antes de eliminar la ficha.`
    );
    return;
  }

  if (!confirm(`⚠️ ATENCIÓN: Vas a eliminar definitivamente datos/dramas/${codigo}.json (${titulo}) en GitHub.\n\n¿Deseas continuar?`)) {
    return;
  }

  const confirmacionTexto = prompt(`Para confirmar el borrado irreversible de "${titulo}", escribe exactamente su código (${codigo}):`);
  if (confirmacionTexto === null) return;
  if (confirmacionTexto.trim().toUpperCase() !== codigo) {
    mostrarFeedbackGuardado("warn", `❎ Borrado cancelado: el código introducido no coincide con <strong>${escaparHtml(codigo)}</strong>.`);
    return;
  }

  const rutaArchivo = `datos/dramas/${codigo}.json`;
  const urlApi = `${API_BASE}/${rutaArchivo}`;
  const btnEliminar = document.getElementById("btn-eliminar-drama");
  const btnGuardar = document.getElementById("btn-guardar-github");

  btnEliminar.disabled = true;
  btnGuardar.disabled = true;
  mostrarFeedbackGuardado("info", `⏳ Eliminando <strong>${escaparHtml(rutaArchivo)}</strong> en GitHub...`);

  try {
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!getRes.ok) throw new Error(`Error HTTP ${getRes.status} al leer ${rutaArchivo}`);
    const fileInfo = await getRes.json();

    const delRes = await fetch(urlApi, {
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `🗑️ Eliminar ficha ${codigo} (${titulo})`,
        sha: fileInfo.sha,
        branch: GITHUB_BRANCH
      })
    });

    const delData = await delRes.json().catch(() => ({}));
    if (!delRes.ok) throw new Error(delData.message || `Error HTTP ${delRes.status}`);

    maestros.BIBLIOTECA = (maestros.BIBLIOTECA || []).filter(d => String(d.codigo || "").toUpperCase() !== codigo);

    const commitUrl = delData.commit && delData.commit.html_url ? delData.commit.html_url : "#";
    await iniciarNuevoDrama();
    mostrarFeedbackGuardado(
      "ok",
      `🗑️ <strong>${escaparHtml(codigo)}.json</strong> eliminado de GitHub. <a href="${commitUrl}" target="_blank" style="color:inherit; text-decoration:underline;">Ver commit</a>.`
    );
  } catch (e) {
    mostrarFeedbackGuardado("err", `❌ Error al eliminar ${codigo}.json: ${e.message}`);
  } finally {
    btnEliminar.disabled = false;
    btnGuardar.disabled = !jsonEsValido;
  }
}

function obtenerOpcionesTipoRelacion() {
  const lista = Array.isArray(maestros?.TIPOS_RELACIONES) ? maestros.TIPOS_RELACIONES : [];
  if (lista.length === 0) {
    return [
      { valor: "especial", etiqueta: "especial" },
      { valor: "secuela", etiqueta: "secuela" },
      { valor: "precuela", etiqueta: "precuela" },
      { valor: "spin_off", etiqueta: "spin_off" },
      { valor: "historia_paralela", etiqueta: "historia_paralela" },
      { valor: "relacionado", etiqueta: "relacionado" }
    ];
  }

  return lista
    .map(item => {
      if (typeof normalizarOpcionCatalogo === "function") {
        return normalizarOpcionCatalogo(item);
      }
      if (typeof item === "string") {
        return { valor: item, etiqueta: item };
      }
      const valor = item.codigo || item.id || item.clave || item.tipo || item.nombre || "";
      const nombre = item.nombre || item.etiqueta || item.titulo || valor;
      const etiqueta = valor && nombre && valor !== nombre ? `${valor} (${nombre})` : (nombre || valor);
      return { valor, etiqueta };
    })
    .filter(op => op.valor);
}

function poblarSelectTiposRelacionModal(valorDirectaDefecto = "especial") {
  const opciones = obtenerOpcionesTipoRelacion();
  const htmlOpciones = opciones
    .map(op => `<option value="${escaparHtml(op.valor)}">${escaparHtml(op.etiqueta)}</option>`)
    .join("");

  const selDirecta = document.getElementById("nr-rel-directa");
  const selInversa = document.getElementById("nr-rel-inversa");

  if (selDirecta) {
    selDirecta.innerHTML = htmlOpciones;
    if ([...selDirecta.options].some(o => o.value === valorDirectaDefecto)) {
      selDirecta.value = valorDirectaDefecto;
    } else if (selDirecta.options.length > 0) {
      selDirecta.selectedIndex = 0;
    }
  }

  if (selInversa) selInversa.innerHTML = htmlOpciones;
  if (selDirecta) sugerirRelacionInversa(selDirecta.value);
}

function parsearListaPorLinea(valor) {
  if (Array.isArray(valor)) {
    return valor.map(v => String(v || "").trim()).filter(Boolean);
  }
  if (typeof valor === "string") {
    return valor.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  }
  return [];
}

function sincronizarCamposExtrasDesdeFormulario() {
  if (!dramaActual || typeof dramaActual !== "object") return;

  const elGeneros = document.getElementById("f-generos") || document.getElementById("in-generos");
  const elTags = document.getElementById("f-tags") || document.getElementById("in-tags");

  if (elGeneros) {
    dramaActual.generos = parsearListaPorLinea(elGeneros.value);
  } else if (!Array.isArray(dramaActual.generos)) {
    dramaActual.generos = parsearListaPorLinea(dramaActual.generos);
  }

  if (elTags) {
    dramaActual.tags = parsearListaPorLinea(elTags.value);
  } else if (!Array.isArray(dramaActual.tags)) {
    dramaActual.tags = parsearListaPorLinea(dramaActual.tags);
  }
}

function abrirFichaPersonaDesdeEditor(codigoPr) {
  const codNorm = String(codigoPr || "").trim().toUpperCase();
  if (!codNorm) return;

  const personaObj = (maestros?.PERSONAS || []).find(
    p => String(p?.codigo || "").trim().toUpperCase() === codNorm
  );

  if (typeof abrirModalMaestro === "function") {
    abrirModalMaestro("PERSONAS", "", personaObj || { codigo: codNorm });
  }
}

function renderBotonEditarPersona(codigoPr) {
  const codNorm = String(codigoPr || "").trim().toUpperCase();
  if (!codNorm) return "";
  return `
    <button type="button"
            class="btn btn-sm"
            title="Abrir ficha de ${escaparHtml(codNorm)} para editar datos"
            onclick="abrirFichaPersonaDesdeEditor('${escaparHtml(codNorm)}')">
      ✏️ Ficha PR
    </button>
  `;
}
