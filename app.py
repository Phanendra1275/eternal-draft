import os
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend"
BACKEND_DIR = ROOT_DIR / "backend"

# Configure system Chromium and low-memory Remotion defaults for free HF Gradio Spaces
os.environ.setdefault("PUPPETEER_EXECUTABLE_PATH", "/usr/bin/chromium")
os.environ.setdefault("REMOTION_CHROME_EXECUTABLE", "/usr/bin/chromium")
os.environ.setdefault("REMOTION_CONCURRENCY", "1")
os.environ.setdefault("STORAGE_DIR", "/tmp/eternaldraft")


def _ensure_frontend_node_modules() -> None:
    """Install /frontend Node dependencies on startup if missing so @remotion/renderer is ready."""
    node_modules = FRONTEND_DIR / "node_modules"
    if not FRONTEND_DIR.exists() or node_modules.exists():
        return
    try:
        print("[STARTUP] Installing frontend Node dependencies for @remotion/renderer...")
        subprocess.run(
            ["npm", "install", "--omit=dev", "--no-audit", "--no-fund"],
            cwd=str(FRONTEND_DIR),
            check=True,
        )
        print("[STARTUP] Frontend Node dependencies ready.")
    except Exception as exc:
        print(f"[STARTUP] Warning: npm install failed ({exc}). Fast draft (.ass) export remains available.")


def _load_fastapi_app():
    """Import FastAPI app from backend.main without colliding with root app.py module name."""
    backend_str = str(BACKEND_DIR)
    if backend_str not in sys.path:
        sys.path.insert(0, backend_str)

    # Guard against root app.py shadowing backend/app package when loaded as module "app"
    existing_app_mod = sys.modules.get("app")
    swapped = existing_app_mod is not None and not hasattr(existing_app_mod, "__path__")
    if swapped:
        del sys.modules["app"]
    try:
        from backend.main import app as fastapi_app
        return fastapi_app
    finally:
        if swapped and existing_app_mod is not None:
            sys.modules["app"] = existing_app_mod


_ensure_frontend_node_modules()

import gradio as gr  # noqa: E402
import uvicorn  # noqa: E402

fastapi_app = _load_fastapi_app()

with gr.Blocks(title="Eternal Draft Studio API") as demo:
    gr.Markdown(
        "# Eternal Draft Backend API\n"
        "FastAPI + Remotion + FFmpeg engine is running on port **7860**.\n\n"
        "- Health check: `/api/health`\n"
        "- Projects API: `/api/projects`\n"
        "- API docs: `/docs`"
    )

# Mount lightweight Gradio status UI at /hf-ui so all /api/... endpoints stay at root URL
app = gr.mount_gradio_app(fastapi_app, demo, path="/hf-ui")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
