import os
import uuid
from typing import List, Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.downloader import (
    is_valid_youtube_url,
    is_playlist_url,
    get_video_info,
    get_playlist_info,
    start_download,
    start_playlist_download,
    download_status,
    cleanup_old_downloads,
    DOWNLOADS_DIR
)

app = FastAPI(
    title="TubeStream - Téléchargeur YouTube & YouTube Music Privé",
    description="Application sécurisée, rapide et sans publicité pour télécharger des vidéos, musiques et playlists entières.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "tubestream-backend"}

@app.get("/style.css")
async def get_css():
    return FileResponse(os.path.join(STATIC_DIR, "style.css"), media_type="text/css")

@app.get("/app.js")
async def get_js():
    return FileResponse(os.path.join(STATIC_DIR, "app.js"), media_type="application/javascript")

@app.get("/", response_class=HTMLResponse)
async def serve_home():
    index_file = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_file):
        with open(index_file, "r", encoding="utf-8") as f:
            return HTMLResponse(content=f.read())
    return HTMLResponse(content="<h1>TubeStream - Chargement de l'interface...</h1>")

class VideoInfoRequest(BaseModel):
    url: str
    force_playlist: Optional[bool] = False

class StartDownloadRequest(BaseModel):
    url: str
    format: str = "video"  # "video" ou "audio"
    quality: str = "1080"  # ex: "1080", "720", "320"

class PlaylistItem(BaseModel):
    id: str
    title: str
    url: str

class StartPlaylistDownloadRequest(BaseModel):
    items: List[PlaylistItem]
    format: str = "audio"  # "audio" ou "video"
    quality: str = "320"
    playlist_title: Optional[str] = "Playlist YouTube"

@app.post("/api/info")
async def fetch_info(req: VideoInfoRequest):
    url = (req.url or "").strip()
    if not url or not is_valid_youtube_url(url):
        raise HTTPException(
            status_code=400,
            detail="Veuillez fournir un lien YouTube ou YouTube Music valide (ex: https://www.youtube.com/watch?v=... ou https://music.youtube.com/watch?v=... ou https://youtu.be/...)."
        )
    
    try:
        # Si demandé ou si c'est explicitement une URL de playlist
        if req.force_playlist or is_playlist_url(url):
            data = get_playlist_info(url)
            return {"success": True, "is_playlist": True, "data": data}
        else:
            data = get_video_info(url)
            return {"success": True, "is_playlist": False, "data": data}
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Erreur lors de l'analyse du lien : {str(e)}"
        )

@app.post("/api/download/start")
async def initiate_download(req: StartDownloadRequest, background_tasks: BackgroundTasks):
    url = (req.url or "").strip()
    if not url or not is_valid_youtube_url(url):
        raise HTTPException(status_code=400, detail="Lien YouTube invalide ou manquant.")
    
    download_id = str(uuid.uuid4())
    start_download(
        url=url,
        format_type=req.format,
        quality=req.quality,
        download_id=download_id
    )
    
    # Nettoyage automatique en tâche de fond des téléchargements expirés
    background_tasks.add_task(cleanup_old_downloads, 3600)

    return {"success": True, "download_id": download_id}

@app.post("/api/download/playlist/start")
async def initiate_playlist_download(req: StartPlaylistDownloadRequest, background_tasks: BackgroundTasks):
    if not req.items:
        raise HTTPException(status_code=400, detail="Aucun titre sélectionné pour le téléchargement.")
    
    download_id = str(uuid.uuid4())
    items_dict = [item.model_dump() for item in req.items]
    
    start_playlist_download(
        download_id=download_id,
        items=items_dict,
        format_type=req.format,
        quality=req.quality,
        playlist_title=req.playlist_title or "Playlist YouTube"
    )

    background_tasks.add_task(cleanup_old_downloads, 3600)

    return {"success": True, "download_id": download_id}

@app.get("/api/download/status/{download_id}")
async def get_status(download_id: str):
    status = download_status.get(download_id)
    if not status:
        raise HTTPException(status_code=404, detail="Téléchargement introuvable.")
    return status

@app.get("/api/download/file/{download_id}")
async def download_file(download_id: str):
    status = download_status.get(download_id)
    if not status or status.get("status") != "completed":
        raise HTTPException(status_code=400, detail="Le fichier n'est pas encore prêt ou a rencontré une erreur.")
    
    filepath = status.get("filepath")
    filename = status.get("filename", "media.mp4")

    if not filepath or not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Fichier introuvable sur le disque.")
    
    media_type = "application/zip" if filename.endswith(".zip") else (
        "audio/mpeg" if filename.endswith(".mp3") else "video/mp4"
    )

    return FileResponse(
        path=filepath,
        filename=filename,
        media_type=media_type
    )

@app.post("/api/cleanup")
async def manual_cleanup():
    """Déclenche le nettoyage manuel des fichiers temporaires anciens."""
    cleanup_old_downloads(max_age_seconds=0)
    return {"success": True, "message": "Nettoyage du cache terminé avec succès."}
