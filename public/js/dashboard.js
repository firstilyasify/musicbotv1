// ==================== Dashboard JavaScript ====================

let socket;
let selectedGuildId = null;
let currentPlaylistId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeSocket();
    initializeTheme();
    initializeNavigation();
    initializeServerSelector();
    initializeControls();
    initializePlaylists();
    initializeAddSong();
    initializeModals();
    
    // Select first server by default
    const firstServer = document.querySelector('.server-chip');
    if (firstServer) {
        selectServer(firstServer.dataset.guild, firstServer);
    }
});

// ==================== Socket.IO ====================

function initializeSocket() {
    socket = io();
    
    socket.on('connect', () => {
        console.log('Connected to server');
        updateConnectionStatus(true);
    });
    
    socket.on('disconnect', () => {
        console.log('Disconnected');
        updateConnectionStatus(false);
    });
    
    socket.on('queueUpdate', (data) => {
        if (data.guildId === selectedGuildId) {
            updateQueueDisplay(data.songs, data.playing);
        }
    });
    
    socket.on('nowPlaying', (data) => {
        if (data.guildId === selectedGuildId) {
            fetchQueue(selectedGuildId);
        }
    });
    
    socket.on('playerStateChange', (data) => {
        if (data.guildId === selectedGuildId) {
            updatePlayPauseButton(data.playing);
        }
    });
    
    socket.on('statsUpdate', (stats) => {
        // Update any global stats displays
    });
}

function updateConnectionStatus(connected) {
    const el = document.getElementById('connectionStatus');
    if (el) {
        el.innerHTML = connected 
            ? '<span class="status-dot online"></span><span>Connected</span>'
            : '<span class="status-dot offline"></span><span>Disconnected</span>';
    }
}

// ==================== Server Selection ====================

function initializeServerSelector() {
    document.querySelectorAll('.server-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            selectServer(chip.dataset.guild, chip);
        });
    });
}

function selectServer(guildId, element) {
    // Update UI
    document.querySelectorAll('.server-chip').forEach(c => c.classList.remove('active'));
    if (element) element.classList.add('active');
    
    // Leave previous
    if (selectedGuildId) {
        socket.emit('leaveGuild', selectedGuildId);
    }
    
    selectedGuildId = guildId;
    
    // Join new
    socket.emit('joinGuild', guildId);
    
    // Update display
    const serverName = element?.querySelector('.chip-name')?.textContent || 'Unknown';
    document.getElementById('currentServerName').textContent = serverName;
    
    // Fetch data
    fetchQueue(guildId);
    fetchPlaylists(guildId);
}

function fetchQueue(guildId) {
    fetch(`/api/queue/${guildId}`)
        .then(res => res.json())
        .then(data => {
            updateQueueDisplay(data.songs, data.playing);
            if (data.volume !== undefined) {
                document.getElementById('volumeSlider').value = data.volume;
                document.getElementById('volumeValue').textContent = data.volume + '%';
            }
        })
        .catch(console.error);
}

// ==================== Queue Display ====================

