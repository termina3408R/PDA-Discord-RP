// Configuración del servidor
const SERVER_URL = window.location.origin;
let socket = null;
let usuarioActual = null;

// Credenciales del sistema
const credenciales = {
    "ANDRES_POL": { nombre: "Andrés López", rama: "Policia", clave: "POL2025" },
    "MARIA_EMS": { nombre: "María Gómez", rama: "EMS", clave: "EMS123" },
    "CARLOS_EJE": { nombre: "Carlos Ruiz", rama: "Ejercito", clave: "ARM456" },
    "LAURA_SEC": { nombre: "Laura Solís", rama: "UnidadSecreta", clave: "SEC789" }
};

// ========== LOGIN ==========
if (document.getElementById('loginForm')) {
    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const nombre = document.getElementById('nombre').value.trim();
        const rama = document.getElementById('rama').value.trim();
        const clave = document.getElementById('clave').value;
        
        let valido = false;
        for (let key in credenciales) {
            if (credenciales[key].nombre === nombre && 
                credenciales[key].rama === rama && 
                credenciales[key].clave === clave) {
                valido = true;
                usuarioActual = credenciales[key];
                localStorage.setItem('usuario', JSON.stringify(usuarioActual));
                window.location.href = 'pda.html';
                break;
            }
        }
        
        if (!valido) {
            document.getElementById('errorMsg').innerHTML = '❌ Credenciales inválidas<br><small>Verifica nombre, rama y clave</small>';
        }
    });
}

// ========== PDA PRINCIPAL ==========
if (window.location.pathname.includes('pda.html')) {
    // Obtener usuario logueado
    usuarioActual = JSON.parse(localStorage.getItem('usuario'));
    if (!usuarioActual) {
        window.location.href = 'login.html';
    }
    
    // Conectar WebSocket
    conectarWebSocket();
    
    // Mostrar información del usuario
    document.getElementById('userNombre').innerText = usuarioActual.nombre;
    document.getElementById('userRama').innerText = usuarioActual.rama;
    
    // Mostrar menús según el rol
    if (usuarioActual.rama === 'Policia') {
        document.getElementById('policia-menu').style.display = 'flex';
        document.getElementById('policia-menu').style.flexWrap = 'wrap';
        document.getElementById('policia-menu').style.gap = '8px';
    } else if (usuarioActual.rama === 'EMS') {
        document.getElementById('ems-menu').style.display = 'flex';
        document.getElementById('ems-menu').style.flexWrap = 'wrap';
        document.getElementById('ems-menu').style.gap = '8px';
    } else if (usuarioActual.rama === 'Ejercito') {
        document.getElementById('ejercito-menu').style.display = 'flex';
        document.getElementById('ejercito-menu').style.flexWrap = 'wrap';
        document.getElementById('ejercito-menu').style.gap = '8px';
    } else if (usuarioActual.rama === 'UnidadSecreta') {
        document.getElementById('policia-menu').style.display = 'flex';
        document.getElementById('policia-menu').style.flexWrap = 'wrap';
        document.getElementById('policia-menu').style.gap = '8px';
        document.getElementById('secreto-menu').style.display = 'flex';
        document.getElementById('secreto-menu').style.flexWrap = 'wrap';
        document.getElementById('secreto-menu').style.gap = '8px';
    }
    
    // Reloj en tiempo real
    function actualizarHora() {
        const ahora = new Date();
        const horaStr = ahora.toLocaleTimeString('es-ES', { hour12: false });
        document.getElementById('horaActual').innerHTML = horaStr;
    }
    actualizarHora();
    setInterval(actualizarHora, 1000);
    
    // Manejar clicks en el menú
    document.querySelectorAll('.menu-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.getAttribute('data-view');
            cargarContenido(view);
        });
    });
}

