const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { 
    joinVoiceChannel, 
    createAudioPlayer, 
    createAudioResource, 
    AudioPlayerStatus, 
    NoSubscriberBehavior,
    VoiceConnectionStatus,
    entersState,
    StreamType
} = require('@discordjs/voice');
const YouTube = require('youtube-sr').default;
const { spawn } = require('child_process');
const { Readable } = require('stream');

// Get ffmpeg path
let ffmpegPath;
try {
    ffmpegPath = require('ffmpeg-static');
} catch (e) {
    ffmpegPath = 'ffmpeg';
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Play a song from YouTube')
        .addStringOption(option =>
            option.setName('query')
                .setDescription('Song name or YouTube URL')
                .setRequired(true)),
    
    async execute(interaction) {
        const query = interaction.options.getString('query');
        const voiceChannel = interaction.member.voice.channel;
        const db = interaction.client.database;

        if (!voiceChannel) {
            return interaction.reply({ 
                content: '❌ You need to join a voice channel first!', 
                flags: MessageFlags.Ephemeral 
            });
        }

        const permissions = voiceChannel.permissionsFor(interaction.client.user);
        if (!permissions.has('Connect') || !permissions.has('Speak')) {
            return interaction.reply({ 
                content: '❌ I need permission to join and speak in your voice channel!', 
                flags: MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        try {
            console.log(`🔍 Searching for: ${query}`);
            const song = await findSong(query);
            
            if (!song) {
                return interaction.editReply('❌ Could not find the song. Try a different search.');
            }

            console.log(`✅ Found: ${song.title} | URL: ${song.url}`);

            song.requestedBy = interaction.user.tag;
            song.requestedById = interaction.user.id;

            let queue = interaction.client.musicQueue.get(interaction.guildId);

            if (!queue) {
                queue = await createMusicQueue(interaction, voiceChannel);
                
                if (!queue) {
                    return interaction.editReply('❌ Failed to join voice channel.');
                }

                interaction.client.musicQueue.set(interaction.guildId, queue);
                
                db.logActivity(
                    interaction.guildId,
                    interaction.guild.name,
                    interaction.user.id,
                    interaction.user.tag,
                    'voice_join',
                    `Joined ${voiceChannel.name}`
                );
            }

            queue.songs.push(song);
            
            db.logActivity(interaction.guildId, interaction.guild.name, interaction.user.id, interaction.user.tag, 'song_add', `Added: ${song.title}`);
            db.incrementUserSongs(interaction.user.id, interaction.guildId);

            emitUpdate(interaction.client, interaction.guildId, queue);

            if (queue.songs.length === 1) {
                const success = await playCurrentSong(interaction.client, interaction.guildId);
                
                if (!success) {
                    queue.songs.shift();
                    if (queue.songs.length === 0) {
                        destroyQueue(interaction.client, interaction.guildId);
                    }
                    return interaction.editReply('❌ Failed to play. Try another song.');
                }

                return interaction.editReply({ embeds: [nowPlayingEmbed(song)] });
            } else {
                return interaction.editReply({ embeds: [addedToQueueEmbed(song, queue.songs.length)] });
            }

        } catch (error) {
            console.error('Play error:', error);
            return interaction.editReply('❌ An error occurred. Please try again.');
        }
    }
};

// Find song using youtube-sr
async function findSong(query) {
    try {
        let videoUrl = null;
        let videoTitle = null;
        let videoDuration = 0;
        let videoDurationFormatted = '0:00';
        let videoThumbnail = '';

        const ytUrlRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
        
        if (ytUrlRegex.test(query)) {
            videoUrl = query;
            
            // Get info using yt-dlp
            try {
                const info = await getVideoInfo(query);
                if (info) {
                    videoTitle = info.title;
                    videoDuration = info.duration || 0;
                    videoDurationFormatted = formatDuration(videoDuration);
                    videoThumbnail = info.thumbnail || '';
                }
            } catch (e) {
                console.log('Could not get video info');
                videoTitle = 'Unknown Title';
            }
        } else {
            // Search using youtube-sr
            try {
                const results = await YouTube.search(query, { limit: 5, type: 'video' });
                
                if (results && results.length > 0) {
                    const video = results[0];
                    videoUrl = video.url;
                    videoTitle = video.title || 'Unknown Title';
                    videoDuration = Math.floor((video.duration || 0) / 1000);
                    videoDurationFormatted = video.durationFormatted || formatDuration(videoDuration);
                    videoThumbnail = video.thumbnail?.url || '';
                }
            } catch (searchError) {
                console.error('Search failed:', searchError.message);
            }
        }

        if (!videoUrl) return null;

        return {
            title: videoTitle || 'Unknown Title',
            url: videoUrl,
            duration: videoDuration,
            durationFormatted: videoDurationFormatted,
            thumbnail: videoThumbnail
        };

    } catch (error) {
        console.error('Find song error:', error);
        return null;
    }
}

// Get video info using yt-dlp
function getVideoInfo(url) {
    return new Promise((resolve, reject) => {
        const ytdlp = spawn('yt-dlp', [
            '--dump-json',
            '--no-warnings',
            '--no-call-home',
            '--skip-download',
            '--no-check-certificate',
            url
        ]);

        let data = '';
        
        ytdlp.stdout.on('data', (chunk) => {
            data += chunk;
        });

        ytdlp.on('close', (code) => {
            if (code === 0) {
                try {
                    const info = JSON.parse(data);
                    resolve({
                        title: info.title,
                        duration: info.duration,
                        thumbnail: info.thumbnail
                    });
                } catch (e) {
                    resolve(null);
                }
            } else {
                resolve(null);
            }
        });

        ytdlp.on('error', () => resolve(null));
        
        // Timeout after 10 seconds
        setTimeout(() => {
            ytdlp.kill();
            resolve(null);
        }, 10000);
    });
}

function formatDuration(seconds) {
    if (!seconds || seconds === 0) return 'Live';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

async function createMusicQueue(interaction, voiceChannel) {
    try {
        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId: interaction.guildId,
            adapterCreator: interaction.guild.voiceAdapterCreator,
            selfDeaf: true,
            selfMute: false
        });

        try {
            await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
            console.log(`✅ Voice connected to ${voiceChannel.name}`);
        } catch (error) {
            console.error('Voice connection failed:', error.message);
            connection.destroy();
            return null;
        }

        const player = createAudioPlayer({
            behaviors: { 
                noSubscriber: NoSubscriberBehavior.Play,
                maxMissedFrames: 250 // Allow more missed frames before stopping
            }
        });

        const queue = {
            guildId: interaction.guildId,
            voiceChannel,
            textChannel: interaction.channel,
            connection,
            player,
            songs: [],
            playing: false,
            volume: 100,
            currentProcess: null // Track current yt-dlp/ffmpeg process
        };

        player.on(AudioPlayerStatus.Idle, () => {
            // Clean up processes
            if (queue.currentProcess) {
                try { queue.currentProcess.kill(); } catch (e) {}
                queue.currentProcess = null;
            }
            handleSongFinish(interaction.client, interaction.guildId);
        });

        player.on('error', (error) => {
            console.error('Player error:', error.message);
            if (queue.currentProcess) {
                try { queue.currentProcess.kill(); } catch (e) {}
                queue.currentProcess = null;
            }
            handleSongFinish(interaction.client, interaction.guildId);
        });

        connection.on(VoiceConnectionStatus.Disconnected, async () => {
            try {
                await Promise.race([
                    entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                    entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
                ]);
            } catch (error) {
                destroyQueue(interaction.client, interaction.guildId);
            }
        });

        connection.subscribe(player);
        return queue;

    } catch (error) {
        console.error('Create queue error:', error);
        return null;
    }
}

// Optimized stream creation for smooth playback
function createOptimizedStream(url) {
    return new Promise((resolve, reject) => {
        // Use yt-dlp with optimized settings
        const ytdlp = spawn('yt-dlp', [
            '-f', 'bestaudio[acodec=opus]/bestaudio/best', // Prefer opus codec
            '-o', '-',
            '--no-warnings',
            '--no-call-home',
            '--no-check-certificate',
            '--prefer-free-formats',
            '--buffer-size', '16K', // Increase buffer
            url
        ], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Use ffmpeg with optimized settings for Discord
        const ffmpeg = spawn(ffmpegPath, [
            '-i', 'pipe:0',
            '-analyzeduration', '0',
            '-loglevel', '0',
            '-ar', '48000',           // Discord sample rate
            '-ac', '2',               // Stereo
            '-f', 'opus',             // Opus format (best for Discord)
            '-b:a', '128k',           // Bitrate
            '-application', 'audio',  // Optimize for audio
            '-frame_duration', '20',  // 20ms frames
            '-vbr', 'on',             // Variable bitrate
            '-compression_level', '10', // Best quality
            '-packet_loss', '3',      // Packet loss resilience
            '-fec', '1',              // Forward error correction
            'pipe:1'
        ], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        ytdlp.stdout.pipe(ffmpeg.stdin);

        // Handle errors
        ytdlp.stderr.on('data', (data) => {
            const msg = data.toString();
            if (msg.includes('ERROR')) {
                console.error('yt-dlp error:', msg);
            }
        });

        ytdlp.on('error', (err) => {
            console.error('yt-dlp spawn error:', err);
            reject(err);
        });

        ffmpeg.on('error', (err) => {
            console.error('ffmpeg spawn error:', err);
            reject(err);
        });

        // Return both for cleanup
        const stream = ffmpeg.stdout;
        stream.ytdlpProcess = ytdlp;
        stream.ffmpegProcess = ffmpeg;

        // Add error handling
        stream.on('error', (err) => {
            console.error('Stream error:', err);
        });

        resolve(stream);
    });
}

// Alternative: PCM stream (more compatible but larger)
function createPCMStream(url) {
    return new Promise((resolve, reject) => {
        const ytdlp = spawn('yt-dlp', [
            '-f', 'bestaudio/best',
            '-o', '-',
            '--no-warnings',
            '--no-call-home',
            '--no-check-certificate',
            url
        ], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        const ffmpeg = spawn(ffmpegPath, [
            '-i', 'pipe:0',
            '-analyzeduration', '0',
            '-loglevel', '0',
            '-f', 's16le',            // Raw PCM
            '-ar', '48000',           // 48kHz
            '-ac', '2',               // Stereo
            '-bufsize', '512k',       // Larger buffer
            'pipe:1'
        ], {
            stdio: ['pipe', 'pipe', 'pipe'],
            highWaterMark: 1024 * 1024 * 10 // 10MB buffer
        });

        ytdlp.stdout.pipe(ffmpeg.stdin);

        ytdlp.stderr.on('data', (data) => {
            const msg = data.toString();
            if (msg.includes('ERROR')) {
                console.error('yt-dlp:', msg);
            }
        });

        ytdlp.on('error', reject);
        ffmpeg.on('error', reject);

        const stream = ffmpeg.stdout;
        stream.ytdlpProcess = ytdlp;
        stream.ffmpegProcess = ffmpeg;

        resolve(stream);
    });
}

async function playCurrentSong(client, guildId) {
    const queue = client.musicQueue.get(guildId);
    if (!queue || queue.songs.length === 0) return false;

    const song = queue.songs[0];

    try {
        console.log(`🎵 Streaming: ${song.title}`);

        // Try Opus stream first (better quality, less bandwidth)
        let stream;
        let streamType;

        try {
            stream = await createOptimizedStream(song.url);
            streamType = StreamType.OggOpus;
            console.log('   Using Opus stream');
        } catch (e) {
            console.log('   Opus failed, using PCM stream');
            stream = await createPCMStream(song.url);
            streamType = StreamType.Raw;
        }

        // Store processes for cleanup
        queue.currentProcess = {
            kill: () => {
                try {
                    if (stream.ytdlpProcess) stream.ytdlpProcess.kill('SIGKILL');
                    if (stream.ffmpegProcess) stream.ffmpegProcess.kill('SIGKILL');
                } catch (e) {}
            }
        };

        // Create audio resource with optimized settings
        const resource = createAudioResource(stream, {
            inputType: streamType,
            inlineVolume: true,
            silencePaddingFrames: 5 // Reduce padding
        });

        if (resource.volume) {
            resource.volume.setVolume(queue.volume / 100);
        }

        // Play
        queue.player.play(resource);
        queue.playing = true;

        // Update stats
        client.database.incrementStat('total_songs_played');
        client.database.incrementGuildSongs(guildId);
        client.database.logActivity(
            guildId,
            queue.textChannel?.guild?.name || 'Unknown',
            song.requestedById || 'system',
            song.requestedBy || 'System',
            'song_play',
            `Playing: ${song.title}`
        );

        // Emit updates
        if (client.io) {
            client.io.to(`guild:${guildId}`).emit('nowPlaying', { guildId, song });
            client.io.emit('statsUpdate', {
                servers: client.guilds.cache.size,
                totalSongsPlayed: client.database.getStat('total_songs_played'),
                uptime: Date.now() - client.startTime,
                activeVoiceConnections: client.musicQueue.size
            });
        }

        return true;

    } catch (error) {
        console.error('Play error:', error.message);
        return false;
    }
}

function handleSongFinish(client, guildId) {
    const queue = client.musicQueue.get(guildId);
    if (!queue) return;

    const finished = queue.songs.shift();
    if (finished?.duration) {
        client.database.updateGuildListenTime(guildId, finished.duration);
    }

    if (queue.songs.length > 0) {
        // Small delay before next song to prevent glitches
        setTimeout(() => {
            playCurrentSong(client, guildId).catch(() => {
                handleSongFinish(client, guildId);
            });
        }, 500);
    } else {
        client.database.logActivity(
            guildId,
            queue.textChannel?.guild?.name || 'Unknown',
            client.user.id,
            client.user.tag,
            'queue_end',
            'Queue finished'
        );
        destroyQueue(client, guildId);
    }
}

function destroyQueue(client, guildId) {
    const queue = client.musicQueue.get(guildId);
    if (!queue) return;

    try {
        // Kill any running processes
        if (queue.currentProcess) {
            queue.currentProcess.kill();
        }
        queue.player?.stop();
        queue.connection?.destroy();
    } catch (e) {}

    client.musicQueue.delete(guildId);

    if (client.io) {
        client.io.to(`guild:${guildId}`).emit('queueUpdate', { guildId, songs: [], playing: false });
    }
}

function emitUpdate(client, guildId, queue) {
    if (!client.io) return;
    client.io.to(`guild:${guildId}`).emit('queueUpdate', { guildId, songs: queue.songs, playing: queue.playing });
}

function nowPlayingEmbed(song) {
    const embed = new EmbedBuilder()
        .setColor('#5865f2')
        .setTitle('🎵 Now Playing')
        .setDescription(`**[${song.title}](${song.url})**`)
        .addFields(
            { name: 'Duration', value: song.durationFormatted || 'Live', inline: true },
            { name: 'Requested by', value: song.requestedBy, inline: true }
        )
        .setTimestamp();
    
    if (song.thumbnail) embed.setThumbnail(song.thumbnail);
    return embed;
}

function addedToQueueEmbed(song, position) {
    const embed = new EmbedBuilder()
        .setColor('#57f287')
        .setTitle('✅ Added to Queue')
        .setDescription(`**[${song.title}](${song.url})**`)
        .addFields(
            { name: 'Position', value: `#${position}`, inline: true },
            { name: 'Duration', value: song.durationFormatted || 'Live', inline: true }
        )
        .setTimestamp();
    
    if (song.thumbnail) embed.setThumbnail(song.thumbnail);
    return embed;
}