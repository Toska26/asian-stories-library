let tablaMaestroActual = "PERSONAS";
let tipoMaestroModal = "PERSONAS";
let codigoEdicionMaestro = null; // null = crear nuevo, string = código a editar
let aliasMaestroTemp = [];
let paisesMaestroTemp = [];
let profesionesMaestroTemp = [];
let franquiciaJsonValidado = null;
let entidadAliasTemp = [];
let entidadTiposDisponibles = [];
let entidadRedesTemp = [];
let entidadJsonBase = null;
let shipJsonBase = null;
let shipFotosTemp = [];
let personaJsonBase = null;
let personaFotosTemp = [];
let personaRedesTemp = [];

function seleccionarTablaMaestro(tipo) {
  tablaMaestroActual = tipo;
  ["PERSONAS", "ENTIDADES", "FRANQUICIAS", "SHIPS", "UNIVERSOS"].forEach(t => {
    const tab = document.getElementById(`m-tab-${t}`);
    if (tab) tab.classList.toggle("btn-primary", t === tipo);
  });
  renderizarTablaMaestro();
}

function renderizarTablaMaestro() {
  const thead = document.getElementById("maestro-thead");
  const tbody = document.getElementById("maestro-tbody");
  const filtro = normalizarTextoBusqueda(document.getElementById("maestro-filter-input").value);
  const lista = maestros[tablaMaestroActual] || [];

  thead.innerHTML = `
    <tr>
      <th>Código</th>
      <th>Nombre / Artístico</th>
      <th>Original / Nativo</th>
      <th>País / Extra</th>
      <th>Acciones</th>
    </tr>
  `;

  const filtrada = filtro
    ? lista.filter(x => normalizarTextoBusqueda(JSON.stringify(x)).includes(filtro))
    : lista;

  tbody.innerHTML = filtrada.map(item => {
    const cod = item.codigo || "";
    const extraTexto = Array.isArray(item.pais)
      ? item.pais.join(", ")
      : (item.pais || item.tipo || "");

    return `
      <tr>
        <td><strong>${escaparHtml(cod || "—")}</strong></td>
        <td>${escaparHtml(item.nombreArtistico || item.nombre || "—")}</td>
        <td>${escaparHtml(item.nombreOriginal || item.nombreNativo || "—")}</td>
        <td>${escaparHtml(extraTexto)}</td>
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" onclick="editarRegistroMaestro('${escaparHtml(tablaMaestroActual)}', '${escaparHtml(cod)}')">✏️ Editar</button>
          <button type="button" class="btn btn-sm"
                  style="background:var(--danger-bg); color:var(--danger); border-color:#fca5a5;"
                  onclick="eliminarRegistroMaestro('${escaparHtml(tablaMaestroActual)}', '${escaparHtml(cod)}')">🗑️ Eliminar</button>
        </td>
      </tr>
    `;
  }).join("");
}

function obtenerSiguienteCodigoMaestro(tipo) {
  const prefijos = {
    PERSONAS: "PR",
    ENTIDADES: "EN",
    FRANQUICIAS: "FR",
    SHIPS: "SH",
    UNIVERSOS: "UN"
  };
  const pref = prefijos[tipo] || "XX";
  const lista = maestros[tipo] || [];
  const max = lista.reduce((acc, item) => {
    const n = parseInt(String(item.codigo || "").replace(/\D/g, ""), 10) || 0;
    return n > acc ? n : acc;
  }, 0);
  return `${pref}${String(max + 1).padStart(6, "0")}`;
}

function abrirModalMaestroConTexto(tipo, textoInicial) {
  cerrarTodosLosDropdowns();
  abrirModalMaestro(tipo, textoInicial, null);
}

function editarRegistroMaestro(tipo, codigo) {
  const tipoNorm = String(tipo || tablaMaestroActual || "PERSONAS").toUpperCase();
  const codNorm = String(codigo || "").trim().toUpperCase();
  const registro = (maestros[tipoNorm] || []).find(r => String(r.codigo || "").toUpperCase() === codNorm);
  if (!registro) {
    alert(`No se encontró ${codNorm} en ${tipoNorm}.json.`);
    return;
  }
  abrirModalMaestro(tipoNorm, "", registro);
}

function buscarUsoPersonaEnDramas(codigoPr) {
  const codNorm = String(codigoPr || "").trim().toUpperCase();
  const usos = [];

  (maestros.BIBLIOTECA || []).forEach(drama => {
    if (!drama || !Array.isArray(drama.personas)) return;
    const coincide = drama.personas.some(p => {
      if (!p || typeof p !== "object") return false;
      return String(p.persona || "").trim().toUpperCase() === codNorm;
    });
    if (coincide) {
      usos.push({
        codigo: drama.codigo || "DR??????",
        titulo: drama.titulo || "(Sin título)"
      });
    }
  });

  return usos;
}

function buscarUsoPersonaEnShips(codigoPr) {
  const codNorm = String(codigoPr || "").trim().toUpperCase();
  const usos = [];

  const contieneCodigo = (val) => {
    if (!val) return false;
    if (typeof val === "string") return val.trim().toUpperCase() === codNorm;
    if (Array.isArray(val)) return val.some(contieneCodigo);
    if (typeof val === "object") {
      return [val.codigo, val.persona, val.id].some(contieneCodigo);
    }
    return false;
  };

  (maestros.SHIPS || []).forEach(ship => {
    if (!ship || typeof ship !== "object") return;
    const coincide =
      contieneCodigo(ship.personas) ||
      contieneCodigo(ship.miembros) ||
      contieneCodigo(ship.codigos) ||
      contieneCodigo(ship.persona1) ||
      contieneCodigo(ship.persona2) ||
      JSON.stringify(ship).toUpperCase().includes(`"${codNorm}"`);

    if (coincide) {
      usos.push({
        codigo: ship.codigo || "SH??????",
        nombre: ship.nombre || ship.titulo || "(Sin nombre)"
      });
    }
  });

  return usos;
}

function comprobarReferenciasMaestro(tipo, codigo) {
  const tipoNorm = String(tipo || "").toUpperCase();
  const codNorm = String(codigo || "").trim().toUpperCase();
  const bloques = [];

  if (tipoNorm === "PERSONAS") {
    const dramas = buscarUsoPersonaEnDramas(codNorm);
    if (dramas.length > 0) {
      bloques.push(
        `Dramas (${dramas.length}):\n` +
        dramas.slice(0, 8).map(u => `• ${u.codigo} — ${u.titulo}`).join("\n") +
        (dramas.length > 8 ? `\n...y ${dramas.length - 8} ficha(s) más.` : "")
      );
    }
    const ships = buscarUsoPersonaEnShips(codNorm);
    if (ships.length > 0) {
      bloques.push(
        `Ships (${ships.length}):\n` +
        ships.slice(0, 8).map(s => `• ${s.codigo} — ${s.nombre}`).join("\n") +
        (ships.length > 8 ? `\n...y ${ships.length - 8} ship(s) más.` : "")
      );
    }
    return bloques;
  }

  if (tipoNorm === "ENTIDADES") {
    const dramas = (maestros.BIBLIOTECA || []).filter(d =>
      Array.isArray(d.entidades) && d.entidades.some(e => String((e && e.codigo) || e || "").toUpperCase() === codNorm)
    );
    if (dramas.length > 0) {
      bloques.push(
        `Dramas (${dramas.length}):\n` +
        dramas.slice(0, 8).map(d => `• ${d.codigo || "DR??????"} — ${d.titulo || "(Sin título)"}`).join("\n") +
        (dramas.length > 8 ? `\n...y ${dramas.length - 8} ficha(s) más.` : "")
      );
    }
    return bloques;
  }

  if (tipoNorm === "FRANQUICIAS") {
    const dramas = (maestros.BIBLIOTECA || []).filter(d => {
      if (!d) return false;
      const fCod = d.franquicia && typeof d.franquicia === "object" ? d.franquicia.codigo : d.franquicia;
      return String(fCod || "").toUpperCase() === codNorm;
    });
    if (dramas.length > 0) {
      bloques.push(
        `Dramas (${dramas.length}):\n` +
        dramas.slice(0, 8).map(d => `• ${d.codigo || "DR??????"} — ${d.titulo || "(Sin título)"}`).join("\n") +
        (dramas.length > 8 ? `\n...y ${dramas.length - 8} ficha(s) más.` : "")
      );
    }
    return bloques;
  }

  if (tipoNorm === "SHIPS") {
    const dramas = (maestros.BIBLIOTECA || []).filter(d =>
      JSON.stringify(d || {}).toUpperCase().includes(`"${codNorm}"`)
    );
    if (dramas.length > 0) {
      bloques.push(
        `Dramas (${dramas.length}):\n` +
        dramas.slice(0, 8).map(d => `• ${d.codigo || "DR??????"} — ${d.titulo || "(Sin título)"}`).join("\n") +
        (dramas.length > 8 ? `\n...y ${dramas.length - 8} ficha(s) más.` : "")
      );
    }
    return bloques;
  }

  if (tipoNorm === "UNIVERSOS") {
    const dramas = (maestros.BIBLIOTECA || []).filter(d => {
      if (!d) return false;
      const uCod = d.universo && typeof d.universo === "object" ? d.universo.codigo : d.universo;
      return String(uCod || "").toUpperCase() === codNorm || JSON.stringify(d).toUpperCase().includes(`"${codNorm}"`);
    });
    const franquicias = (maestros.FRANQUICIAS || []).filter(f => {
      if (!f) return false;
      const uCod = f.universo && typeof f.universo === "object" ? f.universo.codigo : f.universo;
      return String(uCod || "").toUpperCase() === codNorm;
    });
    if (dramas.length > 0) {
      bloques.push(
        `Dramas (${dramas.length}):\n` +
        dramas.slice(0, 8).map(d => `• ${d.codigo || "DR??????"} — ${d.titulo || "(Sin título)"}`).join("\n") +
        (dramas.length > 8 ? `\n...y ${dramas.length - 8} ficha(s) más.` : "")
      );
    }
    if (franquicias.length > 0) {
      bloques.push(
        `Franquicias (${franquicias.length}):\n` +
        franquicias.slice(0, 8).map(f => `• ${f.codigo || "FR??????"} — ${f.nombre || "(Sin nombre)"}`).join("\n")
      );
    }
    return bloques;
  }

  return bloques;
}