// ========== CONEXIÓN WEBSOCKET ==========
function conectarWebSocket() {
    socket = io(SERVER_URL, {
        transports: ['websocket', 'polling']
    });
    
    socket.on('connect', () => {
        document.getElementById('statusConexion').innerHTML = '🟢 Conectado';
        document.getElementById('statusConexion').style.color = '#00ff88';
        agregarMensajeSistema('✅ Conectado al servidor central');
    });
    
    socket.on('historial-avisos', (avisos) => {
        console.log('Historial recibido:', avisos.length);
        if (document.getElementById('avisosDiscord')) {
            mostrarAvisos(avisos);
        }
    });
    
    socket.on('nuevo-aviso', (aviso) => {
        console.log('Nuevo aviso:', aviso);
        agregarMensajeSistema(`📢 NUEVO AVISO de ${aviso.autor}: ${aviso.contenido}`);
        if (document.getElementById('avisosDiscord')) {
            agregarAvisoAContenedor(aviso);
        }
        // Reproducir sonido de notificación (opcional)
        if (typeof playNotification === 'function') playNotification();
    });
    
    socket.on('disconnect', () => {
        document.getElementById('statusConexion').innerHTML = '🔴 Desconectado';
        document.getElementById('statusConexion').style.color = '#ff4444';
        agregarMensajeSistema('❌ Desconectado del servidor');
    });
}

function agregarMensajeSistema(mensaje) {
    const chat = document.getElementById('chatRadio');
    if (chat) {
        chat.innerHTML += `<p><em>🔔 ${mensaje}</em></p>`;
        chat.scrollTop = chat.scrollHeight;
    } else {
        console.log('Sistema:', mensaje);
    }
}

// ========== FUNCIONES DE LA PDA ==========
async function enviarMensajeDiscord() {
    const mensaje = document.getElementById('msgRadio')?.value;
    if (!mensaje) return;
    
    try {
        const response = await fetch(`${SERVER_URL}/api/enviar-mensaje`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mensaje: mensaje,
                autor: usuarioActual.nombre,
                rama: usuarioActual.rama
            })
        });
        
        const data = await response.json();
        if (data.success) {
            agregarMensajeSistema(`📨 Mensaje enviado a Discord: "${mensaje}"`);
            document.getElementById('msgRadio').value = '';
        }
    } catch (error) {
        console.error('Error:', error);
        agregarMensajeSistema('❌ Error al enviar mensaje');
    }
}

function mostrarAvisos(avisos) {
    const container = document.getElementById('avisosDiscord');
    if (!container) return;
    
    container.innerHTML = '<h3>📢 Últimos avisos de Discord</h3>';
    avisos.slice(0, 20).forEach(aviso => {
        agregarAvisoAContenedor(aviso);
    });
}

function agregarAvisoAContenedor(aviso) {
    const container = document.getElementById('avisosDiscord');
    if (!container) return;
    
    const avisoDiv = document.createElement('div');
    avisoDiv.className = 'aviso';
    avisoDiv.innerHTML = `
        <strong>${aviso.autor}</strong> <small>[${aviso.timestamp}]</small><br>
        📝 ${aviso.contenido}
    `;
    container.appendChild(avisoDiv);
    container.scrollTop = container.scrollHeight;
}

