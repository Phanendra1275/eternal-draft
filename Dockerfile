FROM python:3.11-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    REMOTION_CHROME_EXECUTABLE=/usr/bin/chromium \
    REMOTION_BUNDLE_DIR=/app/frontend/.remotion-bundle \
    REMOTION_CONCURRENCY=1 \
    STORAGE_DIR=/tmp/eternaldraft \
    PORT=7860

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    gnupg \
    ca-certificates \
    chromium \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    fonts-noto-core \
    fonts-noto-extra \
    fonts-lohit-telu \
    fontconfig \
  && mkdir -p /usr/share/fonts/truetype/eternaldraft \
  && curl -fsSL "https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm0K0.ttf" -o /usr/share/fonts/truetype/eternaldraft/Anton.ttf || true \
  && curl -fsSL "https://fonts.gstatic.com/s/archivoblack/v23/HTxqL289NzCGg4MzN6KJ7eW6OYs.ttf" -o /usr/share/fonts/truetype/eternaldraft/ArchivoBlack.ttf || true \
  && curl -fsSL "https://fonts.gstatic.com/s/lato/v25/S6u_w4BMUTPHjxsI3wiPHA.ttf" -o /usr/share/fonts/truetype/eternaldraft/Lato-BlackItalic.ttf || true \
  && curl -fsSL "https://fonts.gstatic.com/s/pinyonscript/v24/6xKpdSJbL9-e9LuoeQiDRQR8aOI.ttf" -o /usr/share/fonts/truetype/eternaldraft/PinyonScript.ttf || true \
  && curl -fsSL "https://fonts.gstatic.com/s/playfairdisplay/v40/nuFRD-vYSZviVYUb_rj3ij__anPXDTnCjmHKM4nYO7KN_k-UbtY.ttf" -o /usr/share/fonts/truetype/eternaldraft/PlayfairDisplay-BoldItalic.ttf || true \
  && fc-cache -f || true \
  && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install frontend Node dependencies and pre-bundle Remotion composition once during build
# (avoids running Webpack inside every export job — saves ~600MB RAM in cloud containers)
COPY frontend/package*.json ./frontend/
RUN cd /app/frontend && npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY frontend ./frontend
RUN cd /app/frontend && node remotion/render.mjs --bundle-only /app/frontend/.remotion-bundle

# Install backend Python dependencies
COPY backend/requirements.txt ./backend/
RUN pip install --no-cache-dir -r /app/backend/requirements.txt
COPY backend ./backend

# Ensure writable temp storage exists for uploads, exports, and scratch files
RUN mkdir -p /tmp/eternaldraft/uploads /tmp/eternaldraft/exports /tmp/eternaldraft/temp \
  && chmod -R 777 /tmp/eternaldraft

WORKDIR /app/backend

EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
