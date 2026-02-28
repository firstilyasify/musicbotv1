const fs = require('fs');
const path = require('path');

// Ensure data directory exists
const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

// File paths
const STATS_FILE = path.join(dataDir, 'stats.json');
const ACTIVITY_FILE = path.join(dataDir, 'activity.json');
const GUILD_STATS_FILE = path.join(dataDir, 'guild_stats.json');
const USER_STATS_FILE = path.join(dataDir, 'user_stats.json');
const PLAYLISTS_FILE = path.join(dataDir, 'playlists.json');

// ==================== Helper Functions ====================

function readJSON(filePath, defaultValue = {}) {
    try {
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error(`Error reading ${filePath}:`, error.message);
    }
    return defaultValue;
}

function writeJSON(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error(`Error writing ${filePath}:`, error.message);
        return false;
    }
}

// Initialize files with defaults if they don't exist
function initializeFiles() {
    if (!fs.existsSync(STATS_FILE)) {
        writeJSON(STATS_FILE, {
            total_songs_played: 0,
            bot_start_time: Date.now()
        });
    }
    
    if (!fs.existsSync(ACTIVITY_FILE)) {
        writeJSON(ACTIVITY_FILE, []);
    }
    
    if (!fs.existsSync(GUILD_STATS_FILE)) {
        writeJSON(GUILD_STATS_FILE, {});
    }
    
    if (!fs.existsSync(USER_STATS_FILE)) {
        writeJSON(USER_STATS_FILE, {});
    }
    
    if (!fs.existsSync(PLAYLISTS_FILE)) {
        writeJSON(PLAYLISTS_FILE, {});
    }
}

// Initialize on load
initializeFiles();

// ==================== Database Object ====================

