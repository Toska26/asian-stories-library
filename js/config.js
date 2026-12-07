const GITHUB_OWNER = "Toska26";
const GITHUB_REPO = "asian-stories-library";
const GITHUB_BRANCH = "main";
const API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents`;
const RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}`;

const ETIQUETAS_CATEGORIAS = {
  fechasDesfasadas: "⏰ Fechas desfasadas",
  enEmision: "📡 En emisión",
  proximosYAnunciados: "🗓️ Próximos / Anunciados",
  especialesPorMigrar: "🔄 Especiales por migrar",
  repartoSinPR: "🎭 Reparto sin PR",
  sinPortada: "🖼️ Sin portada",
  sinSinopsis: "📝 Sin sinopsis",
  sinPersonas: "👤 Sin reparto",
  sinEntidades: "🏢 Sin entidades",
  codigosRotos: "🚨 Códigos rotos",
  erroresJson: "❌ Errores JSON",
  revisados: "🕓 Pte. revisión",
  noActivos: "⏸️ Dramas no activos"
};

const maestros = {
  PERSONAS: [],
  ENTIDADES: [],
  FRANQUICIAS: [],
  SHIPS: [],
  UNIVERSOS: [],
  PAISES: [],
  TIPOS: [],
  ESTADOS: [],
  TIPOS_RELACIONES: [],
  TIPOS_ENTIDADES: [],
  TIPOS_PROFESIONES: [],
  GENERO_PERSONA: [],
  REDES_SOCIALES: [],
  BIBLIOTECA: []
};
