// --- CONFIGURACIÓN DE NOMBRES ---
const NOMBRE_ELLA = "Vale";
const NOMBRE_YO = "Gio";

// --- VELOCIDAD DEL SCROLL (MODIFICABLE) ---
// Antes estaba en 5. Ahora en 20 (4 veces más rápido).
// Si sientes que se salta stickers, baja este número a 10.
const VELOCIDAD_SCROLL = 20; 

// --- VARIABLES DE ESTADO ---
let mensajesCapturados = []; 
let observador = null;       
let grabando = false;        
let scrollDownInterval = null; 
let scrollUpInterval = null;   

// --- 1. CREACIÓN DEL PANEL VISUAL ---
const panel = document.createElement('div');
panel.id = "panelExtractorGio";
panel.style.cssText = `
    position: fixed; top: 20px; right: 20px; width: 320px;
    background: #0f172a; color: white; padding: 0;
    border-radius: 12px; z-index: 9999999; font-family: system-ui, -apple-system, sans-serif;
    box-shadow: 0 10px 40px rgba(0,0,0,0.6); border: 2px solid #3b82f6;
    display: flex; flex-direction: column; overflow: hidden; transition: width 0.3s;
`;

panel.innerHTML = `
    <!-- Barra Superior -->
    <div style="background:#1e293b; padding:12px 15px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155;">
        <h3 style="margin:0; font-size:14px; font-weight:700; color:#60a5fa;">
            🤖 Extractor V6 (Turbo)
        </h3>
        <button id="btnMinimizar" style="background:transparent; border:none; color:#94a3b8; font-size:18px; cursor:pointer; font-weight:bold; padding:0 5px;">_</button>
    </div>

    <!-- Cuerpo del Panel -->
    <div id="panelCuerpo" style="padding: 15px; display:flex; flex-direction:column; gap:10px;">
        
        <!-- Contadores -->
        <div style="display:flex; justify-content:space-between; text-align:center; background:#020617; border-radius:8px; padding:10px; border:1px solid #1e293b;">
            <div>
                <div style="font-size:10px; color:#94a3b8; font-weight:bold;">MENSAJES</div>
                <div id="extContador" style="color:#4ade80; font-size:20px; font-weight:bold; transition: color 0.2s;">0</div>
            </div>
            <div>
                <div style="font-size:10px; color:#94a3b8; font-weight:bold;">MEDIA/STICKERS</div>
                <div id="extContadorMedia" style="color:#f472b6; font-size:20px; font-weight:bold;">0</div>
            </div>
        </div>

        <!-- Botón 1: Subir Rápido -->
        <button id="extBtnSubir" style="padding:10px; background:#8b5cf6; color:white; border:none; border-radius:8px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; transition:0.2s;">
            <span>⬆️</span> IR AL INICIO (Subir Rápido)
        </button>

        <hr style="border:0; border-top:1px solid #334155; width:100%; margin:5px 0;">

        <!-- Botón 2: Grabar -->
        <button id="extBtnGrabar" style="padding:12px; background:#ef4444; color:white; border:none; border-radius:8px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; transition:0.2s;">
            <span>🔴</span> INICIAR GRABACIÓN
        </button>

        <!-- Botón 3: Bajar Automático -->
        <button id="extBtnAutoScroll" style="padding:10px; background:#334155; color:#e2e8f0; border:none; border-radius:8px; font-weight:600; cursor:pointer; font-size:13px; display:flex; align-items:center; justify-content:center; gap:5px; transition:0.2s;">
            <span>⚡</span> Activar Auto-Scroll (Turbo)
        </button>

        <!-- Botones Finales: Copiar/Descargar -->
        <div style="display:flex; gap:10px; margin-top:5px;">
            <button id="extBtnCopiar" style="flex:1; padding:10px; background:#2563eb; color:white; border:none; border-radius:8px; font-weight:bold; cursor:pointer; font-size:13px;">
                📋 Copiar
            </button>
            <button id="extBtnDescargar" style="flex:1; padding:10px; background:#059669; color:white; border:none; border-radius:8px; font-weight:bold; cursor:pointer; font-size:13px;">
                💾 Descargar
            </button>
        </div>

        <!-- Botón Reset -->
        <button id="extBtnReset" style="margin-top:5px; padding:5px; background:transparent; color:#64748b; border:none; font-size:11px; cursor:pointer; text-decoration:underline;">
            Borrar memoria y reiniciar
        </button>
    </div>
`;
document.body.appendChild(panel);

// --- 2. LÓGICA DE MINIMIZAR ---
let minimizado = false;
document.getElementById('btnMinimizar').onclick = () => {
    const cuerpo = document.getElementById('panelCuerpo');
    if (!minimizado) {
        cuerpo.style.display = 'none';
        document.getElementById('btnMinimizar').innerText = "□";
        panel.style.width = "200px"; 
    } else {
        cuerpo.style.display = 'flex';
        document.getElementById('btnMinimizar').innerText = "_";
        panel.style.width = "320px";
    }
    minimizado = !minimizado;
};