async function eliminarRegistroMaestro(tipo, codigo) {
  const tipoNorm = String(tipo || tablaMaestroActual || "PERSONAS").toUpperCase();
  const codNorm = String(codigo || "").trim().toUpperCase();
  if (!codNorm) return;

  const registro = (maestros[tipoNorm] || []).find(r => String(r.codigo || "").toUpperCase() === codNorm);
  const nombreMostrar = registro ? (registro.nombreArtistico || registro.nombre || codNorm) : codNorm;

  const bloquesUso = comprobarReferenciasMaestro(tipoNorm, codNorm);
  if (bloquesUso.length > 0) {
    alert(
      `⚠️ No se puede eliminar ${nombreMostrar} (${codNorm}) de ${tipoNorm}.\n\n` +
      `Aparece referenciado en:\n\n${bloquesUso.join("\n\n")}\n\n` +
      `Desvincula antes ese código antes de eliminarlo.`
    );
    return;
  }

  const token = obtenerToken();
  if (!token) {
    alert("Conecta primero tu Personal Access Token de GitHub arriba a la derecha.");
    return;
  }

  const ruta = `datos/${tipoNorm}.json`;
  if (!confirm(`¿Eliminar definitivamente "${nombreMostrar}" (${codNorm}) de ${ruta} en GitHub?`)) {
    return;
  }

  const urlApi = `${API_BASE}/${ruta}`;

  try {
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!getRes.ok) throw new Error(`HTTP ${getRes.status} leyendo ${ruta}`);
    const info = await getRes.json();
    const rawJson = JSON.parse(decodeBase64Unicode(info.content));

    let eliminado = false;
    if (Array.isArray(rawJson)) {
      const antes = rawJson.length;
      const filtrados = rawJson.filter(x => String(x.codigo || "").toUpperCase() !== codNorm);
      eliminado = filtrados.length < antes;
      rawJson.length = 0;
      rawJson.push(...filtrados);
    } else if (rawJson && typeof rawJson === "object") {
      const claveArr = Object.keys(rawJson).find(k => Array.isArray(rawJson[k]));
      if (!claveArr) throw new Error(`Formato de ${tipoNorm}.json no reconocido`);
      const antes = rawJson[claveArr].length;
      rawJson[claveArr] = rawJson[claveArr].filter(x => String(x.codigo || "").toUpperCase() !== codNorm);
      eliminado = rawJson[claveArr].length < antes;
    } else {
      throw new Error(`Formato de ${tipoNorm}.json no reconocido`);
    }

    if (!eliminado) {
      throw new Error(`No se encontró ${codNorm} en ${ruta}`);
    }

    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `🗑️ Eliminar ${codNorm} (${nombreMostrar}) de ${tipoNorm}`,
        content: encodeBase64Unicode(JSON.stringify(rawJson, null, 2) + "\n"),
        sha: info.sha,
        branch: GITHUB_BRANCH
      })
    });

    if (!putRes.ok) {
      throw new Error(await formatearErrorGitHub(putRes, `Guardando ${ruta}`));
    }

    maestros[tipoNorm] = (maestros[tipoNorm] || []).filter(x => String(x.codigo || "").toUpperCase() !== codNorm);
    poblarSelectsMaestros();
    renderizarTablaMaestro();
    if (typeof cargarAuditoria === "function") {
      await cargarAuditoria();
    }

    if (typeof dramaActual === "object" && dramaActual && typeof renderizarListasEditor === "function") {
      renderizarListasEditor();
    }
  } catch (e) {
    alert(`❌ Error al eliminar ${codNorm}: ${e.message}`);
  }
}