function updateQueueDisplay(songs, playing) {
    const nowPlayingEl = document.getElementById('nowPlayingFull');
    const queueEl = document.getElementById('queueFull');
    const queueCount = document.getElementById('queueCount');
    
    queueCount.textContent = `${songs.length} songs`;
    
    if (songs.length > 0) {
        const current = songs[0];
        
        // Now Playing
        nowPlayingEl.innerHTML = `
            <div class="now-playing-display">
                <div class="np-cover-large">
                    ${current.thumbnail 
                        ? `<img src="${current.thumbnail}" alt="${current.title}">`
                        : '<i class="fas fa-music"></i>'
                    }
                </div>
                <div class="np-info-large">
                    <h3>${current.title}</h3>
                    <p class="np-artist">Requested by ${current.requestedBy}</p>
                    <div class="np-meta">
                        <span class="np-duration"><i class="fas fa-clock"></i> ${current.durationFormatted || 'Unknown'}</span>
                        <span class="np-status ${playing ? 'playing' : 'paused'}">
                            <span class="status-indicator"></span>
                            ${playing ? 'Playing' : 'Paused'}
                        </span>
                    </div>
                </div>
            </div>
        `;
        
        // Update play/pause button
        updatePlayPauseButton(playing);
        document.getElementById('timeTotal').textContent = current.durationFormatted || '0:00';
        
        // Queue
        if (songs.length > 1) {
            queueEl.innerHTML = songs.slice(1).map((song, i) => `
                <div class="queue-item" data-index="${i + 1}">
                    <span class="queue-num">${i + 2}</span>
                    <div class="queue-thumb">
                        ${song.thumbnail 
                            ? `<img src="${song.thumbnail}" alt="">`
                            : '<i class="fas fa-music"></i>'
                        }
                    </div>
                    <div class="queue-info">
                        <span class="queue-title">${song.title}</span>
                        <span class="queue-meta">${song.durationFormatted || ''} • ${song.requestedBy}</span>
                    </div>
                    <button class="queue-remove-btn" data-index="${i + 1}" title="Remove">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `).join('');
            
            // Add remove handlers
            document.querySelectorAll('.queue-remove-btn').forEach(btn => {
                btn.addEventListener('click', () => removeFromQueue(parseInt(btn.dataset.index)));
            });
        } else {
            queueEl.innerHTML = '<div class="empty-state small"><p>No more songs in queue</p></div>';
        }
    } else {
        nowPlayingEl.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="fas fa-music"></i></div>
                <h3>Nothing Playing</h3>
                <p>Use /play in Discord or add songs below</p>
            </div>
        `;
        queueEl.innerHTML = '<div class="empty-state"><i class="fas fa-list-music"></i><p>Queue is empty</p></div>';
        updatePlayPauseButton(false);
    }
}

function updatePlayPauseButton(playing) {
    const icon = document.getElementById('playPauseIcon');
    if (icon) {
        icon.className = playing ? 'fas fa-pause' : 'fas fa-play';
    }
}

// ==================== Player Controls ====================

function initializeControls() {
    // Play/Pause
    document.getElementById('btnPlayPause')?.addEventListener('click', () => {
        if (!selectedGuildId) return showToast('Select a server first', 'error');
        
        fetch(`/api/control/${selectedGuildId}/playpause`, { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    updatePlayPauseButton(data.action === 'resumed');
                } else {
                    showToast(data.error, 'error');
                }
            });
    });
    
    // Skip
    document.getElementById('btnSkip')?.addEventListener('click', () => {
        if (!selectedGuildId) return showToast('Select a server first', 'error');
        
        fetch(`/api/control/${selectedGuildId}/skip`, { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    showToast('Skipped!', 'success');
                } else {
                    showToast(data.error, 'error');
                }
            });
    });
    
    // Stop
    document.getElementById('btnStop')?.addEventListener('click', () => {
        if (!selectedGuildId) return showToast('Select a server first', 'error');
        
        if (confirm('Stop playback and clear the queue?')) {
            fetch(`/api/control/${selectedGuildId}/stop`, { method: 'POST' })
                .then(res => res.json())
                .then(data => {
                    if (data.success) {
                        showToast('Stopped!', 'success');
                    } else {
                        showToast(data.error, 'error');
                    }
                });
        }
    });
    
    // Shuffle
    document.getElementById('btnShuffle')?.addEventListener('click', () => {
        if (!selectedGuildId) return showToast('Select a server first', 'error');
        
        fetch(`/api/control/${selectedGuildId}/shuffle`, { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    showToast('Queue shuffled!', 'success');
                } else {
                    showToast(data.error, 'error');
                }
            });
    });
    
    // Volume
    const volumeSlider = document.getElementById('volumeSlider');
    const volumeValue = document.getElementById('volumeValue');
    
    volumeSlider?.addEventListener('input', () => {
        volumeValue.textContent = volumeSlider.value + '%';
    });
    
    volumeSlider?.addEventListener('change', () => {
        if (!selectedGuildId) return;
        
        fetch(`/api/control/${selectedGuildId}/volume`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ volume: volumeSlider.value })
        });
    });
}

function removeFromQueue(index) {
    if (!selectedGuildId) return;
    
    fetch(`/api/control/${selectedGuildId}/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast('Removed from queue', 'success');
        } else {
            showToast(data.error, 'error');
        }
    });
}

