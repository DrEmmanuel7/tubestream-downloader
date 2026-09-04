# 🎥 TubeStream - Téléchargeur YouTube Privé & Sécurisé

Une alternative 100% propre, privée et sans publicité aux sites tiers comme SaveFrom (qui injectent souvent des publicités douteuses ou des redirections trompeuses).

## 🚀 Caractéristiques

- **🛡️ 100% Sûr et Local** : Tourne sur votre propre machine. Zéro publicité, zéro traqueur, zéro risque de virus.
- **🎬 Résolutions Multiples** : Téléchargement jusqu'en 1080p, 2K ou 4K selon la vidéo (avec assemblage automatique du flux audio et vidéo via FFmpeg).
- **🎵 Extraction Audio MP3** : Extrait et convertit en MP3 jusqu'à 320 kbps.
- **⚡ Moteur Haute Performance** : Propulsé par `yt-dlp` (le projet open source de référence mondial) et `FastAPI`.
- **✨ Interface Moderne** : Thème sombre épuré, bouton coller automatique, aperçu de la miniature et barre de progression en temps réel.

---

## 💻 Démarrage Rapide

### Méthode 1 : En 1 Clic (Recommandé sous Windows)
Double-cliquez simplement sur le fichier :
```
start.bat
```
Ce script vérifie les dépendances Python, démarre le serveur local et ouvre automatiquement votre navigateur sur `http://localhost:8000`.

---

### Méthode 2 : En ligne de commande (PowerShell / CMD)
1. Installez les dépendances :
   ```powershell
   python -m pip install -r requirements.txt
   ```
2. Lancez le serveur :
   ```powershell
   python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
3. Ouvrez votre navigateur sur : [http://localhost:8000](http://localhost:8000)

---

## 🛠️ Structure du Projet

```
yt-downloader/
├── app/
│   ├── __init__.py
│   ├── main.py            # API FastAPI (routes de scan et téléchargement)
│   ├── downloader.py      # Moteur d'extraction yt-dlp & conversion FFmpeg
│   └── static/            # Interface utilisateur
│       ├── index.html     # Page Web TailwindCSS & Lucide Icons
│       ├── app.js         # Logique frontend (appels API, progression)
│       └── style.css      # Design et animations
├── downloads/             # Dossier où sont assemblés les fichiers temporaires
├── requirements.txt       # Bibliothèques Python requises
└── start.bat              # Lanceur rapide Windows
```
