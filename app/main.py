import os
import re
import uuid
import urllib.parse
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, HttpUrl

from app.downloader import (
    get_video_info,
    start_download,
    download_status,
    DOWNLOADS_DIR
)

app = FastAPI(
    title="YouTube Downloader Private",
    description="Application sécurisée et sans publicité pour télécharger des vidéos et musiques YouTube.",
    version="1.0.0"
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

@app.get("/style.css")
async def get_css():
    return FileResponse(os.path.join(STATIC_DIR, "style.css"), media_type="text/css")

@app.get("/app.js")
async def get_js():
    return FileResponse(os.path.join(STATIC_DIR, "app.js"), media_type="application/javascript")

class VideoInfoRequest(BaseModel):
    url: str

class StartDownloadRequest(BaseModel):
    url: str
    format: str = "video"  # "video" ou "audio"
    quality: str = "1080"  # ex: "1080", "720", "320"

@app.get("/", response_class=HTMLResponse)
async def serve_home():
    index_file = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_file):
        with open(index_file, "r", encoding="utf-8") as f:
            return HTMLResponse(content=f.read())
    return HTMLResponse(content="<h1>Interface en cours de chargement...</h1>")

YOUTUBE_REGEX = re.compile(
    r'^(https?://)?(www\.|m\.)?(youtube\.com/(watch\?v=|shorts/|embed/)|youtu\.be/)[\w\-]+',
    re.IGNORECASE
)

@app.post("/api/info")
async def fetch_info(req: VideoInfoRequest):
    url = (req.url or "").strip()
    if not url or not YOUTUBE_REGEX.search(url):
        raise HTTPException(
            status_code=400, 
            detail="Veuillez fournir un lien YouTube valide (ex: https://www.youtube.com/watch?v=... ou https://youtu.be/...)."
        )
    try:
        data = get_video_info(url)
        return {"success": True, "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors de l'analyse du lien : {str(e)}")

@app.post("/api/download/start")
async def initiate_download(req: StartDownloadRequest):
    if not req.url:
        raise HTTPException(status_code=400, detail="Lien manquant.")
    
    download_id = str(uuid.uuid4())
    start_download(
        url=req.url.strip(),
        format_type=req.format,
        quality=req.quality,
        download_id=download_id
    )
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
    filename = status.get("filename", "video.mp4")

    if not filepath or not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Fichier introuvable sur le disque.")
    
    return FileResponse(
        path=filepath,
        filename=filename,
        media_type="application/octet-stream"
    )
