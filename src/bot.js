/**
 * Discord Music Bot - Main Entry Point
 */

require('dotenv').config();

const { Client, GatewayIntentBits, Collection } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Initialize the bot
async function startBot() {
    console.log('🚀 Starting Discord Music Bot...\n');

    // Check Node version
    const nodeVersion = process.version;
    console.log(`📦 Node.js version: ${nodeVersion}`);

    // Check encryption libraries
    console.log('🔐 Checking encryption libraries...');
    const encryptionReady = await checkEncryption();
    if (!encryptionReady) {
        console.error('\n❌ No encryption library found!');
        console.log('Run: npm install sodium-native');
        process.exit(1);
    }

    // Check opus
    console.log('\n🔊 Checking audio libraries...');
    const opusReady = checkOpus();
    if (!opusReady) {
        console.error('\n❌ No opus encoder found!');
        console.log('Run: npm install opusscript');
        process.exit(1);
    }

    // Import database
    const database = require('./utils/database');

    // Create client
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.GuildMembers,
        ]
    });

    // Initialize collections
    client.commands = new Collection();
    client.musicQueue = new Map();
    client.database = database;
    client.startTime = Date.now();

    database.setStat('bot_start_time', client.startTime);

    // Load commands
    await loadCommands(client);

    // Load events
    await loadEvents(client);

    // Start web server
    await startWebServer(client);

    // Stats broadcast interval
    setInterval(() => {
        broadcastStats(client);
    }, 30000);

    // Error handlers
    setupErrorHandlers();

    // Login
    try {
        await client.login(process.env.DISCORD_TOKEN);
    } catch (error) {
        console.error('❌ Failed to login:', error.message);
        console.log('\n🔧 Make sure your DISCORD_TOKEN in .env is correct');
        process.exit(1);
    }
}

async function checkEncryption() {
    // Try sodium-native
    try {
        require('sodium-native');
        console.log('   ✅ sodium-native');
        return true;
    } catch (e) {}

    // Try libsodium-wrappers
    try {
        const sodium = require('libsodium-wrappers');
        await sodium.ready;
        console.log('   ✅ libsodium-wrappers');
        return true;
    } catch (e) {}

    // Try tweetnacl
    try {
        require('tweetnacl');
        console.log('   ✅ tweetnacl');
        return true;
    } catch (e) {}

    return false;
}

function checkOpus() {
    // Try opusscript (pure JS, recommended)
    try {
        require('opusscript');
        console.log('   ✅ opusscript');
        return true;
    } catch (e) {}

    // Try @discordjs/opus
    try {
        require('@discordjs/opus');
        console.log('   ✅ @discordjs/opus');
        return true;
    } catch (e) {}

    // Try node-opus
    try {
        require('node-opus');
        console.log('   ✅ node-opus');
        return true;
    } catch (e) {}

    return false;
}

async function loadCommands(client) {
    console.log('\n📂 Loading commands...');
    const commandsPath = path.join(__dirname, 'commands');
    
    if (!fs.existsSync(commandsPath)) {
        console.log('   ⚠️ Commands folder not found');
        return;
    }

    const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));
    
    for (const file of commandFiles) {
        try {
            const filePath = path.join(commandsPath, file);
            delete require.cache[require.resolve(filePath)];
            const command = require(filePath);
            
            if (command.data?.name) {
                client.commands.set(command.data.name, command);
                console.log(`   ✅ ${command.data.name}`);
            }
        } catch (error) {
            console.error(`   ❌ ${file}: ${error.message}`);
        }
    }
}

async function loadEvents(client) {
    console.log('\n📂 Loading events...');
    const eventsPath = path.join(__dirname, 'events');
    
    if (!fs.existsSync(eventsPath)) {
        console.log('   ⚠️ Events folder not found');
        return;
    }

    const eventFiles = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));
    
    for (const file of eventFiles) {
        try {
            const filePath = path.join(eventsPath, file);
            delete require.cache[require.resolve(filePath)];
            const event = require(filePath);
            
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args));
            } else {
                client.on(event.name, (...args) => event.execute(...args));
            }
            console.log(`   ✅ ${event.name}`);
        } catch (error) {
            console.error(`   ❌ ${file}: ${error.message}`);
        }
    }
}

async function startWebServer(client) {
    console.log('\n🌐 Starting web server...');
    try {
        const { io } = require('./server')(client);
        client.io = io;
        console.log('   ✅ Web server ready');
    } catch (error) {
        console.error('   ❌ Web server failed:', error.message);
    }
}

function broadcastStats(client) {
    if (!client.io) return;
    
    client.io.emit('statsUpdate', {
        servers: client.guilds.cache.size,
        totalSongsPlayed: client.database.getStat('total_songs_played'),
        uptime: Date.now() - client.startTime,
        activeVoiceConnections: client.musicQueue.size
    });
}

function setupErrorHandlers() {
    process.on('unhandledRejection', (error) => {
        console.error('Unhandled rejection:', error);
    });

    process.on('uncaughtException', (error) => {
        console.error('Uncaught exception:', error);
    });

    process.on('SIGINT', () => {
        console.log('\n👋 Shutting down...');
        process.exit(0);
    });
}

// Start the bot
startBot().catch(console.error);