# FluxoCut — AI Multilingual Video Captioning & Auto-Trim Studio

A full-stack monorepo (`/frontend` + `/backend`) inspired by FluxoCut for generating word-timed captions in 80+ languages (including Romanized Indian transliteration: **Hinglish, Telugish, Tanglish, Kannadish, Manglish**), animating them in real time with Remotion, running AI Auto-Trim, and exporting burned-in MP4s or `.srt`/`.vtt` subtitles.

## Prerequisites
- **Node.js 20+** & **npm**
- **Python 3.11+**
- **FFmpeg** (available on `PATH`)

## Set Up Supabase Auth (required)
Projects belong to the signed-in user, so `/projects`, `/editor`, and the project APIs need a Supabase project.

1. Create a project at [supabase.com](https://supabase.com) and copy the **Project URL** and **publishable key** from **Connect**.
2. Set these variables, using the same values in both apps. Never use the secret/`service_role` key.

   | Where | Variables |
   | --- | --- |
   | `frontend/.env.local` (Vercel: Environment Variables) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
   | `backend/.env` (Hugging Face Space: Settings → Variables) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` |

3. In **Authentication → URL Configuration**, set the **Site URL** to your deployed site, and add `http://localhost:3000/**` and `https://<your-domain>/**` to **Redirect URLs**.

The backend verifies tokens against the project's public signing keys. Projects still on the legacy shared JWT secret also work, but each token is checked with the Supabase Auth server (cached for 60 seconds).

## 1. Start the Backend (`/backend`)
```powershell
cd backend
copy .env.example .env   # Set SUPABASE_URL; optional: add GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- API docs: `http://127.0.0.1:8000/docs`
- Uses SQLite (`fluxocut.db`) and local `/uploads` & `/exports` folders.
- Without API keys, the backend automatically runs in local/demo mode (using `faster-whisper` if installed, or deterministic word-timed alignment) + FFmpeg `silencedetect` and MP4/SRT/VTT export.

## 2. Start the Frontend (`/frontend`)
```powershell
cd frontend
copy .env.example .env.local   # Set the NEXT_PUBLIC_SUPABASE_* values
npm install
npm run dev
```
- Open `http://localhost:3000`
- Next.js rewrites `/api/*`, `/uploads/*`, and `/exports/*` to `http://127.0.0.1:8000`.
