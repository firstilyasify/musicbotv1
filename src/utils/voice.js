// This file helps initialize voice dependencies
const { generateDependencyReport } = require('@discordjs/voice');

function checkVoiceDependencies() {
    console.log('Voice Dependencies Report:');
    console.log(generateDependencyReport());
}

// Attempt to load sodium
async function loadSodium() {
    try {
        const sodium = require('libsodium-wrappers');
        await sodium.ready;
        console.log('✅ Sodium loaded successfully');
        return true;
    } catch (error) {
        console.error('❌ Failed to load sodium:', error.message);
        return false;
    }
}

module.exports = {
    checkVoiceDependencies,
    loadSodium
};