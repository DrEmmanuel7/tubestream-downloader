@echo off
chcp 65001 > nul
title TubeStream Pro - Studio Privé & Sécurisé

echo ===================================================================
echo     🎥 TubeStream Pro - Téléchargeur YouTube & YouTube Music
echo     100%% Sécurisé • Moteur FFmpeg Embarqué • Playlists en ZIP
echo ===================================================================
echo.

cd /d "%~dp0"

REM 1. Vérification de Python
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERREUR] Python n'est pas détecté sur votre système.
    echo Veuillez installer Python depuis https://www.python.org/downloads/
    pause
    exit /b
)

REM 2. Création de l'environnement virtuel .venv si absent
if not exist ".venv\Scripts\python.exe" (
    echo [1/3] Création de l'environnement virtuel isolé (.venv)...
    python -m venv .venv
    if %errorlevel% neq 0 (
        echo [ERREUR] Échec de la création de l'environnement virtuel.
        pause
        exit /b
    )
)

REM 3. Vérification et mise à jour des dépendances
echo [2/3] Vérification des dépendances (FastAPI, yt-dlp, FFmpeg portable)...
.\.venv\Scripts\python.exe -m pip install --quiet --upgrade -r requirements.txt
if %errorlevel% neq 0 (
    echo [ATTENTION] Problème lors de la mise à jour des paquets. Tentative de continuation...
)

REM 4. Démarrage du serveur et ouverture automatique du navigateur
echo [3/3] Démarrage du serveur TubeStream Pro...
echo.
echo -> Interface Locale : http://localhost:8000
echo -> Appuyez sur Ctrl+C dans cette fenêtre pour arrêter le serveur.
echo.

start "" powershell -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:8000'"

.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

pause