function abrirModalMaestro(tipo, textoInicial = "", registroExistente = null) {
  tipoMaestroModal = String(tipo || "PERSONAS").toUpperCase();
  const esEdicion = Boolean(registroExistente && registroExistente.codigo);
  codigoEdicionMaestro = esEdicion ? String(registroExistente.codigo).trim().toUpperCase() : null;

  const sigCod = esEdicion ? codigoEdicionMaestro : obtenerSiguienteCodigoMaestro(tipoMaestroModal);
  document.getElementById("modal-maestro-titulo").textContent = esEdicion
    ? `Editar en ${tipoMaestroModal} (${sigCod})`
    : `Nuevo registro en ${tipoMaestroModal}`;
  document.getElementById("modal-maestro-feedback").classList.add("hidden");
  const contenedorCamposMaestro = document.getElementById("modal-maestro-campos");
  contenedorCamposMaestro.classList.toggle("form-grid", tipoMaestroModal !== "ENTIDADES");

  if (tipoMaestroModal === "FRANQUICIAS" || tipoMaestroModal === "UNIVERSOS") {
    const esFranquicia = tipoMaestroModal === "FRANQUICIAS";
    const inicial = esEdicion ? JSON.parse(JSON.stringify(registroExistente)) : {
      codigo: sigCod, nombre: textoInicial || "",
      ...(esFranquicia ? { pais: "", multimedia: { portada: "" } } : {}),
      descripcion: "", activo: true
    };
    prepararEditorCatalogo(esFranquicia ? "franquicia" : "universo", inicial);
  } else if (tipoMaestroModal === "ENTIDADES") {
    const entidadInicial = esEdicion
      ? JSON.parse(JSON.stringify(registroExistente))
      : { codigo: sigCod, nombre: textoInicial || "", alias: [], pais: "", tipos: [], activo: true };
    entidadJsonBase = entidadInicial;
    entidadAliasTemp = Array.isArray(entidadInicial.alias) ? [...entidadInicial.alias] : [];
    entidadRedesTemp = Array.isArray(entidadInicial.redes) ? entidadInicial.redes.map(r => ({red:r.red || "", url:r.url || ""})) : (entidadInicial.redes && typeof entidadInicial.redes === "object" ? Object.entries(entidadInicial.redes).map(([red,url]) => ({red,url:String(url)})) : []);
    entidadTiposDisponibles = [...new Set([
      ...(maestros.TIPOS_ENTIDADES || []).map(t => typeof t === "string" ? t : t.nombre || t.codigo),
      ...(Array.isArray(entidadInicial.tipos) ? entidadInicial.tipos : [])
    ])];

    const paisActual = String(entidadInicial.pais || "");
    const opcionesPais = (maestros.PAISES || []).map(p => {
      const cod = typeof p === "string" ? p : p.codigo;
      const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
      return `<option value="${escaparHtml(cod)}" ${cod === paisActual ? "selected" : ""}>${escaparHtml(nom)}</option>`;
    }).join("");
    const paisLegacy = paisActual && !(maestros.PAISES || []).some(p => (typeof p === "string" ? p : p.codigo) === paisActual)
      ? `<option value="${escaparHtml(paisActual)}" selected>${escaparHtml(paisActual)} (no catalogado)</option>`
      : "";
    const tiposActuales = Array.isArray(entidadInicial.tipos) ? entidadInicial.tipos : [];
    const checksTipos = entidadTiposDisponibles.map(tipo => `
      <label class="entity-type-option">
        <input type="checkbox" class="mm-ent-tipo" value="${escaparHtml(tipo)}"
          ${tiposActuales.includes(tipo) ? "checked" : ""}
          onchange="actualizarJsonEntidadDesdeFormulario()" />
        ${escaparHtml(tipo)}
      </label>
    `).join("");

    document.getElementById("modal-maestro-campos").classList.add("entity-editor-grid");
    document.getElementById("modal-maestro-campos").innerHTML = `
      <div class="entity-editor-panel entity-form-panel">
        <section class="entity-editor-panel">
          <h4>Datos de la entidad</h4>
          <div class="form-grid">
            <div class="form-group">
              <label>Código</label>
              <input type="text" id="mm-ent-codigo" value="${escaparHtml(sigCod)}" readonly />
            </div>
            <div class="form-group">
              <label>País</label>
              <select id="mm-ent-pais" onchange="actualizarJsonEntidadDesdeFormulario()">
                <option value="">-- Seleccionar país --</option>
                ${paisLegacy}${opcionesPais}
              </select>
            </div>
            <div class="form-group full">
              <label>Nombre *</label>
              <input type="text" id="mm-ent-nombre" value="${escaparHtml(entidadInicial.nombre || "")}"
                oninput="actualizarJsonEntidadDesdeFormulario()" />
            </div>
            <div class="form-group full">
              <label>Alias</label>
              <div class="entity-alias-add">
                <input type="text" id="mm-ent-alias-input" placeholder="Añadir alias..."
                  onkeydown="if(event.key==='Enter'){event.preventDefault(); agregarAliasEntidad();}" />
                <button type="button" class="btn btn-sm" onclick="agregarAliasEntidad()">+ Añadir</button>
              </div>
              <div id="mm-ent-alias-list" class="chips-wrap"></div>
            </div>
            <div class="form-group full">
              <label>Redes y página web</label>
              <div class="entity-social-add">
                <select id="mm-ent-red-select"><option value="">Seleccionar tipo...</option>${(maestros.REDES_SOCIALES || []).filter(r => r.activo !== false).map(r => '<option value="' + escaparHtml(r.codigo) + '">' + escaparHtml(r.nombre || r.codigo) + '</option>').join("")}</select>
                <input type="text" id="mm-ent-red-url" placeholder="URL o usuario" />
                <button type="button" class="btn btn-sm" onclick="agregarRedEntidad()">+ Añadir</button>
              </div>
              <div id="mm-ent-redes-list" class="entity-social-list"></div>
            </div>
            <div class="form-group full">
              <label>Tipos</label>
              <div id="mm-ent-tipos" class="entity-types-list">${checksTipos}</div>
            </div>
            <div class="form-group full">
              <label class="entity-active-option">
                <input type="checkbox" id="mm-ent-activo" ${entidadInicial.activo !== false ? "checked" : ""}
                  onchange="actualizarJsonEntidadDesdeFormulario()" />
                Activo
              </label>
            </div>
          </div>
        </div>
        <section class="entity-editor-panel entity-json-panel">
          <h4>JSON de la entidad</h4>
          <textarea id="mm-json-entidad" rows="16" spellcheck="false"
            oninput="marcarJsonEntidadPendiente()"
            style="width:100%; min-height:300px; height:300px; font-family:monospace; white-space:pre; tab-size:2;">${escaparHtml(JSON.stringify(entidadInicial, null, 2))}</textarea>
          <div class="entity-json-actions">
            <small>Los cambios del formulario se reflejan aquí. Para aplicar cambios escritos en el JSON, pulsa Validar / Aplicar.</small>
            <button type="button" class="btn btn-sm" onclick="validarAplicarJsonEntidad()">✓ Validar / Aplicar JSON</button>
          </div>
        </section>
    `;
    renderizarAliasEntidad();
    renderizarRedesEntidad();
  } else if (tipoMaestroModal === "SHIPS") {
    const shipInicial = esEdicion ? JSON.parse(JSON.stringify(registroExistente)) : { codigo: sigCod, nombre: textoInicial || "", personas: ["", ""], activo: true, multimedia: { foto: [] }, oficial: false };
    shipJsonBase = shipInicial;
    shipFotosTemp = Array.isArray(shipInicial.multimedia?.foto) ? [...shipInicial.multimedia.foto] : [];
    const personasActuales = Array.isArray(shipInicial.personas) ? shipInicial.personas : [];
    document.getElementById("modal-maestro-campos").classList.add("entity-editor-grid", "ship-editor-grid");
    document.getElementById("modal-maestro-campos").innerHTML = `
      <section class="entity-editor-panel"><h4>Datos del ship</h4><div class="form-grid">
        <div class="form-group"><label>Código</label><input id="mm-ship-codigo" value="${escaparHtml(sigCod)}" readonly /></div>
        <div class="form-group full"><label>Nombre *</label><input id="mm-ship-nombre" value="${escaparHtml(shipInicial.nombre || "")}" oninput="actualizarJsonShipDesdeFormulario()" /></div>
        <div class="form-group full"><label>Primera persona *</label>${crearBuscadorPersona(0, personasActuales[0] || "")}</div>
        <div class="form-group full"><label>Segunda persona *</label>${crearBuscadorPersona(1, personasActuales[1] || "")}</div>
        <div class="form-group full ship-checks">
          <label><input type="checkbox" id="mm-ship-activo" ${shipInicial.activo !== false ? "checked" : ""} onchange="actualizarJsonShipDesdeFormulario()" /> Activo</label>
          <label><input type="checkbox" id="mm-ship-oficial" ${shipInicial.oficial === true ? "checked" : ""} onchange="actualizarJsonShipDesdeFormulario()" /> Oficial</label>
        </div>
        <div class="form-group full"><label>Fotografías</label><div class="entity-alias-add">
          <input type="url" id="mm-ship-foto-input" placeholder="https://..." onkeydown="if(event.key==='Enter'){event.preventDefault(); agregarFotoShip();}" />
          <button type="button" class="btn btn-sm" onclick="agregarFotoShip()">+ Añadir</button>
        </div><div id="mm-ship-fotos-list" class="chips-wrap"></div></div>
      </div></section>
      <section class="entity-editor-panel entity-json-panel"><h4>JSON del ship</h4>
        <textarea id="mm-json-ship" rows="16" spellcheck="false" oninput="marcarJsonShipPendiente()" style="width:100%; min-height:300px; height:300px; font-family:monospace; white-space:pre; tab-size:2;">${escaparHtml(JSON.stringify(shipInicial, null, 2))}</textarea>
        <div class="entity-json-actions"><small>Los cambios del formulario se reflejan aquí. Para aplicar cambios escritos en el JSON, pulsa Validar / Aplicar.</small><button type="button" class="btn btn-sm" onclick="validarAplicarJsonShip()">✓ Validar / Aplicar JSON</button></div>
      </section>`;
    renderizarBuscadorPersonasShip();
    renderizarFotosShip();
  } else if (tipoMaestroModal === "PERSONAS") {
    const personaInicial = esEdicion
      ? JSON.parse(JSON.stringify(registroExistente))
      : { codigo: sigCod, nombre: textoInicial || "", nombreOriginal: "", nombreArtistico: "", alias: [], pais: "", idioma: "", profesiones: ["Actor"], multimedia: { foto: [] }, activo: true };
    personaJsonBase = personaInicial;
    aliasMaestroTemp = Array.isArray(personaInicial.alias) ? [...personaInicial.alias] : [];
    profesionesMaestroTemp = Array.isArray(personaInicial.profesiones) ? [...personaInicial.profesiones] : [];
    personaFotosTemp = Array.isArray(personaInicial.multimedia?.foto) ? [...personaInicial.multimedia.foto] : [];

    const paisActual = typeof personaInicial.pais === "string" ? personaInicial.pais : "";
    const opcionesPais = (maestros.PAISES || []).map(p => {
      const cod = typeof p === "string" ? p : p.codigo;
      const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
      return `<option value="${escaparHtml(cod)}" ${cod === paisActual ? "selected" : ""}>${escaparHtml(nom)}</option>`;
    }).join("");
    const paisLegacy = paisActual && !(maestros.PAISES || []).some(p => (typeof p === "string" ? p : p.codigo) === paisActual)
      ? `<option value="${escaparHtml(paisActual)}" selected>${escaparHtml(paisActual)} (no catalogado)</option>` : "";
    const profesiones = [...new Set([...(maestros.TIPOS_PROFESIONES || []).map(x => typeof x === "string" ? x : x.nombre || x.codigo), ...profesionesMaestroTemp])];
    const opcionesProfesion = profesiones.map(x => `<option value="${escaparHtml(x)}">${escaparHtml(x)}</option>`).join("");
    const generos = (maestros.GENERO_PERSONA || []).map(x => typeof x === "string" ? { codigo:x, nombre:x } : x);
    const generoActual = personaInicial.genero || "";
    const opcionesGenero = generos.map(x => {
      const cod = x.codigo || x.id || x.clave || "";
      const nom = x.nombre || x.etiqueta || cod;
      return `<option value="${escaparHtml(cod)}" ${cod === generoActual ? "selected" : ""}>${escaparHtml(nom)} (${escaparHtml(cod)})</option>`;
    }).join("");
    const generoLegacy = generoActual && !generos.some(x => (x.codigo || x.id || x.clave) === generoActual)
      ? `<option value="${escaparHtml(generoActual)}" selected>${escaparHtml(generoActual)} (no catalogado)</option>` : "";
    const redes = Array.isArray(personaInicial.redes) ? personaInicial.redes : (personaInicial.redes && typeof personaInicial.redes === "object" ? Object.entries(personaInicial.redes).map(([red,url]) => ({red,url})) : []);
    const activo = personaInicial.activo !== false;

    document.getElementById("modal-maestro-campos").classList.add("entity-editor-grid", "person-editor-grid");
    document.getElementById("modal-maestro-campos").innerHTML = `
      <section class="entity-editor-panel"><h4>Datos de la persona</h4><div class="form-grid">
        <div class="form-group"><label>Código</label><input id="mm-persona-codigo" value="${escaparHtml(sigCod)}" readonly /></div>
        <div class="form-group"><label>Género</label><select id="mm-persona-genero" onchange="actualizarJsonPersonaDesdeFormulario()"><option value="">No especificado</option>${generoLegacy}${opcionesGenero}</select></div>
        <div class="form-group full"><label>Nombre *</label><input id="mm-persona-nombre" value="${escaparHtml(personaInicial.nombre || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group full"><label>Alias / otros nombres</label>
          <div class="entity-alias-add"><input id="mm-persona-alias-input" placeholder="Añadir alias..." onkeydown="if(event.key==='Enter'){event.preventDefault();agregarAliasPersona();}" /><button type="button" class="btn btn-sm" onclick="agregarAliasPersona()">+ Añadir</button></div>
          <div id="mm-persona-alias-list" class="chips-wrap"></div>
        </div>
        <div class="form-group"><label>Nombre artístico</label><input id="mm-persona-artistico" value="${escaparHtml(personaInicial.nombreArtistico || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group"><label>Nombre original / nativo</label><input id="mm-persona-original" value="${escaparHtml(personaInicial.nombreOriginal || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group"><label>País</label><select id="mm-persona-pais" onchange="cambiarPaisPersona()"><option value="">-- Seleccionar --</option>${paisLegacy}${opcionesPais}</select></div>
        <div class="form-group"><label>Idioma</label><select id="mm-persona-idioma" onchange="actualizarJsonPersonaDesdeFormulario()"><option value="">-- Seleccionar país primero --</option></select></div>
        <div class="form-group full"><label>Profesiones</label><div class="entity-alias-add"><select id="mm-persona-profesion">${opcionesProfesion}</select><button type="button" class="btn btn-sm" onclick="agregarProfesionPersona()">+ Añadir</button></div><div id="mm-persona-profesiones-list" class="chips-wrap"></div></div>
        <div class="form-group"><label>Fecha de nacimiento</label><input type="date" id="mm-persona-fecha-nacimiento" value="${escaparHtml(personaInicial.fechaNacimiento || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group"><label>Lugar de nacimiento</label><input id="mm-persona-lugar-nacimiento" value="${escaparHtml(personaInicial.lugarNacimiento || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group"><label>Fallecimiento</label><input id="mm-persona-fallecimiento" value="${escaparHtml(personaInicial.fallecimiento || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group"><label>Nombre para ordenar</label><input id="mm-persona-nombre-orden" value="${escaparHtml(personaInicial.nombreOrden || "")}" oninput="actualizarJsonPersonaDesdeFormulario()" /></div>
        <div class="form-group full"><label>Fotografías</label><div class="entity-alias-add"><input type="url" id="mm-persona-foto-input" placeholder="https://..." onkeydown="if(event.key==='Enter'){event.preventDefault();agregarFotoPersona();}" /><button type="button" class="btn btn-sm" onclick="agregarFotoPersona()">+ Añadir</button></div><div id="mm-persona-fotos-list" class="chips-wrap"></div></div>
        <div class="form-group full"><label>Redes sociales</label><div class="person-social-add"><select id="mm-persona-red-select"><option value="">Seleccionar red...</option>${(maestros.REDES_SOCIALES || []).filter(r => r.activo !== false).map(r => '<option value="' + escaparHtml(r.codigo) + '">' + escaparHtml(r.nombre || r.codigo) + '</option>').join("")}</select><input id="mm-persona-red-url" placeholder="URL del perfil o nombre de usuario" /><button type="button" class="btn btn-sm" onclick="agregarRedPersona()">+ Añadir</button></div><div id="mm-persona-redes-list" class="person-social-list"></div></div>
        <div class="form-group full"><label>Biografía</label><textarea id="mm-persona-biografia" rows="4" oninput="actualizarJsonPersonaDesdeFormulario()">${escaparHtml(personaInicial.biografia || "")}</textarea></div>
        <div class="form-group full"><label class="entity-active-option"><input type="checkbox" id="mm-persona-activo" ${activo ? "checked" : ""} onchange="actualizarJsonPersonaDesdeFormulario()" /> Activo</label></div>
      </div></section>
      <section class="entity-editor-panel entity-json-panel"><h4>JSON de la persona</h4>
        <textarea id="mm-json-persona" rows="16" spellcheck="false" oninput="marcarJsonPersonaPendiente()" style="width:100%; min-height:300px; height:300px; font-family:monospace; white-space:pre; tab-size:2;">${escaparHtml(JSON.stringify(personaInicial, null, 2))}</textarea>
        <div class="entity-json-actions"><small>Los cambios del formulario se reflejan aquí. Para aplicar cambios escritos en el JSON, pulsa Validar / Aplicar.</small><button type="button" class="btn btn-sm" onclick="validarAplicarJsonPersona()">✓ Validar / Aplicar JSON</button></div>
      </section>`;
    actualizarSelectorIdiomaPersona(paisActual, personaInicial.idioma || '', true);
    renderizarAliasPersona();
    renderizarProfesionesPersona();
    renderizarFotosPersona();
    personaRedesTemp = Array.isArray(redes) ? redes.map(r => ({red:r.red || "", url:r.url || ""})) : [];
    renderizarRedesPersona();
    } else {
    aliasMaestroTemp = [];
    paisesMaestroTemp = [];
    profesionesMaestroTemp = [];

    const nomVal = esEdicion ? (registroExistente.nombre || registroExistente.titulo || "") : textoInicial;
    const artVal = esEdicion ? (registroExistente.nombreArtistico || "") : "";
    const natVal = esEdicion ? (registroExistente.nombreOriginal || registroExistente.nombreNativo || "") : "";
    const paisVal = esEdicion
      ? (Array.isArray(registroExistente.pais) ? registroExistente.pais.join(", ") : (registroExistente.pais || ""))
      : "";

    document.getElementById("modal-maestro-campos").innerHTML = `
      <div class="form-group">
        <label>Código *</label>
        <input type="text" id="mm-codigo" value="${escaparHtml(sigCod)}" ${esEdicion ? "readonly" : ""} />
      </div>
      <div class="form-group">
        <label>País (código ISO, ej: TH, JP, KR)</label>
        <input type="text" id="mm-pais" value="${escaparHtml(paisVal)}" placeholder="JP" />
      </div>
      <div class="form-group full">
        <label>Nombre completo / principal *</label>
        <input type="text" id="mm-nombre" value="${escaparHtml(nomVal)}" />
      </div>
      <div class="form-group">
        <label>Nombre artístico / corto (opcional)</label>
        <input type="text" id="mm-artistico" value="${escaparHtml(artVal)}" />
      </div>
      <div class="form-group">
        <label>Nombre original / nativo</label>
        <input type="text" id="mm-nativo" value="${escaparHtml(natVal)}" />
      </div>
    `;
  }

  const modalCard = document.querySelector("#modal-maestro .modal-card");
  if (modalCard) modalCard.classList.toggle("modal-card-wide", ["PERSONAS", "ENTIDADES", "SHIPS", "FRANQUICIAS", "UNIVERSOS"].includes(tipoMaestroModal));
  document.getElementById("modal-maestro").classList.add("open");
}





