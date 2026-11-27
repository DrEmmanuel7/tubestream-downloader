// ==========================================
// TubeStream Pro - Frontend Application Engine
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    updateBackendIndicator();
    updateHistoryBadge();
});

// ------------------------------------------
// Configuration du Backend API
// ------------------------------------------
const DEFAULT_RENDER_BACKEND = 'https://tubestream-backend.onrender.com';
let API_BASE_URL = localStorage.getItem('tubestream_api_url') || (window.location.hostname.includes('netlify.app') ? DEFAULT_RENDER_BACKEND : '');

function openBackendModal() {
    const modal = document.getElementById('backend-modal');
    const input = document.getElementById('custom-api-input');
    input.value = API_BASE_URL;
    modal.classList.remove('hidden');
    lucide.createIcons();
}

function closeBackendModal() {
    document.getElementById('backend-modal').classList.add('hidden');
    document.getElementById('test-connection-result').classList.add('hidden');
}

async function testBackendConnection() {
    const input = document.getElementById('custom-api-input');
    const targetUrl = (input.value.trim()).replace(/\/+$/, '');
    const resultBox = document.getElementById('test-connection-result');
    resultBox.classList.remove('hidden', 'bg-red-950/60', 'text-red-300', 'bg-emerald-950/60', 'text-emerald-300');
    resultBox.classList.add('bg-slate-800', 'text-slate-300');
    resultBox.innerHTML = 'Test de connexion en cours...';

    try {
        const testEndpoint = targetUrl ? `${targetUrl}/docs` : '/docs';
        const res = await fetch(testEndpoint, { method: 'GET' });
        if (res.ok || res.type === 'opaque') {
            resultBox.classList.remove('bg-slate-800', 'text-slate-300');
            resultBox.classList.add('bg-emerald-950/60', 'text-emerald-300', 'border', 'border-emerald-800');
            resultBox.innerHTML = '✅ Connexion au serveur réussie !';
        } else {
            throw new Error(`Statut HTTP ${res.status}`);
        }
    } catch (err) {
        resultBox.classList.remove('bg-slate-800', 'text-slate-300');
        resultBox.classList.add('bg-red-950/60', 'text-red-300', 'border', 'border-red-800');
        resultBox.innerHTML = `❌ Erreur : ${err.message}`;
    }
}

function saveBackendUrl() {
    const input = document.getElementById('custom-api-input');
    const cleanUrl = (input.value.trim()).replace(/\/+$/, '');
    localStorage.setItem('tubestream_api_url', cleanUrl);
    API_BASE_URL = cleanUrl;
    closeBackendModal();
    updateBackendIndicator();
    showToast("Adresse du serveur enregistrée !", "success");
}

function updateBackendIndicator() {
    const label = document.getElementById('backend-status-label');
    const indicator = document.getElementById('backend-status-indicator');
    if (API_BASE_URL) {
        label.textContent = "Distant";
        indicator.className = "w-2 h-2 rounded-full bg-cyan-400 animate-pulse mr-1.5";
    } else {
        label.textContent = "Local";
        indicator.className = "w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-1.5";
    }
}

// ------------------------------------------
// Navigation & Onglets
// ------------------------------------------
let activeNavTab = 'downloader';

function switchNavTab(tab) {
    activeNavTab = tab;
    const viewDownloader = document.getElementById('view-downloader');
    const viewHistory = document.getElementById('view-history');
    const btnDownloader = document.getElementById('nav-tab-downloader');
    const btnHistory = document.getElementById('nav-tab-history');

    if (tab === 'downloader') {
        viewDownloader.classList.remove('hidden');
        viewHistory.classList.add('hidden');
        btnDownloader.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-600 text-white flex items-center gap-1.5 shadow-sm transition";
        btnHistory.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center gap-1.5 transition";
    } else {
        viewDownloader.classList.add('hidden');
        viewHistory.classList.remove('hidden');
        btnHistory.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-600 text-white flex items-center gap-1.5 shadow-sm transition";
        btnDownloader.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center gap-1.5 transition";
        renderHistory();
    }
    lucide.createIcons();
}

