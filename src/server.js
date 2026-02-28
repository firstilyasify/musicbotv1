const express = require('express');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

module.exports = (client) => {
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server);
    const PORT = process.env.PORT || 3000;
    const database = client.database;

    // Passport setup
    passport.serializeUser((user, done) => done(null, user));
    passport.deserializeUser((obj, done) => done(null, obj));

    passport.use(new DiscordStrategy({
        clientID: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        callbackURL: process.env.CALLBACK_URL,
        scope: ['identify', 'guilds']
    }, (accessToken, refreshToken, profile, done) => {
        process.nextTick(() => done(null, profile));
    }));

    // Middleware
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use(express.static(path.join(__dirname, '../public')));
    
    const sessionMiddleware = session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false
    });
    
    app.use(sessionMiddleware);
    app.use(passport.initialize());
    app.use(passport.session());
    app.set('view engine', 'ejs');
    app.set('views', path.join(__dirname, '../views'));

    // Share session with Socket.IO
    io.use((socket, next) => {
        sessionMiddleware(socket.request, {}, next);
    });

    // Auth middleware
    function checkAuth(req, res, next) {
        if (req.isAuthenticated()) return next();
        res.redirect('/login');
    }

    function checkAuthAPI(req, res, next) {
        if (req.isAuthenticated()) return next();
        res.status(401).json({ error: 'Unauthorized' });
    }

    // Helper functions
    function formatTimeAgo(timestamp) {
        const now = new Date();
        const then = new Date(timestamp);
        const diff = now - then;
        
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        return `${days}d ago`;
    }

    // ==================== Routes ====================
    
    app.get('/', (req, res) => {
        const stats = {
            servers: client.guilds.cache.size,
            totalSongsPlayed: database.getStat('total_songs_played'),
            uptime: Date.now() - client.startTime,
            formattedSongs: database.getStat('total_songs_played')
        };
        
        res.render('index', { 
            user: req.user,
            stats: stats,
            botName: client.user ? client.user.username : 'Music Bot'
        });
    });

    app.get('/login', passport.authenticate('discord'));

    app.get('/callback', passport.authenticate('discord', {
        failureRedirect: '/'
    }), (req, res) => {
        database.logActivity('global', 'Dashboard', req.user.id, req.user.username, 'login', 'Logged into dashboard');
        res.redirect('/dashboard');
    });

    app.get('/logout', (req, res) => {
        if (req.user) {
            database.logActivity('global', 'Dashboard', req.user.id, req.user.username, 'logout', 'Logged out of dashboard');
        }
        req.logout(() => {
            res.redirect('/');
        });
    });

    app.get('/dashboard', checkAuth, (req, res) => {
        const userGuilds = req.user.guilds.filter(guild => {
            return client.guilds.cache.has(guild.id);
        });

        const recentActivity = database.getRecentActivity(50)
            .filter(activity => 
                userGuilds.some(g => g.id === activity.guild_id) || activity.guild_id === 'global'
            )
            .slice(0, 10)
            .map(activity => ({
                ...activity,
                timeAgo: formatTimeAgo(activity.timestamp)
            }));

        let userTotalSongs = 0;
        userGuilds.forEach(guild => {
            const stats = database.getUserStats(req.user.id, guild.id);
            userTotalSongs += stats.songs_requested;
        });

        res.render('dashboard', { 
            user: req.user, 
            guilds: userGuilds,
            client: client,
            stats: {
                totalServers: userGuilds.length,
                totalSongsInQueue: Array.from(client.musicQueue.values())
                    .filter(q => userGuilds.some(g => g.id === q.guildId))
                    .reduce((acc, q) => acc + q.songs.length, 0),
                userSongsPlayed: userTotalSongs,
                listenTime: 0
            },
            recentActivity: recentActivity
        });
    });

    // ==================== API Endpoints ====================

    // Get stats
    app.get('/api/stats', (req, res) => {
        res.json({
            servers: client.guilds.cache.size,
            totalSongsPlayed: database.getStat('total_songs_played'),
            uptime: Date.now() - client.startTime,
            activeConnections: client.musicQueue.size
        });
    });

    // Get queue
    app.get('/api/queue/:guildId', checkAuthAPI, (req, res) => {
        const queue = client.musicQueue.get(req.params.guildId);
        if (queue) {
            res.json({
                songs: queue.songs,
                playing: queue.playing,
                volume: queue.volume,
                voiceChannel: queue.voiceChannel?.name || null
            });
        } else {
            res.json({ songs: [], playing: false, volume: 100, voiceChannel: null });
        }
    });

    // Get guild stats
    app.get('/api/guild/:guildId/stats', checkAuthAPI, (req, res) => {
        const guildStats = database.getGuildStats(req.params.guildId);
        const queue = client.musicQueue.get(req.params.guildId);
        
        res.json({
            songsPlayed: guildStats.songs_played,
            totalListenTime: guildStats.total_listen_time,
            currentQueue: queue ? queue.songs.length : 0,
            isPlaying: queue ? queue.playing : false
        });
    });

    // Get activity
    app.get('/api/activity', checkAuthAPI, (req, res) => {
        const userGuilds = req.user.guilds
            .filter(g => client.guilds.cache.has(g.id))
            .map(g => g.id);
        
        const activity = database.getRecentActivity(50)
            .filter(a => userGuilds.includes(a.guild_id) || a.guild_id === 'global')
            .slice(0, 20)
            .map(a => ({
                ...a,
                timeAgo: formatTimeAgo(a.timestamp)
            }));
        
        res.json(activity);
    });

    // ==================== Music Control API ====================

    // Play/Pause
    app.post('/api/control/:guildId/playpause', checkAuthAPI, async (req, res) => {
        try {
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue) {
                return res.json({ success: false, error: 'No active queue' });
            }

            const { AudioPlayerStatus } = require('@discordjs/voice');
            
            if (queue.player.state.status === AudioPlayerStatus.Playing) {
                queue.player.pause();
                queue.playing = false;
                res.json({ success: true, action: 'paused' });
            } else if (queue.player.state.status === AudioPlayerStatus.Paused) {
                queue.player.unpause();
                queue.playing = true;
                res.json({ success: true, action: 'resumed' });
            } else {
                res.json({ success: false, error: 'Nothing to play/pause' });
            }

            // Emit update
            io.to(`guild:${req.params.guildId}`).emit('playerStateChange', {
                guildId: req.params.guildId,
                playing: queue.playing
            });
        } catch (error) {
            console.error('PlayPause error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Skip
    app.post('/api/control/:guildId/skip', checkAuthAPI, async (req, res) => {
        try {
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue || queue.songs.length === 0) {
                return res.json({ success: false, error: 'No active queue' });
            }

            queue.player.stop();
            
            database.logActivity(
                req.params.guildId,
                'Dashboard',
                req.user.id,
                req.user.username,
                'song_skip',
                'Skipped via dashboard'
            );

            res.json({ success: true, action: 'skipped' });
        } catch (error) {
            console.error('Skip error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Stop
    app.post('/api/control/:guildId/stop', checkAuthAPI, async (req, res) => {
        try {
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue) {
                return res.json({ success: false, error: 'No active queue' });
            }

            queue.songs = [];
            queue.player.stop();
            queue.connection.destroy();
            client.musicQueue.delete(req.params.guildId);

            database.logActivity(
                req.params.guildId,
                'Dashboard',
                req.user.id,
                req.user.username,
                'queue_stop',
                'Stopped via dashboard'
            );

            io.to(`guild:${req.params.guildId}`).emit('queueUpdate', {
                guildId: req.params.guildId,
                songs: [],
                playing: false
            });

            res.json({ success: true, action: 'stopped' });
        } catch (error) {
            console.error('Stop error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Shuffle
    app.post('/api/control/:guildId/shuffle', checkAuthAPI, async (req, res) => {
        try {
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue || queue.songs.length < 2) {
                return res.json({ success: false, error: 'Not enough songs to shuffle' });
            }

            // Keep first song, shuffle rest
            const currentSong = queue.songs[0];
            const restSongs = queue.songs.slice(1);
            
            // Fisher-Yates shuffle
            for (let i = restSongs.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [restSongs[i], restSongs[j]] = [restSongs[j], restSongs[i]];
            }
            
            queue.songs = [currentSong, ...restSongs];

            io.to(`guild:${req.params.guildId}`).emit('queueUpdate', {
                guildId: req.params.guildId,
                songs: queue.songs,
                playing: queue.playing
            });

            res.json({ success: true, action: 'shuffled' });
        } catch (error) {
            console.error('Shuffle error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Volume
    app.post('/api/control/:guildId/volume', checkAuthAPI, async (req, res) => {
        try {
            const { volume } = req.body;
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue) {
                return res.json({ success: false, error: 'No active queue' });
            }

            const newVolume = Math.max(0, Math.min(100, parseInt(volume)));
            queue.volume = newVolume;

            // Update current resource volume if playing
            if (queue.player.state.resource?.volume) {
                queue.player.state.resource.volume.setVolume(newVolume / 100);
            }

            res.json({ success: true, volume: newVolume });
        } catch (error) {
            console.error('Volume error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Add song to queue
    app.post('/api/control/:guildId/add', checkAuthAPI, async (req, res) => {
        try {
            const { url, title, duration, thumbnail } = req.body;
            const guildId = req.params.guildId;

            // Get guild and check user is in voice channel
            const guild = client.guilds.cache.get(guildId);
            if (!guild) {
                return res.json({ success: false, error: 'Guild not found' });
            }

            const song = {
                title: title || 'Unknown Title',
                url: url,
                duration: duration || 0,
                durationFormatted: formatDuration(duration || 0),
                thumbnail: thumbnail || '',
                requestedBy: req.user.username,
                requestedById: req.user.id
            };

            let queue = client.musicQueue.get(guildId);

            if (!queue) {
                // Need to create queue - but we need a voice channel
                // This requires the user to be in a voice channel
                return res.json({ 
                    success: false, 
                    error: 'No active queue. Please use /play command in Discord first to join a voice channel.' 
                });
            }

            queue.songs.push(song);

            database.logActivity(guildId, guild.name, req.user.id, req.user.username, 'song_add', `Added via dashboard: ${song.title}`);

            io.to(`guild:${guildId}`).emit('queueUpdate', {
                guildId: guildId,
                songs: queue.songs,
                playing: queue.playing
            });

            res.json({ success: true, song: song, position: queue.songs.length });
        } catch (error) {
            console.error('Add song error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Remove song from queue
    app.post('/api/control/:guildId/remove', checkAuthAPI, async (req, res) => {
        try {
            const { index } = req.body;
            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue) {
                return res.json({ success: false, error: 'No active queue' });
            }

            if (index < 0 || index >= queue.songs.length) {
                return res.json({ success: false, error: 'Invalid index' });
            }

            // Don't allow removing currently playing song (index 0)
            if (index === 0) {
                return res.json({ success: false, error: 'Cannot remove currently playing song. Use skip instead.' });
            }

            queue.songs.splice(index, 1);

            io.to(`guild:${req.params.guildId}`).emit('queueUpdate', {
                guildId: req.params.guildId,
                songs: queue.songs,
                playing: queue.playing
            });

            res.json({ success: true, action: 'removed' });
        } catch (error) {
            console.error('Remove error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // ==================== Playlist API ====================

    // Get all playlists for a guild
    app.get('/api/playlists/:guildId', checkAuthAPI, (req, res) => {
        const playlists = database.getPlaylists(req.params.guildId);
        res.json(playlists);
    });

    // Create playlist
    app.post('/api/playlists/:guildId', checkAuthAPI, (req, res) => {
        const { name } = req.body;
        
        if (!name || name.trim().length === 0) {
            return res.json({ success: false, error: 'Playlist name is required' });
        }

        const result = database.createPlaylist(req.params.guildId, req.user.id, name.trim());
        
        if (result.error) {
            return res.json({ success: false, error: result.error });
        }

        res.json({ success: true, playlist: result });
    });

    // Delete playlist
    app.delete('/api/playlists/:guildId/:playlistId', checkAuthAPI, (req, res) => {
        const success = database.deletePlaylist(req.params.guildId, req.params.playlistId);
        res.json({ success });
    });

    // Get single playlist
    app.get('/api/playlists/:guildId/:playlistId', checkAuthAPI, (req, res) => {
        const playlist = database.getPlaylist(req.params.guildId, req.params.playlistId);
        
        if (!playlist) {
            return res.json({ success: false, error: 'Playlist not found' });
        }

        res.json({ success: true, playlist });
    });

    // Add song to playlist
    app.post('/api/playlists/:guildId/:playlistId/songs', checkAuthAPI, async (req, res) => {
        try {
            const { url } = req.body;
            
            if (!url) {
                return res.json({ success: false, error: 'URL is required' });
            }

            // Get song info
            const YouTube = require('youtube-sr').default;
            let songInfo = null;

            const ytUrlRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
            
            if (ytUrlRegex.test(url)) {
                // Direct URL - get info
                try {
                    const results = await YouTube.getVideo(url);
                    if (results) {
                        songInfo = {
                            title: results.title,
                            url: url,
                            duration: Math.floor((results.duration || 0) / 1000),
                            durationFormatted: results.durationFormatted || '0:00',
                            thumbnail: results.thumbnail?.url || ''
                        };
                    }
                } catch (e) {
                    songInfo = {
                        title: 'Unknown Title',
                        url: url,
                        duration: 0,
                        durationFormatted: '0:00',
                        thumbnail: ''
                    };
                }
            } else {
                // Search
                const results = await YouTube.search(url, { limit: 1, type: 'video' });
                if (results && results.length > 0) {
                    const video = results[0];
                    songInfo = {
                        title: video.title,
                        url: video.url,
                        duration: Math.floor((video.duration || 0) / 1000),
                        durationFormatted: video.durationFormatted || '0:00',
                        thumbnail: video.thumbnail?.url || ''
                    };
                }
            }

            if (!songInfo) {
                return res.json({ success: false, error: 'Could not find song' });
            }

            const result = database.addSongToPlaylist(req.params.guildId, req.params.playlistId, songInfo);
            
            if (result.error) {
                return res.json({ success: false, error: result.error });
            }

            res.json({ success: true, playlist: result });
        } catch (error) {
            console.error('Add to playlist error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Remove song from playlist
    app.delete('/api/playlists/:guildId/:playlistId/songs/:songId', checkAuthAPI, (req, res) => {
        const success = database.removeSongFromPlaylist(
            req.params.guildId,
            req.params.playlistId,
            req.params.songId
        );
        res.json({ success });
    });

    // Play playlist
    app.post('/api/playlists/:guildId/:playlistId/play', checkAuthAPI, async (req, res) => {
        try {
            const playlist = database.getPlaylist(req.params.guildId, req.params.playlistId);
            
            if (!playlist) {
                return res.json({ success: false, error: 'Playlist not found' });
            }

            if (playlist.songs.length === 0) {
                return res.json({ success: false, error: 'Playlist is empty' });
            }

            const queue = client.musicQueue.get(req.params.guildId);
            
            if (!queue) {
                return res.json({ 
                    success: false, 
                    error: 'No active queue. Please use /play command in Discord first to join a voice channel.' 
                });
            }

            // Add all songs to queue
            const songsToAdd = playlist.songs.map(song => ({
                ...song,
                requestedBy: req.user.username,
                requestedById: req.user.id
            }));

            queue.songs.push(...songsToAdd);

            database.logActivity(
                req.params.guildId,
                'Dashboard',
                req.user.id,
                req.user.username,
                'playlist_play',
                `Playing playlist: ${playlist.name} (${songsToAdd.length} songs)`
            );

            io.to(`guild:${req.params.guildId}`).emit('queueUpdate', {
                guildId: req.params.guildId,
                songs: queue.songs,
                playing: queue.playing
            });

            res.json({ success: true, added: songsToAdd.length });
        } catch (error) {
            console.error('Play playlist error:', error);
            res.json({ success: false, error: error.message });
        }
    });

    // Helper function
    function formatDuration(seconds) {
        if (!seconds || seconds === 0) return 'Live';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    // ==================== Socket.IO ====================
    io.on('connection', (socket) => {
        console.log('Dashboard client connected');

        socket.emit('statsUpdate', {
            servers: client.guilds.cache.size,
            totalSongsPlayed: database.getStat('total_songs_played'),
            uptime: Date.now() - client.startTime,
            activeVoiceConnections: client.musicQueue.size
        });

        socket.on('joinGuild', (guildId) => {
            socket.join(`guild:${guildId}`);
            const queue = client.musicQueue.get(guildId);
            socket.emit('queueUpdate', {
                guildId: guildId,
                songs: queue ? queue.songs : [],
                playing: queue ? queue.playing : false
            });
        });

        socket.on('leaveGuild', (guildId) => {
            socket.leave(`guild:${guildId}`);
        });

        socket.on('disconnect', () => {
            console.log('Dashboard client disconnected');
        });
    });

    app.set('io', io);

    server.listen(PORT, () => {
        console.log(`Dashboard running on http://localhost:${PORT}`);
    });

    return { server, io };
};