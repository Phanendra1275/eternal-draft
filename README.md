# FluxoCut — AI Multilingual Video Captioning & Auto-Trim Studio

A full-stack monorepo (`/frontend` + `/backend`) inspired by FluxoCut for generating word-timed captions in 80+ languages (including Romanized Indian transliteration: **Hinglish, Telugish, Tanglish, Kannadish, Manglish**), animating them in real time with Remotion, running AI Auto-Trim, and exporting burned-in MP4s or `.srt`/`.vtt` subtitles.

## Prerequisites
- **Node.js 20+** & **npm**
- **Python 3.11+**
- **FFmpeg** (available on `PATH`)

## 1. Start the Backend (`/backend`)
```powershell
cd backend
copy .env.example .env   # Optional: add GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- API docs: `http://127.0.0.1:8000/docs`
- Uses SQLite (`fluxocut.db`) and local `/uploads` & `/exports` folders.
- Without API keys, the backend automatically runs in local/demo mode (using `faster-whisper` if installed, or deterministic word-timed alignment) + FFmpeg `silencedetect` and MP4/SRT/VTT export.

## 2. Start the Frontend (`/frontend`)
```powershell
cd frontend
npm run dev
```
- Open `http://localhost:3000`
- Next.js rewrites `/api/*`, `/uploads/*`, and `/exports/*` to `http://127.0.0.1:8000`.
