const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, AudioPlayerStatus, NoSubscriberBehavior, VoiceConnectionStatus, entersState } = require('@discordjs/voice');

// Import the play function from your main play command logic 
// Note: We need to replicate the queue creation logic here since we can't easily import it from another command file without restructuring.
const { createAudioResource, StreamType } = require('@discordjs/voice');
const play = require('play-dl');
const { spawn } = require('child_process');

// Get ffmpeg path
let ffmpegPath;
try { ffmpegPath = require('ffmpeg-static'); } catch (e) { ffmpegPath = 'ffmpeg'; }

module.exports = {
    data: new SlashCommandBuilder()
        .setName('playlist')
        .setDescription('Play a saved playlist from the dashboard')
        .addStringOption(option =>
            option.setName('name')
                .setDescription('The name of the playlist')
                .setRequired(true)
                .setAutocomplete(true)), // Enables autocomplete

    // Handle Autocomplete
    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused();
        const db = interaction.client.database;
        const playlists = db.getPlaylists(interaction.guildId) || [];
        
        const filtered = playlists.filter(p => p.name.toLowerCase().includes(focusedValue.toLowerCase()));
        
        await interaction.respond(
            filtered.slice(0, 25).map(p => ({ name: `${p.name} (${p.songs.length} songs)`, value: p.id }))
        );
    },

    async execute(interaction) {
        const playlistId = interaction.options.getString('name');
        const voiceChannel = interaction.member.voice.channel;
        const db = interaction.client.database;

        if (!voiceChannel) {
            return interaction.reply({ content: '❌ Join a voice channel first!', flags: MessageFlags.Ephemeral });
        }

        // Get Playlist
        const playlist = db.getPlaylist(interaction.guildId, playlistId);
        
        // If user typed name manually instead of selecting ID
        if (!playlist) {
            const playlists = db.getPlaylists(interaction.guildId);
            const found = playlists.find(p => p.name.toLowerCase() === playlistId.toLowerCase());
            if (!found) return interaction.reply({ content: '❌ Playlist not found!', flags: MessageFlags.Ephemeral });
        }

        if (playlist.songs.length === 0) {
            return interaction.reply({ content: '❌ This playlist is empty!', flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply();

        let queue = interaction.client.musicQueue.get(interaction.guildId);

        // Join Voice if not already
        if (!queue) {
            queue = await createMusicQueue(interaction, voiceChannel);
            if (!queue) return interaction.editReply('❌ Failed to join voice channel.');
            interaction.client.musicQueue.set(interaction.guildId, queue);
        }

        // Add songs to queue
        const songsToAdd = playlist.songs.map(s => ({
            title: s.title,
            url: s.url,
            duration: s.duration,
            durationFormatted: s.durationFormatted,
            thumbnail: s.thumbnail,
            requestedBy: interaction.user.tag,
            requestedById: interaction.user.id
        }));

        queue.songs.push(...songsToAdd);

        // Update Dashboard
        if (interaction.client.io) {
            interaction.client.io.to(`guild:${interaction.guildId}`).emit('queueUpdate', {
                guildId: interaction.guildId,
                songs: queue.songs,
                playing: queue.playing
            });
        }

        // Start playing if idle
        if (!queue.playing && queue.songs.length === songsToAdd.length) {
            playNextSong(interaction.client, interaction.guildId);
        }

        const embed = new EmbedBuilder()
            .setColor('#5865f2')
            .setTitle('💿 Playlist Loaded')
            .setDescription(`Loaded **${playlist.name}**`)
            .addFields({ name: 'Songs Added', value: `${songsToAdd.length}`, inline: true })
            .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
    }
};

// --- Helper Functions (Replicated from optimized play.js) ---

async function createMusicQueue(interaction, voiceChannel) {
    try {
        const connection = joinVoiceChannel({
            channelId: voiceChannel.id,
            guildId: interaction.guildId,
            adapterCreator: interaction.guild.voiceAdapterCreator,
            selfDeaf: true
        });
        await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
        
        const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play } });
        const queue = {
            guildId: interaction.guildId,
            voiceChannel,
            textChannel: interaction.channel,
            connection,
            player,
            songs: [],
            playing: false,
            volume: 100
        };

        player.on(AudioPlayerStatus.Idle, () => {
            const finished = queue.songs.shift();
            if (queue.songs.length > 0) playNextSong(interaction.client, interaction.guildId);
            else {
                // Emit update for empty queue
                if(interaction.client.io) interaction.client.io.to(`guild:${interaction.guildId}`).emit('queueUpdate', { guildId: interaction.guildId, songs: [], playing: false });
            }
        });

        connection.subscribe(player);
        return queue;
    } catch (e) {
        console.error(e);
        return null;
    }
}

// Minimal play function for playlist logic
async function playNextSong(client, guildId) {
    const queue = client.musicQueue.get(guildId);
    if (!queue || queue.songs.length === 0) return;
    
    const song = queue.songs[0];
    
    try {
        // Use play-dl or yt-dlp logic here. 
        // Assuming play-dl for simplicity in this snippet, but stick to what works in your main play.js
        const stream = await play.stream(song.url); 
        const resource = createAudioResource(stream.stream, { inputType: stream.type, inlineVolume: true });
        resource.volume.setVolume(queue.volume / 100);
        queue.player.play(resource);
        queue.playing = true;
        
        if (client.io) {
            client.io.to(`guild:${guildId}`).emit('nowPlaying', { guildId, song });
            client.io.to(`guild:${guildId}`).emit('queueUpdate', { guildId, songs: queue.songs, playing: true });
        }
    } catch (e) {
        console.error('Playlist play error:', e);
        queue.songs.shift();
        playNextSong(client, guildId);
    }
}