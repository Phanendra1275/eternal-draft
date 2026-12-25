import os
import shutil
import subprocess
import sys
import threading
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend"
BACKEND_DIR = ROOT_DIR / "backend"
STORAGE_DIR = Path(os.environ.get("STORAGE_DIR", "/tmp/eternaldraft"))
BUNDLE_DIR = STORAGE_DIR / "remotion-bundle"

# Configure writable storage and safe defaults for 16 GB Free HF Gradio Spaces (2 vCPU)
for sub in ("uploads", "exports", "temp"):
    (STORAGE_DIR / sub).mkdir(parents=True, exist_ok=True)

os.environ.setdefault("STORAGE_DIR", str(STORAGE_DIR))
os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:////{str(STORAGE_DIR / 'eternaldraft.db').lstrip('/')}")
os.environ.setdefault("ALLOWED_ORIGINS", "*")
os.environ.setdefault("REMOTION_CONCURRENCY", "2")
os.environ.setdefault("REMOTION_BUNDLE_DIR", str(BUNDLE_DIR))


def _find_system_chromium() -> str | None:
    """Detect a real system Chromium executable (skipping empty snap wrapper stubs)."""
    for candidate in ("chromium", "chromium-browser", "google-chrome"):
        found = shutil.which(candidate)
        if not found:
            continue
        try:
            real = Path(found).resolve()
            # Real Chromium binaries are tens of MB; Debian/Ubuntu snap stubs are tiny shell scripts
            if real.is_file() and real.stat().st_size > 100_000:
                return str(real)
        except OSError:
            continue
    return None


_chrome = _find_system_chromium()
if _chrome:
    print(f"[STARTUP] Detected system Chromium: {_chrome}")
    os.environ.setdefault("PUPPETEER_EXECUTABLE_PATH", _chrome)
    os.environ.setdefault("REMOTION_CHROME_EXECUTABLE", _chrome)
else:
    print("[STARTUP] No system Chromium binary detected; Remotion will download its headless shell.")


def _install_google_fonts_best_effort() -> None:
    """Install core TTF fonts for libass (.ass fallback) if not already installed."""
    fonts_dir = Path.home() / ".local" / "share" / "fonts" / "eternaldraft"
    fonts_dir.mkdir(parents=True, exist_ok=True)
    font_urls = {
        "Anton.ttf": "https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm0K0.ttf",
        "ArchivoBlack.ttf": "https://fonts.gstatic.com/s/archivoblack/v23/HTxqL289NzCGg4MzN6KJ7eW6OYs.ttf",
        "Lato-BlackItalic.ttf": "https://fonts.gstatic.com/s/lato/v25/S6u_w4BMUTPHjxsI3wiPHA.ttf",
        "PinyonScript.ttf": "https://fonts.gstatic.com/s/pinyonscript/v24/6xKpdSJbL9-e9LuoeQiDRQR8aOI.ttf",
        "PlayfairDisplay-BoldItalic.ttf": "https://fonts.gstatic.com/s/playfairdisplay/v40/nuFRD-vYSZviVYUb_rj3ij__anPXDTnCjmHKM4nYO7KN_k-UbtY.ttf",
    }
    changed = False
    for filename, url in font_urls.items():
        dest = fonts_dir / filename
        if dest.exists() and dest.stat().st_size > 1000:
            continue
        try:
            urllib.request.urlretrieve(url, dest)
            changed = True
        except Exception as exc:
            print(f"[STARTUP] Font download skipped ({filename}): {exc}")
    if changed and shutil.which("fc-cache"):
        subprocess.run(["fc-cache", "-f"], check=False)


def _setup_remotion_async() -> None:
    """Install frontend deps & pre-bundle Remotion in background so port 7860 binds immediately."""
    try:
        _install_google_fonts_best_effort()

        if not FRONTEND_DIR.exists():
            os.environ["REMOTION_SETUP_STATE"] = "error"
            return

        node_modules = FRONTEND_DIR / "node_modules"
        if not (node_modules / "@remotion" / "renderer").exists():
            os.environ["REMOTION_SETUP_STATE"] = "installing"
            print("[STARTUP] Installing frontend dependencies for @remotion/renderer...")
            subprocess.run(
                ["npm", "install", "--omit=dev", "--no-audit", "--no-fund"],
                cwd=str(FRONTEND_DIR),
                check=True,
            )
            print("[STARTUP] Frontend dependencies installed.")

        if not (BUNDLE_DIR / "index.html").exists():
            os.environ["REMOTION_SETUP_STATE"] = "bundling"
            print(f"[STARTUP] Pre-bundling Remotion composition -> {BUNDLE_DIR} ...")
            subprocess.run(
                ["node", "remotion/render.mjs", "--bundle-only", str(BUNDLE_DIR)],
                cwd=str(FRONTEND_DIR),
                check=True,
            )
            print("[STARTUP] Remotion pre-bundle ready.")

        os.environ["REMOTION_SETUP_STATE"] = "ready"
        print("[STARTUP] Remotion HQ export engine is READY!")
    except Exception as exc:
        os.environ["REMOTION_SETUP_STATE"] = f"error:{exc}"
        print(f"[STARTUP] Warning: Remotion setup failed ({exc}). Browser & .ass engines remain available.")


def _load_fastapi_app():
    """Import FastAPI app from backend.main without colliding with root app.py module name."""
    backend_str = str(BACKEND_DIR)
    if backend_str not in sys.path:
        sys.path.insert(0, backend_str)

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


os.environ.setdefault("REMOTION_SETUP_STATE", "starting")
threading.Thread(target=_setup_remotion_async, daemon=True).start()

import gradio as gr  # noqa: E402
import uvicorn  # noqa: E402

fastapi_app = _load_fastapi_app()

with gr.Blocks(title="Eternal Draft Studio API") as demo:
    gr.Markdown(
        "# Eternal Draft Backend API\n"
        "FastAPI + **Remotion HQ** + FFmpeg engine running on **16 GB RAM** (port **7860**).\n\n"
        "- Health check: `/api/health`\n"
        "- Projects API: `/api/projects`\n"
        "- API docs: `/docs`"
    )

# Mount lightweight Gradio status UI at /hf-ui so all /api/... endpoints stay at root URL
app = gr.mount_gradio_app(fastapi_app, demo, path="/hf-ui")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