// --- 3. HELPER: ENCONTRAR EL CONTENEDOR REAL DE SCROLL ---
function obtenerContenedorScroll() {
    let mensaje = document.querySelector('div[role="row"]');
    if (!mensaje) {
        let burbuja = document.querySelector('div[dir="auto"]');
        if (burbuja) mensaje = burbuja;
    }
    if (!mensaje) return window;

    let actual = mensaje.parentElement;
    while (actual && actual.tagName !== 'BODY') {
        let estilo = window.getComputedStyle(actual);
        if ((estilo.overflowY === 'scroll' || estilo.overflowY === 'auto') && actual.scrollHeight > actual.clientHeight) {
            return actual;
        }
        actual = actual.parentElement;
    }
    return window;
}

// --- 4. DETECCIÓN INTELIGENTE ---

function esMensajeMio(nodo) {
    let burbuja = nodo.querySelector('div[dir="auto"]') || nodo.querySelector('div[style*="background-color"]');
    
    if (!burbuja) {
        let estiloRow = window.getComputedStyle(nodo);
        if (estiloRow.justifyContent === 'flex-end' || estiloRow.alignItems === 'flex-end') return true;
        return nodo.getBoundingClientRect().left > (window.innerWidth / 2);
    }

    let actual = burbuja;
    for(let i=0; i<4; i++) { 
        if(!actual) break;
        let bg = window.getComputedStyle(actual).backgroundColor;
        let rgb = bg.match(/\d+/g);
        
        if (rgb && rgb.length >= 3) {
            let r = parseInt(rgb[0]), g = parseInt(rgb[1]), b = parseInt(rgb[2]);
            if (b > r + 40) return true; 
        }
        actual = actual.parentElement;
    }
    return false;
}

function procesarNodo(nodo) {
    if (nodo.dataset.procesado === "true") return;

    let textoNodo = nodo.innerText.trim();

    // FECHAS
    if (textoNodo.length < 50 && !nodo.querySelector('div[dir="auto"]') && !nodo.querySelector('img[height]')) {
        if (/ayer|hoy|lunes|martes|miércoles|jueves|viernes|sábado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre/i.test(textoNodo) || textoNodo.match(/^\d{1,2}:\d{2}$/)) {
            if (!textoNodo.toLowerCase().includes("visto")) {
                mensajesCapturados.push({ tipo: 'fecha', texto: `--- ${textoNodo} ---`, orden: Date.now() });
                nodo.dataset.procesado = "true";
                nodo.style.borderBottom = "1px solid #555"; 
                actualizarContador();
                return;
            }
        }
    }

    // MENSAJES
    let burbuja = nodo.querySelector('div[dir="auto"]');
    let imagenes = nodo.querySelectorAll('img');
    
    if (!burbuja && imagenes.length === 0) return;

    let autor = esMensajeMio(nodo) ? NOMBRE_YO : NOMBRE_ELLA;
    let textoFinal = "";
    let esMedia = false;

    if (burbuja) {
        let clon = burbuja.cloneNode(true);
        clon.querySelectorAll('img').forEach(img => { if (img.alt) img.replaceWith(img.alt); });
        textoFinal = clon.innerText.trim();
    }

    if (!textoFinal) {
        let sticker = Array.from(imagenes).find(img => img.width > 50 || img.height > 50);
        let label = nodo.querySelector('[aria-label*="sticker"], [aria-label*="Sticker"], [aria-label*="GIF"]');
        
        if (sticker || label) {
            textoFinal = "[Envió un Sticker/GIF]";
            esMedia = true;
        } else if (nodo.querySelector('audio') || nodo.innerText.includes("Reproducir")) {
            textoFinal = "[Nota de Voz]";
            esMedia = true;
        } else if (imagenes.length > 0) {
            textoFinal = "[Envió una Imagen]";
            esMedia = true;
        }
    }

    if (!textoFinal) return;

    // HORA
    let hora = "";
    let timeElement = nodo.querySelector('time') || nodo.closest('[role="row"]')?.querySelector('time');
    
    if (timeElement) {
        let horaCompleta = timeElement.getAttribute('title') || timeElement.textContent || timeElement.getAttribute('datetime');
        if (horaCompleta) {
            hora = ` [${horaCompleta}]`;
        }
    }

    let firma = `${autor}|${textoFinal}|${hora}`;
    let ultimo = mensajesCapturados[mensajesCapturados.length - 1];
    
    if (!ultimo || ultimo.firma !== firma) {
        mensajesCapturados.push({ 
            tipo: 'msg', 
            autor: autor, 
            texto: textoFinal, 
            hora: hora, 
            firma: firma, 
            esMedia: esMedia 
        });
        
        nodo.dataset.procesado = "true";
        
        if (autor === NOMBRE_YO) {
            nodo.style.borderRight = "4px solid #3b82f6"; 
        } else {
            nodo.style.borderLeft = "4px solid #ec4899"; 
        }
        
        actualizarContador();
    }
}

