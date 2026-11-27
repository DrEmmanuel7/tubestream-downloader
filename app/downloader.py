import os
import re
import time
import shutil
import zipfile
import threading
import urllib.parse
from typing import Dict, Any, Optional, List
import yt_dlp

# Dossier des téléchargements
DOWNLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "downloads"))
os.makedirs(DOWNLOADS_DIR, exist_ok=True)

# Statut des téléchargements en mémoire
download_status: Dict[str, Dict[str, Any]] = {}

def get_ffmpeg_path() -> Optional[str]:
    """Trouve le chemin vers le binaire FFmpeg embarqué ou système."""
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.exists(exe):
            return exe
    except Exception:
        pass
    
    bundled = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "bin", "ffmpeg.exe"))
    if os.path.exists(bundled):
        return bundled
        
    return shutil.which("ffmpeg")

def get_node_path() -> Optional[str]:
    """Trouve Node.js pour résoudre les défis JavaScript YouTube."""
    return shutil.which("node") or (
        r"C:\Program Files\nodejs\node.exe" if os.path.exists(r"C:\Program Files\nodejs\node.exe") else None
    )

def get_base_ydl_opts() -> Dict[str, Any]:
    """Options de base optimisées pour yt-dlp."""
    ffmpeg_exe = get_ffmpeg_path()
    node_exe = get_node_path()

    opts: Dict[str, Any] = {
        'quiet': True,
        'no_warnings': True,
        'nocheckcertificate': True,
        'geo_bypass': True,
        'windowsfilenames': True,
        'remote_components': ['ejs:github'],
        'extractor_args': {
            'youtube': {
                'player_client': ['android', 'ios', 'tv', 'web', 'mweb']
            }
        },
    }

    if ffmpeg_exe:
        opts['ffmpeg_location'] = ffmpeg_exe

    if node_exe:
        opts['js_runtimes'] = {'node': {'path': node_exe}}

    return opts

def format_duration(seconds: Optional[int]) -> str:
    """Formate une durée en secondes vers hh:mm:ss ou mm:ss."""
    if not seconds:
        return "Inconnue"
    m, s = divmod(int(seconds), 60)
    h, m = divmod(m, 60)
    if h > 0:
        return f"{h:02d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"

def sanitize_filename(name: str) -> str:
    """Nettoie le nom de fichier pour éviter les caractères invalides."""
    cleaned = re.sub(r'[\\/*?:"<>|]', "", name).strip()
    return cleaned if cleaned else "fichier"

YOUTUBE_URL_REGEX = re.compile(
    r'^(https?://)?(www\.|m\.|music\.)?(youtube\.com/(watch\?|shorts/|embed/|playlist\?|clip/)|youtu\.be/)',
    re.IGNORECASE
)

def is_valid_youtube_url(url: str) -> bool:
    """Vérifie si l'URL est une URL YouTube ou YouTube Music valide."""
    return bool(url and YOUTUBE_URL_REGEX.search(url.strip()))

def is_playlist_url(url: str) -> bool:
    """Détecte si l'URL pointe directement vers une playlist."""
    parsed = urllib.parse.urlparse(url.strip())
    if '/playlist' in parsed.path:
        return True
    qs = urllib.parse.parse_qs(parsed.query)
    # Si 'list' est présent sans 'v', c'est explicitement une playlist
    return 'list' in qs and 'v' not in qs

def extract_playlist_id(url: str) -> Optional[str]:
    """Extrait l'ID de la playlist si présent dans l'URL."""
    parsed = urllib.parse.urlparse(url.strip())
    qs = urllib.parse.parse_qs(parsed.query)
    if 'list' in qs and qs['list']:
        return qs['list'][0]
    return None