// ==================== Add Song ====================

function initializeAddSong() {
    const input = document.getElementById('addSongInput');
    const btn = document.getElementById('addSongBtn');
    const status = document.getElementById('addSongStatus');
    
    btn?.addEventListener('click', () => addSong());
    input?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addSong();
    });
    
    async function addSong() {
        const query = input.value.trim();
        if (!query) return showToast('Enter a URL or search term', 'error');
        if (!selectedGuildId) return showToast('Select a server first', 'error');
        
        status.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Searching...';
        btn.disabled = true;
        
        try {
            const res = await fetch(`/api/control/${selectedGuildId}/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: query })
            });
            
            const data = await res.json();
            
            if (data.success) {
                status.innerHTML = `<span class="success"><i class="fas fa-check"></i> Added: ${data.song.title}</span>`;
                input.value = '';
            } else {
                status.innerHTML = `<span class="error"><i class="fas fa-times"></i> ${data.error}</span>`;
            }
        } catch (err) {
            status.innerHTML = `<span class="error"><i class="fas fa-times"></i> Error adding song</span>`;
        }
        
        btn.disabled = false;
        setTimeout(() => { status.innerHTML = ''; }, 5000);
    }
}

// ==================== Playlists ====================

function initializePlaylists() {
    document.getElementById('createPlaylistBtn')?.addEventListener('click', () => {
        document.getElementById('createPlaylistModal').classList.add('active');
    });
    
    document.getElementById('confirmCreatePlaylist')?.addEventListener('click', () => {
        createPlaylist();
    });
    
    document.getElementById('playPlaylistBtn')?.addEventListener('click', () => {
        playPlaylist(currentPlaylistId);
    });
    
    document.getElementById('deletePlaylistBtn')?.addEventListener('click', () => {
        deletePlaylist(currentPlaylistId);
    });
    
    document.getElementById('addToPlaylistBtn')?.addEventListener('click', () => {
        addToPlaylist();
    });
}

function fetchPlaylists(guildId) {
    fetch(`/api/playlists/${guildId}`)
        .then(res => res.json())
        .then(playlists => {
            displayPlaylists(playlists);
        })
        .catch(console.error);
}

function displayPlaylists(playlists) {
    const container = document.getElementById('playlistsContent');
    
    if (playlists.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-folder-music"></i><p>No playlists yet</p></div>';
        return;
    }
    
    container.innerHTML = playlists.map(p => `
        <div class="playlist-item" data-id="${p.id}">
            <div class="playlist-icon">
                <i class="fas fa-list-music"></i>
            </div>
            <div class="playlist-info">
                <span class="playlist-name">${p.name}</span>
                <span class="playlist-count">${p.songs.length} songs</span>
            </div>
            <button class="btn btn-sm btn-outline view-playlist-btn" data-id="${p.id}">
                <i class="fas fa-eye"></i>
            </button>
        </div>
    `).join('');
    
    // Add click handlers
    document.querySelectorAll('.view-playlist-btn').forEach(btn => {
        btn.addEventListener('click', () => viewPlaylist(btn.dataset.id));
    });
}

function createPlaylist() {
    const name = document.getElementById('newPlaylistName').value.trim();
    if (!name) return showToast('Enter a playlist name', 'error');
    if (!selectedGuildId) return showToast('Select a server first', 'error');
    
    fetch(`/api/playlists/${selectedGuildId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast('Playlist created!', 'success');
            document.getElementById('createPlaylistModal').classList.remove('active');
            document.getElementById('newPlaylistName').value = '';
            fetchPlaylists(selectedGuildId);
        } else {
            showToast(data.error, 'error');
        }
    });
}

