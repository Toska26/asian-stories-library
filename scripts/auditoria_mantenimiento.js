/**
 * @file scripts/auditoria_mantenimiento.js
 * @description Genera informes estructurados en auditoria/ para mantenimiento diario,
 *              respetando el campo "revisado": true para omitir fichas ya cerradas
 *              e incluyendo métricas y listados de reparto sin PR y dramas revisados.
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

const personasMaestro = cargarMaestro('PERSONAS.json');
const shipsMaestro = cargarMaestro('SHIPS.json');
const entidadesMaestro = cargarMaestro('ENTIDADES.json');

const setPersonas = new Set(personasMaestro.map(p => p.codigo).filter(Boolean));
const setShips = new Set(shipsMaestro.map(s => s.codigo).filter(Boolean));
const setEntidades = new Set(entidadesMaestro.map(e => e.codigo).filter(Boolean));

const hoyISO = new Date().toISOString().slice(0, 10);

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
        erroresLectura.push({
            codigo: archivo.replace(/\.json$/i, ''),
            archivo,
            titulo: archivo,
            anio: null,
            estado: 'error_json',
            motivo: e.message
        });
    }
});

const setDramas = new Set(dramas.map(d => d.codigo).filter(Boolean));

function resumirDrama(d, motivoExtra = "") {
    return {
        codigo: d.codigo || d._archivo.replace('.json', ''),
        archivo: d._archivo,
        titulo: d.titulo || "(Sin título)",
        pais: Array.isArray(d.pais) ? d.pais : [],
        anio: d.anio || null,
        estado: d.estado || "sin_estado",
        revisado: d.revisado === true,
        estreno: d.estreno || null,
        finalizacion: d.finalizacion || null,
        episodios: d.episodios || null,
        motivo: motivoExtra
    };
}

function obtenerPersonasSinPr(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.personas) || d.personas.length === 0) {
        return [];
    }
    return d.personas.filter(p => {
        if (!p || typeof p !== 'object') return false;
        const cod = String(p.persona || "").trim().toUpperCase();
        return cod === "" || cod === "PR000000";
    });
}

let totalRevisados = 0;

const reporte = {
    generadoEl: new Date().toISOString(),
    fechaReferencia: hoyISO,
    totalDramas: dramas.length,
    totalRevisados: 0,
    pendientesDeRevision: 0,
    resumen: {},
    listas: {
        enEmision: [],
        proximosYAnunciados: [],
        fechasDesfasadas: [],
        especialesPorMigrar: [],
        sinPortada: [],
        sinSinopsis: [],
        sinPersonas: [],
        repartoSinPR: [],
        sinEntidades: [],
        codigosRotos: [],
        erroresJson: erroresLectura,
        revisados: [],
        noActivos: []
    }
};

dramas.forEach(d => {
    const estaRevisado = d.revisado === true;
    if (estaRevisado) {
        totalRevisados++;
    }

    if (d.activo === false) {
        reporte.listas.noActivos.push(resumirDrama(d, "Ficha marcada como no activa"));
    }

    const estado = (d.estado || "").toLowerCase().trim();

    // 1. Estados activos (se vigilan siempre, incluso si revisado === true)
    if (estado === 'en_emision') {
        let alerta = estaRevisado ? "Marcado como revisado pero sigue en emisión" : "";
        if (d.finalizacion && d.finalizacion < hoyISO) {
            alerta = `Finalización pasada (${d.finalizacion}) -> revisar si ya finalizó`;
            reporte.listas.fechasDesfasadas.push(resumirDrama(d, alerta));
        }
        reporte.listas.enEmision.push(resumirDrama(d, alerta));
    } else if (estado === 'proximo' || estado === 'anunciado') {
        let alerta = estaRevisado ? "Marcado como revisado pero aún no se ha estrenado" : "";
        if (d.estreno && d.estreno <= hoyISO) {
            alerta = `Estreno alcanzado (${d.estreno}) -> revisar si pasó a en_emision/finalizado`;
            reporte.listas.fechasDesfasadas.push(resumirDrama(d, alerta));
        }
        reporte.listas.proximosYAnunciados.push(resumirDrama(d, alerta));
    }

    // 2. Integridad de códigos cruzados (se vigila siempre por seguridad)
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

    // 3. Si la ficha ya está marcada como revisado: true, omitimos el resto de auditoría
    if (estaRevisado) return;

    // 4. Auditoría de pendientes (solo fichas no revisadas)
    if (Array.isArray(d.especiales) && d.especiales.length > 0) {
        const detalleEsp = d.especiales.map(e => typeof e === 'string' ? e : (e.titulo || JSON.stringify(e))).join(' | ');
        reporte.listas.especialesPorMigrar.push(resumirDrama(d, `${d.especiales.length} especial(es): ${detalleEsp}`));
    }

    const portadas = d.multimedia && Array.isArray(d.multimedia.portada) ? d.multimedia.portada.filter(Boolean) : [];
    if (portadas.length === 0) {
        reporte.listas.sinPortada.push(resumirDrama(d, "Falta portada"));
    }

    if (!d.sinopsis || String(d.sinopsis).trim() === "") {
        reporte.listas.sinSinopsis.push(resumirDrama(d, "Falta sinopsis"));
    }

    if (!Array.isArray(d.personas) || d.personas.length === 0) {
        reporte.listas.sinPersonas.push(resumirDrama(d, "Falta reparto/personas"));
    } else {
        const sinPr = obtenerPersonasSinPr(d);
        if (sinPr.length > 0) {
            const ejemplos = sinPr.slice(0, 4).map(p => p.nombre || '(Sin personaje)').join(', ');
            const extra = sinPr.length > 4 ? ` (+${sinPr.length - 4} más)` : '';
            reporte.listas.repartoSinPR.push(
                resumirDrama(d, `${sinPr.length} de ${d.personas.length} sin código PR: ${ejemplos}${extra}`)
            );
        }
    }

    if (!Array.isArray(d.entidades) || d.entidades.length === 0) {
        reporte.listas.sinEntidades.push(resumirDrama(d, "Faltan emisoras, productoras o plataformas"));
    }
});

// Construir explícitamente el listado de fichas pendientes: revisado debe ser exactamente true para excluirse.
reporte.listas.revisados = dramas
    .filter(d => d.revisado !== true)
    .map(d => resumirDrama(d, "Pendiente de revisión: revisado no es true"));

reporte.totalRevisados = totalRevisados;
reporte.pendientesDeRevision = dramas.length - totalRevisados;

Object.keys(reporte.listas).forEach(clave => {
    reporte.resumen[clave] = reporte.listas[clave].length;
});

const rutaJsonSalida = path.join(carpetaAuditoria, 'pendientes.json');
fs.writeFileSync(rutaJsonSalida, JSON.stringify(reporte, null, 2), 'utf8');

const porcentaje = dramas.length > 0 ? ((totalRevisados / dramas.length) * 100).toFixed(1) : 0;

const lineasTxt = [
    `📋 AUDITORÍA DE MANTENIMIENTO (${hoyISO})`,
    `==================================================`,
    `Progreso de revisión: ${totalRevisados} / ${reporte.totalDramas} fichas cerradas (${porcentaje}%)`,
    `Pendientes de revisar: ${reporte.pendientesDeRevision}`,
    `--------------------------------------------------`,
    `• En emisión: ${reporte.resumen.enEmision}`,
    `• Próximos / Anunciados: ${reporte.resumen.proximosYAnunciados}`,
    `• Alertas de fechas desfasadas: ${reporte.resumen.fechasDesfasadas}`,
    `• Especiales por revisar/migrar (no revisados): ${reporte.resumen.especialesPorMigrar}`,
    `• Sin portada (no revisados): ${reporte.resumen.sinPortada}`,
    `• Sin sinopsis (no revisados): ${reporte.resumen.sinSinopsis}`,
    `• Sin reparto/personas (no revisados): ${reporte.resumen.sinPersonas}`,
    `• Reparto sin PR (no revisados): ${reporte.resumen.repartoSinPR}`,
    `• Sin entidades (no revisados): ${reporte.resumen.sinEntidades}`,
    `• Códigos rotos (global): ${reporte.resumen.codigosRotos}`,
    `• Errores en JSON: ${reporte.resumen.erroresJson}`,
    `• Pendientes de revisión: ${reporte.resumen.revisados}`,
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
volcarSeccionTxt('REPARTO SIN PR', reporte.listas.repartoSinPR);
volcarSeccionTxt('CÓDIGOS ROTOS', reporte.listas.codigosRotos);

const rutaTxtSalida = path.join(carpetaAuditoria, 'resumen_mantenimiento.txt');
fs.writeFileSync(rutaTxtSalida, lineasTxt.join('\n'), 'utf8');

console.log(`✅ Auditoría completada: ${totalRevisados}/${reporte.totalDramas} revisados (${porcentaje}%).`);