async function guardarInforme() {
    const titulo = document.getElementById('informeTitulo')?.value;
    const texto = document.getElementById('informeTexto')?.value;
    
    if (!titulo || !texto) {
        alert('❌ Completa todos los campos');
        return;
    }
    
    try {
        const response = await fetch(`${SERVER_URL}/api/informe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                titulo: titulo,
                contenido: texto,
                autor: usuarioActual.nombre,
                rama: usuarioActual.rama
            })
        });
        
        if (response.ok) {
            alert('✅ Informe guardado correctamente');
            document.getElementById('informeTitulo').value = '';
            document.getElementById('informeTexto').value = '';
            agregarMensajeSistema(`📄 Nuevo informe creado: ${titulo}`);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('❌ Error al guardar informe');
    }
}

function registrarDenuncia() {
    const denunciante = document.getElementById('denunciante')?.value;
    const denuncia = document.getElementById('denunciaTexto')?.value;
    
    if (!denunciante || !denuncia) {
        alert('❌ Completa todos los campos');
        return;
    }
    
    const denuncias = JSON.parse(localStorage.getItem('denuncias') || '[]');
    denuncias.push({
        id: Date.now(),
        denunciante: denunciante,
        denuncia: denuncia,
        fecha: new Date().toLocaleString(),
        oficial: usuarioActual.nombre
    });
    localStorage.setItem('denuncias', JSON.stringify(denuncias));
    
    alert(`✅ Denuncia registrada:\nDenunciante: ${denunciante}\nDenuncia: ${denuncia}`);
    document.getElementById('denunciante').value = '';
    document.getElementById('denunciaTexto').value = '';
    
    // Mostrar lista actualizada
    mostrarDenuncias();
}

function mostrarDenuncias() {
    const denuncias = JSON.parse(localStorage.getItem('denuncias') || '[]');
    const container = document.getElementById('listaDenuncias');
    if (container) {
        container.innerHTML = denuncias.map(d => `
            <div class="aviso">
                <strong>${d.denunciante}</strong> [${d.fecha}]<br>
                ${d.denuncia}<br>
                <small>Registrado por: ${d.oficial}</small>
            </div>
        `).join('');
    }
}

function cargarContenido(view) {
    const contenido = document.getElementById('contenido');
    
    const contenidos = {
        dashboard: `
            <h3>📊 Panel de Control</h3>
            <p>Bienvenido ${usuarioActual.nombre}</p>
            <p>Rama: <strong>${usuarioActual.rama}</strong></p>
            <p>Estado: Activo</p>
            <hr>
            <h4>Estadísticas</h4>
            <ul>
                <li>📄 Informes: ${JSON.parse(localStorage.getItem('informes') || '[]').length}</li>
                <li>⚠️ Denuncias: ${JSON.parse(localStorage.getItem('denuncias') || '[]').length}</li>
            </ul>
        `,
        
        radio: `
            <h3>📻 Radio Interna (Conectada a Discord)</h3>
            <div id="chatRadio" style="height:300px; overflow-y:auto; border:1px solid #00ff88; padding:10px; margin-bottom:10px; background:#000;"></div>
            <input type="text" id="msgRadio" placeholder="Escribe un mensaje..." style="width:80%; padding:10px;">
            <button onclick="enviarMensajeDiscord()">📨 Enviar a Discord</button>
            <p><small>💡 Los mensajes se enviarán al canal de Discord configurado</small></p>
        `,
        
        avisos: `
            <h3>📢 Avisos desde Discord</h3>
            <div id="avisosDiscord" style="max-height:400px; overflow-y:auto;"></div>
        `,
        
        informes: `
            <h3>📄 Crear Informe Policial</h3>
            <input type="text" id="informeTitulo" placeholder="Título del informe" style="width:100%; margin-bottom:10px;">
            <textarea id="informeTexto" rows="5" style="width:100%" placeholder="Contenido del informe..."></textarea>
            <button onclick="guardarInforme()">💾 Guardar Informe</button>
            <hr>
            <h4>📋 Informes anteriores</h4>
            <div id="listaInformes"></div>
        `,
        
        denuncias: `
            <h3>⚠️ Sistema de Denuncias</h3>
            <input id="denunciante" placeholder="Nombre del denunciante" style="width:100%; margin-bottom:10px;">
            <textarea id="denunciaTexto" rows="3" style="width:100%" placeholder="Descripción de la denuncia..."></textarea>
            <button onclick="registrarDenuncia()">📝 Registrar Denuncia</button>
            <hr>
            <h4>📋 Lista de Denuncias</h4>
            <div id="listaDenuncias"></div>
        `,
        
        busca: `
            <h3>🔍 Busca y Captura</h3>
            <ul>
                <li>👤 <strong>Juan Pérez</strong> - Robo armado - Recompensa: $10,000</li>
                <li>👤 <strong>Ana García</strong> - Homicidio - Recompensa: $50,000</li>
                <li>👤 <strong>Carlos López</strong> - Tráfico de drogas - Recompensa: $25,000</li>
            </ul>
            <input type="text" id="nuevoBuscado" placeholder="Agregar nuevo buscado..." style="width:70%;">
            <button onclick="agregarBuscado()">➕ Agregar</button>
            <div id="listaBuscados"></div>
        `,
        
        misiones: `
            <h3 style="color:#ff4444;">🕵️ MISIÓNES UNIDAD SECRETA - NIVEL CLASIFICADO</h3>
            <div style="border: 2px solid #ff4444; padding: 20px; border-radius: 10px;">
                <h4>🚨 MISIÓN ACTIVA: OPERACIÓN NÉCTAR</h4>
                <p><strong>Objetivo:</strong> Infiltrar organización criminal "Los Sombras"</p>
                <p><strong>Agente:</strong> Designado por comando central</p>
                <p><strong>Estado:</strong> 🟡 En progreso</p>
                <p><strong>Prioridad:</strong> 🔴 MÁXIMA</p>
                <hr>
                <h4>📋 MISIÓN SECUNDARIA: RECUPERACIÓN DATOS</h4>
                <p>Recuperar información clasificada del servidor enemigo</p>
                <p><strong>Recompensa:</strong> $100,000</p>
                <hr>
                <h4>🎯 OBJETIVOS PRIORITARIOS</h4>
                <ul>
                    <li>⚠️ Eliminar amenaza Alpha</li>
                    <li>📡 Instalar escuchas en zona roja</li>
                    <li>🤝 Contacto con informante "Cuervo"</li>
                </ul>
            </div>
        `,
        
        'radio-secreta': `
            <h3 style="color:#ff4444;">📡 Canal Secreto - Unidad Secreta</h3>
            <div style="border: 2px solid #ff4444; padding: 15px; border-radius: 10px;">
                <p>🔒 Este canal es solo para agentes de la Unidad Secreta</p>
                <div id="chatSecreto" style="height:200px; overflow-y:auto; border:1px solid #ff4444; padding:10px; margin:10px 0;"></div>
                <input type="text" id="msgSecreto" placeholder="Mensaje cifrado..." style="width:70%;">
                <button onclick="enviarMensajeSecreto()">🔐 Enviar Mensaje Cifrado</button>
            </div>
        `
    };
    
    if (contenidos[view]) {
        contenido.innerHTML = contenidos[view];
        
        // Cargar datos adicionales según la vista
        if (view === 'avisos') {
            fetch(`${SERVER_URL}/api/avisos`)
                .then(res => res.json())
                .then(avisos => mostrarAvisos(avisos));
        } else if (view === 'denuncias') {
            mostrarDenuncias();
        }
    } else {
        contenido.innerHTML = `<h3>📌 ${view}</h3><p>Módulo en desarrollo...</p>`;
    }
}

function agregarBuscado() {
    const nombre = document.getElementById('nuevoBuscado')?.value;
    if (nombre) {
        const lista = document.getElementById('listaBuscados');
        lista.innerHTML += `<li>👤 ${nombre} - Recompensa por información</li>`;
        document.getElementById('nuevoBuscado').value = '';
    }
}

function enviarMensajeSecreto() {
    const msg = document.getElementById('msgSecreto')?.value;
    if (msg) {
        const chat = document.getElementById('chatSecreto');
        chat.innerHTML += `<p><strong>🔒 ${usuarioActual.nombre}:</strong> ${msg}</p>`;
        document.getElementById('msgSecreto').value = '';
        chat.scrollTop = chat.scrollHeight;
    }
}

function logout() {
    if (socket) socket.disconnect();
    localStorage.clear();
    window.location.href = 'login.html';
}