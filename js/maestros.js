let tablaMaestroActual = "PERSONAS";
let tipoMaestroModal = "PERSONAS";
let codigoEdicionMaestro = null; // null = crear nuevo, string = código a editar
let aliasMaestroTemp = [];
let paisesMaestroTemp = [];
let profesionesMaestroTemp = [];

function seleccionarTablaMaestro(tipo) {
  tablaMaestroActual = tipo;
  ["PERSONAS", "ENTIDADES", "FRANQUICIAS", "SHIPS", "UNIVERSOS"].forEach(t => {
    document.getElementById(`m-tab-${t}`).classList.toggle("btn-primary", t === tipo);
  });
  renderizarTablaMaestro();
}

function renderizarTablaMaestro() {
  const thead = document.getElementById("maestro-thead");
  const tbody = document.getElementById("maestro-tbody");
  const filtro = normalizarTextoBusqueda(document.getElementById("maestro-filter-input").value);
  const lista = maestros[tablaMaestroActual] || [];

  const esPersonas = tablaMaestroActual === "PERSONAS";

  thead.innerHTML = `
    <tr>
      <th>Código</th>
      <th>Nombre / Artístico</th>
      <th>Original / Nativo</th>
      <th>País / Extra</th>
      ${esPersonas ? "<th>Acciones</th>" : ""}
    </tr>
  `;

  const filtrada = filtro
    ? lista.filter(x => JSON.stringify(x).toLowerCase().includes(filtro)).slice(0, 150)
    : lista.slice(0, 150);

  tbody.innerHTML = filtrada.map(item => {
    const cod = item.codigo || "";
    const accionesPersona = esPersonas
      ? `
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" onclick="editarPersonaMaestro('${escaparHtml(cod)}')">✏️ Editar</button>
          <button type="button" class="btn btn-sm"
                  style="background:var(--danger-bg); color:var(--danger); border-color:#fca5a5;"
                  onclick="eliminarPersonaMaestro('${escaparHtml(cod)}')">🗑️ Eliminar</button>
        </td>
      `
      : "";

    return `
      <tr>
        <td><strong>${escaparHtml(cod || "—")}</strong></td>
        <td>${escaparHtml(item.nombreArtistico || item.nombre || "—")}</td>
        <td>${escaparHtml(item.nombreOriginal || item.nombreNativo || "—")}</td>
        <td>${escaparHtml(Array.isArray(item.pais) ? item.pais.join(", ") : (item.pais || item.tipo || ""))}</td>
        ${accionesPersona}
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

function editarPersonaMaestro(codigo) {
  const codNorm = String(codigo || "").trim().toUpperCase();
  const persona = (maestros.PERSONAS || []).find(p => String(p.codigo || "").toUpperCase() === codNorm);
  if (!persona) {
    alert(`No se encontró la persona ${codNorm} en PERSONAS.json.`);
    return;
  }
  abrirModalMaestro("PERSONAS", "", persona);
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

async function eliminarPersonaMaestro(codigo) {
  const codNorm = String(codigo || "").trim().toUpperCase();
  if (!codNorm) return;

  const persona = (maestros.PERSONAS || []).find(p => String(p.codigo || "").toUpperCase() === codNorm);
  const nombreMostrar = persona ? (persona.nombreArtistico || persona.nombre || codNorm) : codNorm;

  const usosEnDramas = buscarUsoPersonaEnDramas(codNorm);
  const usosEnShips = buscarUsoPersonaEnShips(codNorm);

  if (usosEnDramas.length > 0 || usosEnShips.length > 0) {
    const bloques = [];

    if (usosEnDramas.length > 0) {
      const resumenDramas = usosEnDramas
        .slice(0, 8)
        .map(u => `• ${u.codigo} — ${u.titulo}`)
        .join("\n");
      const extraDramas = usosEnDramas.length > 8 ? `\n...y ${usosEnDramas.length - 8} ficha(s) más.` : "";
      bloques.push(`Dramas (${usosEnDramas.length}):\n${resumenDramas}${extraDramas}`);
    }

    if (usosEnShips.length > 0) {
      const resumenShips = usosEnShips
        .slice(0, 8)
        .map(s => `• ${s.codigo} — ${s.nombre}`)
        .join("\n");
      const extraShips = usosEnShips.length > 8 ? `\n...y ${usosEnShips.length - 8} ship(s) más.` : "";
      bloques.push(`Ships (${usosEnShips.length}):\n${resumenShips}${extraShips}`);
    }

    alert(
      `⚠️ No se puede eliminar a ${nombreMostrar} (${codNorm}).\n\n` +
      `Aparece referenciado en:\n\n${bloques.join("\n\n")}\n\n` +
      `Desvincula antes ese código PR antes de eliminarlo.`
    );
    return;
  }

  const token = obtenerToken();
  if (!token) {
    alert("Conecta primero tu Personal Access Token de GitHub arriba a la derecha.");
    return;
  }

  if (!confirm(`¿Eliminar definitivamente a "${nombreMostrar}" (${codNorm}) de datos/maestros/PERSONAS.json en GitHub?`)) {
    return;
  }

  const ruta = "datos/maestros/PERSONAS.json";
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
      if (!claveArr) throw new Error("Formato de PERSONAS.json no reconocido");
      const antes = rawJson[claveArr].length;
      rawJson[claveArr] = rawJson[claveArr].filter(x => String(x.codigo || "").toUpperCase() !== codNorm);
      eliminado = rawJson[claveArr].length < antes;
    } else {
      throw new Error("Formato de PERSONAS.json no reconocido");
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
        message: `🗑️ Eliminar ${codNorm} (${nombreMostrar}) de PERSONAS`,
        content: encodeBase64Unicode(JSON.stringify(rawJson, null, 2) + "\n"),
        sha: info.sha,
        branch: GITHUB_BRANCH
      })
    });

    if (!putRes.ok) throw new Error(`HTTP ${putRes.status} guardando ${ruta}`);

    maestros.PERSONAS = (maestros.PERSONAS || []).filter(x => String(x.codigo || "").toUpperCase() !== codNorm);
    poblarSelectsMaestros();
    renderizarTablaMaestro();

    if (typeof dramaActual === "object" && dramaActual && typeof renderizarListasEditor === "function") {
      renderizarListasEditor();
    }
  } catch (e) {
    alert(`❌ Error al eliminar ${codNorm}: ${e.message}`);
  }
}

function abrirModalMaestro(tipo, textoInicial = "", registroExistente = null) {
  tipoMaestroModal = tipo;
  const esEdicion = Boolean(registroExistente && registroExistente.codigo);
  codigoEdicionMaestro = esEdicion ? String(registroExistente.codigo).trim().toUpperCase() : null;

  const sigCod = esEdicion ? codigoEdicionMaestro : obtenerSiguienteCodigoMaestro(tipo);
  document.getElementById("modal-maestro-titulo").textContent = esEdicion
    ? `Editar en ${tipo} (${sigCod})`
    : `Nuevo registro en ${tipo}`;
  document.getElementById("modal-maestro-feedback").classList.add("hidden");

  if (tipo === "PERSONAS") {
    aliasMaestroTemp = esEdicion && Array.isArray(registroExistente.alias)
      ? [...registroExistente.alias]
      : [];
    paisesMaestroTemp = esEdicion && Array.isArray(registroExistente.pais)
      ? [...registroExistente.pais]
      : [];
    profesionesMaestroTemp = esEdicion && Array.isArray(registroExistente.profesion)
      ? [...registroExistente.profesion]
      : ["Actor"];

    const opcionesPais = (maestros.PAISES || []).map(p => {
      const cod = typeof p === "string" ? p : p.codigo;
      const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
      return `<option value="${escaparHtml(cod)}">${escaparHtml(nom)}</option>`;
    }).join("");

    const genVal = esEdicion ? (registroExistente.genero || "") : "M";
    const nomVal = esEdicion ? (registroExistente.nombre || "") : textoInicial;
    const artVal = esEdicion ? (registroExistente.nombreArtistico || "") : "";
    const natVal = esEdicion ? (registroExistente.nombreNativo || registroExistente.nombreOriginal || "") : "";
    const nacVal = esEdicion ? (registroExistente.nacimiento || "") : "";
    const actVal = esEdicion ? String(registroExistente.activo !== false) : "true";

    document.getElementById("modal-maestro-campos").innerHTML = `
      <div class="form-group">
        <label>Código *</label>
        <input type="text" id="mm-codigo" value="${escaparHtml(sigCod)}" ${esEdicion ? "readonly" : ""} />
      </div>
      <div class="form-group">
        <label>Género</label>
        <select id="mm-genero">
          <option value="M" ${genVal === "M" ? "selected" : ""}>Masculino (M)</option>
          <option value="F" ${genVal === "F" ? "selected" : ""}>Femenino (F)</option>
          <option value="NB" ${genVal === "NB" ? "selected" : ""}>No binario (NB)</option>
          <option value="" ${genVal === "" ? "selected" : ""}>No especificado</option>
        </select>
      </div>
      <div class="form-group full">
        <label>Nombre completo / real *</label>
        <input type="text" id="mm-nombre" value="${escaparHtml(nomVal)}" placeholder="Ej: Sakai Masato" />
      </div>
      <div class="form-group">
        <label>Nombre artístico (opcional)</label>
        <input type="text" id="mm-artistico" value="${escaparHtml(artVal)}" placeholder="Si difiere del nombre real" />
      </div>
      <div class="form-group">
        <label>Nombre nativo</label>
        <input type="text" id="mm-nativo" value="${escaparHtml(natVal)}" placeholder="Ej: 堺雅人" />
      </div>
      <div class="form-group">
        <label>Fecha de nacimiento</label>
        <input type="date" id="mm-nacimiento" value="${escaparHtml(nacVal)}" />
      </div>
      <div class="form-group">
        <label>Estado</label>
        <select id="mm-activo">
          <option value="true" ${actVal === "true" ? "selected" : ""}>Activo (true)</option>
          <option value="false" ${actVal === "false" ? "selected" : ""}>Inactivo (false)</option>
        </select>
      </div>
      <div class="form-group full">
        <label>País(es)</label>
        <div style="display:flex; gap:6px;">
          <select id="mm-sel-pais">
            <option value="">-- Seleccionar país --</option>
            ${opcionesPais}
          </select>
          <button type="button" class="btn btn-sm" onclick="agregarChipModalMaestro('pais')">+ Añadir</button>
        </div>
        <div id="mm-chips-pais" class="chips-wrap"></div>
      </div>
      <div class="form-group full">
        <label>Profesión(es)</label>
        <div style="display:flex; gap:6px;">
          <select id="mm-sel-profesion">
            <option value="Actor">Actor</option>
            <option value="Director">Director</option>
            <option value="Guionista">Guionista</option>
            <option value="Productor">Productor</option>
            <option value="Cantante">Cantante</option>
            <option value="Autor Original">Autor Original</option>
          </select>
          <button type="button" class="btn btn-sm" onclick="agregarChipModalMaestro('profesion')">+ Añadir</button>
        </div>
        <div id="mm-chips-profesion" class="chips-wrap"></div>
      </div>
      <div class="form-group full">
        <label>Alias / Otros nombres</label>
        <div style="display:flex; gap:6px;">
          <input type="text" id="mm-in-alias" placeholder="Escribe un alias y pulsa Añadir..."
                 onkeydown="if(event.key==='Enter'){event.preventDefault(); agregarChipModalMaestro('alias');}" />
          <button type="button" class="btn btn-sm" onclick="agregarChipModalMaestro('alias')">+ Añadir</button>
        </div>
        <div id="mm-chips-alias" class="chips-wrap"></div>
      </div>
    `;
    renderizarChipsModalMaestro();
  } else {
    aliasMaestroTemp = [];
    paisesMaestroTemp = [];
    profesionesMaestroTemp = [];

    document.getElementById("modal-maestro-campos").innerHTML = `
      <div class="form-group">
        <label>Código *</label>
        <input type="text" id="mm-codigo" value="${escaparHtml(sigCod)}" />
      </div>
      <div class="form-group">
        <label>País (código ISO, ej: TH, JP, KR)</label>
        <input type="text" id="mm-pais" placeholder="JP" />
      </div>
      <div class="form-group full">
        <label>Nombre completo / principal *</label>
        <input type="text" id="mm-nombre" value="${escaparHtml(textoInicial)}" />
      </div>
      <div class="form-group">
        <label>Nombre artístico / corto (opcional)</label>
        <input type="text" id="mm-artistico" />
      </div>
      <div class="form-group">
        <label>Nombre original / nativo</label>
        <input type="text" id="mm-nativo" />
      </div>
    `;
  }

  document.getElementById("modal-maestro").classList.add("open");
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

  const cod = document.getElementById("mm-codigo").value.trim().toUpperCase();
  const nombre = document.getElementById("mm-nombre").value.trim();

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

  if (tipoMaestroModal === "PERSONAS") {
    const artistico = document.getElementById("mm-artistico").value.trim();
    const nativo = document.getElementById("mm-nativo").value.trim();
    const genero = document.getElementById("mm-genero").value;
    const nacimiento = document.getElementById("mm-nacimiento").value;
    const activo = document.getElementById("mm-activo").value === "true";

    nuevoObj = {
      ...(existentePrevio || {}),
      codigo: cod,
      nombre,
      nombreArtistico: artistico || "",
      nombreNativo: nativo || "",
      alias: [...aliasMaestroTemp],
      genero: genero || "",
      nacimiento: nacimiento || "",
      pais: [...paisesMaestroTemp],
      profesion: profesionesMaestroTemp.length > 0 ? [...profesionesMaestroTemp] : ["Actor"],
      activo
    };

    if (!artistico) delete nuevoObj.nombreArtistico;
    if (!nativo) delete nuevoObj.nombreNativo;
    if (aliasMaestroTemp.length === 0) delete nuevoObj.alias;
    if (!genero) delete nuevoObj.genero;
    if (!nacimiento) delete nuevoObj.nacimiento;
  } else {
    const artistico = document.getElementById("mm-artistico").value.trim();
    const nativo = document.getElementById("mm-nativo").value.trim();
    const pais = document.getElementById("mm-pais").value.trim().toUpperCase();

    nuevoObj = {
      codigo: cod,
      nombre,
      ...(artistico ? { nombreArtistico: artistico } : {}),
      ...(nativo ? { nombreOriginal: nativo } : {}),
      ...(pais ? { pais: [pais] } : {}),
      activo: true
    };
  }

  const ruta = `datos/maestros/${tipoMaestroModal}.json`;
  const urlApi = `${API_BASE}/${ruta}`;

  fb.className = "alert-box alert-info";
  fb.textContent = `⏳ ${esEdicion ? "Actualizando" : "Guardando"} en ${ruta}...`;
  fb.classList.remove("hidden");

  try {
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!getRes.ok) throw new Error(`HTTP ${getRes.status} leyendo ${ruta}`);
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

    if (!putRes.ok) throw new Error(`HTTP ${putRes.status} guardando ${ruta}`);

    upsertEnArrayMaestro(maestros[tipoMaestroModal], nuevoObj, codigoEdicionMaestro);
    poblarSelectsMaestros();
    renderizarTablaMaestro();
    cerrarModalMaestro();

    if (tipoMaestroModal === "PERSONAS") {
      seleccionarPersonaBuscador(cod, nuevoObj.nombreArtistico || nuevoObj.nombre);
      if (typeof dramaActual === "object" && dramaActual && typeof renderizarListasEditor === "function") {
        renderizarListasEditor();
      }
    }
  } catch (e) {
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ Error: ${e.message}`;
  }
}
