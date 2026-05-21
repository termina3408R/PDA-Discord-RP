const express = require('express');
const { Client, GatewayIntentBits } = require('discord.js');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// ========== CONFIGURACIÓN DE DISCORD ==========
const discordClient = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

let ultimosAvisos = [];
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;

discordClient.once('ready', () => {
    console.log(`✅ Bot conectado como ${discordClient.user.tag}`);
    console.log(`📡 Escuchando canal ID: ${CHANNEL_ID}`);
});

discordClient.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (message.channel.id === CHANNEL_ID) {
        const aviso = {
            id: Date.now(),
            autor: message.author.tag,
            contenido: message.content,
            timestamp: new Date().toLocaleString(),
            canal: 'discord'
        };
        
        ultimosAvisos.unshift(aviso);
        if (ultimosAvisos.length > 50) ultimosAvisos.pop();
        
        io.emit('nuevo-aviso', aviso);
        console.log(`📢 Nuevo aviso de ${aviso.autor}`);
    }
});

// ========== ENDPOINTS ==========
app.get('/api/avisos', (req, res) => {
    res.json(ultimosAvisos);
});

app.post('/api/enviar-mensaje', async (req, res) => {
    const { mensaje, autor, rama } = req.body;
    
    if (!mensaje) {
        return res.status(400).json({ error: 'M