function normalizarBusquedaPersona(valor) {
  return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function nombresBusquedaPersona(p) {
  const valores = [p.nombre, p.nombreArtistico, p.nombreOriginal, p.nombreNativo, p.apodo, p.apodos, p.sobrenombre, p.alias];
  return [...new Set(valores.flatMap(v => Array.isArray(v) ? v : [v]).filter(v => typeof v === "string" && v.trim()).map(v => v.trim()))];
}
function crearBuscadorPersona(indice, codigo) {
  const persona = (maestros.PERSONAS || []).find(p => p.codigo === codigo);
  const nombre = persona ? (persona.nombreArtistico || persona.nombre || codigo) : (codigo ? codigo + " (no encontrada)" : "Ninguna persona seleccionada");
  return '<div class="ship-person-picker">' +
    '<input type="search" id="mm-ship-persona-busqueda-' + (indice+1) + '" placeholder="Buscar por nombre, apodo, alias o código..." autocomplete="off" oninput="buscarPersonaShip(' + indice + ')" />' +
    '<input type="hidden" id="mm-ship-persona-' + (indice+1) + '" value="' + escaparHtml(codigo || "") + '" />' +
    '<div class="ship-person-selected" id="mm-ship-persona-elegida-' + (indice+1) + '">' + escaparHtml(nombre) + (persona ? " · " + escaparHtml(codigo) : "") + '</div>' +
    '<div class="ship-person-results" id="mm-ship-persona-resultados-' + (indice+1) + '"></div></div>';
}
function buscarPersonaShip(indice) {
  const input=document.getElementById("mm-ship-persona-busqueda-"+(indice+1));
  const caja=document.getElementById("mm-ship-persona-resultados-"+(indice+1));
  if(!input||!caja)return;
  const q=normalizarBusquedaPersona(input.value);
  if(!q){caja.innerHTML="";return;}
  const resultados=(maestros.PERSONAS||[]).map(p=>({p,nombres:nombresBusquedaPersona(p)}))
    .filter(x=>normalizarBusquedaPersona([x.p.codigo,...x.nombres].join(" ")).includes(q))
    .slice(0,30);
  caja.innerHTML=resultados.length?resultados.map(({p,nombres})=>{
    const principal=p.nombreArtistico||p.nombre||p.nombreOriginal||p.codigo;
    const secundarios=nombres.filter(n=>n!==principal).join(" · ");
    return `<button type="button" class="ship-person-result" onclick="seleccionarPersonaShip(${indice}, '${escaparHtml(p.codigo)}')"><strong>${escaparHtml(principal)}</strong><small>${escaparHtml(p.codigo+(secundarios?" · "+secundarios:""))}</small></button>`;
  }).join(""):'<div class="ship-person-no-results">No se encontraron personas.</div>';
}
function seleccionarPersonaShip(indice,codigo) {
  const p=(maestros.PERSONAS||[]).find(x=>x.codigo===codigo);
  const hidden=document.getElementById("mm-ship-persona-"+(indice+1));
  const elegido=document.getElementById("mm-ship-persona-elegida-"+(indice+1));
  const busqueda=document.getElementById("mm-ship-persona-busqueda-"+(indice+1));
  const resultados=document.getElementById("mm-ship-persona-resultados-"+(indice+1));
  if(!hidden||!p)return;
  hidden.value=codigo;
  elegido.textContent=(p.nombreArtistico||p.nombre||codigo)+" · "+codigo;
  busqueda.value="";
  resultados.innerHTML="";
  actualizarJsonShipDesdeFormulario();
}
function renderizarBuscadorPersonasShip() {
  [0,1].forEach(i=>{
    const codigo=document.getElementById("mm-ship-persona-"+(i+1))?.value || "";
    const p=(maestros.PERSONAS||[]).find(x=>x.codigo===codigo);
    const elegido=document.getElementById("mm-ship-persona-elegida-"+(i+1));
    if(elegido)elegido.textContent=p?(p.nombreArtistico||p.nombre||codigo)+" · "+codigo:(codigo?codigo+" (no encontrada)":"Ninguna persona seleccionada");
  });
}

function validarJsonShipActual() {
 const campo=document.getElementById("mm-json-ship"); if(!campo) throw new Error("No se encontró el editor JSON de SHIPS.");
 let o; try{o=JSON.parse(campo.value)}catch(e){throw new Error("JSON no válido: "+e.message)}
 if(!o||typeof o!=="object"||Array.isArray(o)) throw new Error("El contenido debe ser un objeto JSON.");
 o.codigo=String(o.codigo||"").trim().toUpperCase(); o.nombre=String(o.nombre||"").trim();
 if(!/^SH\d{6}$/.test(o.codigo)) throw new Error("El código debe tener el formato SH000000.");
 if(!o.nombre) throw new Error("El nombre es obligatorio.");
 if(codigoEdicionMaestro&&o.codigo!==codigoEdicionMaestro) throw new Error("No puedes cambiar el código al editar.");
 if((maestros.SHIPS||[]).some(x=>String(x.codigo||"").toUpperCase()===o.codigo&&o.codigo!==codigoEdicionMaestro)) throw new Error("Ya existe el código "+o.codigo+".");
 if(!Array.isArray(o.personas)||o.personas.length!==2||!o.personas.every(x=>typeof x==="string"&&x.trim())) throw new Error("Debes indicar exactamente dos códigos de persona.");
 o.personas=o.personas.map(x=>x.trim().toUpperCase());
 if(o.activo===undefined)o.activo=true; if(o.oficial===undefined)o.oficial=false;
 if(typeof o.activo!=="boolean"||typeof o.oficial!=="boolean") throw new Error("Activo y oficial deben ser true o false.");
 if(o.multimedia==null)o.multimedia={}; if(typeof o.multimedia!=="object"||Array.isArray(o.multimedia)) throw new Error("multimedia debe ser un objeto.");
 if(o.multimedia.foto===undefined)o.multimedia.foto=[];
 if(!Array.isArray(o.multimedia.foto)||!o.multimedia.foto.every(x=>typeof x==="string")) throw new Error("multimedia.foto debe ser una lista de textos.");
 return o;
}
function actualizarJsonShipDesdeFormulario(){
 const campo=document.getElementById("mm-json-ship"); if(!campo)return;
 campo.value=JSON.stringify({...((shipJsonBase)||{}),codigo:document.getElementById("mm-ship-codigo").value.trim().toUpperCase(),nombre:document.getElementById("mm-ship-nombre").value.trim(),personas:[document.getElementById("mm-ship-persona-1").value,document.getElementById("mm-ship-persona-2").value],activo:document.getElementById("mm-ship-activo").checked,multimedia:{...((shipJsonBase||{}).multimedia||{}),foto:[...shipFotosTemp]},oficial:document.getElementById("mm-ship-oficial").checked},null,2);
}
function marcarJsonShipPendiente(){document.getElementById("modal-maestro-feedback").classList.add("hidden")}
function agregarFotoShip(){const input=document.getElementById("mm-ship-foto-input"),url=input.value.trim();if(url&&!shipFotosTemp.includes(url))shipFotosTemp.push(url);input.value="";renderizarFotosShip();actualizarJsonShipDesdeFormulario()}
function quitarFotoShip(i){shipFotosTemp.splice(i,1);renderizarFotosShip();actualizarJsonShipDesdeFormulario()}
function renderizarFotosShip(){const cont=document.getElementById("mm-ship-fotos-list");if(!cont)return;cont.innerHTML=shipFotosTemp.map((url,i)=>'<span class="chip" title="'+escaparHtml(url)+'">Foto '+(i+1)+' <button type="button" onclick="quitarFotoShip('+i+')">×</button></span>').join("")}
function aplicarShipEnFormulario(o){
 shipJsonBase=o;shipFotosTemp=[...o.multimedia.foto];document.getElementById("mm-ship-codigo").value=o.codigo;document.getElementById("mm-ship-nombre").value=o.nombre;document.getElementById("mm-ship-activo").checked=o.activo;document.getElementById("mm-ship-oficial").checked=o.oficial;
 o.personas.forEach((cod,i)=>{const hidden=document.getElementById("mm-ship-persona-"+(i+1));if(hidden)hidden.value=cod;});renderizarBuscadorPersonasShip();
 renderizarFotosShip();document.getElementById("mm-json-ship").value=JSON.stringify(o,null,2);
}
function validarAplicarJsonShip(){const fb=document.getElementById("modal-maestro-feedback");try{const o=validarJsonShipActual();aplicarShipEnFormulario(o);fb.className="alert-box alert-ok";fb.textContent="✓ JSON válido: "+o.codigo+" — "+o.nombre+". Formulario sincronizado; ya puedes guardarlo en GitHub."}catch(e){fb.className="alert-box alert-err";fb.textContent="❌ "+e.message}fb.classList.remove("hidden")}


function obtenerIdiomasPaisPersona(codigoPais) {
  const pais = (maestros.PAISES || []).find(p => typeof p === "object" && p.codigo === codigoPais);
  const idiomas = pais ? (Array.isArray(pais.idioma) ? pais.idioma : (pais.idioma ? [pais.idioma] : [])) : [];
  return [...new Set(idiomas.filter(x => typeof x === "string" && x.trim()))];
}
function etiquetaIdiomaPersona(codigo) {
  const nombres = { ja:"Japonés", ko:"Coreano", zh:"Chino", th:"Tailandés", id:"Indonesio", ms:"Malayo", en:"Inglés", tl:"Filipino / Tagalo", vi:"Vietnamita", pt:"Portugués", ta:"Tamil" };
  return nombres[codigo] ? nombres[codigo] + " (" + codigo + ")" : codigo;
}
function actualizarSelectorIdiomaPersona(pais, idioma, conservarNoCompatible) {
  const sel = document.getElementById("mm-persona-idioma");
  if (!sel) return;
  const codigos = pais ? obtenerIdiomasPaisPersona(pais) : [...new Set((maestros.PAISES || []).flatMap(p => typeof p === "object" ? (Array.isArray(p.idioma) ? p.idioma : (p.idioma ? [p.idioma] : [])) : []))].sort();
  const actual = idioma || "";
  const opciones = codigos.map(c => '<option value="' + escaparHtml(c) + '">' + escaparHtml(etiquetaIdiomaPersona(c)) + '</option>');
  if (actual && !codigos.includes(actual) && conservarNoCompatible) opciones.unshift('<option value="' + escaparHtml(actual) + '">' + escaparHtml(etiquetaIdiomaPersona(actual) + " (valor actual)") + '</option>');
  sel.innerHTML = '<option value="">-- Seleccionar --</option>' + opciones.join("");
  sel.value = actual && (codigos.includes(actual) || conservarNoCompatible) ? actual : "";
}
function cambiarPaisPersona() {
  const pais = document.getElementById("mm-persona-pais")?.value || "";
  const idiomaActual = document.getElementById("mm-persona-idioma")?.value || "";
  actualizarSelectorIdiomaPersona(pais, idiomaActual, false);
  actualizarJsonPersonaDesdeFormulario();
}

function etiquetaRedPersona(codigo) {
  const red = (maestros.REDES_SOCIALES || []).find(r => r.codigo === codigo);
  return red ? (red.nombre || red.codigo) : codigo + " (no catalogada)";
}
function agregarRedPersona() {
  const sel = document.getElementById("mm-persona-red-select");
  const input = document.getElementById("mm-persona-red-url");
  const red = sel?.value || "", url = input?.value.trim() || "";
  if (!red || !url) return;
  if (personaRedesTemp.some(r => r.red === red)) {
    const existente = personaRedesTemp.find(r => r.red === red);
    existente.url = url;
  } else personaRedesTemp.push({red,url});
  if (input) input.value = "";
  renderizarRedesPersona(); actualizarJsonPersonaDesdeFormulario();
}
function quitarRedPersona(i) {
  personaRedesTemp.splice(i,1); renderizarRedesPersona(); actualizarJsonPersonaDesdeFormulario();
}
function renderizarRedesPersona() {
  const c = document.getElementById("mm-persona-redes-list"); if (!c) return;
  c.innerHTML = personaRedesTemp.map((r,i) => '<div class="person-social-item"><span><strong>' + escaparHtml(etiquetaRedPersona(r.red)) + '</strong><small>' + escaparHtml(r.url) + '</small></span><button type="button" onclick="quitarRedPersona(' + i + ')">×</button></div>').join("");
}
function actualizarJsonPersonaDesdeFormulario() {
  const campo = document.getElementById("mm-json-persona");
  if (!campo) return;
  const base = personaJsonBase || {};
  const redes = personaRedesTemp.filter(r => r.red && r.url).map(r => ({ red: r.red, url: r.url }));
  const multimedia = { ...(base.multimedia || {}), foto: [...personaFotosTemp] };
  const objeto = {
    ...base,
    codigo: document.getElementById("mm-persona-codigo").value.trim().toUpperCase(),
    nombre: document.getElementById("mm-persona-nombre").value.trim(),
    nombreOriginal: document.getElementById("mm-persona-original").value.trim(),
    nombreArtistico: document.getElementById("mm-persona-artistico").value.trim(),
    alias: [...aliasMaestroTemp],
    pais: document.getElementById("mm-persona-pais").value,
    idioma: document.getElementById("mm-persona-idioma").value.trim(),
    profesiones: [...profesionesMaestroTemp],
    multimedia,
    activo: document.getElementById("mm-persona-activo").checked,
    fechaNacimiento: document.getElementById("mm-persona-fecha-nacimiento").value,
    lugarNacimiento: document.getElementById("mm-persona-lugar-nacimiento").value.trim(),
    fallecimiento: document.getElementById("mm-persona-fallecimiento").value.trim(),
    nombreOrden: document.getElementById("mm-persona-nombre-orden").value.trim(),
    biografia: document.getElementById("mm-persona-biografia").value.trim(),
    redes
  };
  const genero = document.getElementById("mm-persona-genero").value;
  if (genero) objeto.genero = genero; else delete objeto.genero;
  ["nombreOriginal","nombreArtistico","fechaNacimiento","lugarNacimiento","fallecimiento","nombreOrden","biografia"].forEach(k => { if (!objeto[k]) delete objeto[k]; });
  if (!objeto.pais) delete objeto.pais;
  if (!objeto.idioma) delete objeto.idioma;
  if (!objeto.alias.length) delete objeto.alias;
  if (!objeto.profesiones.length) delete objeto.profesiones;
  if (!redes.length) delete objeto.redes;
  campo.value = JSON.stringify(objeto, null, 2);
}
function marcarJsonPersonaPendiente() {
  const fb=document.getElementById("modal-maestro-feedback");
  if(fb) fb.classList.add("hidden");
}
function agregarAliasPersona() {
  const input=document.getElementById("mm-persona-alias-input"), valor=input.value.trim();
  if(valor && !aliasMaestroTemp.includes(valor)) aliasMaestroTemp.push(valor);
  input.value=""; renderizarAliasPersona(); actualizarJsonPersonaDesdeFormulario();
}
function quitarAliasPersona(i) { aliasMaestroTemp.splice(i,1); renderizarAliasPersona(); actualizarJsonPersonaDesdeFormulario(); }
function renderizarAliasPersona() {
  const c=document.getElementById("mm-persona-alias-list"); if(!c)return;
  c.innerHTML=aliasMaestroTemp.map((x,i)=>'<span class="chip">'+escaparHtml(x)+' <button type="button" onclick="quitarAliasPersona('+i+')">×</button></span>').join("");
}
function agregarProfesionPersona() {
  const sel=document.getElementById("mm-persona-profesion"), v=sel.value;
  if(v && !profesionesMaestroTemp.includes(v)) profesionesMaestroTemp.push(v);
  renderizarProfesionesPersona(); actualizarJsonPersonaDesdeFormulario();
}
function quitarProfesionPersona(i) { profesionesMaestroTemp.splice(i,1); renderizarProfesionesPersona(); actualizarJsonPersonaDesdeFormulario(); }
function renderizarProfesionesPersona() {
  const c=document.getElementById("mm-persona-profesiones-list"); if(!c)return;
  c.innerHTML=profesionesMaestroTemp.map((x,i)=>'<span class="chip">'+escaparHtml(x)+' <button type="button" onclick="quitarProfesionPersona('+i+')">×</button></span>').join("");
}
function agregarFotoPersona() {
  const input=document.getElementById("mm-persona-foto-input"), v=input.value.trim();
  if(v && !personaFotosTemp.includes(v)) personaFotosTemp.push(v);
  input.value=""; renderizarFotosPersona(); actualizarJsonPersonaDesdeFormulario();
}
function quitarFotoPersona(i) { personaFotosTemp.splice(i,1); renderizarFotosPersona(); actualizarJsonPersonaDesdeFormulario(); }
function renderizarFotosPersona() {
  const c=document.getElementById("mm-persona-fotos-list"); if(!c)return;
  c.innerHTML=personaFotosTemp.map((url,i)=>'<span class="chip" title="'+escaparHtml(url)+'">Foto '+(i+1)+' <button type="button" onclick="quitarFotoPersona('+i+')">×</button></span>').join("");
}
function validarJsonPersonaActual() {
  const campo=document.getElementById("mm-json-persona");
  if(!campo) throw new Error("No se encontró el editor JSON de personas.");
  let o; try{o=JSON.parse(campo.value)}catch(e){throw new Error("JSON no válido: "+e.message)}
  if(!o || typeof o!=="object" || Array.isArray(o)) throw new Error("El contenido debe ser un objeto JSON de persona.");
  o.codigo=String(o.codigo||"").trim().toUpperCase(); o.nombre=String(o.nombre||"").trim();
  if(!/^PR\d{6}$/.test(o.codigo)) throw new Error("El código debe tener el formato PR000000.");
  if(!o.nombre) throw new Error("El nombre es obligatorio.");
  if(codigoEdicionMaestro && o.codigo!==codigoEdicionMaestro) throw new Error("No puedes cambiar el código al editar.");
  if((maestros.PERSONAS||[]).some(x=>String(x.codigo||"").toUpperCase()===o.codigo && o.codigo!==codigoEdicionMaestro)) throw new Error("Ya existe una persona con ese código.");
  if(o.alias!==undefined && (!Array.isArray(o.alias)||!o.alias.every(x=>typeof x==="string"))) throw new Error("alias debe ser una lista de textos.");
  if(o.profesiones!==undefined && (!Array.isArray(o.profesiones)||!o.profesiones.every(x=>typeof x==="string"))) throw new Error("profesiones debe ser una lista de textos.");
  if(o.multimedia!==undefined && (typeof o.multimedia!=="object"||Array.isArray(o.multimedia))) throw new Error("multimedia debe ser un objeto.");
  if(o.multimedia?.foto!==undefined && (!Array.isArray(o.multimedia.foto)||!o.multimedia.foto.every(x=>typeof x==="string"))) throw new Error("multimedia.foto debe ser una lista de URL.");
  if(o.redes!==undefined && (!Array.isArray(o.redes)||!o.redes.every(r=>r && typeof r==="object" && typeof r.red==="string" && typeof r.url==="string"))) throw new Error("redes debe ser una lista de objetos con red y url.");
  if(o.genero && !(maestros.GENERO_PERSONA||[]).some(x=>(typeof x==="string"?x:(x.codigo||x.id||x.clave))===o.genero)) throw new Error("El género debe seleccionarse del catálogo GENERO_PERSONA.json.");
  return o;
}
function aplicarPersonaEnFormulario(o) {
  personaJsonBase=o; aliasMaestroTemp=Array.isArray(o.alias)?[...o.alias]:[];
  profesionesMaestroTemp=Array.isArray(o.profesiones)?[...o.profesiones]:[];
  personaFotosTemp=Array.isArray(o.multimedia?.foto)?[...o.multimedia.foto]:[];
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v??"";};
  set("mm-persona-codigo",o.codigo); set("mm-persona-nombre",o.nombre); set("mm-persona-genero",o.genero);
  set("mm-persona-artistico",o.nombreArtistico); set("mm-persona-original",o.nombreOriginal); set("mm-persona-pais",o.pais);
  actualizarSelectorIdiomaPersona(o.pais || "", o.idioma || "", true);
  set("mm-persona-fecha-nacimiento",o.fechaNacimiento); set("mm-persona-lugar-nacimiento",o.lugarNacimiento);
  set("mm-persona-fallecimiento",o.fallecimiento); set("mm-persona-nombre-orden",o.nombreOrden); set("mm-persona-biografia",o.biografia);
  personaRedesTemp = Array.isArray(o.redes) ? o.redes.map(r => ({red:r.red || "", url:r.url || ""})) : (o.redes && typeof o.redes === "object" ? Object.entries(o.redes).map(([red,url]) => ({red,url:String(url)})) : []);
  document.getElementById("mm-persona-activo").checked=o.activo!==false;
  renderizarAliasPersona(); renderizarProfesionesPersona(); renderizarFotosPersona(); renderizarRedesPersona();
  document.getElementById("mm-json-persona").value=JSON.stringify(o,null,2);
}
function validarAplicarJsonPersona() {
  const fb=document.getElementById("modal-maestro-feedback");
  try { const o=validarJsonPersonaActual(); aplicarPersonaEnFormulario(o); fb.className="alert-box alert-ok"; fb.textContent="✓ JSON válido: "+o.codigo+" — "+o.nombre+". Formulario sincronizado; ya puedes guardarlo en GitHub."; }
  catch(e) { fb.className="alert-box alert-err"; fb.textContent="❌ "+e.message; }
  fb.classList.remove("hidden");
}

