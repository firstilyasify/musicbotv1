document.addEventListener('DOMContentLoaded', () => {
    // ==================== Theme Management ====================
    const themeToggle = document.getElementById('themeToggle');
    const themeDropdown = document.getElementById('themeDropdown');
    const themeIcon = document.getElementById('themeIcon');
    const themeModal = document.getElementById('themeModal');
    const openThemeSettings = document.getElementById('openThemeSettings');
    const closeThemeModal = document.getElementById('closeThemeModal');
    const html = document.documentElement;
    
    // Get saved theme or default to system
    let currentTheme = localStorage.getItem('theme') || 'system';
    
    // Apply theme on load
    applyTheme(currentTheme);
    
    function applyTheme(theme) {
        currentTheme = theme;
        html.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        updateThemeIcon(theme);
        updateActiveThemeButton(theme);
    }
    
    function updateThemeIcon(theme) {
        if (!themeIcon) return;
        
        let iconClass = 'fa-sun';
        
        if (theme === 'dark') {
            iconClass = 'fa-moon';
        } else if (theme === 'system') {
            iconClass = 'fa-desktop';
        }
        
        themeIcon.className = `fas ${iconClass}`;
    }
    
    function updateActiveThemeButton(theme) {
        document.querySelectorAll('.theme-dropdown button, .theme-option').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.theme === theme) {
                btn.classList.add('active');
            }
        });
    }
    
    // Theme toggle button click
    if (themeToggle) {
        themeToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (themeDropdown) {
                themeDropdown.classList.toggle('active');
            }
        });
    }
    
    // Theme dropdown button clicks
    document.querySelectorAll('.theme-dropdown button, .theme-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const theme = btn.dataset.theme;
            applyTheme(theme);
            if (themeDropdown) {
                themeDropdown.classList.remove('active');
            }
            if (themeModal) {
                themeModal.classList.remove('active');
            }
        });
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (themeDropdown && !e.target.closest('.theme-switcher')) {
            themeDropdown.classList.remove('active');
        }
    });
    
    // Theme modal
    if (openThemeSettings) {
        openThemeSettings.addEventListener('click', (e) => {
            e.preventDefault();
            if (themeModal) {
                themeModal.classList.add('active');
            }
        });
    }
    
    if (closeThemeModal) {
        closeThemeModal.addEventListener('click', () => {
            if (themeModal) {
                themeModal.classList.remove('active');
            }
        });
    }
    
    if (themeModal) {
        themeModal.addEventListener('click', (e) => {
            if (e.target === themeModal) {
                themeModal.classList.remove('active');
            }
        });
    }
    
    // ==================== Mobile Menu ====================
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('active');
        });
    }
    
    // ==================== Sidebar Toggle ====================
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mobileSidebarToggle = document.getElementById('mobileSidebarToggle');
    
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
        });
        
        // Restore sidebar state
        if (localStorage.getItem('sidebarCollapsed') === 'true') {
            sidebar.classList.add('collapsed');
        }
    }
    
    if (mobileSidebarToggle && sidebar) {
        mobileSidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('active');
        });
        
        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768) {
                if (!sidebar.contains(e.target) && !mobileSidebarToggle.contains(e.target)) {
                    sidebar.classList.remove('active');
                }
            }
        });
    }
    
    // ==================== Navigation Sections ====================
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    const sections = {
        overview: ['welcome-section', 'stats-grid', 'dashboard-grid'],
        servers: ['servers-section'],
        nowplaying: ['nowplaying-section'],
        queue: ['queue-section'],
        preferences: ['preferences-section']
    };
    
    // Create additional sections if they don't exist
    createSections();
    
    function createSections() {
        const dashboardContent = document.querySelector('.dashboard-content');
        if (!dashboardContent) return;
        
        // Servers Section
        if (!document.getElementById('servers-section')) {
            const serversSection = document.createElement('section');
            serversSection.id = 'servers-section';
            serversSection.className = 'content-section';
            serversSection.style.display = 'none';
            serversSection.innerHTML = `
                <div class="section-title">
                    <h2><i class="fas fa-server"></i> Your Servers</h2>
                    <p>Manage your Discord servers with the bot</p>
                </div>
                <div class="servers-full-list" id="serversFullList">
                    <!-- Will be populated dynamically -->
                </div>
            `;
            dashboardContent.appendChild(serversSection);
        }
        
        // Now Playing Section
        if (!document.getElementById('nowplaying-section')) {
            const nowplayingSection = document.createElement('section');
            nowplayingSection.id = 'nowplaying-section';
            nowplayingSection.className = 'content-section';
            nowplayingSection.style.display = 'none';
            nowplayingSection.innerHTML = `
                <div class="section-title">
                    <h2><i class="fas fa-music"></i> Now Playing</h2>
                    <p>Currently playing music across your servers</p>
                </div>
                <div class="nowplaying-full" id="nowplayingFull">
                    <div class="empty-state">
                        <div class="empty-icon">
                            <i class="fas fa-music"></i>
                        </div>
                        <h3>Nothing Playing</h3>
                        <p>Select a server from the sidebar to see what's playing</p>
                    </div>
                </div>
            `;
            dashboardContent.appendChild(nowplayingSection);
        }
        
        // Queue Section
        if (!document.getElementById('queue-section')) {
            const queueSection = document.createElement('section');
            queueSection.id = 'queue-section';
            queueSection.className = 'content-section';
            queueSection.style.display = 'none';
            queueSection.innerHTML = `
                <div class="section-title">
                    <h2><i class="fas fa-list"></i> Music Queue</h2>
                    <p>View and manage your music queue</p>
                </div>
                <div class="queue-full" id="queueFull">
                    <div class="empty-state">
                        <div class="empty-icon">
                            <i class="fas fa-list"></i>
                        </div>
                        <h3>Queue Empty</h3>
                        <p>Select a server to view its queue</p>
                    </div>
                </div>
            `;
            dashboardContent.appendChild(queueSection);
        }
        
        // Preferences Section
        if (!document.getElementById('preferences-section')) {
            const preferencesSection = document.createElement('section');
            preferencesSection.id = 'preferences-section';
            preferencesSection.className = 'content-section';
            preferencesSection.style.display = 'none';
            preferencesSection.innerHTML = `
                <div class="section-title">
                    <h2><i class="fas fa-cog"></i> Preferences</h2>
                    <p>Customize your dashboard experience</p>
                </div>
                <div class="preferences-grid">
                    <div class="preference-card">
                        <div class="preference-header">
                            <i class="fas fa-palette"></i>
                            <h3>Theme</h3>
                        </div>
                        <p>Choose your preferred color theme</p>
                        <div class="preference-options theme-options-inline">
                            <button class="pref-btn" data-theme="light">
                                <i class="fas fa-sun"></i> Light
                            </button>
                            <button class="pref-btn" data-theme="dark">
                                <i class="fas fa-moon"></i> Dark
                            </button>
                            <button class="pref-btn" data-theme="system">
                                <i class="fas fa-desktop"></i> System
                            </button>
                        </div>
                    </div>
                    <div class="preference-card">
                        <div class="preference-header">
                            <i class="fas fa-bell"></i>
                            <h3>Notifications</h3>
                        </div>
                        <p>Configure notification settings</p>
                        <div class="preference-toggle">
                            <label class="toggle-switch">
                                <input type="checkbox" id="notifyNewSong" checked>
                                <span class="toggle-slider"></span>
                            </label>
                            <span>New song notifications</span>
                        </div>
                        <div class="preference-toggle">
                            <label class="toggle-switch">
                                <input type="checkbox" id="notifyQueueEnd" checked>
                                <span class="toggle-slider"></span>
                            </label>
                            <span>Queue end notifications</span>
                        </div>
                    </div>
                    <div class="preference-card">
                        <div class="preference-header">
                            <i class="fas fa-volume-high"></i>
                            <h3>Default Volume</h3>
                        </div>
                        <p>Set default playback volume</p>
                        <div class="volume-preference">
                            <input type="range" min="0" max="100" value="75" id="defaultVolume">
                            <span id="volumeValue">75%</span>
                        </div>
                    </div>
                    <div class="preference-card">
                        <div class="preference-header">
                            <i class="fas fa-database"></i>
                            <h3>Data</h3>
                        </div>
                        <p>Manage your data and cache</p>
                        <button class="btn btn-outline" id="clearCache">
                            <i class="fas fa-trash"></i> Clear Local Cache
                        </button>
                    </div>
                </div>
            `;
            dashboardContent.appendChild(preferencesSection);
            
            // Add preference event listeners
            setupPreferences();
        }
    }
    
    function setupPreferences() {
        // Theme buttons in preferences
        document.querySelectorAll('.theme-options-inline .pref-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                applyTheme(btn.dataset.theme);
                document.querySelectorAll('.theme-options-inline .pref-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
            
            // Set initial active state
            if (btn.dataset.theme === currentTheme) {
                btn.classList.add('active');
            }
        });
        
        // Volume slider
        const volumeSlider = document.getElementById('defaultVolume');
        const volumeValue = document.getElementById('volumeValue');
        if (volumeSlider && volumeValue) {
            const savedVolume = localStorage.getItem('defaultVolume') || 75;
            volumeSlider.value = savedVolume;
            volumeValue.textContent = savedVolume + '%';
            
            volumeSlider.addEventListener('input', () => {
                volumeValue.textContent = volumeSlider.value + '%';
                localStorage.setItem('defaultVolume', volumeSlider.value);
            });
        }
        
        // Clear cache button
        const clearCacheBtn = document.getElementById('clearCache');
        if (clearCacheBtn) {
            clearCacheBtn.addEventListener('click', () => {
                localStorage.clear();
                sessionStorage.clear();
                alert('Cache cleared! The page will reload.');
                location.reload();
            });
        }
    }
    
    function showSection(sectionName) {
        // Hide all sections
        document.querySelectorAll('.welcome-section, .stats-grid, .dashboard-grid, .content-section').forEach(el => {
            el.style.display = 'none';
        });
        
        // Show selected section
        if (sectionName === 'overview') {
            document.querySelector('.welcome-section')?.style && (document.querySelector('.welcome-section').style.display = 'block');
            document.querySelector('.stats-grid')?.style && (document.querySelector('.stats-grid').style.display = 'grid');
            document.querySelector('.dashboard-grid')?.style && (document.querySelector('.dashboard-grid').style.display = 'grid');
        } else {
            const section = document.getElementById(`${sectionName}-section`);
            if (section) {
                section.style.display = 'block';
                
                // Populate section content
                if (sectionName === 'servers') {
                    populateServersSection();
                }
            }
        }
        
        // Update active nav item
        navItems.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.section === sectionName) {
                item.classList.add('active');
            }
        });
        
        // Save current section
        localStorage.setItem('currentSection', sectionName);
    }
    
    function populateServersSection() {
        const serversList = document.getElementById('serversFullList');
        const sidebarServers = document.querySelectorAll('.servers-list .server-item');
        
        if (!serversList || sidebarServers.length === 0) return;
        
        let html = '<div class="servers-grid">';
        
        sidebarServers.forEach(server => {
            const guildId = server.dataset.guild;
            const name = server.querySelector('.server-name')?.textContent || 'Unknown';
            const icon = server.querySelector('.server-icon img')?.src;
            const placeholder = server.querySelector('.server-icon-placeholder')?.textContent;
            
            html += `
                <div class="server-card" data-guild="${guildId}">
                    <div class="server-card-icon">
                        ${icon ? `<img src="${icon}" alt="${name}">` : `<div class="icon-placeholder">${placeholder || name.charAt(0)}</div>`}
                    </div>
                    <div class="server-card-info">
                        <h3>${name}</h3>
                        <span class="server-card-status" id="card-status-${guildId}">
                            <span class="status-dot"></span> Loading...
                        </span>
                    </div>
                    <div class="server-card-actions">
                        <button class="btn btn-sm btn-primary view-server-btn" data-guild="${guildId}">
                            <i class="fas fa-eye"></i> View
                        </button>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        serversList.innerHTML = html;
        
        // Add click handlers
        document.querySelectorAll('.view-server-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const guildId = btn.dataset.guild;
                const serverItem = document.querySelector(`.servers-list .server-item[data-guild="${guildId}"]`);
                if (serverItem) {
                    selectServer(guildId, serverItem);
                    showSection('overview');
                }
            });
        });
        
        // Fetch status for each server
        sidebarServers.forEach(server => {
            const guildId = server.dataset.guild;
            fetchServerStatus(guildId);
        });
    }
    
    function fetchServerStatus(guildId) {
        fetch(`/api/guild/${guildId}/stats`)
            .then(res => res.json())
            .then(data => {
                const statusEl = document.getElementById(`card-status-${guildId}`);
                if (statusEl) {
                    if (data.isPlaying) {
                        statusEl.innerHTML = '<span class="status-dot online"></span> Playing';
                    } else if (data.currentQueue > 0) {
                        statusEl.innerHTML = '<span class="status-dot idle"></span> Paused';
                    } else {
                        statusEl.innerHTML = '<span class="status-dot"></span> Idle';
                    }
                }
            })
            .catch(() => {
                const statusEl = document.getElementById(`card-status-${guildId}`);
                if (statusEl) {
                    statusEl.innerHTML = '<span class="status-dot"></span> Unknown';
                }
            });
    }
    
    // Navigation click handlers
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            if (section) {
                showSection(section);
            }
        });
    });
    
    // Restore last section
    const savedSection = localStorage.getItem('currentSection');
    if (savedSection && document.querySelector(`.nav-item[data-section="${savedSection}"]`)) {
        showSection(savedSection);
    }
    
    // ==================== Smooth Scroll ====================
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // ==================== Animation on Scroll ====================
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-in');
            }
        });
    }, observerOptions);
    
    document.querySelectorAll('.feature-card, .command-card, .stat-card').forEach(el => {
        observer.observe(el);
    });
});

// ==================== Global Functions for Dashboard ====================

let socket;
let selectedGuildId = null;
let notifications = [];

// Initialize socket connection
if (typeof io !== 'undefined') {
    socket = io();
    
    socket.on('connect', () => {
        console.log('Connected to server');
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            statusEl.innerHTML = `<span class="status-dot online"></span><span>Connected</span>`;
        }
    });
    
    socket.on('disconnect', () => {
        console.log('Disconnected from server');
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            statusEl.innerHTML = `<span class="status-dot offline"></span><span>Disconnected</span>`;
        }
    });
    
    socket.on('queueUpdate', (data) => {
        if (data.guildId === selectedGuildId) {
            updateQueueDisplay(data);
        }
    });
    
    socket.on('nowPlaying', (data) => {
        if (data.guildId === selectedGuildId) {
            fetchQueue(selectedGuildId);
        }
        addNotification({
            title: 'Now Playing',
            message: data.song.title,
            icon: 'fa-play',
            time: new Date()
        });
    });
    
    socket.on('playerStateChange', (data) => {
        if (data.guildId === selectedGuildId) {
            const playPauseIcon = document.getElementById('playPauseIcon');
            if (playPauseIcon) {
                playPauseIcon.className = data.state === 'playing' ? 'fas fa-pause' : 'fas fa-play';
            }
        }
    });
    
    socket.on('newActivity', (activity) => {
        addActivityToList(activity);
    });
    
    socket.on('statsUpdate', (stats) => {
        updateGlobalStats(stats);
    });
}

function updateGlobalStats(stats) {
    // Update any stats displays
    const serverCount = document.getElementById('serverCount');
    const songsCount = document.getElementById('songsCount');
    const liveServers = document.getElementById('liveServers');
    const liveSongs = document.getElementById('liveSongs');
    const liveConnections = document.getElementById('liveConnections');
    const liveUptime = document.getElementById('liveUptime');
    
    if (serverCount) serverCount.textContent = stats.servers;
    if (songsCount) songsCount.textContent = formatNumber(stats.totalSongsPlayed);
    if (liveServers) liveServers.textContent = stats.servers;
    if (liveSongs) liveSongs.textContent = stats.totalSongsPlayed;
    if (liveConnections) liveConnections.textContent = stats.activeVoiceConnections;
    if (liveUptime) liveUptime.textContent = formatUptime(stats.uptime);
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

function formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
}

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

function getActivityIcon(action) {
    const icons = {
        'song_play': 'fa-play',
        'song_add': 'fa-plus',
        'song_skip': 'fa-forward',
        'song_pause': 'fa-pause',
        'song_resume': 'fa-play',
        'voice_join': 'fa-sign-in-alt',
        'voice_leave': 'fa-sign-out-alt',
        'queue_stop': 'fa-stop',
        'queue_end': 'fa-flag-checkered',
        'guild_join': 'fa-server',
        'guild_leave': 'fa-door-open',
        'bot_start': 'fa-power-off',
        'login': 'fa-user',
        'logout': 'fa-user-slash'
    };
    return icons[action] || 'fa-circle';
}

// Server selection
function selectServer(guildId, element) {
    // Update UI
    document.querySelectorAll('.server-item').forEach(s => s.classList.remove('active'));
    if (element) element.classList.add('active');
    
    // Leave previous guild room
    if (selectedGuildId && socket) {
        socket.emit('leaveGuild', selectedGuildId);
    }
    
    selectedGuildId = guildId;
    
    // Join new guild room
    if (socket) {
        socket.emit('joinGuild', guildId);
    }
    
    // Update server name display
    const serverName = element ? element.querySelector('.server-name').textContent : 'Unknown';
    const selectedServerName = document.getElementById('selectedServerName');
    if (selectedServerName) {
        selectedServerName.textContent = serverName;
    }
    
    // Fetch queue
    fetchQueue(guildId);
    
    // Fetch guild stats
    fetchGuildStats(guildId);
}

function fetchQueue(guildId) {
    fetch(`/api/queue/${guildId}`)
        .then(res => res.json())
        .then(data => {
            updateQueueDisplay(data);
        })
        .catch(console.error);
}

function fetchGuildStats(guildId) {
    fetch(`/api/guild/${guildId}/stats`)
        .then(res => res.json())
        .then(data => {
            const statusEl = document.getElementById(`server-status-${guildId}`);
            if (statusEl) {
                const dot = statusEl.querySelector('.status-dot');
                const text = statusEl.querySelector('.status-text');
                if (data.isPlaying) {
                    if (dot) dot.classList.add('online');
                    if (text) text.textContent = 'Playing';
                } else if (data.currentQueue > 0) {
                    if (dot) dot.classList.add('idle');
                    if (text) text.textContent = 'Paused';
                } else {
                    if (dot) dot.classList.remove('online', 'idle');
                    if (text) text.textContent = 'Idle';
                }
            }
        })
        .catch(console.error);
}

function updateQueueDisplay(data) {
    const queueContainer = document.getElementById('queueContainer');
    const nowPlayingContent = document.getElementById('nowPlayingContent');
    const queueCount = document.getElementById('queueCount');
    const queueFull = document.getElementById('queueFull');
    const nowplayingFull = document.getElementById('nowplayingFull');
    
    if (data.songs && data.songs.length > 0) {
        if (queueCount) queueCount.textContent = `${data.songs.length} songs`;
        
        // Update now playing
        const currentSong = data.songs[0];
        const nowPlayingHtml = `
            <div class="now-playing-display">
                <div class="np-cover">
                    ${currentSong.thumbnail ? 
                        `<img src="${currentSong.thumbnail}" alt="${currentSong.title}">` : 
                        '<i class="fas fa-music"></i>'
                    }
                </div>
                <div class="np-info">
                    <h3>${currentSong.title}</h3>
                    <p>Requested by ${currentSong.requestedBy}</p>
                    <span class="np-duration">${currentSong.durationFormatted || 'Unknown'}</span>
                </div>
                <div class="np-status ${data.playing ? 'playing' : 'paused'}">
                    <div class="playing-indicator">
                        <span></span><span></span><span></span><span></span>
                    </div>
                    <span>${data.playing ? 'Playing' : 'Paused'}</span>
                </div>
            </div>
        `;
        
        if (nowPlayingContent) nowPlayingContent.innerHTML = nowPlayingHtml;
        if (nowplayingFull) nowplayingFull.innerHTML = nowPlayingHtml;
        
        // Update player bar
        const playerTitle = document.getElementById('playerTitle');
        const playerArtist = document.getElementById('playerArtist');
        const playerCover = document.getElementById('playerCover');
        const timeTotal = document.getElementById('timeTotal');
        const playPauseIcon = document.getElementById('playPauseIcon');
        
        if (playerTitle) playerTitle.textContent = currentSong.title;
        if (playerArtist) playerArtist.textContent = `Requested by ${currentSong.requestedBy}`;
        if (timeTotal) timeTotal.textContent = currentSong.durationFormatted || '0:00';
        
        if (playerCover) {
            playerCover.innerHTML = currentSong.thumbnail ? 
                `<img src="${currentSong.thumbnail}" alt="${currentSong.title}">` : 
                '<i class="fas fa-music"></i>';
        }
        
        if (playPauseIcon) {
            playPauseIcon.className = data.playing ? 'fas fa-pause' : 'fas fa-play';
        }
        
        // Enable controls
        document.querySelectorAll('.player-main-controls .control-btn').forEach(btn => {
            btn.disabled = false;
        });
        
        // Update queue list
        const queueHtml = data.songs.length > 1 ? 
            data.songs.slice(1).map((song, index) => `
                <div class="queue-item">
                    <span class="queue-position">${index + 2}</span>
                    <div class="queue-item-cover">
                        ${song.thumbnail ? 
                            `<img src="${song.thumbnail}" alt="${song.title}">` : 
                            '<i class="fas fa-music"></i>'
                        }
                    </div>
                    <div class="queue-item-info">
                        <span class="queue-item-title">${song.title}</span>
                        <span class="queue-item-artist">Requested by ${song.requestedBy}</span>
                    </div>
                    <span class="queue-item-duration">${song.durationFormatted || ''}</span>
                </div>
            `).join('') :
            `<div class="empty-state small">
                <i class="fas fa-list-music"></i>
                <p>No more songs in queue</p>
            </div>`;
        
        if (queueContainer) queueContainer.innerHTML = queueHtml;
        if (queueFull) queueFull.innerHTML = queueHtml;
        
    } else {
        const emptyNowPlaying = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-music"></i>
                </div>
                <h3>Nothing Playing</h3>
                <p>Use /play in Discord to start playing music</p>
            </div>
        `;
        
        const emptyQueue = `
            <div class="empty-state">
                <i class="fas fa-list-music"></i>
                <p>Queue is empty</p>
            </div>
        `;
        
        if (queueCount) queueCount.textContent = '0 songs';
        if (nowPlayingContent) nowPlayingContent.innerHTML = emptyNowPlaying;
        if (nowplayingFull) nowplayingFull.innerHTML = emptyNowPlaying;
        if (queueContainer) queueContainer.innerHTML = emptyQueue;
        if (queueFull) queueFull.innerHTML = emptyQueue;
        
        // Reset player bar
        const playerTitle = document.getElementById('playerTitle');
        const playerArtist = document.getElementById('playerArtist');
        const playerCover = document.getElementById('playerCover');
        const playPauseIcon = document.getElementById('playPauseIcon');
        const progressFill = document.getElementById('progressFill');
        const timeCurrent = document.getElementById('timeCurrent');
        const timeTotal = document.getElementById('timeTotal');
        
        if (playerTitle) playerTitle.textContent = 'No song playing';
        if (playerArtist) playerArtist.textContent = '-';
        if (playerCover) playerCover.innerHTML = '<i class="fas fa-music"></i>';
        if (playPauseIcon) playPauseIcon.className = 'fas fa-play';
        if (progressFill) progressFill.style.width = '0%';
        if (timeCurrent) timeCurrent.textContent = '0:00';
        if (timeTotal) timeTotal.textContent = '0:00';
        
        // Disable controls
        document.querySelectorAll('.player-main-controls .control-btn').forEach(btn => {
            btn.disabled = true;
        });
    }
}

function addActivityToList(activity) {
    const activityList = document.getElementById('activityList');
    if (!activityList) return;
    
    const emptyState = activityList.querySelector('.empty-state');
    if (emptyState) {
        activityList.innerHTML = '';
    }
    
    const activityHtml = `
        <div class="activity-item new">
            <div class="activity-icon">
                <i class="fas ${getActivityIcon(activity.action)}"></i>
            </div>
            <div class="activity-info">
                <span class="activity-text">${activity.details}</span>
                <span class="activity-meta">
                    <span class="activity-user">${activity.user_name}</span>
                    <span class="activity-separator">•</span>
                    <span class="activity-guild">${activity.guild_name}</span>
                </span>
                <span class="activity-time">${activity.timeAgo || 'Just now'}</span>
            </div>
        </div>
    `;
    
    activityList.insertAdjacentHTML('afterbegin', activityHtml);
    
    setTimeout(() => {
        const newItems = activityList.querySelectorAll('.activity-item.new');
        newItems.forEach(item => item.classList.remove('new'));
    }, 500);
    
    // Keep only last 20 activities
    const items = activityList.querySelectorAll('.activity-item');
    if (items.length > 20) {
        for (let i = 20; i < items.length; i++) {
            items[i].remove();
        }
    }
}

// Notifications
function addNotification(notification) {
    notifications.unshift(notification);
    updateNotificationBadge();
}

function updateNotificationBadge() {
    const badge = document.getElementById('notificationBadge');
    if (badge) {
        if (notifications.length > 0) {
            badge.style.display = 'block';
            badge.textContent = notifications.length > 9 ? '9+' : notifications.length;
        } else {
            badge.style.display = 'none';
        }
    }
}

// Initialize server selection listeners
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.server-item').forEach(item => {
        item.addEventListener('click', function() {
            const guildId = this.dataset.guild;
            selectServer(guildId, this);
        });
    });
    
    // Notification panel toggle
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationPanel = document.getElementById('notificationPanel');
    
    if (notificationBtn && notificationPanel) {
        notificationBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            notificationPanel.classList.toggle('active');
            renderNotifications();
        });
        
        document.addEventListener('click', function(e) {
            if (!notificationPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
                notificationPanel.classList.remove('active');
            }
        });
    }
    
    const clearNotifications = document.getElementById('clearNotifications');
    if (clearNotifications) {
        clearNotifications.addEventListener('click', function() {
            notifications = [];
            updateNotificationBadge();
            renderNotifications();
        });
    }
    
    // Refresh activity button
    const refreshActivity = document.getElementById('refreshActivity');
    if (refreshActivity) {
        refreshActivity.addEventListener('click', function() {
            this.classList.add('spinning');
            fetch('/api/activity')
                .then(res => res.json())
                .then(data => {
                    const activityList = document.getElementById('activityList');
                    if (activityList && data.length > 0) {
                        activityList.innerHTML = data.map(activity => `
                            <div class="activity-item">
                                <div class="activity-icon">
                                    <i class="fas ${getActivityIcon(activity.action)}"></i>
                                </div>
                                <div class="activity-info">
                                    <span class="activity-text">${activity.details}</span>
                                    <span class="activity-meta">
                                        <span class="activity-user">${activity.user_name}</span>
                                        <span class="activity-separator">•</span>
                                        <span class="activity-guild">${activity.guild_name}</span>
                                    </span>
                                    <span class="activity-time">${activity.timeAgo}</span>
                                </div>
                            </div>
                        `).join('');
                    }
                })
                .catch(console.error)
                .finally(() => {
                    this.classList.remove('spinning');
                });
        });
    }
    
    // Search functionality
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const query = e.target.value.toLowerCase();
            document.querySelectorAll('.server-item').forEach(item => {
                const name = item.dataset.name || item.querySelector('.server-name')?.textContent.toLowerCase();
                if (name && name.includes(query)) {
                    item.style.display = 'flex';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }
});

function renderNotifications() {
    const list = document.getElementById('notificationList');
    if (!list) return;
    
    if (notifications.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-bell-slash"></i>
                <p>No new notifications</p>
            </div>
        `;
    } else {
        list.innerHTML = notifications.map(n => `
            <div class="notification-item">
                <div class="notification-icon">
                    <i class="fas ${n.icon}"></i>
                </div>
                <div class="notification-content">
                    <span class="notification-title">${n.title}</span>
                    <span class="notification-message">${n.message}</span>
                    <span class="notification-time">${formatTimeAgo(n.time)}</span>
                </div>
            </div>
        `).join('');
    }
}