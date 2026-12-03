function obtenerToken() {
  return localStorage.getItem("asl_github_token") || "";
}

function conectarToken() {
  const val = document.getElementById("github-token-input").value.trim();
  if (val) {
    localStorage.setItem("asl_github_token", val);
  } else {
    localStorage.removeItem("asl_github_token");
  }
  actualizarUIEstadoToken();
}

function actualizarUIEstadoToken() {
  const t = obtenerToken();
  const dot = document.getElementById("token-status-dot");
  const inp = document.getElementById("github-token-input");
  if (t) {
    dot.textContent = "🟢";
    dot.title = "Token guardado en este navegador";
    if (!inp.value) inp.value = t;
  } else {
    dot.textContent = "⚪";
    dot.title = "Sin token (solo lectura)";
  }
}

function encodeBase64Unicode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function decodeBase64Unicode(b64) {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function fetchJsonSinCache(rutaRelativa) {
  const token = obtenerToken();
  if (token) {
    try {
      const resApi = await fetch(`${API_BASE}/${rutaRelativa}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Accept": "application/vnd.github+json"
        }
      });
      if (resApi.ok) {
        const data = await resApi.json();
        if (data && data.content) {
          return JSON.parse(decodeBase64Unicode(data.content));
        }
      }
    } catch (_) {}
  }
  const resRaw = await fetch(`${RAW_BASE}/${rutaRelativa}?t=${Date.now()}`);
  if (!resRaw.ok) throw new Error(`HTTP ${resRaw.status} al leer ${rutaRelativa}`);
  return await resRaw.json();
}

function extraerArrayDeJson(raw, clavesPosibles = []) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    for (const k of clavesPosibles) {
      if (Array.isArray(raw[k])) return raw[k];
    }
    const primerArray = Object.values(raw).find(v => Array.isArray(v));
    if (primerArray) return primerArray;
  }
  return [];
}

async function obtenerListadoRealDramas() {
  const codigos = new Set();

  (maestros.BIBLIOTECA || []).forEach(d => {
    if (!d || typeof d !== "object") return;
    [d.codigo, d.id, d.archivo].forEach(val => {
      const m = String(val || "").trim().match(/(DR\d+)/i);
      if (m) codigos.add(m[1].toUpperCase());
    });
  });

  const token = obtenerToken();
  const headers = { "Accept": "application/vnd.github+json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  try {
    const rootRes = await fetch(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${GITHUB_BRANCH}?t=${Date.now()}`,
      { headers }
    );
    if (rootRes.ok) {
      const rootData = await rootRes.json();
      const nodoDatos = (rootData.tree || []).find(item => item.path === "datos" && item.type === "tree");
      if (nodoDatos && nodoDatos.sha) {
        const datosRes = await fetch(
          `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${nodoDatos.sha}?t=${Date.now()}`,
          { headers }
        );
        if (datosRes.ok) {
          const datosData = await datosRes.json();
          const nodoDramas = (datosData.tree || []).find(item => item.path === "dramas" && item.type === "tree");
          if (nodoDramas && nodoDramas.sha) {
            const dramasRes = await fetch(
              `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${nodoDramas.sha}?t=${Date.now()}`,
              { headers }
            );
            if (dramasRes.ok) {
              const dramasData = await dramasRes.json();
              (dramasData.tree || []).forEach(item => {
                const m = String(item.path || "").match(/^(DR\d+)\.json$/i);
                if (m) codigos.add(m[1].toUpperCase());
              });
            }
          }
        }
      }
    }
  } catch (e) {
    console.warn("Aviso al consultar árbol Git de dramas:", e);
  }

  return Array.from(codigos).sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ""), 10) || 0;
    const nb = parseInt(b.replace(/\D/g, ""), 10) || 0;
    return na - nb;
  });
}

async function obtenerSiguienteCodigoDramaLibre() {
  const codigos = await obtenerListadoRealDramas();
  const usados = new Set(
    codigos.map(c => parseInt(c.replace(/\D/g, ""), 10)).filter(n => !isNaN(n) && n > 0)
  );
  let siguiente = 1;
  while (usados.has(siguiente)) siguiente++;
  return `DR${String(siguiente).padStart(6, "0")}`;
}