// ------------------------------------------
// Toasts & Notifications
// ------------------------------------------
function showToast(msg, type = "info") {
    const toast = document.getElementById('toast-notification');
    toast.className = `fixed top-20 right-6 z-50 transform transition-all duration-300 translate-y-0 opacity-100 p-3.5 rounded-xl shadow-2xl text-xs font-medium flex items-center gap-2.5 ${
        type === 'success' 
            ? 'bg-emerald-950/95 border border-emerald-700 text-emerald-200' 
            : type === 'error' 
                ? 'bg-red-950/95 border border-red-700 text-red-200' 
                : 'bg-slate-900/95 border border-slate-700 text-slate-200'
    }`;
    
    const iconName = type === 'success' ? 'check-circle' : type === 'error' ? 'alert-triangle' : 'info';
    toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 flex-shrink-0"></i><span>${msg}</span>`;
    lucide.createIcons();

    setTimeout(() => {
        toast.classList.replace('opacity-100', 'opacity-0');
        toast.classList.replace('translate-y-0', 'translate-y-[-20px]');
    }, 4000);
}

// ------------------------------------------
// Gestion du Presse-papier
// ------------------------------------------
async function pasteClipboard() {
    const input = document.getElementById('video-url');
    try {
        if (navigator.clipboard && navigator.clipboard.readText) {
            const text = await navigator.clipboard.readText();
            if (text) {
                input.value = text.trim();
                handleFetchInfo();
                return;
            }
        }
    } catch (err) {
        console.warn('Accès presse-papier navigateur restreint :', err);
    }
    input.focus();
    input.select();
}

// ------------------------------------------
// Variables d'état
// ------------------------------------------
let currentVideoData = null;
let currentPlaylistData = null;
let currentFormat = 'video';
let activePollInterval = null;
let isPreviewOpen = false;

function showError(msg) {
    const errorBox = document.getElementById('error-box');
    const errorMsg = document.getElementById('error-message');
    errorMsg.textContent = msg;
    errorBox.classList.remove('hidden');
    lucide.createIcons();
}

function hideError() {
    document.getElementById('error-box').classList.add('hidden');
}

// ------------------------------------------
// Analyse d'une URL (Vidéo ou Playlist)
// ------------------------------------------
async function handleFetchInfo(forcePlaylist = false) {
    hideError();
    const urlInput = document.getElementById('video-url');
    const url = urlInput.value.trim();

    if (!url) {
        showError("Veuillez saisir ou coller un lien YouTube ou YouTube Music.");
        return;
    }

    const btnAnalyze = document.getElementById('btn-analyze');
    const btnText = document.getElementById('btn-analyze-text');
    const searchIcon = document.getElementById('search-icon');

    btnAnalyze.disabled = true;
    btnText.textContent = "Analyse en cours...";
    if (searchIcon) searchIcon.classList.add('animate-spin');

    // Masquer les résultats précédents
    document.getElementById('result-card').classList.add('hidden');
    document.getElementById('playlist-card').classList.add('hidden');
    document.getElementById('associated-playlist-banner').classList.add('hidden');
    closeVideoPreview();

    try {
        const response = await fetch(`${API_BASE_URL}/api/info`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                url: url,
                force_playlist: forcePlaylist 
            })
        });

        const json = await response.json();

        if (!response.ok || !json.success) {
            throw new Error(json.detail || "Impossible d'analyser ce lien.");
        }

        if (json.is_playlist) {
            currentPlaylistData = json.data;
            displayPlaylistInfo(currentPlaylistData);
        } else {
            currentVideoData = json.data;
            displayVideoInfo(currentVideoData);

            if (currentVideoData.has_associated_playlist && currentVideoData.associated_playlist_url) {
                document.getElementById('associated-playlist-banner').classList.remove('hidden');
            }
        }

    } catch (err) {
        let msg = err.message || "Une erreur est survenue lors de l'analyse.";
        if (msg.includes("Failed to fetch") || msg.includes("NetworkError") || msg.includes("Unexpected token")) {
            msg = "Impossible de joindre le serveur backend. Si vous utilisez Render, le serveur gratuit peut être en train de démarrer (patientez ~30 secondes). Sinon, vérifiez l'URL du backend dans les paramètres.";
        }
        showError(msg);
    } finally {
        btnAnalyze.disabled = false;
        btnText.textContent = "Analyser le lien";
        if (searchIcon) searchIcon.classList.remove('animate-spin');
        lucide.createIcons();
    }
}

