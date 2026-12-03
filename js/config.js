const GITHUB_OWNER = "Toska26";
const GITHUB_REPO = "asian-stories-library";
const GITHUB_BRANCH = "main";
const API_BASE = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents`;
const RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}`;

const IDIOMAS_CATALOGO = [
  { codigo: "th", nombre: "Tailandés (th)" },
  { codigo: "ko", nombre: "Coreano (ko)" },
  { codigo: "ja", nombre: "Japonés (ja)" },
  { codigo: "zh", nombre: "Chino / Mandarín / Cantonés (zh)" },
  { codigo: "en", nombre: "Inglés (en)" },
  { codigo: "tl", nombre: "Tagalo / Filipino (tl)" },
  { codigo: "vi", nombre: "Vietnamita (vi)" },
  { codigo: "id", nombre: "Indonesio (id)" },
  { codigo: "ms", nombre: "Malayo (ms)" },
  { codigo: "es", nombre: "Español (es)" }
];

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
  revisados: "✅ Dramas revisados"
};

const maestros = {
  PERSONAS: [],
  ENTIDADES: [],
  FRANQUICIAS: [],
  SHIPS: [],
  UNIVERSOS: [],
  PAISES: [],
  TIPOS: [],
  TIPOS_RELACIONES: [],
  BIBLIOTECA: []
};
