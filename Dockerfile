FROM python:3.11-slim

# Installer FFmpeg, Node.js (pour les défis JS YouTube) et certificats
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    nodejs \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copier et installer les dépendances
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copier l'application
COPY app/ ./app/

# Créer le répertoire de téléchargements
RUN mkdir -p downloads

ENV PORT=8000
EXPOSE 8000

# Lancer uvicorn en écoutant sur le port fourni par Render
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