function loadAssociatedPlaylist() {
    if (currentVideoData && currentVideoData.associated_playlist_url) {
        document.getElementById('video-url').value = currentVideoData.associated_playlist_url;
        handleFetchInfo(true);
    }
}

// ------------------------------------------
// Affichage Vidéo Unitaire
// ------------------------------------------
function displayVideoInfo(data) {
    document.getElementById('video-thumb').src = data.thumbnail || '';
    document.getElementById('video-title').textContent = data.title;
    document.getElementById('video-duration').textContent = data.duration;
    document.getElementById('video-channel').textContent = data.channel;
    document.getElementById('views-count').textContent = data.views;

    // Remplir sélecteurs
    const videoSelect = document.getElementById('video-quality-select');
    videoSelect.innerHTML = '';
    (data.video_qualities || []).forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        videoSelect.appendChild(opt);
    });

    const audioSelect = document.getElementById('audio-quality-select');
    audioSelect.innerHTML = '';
    (data.audio_qualities || []).forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        audioSelect.appendChild(opt);
    });

    // Réinitialiser les états
    document.getElementById('progress-container').classList.add('hidden');
    document.getElementById('download-ready-box').classList.add('hidden');

    const resultCard = document.getElementById('result-card');
    resultCard.classList.remove('hidden');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    lucide.createIcons();
}

function switchFormat(type) {
    currentFormat = type;
    const tabVideo = document.getElementById('tab-video');
    const tabAudio = document.getElementById('tab-audio');
    const videoOpts = document.getElementById('video-options-container');
    const audioOpts = document.getElementById('audio-options-container');

    if (type === 'video') {
        tabVideo.className = "flex-1 py-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 bg-red-600 text-white shadow-sm";
        tabAudio.className = "flex-1 py-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 text-slate-400 hover:text-white";
        videoOpts.classList.remove('hidden');
        audioOpts.classList.add('hidden');
    } else {
        tabAudio.className = "flex-1 py-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 bg-red-600 text-white shadow-sm";
        tabVideo.className = "flex-1 py-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 text-slate-400 hover:text-white";
        audioOpts.classList.remove('hidden');
        videoOpts.classList.add('hidden');
    }
    lucide.createIcons();
}

// ------------------------------------------
// Lecteur Multimédia Intégré (Prévisualisation)
// ------------------------------------------
function toggleVideoPreview() {
    if (!currentVideoData || !currentVideoData.id) return;
    const container = document.getElementById('preview-player-container');
    const iframe = document.getElementById('preview-iframe');
    const toggleText = document.getElementById('preview-toggle-text');

    if (isPreviewOpen) {
        closeVideoPreview();
    } else {
        iframe.src = `https://www.youtube-nocookie.com/embed/${currentVideoData.id}?autoplay=1`;
        container.classList.remove('hidden');
        toggleText.textContent = "Fermer le lecteur de prévisualisation";
        isPreviewOpen = true;
    }
    lucide.createIcons();
}

function closeVideoPreview() {
    const container = document.getElementById('preview-player-container');
    const iframe = document.getElementById('preview-iframe');
    const toggleText = document.getElementById('preview-toggle-text');
    iframe.src = '';
    container.classList.add('hidden');
    if (toggleText) toggleText.textContent = "Ouvrir le lecteur de prévisualisation";
    isPreviewOpen = false;
}