def extract_video_id(url: str) -> Optional[str]:
    """Extrait l'identifiant YouTube de la vidéo."""
    url = url.strip()
    parsed = urllib.parse.urlparse(url)
    if 'youtu.be' in parsed.netloc:
        return parsed.path.lstrip('/')
    if 'youtube.com' in parsed.netloc:
        if '/shorts/' in parsed.path:
            return parsed.path.split('/shorts/')[-1].split('/')[0].split('?')[0]
        qs = urllib.parse.parse_qs(parsed.query)
        if 'v' in qs and qs['v']:
            return qs['v'][0]
    return None

def get_video_info(url: str) -> Dict[str, Any]:
    """Récupère les métadonnées et résolutions d'une vidéo YouTube ou YouTube Music."""
    ydl_opts = get_base_ydl_opts()
    ydl_opts.update({
        'skip_download': True,
        'noplaylist': True,
    })

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url.strip(), download=False)

    available_heights = set()
    formats = info.get('formats', [])
    for f in formats:
        h = f.get('height')
        if h and f.get('vcodec') != 'none':
            available_heights.add(h)

    standard_resolutions = [2160, 1440, 1080, 720, 480, 360]
    video_qualities = []

    for res in standard_resolutions:
        if any(h >= res for h in available_heights) or res in available_heights:
            label = f"{res}p"
            if res == 2160:
                label += " (4K Ultra HD)"
            elif res == 1440:
                label += " (2K Quad HD)"
            elif res == 1080:
                label += " (Full HD 1080p)"
            elif res == 720:
                label += " (HD 720p)"
            elif res == 480:
                label += " (Standard 480p)"
            elif res == 360:
                label += " (Éco 360p)"
            video_qualities.append({
                "value": str(res),
                "label": label
            })

    if not video_qualities:
        video_qualities.append({"value": "best", "label": "Meilleure qualité disponible"})

    audio_qualities = [
        {"value": "320", "label": "MP3 - 320 kbps (Qualité Studio Maximale)"},
        {"value": "256", "label": "MP3 - 256 kbps (Très Haute Qualité)"},
        {"value": "192", "label": "MP3 - 192 kbps (Standard Haute)"},
        {"value": "128", "label": "MP3 - 128 kbps (Économique)"}
    ]

    video_id = info.get("id") or extract_video_id(url)
    playlist_id = extract_playlist_id(url)

    return {
        "is_playlist": False,
        "id": video_id,
        "title": info.get("title", "Vidéo sans titre"),
        "thumbnail": info.get("thumbnail") or (f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg" if video_id else None),
        "duration": format_duration(info.get("duration")),
        "duration_seconds": info.get("duration", 0),
        "channel": info.get("uploader") or info.get("channel", "Chaîne YouTube"),
        "views": f"{info.get('view_count', 0):,}".replace(",", " ") if info.get('view_count') else "N/A",
        "video_qualities": video_qualities,
        "audio_qualities": audio_qualities,
        "has_associated_playlist": bool(playlist_id),
        "associated_playlist_id": playlist_id,
        "associated_playlist_url": f"https://www.youtube.com/playlist?list={playlist_id}" if playlist_id else None
    }

def get_playlist_info(url: str) -> Dict[str, Any]:
    """Récupère la liste rapide des éléments d'une playlist YouTube."""
    ydl_opts = get_base_ydl_opts()
    ydl_opts.update({
        'skip_download': True,
        'extract_flat': 'in_playlist',
    })

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url.strip(), download=False)

    entries = list(info.get('entries', []))
    items = []
    for idx, e in enumerate(entries, 1):
        if not e:
            continue
        v_id = e.get('id')
        if not v_id:
            continue
        items.append({
            "index": idx,
            "id": v_id,
            "title": e.get('title') or f"Morceau {idx}",
            "duration": format_duration(e.get('duration')),
            "duration_seconds": e.get('duration', 0),
            "uploader": e.get('uploader') or e.get('channel') or info.get('uploader') or "Artiste",
            "thumbnail": e.get('thumbnail') or f"https://i.ytimg.com/vi/{v_id}/hqdefault.jpg",
            "url": f"https://www.youtube.com/watch?v={v_id}"
        })

    first_thumb = items[0]["thumbnail"] if items else None

    return {
        "is_playlist": True,
        "id": info.get("id"),
        "title": info.get("title", "Playlist YouTube"),
        "channel": info.get("uploader") or info.get("channel", "YouTube"),
        "track_count": len(items),
        "thumbnail": info.get("thumbnail") or first_thumb,
        "entries": items,
        "video_qualities": [
            {"value": "1080", "label": "Full HD 1080p"},
            {"value": "720", "label": "HD 720p"},
            {"value": "480", "label": "Standard 480p"},
            {"value": "360", "label": "Économique 360p"}
        ],
        "audio_qualities": [
            {"value": "320", "label": "MP3 - 320 kbps (Qualité Maximale)"},
            {"value": "256", "label": "MP3 - 256 kbps (Très Haute Qualité)"},
            {"value": "192", "label": "MP3 - 192 kbps (Standard Haute)"},
            {"value": "128", "label": "MP3 - 128 kbps (Économique)"}
        ]
    }