async function regenerarBibliotecaEnGitHub() {
  const token = obtenerToken();
  if (!token) {
    alert("Conecta primero tu Personal Access Token de GitHub arriba a la derecha.");
    return;
  }
  if (!confirm("Se leerán todas las fichas de datos/dramas/ y se sobrescribirá datos/biblioteca.json en GitHub. ¿Continuar?")) {
    return;
  }

  const banner = document.getElementById("editor-status-banner");
  banner.className = "alert-box alert-info";
  banner.textContent = "⏳ Obteniendo listado completo de fichas en datos/dramas/...";

  try {
    const codigos = await obtenerListadoRealDramas();
    const todas = [];
    const LOTE = 40;

    for (let i = 0; i < codigos.length; i += LOTE) {
      const bloque = codigos.slice(i, i + LOTE);
      banner.textContent = `⏳ Indexando biblioteca.json: ${Math.min(i + bloque.length, codigos.length)} / ${codigos.length}...`;
      const fichas = await Promise.all(
        bloque.map(c => fetchJsonSinCache(`datos/dramas/${c}.json`).catch(() => null))
      );
      fichas.forEach(f => {
        if (f && f.codigo) todas.push(f);
      });
    }

    todas.sort((a, b) => a.codigo.localeCompare(b.codigo));
    const ruta = "datos/biblioteca.json";
    const urlApi = `${API_BASE}/${ruta}`;
    let sha = null;
    const getRes = await fetch(`${urlApi}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
    });
    if (getRes.ok) {
      const info = await getRes.json();
      sha = info.sha;
    }

    const contenido = JSON.stringify({ total: todas.length, dramas: todas }, null, 2) + "\n";
    const putRes = await fetch(urlApi, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `🔄 Regenerar biblioteca.json (${todas.length} fichas)`,
        content: encodeBase64Unicode(contenido),
        branch: GITHUB_BRANCH,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) throw new Error(`HTTP ${putRes.status}`);
    maestros.BIBLIOTECA = todas;
    banner.className = "alert-box alert-ok";
    banner.textContent = `✅ datos/biblioteca.json regenerado con ${todas.length} fichas.`;
  } catch (e) {
    banner.className = "alert-box alert-err";
    banner.textContent = `❌ Error regenerando biblioteca.json: ${e.message}`;
  }
}
async function fetchJsBibliotecaSinCache(rutaRelativa = "datos/biblioteca.js") {
  const token = typeof obtenerToken === "function" ? obtenerToken() : "";
  let codigoTexto = "";

  if (token) {
    try {
      const resApi = await fetch(`${API_BASE}/${rutaRelativa}?ref=${encodeURIComponent(GITHUB_BRANCH)}&t=${Date.now()}`, {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Accept": "application/vnd.github+json"
        }
      });
      if (resApi.ok) {
        const data = await resApi.json();
        if (data && data.content) {
          codigoTexto = decodeBase64Unicode(data.content);
        }
      }
    } catch (_) {}
  }

  if (!codigoTexto) {
    const resRaw = await fetch(`${RAW_BASE}/${rutaRelativa}?t=${Date.now()}`);
    if (!resRaw.ok) throw new Error(`HTTP ${resRaw.status} al leer ${rutaRelativa}`);
    codigoTexto = await resRaw.text();
  }

  // Ejecuta el script en un entorno aislado con su propio `window` para capturar la variable asignada
  const sandboxWindow = {};
  const fn = new Function("window", `${codigoTexto}\nreturn window;`);
  fn(sandboxWindow);

  // Busca el array de dramas dentro de las propiedades asignadas a `window`
  for (const [clave, valor] of Object.entries(sandboxWindow)) {
    if (Array.isArray(valor)) {
      return valor;
    }
    if (valor && typeof valor === "object") {
      const arrInterno = extraerArrayDeJson(valor, ["dramas", "items", "biblioteca"]);
      if (arrInterno.length > 0) return arrInterno;
    }
  }

  // Respaldo si el archivo asigna una variable global o devuelve un array directamente
  const fnGlobal = new Function(`${codigoTexto}\nreturn (typeof BIBLIOTECA !== "undefined" ? BIBLIOTECA : (typeof biblioteca !== "undefined" ? biblioteca : null));`);
  const resultadoGlobal = fnGlobal();
  if (Array.isArray(resultadoGlobal)) return resultadoGlobal;
  if (resultadoGlobal && typeof resultadoGlobal === "object") {
    return extraerArrayDeJson(resultadoGlobal, ["dramas", "items", "biblioteca"]);
  }

  throw new Error(`No se encontró un array de dramas válido dentro de ${rutaRelativa}`);
}
