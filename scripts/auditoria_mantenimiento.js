/**
 * @file scripts/auditoria_mantenimiento.js
 * @description Genera informes estructurados en auditoria/ para mantenimiento diario,
 *              revisión de estados, migración de especiales y control de integridad.
 */

const fs = require('fs');
const path = require('path');

const rutaBase = path.join(__dirname, '..');
const carpetaDramas = path.join(rutaBase, 'datos', 'dramas');
const carpetaDatos = path.join(rutaBase, 'datos');
const carpetaAuditoria = path.join(rutaBase, 'auditoria');

if (!fs.existsSync(carpetaDramas)) {
    console.error('❌ No se encuentra la carpeta datos/dramas');
    process.exit(1);
}

if (!fs.existsSync(carpetaAuditoria)) {
    fs.mkdirSync(carpetaAuditoria, { recursive: true });
}

// Cargar maestro opcional (devuelve array vacío si no existe o falla)
function cargarMaestro(nombreArchivo) {
    const ruta = path.join(carpetaDatos, nombreArchivo);
    if (!fs.existsSync(ruta)) return [];
    try {
        const data = JSON.parse(fs.readFileSync(ruta, 'utf8'));
        return Array.isArray(data) ? data : [];
    } catch (e) {
        console.warn(`⚠️ No se pudo leer ${nombreArchivo}: ${e.message}`);
        return [];
    }
}

const personasMaestro = cargarMaestro('personas.json');
const shipsMaestro = cargarMaestro('ships.json');
const entidadesMaestro = cargarMaestro('entidades.json');

const setPersonas = new Set(personasMaestro.map(p => p.codigo).filter(Boolean));
const setShips = new Set(shipsMaestro.map(s => s.codigo).filter(Boolean));
const setEntidades = new Set(entidadesMaestro.map(e => e.codigo).filter(Boolean));

const hoyISO = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

const archivos = fs.readdirSync(carpetaDramas)
    .filter(f => path.extname(f).toLowerCase() === '.json')
    .sort();

const dramas = [];
const erroresLectura = [];

archivos.forEach(archivo => {
    const ruta = path.join(carpetaDramas, archivo);
    try {
        const drama = JSON.parse(fs.readFileSync(ruta, 'utf8'));
        drama._archivo = archivo;
        dramas.push(drama);
    } catch (e) {
        erroresLectura.push({ archivo, error: e.message });
    }
});

const setDramas = new Set(dramas.map(d => d.codigo).filter(Boolean));

// Helper para crear ficha resumida en el reporte
function resumirDrama(d, motivoExtra = "") {
    return {
        codigo: d.codigo || d._archivo.replace('.json', ''),
        archivo: d._archivo,
        titulo: d.titulo || "(Sin título)",
        pais: Array.isArray(d.pais) ? d.pais : [],
        anio: d.anio || null,
        estado: d.estado || "sin_estado",
        estreno: d.estreno || null,
        finalizacion: d.finalizacion || null,
        episodios: d.episodios || null,
        motivo: motivoExtra
    };
}

const reporte = {
    generadoEl: new Date().toISOString(),
    fechaReferencia: hoyISO,
    totalDramas: dramas.length,
    resumen: {},
    listas: {
        enEmision: [],
        proximosYAnunciados: [],
        fechasDesfasadas: [],
        especialesPorMigrar: [],
        sinPortada: [],
        sinSinopsis: [],
        sinPersonas: [],
        sinEntidades: [],
        codigosRotos: [],
        erroresJson: erroresLectura
    }
};

