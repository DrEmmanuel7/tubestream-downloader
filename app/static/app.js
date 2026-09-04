// Initialiser Lucide Icons
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
});

// Configuration de l'URL du backend API
const DEFAULT_REMOTE_BACKEND = 'https://finally-biographies-african-leaders.trycloudflare.com';
let API_BASE_URL = localStorage.getItem('tubestream_api_url') || (window.location.hostname.includes('netlify.app') ? DEFAULT_REMOTE_BACKEND : '');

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
        const res = await fetch(`${targetUrl}/docs`, { method: 'GET', mode: 'no-cors' });
        // Si no-cors passe ou 200, le serveur répond
        resultBox.classList.remove('bg-slate-800', 'text-slate-300');
        resultBox.classList.add('bg-emerald-950/60', 'text-emerald-300', 'border', 'border-emerald-800');
        resultBox.innerHTML = '✅ Connexion au serveur réussie !';
    } catch (err) {
        resultBox.classList.remove('bg-slate-800', 'text-slate-300');
        resultBox.classList.add('bg-red-950/60', 'text-red-300', 'border', 'border-red-800');
        resultBox.innerHTML = `❌ Impossible de joindre le serveur : ${err.message}`;
    }
}

function saveBackendUrl() {
    const input = document.getElementById('custom-api-input');
    const cleanUrl = (input.value.trim()).replace(/\/+$/, '');
    localStorage.setItem('tubestream_api_url', cleanUrl);
    API_BASE_URL = cleanUrl;
    closeBackendModal();
    updateBackendIndicator();
}

function updateBackendIndicator() {
    const label = document.getElementById('backend-status-label');
    const indicator = document.getElementById('backend-status-indicator');
    if (API_BASE_URL) {
        label.textContent = "Backend Distant";
        indicator.className = "w-2 h-2 rounded-full bg-cyan-400 animate-pulse mr-1.5";
    } else {
        label.textContent = "Backend Local";
        indicator.className = "w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-1.5";
    }
}

document.addEventListener('DOMContentLoaded', () => {
    updateBackendIndicator();
});

let currentVideoData = null;
let currentFormat = 'video';
let activePollInterval = null;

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
        console.warn('Accès direct au presse-papier non autorisé par le navigateur :', err);
    }
    input.focus();
    input.select();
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

async function handleFetchInfo() {
    hideError();
    const urlInput = document.getElementById('video-url');
    const url = urlInput.value.trim();

    if (!url) {
        showError("Veuillez saisir ou coller un lien YouTube.");
        return;
    }

    const btnAnalyze = document.getElementById('btn-analyze');
    const btnText = document.getElementById('btn-analyze-text');
    const searchIcon = document.getElementById('search-icon');
    
    // UI Loading state
    btnAnalyze.disabled = true;
    btnText.textContent = "Analyse en cours...";
    if (searchIcon) searchIcon.classList.add('animate-spin');

    // Hide result card during fetch
    document.getElementById('result-card').classList.add('hidden');
    document.getElementById('progress-container').classList.add('hidden');
    document.getElementById('download-ready-box').classList.add('hidden');

    try {
        const response = await fetch(`${API_BASE_URL}/api/info`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: url })
        });

        const json = await response.json();

        if (!response.ok || !json.success) {
            throw new Error(json.detail || "Impossible de récupérer les informations de cette vidéo.");
        }

        currentVideoData = json.data;
        displayVideoInfo(currentVideoData);

    } catch (err) {
        showError(err.message || "Une erreur est survenue lors de l'analyse.");
    } finally {
        btnAnalyze.disabled = false;
        btnText.textContent = "Analyser le lien";
        if (searchIcon) searchIcon.classList.remove('animate-spin');
    }
}

function displayVideoInfo(data) {
    document.getElementById('video-thumb').src = data.thumbnail || '';
    document.getElementById('video-title').textContent = data.title;
    document.getElementById('video-duration').textContent = data.duration;
    document.getElementById('video-channel').textContent = data.channel;
    document.getElementById('views-count').textContent = data.views;

    // Remplir les résolutions vidéo
    const videoSelect = document.getElementById('video-quality-select');
    videoSelect.innerHTML = '';
    (data.video_qualities || []).forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        videoSelect.appendChild(opt);
    });

    // Remplir les qualités audio
    const audioSelect = document.getElementById('audio-quality-select');
    audioSelect.innerHTML = '';
    (data.audio_qualities || []).forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        audioSelect.appendChild(opt);
    });

    // Afficher la carte
    const resultCard = document.getElementById('result-card');
    resultCard.classList.remove('hidden');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    lucide.createIcons();
}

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
    progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-red-400 animate-spin"></i> Lancement du processus...`;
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
            throw new Error(json.detail || "Échec du lancement du téléchargement.");
        }

        const downloadId = json.download_id;
        pollDownloadStatus(downloadId);

    } catch (err) {
        progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> ${err.message}`;
        btnDownload.disabled = false;
        btnDownload.classList.remove('opacity-50', 'cursor-not-allowed');
        lucide.createIcons();
    }
}

function pollDownloadStatus(downloadId) {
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

            if (statusData.speed) {
                progressSpeed.textContent = `Vitesse : ${statusData.speed}`;
            }
            if (statusData.eta) {
                progressEta.textContent = `Temps restant : ${statusData.eta}`;
            }

            if (statusData.status === 'downloading') {
                progressStatus.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 text-red-400 animate-spin"></i> Téléchargement en cours...`;
            } else if (statusData.status === 'processing') {
                progressStatus.innerHTML = `<i data-lucide="cpu" class="w-4 h-4 text-amber-400 animate-pulse"></i> Assemblage et conversion FFmpeg...`;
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

                // Déclenchement automatique du téléchargement navigateur
                const triggerLink = document.createElement('a');
                triggerLink.href = downloadUrl;
                triggerLink.setAttribute('download', statusData.filename || '');
                document.body.appendChild(triggerLink);
                triggerLink.click();
                document.body.removeChild(triggerLink);

                lucide.createIcons();
            } else if (statusData.status === 'error') {
                clearInterval(activePollInterval);
                activePollInterval = null;
                progressStatus.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400"></i> Erreur : ${statusData.error || 'Échec du traitement'}`;
                btnDownload.disabled = false;
                btnDownload.classList.remove('opacity-50', 'cursor-not-allowed');
                lucide.createIcons();
            }

            lucide.createIcons();
        } catch (e) {
            console.error("Erreur polling status :", e);
        }
    }, 800);
}