// ------------------------------------------
// Lancement Téléchargement Vidéo Unitaire
// ------------------------------------------
async function startProcessingDownload() {
    if (!currentVideoData) return;

    if (activePollInterval) {
        clearInterval(activePollInterval);
        activePollInterval = null;
    }

    const url = document.getElementById('video-url').value.trim();
    const quality = currentFormat === 'video' 
        ? document.getElementById('video-quality-select').value 
        : document.getElementById('audio-quality-select').value;

    const btnDownload = document.getElementById('btn-download');
    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar-fill');
    const progressPercent = document.getElementById('progress-percent');
    const progressStatus = document.getElementById('progress-status-text');
    const progressSpeed = document.getElementById('progress-speed');
    const progressEta = document.getElementById('progress-eta');
    const readyBox = document.getElementById('download-ready-box');

    btnDownload.disabled = true;
    btnDownload.classList.add('opacity-50', 'cursor-not-allowed');
    progressContainer.classList.remove('hidden');
    readyBox.classList.add('hidden');

    progressBar.style.width = '0%';
    progressPercent.textContent = '0%';
    progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-red-400 animate-spin"></i> Lancement du moteur...`;
    progressSpeed.textContent = 'Vitesse : --';
    progressEta.textContent = 'Temps restant : --';
    lucide.createIcons();

    try {
        const response = await fetch(`${API_BASE_URL}/api/download/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url: url,
                format: currentFormat,
                quality: quality
            })
        });

        const json = await response.json();
        if (!response.ok || !json.success) {
            throw new Error(json.detail || "Échec du lancement.");
        }

        const downloadId = json.download_id;
        pollDownloadStatus(downloadId, currentVideoData, currentFormat, quality);

    } catch (err) {
        progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> ${err.message}`;
        btnDownload.disabled = false;
        btnDownload.classList.remove('opacity-50', 'cursor-not-allowed');
        lucide.createIcons();
    }
}

function pollDownloadStatus(downloadId, videoMeta, format, quality) {
    const progressBar = document.getElementById('progress-bar-fill');
    const progressPercent = document.getElementById('progress-percent');
    const progressStatus = document.getElementById('progress-status-text');
    const progressSpeed = document.getElementById('progress-speed');
    const progressEta = document.getElementById('progress-eta');
    const readyBox = document.getElementById('download-ready-box');
    const fileBtn = document.getElementById('download-file-btn');
    const fileNameSpan = document.getElementById('download-file-name');
    const btnDownload = document.getElementById('btn-download');

    activePollInterval = setInterval(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/download/status/${downloadId}`);
            if (!res.ok) return;

            const statusData = await res.json();
            const pct = statusData.percent || 0;

            progressBar.style.width = `${pct}%`;
            progressPercent.textContent = `${pct}%`;

            if (statusData.speed) progressSpeed.textContent = `Vitesse : ${statusData.speed}`;
            if (statusData.eta) progressEta.textContent = `Temps restant : ${statusData.eta}`;

            if (statusData.status === 'downloading') {
                progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-red-400 animate-spin"></i> Téléchargement des flux en cours...`;
            } else if (statusData.status === 'processing') {
                progressStatus.innerHTML = `<i data-lucide="cpu" class="w-4 h-4 text-amber-400 animate-pulse"></i> Assemblage haute fidélité FFmpeg...`;
            } else if (statusData.status === 'completed') {
                clearInterval(activePollInterval);
                activePollInterval = null;

                progressBar.style.width = '100%';
                progressPercent.textContent = '100%';
                progressStatus.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4 text-emerald-400"></i> Traitement terminé avec succès !`;
                progressSpeed.textContent = '';
                progressEta.textContent = '';

                const downloadUrl = `${API_BASE_URL}/api/download/file/${downloadId}`;
                fileBtn.href = downloadUrl;
                fileNameSpan.textContent = `Enregistrer : ${statusData.filename || 'Votre fichier'}`;
                readyBox.classList.remove('hidden');

                btnDownload.disabled = false;
                btnDownload.classList.remove('opacity-50', 'cursor-not-allowed');

                // Auto-téléchargement
                triggerBrowserDownload(downloadUrl, statusData.filename);

                // Enregistrer dans l'historique
                addToHistory({
                    id: downloadId,
                    title: videoMeta.title,
                    channel: videoMeta.channel,
                    thumbnail: videoMeta.thumbnail,
                    format: format === 'audio' ? `MP3 (${quality} kbps)` : `MP4 (${quality}p)`,
                    url: document.getElementById('video-url').value.trim(),
                    date: new Date().toLocaleString()
                });

                showToast("Fichier prêt et téléchargé !", "success");
            } else if (statusData.status === 'error') {
                clearInterval(activePollInterval);
                activePollInterval = null;
                progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> Erreur : ${statusData.error || 'Échec du traitement'}`;
                btnDownload.disabled = false;
                btnDownload.classList.remove('opacity-50', 'cursor-not-allowed');
            }

            lucide.createIcons();
        } catch (e) {
            console.error("Erreur polling :", e);
        }
    }, 700);
}

// ------------------------------------------
// Affichage & Gestion des Playlists
// ------------------------------------------
function displayPlaylistInfo(data) {
    document.getElementById('pl-cover').src = data.thumbnail || '';
    document.getElementById('pl-title').textContent = data.title;
    document.getElementById('pl-channel').textContent = data.channel;
    document.getElementById('pl-count').textContent = data.track_count;

    updatePlaylistQualityOptions();

    // Remplir la liste des pistes
    const listContainer = document.getElementById('pl-tracks-list');
    listContainer.innerHTML = '';

    (data.entries || []).forEach(item => {
        const row = document.createElement('div');
        row.className = "flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:bg-slate-800/50 transition gap-3";
        row.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
                <input 
                    type="checkbox" 
                    value="${item.id}" 
                    data-title="${escapeHtml(item.title)}" 
                    data-url="${item.url}" 
                    checked 
                    onchange="updateSelectedCount()"
                    class="pl-track-check w-4 h-4 rounded text-red-600 bg-slate-800 border-slate-700 focus:ring-red-500 cursor-pointer"
                >
                <span class="text-xs font-mono text-slate-500 w-5 flex-shrink-0 text-right">${item.index}</span>
                <img src="${item.thumbnail}" alt="" class="w-10 h-7 object-cover rounded bg-slate-950 flex-shrink-0">
                <div class="min-w-0">
                    <p class="text-xs font-semibold text-white truncate max-w-sm sm:max-w-md">${item.title}</p>
                    <p class="text-[10px] text-slate-400 truncate">${item.uploader}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
                <span class="text-[11px] font-mono text-slate-400">${item.duration}</span>
                <button 
                    type="button" 
                    onclick="downloadSingleTrackFromPlaylist('${item.url}', '${escapeHtml(item.title)}')"
                    title="Télécharger ce morceau seul"
                    class="p-1 rounded bg-slate-800 hover:bg-red-600/80 text-slate-400 hover:text-white transition"
                >
                    <i data-lucide="download" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `;
        listContainer.appendChild(row);
    });

    updateSelectedCount();

    const playlistCard = document.getElementById('playlist-card');
    playlistCard.classList.remove('hidden');
    document.getElementById('pl-progress-container').classList.add('hidden');
    playlistCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    lucide.createIcons();
}