const database = {
    // ==================== Global Stats ====================
    getStats: () => {
        return readJSON(STATS_FILE, {
            total_songs_played: 0,
            bot_start_time: Date.now()
        });
    },

    incrementStat: (key, amount = 1) => {
        const stats = readJSON(STATS_FILE, {});
        stats[key] = (stats[key] || 0) + amount;
        writeJSON(STATS_FILE, stats);
        return stats[key];
    },

    setStat: (key, value) => {
        const stats = readJSON(STATS_FILE, {});
        stats[key] = value;
        writeJSON(STATS_FILE, stats);
    },

    getStat: (key) => {
        const stats = readJSON(STATS_FILE, {});
        return stats[key] || 0;
    },

    // ==================== Activity Logging ====================
    logActivity: (guildId, guildName, userId, userName, action, details = '') => {
        const activities = readJSON(ACTIVITY_FILE, []);
        
        const newActivity = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
            guild_id: guildId,
            guild_name: guildName,
            user_id: userId,
            user_name: userName,
            action: action,
            details: details,
            timestamp: new Date().toISOString()
        };
        
        activities.unshift(newActivity);
        
        if (activities.length > 1000) {
            activities.length = 1000;
        }
        
        writeJSON(ACTIVITY_FILE, activities);
        return newActivity;
    },

    getRecentActivity: (limit = 50) => {
        const activities = readJSON(ACTIVITY_FILE, []);
        return activities.slice(0, limit);
    },

    getGuildActivity: (guildId, limit = 20) => {
        const activities = readJSON(ACTIVITY_FILE, []);
        return activities
            .filter(a => a.guild_id === guildId)
            .slice(0, limit);
    },

    getUserActivity: (userId, limit = 20) => {
        const activities = readJSON(ACTIVITY_FILE, []);
        return activities
            .filter(a => a.user_id === userId)
            .slice(0, limit);
    },

    // ==================== Guild Stats ====================
    getGuildStats: (guildId) => {
        const guildStats = readJSON(GUILD_STATS_FILE, {});
        
        if (!guildStats[guildId]) {
            guildStats[guildId] = {
                guild_id: guildId,
                songs_played: 0,
                total_listen_time: 0
            };
            writeJSON(GUILD_STATS_FILE, guildStats);
        }
        
        return guildStats[guildId];
    },

    incrementGuildSongs: (guildId) => {
        const guildStats = readJSON(GUILD_STATS_FILE, {});
        
        if (!guildStats[guildId]) {
            guildStats[guildId] = {
                guild_id: guildId,
                songs_played: 0,
                total_listen_time: 0
            };
        }
        
        guildStats[guildId].songs_played += 1;
        writeJSON(GUILD_STATS_FILE, guildStats);
        return guildStats[guildId].songs_played;
    },

    updateGuildListenTime: (guildId, seconds) => {
        const guildStats = readJSON(GUILD_STATS_FILE, {});
        
        if (!guildStats[guildId]) {
            guildStats[guildId] = {
                guild_id: guildId,
                songs_played: 0,
                total_listen_time: 0
            };
        }
        
        guildStats[guildId].total_listen_time += seconds;
        writeJSON(GUILD_STATS_FILE, guildStats);
        return guildStats[guildId].total_listen_time;
    },

    getAllGuildStats: () => {
        return readJSON(GUILD_STATS_FILE, {});
    },

    // ==================== User Stats ====================
    getUserStats: (userId, guildId) => {
        const userStats = readJSON(USER_STATS_FILE, {});
        const key = `${userId}_${guildId}`;
        
        if (!userStats[key]) {
            return {
                user_id: userId,
                guild_id: guildId,
                songs_requested: 0,
                listen_time: 0
            };
        }
        
        return userStats[key];
    },

    incrementUserSongs: (userId, guildId) => {
        const userStats = readJSON(USER_STATS_FILE, {});
        const key = `${userId}_${guildId}`;
        
        if (!userStats[key]) {
            userStats[key] = {
                user_id: userId,
                guild_id: guildId,
                songs_requested: 0,
                listen_time: 0
            };
        }
        
        userStats[key].songs_requested += 1;
        writeJSON(USER_STATS_FILE, userStats);
        return userStats[key].songs_requested;
    },

    updateUserListenTime: (userId, guildId, seconds) => {
        const userStats = readJSON(USER_STATS_FILE, {});
        const key = `${userId}_${guildId}`;
        
        if (!userStats[key]) {
            userStats[key] = {
                user_id: userId,
                guild_id: guildId,
                songs_requested: 0,
                listen_time: 0
            };
        }
        
        userStats[key].listen_time += seconds;
        writeJSON(USER_STATS_FILE, userStats);
        return userStats[key].listen_time;
    },

    getUserTotalStats: (userId) => {
        const userStats = readJSON(USER_STATS_FILE, {});
        let totalSongs = 0;
        let totalTime = 0;
        
        Object.keys(userStats).forEach(key => {
            if (key.startsWith(userId + '_')) {
                totalSongs += userStats[key].songs_requested || 0;
                totalTime += userStats[key].listen_time || 0;
            }
        });
        
        return {
            total_songs: totalSongs,
            total_listen_time: totalTime
        };
    },

    // ==================== Playlists ====================
    getPlaylists: (guildId) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        return playlists[guildId] || [];
    },

    createPlaylist: (guildId, userId, name) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            playlists[guildId] = [];
        }

        // Check if playlist with same name exists
        const exists = playlists[guildId].find(p => p.name.toLowerCase() === name.toLowerCase());
        if (exists) {
            return { error: 'Playlist with this name already exists' };
        }

        const newPlaylist = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
            name: name,
            songs: [],
            createdBy: userId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        playlists[guildId].push(newPlaylist);
        writeJSON(PLAYLISTS_FILE, playlists);
        return newPlaylist;
    },

    deletePlaylist: (guildId, playlistId) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            return false;
        }

        const index = playlists[guildId].findIndex(p => p.id === playlistId);
        if (index === -1) {
            return false;
        }

        playlists[guildId].splice(index, 1);
        writeJSON(PLAYLISTS_FILE, playlists);
        return true;
    },

    getPlaylist: (guildId, playlistId) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            return null;
        }

        return playlists[guildId].find(p => p.id === playlistId) || null;
    },

    addSongToPlaylist: (guildId, playlistId, song) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            return { error: 'Guild not found' };
        }

        const playlist = playlists[guildId].find(p => p.id === playlistId);
        if (!playlist) {
            return { error: 'Playlist not found' };
        }

        // Check if song already exists
        const exists = playlist.songs.find(s => s.url === song.url);
        if (exists) {
            return { error: 'Song already in playlist' };
        }

        playlist.songs.push({
            id: Date.now().toString(36),
            title: song.title,
            url: song.url,
            duration: song.duration || 0,
            durationFormatted: song.durationFormatted || '0:00',
            thumbnail: song.thumbnail || '',
            addedAt: new Date().toISOString()
        });

        playlist.updatedAt = new Date().toISOString();
        writeJSON(PLAYLISTS_FILE, playlists);
        return playlist;
    },

    removeSongFromPlaylist: (guildId, playlistId, songId) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            return false;
        }

        const playlist = playlists[guildId].find(p => p.id === playlistId);
        if (!playlist) {
            return false;
        }

        const index = playlist.songs.findIndex(s => s.id === songId);
        if (index === -1) {
            return false;
        }

        playlist.songs.splice(index, 1);
        playlist.updatedAt = new Date().toISOString();
        writeJSON(PLAYLISTS_FILE, playlists);
        return true;
    },

    updatePlaylistName: (guildId, playlistId, newName) => {
        const playlists = readJSON(PLAYLISTS_FILE, {});
        
        if (!playlists[guildId]) {
            return false;
        }

        const playlist = playlists[guildId].find(p => p.id === playlistId);
        if (!playlist) {
            return false;
        }

        playlist.name = newName;
        playlist.updatedAt = new Date().toISOString();
        writeJSON(PLAYLISTS_FILE, playlists);
        return true;
    },

    // ==================== Cleanup ====================
    cleanOldActivity: (daysToKeep = 30) => {
        const activities = readJSON(ACTIVITY_FILE, []);
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
        
        const filteredActivities = activities.filter(a => {
            return new Date(a.timestamp) > cutoffDate;
        });
        
        writeJSON(ACTIVITY_FILE, filteredActivities);
        return activities.length - filteredActivities.length;
    },

    // ==================== Backup ====================
    backup: () => {
        const backupDir = path.join(dataDir, 'backups');
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const files = [STATS_FILE, ACTIVITY_FILE, GUILD_STATS_FILE, USER_STATS_FILE, PLAYLISTS_FILE];
        
        files.forEach(file => {
            if (fs.existsSync(file)) {
                const filename = path.basename(file, '.json');
                const backupPath = path.join(backupDir, `${filename}_${timestamp}.json`);
                fs.copyFileSync(file, backupPath);
            }
        });
        
        return true;
    }
};

module.exports = database;