function viewPlaylist(playlistId) {
    if (!selectedGuildId) return;
    
    currentPlaylistId = playlistId;
    
    fetch(`/api/playlists/${selectedGuildId}/${playlistId}`)
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                const p = data.playlist;
                document.getElementById('viewPlaylistName').textContent = p.name;
                
                const songsEl = document.getElementById('playlistSongs');
                if (p.songs.length === 0) {
                    songsEl.innerHTML = '<div class="empty-state"><p>No songs in this playlist</p></div>';
                } else {
                    songsEl.innerHTML = p.songs.map(s => `
                        <div class="playlist-song-item">
                            <div class="ps-thumb">
                                ${s.thumbnail ? `<img src="${s.thumbnail}" alt="">` : '<i class="fas fa-music"></i>'}
                            </div>
                            <div class="ps-info">
                                <span class="ps-title">${s.title}</span>
                                <span class="ps-duration">${s.durationFormatted || ''}</span>
                            </div>
                            <button class="ps-remove" data-song-id="${s.id}" title="Remove">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    `).join('');
                    
                    // Remove handlers
                    document.querySelectorAll('.ps-remove').forEach(btn => {
                        btn.addEventListener('click', () => {
                            removeSongFromPlaylist(playlistId, btn.dataset.songId);
                        });
                    });
                }
                
                document.getElementById('viewPlaylistModal').classList.add('active');
            }
        });
}

function addToPlaylist() {
    const url = document.getElementById('addToPlaylistInput').value.trim();
    if (!url) return showToast('Enter a URL', 'error');
    if (!currentPlaylistId || !selectedGuildId) return;
    
    fetch(`/api/playlists/${selectedGuildId}/${currentPlaylistId}/songs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast('Song added to playlist!', 'success');
            document.getElementById('addToPlaylistInput').value = '';
            viewPlaylist(currentPlaylistId); // Refresh
        } else {
            showToast(data.error, 'error');
        }
    });
}

function removeSongFromPlaylist(playlistId, songId) {
    if (!selectedGuildId) return;
    
    fetch(`/api/playlists/${selectedGuildId}/${playlistId}/songs/${songId}`, {
        method: 'DELETE'
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast('Song removed', 'success');
            viewPlaylist(playlistId);
            fetchPlaylists(selectedGuildId);
        }
    });
}

function playPlaylist(playlistId) {
    if (!selectedGuildId || !playlistId) return;
    
    fetch(`/api/playlists/${selectedGuildId}/${playlistId}/play`, {
        method: 'POST'
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            showToast(`Added ${data.added} songs to queue!`, 'success');
            document.getElementById('viewPlaylistModal').classList.remove('active');
        } else {
            showToast(data.error, 'error');
        }
    });
}

function deletePlaylist(playlistId) {
    if (!selectedGuildId || !playlistId) return;
    
    if (confirm('Delete this playlist?')) {
        fetch(`/api/playlists/${selectedGuildId}/${playlistId}`, {
            method: 'DELETE'
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                showToast('Playlist deleted', 'success');
                document.getElementById('viewPlaylistModal').classList.remove('active');
                fetchPlaylists(selectedGuildId);
            }
        });
    }
}

// ==================== Theme ====================

function initializeTheme() {
    const theme = localStorage.getItem('theme') || 'system';
    applyTheme(theme);
    
    document.getElementById('themeToggle')?.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('themeDropdown').classList.toggle('active');
    });
    
    document.querySelectorAll('[data-theme]').forEach(btn => {
        btn.addEventListener('click', () => {
            applyTheme(btn.dataset.theme);
            document.getElementById('themeDropdown')?.classList.remove('active');
            document.getElementById('themeModal')?.classList.remove('active');
        });
    });
    
    document.addEventListener('click', () => {
        document.getElementById('themeDropdown')?.classList.remove('active');
    });
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    const icon = document.getElementById('themeIcon');
    if (icon) {
        icon.className = theme === 'dark' ? 'fas fa-moon' : theme === 'light' ? 'fas fa-sun' : 'fas fa-desktop';
    }
}

// ==================== Navigation ====================

function initializeNavigation() {
    document.getElementById('sidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('collapsed');
    });
    
    document.getElementById('mobileSidebarToggle')?.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('active');
    });
    
    document.getElementById('openThemeSettings')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('themeModal').classList.add('active');
    });
}

// ==================== Modals ====================

function initializeModals() {
    // Close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.modal').classList.remove('active');
        });
    });
    
    // Click outside to close
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });
}

// ==================== Toast Notifications ====================

function showToast(message, type = 'info') {
    // Remove existing toast
    document.querySelector('.toast')?.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-times-circle' : 'fa-info-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}