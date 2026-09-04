@echo off
chcp 65001 > nul
title TubeStream - Téléchargeur YouTube Privé & Public

echo ========================================================
echo        TubeStream - Téléchargeur YouTube Privé
echo        100%% Sécurisé • Sans Publicités • Zéro Malware
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Vérification des dépendances Python...
python -m pip install --quiet --upgrade -r requirements.txt
if %errorlevel% neq 0 (
    echo [ERREUR] Impossible d'installer les dépendances Python.
    pause
    exit /b
)

echo [2/3] Démarrage du tunnel public sécurisé Cloudflare...
if exist "cloudflared.exe" (
    start "TubeStream Public Tunnel" /min cloudflared.exe tunnel --url http://127.0.0.1:8000
)

echo [3/3] Démarrage du serveur web local...
echo.
echo -> Interface Locale : http://localhost:8000
echo -> Interface Publique Netlify : https://tubestream-youtube-dl.netlify.app
echo.

REM Ouvre automatiquement l'interface web dans le navigateur
start "" powershell -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:8000'"

python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

pause
