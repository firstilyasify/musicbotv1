/**
 * Encryption polyfill for @discordjs/voice
 * Supports the new Discord encryption modes
 */

const { Buffer } = require('node:buffer');

let encryptionModule = null;

async function loadEncryption() {
    // Try sodium-native first (best performance)
    try {
        const sodium = require('sodium-native');
        console.log('✅ Encryption: sodium-native loaded');
        encryptionModule = {
            type: 'sodium-native',
            sodium: sodium
        };
        return true;
    } catch (e) {
        console.log('⚠️ sodium-native not available');
    }

    // Try @noble/ciphers (pure JS, works everywhere)
    try {
        const { xchacha20poly1305 } = require('@noble/ciphers/chacha');
        const { randomBytes } = require('crypto');
        
        console.log('✅ Encryption: @noble/ciphers loaded');
        encryptionModule = {
            type: 'noble',
            xchacha20poly1305,
            randomBytes
        };
        return true;
    } catch (e) {
        console.log('⚠️ @noble/ciphers not available');
    }

    // Try libsodium-wrappers (fallback)
    try {
        const sodium = require('libsodium-wrappers');
        await sodium.ready;
        console.log('✅ Encryption: libsodium-wrappers loaded');
        encryptionModule = {
            type: 'libsodium',
            sodium: sodium
        };
        return true;
    } catch (e) {
        console.log('⚠️ libsodium-wrappers not available');
    }

    console.error('❌ No encryption library available!');
    return false;
}

function getEncryptionModule() {
    return encryptionModule;
}

module.exports = { loadEncryption, getEncryptionModule };