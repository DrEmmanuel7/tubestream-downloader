import os
import re
import threading
from typing import Dict, Any, Optional
import yt_dlp

DOWNLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "downloads"))
os.makedirs(DOWNLOADS_DIR, exist_ok=True)

# Suivi de la progression en mémoire
download_status: Dict[str, Dict[str, Any]] = {}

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
    """Nettoie le nom de fichier pour éviter les caractères invalides Windows/Linux."""
    return re.sub(r'[\\/*?:"<>|]', "", name).strip()

def get_video_info(url: str) -> Dict[str, Any]:
    """Récupère les métadonnées et résolutions d'une vidéo YouTube."""
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'skip_download': True,
        'nocheckcertificate': True,
        'geo_bypass': True,
    }
    
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)
        
    # Filtrer les résolutions vidéo disponibles
    available_heights = set()
    formats = info.get('formats', [])
    for f in formats:
        h = f.get('height')
        # On ne garde que les résolutions avec flux vidéo
        if h and f.get('vcodec') != 'none':
            available_heights.add(h)
            
    standard_resolutions = [2160, 1440, 1080, 720, 480, 360]
    video_qualities = []
    
    for res in standard_resolutions:
        # Si une résolution équivalente ou supérieure existe
        if any(h >= res for h in available_heights) or res in available_heights:
            label = f"{res}p"
            if res == 2160:
                label += " (4K)"
            elif res == 1440:
                label += " (2K)"
            elif res == 1080:
                label += " (Full HD)"
            elif res == 720:
                label += " (HD)"
            video_qualities.append({
                "value": str(res),
                "label": label
            })
            
    if not video_qualities:
        video_qualities.append({"value": "best", "label": "Meilleure qualité disponible"})

    audio_qualities = [
        {"value": "320", "label": "MP3 - 320 kbps (Qualité Maximale)"},
        {"value": "256", "label": "MP3 - 256 kbps (Très Haute Qualité)"},
        {"value": "192", "label": "MP3 - 192 kbps (Standard Haute)"},
        {"value": "128", "label": "MP3 - 128 kbps (Économique)"}
    ]

    return {
        "id": info.get("id"),
        "title": info.get("title", "Vidéo sans titre"),
        "thumbnail": info.get("thumbnail"),
        "duration": format_duration(info.get("duration")),
        "duration_seconds": info.get("duration", 0),
        "channel": info.get("uploader") or info.get("channel", "Chaîne inconnue"),
        "views": f"{info.get('view_count', 0):,}".replace(",", " ") if info.get('view_count') else "N/A",
        "video_qualities": video_qualities,
        "audio_qualities": audio_qualities
    }

def _progress_hook(d: Dict[str, Any], download_id: str):
    """Callback de progression pour yt-dlp."""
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

        download_status[download_id] = {
            "status": "downloading",
            "percent": percent,
            "speed": re.sub(r'\x1b\[[0-9;]*m', '', speed),
            "eta": re.sub(r'\x1b\[[0-9;]*m', '', eta),
            "filename": None,
            "error": None
        }
    elif status == 'finished':
        download_status[download_id]["status"] = "processing"
        download_status[download_id]["percent"] = 100

def run_download_thread(download_id: str, url: str, format_type: str, quality: str):
    """Télécharge la vidéo ou l'audio dans un thread en arrière-plan."""
    target_dir = os.path.join(DOWNLOADS_DIR, download_id)
    os.makedirs(target_dir, exist_ok=True)
    out_template = os.path.join(target_dir, "%(title).200B.%(ext)s")

    download_status[download_id] = {
        "status": "starting",
        "percent": 0.0,
        "speed": "",
        "eta": "",
        "filename": None,
        "filepath": None,
        "error": None
    }

    ydl_opts: Dict[str, Any] = {
        'outtmpl': out_template,
        'progress_hooks': [lambda d: _progress_hook(d, download_id)],
        'quiet': True,
        'no_warnings': True,
        'nocheckcertificate': True,
        'geo_bypass': True,
        'windowsfilenames': True,
    }

    if format_type == "audio":
        ydl_opts.update({
            'format': 'bestaudio/best',
            'postprocessors': [{
                'key': 'FFmpegExtractAudio',
                'preferredcodec': 'mp3',
                'preferredquality': quality if quality.isdigit() else '320',
            }],
        })
    else:
        # Format vidéo MP4 avec fusion audio AAC/M4A via FFmpeg
        if quality.isdigit():
            fmt = f"bestvideo[height<={quality}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={quality}]+bestaudio/best[height<={quality}]/best"
        else:
            fmt = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
            
        ydl_opts.update({
            'format': fmt,
            'merge_output_format': 'mp4',
        })

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])

        # Trouver le fichier résultant dans target_dir
        downloaded_files = [f for f in os.listdir(target_dir) if not f.endswith('.part') and not f.endswith('.ytdl')]
        if downloaded_files:
            final_file = downloaded_files[0]
            final_path = os.path.join(target_dir, final_file)
            download_status[download_id] = {
                "status": "completed",
                "percent": 100.0,
                "speed": "",
                "eta": "",
                "filename": final_file,
                "filepath": final_path,
                "error": None
            }
        else:
            download_status[download_id] = {
                "status": "error",
                "percent": 0.0,
                "error": "Fichier introuvable après téléchargement."
            }
    except Exception as e:
        download_status[download_id] = {
            "status": "error",
            "percent": 0.0,
            "error": str(e)
        }

def start_download(url: str, format_type: str, quality: str, download_id: str):
    """Lance le téléchargement de manière asynchrone."""
    thread = threading.Thread(
        target=run_download_thread,
        args=(download_id, url, format_type, quality),
        daemon=True
    )
    thread.start()
