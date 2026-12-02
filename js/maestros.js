let tablaMaestroActual = "PERSONAS";
let tipoMaestroModal = "PERSONAS";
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

  thead.innerHTML = `
    <tr>
      <th>Código</th>
      <th>Nombre / Artístico</th>
      <th>Original / Nativo</th>
      <th>País / Extra</th>
    </tr>
  `;

  const filtrada = filtro
    ? lista.filter(x => JSON.stringify(x).toLowerCase().includes(filtro)).slice(0, 150)
    : lista.slice(0, 150);

  tbody.innerHTML = filtrada.map(item => `
    <tr>
      <td><strong>${escaparHtml(item.codigo || "—")}</strong></td>
      <td>${escaparHtml(item.nombreArtistico || item.nombre || "—")}</td>
      <td>${escaparHtml(item.nombreOriginal || item.nombreNativo || "—")}</td>
      <td>${escaparHtml(Array.isArray(item.pais) ? item.pais.join(", ") : (item.pais || item.tipo || ""))}</td>
    </tr>
  `).join("");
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
  abrirModalMaestro(tipo, textoInicial);
}

function abrirModalMaestro(tipo, textoInicial = "") {
  tipoMaestroModal = tipo;
  const sigCod = obtenerSiguienteCodigoMaestro(tipo);
  document.getElementById("modal-maestro-titulo").textContent = `Nuevo registro en ${tipo}`;
  document.getElementById("modal-maestro-feedback").classList.add("hidden");

  aliasMaestroTemp = [];
  paisesMaestroTemp = [];
  profesionesMaestroTemp = tipo === "PERSONAS" ? ["Actor"] : [];

  const campos = document.getElementById("modal-maestro-campos");

  if (tipo === "PERSONAS") {
    const opcionesPais = (maestros.PAISES || []).map(p => {
      const cod = typeof p === "string" ? p : p.codigo;
      const nom = typeof p === "string" ? p : `${p.bandera || ""} ${p.nombre} (${p.codigo})`.trim();
      return `<option value="${escaparHtml(cod)}">${escaparHtml(nom)}</option>`;
    }).join("");

    campos.innerHTML = `
      <div class="form-group">
        <label>Código *</label>
        <input type="text" id="mm-codigo" value="${escaparHtml(sigCod)}" />
      </div>
      <div class="form-group">
        <label>Género</label>
        <select id="mm-genero">
          <option value="M">Masculino (M)</option>
          <option value="F">Femenino (F)</option>
          <option value="NB">No binario (NB)</option>
          <option value="">No especificado</option>
        </select>
      </div>
      <div class="form-group full">
        <label>Nombre completo / real *</label>
        <input type="text" id="mm-nombre" value="${escaparHtml(textoInicial)}" placeholder="Ej: Sakai Masato" />
      </div>
      <div class="form-group">
        <label>Nombre artístico (opcional)</label>
        <input type="text" id="mm-artistico" placeholder="Si difiere del nombre real" />
      </div>
      <div class="form-group">
        <label>Nombre nativo</label>
        <input type="text" id="mm-nativo" placeholder="Ej: 堺雅人" />
      </div>
      <div class="form-group">
        <label>Fecha de nacimiento</label>
        <input type="date" id="mm-nacimiento" />
      </div>
      <div class="form-group">
        <label>Estado</label>
        <select id="mm-activo">
          <option value="true">Activo (true)</option>
          <option value="false">Inactivo (false)</option>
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
    campos.innerHTML = `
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
  document.getElementById("modal-maestro").classList.remove("open");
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

  let nuevoObj;

  if (tipoMaestroModal === "PERSONAS") {
    const artistico = document.getElementById("mm-artistico").value.trim();
    const nativo = document.getElementById("mm-nativo").value.trim();
    const genero = document.getElementById("mm-genero").value;
    const nacimiento = document.getElementById("mm-nacimiento").value;
    const activo = document.getElementById("mm-activo").value === "true";

    nuevoObj = {
      codigo: cod,
      nombre,
      ...(artistico ? { nombreArtistico: artistico } : {}),
      ...(nativo ? { nombreNativo: nativo } : {}),
      ...(aliasMaestroTemp.length > 0 ? { alias: [...aliasMaestroTemp] } : {}),
      ...(genero ? { genero } : {}),
      ...(nacimiento ? { nacimiento } : {}),
      pais: [...paisesMaestroTemp],
      profesion: profesionesMaestroTemp.length > 0 ? [...profesionesMaestroTemp] : ["Actor"],
      activo
    };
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
  fb.textContent = `⏳ Guardando en ${ruta}...`;
  fb.classList.remove("hidden");

  try {
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (!getRes.ok) throw new Error(`HTTP ${getRes.status} leyendo ${ruta}`);
    const info = await getRes.json();
    const rawJson = JSON.parse(decodeBase64Unicode(info.content));

    if (Array.isArray(rawJson)) {
      rawJson.push(nuevoObj);
    } else {
      const claveArr = Object.keys(rawJson).find(k => Array.isArray(rawJson[k]));
      if (claveArr) rawJson[claveArr].push(nuevoObj);
      else throw new Error("Formato de maestro no reconocido");
    }

    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `✨ Añadir ${cod} (${nombre}) en ${tipoMaestroModal}`,
        content: encodeBase64Unicode(JSON.stringify(rawJson, null, 2) + "\n"),
        sha: info.sha,
        branch: GITHUB_BRANCH
      })
    });

    if (!putRes.ok) throw new Error(`HTTP ${putRes.status} guardando ${ruta}`);

    maestros[tipoMaestroModal].push(nuevoObj);
    poblarSelectsMaestros();
    renderizarTablaMaestro();
    cerrarModalMaestro();

    if (tipoMaestroModal === "PERSONAS") {
      seleccionarPersonaBuscador(cod, nuevoObj.nombreArtistico || nuevoObj.nombre);
    }
  } catch (e) {
    fb.className = "alert-box alert-err";
    fb.textContent = `❌ Error: ${e.message}`;
  }
}