function validarJsonEntidadActual() {
  const campo = document.getElementById("mm-json-entidad");
  if (!campo) throw new Error("No se encontró el editor JSON de entidades.");
  let objeto;
  try { objeto = JSON.parse(campo.value); }
  catch (e) { throw new Error(`JSON no válido: ${e.message}`); }
  if (!objeto || typeof objeto !== "object" || Array.isArray(objeto)) {
    throw new Error("El contenido debe ser un único objeto JSON de entidad.");
  }
  objeto.codigo = String(objeto.codigo || "").trim().toUpperCase();
  objeto.nombre = String(objeto.nombre || "").trim();
  if (!/^EN\d{6}$/.test(objeto.codigo)) throw new Error("El código debe tener el formato EN000000.");
  if (!objeto.nombre) throw new Error("El campo nombre es obligatorio.");
  if (codigoEdicionMaestro && objeto.codigo !== codigoEdicionMaestro) {
    throw new Error(`No puedes cambiar el código de ${codigoEdicionMaestro} al editar la entidad.`);
  }
  const duplicado = (maestros.ENTIDADES || []).some(e =>
    String(e.codigo || "").toUpperCase() === objeto.codigo && objeto.codigo !== codigoEdicionMaestro
  );
  if (duplicado) throw new Error(`Ya existe una entidad con el código ${objeto.codigo}.`);
  if (objeto.alias === undefined) objeto.alias = [];
  if (!Array.isArray(objeto.alias) || !objeto.alias.every(x => typeof x === "string")) {
    throw new Error("El campo alias debe ser una lista de textos.");
  }
  if (objeto.pais === undefined) objeto.pais = "";
  if (typeof objeto.pais !== "string") throw new Error("El campo pais debe ser un código de país en texto.");
  if (objeto.tipos === undefined) objeto.tipos = [];
  if (!Array.isArray(objeto.tipos) || !objeto.tipos.every(x => typeof x === "string")) {
    throw new Error("El campo tipos debe ser una lista de textos.");
  }
  if (objeto.redes === undefined) objeto.redes = [];
  if (!Array.isArray(objeto.redes) || !objeto.redes.every(r => r && typeof r.red === "string" && typeof r.url === "string")) throw new Error("redes debe ser una lista de objetos con red y url.");
  if (objeto.activo === undefined) objeto.activo = true;
  if (typeof objeto.activo !== "boolean") throw new Error("El campo activo debe ser true o false.");
  return objeto;
}

