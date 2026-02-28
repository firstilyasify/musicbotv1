const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the music queue')
        .addIntegerOption(option =>
            option.setName('page')
                .setDescription('Page number')
                .setRequired(false)),
    async execute(interaction) {
        const queue = interaction.client.musicQueue.get(interaction.guildId);

        if (!queue || queue.songs.length === 0) {
            return interaction.reply({ 
                content: '📭 The queue is empty!', 
                ephemeral: true 
            });
        }

        const page = interaction.options.getInteger('page') || 1;
        const songsPerPage = 10;
        const totalPages = Math.ceil(queue.songs.length / songsPerPage);
        const currentPage = Math.min(Math.max(page, 1), totalPages);
        
        const startIndex = (currentPage - 1) * songsPerPage;
        const endIndex = startIndex + songsPerPage;
        const currentSongs = queue.songs.slice(startIndex, endIndex);

        const nowPlaying = queue.songs[0];
        
        let description = '';
        
        if (currentPage === 1 && nowPlaying) {
            description += `**Now Playing:**\n🎵 [${nowPlaying.title}](${nowPlaying.url}) - \`${nowPlaying.durationFormatted || 'Unknown'}\`\n\n`;
            description += `**Up Next:**\n`;
        }

        currentSongs.forEach((song, index) => {
            if (currentPage === 1 && index === 0) return; // Skip now playing
            const position = startIndex + index;
            description += `\`${position}.\` [${song.title}](${song.url}) - \`${song.durationFormatted || 'Unknown'}\`\n`;
        });

        if (queue.songs.length === 1) {
            description += '*No more songs in queue*';
        }

        // Calculate total duration
        const totalDuration = queue.songs.reduce((acc, song) => acc + (song.duration || 0), 0);
        const hours = Math.floor(totalDuration / 3600);
        const minutes = Math.floor((totalDuration % 3600) / 60);
        const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

        const embed = new EmbedBuilder()
            .setColor('#5865f2')
            .setTitle('🎶 Music Queue')
            .setDescription(description)
            .setFooter({ 
                text: `Page ${currentPage}/${totalPages} • ${queue.songs.length} songs • ${durationStr} total` 
            })
            .setTimestamp();

        interaction.reply({ embeds: [embed] });
    },
};