def _progress_hook(d: Dict[str, Any], download_id: str, context: Optional[Dict[str, Any]] = None):
    """Callback de progression universel pour yt-dlp."""
    status = d.get('status')
    if status == 'downloading':
        total = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
        downloaded = d.get('downloaded_bytes', 0)
        percent = 0.0
        if total > 0:
            percent = round((downloaded / total) * 100, 1)
        elif '_percent_str' in d:
            clean_str = re.sub(r'\x1b\[[0-9;]*m', '', d['_percent_str']).replace('%', '').strip()
            try:
                percent = float(clean_str)
            except ValueError:
                percent = 0.0

        speed = d.get('_speed_str', '').strip()
        eta = d.get('_eta_str', '').strip()

        # Si nous sommes dans le contexte d'une playlist
        if context and context.get("is_playlist"):
            curr_idx = context.get("current_index", 1)
            total_items = context.get("total_items", 1)
            overall = round(((curr_idx - 1 + (percent / 100.0)) / total_items) * 100, 1)
            
            download_status[download_id] = {
                "status": "downloading",
                "is_playlist": True,
                "current_track": curr_idx,
                "total_tracks": total_items,
                "current_title": context.get("current_title", ""),
                "track_percent": percent,
                "percent": min(overall, 99.9),
                "speed": re.sub(r'\x1b\[[0-9;]*m', '', speed),
                "eta": re.sub(r'\x1b\[[0-9;]*m', '', eta),
                "filename": None,
                "filepath": None,
                "error": None
            }
        else:
            download_status[download_id] = {
                "status": "downloading",
                "is_playlist": False,
                "percent": percent,
                "speed": re.sub(r'\x1b\[[0-9;]*m', '', speed),
                "eta": re.sub(r'\x1b\[[0-9;]*m', '', eta),
                "filename": None,
                "filepath": None,
                "error": None
            }
    elif status == 'finished':
        if download_id in download_status:
            download_status[download_id]["status"] = "processing"
            download_status[download_id]["percent"] = 100