function etiquetaRedEntidad(codigo) {
  const red = (maestros.REDES_SOCIALES || []).find(r => r.codigo === codigo);
  return red ? (red.nombre || red.codigo) : codigo + " (no catalogada)";
}
function agregarRedEntidad() {
  const sel=document.getElementById("mm-ent-red-select"), input=document.getElementById("mm-ent-red-url");
  const red=sel?.value || "", url=input?.value.trim() || "";
  if(!red || !url) return;
  const existente=entidadRedesTemp.find(r=>r.red===red);
  if(existente) existente.url=url; else entidadRedesTemp.push({red,url});
  input.value=""; renderizarRedesEntidad(); actualizarJsonEntidadDesdeFormulario();
}
function quitarRedEntidad(i) {
  entidadRedesTemp.splice(i,1); renderizarRedesEntidad(); actualizarJsonEntidadDesdeFormulario();
}
function renderizarRedesEntidad() {
  const c=document.getElementById("mm-ent-redes-list"); if(!c) return;
  c.innerHTML=entidadRedesTemp.map((r,i)=>'<div class="entity-social-item"><span><strong>'+escaparHtml(etiquetaRedEntidad(r.red))+'</strong><small>'+escaparHtml(r.url)+'</small></span><button type="button" onclick="quitarRedEntidad('+i+')">×</button></div>').join("");
}
function actualizarJsonEntidadDesdeFormulario() {
  const campo = document.getElementById("mm-json-entidad");
  if (!campo) return;
  const objeto = {
    ...(entidadJsonBase || {}),
    codigo: document.getElementById("mm-ent-codigo").value.trim().toUpperCase(),
    nombre: document.getElementById("mm-ent-nombre").value.trim(),
    alias: [...entidadAliasTemp],
    pais: document.getElementById("mm-ent-pais").value,
    tipos: [...document.querySelectorAll(".mm-ent-tipo:checked")].map(x => x.value),
    activo: document.getElementById("mm-ent-activo").checked,
    redes: entidadRedesTemp.filter(r => r.red && r.url).map(r => ({red:r.red,url:r.url}))
  };
  campo.value = JSON.stringify(objeto, null, 2);
}

function marcarJsonEntidadPendiente() {
  const fb = document.getElementById("modal-maestro-feedback");
  fb.classList.add("hidden");
}

function agregarAliasEntidad() {
  const input = document.getElementById("mm-ent-alias-input");
  const valor = input.value.trim();
  if (valor && !entidadAliasTemp.includes(valor)) entidadAliasTemp.push(valor);
  input.value = "";
  renderizarAliasEntidad();
  actualizarJsonEntidadDesdeFormulario();
}

function quitarAliasEntidad(indice) {
  entidadAliasTemp.splice(indice, 1);
  renderizarAliasEntidad();
  actualizarJsonEntidadDesdeFormulario();
}

function renderizarAliasEntidad() {
  const cont = document.getElementById("mm-ent-alias-list");
  if (!cont) return;
  cont.innerHTML = entidadAliasTemp.map((alias, i) =>
    `<span class="chip">${escaparHtml(alias)} <button type="button" onclick="quitarAliasEntidad(${i})">×</button></span>`
  ).join("");
}

function aplicarEntidadEnFormulario(objeto) {
  entidadJsonBase = objeto;
  entidadAliasTemp = [...objeto.alias];
  entidadRedesTemp = Array.isArray(objeto.redes) ? objeto.redes.map(r => ({red:r.red || "", url:r.url || ""})) : (objeto.redes && typeof objeto.redes === "object" ? Object.entries(objeto.redes).map(([red,url]) => ({red,url:String(url)})) : []);
  document.getElementById("mm-ent-codigo").value = objeto.codigo;
  document.getElementById("mm-ent-nombre").value = objeto.nombre;
  document.getElementById("mm-ent-activo").checked = objeto.activo;
  const selPais = document.getElementById("mm-ent-pais");
  if (![...selPais.options].some(o => o.value === objeto.pais)) {
    const opt = document.createElement("option");
    opt.value = objeto.pais;
    opt.textContent = `${objeto.pais} (no catalogado)`;
    selPais.appendChild(opt);
  }
  selPais.value = objeto.pais;
  entidadTiposDisponibles = [...new Set([
    ...(maestros.TIPOS_ENTIDADES || []).map(t => typeof t === "string" ? t : t.nombre || t.codigo),
    ...entidadTiposDisponibles,
    ...objeto.tipos
  ])];
  const tiposCont = document.getElementById("mm-ent-tipos");
  tiposCont.innerHTML = entidadTiposDisponibles.map(tipo => `
    <label class="entity-type-option">
      <input type="checkbox" class="mm-ent-tipo" value="${escaparHtml(tipo)}"
        ${objeto.tipos.includes(tipo) ? "checked" : ""}
        onchange="actualizarJsonEntidadDesdeFormulario()" />
      ${escaparHtml(tipo)}
    </label>
  `).join("");
  renderizarAliasEntidad();
  renderizarRedesEntidad();
  document.getElementById("mm-json-entidad").value = JSON.stringify(objeto, null, 2);
}