dramas.forEach(d => {
    const estado = (d.estado || "").toLowerCase().trim();

    // 1. Estados activos
    if (estado === 'en_emision') {
        let alerta = "";
        if (d.finalizacion && d.finalizacion < hoyISO) {
            alerta = `Finalización pasada (${d.finalizacion}) -> revisar si ya finalizó`;
            reporte.listas.fechasDesfasadas.push(resumirDrama(d, alerta));
        }
        reporte.listas.enEmision.push(resumirDrama(d, alerta));
    } else if (estado === 'proximo' || estado === 'anunciado') {
        let alerta = "";
        if (d.estreno && d.estreno <= hoyISO) {
            alerta = `Estreno alcanzado (${d.estreno}) -> revisar si pasó a en_emision/finalizado`;
            reporte.listas.fechasDesfasadas.push(resumirDrama(d, alerta));
        }
        reporte.listas.proximosYAnunciados.push(resumirDrama(d, alerta));
    }

    // 2. Campo antiguo 'especiales' pendiente de igualar/migrar a 'relaciones'
    if (Array.isArray(d.especiales) && d.especiales.length > 0) {
        const detalleEsp = d.especiales.map(e => typeof e === 'string' ? e : (e.titulo || JSON.stringify(e))).join(' | ');
        reporte.listas.especialesPorMigrar.push(resumirDrama(d, `${d.especiales.length} especial(es): ${detalleEsp}`));
    }

    // 3. Huecos de información básica
    const portadas = d.multimedia && Array.isArray(d.multimedia.portada) ? d.multimedia.portada.filter(Boolean) : [];
    if (portadas.length === 0) {
        reporte.listas.sinPortada.push(resumirDrama(d));
    }

    if (!d.sinopsis || String(d.sinopsis).trim() === "") {
        reporte.listas.sinSinopsis.push(resumirDrama(d));
    }

    if (!Array.isArray(d.personas) || d.personas.length === 0) {
        reporte.listas.sinPersonas.push(resumirDrama(d));
    }

    if (!Array.isArray(d.entidades) || d.entidades.length === 0) {
        reporte.listas.sinEntidades.push(resumirDrama(d));
    }

    // 4. Integridad de códigos cruzados
    const fallosCodigo = [];

    if (setPersonas.size > 0 && Array.isArray(d.personas)) {
        d.personas.forEach(p => {
            if (p.persona && !setPersonas.has(p.persona)) {
                fallosCodigo.push(`Persona inexistente: ${p.persona} (${p.nombre || ''})`);
            }
        });
    }

    if (setShips.size > 0 && Array.isArray(d.ships)) {
        d.ships.forEach(s => {
            if (s.ship && !setShips.has(s.ship)) {
                fallosCodigo.push(`Ship inexistente: ${s.ship}`);
            }
        });
    }

    if (setEntidades.size > 0 && Array.isArray(d.entidades)) {
        d.entidades.forEach(e => {
            if (e.codigo && !setEntidades.has(e.codigo)) {
                fallosCodigo.push(`Entidad inexistente: ${e.codigo}`);
            }
        });
    }

    if (Array.isArray(d.relaciones)) {
        d.relaciones.forEach(r => {
            if (Array.isArray(r.codigos)) {
                r.codigos.forEach(codRel => {
                    if (codRel && !setDramas.has(codRel)) {
                        fallosCodigo.push(`Drama relacionado inexistente: ${codRel}`);
                    }
                });
            }
        });
    }

    if (fallosCodigo.length > 0) {
        reporte.listas.codigosRotos.push(resumirDrama(d, fallosCodigo.join(' | ')));
    }
});

// Rellenar contadores resumen
Object.keys(reporte.listas).forEach(clave => {
    reporte.resumen[clave] = reporte.listas[clave].length;
});

// Guardar JSON estructurado para el futuro panel web
const rutaJsonSalida = path.join(carpetaAuditoria, 'pendientes.json');
fs.writeFileSync(rutaJsonSalida, JSON.stringify(reporte, null, 2), 'utf8');

// Guardar resumen TXT legible directamente en GitHub
const lineasTxt = [
    `📋 AUDITORÍA DE MANTENIMIENTO (${hoyISO})`,
    `==================================================`,
    `Total dramas analizados: ${reporte.totalDramas}`,
    `• En emisión: ${reporte.resumen.enEmision}`,
    `• Próximos / Anunciados: ${reporte.resumen.proximosYAnunciados}`,
    `• Alertas de fechas desfasadas: ${reporte.resumen.fechasDesfasadas}`,
    `• Especiales por revisar/migrar: ${reporte.resumen.especialesPorMigrar}`,
    `• Sin portada: ${reporte.resumen.sinPortada}`,
    `• Sin sinopsis: ${reporte.resumen.sinSinopsis}`,
    `• Sin reparto/personas: ${reporte.resumen.sinPersonas}`,
    `• Sin entidades: ${reporte.resumen.sinEntidades}`,
    `• Códigos rotos: ${reporte.resumen.codigosRotos}`,
    `==================================================\n`
];

function volcarSeccionTxt(titulo, lista) {
    lineasTxt.push(`--- ${titulo} (${lista.length}) ---`);
    if (lista.length === 0) {
        lineasTxt.push(`  (Ninguno)\n`);
        return;
    }
    lista.forEach(item => {
        const extra = item.motivo ? ` -> ${item.motivo}` : '';
        lineasTxt.push(`  [${item.codigo}] ${item.titulo} (${item.anio || 's/f'})${extra}`);
    });
    lineasTxt.push('');
}

volcarSeccionTxt('ALERTAS DE FECHAS DESFASADAS', reporte.listas.fechasDesfasadas);
volcarSeccionTxt('EN EMISIÓN', reporte.listas.enEmision);
volcarSeccionTxt('PRÓXIMOS Y ANUNCIADOS', reporte.listas.proximosYAnunciados);
volcarSeccionTxt('ESPECIALES POR REVISAR / MIGRAR A RELACIONES', reporte.listas.especialesPorMigrar);
volcarSeccionTxt('CÓDIGOS ROTOS', reporte.listas.codigosRotos);

const rutaTxtSalida = path.join(carpetaAuditoria, 'resumen_mantenimiento.txt');
fs.writeFileSync(rutaTxtSalida, lineasTxt.join('\n'), 'utf8');

console.log('✅ Auditoría generada en auditoria/pendientes.json y auditoria/resumen_mantenimiento.txt');