def run_single_download(download_id: str, url: str, format_type: str, quality: str):
    """Téléchargement vidéo ou audio unitaire avec gestion FFmpeg et repli automatique."""
    target_dir = os.path.join(DOWNLOADS_DIR, download_id)
    os.makedirs(target_dir, exist_ok=True)
    out_template = os.path.join(target_dir, "%(title).180B.%(ext)s")

    download_status[download_id] = {
        "status": "starting",
        "is_playlist": False,
        "percent": 0.0,
        "speed": "",
        "eta": "",
        "filename": None,
        "filepath": None,
        "error": None,
        "created_at": time.time()
    }

    ydl_opts = get_base_ydl_opts()
    ydl_opts.update({
        'outtmpl': out_template,
        'progress_hooks': [lambda d: _progress_hook(d, download_id)],
        'noplaylist': True,
    })

    ffmpeg_available = bool(get_ffmpeg_path())

    if format_type == "audio":
        if ffmpeg_available:
            ydl_opts.update({
                'format': 'bestaudio/best',
                'postprocessors': [{
                    'key': 'FFmpegExtractAudio',
                    'preferredcodec': 'mp3',
                    'preferredquality': quality if quality.isdigit() else '320',
                }],
            })
        else:
            # Repli direct sans conversion si FFmpeg est absent
            ydl_opts.update({
                'format': 'bestaudio[ext=m4a]/bestaudio/best',
            })
    else:
        # Vidéo
        if ffmpeg_available:
            if quality.isdigit():
                fmt = f"bestvideo[height<={quality}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={quality}]+bestaudio/best[height<={quality}]/best"
            else:
                fmt = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
            ydl_opts.update({
                'format': fmt,
                'merge_output_format': 'mp4',
            })
        else:
            # Repli direct progressif
            ydl_opts.update({
                'format': f"best[height<={quality}][ext=mp4]/best[ext=mp4]/best" if quality.isdigit() else "best[ext=mp4]/best",
            })

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])

        # Récupération du fichier généré
        downloaded_files = [
            f for f in os.listdir(target_dir) 
            if not f.endswith('.part') and not f.endswith('.ytdl') and not f.endswith('.temp')
        ]
        if downloaded_files:
            final_file = downloaded_files[0]
            final_path = os.path.join(target_dir, final_file)
            download_status[download_id] = {
                "status": "completed",
                "is_playlist": False,
                "percent": 100.0,
                "speed": "",
                "eta": "",
                "filename": final_file,
                "filepath": final_path,
                "error": None,
                "created_at": time.time()
            }
        else:
            download_status[download_id] = {
                "status": "error",
                "error": "Le fichier téléchargé n'a pas pu être localisé sur le serveur."
            }
    except Exception as e:
        download_status[download_id] = {
            "status": "error",
            "percent": 0.0,
            "error": str(e)
        }