function validarAplicarJsonEntidad() {
  const fb = document.getElementById("modal-maestro-feedback");
  try {
    const objeto = validarJsonEntidadActual();
    aplicarEntidadEnFormulario(objeto);
    fb.className = "alert-box alert-ok";
    fb.textContent = `✓ JSON válido: ${objeto.codigo} — ${objeto.nombre}. Formulario sincronizado; ya puedes guardarlo en GitHub.`;
    fb.classList.remove("hidden");
  } catch (e) {
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ ${e.message}`;
    fb.classList.remove("hidden");
  }
}


let catalogoJsonBase = null;
let catalogoTipoEditor = "";
let catalogoPaisesTemp = [];

function prepararEditorCatalogo(tipo, inicial) {
  catalogoTipoEditor = tipo;
  catalogoJsonBase = inicial;
  const esFranquicia = tipo === "franquicia";
  const multimedia = inicial.multimedia && typeof inicial.multimedia === "object" ? inicial.multimedia : {};
  catalogoPaisesTemp = [...new Set((Array.isArray(inicial.pais) ? inicial.pais : [inicial.pais]).filter(x => typeof x === "string" && x.trim()).map(x => x.trim().toUpperCase()))];
  const opcionesPaises = (maestros.PAISES || []).map(p => {
    const cod = typeof p === "string" ? p : p.codigo;
    const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
    return `<option value="${escaparHtml(cod)}">${escaparHtml(nom)}</option>`;
  }).join("");
  const paisesLegacy = catalogoPaisesTemp.filter(c => !(maestros.PAISES || []).some(p => (typeof p === "string" ? p : p.codigo) === c));
  const titulo = esFranquicia ? "franquicia" : "universo";
  const campos = document.getElementById("modal-maestro-campos");
  campos.classList.remove("form-grid");
  campos.classList.add("catalog-editor-grid");
  campos.innerHTML = `
    <section class="entity-editor-panel">
      <h4>Datos de la ${titulo}</h4>
      <div class="form-grid">
        <div class="form-group"><label>Código</label><input id="mm-cat-codigo" value="${escaparHtml(inicial.codigo || "")}" readonly /></div>
        <div class="form-group full">
          <label>País(es) <small>(opcional para universos)</small></label>
          <div class="entity-alias-add">
            <select id="mm-cat-pais-select">
              <option value="">-- Seleccionar país --</option>
              ${opcionesPaises}
            </select>
            <button type="button" class="btn btn-sm" onclick="agregarPaisCatalogo()">Añadir</button>
          </div>
          <div id="mm-cat-paises-list" class="chips-wrap"></div>
          ${paisesLegacy.length ? `<small>Países no catalogados conservados: ${escaparHtml(paisesLegacy.join(", "))}</small>` : ""}
        </div>
        <div class="form-group full"><label>Nombre *</label><input id="mm-cat-nombre" value="${escaparHtml(inicial.nombre || "")}" oninput="actualizarJsonCatalogoDesdeFormulario()" /></div>
        ${esFranquicia ? `<div class="form-group full"><label>URL de portada</label><input id="mm-cat-portada" value="${escaparHtml(multimedia.portada || "")}" placeholder="https://..." oninput="actualizarJsonCatalogoDesdeFormulario()" /></div>` : ""}
        <div class="form-group full"><label>Descripción</label><textarea id="mm-cat-descripcion" rows="5" oninput="actualizarJsonCatalogoDesdeFormulario()">${escaparHtml(inicial.descripcion || "")}</textarea></div>
        <div class="form-group full"><label class="entity-active-option"><input type="checkbox" id="mm-cat-activo" ${inicial.activo !== false ? "checked" : ""} onchange="actualizarJsonCatalogoDesdeFormulario()" /> Activo</label></div>
      </div>
    </section>
    <section class="entity-editor-panel entity-json-panel">
      <h4>JSON de la ${titulo}</h4>
      <textarea id="mm-json-catalogo" rows="16" spellcheck="false" oninput="marcarJsonCatalogoPendiente()">${escaparHtml(JSON.stringify(inicial, null, 2))}</textarea>
      <div class="entity-json-actions"><small>Los cambios del formulario se reflejan aquí. Para aplicar cambios escritos en el JSON, pulsa Validar / Aplicar.</small><button type="button" class="btn btn-sm" onclick="validarAplicarJsonCatalogo()">✓ Validar / Aplicar JSON</button></div>
    </section>`;
  renderizarPaisesCatalogo();
}

function agregarPaisCatalogo() {
  const sel=document.getElementById("mm-cat-pais-select");
  const codigo=sel?.value || "";
  if(codigo && !catalogoPaisesTemp.includes(codigo)) catalogoPaisesTemp.push(codigo);
  if(sel) sel.value="";
  renderizarPaisesCatalogo();
  actualizarJsonCatalogoDesdeFormulario();
}
function quitarPaisCatalogo(indice) {
  catalogoPaisesTemp.splice(indice,1);
  renderizarPaisesCatalogo();
  actualizarJsonCatalogoDesdeFormulario();
}
function renderizarPaisesCatalogo() {
  const cont=document.getElementById("mm-cat-paises-list");
  if(!cont)return;
  cont.innerHTML=catalogoPaisesTemp.map((codigo,i)=>{
    const p=(maestros.PAISES||[]).find(x=>(typeof x==="string"?x:x.codigo)===codigo);
    const nombre=p?(typeof p==="string"?p:`${p.bandera||""} ${p.nombre} (${codigo})`.trim()):`${codigo} (no catalogado)`;
    return `<span class="chip">${escaparHtml(nombre)} <button type="button" onclick="quitarPaisCatalogo(${i})">×</button></span>`;
  }).join("");
}
function actualizarJsonCatalogoDesdeFormulario() {
  const campo=document.getElementById("mm-json-catalogo"); if(!campo)return;
  const esFranquicia=catalogoTipoEditor==="franquicia";
  const paises=[...catalogoPaisesTemp];
  const objeto={...(catalogoJsonBase||{}),codigo:document.getElementById("mm-cat-codigo").value.trim().toUpperCase(),nombre:document.getElementById("mm-cat-nombre").value.trim(),descripcion:document.getElementById("mm-cat-descripcion").value,activo:document.getElementById("mm-cat-activo").checked};
  if(esFranquicia){
    objeto.pais=Array.isArray(catalogoJsonBase?.pais)||paises.length>1?paises:(paises[0]||"");
    objeto.multimedia={...(catalogoJsonBase?.multimedia||{}),portada:document.getElementById("mm-cat-portada").value.trim()};
  } else if(paises.length){
    objeto.pais=Array.isArray(catalogoJsonBase?.pais)||paises.length>1?paises:(paises[0]||"");
  } else {
    delete objeto.pais;
  }
  campo.value=JSON.stringify(objeto,null,2);
}
function marcarJsonCatalogoPendiente(){document.getElementById("modal-maestro-feedback").classList.add("hidden")}
function validarJsonCatalogoActual(){
  const campo=document.getElementById("mm-json-catalogo");if(!campo)throw new Error("No se encontró el editor JSON.");
  let o;try{o=JSON.parse(campo.value)}catch(e){throw new Error("JSON no válido: "+e.message)}
  if(!o||typeof o!=="object"||Array.isArray(o))throw new Error("El contenido debe ser un único objeto JSON.");
  const fr=catalogoTipoEditor==="franquicia",tipo=fr?"FRANQUICIAS":"UNIVERSOS",pref=fr?"FR":"UN";
  o.codigo=String(o.codigo||"").trim().toUpperCase();o.nombre=String(o.nombre||"").trim();
  if(!(new RegExp("^"+pref+"\\d{6}$")).test(o.codigo))throw new Error("El código debe tener el formato "+pref+"000000.");
  if(!o.nombre)throw new Error("El nombre es obligatorio.");
  if(codigoEdicionMaestro&&o.codigo!==codigoEdicionMaestro)throw new Error("No puedes cambiar el código al editar.");
  if((maestros[tipo]||[]).some(x=>String(x.codigo||"").toUpperCase()===o.codigo&&o.codigo!==codigoEdicionMaestro))throw new Error("Ya existe el código "+o.codigo+".");
  if(fr){if(o.pais===undefined)o.pais="";if(typeof o.pais!=="string"&&!(Array.isArray(o.pais)&&o.pais.every(x=>typeof x==="string")))throw new Error("pais debe ser un código o una lista de códigos.");}
  else if(o.pais!==undefined&&typeof o.pais!=="string"&&!(Array.isArray(o.pais)&&o.pais.every(x=>typeof x==="string")))throw new Error("El pais heredado debe ser un código o una lista de códigos.");
  if(o.descripcion===undefined)o.descripcion="";if(typeof o.descripcion!=="string")throw new Error("descripcion debe ser un texto.");
  if(o.activo===undefined)o.activo=true;if(typeof o.activo!=="boolean")throw new Error("activo debe ser true o false.");
  if(fr){if(o.multimedia==null)o.multimedia={};if(typeof o.multimedia!=="object"||Array.isArray(o.multimedia))throw new Error("multimedia debe ser un objeto.");if(o.multimedia.portada===undefined)o.multimedia.portada="";if(typeof o.multimedia.portada!=="string")throw new Error("multimedia.portada debe ser un texto.");}
  return o;
}
function aplicarJsonCatalogoEnFormulario(o){
  catalogoJsonBase=o;catalogoPaisesTemp=[...new Set((Array.isArray(o.pais)?o.pais:[o.pais]).filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim().toUpperCase()))];document.getElementById("mm-cat-codigo").value=o.codigo;document.getElementById("mm-cat-nombre").value=o.nombre;document.getElementById("mm-cat-descripcion").value=o.descripcion;document.getElementById("mm-cat-activo").checked=o.activo;renderizarPaisesCatalogo();
  if(catalogoTipoEditor==="franquicia")document.getElementById("mm-cat-portada").value=o.multimedia.portada;
  document.getElementById("mm-json-catalogo").value=JSON.stringify(o,null,2);
}
function validarAplicarJsonCatalogo(){
  const fb=document.getElementById("modal-maestro-feedback");
  try{const o=validarJsonCatalogoActual();aplicarJsonCatalogoEnFormulario(o);fb.className="alert-box alert-ok";fb.textContent="✓ JSON válido: "+o.codigo+" — "+o.nombre+". Formulario sincronizado; ya puedes guardarlo en GitHub."}
  catch(e){fb.className="alert-box alert-err";fb.textContent="❌ "+e.message}
  fb.classList.remove("hidden");
}

function validarJsonFranquiciaActual() {
  const campo = document.getElementById("mm-json-franquicia");
  if (!campo) throw new Error("No se encontró el editor JSON de franquicias.");

  let objeto;
  try {
    objeto = JSON.parse(campo.value);
  } catch (e) {
    throw new Error(`JSON no válido: ${e.message}`);
  }

  if (!objeto || typeof objeto !== "object" || Array.isArray(objeto)) {
    throw new Error("El contenido debe ser un único objeto JSON de franquicia.");
  }

  objeto.codigo = String(objeto.codigo || "").trim().toUpperCase();
  objeto.nombre = String(objeto.nombre || "").trim();

  if (!/^FR\d{6}$/.test(objeto.codigo)) {
    throw new Error("El código debe tener el formato FR000000.");
  }
  if (!objeto.nombre) {
    throw new Error("El campo nombre es obligatorio.");
  }
  if (codigoEdicionMaestro && objeto.codigo !== codigoEdicionMaestro) {
    throw new Error(`No puedes cambiar el código de ${codigoEdicionMaestro} al editar la franquicia.`);
  }

  const duplicado = (maestros.FRANQUICIAS || []).some(f =>
    String(f.codigo || "").toUpperCase() === objeto.codigo &&
    objeto.codigo !== codigoEdicionMaestro
  );
  if (duplicado) {
    throw new Error(`Ya existe una franquicia con el código ${objeto.codigo}.`);
  }

  if (objeto.pais !== undefined &&
      typeof objeto.pais !== "string" &&
      !(Array.isArray(objeto.pais) && objeto.pais.every(p => typeof p === "string"))) {
    throw new Error("El campo pais debe ser un código o una lista de códigos.");
  }
  if (objeto.pais === undefined) objeto.pais = "";

  if (objeto.multimedia === undefined || objeto.multimedia === null) objeto.multimedia = {};
  if (typeof objeto.multimedia !== "object" || Array.isArray(objeto.multimedia)) {
    throw new Error("El campo multimedia debe ser un objeto.");
  }
  if (objeto.multimedia.portada === undefined) objeto.multimedia.portada = "";
  if (typeof objeto.multimedia.portada !== "string") {
    throw new Error("multimedia.portada debe ser un texto (URL o cadena vacía).");
  }

  if (objeto.descripcion === undefined) objeto.descripcion = "";
  if (typeof objeto.descripcion !== "string") {
    throw new Error("El campo descripcion debe ser un texto.");
  }
  if (objeto.activo === undefined) objeto.activo = true;
  if (typeof objeto.activo !== "boolean") {
    throw new Error("El campo activo debe ser true o false.");
  }

  return objeto;
}

function validarAplicarJsonFranquicia() {
  const fb = document.getElementById("modal-maestro-feedback");
  try {
    franquiciaJsonValidado = validarJsonFranquiciaActual();
    document.getElementById("mm-json-franquicia").value =
      JSON.stringify(franquiciaJsonValidado, null, 2);
    fb.className = "alert-box alert-ok";
    fb.textContent = `✓ JSON válido: ${franquiciaJsonValidado.codigo} — ${franquiciaJsonValidado.nombre}. Ya puedes guardarlo en GitHub.`;
    fb.classList.remove("hidden");
  } catch (e) {
    franquiciaJsonValidado = null;
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ ${e.message}`;
    fb.classList.remove("hidden");
  }
}

function validarJsonUniversoActual() {
  const campo = document.getElementById("mm-json-universo");
  if (!campo) throw new Error("No se encontró el editor JSON de universos.");

  let objeto;
  try {
    objeto = JSON.parse(campo.value);
  } catch (e) {
    throw new Error(`JSON no válido: ${e.message}`);
  }

  if (!objeto || typeof objeto !== "object" || Array.isArray(objeto)) {
    throw new Error("El contenido debe ser un único objeto JSON de universo.");
  }

  objeto.codigo = String(objeto.codigo || "").trim().toUpperCase();
  objeto.nombre = String(objeto.nombre || "").trim();

  if (!/^UN\d{6}$/.test(objeto.codigo)) {
    throw new Error("El código debe tener el formato UN000000.");
  }
  if (!objeto.nombre) throw new Error("El campo nombre es obligatorio.");
  if (codigoEdicionMaestro && objeto.codigo !== codigoEdicionMaestro) {
    throw new Error(`No puedes cambiar el código de ${codigoEdicionMaestro} al editar el universo.`);
  }

  const duplicado = (maestros.UNIVERSOS || []).some(u =>
    String(u.codigo || "").toUpperCase() === objeto.codigo &&
    objeto.codigo !== codigoEdicionMaestro
  );
  if (duplicado) throw new Error(`Ya existe un universo con el código ${objeto.codigo}.`);

  if (objeto.pais !== undefined &&
      typeof objeto.pais !== "string" &&
      !(Array.isArray(objeto.pais) && objeto.pais.every(p => typeof p === "string"))) {
    throw new Error("El campo pais debe ser un código o una lista de códigos.");
  }
  if (objeto.pais === undefined) objeto.pais = "";

  if (objeto.descripcion === undefined) objeto.descripcion = "";
  if (typeof objeto.descripcion !== "string") {
    throw new Error("El campo descripcion debe ser un texto.");
  }
  if (objeto.activo === undefined) objeto.activo = true;
  if (typeof objeto.activo !== "boolean") {
    throw new Error("El campo activo debe ser true o false.");
  }

  return objeto;
}