function actualizarContador() {
    let contador = document.getElementById('extContador');
    contador.innerText = mensajesCapturados.length;
    contador.style.color = "white";
    setTimeout(() => { contador.style.color = "#4ade80"; }, 150);

    let mediaCount = mensajesCapturados.filter(m => m.esMedia).length;
    document.getElementById('extContadorMedia').innerText = mediaCount;
}

// --- 5. FUNCIONES DE AUTOMATIZACIÓN ---

// A. SUBIR RÁPIDO
function toggleSubir() {
    const btn = document.getElementById('extBtnSubir');
    const contenedor = obtenerContenedorScroll();

    if(scrollDownInterval) toggleAutoScroll(); 

    if (scrollUpInterval) {
        clearInterval(scrollUpInterval);
        scrollUpInterval = null;
        btn.innerHTML = "<span>⬆️</span> IR AL INICIO (Subir Rápido)";
        btn.style.background = "#8b5cf6";
    } else {
        btn.innerHTML = "<span>⏸️</span> DETENER SUBIDA";
        btn.style.background = "#fbbf24"; 
        btn.style.color = "black";
        
        scrollUpInterval = setInterval(() => {
            contenedor.scrollBy(0, -600);
        }, 80);
    }
}

// B. BAJAR TURBO (Aquí está el cambio)
function toggleAutoScroll() {
    const btn = document.getElementById('extBtnAutoScroll');
    const contenedor = obtenerContenedorScroll();

    if(scrollUpInterval) toggleSubir();

    if (scrollDownInterval) {
        clearInterval(scrollDownInterval);
        scrollDownInterval = null;
        btn.innerHTML = "<span>⚡</span> Activar Auto-Scroll (Turbo)";
        btn.style.background = "#334155";
        btn.style.color = "#e2e8f0";
    } else {
        if (!grabando) iniciarGrabacion(); 
        
        btn.innerHTML = "<span>⏸️</span> DETENER BAJADA";
        btn.style.background = "#eab308"; 
        btn.style.color = "black";
        
        scrollDownInterval = setInterval(() => {
            // USAMOS LA CONSTANTE DE VELOCIDAD
            contenedor.scrollBy(0, VELOCIDAD_SCROLL);
        }, 30); // Intervalo un poco más rápido (30ms)
    }
}

// --- 6. MOTOR DE GRABACIÓN ---
function iniciarGrabacion() {
    if (grabando) return;
    grabando = true;
    const btn = document.getElementById('extBtnGrabar');
    btn.innerHTML = "<span>⏸️</span> PAUSAR GRABACIÓN";
    btn.style.background = "#eab308"; 
    btn.style.color = "black";

    observador = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((nodo) => {
                if (nodo.nodeType === 1) { 
                    if (nodo.getAttribute('role') === 'row' || nodo.className.includes('_ab8w')) {
                        procesarNodo(nodo);
                    } else if (nodo.querySelectorAll) {
                        nodo.querySelectorAll('[role="row"], div[class*="message"]').forEach(procesarNodo);
                    }
                }
            });
        });
    });

    observador.observe(document.body, { childList: true, subtree: true });
    document.querySelectorAll('[role="row"]').forEach(procesarNodo);
}

function detenerGrabacion() {
    grabando = false;
    if (observador) observador.disconnect();
    if (scrollDownInterval) toggleAutoScroll();
    
    const btn = document.getElementById('extBtnGrabar');
    btn.innerHTML = "<span>🔴</span> SEGUIR GRABANDO";
    btn.style.background = "#ef4444"; 
    btn.style.color = "white";
}

// --- 7. LISTENERS ---
function generarTexto() {
    return mensajesCapturados.map(m => {
        if (m.tipo === 'fecha') return `\n${m.texto}\n`;
        return `${m.autor}: ${m.texto}${m.hora}`;
    }).join('\n');
}

document.getElementById('extBtnGrabar').onclick = () => !grabando ? iniciarGrabacion() : detenerGrabacion();
document.getElementById('extBtnAutoScroll').onclick = toggleAutoScroll;
document.getElementById('extBtnSubir').onclick = toggleSubir;

document.getElementById('extBtnReset').onclick = () => {
    if(confirm("¿Seguro que quieres borrar todo lo grabado?")) {
        mensajesCapturados = [];
        actualizarContador();
    }
};

document.getElementById('extBtnCopiar').onclick = () => {
    const el = document.createElement('textarea');
    el.value = generarTexto();
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    
    let btn = document.getElementById('extBtnCopiar');
    let textoOriginal = btn.innerHTML;
    btn.innerText = "✅ ¡COPIADO!";
    setTimeout(() => btn.innerHTML = textoOriginal, 2000);
};

document.getElementById('extBtnDescargar').onclick = () => {
    const texto = generarTexto();
    const blob = new Blob([texto], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_completo_${NOMBRE_YO}_y_${NOMBRE_ELLA}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};