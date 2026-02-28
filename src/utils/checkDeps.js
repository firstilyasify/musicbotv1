/**
 * Check if all required dependencies are available
 */

function checkDependencies() {
    console.log('🔍 Checking dependencies...\n');
    
    const deps = [
        {
            name: 'Opus Encoder',
            packages: ['opusscript', '@discordjs/opus', 'node-opus'],
            required: true
        },
        {
            name: 'Sodium (Encryption)',
            packages: ['sodium-native', 'libsodium-wrappers', 'tweetnacl'],
            required: true
        },
        {
            name: 'FFmpeg',
            packages: ['ffmpeg-static'],
            required: true
        },
        {
            name: 'YouTube Downloader',
            packages: ['@distube/ytdl-core', 'ytdl-core'],
            required: true
        }
    ];

    let allGood = true;

    for (const dep of deps) {
        let found = false;
        let foundPackage = null;

        for (const pkg of dep.packages) {
            try {
                require(pkg);
                found = true;
                foundPackage = pkg;
                break;
            } catch (e) {
                // Not found, try next
            }
        }

        if (found) {
            console.log(`   ✅ ${dep.name}: ${foundPackage}`);
        } else {
            console.log(`   ❌ ${dep.name}: MISSING`);
            console.log(`      Install one of: ${dep.packages.join(', ')}`);
            if (dep.required) allGood = false;
        }
    }

    console.log('');
    return allGood;
}

module.exports = { checkDependencies };