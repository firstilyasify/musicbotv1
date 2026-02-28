const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { joinVoiceChannel, entersState, VoiceConnectionStatus } = require('@discordjs/voice');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('join')
        .setDescription('Summon the bot to your voice channel'),
    
    async execute(interaction) {
        const voiceChannel = interaction.member.voice.channel;
        const db = interaction.client.database;

        if (!voiceChannel) {
            return interaction.reply({ 
                content: '❌ You need to be in a voice channel!', 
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
            const connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: interaction.guildId,
                adapterCreator: interaction.guild.voiceAdapterCreator,
                selfDeaf: true,
                selfMute: false
            });

            await entersState(connection, VoiceConnectionStatus.Ready, 30_000);

            // Log activity
            db.logActivity(
                interaction.guildId,
                interaction.guild.name,
                interaction.user.id,
                interaction.user.tag,
                'voice_join',
                `Summoned to ${voiceChannel.name}`
            );

            // Initialize empty queue if it doesn't exist to allow dashboard control
            if (!interaction.client.musicQueue.has(interaction.guildId)) {
                // We need the player creation logic here normally, 
                // but usually the queue is created when a song plays.
                // For now, we just establish connection.
            }

            return interaction.editReply(`✅ Joined **${voiceChannel.name}**! Use \`/play\` or the dashboard to start music.`);

        } catch (error) {
            console.error(error);
            return interaction.editReply('❌ Failed to join voice channel.');
        }
    },
};