def run_playlist_download(
    download_id: str, 
    items: List[Dict[str, Any]], 
    format_type: str, 
    quality: str, 
    playlist_title: str
):
    """Télécharge une sélection de vidéos/musiques d'une playlist et les compresse en ZIP."""
    target_dir = os.path.join(DOWNLOADS_DIR, download_id)
    raw_files_dir = os.path.join(target_dir, "tracks")
    os.makedirs(raw_files_dir, exist_ok=True)

    download_status[download_id] = {
        "status": "starting",
        "is_playlist": True,
        "current_track": 1,
        "total_tracks": len(items),
        "current_title": items[0]["title"] if items else "",
        "percent": 0.0,
        "speed": "",
        "eta": "",
        "filename": None,
        "filepath": None,
        "error": None,
        "created_at": time.time()
    }

    ffmpeg_available = bool(get_ffmpeg_path())
    total_items = len(items)

    for i, item in enumerate(items, 1):
        context = {
            "is_playlist": True,
            "current_index": i,
            "total_items": total_items,
            "current_title": item["title"]
        }

        # Nommage avec préfixe d'index pour un classement propre
        track_prefix = f"{i:02d} - "
        out_tmpl = os.path.join(raw_files_dir, f"{track_prefix}%(title).150B.%(ext)s")

        ydl_opts = get_base_ydl_opts()
        ydl_opts.update({
            'outtmpl': out_tmpl,
            'progress_hooks': [lambda d: _progress_hook(d, download_id, context)],
            'noplaylist': True,
        })

        if format_type == "audio":
            if ffmpeg_available:
                ydl_opts.update({
                    'format': 'bestaudio/best',
                    'postprocessors': [{
                        'key': 'FFmpegExtractAudio',
                        'preferredcodec': 'mp3',
                        'preferredquality': quality if quality.isdigit() else '320',
                    }],
                })
            else:
                ydl_opts.update({
                    'format': 'bestaudio[ext=m4a]/bestaudio/best',
                })
        else:
            if ffmpeg_available:
                fmt = f"bestvideo[height<={quality}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={quality}]+bestaudio/best[height<={quality}]/best" if quality.isdigit() else "bestvideo+bestaudio/best"
                ydl_opts.update({
                    'format': fmt,
                    'merge_output_format': 'mp4',
                })
            else:
                ydl_opts.update({
                    'format': f"best[height<={quality}][ext=mp4]/best[ext=mp4]/best" if quality.isdigit() else "best[ext=mp4]/best",
                })

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([item["url"]])
        except Exception as e:
            # En cas d'échec sur un titre spécifique, on continue avec les autres titres
            print(f"Erreur téléchargement piste {i} ({item.get('title')}): {e}")

    # Assemblage de l'archive ZIP
    download_status[download_id]["status"] = "processing"
    download_status[download_id]["percent"] = 100.0

    clean_pl_title = sanitize_filename(playlist_title) or "Playlist_TubeStream"
    zip_filename = f"{clean_pl_title}.zip"
    zip_filepath = os.path.join(target_dir, zip_filename)

    try:
        downloaded_tracks = [
            f for f in os.listdir(raw_files_dir)
            if not f.endswith('.part') and not f.endswith('.ytdl') and not f.endswith('.temp')
        ]

        if not downloaded_tracks:
            download_status[download_id] = {
                "status": "error",
                "error": "Aucun titre n'a pu être téléchargé avec succès dans cette playlist."
            }
            return

        with zipfile.ZipFile(zip_filepath, 'w', zipfile.ZIP_DEFLATED) as zip_f:
            for track_file in downloaded_tracks:
                full_path = os.path.join(raw_files_dir, track_file)
                zip_f.write(full_path, arcname=track_file)

        download_status[download_id] = {
            "status": "completed",
            "is_playlist": True,
            "percent": 100.0,
            "total_tracks": total_items,
            "filename": zip_filename,
            "filepath": zip_filepath,
            "error": None,
            "created_at": time.time()
        }
    except Exception as e:
        download_status[download_id] = {
            "status": "error",
            "error": f"Erreur lors de la création du fichier ZIP : {str(e)}"
        }

def start_download(url: str, format_type: str, quality: str, download_id: str):
    """Lance un téléchargement unitaire en thread."""
    thread = threading.Thread(
        target=run_single_download,
        args=(download_id, url, format_type, quality),
        daemon=True
    )
    thread.start()

def start_playlist_download(
    download_id: str, 
    items: List[Dict[str, Any]], 
    format_type: str, 
    quality: str, 
    playlist_title: str
):
    """Lance un téléchargement de playlist en thread."""
    thread = threading.Thread(
        target=run_playlist_download,
        args=(download_id, items, format_type, quality, playlist_title),
        daemon=True
    )
    thread.start()

def cleanup_old_downloads(max_age_seconds: int = 3600):
    """Supprime les dossiers temporaires de téléchargement datant de plus d'1 heure."""
    now = time.time()
    try:
        if not os.path.exists(DOWNLOADS_DIR):
            return
        for entry in os.listdir(DOWNLOADS_DIR):
            entry_path = os.path.join(DOWNLOADS_DIR, entry)
            if os.path.isdir(entry_path):
                # Vérifier l'âge du dossier
                folder_mtime = os.path.getmtime(entry_path)
                if now - folder_mtime > max_age_seconds:
                    try:
                        shutil.rmtree(entry_path, ignore_errors=True)
                    except Exception:
                        pass
    except Exception as e:
        print(f"Erreur lors du nettoyage automatique : {e}")

# Démarrer une tâche de fond périodique de nettoyage (toutes les 15 minutes)
def _cleanup_daemon():
    while True:
        time.sleep(900)
        cleanup_old_downloads(3600)

_daemon_thread = threading.Thread(target=_cleanup_daemon, daemon=True)
_daemon_thread.start()