function validarAplicarJsonUniverso() {
  const fb = document.getElementById("modal-maestro-feedback");
  try {
    const objeto = validarJsonUniversoActual();
    document.getElementById("mm-json-universo").value =
      JSON.stringify(objeto, null, 2);
    fb.className = "alert-box alert-ok";
    fb.textContent = `✓ JSON válido: ${objeto.codigo} — ${objeto.nombre}. Ya puedes guardarlo en GitHub.`;
    fb.classList.remove("hidden");
  } catch (e) {
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ ${e.message}`;
    fb.classList.remove("hidden");
  }
}

function agregarChipModalMaestro(grupo) {
  if (grupo === "pais") {
    const val = document.getElementById("mm-sel-pais").value;
    if (val && !paisesMaestroTemp.includes(val)) paisesMaestroTemp.push(val);
    document.getElementById("mm-sel-pais").value = "";
  } else if (grupo === "profesion") {
    const val = document.getElementById("mm-sel-profesion").value;
    if (val && !profesionesMaestroTemp.includes(val)) profesionesMaestroTemp.push(val);
  } else if (grupo === "alias") {
    const inp = document.getElementById("mm-in-alias");
    const val = inp.value.trim();
    if (val && !aliasMaestroTemp.includes(val)) aliasMaestroTemp.push(val);
    inp.value = "";
  }
  renderizarChipsModalMaestro();
}

function quitarChipModalMaestro(grupo, idx) {
  if (grupo === "pais") paisesMaestroTemp.splice(idx, 1);
  else if (grupo === "profesion") profesionesMaestroTemp.splice(idx, 1);
  else if (grupo === "alias") aliasMaestroTemp.splice(idx, 1);
  renderizarChipsModalMaestro();
}

function renderizarChipsModalMaestro() {
  const cPais = document.getElementById("mm-chips-pais");
  const cProf = document.getElementById("mm-chips-profesion");
  const cAlias = document.getElementById("mm-chips-alias");
  if (!cPais) return;

  cPais.innerHTML = paisesMaestroTemp.map((c, i) => {
    const pObj = (maestros.PAISES || []).find(p => typeof p === "object" && p.codigo === c);
    const lbl = pObj ? `${pObj.bandera || ""} ${pObj.nombre} (${c})` : c;
    return `<span class="chip">${escaparHtml(lbl)} <button type="button" onclick="quitarChipModalMaestro('pais', ${i})">×</button></span>`;
  }).join("");

  cProf.innerHTML = profesionesMaestroTemp.map((pr, i) =>
    `<span class="chip">${escaparHtml(pr)} <button type="button" onclick="quitarChipModalMaestro('profesion', ${i})">×</button></span>`
  ).join("");

  cAlias.innerHTML = aliasMaestroTemp.map((al, i) =>
    `<span class="chip">${escaparHtml(al)} <button type="button" onclick="quitarChipModalMaestro('alias', ${i})">×</button></span>`
  ).join("");
}

function cerrarModalMaestro() {
  const btnGuardar = obtenerBotonGuardarModalMaestro();
  if (btnGuardar && btnGuardar.disabled) return;
  codigoEdicionMaestro = null;
  document.getElementById("modal-maestro").classList.remove("open");
}

function upsertEnArrayMaestro(arr, nuevoObj, codigoObjetivo) {
  if (codigoObjetivo) {
    const idx = arr.findIndex(item => String(item.codigo || "").toUpperCase() === codigoObjetivo);
    if (idx >= 0) {
      arr[idx] = nuevoObj;
      return "actualizado";
    }
  }
  arr.push(nuevoObj);
  return "creado";
}

async function guardarNuevoRegistroMaestro() {
  const token = obtenerToken();
  const fb = document.getElementById("modal-maestro-feedback");
  if (!token) {
    fb.className = "alert-box alert-err";
    fb.textContent = "Conecta primero tu token de GitHub arriba a la derecha.";
    fb.classList.remove("hidden");
    return;
  }

  let franquiciaDesdeJson = null;
  let universoDesdeJson = null;
  let entidadDesdeJson = null;
  let shipDesdeJson = null;
  let personaDesdeJson = null;
  if (tipoMaestroModal === "PERSONAS") {
    try { personaDesdeJson = validarJsonPersonaActual(); } catch(e) { fb.className="alert-box alert-err"; fb.textContent="❌ "+e.message; fb.classList.remove("hidden"); return; }
  } else if (tipoMaestroModal === "SHIPS") {
    try { shipDesdeJson = validarJsonShipActual(); } catch(e) { fb.className="alert-box alert-err"; fb.textContent="❌ "+e.message; fb.classList.remove("hidden"); return; }
  } else if (tipoMaestroModal === "ENTIDADES") {
    try {
      entidadDesdeJson = validarJsonEntidadActual();
    } catch (e) {
      fb.className = "alert-box alert-err";
      fb.textContent = `❌ ${e.message}`;
      fb.classList.remove("hidden");
      return;
    }
  } else if (tipoMaestroModal === "FRANQUICIAS") {
    try {
      franquiciaDesdeJson = validarJsonCatalogoActual();
    } catch (e) {
      fb.className = "alert-box alert-err";
      fb.textContent = `❌ ${e.message}`;
      fb.classList.remove("hidden");
      return;
    }
  } else if (tipoMaestroModal === "UNIVERSOS") {
    try {
      universoDesdeJson = validarJsonCatalogoActual();
    } catch (e) {
      fb.className = "alert-box alert-err";
      fb.textContent = `❌ ${e.message}`;
      fb.classList.remove("hidden");
      return;
    }
  }

  const cod = personaDesdeJson
    ? personaDesdeJson.codigo
    : shipDesdeJson
    ? shipDesdeJson.codigo
    : entidadDesdeJson
    ? entidadDesdeJson.codigo
    : franquiciaDesdeJson
      ? franquiciaDesdeJson.codigo
      : universoDesdeJson
      ? universoDesdeJson.codigo
      : document.getElementById("mm-codigo").value.trim().toUpperCase();
  const nombre = personaDesdeJson
    ? personaDesdeJson.nombre
    : shipDesdeJson
    ? shipDesdeJson.nombre
    : entidadDesdeJson
    ? entidadDesdeJson.nombre
    : franquiciaDesdeJson
      ? franquiciaDesdeJson.nombre
      : universoDesdeJson
      ? universoDesdeJson.nombre
      : document.getElementById("mm-nombre").value.trim();

  if (!cod || !nombre) {
    fb.className = "alert-box alert-err";
    fb.textContent = "Código y Nombre son obligatorios.";
    fb.classList.remove("hidden");
    return;
  }

  const esEdicion = Boolean(codigoEdicionMaestro);
  const existentePrevio = esEdicion
    ? (maestros[tipoMaestroModal] || []).find(x => String(x.codigo || "").toUpperCase() === codigoEdicionMaestro)
    : null;

  let nuevoObj;

  if (tipoMaestroModal === "SHIPS") {
    nuevoObj = shipDesdeJson;
  } else if (tipoMaestroModal === "ENTIDADES") {
    nuevoObj = entidadDesdeJson;
  } else if (tipoMaestroModal === "FRANQUICIAS") {
    nuevoObj = franquiciaDesdeJson;
  } else if (tipoMaestroModal === "UNIVERSOS") {
    nuevoObj = universoDesdeJson;
  } else if (tipoMaestroModal === "PERSONAS") {
    nuevoObj = personaDesdeJson;
  } else {
    const artistico = document.getElementById("mm-artistico").value.trim();
    const nativo = document.getElementById("mm-nativo").value.trim();
    const paisRaw = document.getElementById("mm-pais").value.trim().toUpperCase();
    const paisArr = paisRaw
      ? paisRaw.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    nuevoObj = {
      ...(existentePrevio || {}),
      codigo: cod,
      nombre,
      ...(artistico ? { nombreArtistico: artistico } : {}),
      ...(nativo ? { nombreOriginal: nativo } : {}),
      ...(paisArr.length > 0 ? { pais: paisArr } : {}),
      activo: existentePrevio && typeof existentePrevio.activo === "boolean" ? existentePrevio.activo : true
    };

    if (!artistico) delete nuevoObj.nombreArtistico;
    if (!nativo) delete nuevoObj.nombreOriginal;
    if (paisArr.length === 0) delete nuevoObj.pais;
  }

  const ruta = `datos/${tipoMaestroModal}.json`;
  const urlApi = `${API_BASE}/${ruta}`;

  fb.className = "alert-box alert-info";
  fb.textContent = `⏳ ${esEdicion ? "Actualizando" : "Guardando"} en ${ruta}...`;
  fb.classList.remove("hidden");

  const btnGuardar = obtenerBotonGuardarModalMaestro();
  const botonesCerrar = obtenerBotonesCerrarModalMaestro(btnGuardar);
  const textoOriginalBtn = btnGuardar ? btnGuardar.textContent : "";

  if (btnGuardar) {
    btnGuardar.disabled = true;
    btnGuardar.textContent = "⏳ Guardando...";
  }
  botonesCerrar.forEach(btn => {
    btn.disabled = true;
  });

  try {
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!getRes.ok) {
      throw new Error(await formatearErrorGitHub(getRes, `Leyendo ${ruta}`));
    }
    const info = await getRes.json();
    const rawJson = JSON.parse(decodeBase64Unicode(info.content));

    if (Array.isArray(rawJson)) {
      upsertEnArrayMaestro(rawJson, nuevoObj, codigoEdicionMaestro);
    } else if (rawJson && typeof rawJson === "object") {
      const claveArr = Object.keys(rawJson).find(k => Array.isArray(rawJson[k]));
      if (claveArr) upsertEnArrayMaestro(rawJson[claveArr], nuevoObj, codigoEdicionMaestro);
      else throw new Error("Formato de maestro no reconocido");
    } else {
      throw new Error("Formato de maestro no reconocido");
    }

    const mensajeCommit = esEdicion
      ? `✏️ Editar ${cod} (${nombre}) en ${tipoMaestroModal}`
      : `✨ Añadir ${cod} (${nombre}) en ${tipoMaestroModal}`;

    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: mensajeCommit,
        content: encodeBase64Unicode(JSON.stringify(rawJson, null, 2) + "\n"),
        sha: info.sha,
        branch: GITHUB_BRANCH
      })
    });

    if (!putRes.ok) {
      throw new Error(await formatearErrorGitHub(putRes, `Guardando ${ruta}`));
    }

    upsertEnArrayMaestro(maestros[tipoMaestroModal], nuevoObj, codigoEdicionMaestro);
    poblarSelectsMaestros();
    renderizarTablaMaestro();

    if (tipoMaestroModal === "PERSONAS" && typeof seleccionarPersonaBuscador === "function") {
      seleccionarPersonaBuscador(cod, nuevoObj.nombreArtistico || nuevoObj.nombre);
    }
    if (typeof dramaActual === "object" && dramaActual && typeof renderizarListasEditor === "function") {
      renderizarListasEditor();
    }

    fb.className = "alert-box alert-ok";
    fb.textContent = `✅ ${esEdicion ? "Actualizado" : "Guardado"} en ${ruta}. Recuerda lanzar el workflow de auditoría si deseas recalcular pendientes.json.`;
    fb.classList.remove("hidden");

    setTimeout(() => {
      if (document.getElementById("modal-maestro")?.classList.contains("open")) {
        cerrarModalMaestro();
      }
    }, 650);
  } catch (e) {
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ Error: ${e.message}`;
  } finally {
    if (btnGuardar) {
      btnGuardar.disabled = false;
      if (textoOriginalBtn) btnGuardar.textContent = textoOriginalBtn;
    }
    botonesCerrar.forEach(btn => {
      btn.disabled = false;
    });
  }
}

function obtenerBotonGuardarModalMaestro() {
  return (
    document.getElementById("btn-guardar-modal-maestro") ||
    document.querySelector("#modal-maestro button.btn-ok") ||
    document.querySelector("#modal-maestro .modal-card button:last-child")
  );
}

function obtenerBotonesCerrarModalMaestro(btnGuardarExcluido = null) {
  const modal = document.getElementById("modal-maestro");
  if (!modal) return [];

  return [...modal.querySelectorAll("button")].filter(btn => {
    if (btn === btnGuardarExcluido) return false;
    const onclickAttr = String(btn.getAttribute("onclick") || "");
    const idAttr = String(btn.id || "").toLowerCase();
    const txt = String(btn.textContent || "").trim().toLowerCase();
    return (
      onclickAttr.includes("cerrarModalMaestro") ||
      idAttr.includes("cancel") ||
      idAttr.includes("cerrar") ||
      txt === "cancelar" ||
      txt === "cerrar" ||
      txt === "×"
    );
  });
}

async function formatearErrorGitHub(res, contexto = "") {
  let detalleApi = "";
  try {
    const data = await res.clone().json();
    if (data && data.message) detalleApi = ` (${data.message})`;
  } catch (_) {
    try {
      const txt = await res.clone().text();
      if (txt && txt.trim().length < 220) detalleApi = ` (${txt.trim()})`;
    } catch (_) {}
  }

  const prefijo = contexto ? `${contexto}: ` : "";

  if (res.status === 401) {
    return `${prefijo}Token de GitHub no válido o caducado (HTTP 401)${detalleApi}. Revisa y vuelve a conectar tu token arriba a la derecha.`;
  }
  if (res.status === 403) {
    return `${prefijo}Acceso denegado o límite de peticiones alcanzado (HTTP 403)${detalleApi}. Verifica que el token tenga permiso de escritura (Contents: Read and write) en el repositorio.`;
  }
  if (res.status === 409) {
    return `${prefijo}Conflicto de versión en el archivo (HTTP 409)${detalleApi}. Otra edición o commit modificó el archivo mientras guardabas; recarga los datos y vuelve a intentarlo.`;
  }

  return `${prefijo}Error HTTP ${res.status}${detalleApi}`;
}