function updatePlaylistQualityOptions() {
    if (!currentPlaylistData) return;
    const formatSelect = document.getElementById('pl-format-select');
    const qualitySelect = document.getElementById('pl-quality-select');
    const isAudio = formatSelect.value === 'audio';

    qualitySelect.innerHTML = '';
    const qualities = isAudio ? currentPlaylistData.audio_qualities : currentPlaylistData.video_qualities;

    (qualities || []).forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        qualitySelect.appendChild(opt);
    });
}

function selectAllTracks(check) {
    const checkboxes = document.querySelectorAll('.pl-track-check');
    checkboxes.forEach(cb => { cb.checked = check; });
    updateSelectedCount();
}

function updateSelectedCount() {
    const checked = document.querySelectorAll('.pl-track-check:checked');
    const countSpan = document.getElementById('pl-selected-count');
    const btn = document.getElementById('btn-download-playlist');

    countSpan.textContent = checked.length;
    btn.disabled = checked.length === 0;
    if (checked.length === 0) {
        btn.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
}

// ------------------------------------------
// Lancement Téléchargement Playlist (ZIP)
// ------------------------------------------
async function startProcessingPlaylistDownload() {
    if (!currentPlaylistData) return;

    const checkedBoxes = Array.from(document.querySelectorAll('.pl-track-check:checked'));
    if (checkedBoxes.length === 0) {
        showToast("Veuillez sélectionner au moins un titre à télécharger.", "error");
        return;
    }

    const items = checkedBoxes.map(cb => ({
        id: cb.value,
        title: cb.getAttribute('data-title'),
        url: cb.getAttribute('data-url')
    }));

    const format = document.getElementById('pl-format-select').value;
    const quality = document.getElementById('pl-quality-select').value;
    const btn = document.getElementById('btn-download-playlist');
    const progressContainer = document.getElementById('pl-progress-container');
    const progressBar = document.getElementById('pl-progress-bar-fill');
    const progressPercent = document.getElementById('pl-progress-percent');
    const progressStatus = document.getElementById('pl-progress-status-text');
    const progressCurrentTrack = document.getElementById('pl-progress-current-track');
    const progressSpeedEta = document.getElementById('pl-progress-speed-eta');
    const readyBox = document.getElementById('pl-download-ready-box');

    btn.disabled = true;
    btn.classList.add('opacity-50', 'cursor-not-allowed');
    progressContainer.classList.remove('hidden');
    readyBox.classList.add('hidden');

    progressBar.style.width = '0%';
    progressPercent.textContent = '0%';
    progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-emerald-400 animate-spin"></i> Lancement du lot (${items.length} titres)...`;
    progressCurrentTrack.textContent = 'Initialisation...';
    progressSpeedEta.textContent = '';
    lucide.createIcons();

    try {
        const response = await fetch(`${API_BASE_URL}/api/download/playlist/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                items: items,
                format: format,
                quality: quality,
                playlist_title: currentPlaylistData.title
            })
        });

        const json = await response.json();
        if (!response.ok || !json.success) {
            throw new Error(json.detail || "Échec du lancement du lot.");
        }

        const downloadId = json.download_id;
        pollPlaylistDownloadStatus(downloadId, currentPlaylistData.title, items.length, format);

    } catch (err) {
        progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> ${err.message}`;
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
        lucide.createIcons();
    }
}

function pollPlaylistDownloadStatus(downloadId, playlistTitle, count, format) {
    const progressBar = document.getElementById('pl-progress-bar-fill');
    const progressPercent = document.getElementById('pl-progress-percent');
    const progressStatus = document.getElementById('pl-progress-status-text');
    const progressCurrentTrack = document.getElementById('pl-progress-current-track');
    const progressSpeedEta = document.getElementById('pl-progress-speed-eta');
    const readyBox = document.getElementById('pl-download-ready-box');
    const fileBtn = document.getElementById('pl-download-file-btn');
    const fileNameSpan = document.getElementById('pl-download-file-name');
    const btn = document.getElementById('btn-download-playlist');

    activePollInterval = setInterval(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/download/status/${downloadId}`);
            if (!res.ok) return;

            const statusData = await res.json();
            const pct = statusData.percent || 0;

            progressBar.style.width = `${pct}%`;
            progressPercent.textContent = `${pct}%`;

            if (statusData.current_track && statusData.total_tracks) {
                progressCurrentTrack.textContent = `Piste ${statusData.current_track}/${statusData.total_tracks} : ${statusData.current_title || ''}`;
            }

            if (statusData.speed || statusData.eta) {
                progressSpeedEta.textContent = `${statusData.speed ? 'Vitesse: ' + statusData.speed : ''} ${statusData.eta ? '• Restant: ' + statusData.eta : ''}`;
            }

            if (statusData.status === 'downloading') {
                progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-emerald-400 animate-spin"></i> Téléchargement des pistes...`;
            } else if (statusData.status === 'processing') {
                progressStatus.innerHTML = `<i data-lucide="archive" class="w-4 h-4 text-amber-400 animate-pulse"></i> Compression de l'archive ZIP...`;
            } else if (statusData.status === 'completed') {
                clearInterval(activePollInterval);
                activePollInterval = null;

                progressBar.style.width = '100%';
                progressPercent.textContent = '100%';
                progressStatus.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4 text-emerald-400"></i> Playlist complète assemblée avec succès !`;
                progressSpeedEta.textContent = '';

                const downloadUrl = `${API_BASE_URL}/api/download/file/${downloadId}`;
                fileBtn.href = downloadUrl;
                fileNameSpan.textContent = `Télécharger l'archive ZIP : ${statusData.filename || 'Playlist.zip'}`;
                readyBox.classList.remove('hidden');

                btn.disabled = false;
                btn.classList.remove('opacity-50', 'cursor-not-allowed');

                triggerBrowserDownload(downloadUrl, statusData.filename);

                addToHistory({
                    id: downloadId,
                    title: playlistTitle,
                    channel: `${count} morceaux (ZIP)`,
                    thumbnail: currentPlaylistData.thumbnail,
                    format: `Archive ZIP (${format.toUpperCase()})`,
                    url: document.getElementById('video-url').value.trim(),
                    date: new Date().toLocaleString()
                });

                showToast("Archive ZIP de la playlist prête !", "success");
            } else if (statusData.status === 'error') {
                clearInterval(activePollInterval);
                activePollInterval = null;
                progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> Erreur : ${statusData.error || 'Échec'}`;
                btn.disabled = false;
                btn.classList.remove('opacity-50', 'cursor-not-allowed');
            }

            lucide.createIcons();
        } catch (e) {
            console.error("Erreur polling playlist :", e);
        }
    }, 800);
}

function downloadSingleTrackFromPlaylist(url, title) {
    document.getElementById('video-url').value = url;
    handleFetchInfo(false);
}

// ------------------------------------------
// Historique Local
// ------------------------------------------
function getHistory() {
    try {
        return JSON.parse(localStorage.getItem('tubestream_history') || '[]');
    } catch {
        return [];
    }
}

function addToHistory(entry) {
    const history = getHistory();
    history.unshift(entry);
    if (history.length > 50) history.pop();
    localStorage.setItem('tubestream_history', JSON.stringify(history));
    updateHistoryBadge();
}

function updateHistoryBadge() {
    const history = getHistory();
    const badge = document.getElementById('nav-history-badge');
    if (badge) badge.textContent = history.length;
}

function renderHistory() {
    const container = document.getElementById('history-items-container');
    const emptyState = document.getElementById('history-empty-state');
    const history = getHistory();

    container.innerHTML = '';
    if (history.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    history.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = "p-3.5 rounded-2xl glass-card flex items-center justify-between gap-4 border border-slate-800 hover:border-slate-700 transition";
        card.innerHTML = `
            <div class="flex items-center gap-3.5 min-w-0">
                <img src="${item.thumbnail || ''}" alt="" class="w-16 h-11 object-cover rounded-xl bg-slate-900 border border-slate-800 flex-shrink-0">
                <div class="min-w-0 space-y-0.5">
                    <h4 class="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md">${item.title}</h4>
                    <div class="flex items-center gap-2 text-[11px] text-slate-400">
                        <span class="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-medium">${item.format}</span>
                        <span>•</span>
                        <span>${item.date}</span>
                    </div>
                </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
                <button 
                    type="button" 
                    onclick="relaunchDownload('${escapeHtml(item.url)}')"
                    class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                >
                    <i data-lucide="rotate-cw" class="w-3.5 h-3.5 text-red-400"></i>
                    <span class="hidden sm:inline">Relancer</span>
                </button>
                <button 
                    type="button" 
                    onclick="removeHistoryItem(${index})"
                    class="p-2 rounded-xl bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-400 transition"
                    title="Supprimer de l'historique"
                >
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            </div>
        `;
        container.appendChild(card);
    });

    lucide.createIcons();
}

function removeHistoryItem(index) {
    const history = getHistory();
    history.splice(index, 1);
    localStorage.setItem('tubestream_history', JSON.stringify(history));
    updateHistoryBadge();
    renderHistory();
    showToast("Élément retiré de l'historique.");
}

function clearAllHistory() {
    if (confirm("Voulez-vous vraiment effacer tout votre historique ?")) {
        localStorage.removeItem('tubestream_history');
        updateHistoryBadge();
        renderHistory();
        showToast("Historique vidé.", "info");
    }
}

function relaunchDownload(url) {
    switchNavTab('downloader');
    document.getElementById('video-url').value = url;
    handleFetchInfo();
}

// ------------------------------------------
// Nettoyage Cache Serveur
// ------------------------------------------
async function triggerCachePurge() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/cleanup`, { method: 'POST' });
        if (res.ok) {
            showToast("Cache des fichiers temporaires vidé avec succès !", "success");
        } else {
            showToast("Impossible de vider le cache.", "error");
        }
    } catch (err) {
        showToast("Erreur lors du nettoyage : " + err.message, "error");
    }
}

// ------------------------------------------
// Utilitaires Divers
// ------------------------------------------
function triggerBrowserDownload(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    if (filename) link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
