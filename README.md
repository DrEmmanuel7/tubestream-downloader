# 🎥 TubeStream Pro - Téléchargeur YouTube & YouTube Music Privé

Une alternative 100% propre, rapide, privée et sans publicité aux sites tiers douteux. Tourne sur votre propre machine avec moteur FFmpeg haute performance embarqué.

---

## 🚀 Nouvelles Fonctionnalités Majeures (v2.0)

- **🛡️ FFmpeg Portable Embarqué** : Aucun besoin d'installer FFmpeg sur votre machine ou de configurer le PATH Windows. Le moteur gère l'assemblage 1080p/4K et l'extraction MP3 320 kbps de manière totalement autonome.
- **🎶 Support Complet YouTube Music & Clips** : Détection et résolution automatique des défis JavaScript de YouTube grâce à Node.js et `ejs:github` pour éviter tout blocage ou téléchargement avorté.
- **📦 Téléchargement de Playlists en 1 Clic** :
  - Détection automatique des playlists et albums.
  - Vue détaillée avec sélection interactive (tout sélectionner, sélection par morceau).
  - Téléchargement et compression de toute la sélection dans une archive **`.ZIP`**.
- **▶ Lecteur Multimédia Intégré** : Prévisualisez et écoutez directement les vidéos et morceaux avant de les enregistrer.
- **📜 Historique Local des Téléchargements** : Sauvegarde locale de vos téléchargements récents avec bouton pour relancer instantanément.
- **🧹 Nettoyage Automatique & Manuel** : Purge automatique des fichiers temporaires après expiration pour préserver votre espace disque.
- **⚡ Environnement Virtuel Automatisé** : `start.bat` configure et lance un environnement isolé `.venv` sans polluer votre Python global.

---

## 💻 Démarrage Rapide sous Windows

### Méthode Recommandée (En 1 Clic)
Double-cliquez simplement sur le fichier :
```
start.bat
```
Le script configure automatiquement l'environnement virtuel, vérifie les dépendances et ouvre l'interface sur `http://localhost:8000`.

---

### Méthode Manuelle (PowerShell / Terminal)
1. Activez ou créez l'environnement virtuel :
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
2. Installez les dépendances :
   ```powershell
   pip install -r requirements.txt
   ```
3. Lancez le serveur :
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
4. Ouvrez votre navigateur sur [http://localhost:8000](http://localhost:8000).

---

## 🛠️ Structure du Projet

```
tubestream-downloader/
├── app/
│   ├── __init__.py
│   ├── main.py            # API FastAPI (routes unitaire, playlist, purge)
│   ├── downloader.py      # Moteur yt-dlp, FFmpeg embarqué & archivage ZIP
│   └── static/            # Interface utilisateur moderne
│       ├── index.html     # Page Web TailwindCSS, Lecteur & Playlists
│       ├── app.js         # Logique frontend, gestion d'historique & polling
│       └── style.css      # Thème sombre épuré & scrollbars
├── downloads/             # Dossier temporaire nettoyé automatiquement
├── requirements.txt       # Dépendances (FastAPI, yt-dlp, imageio-ffmpeg)
├── start.bat              # Lanceur Windows automatisé avec .venv
└── test_app.py            # Tests de validation unitaire
```
