import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, "..");
const bundleCacheDir = path.join(__dirname, ".bundle-cache");

function latestMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let max = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const child = path.join(targetPath, entry.name);
    const t = latestMtimeMs(child);
    if (t > max) max = t;
  }
  return max;
}

async function getServeUrl() {
  const indexHtml = path.join(bundleCacheDir, "index.html");
  const watchedDirs = [
    path.join(frontendRoot, "remotion", "Root.tsx"),
    path.join(frontendRoot, "remotion", "index.ts"),
    path.join(frontendRoot, "src", "components", "remotion"),
    path.join(frontendRoot, "src", "templates", "txtfx"),
    path.join(frontendRoot, "src", "templates", "fluxo"),
    path.join(frontendRoot, "src", "templates", "promo"),
    path.join(frontendRoot, "src", "templates", "MotionOrbitTemplate.tsx"),
  ];
  const forceRebundle = process.env.REMOTION_REBUNDLE === "1";

  if (!forceRebundle && fs.existsSync(indexHtml)) {
    const cacheTime = fs.statSync(indexHtml).mtimeMs;
    const newestSource = Math.max(...watchedDirs.map(latestMtimeMs));
    if (cacheTime >= newestSource) {
      console.log("[REMOTION] Reusing cached bundle:", bundleCacheDir);
      return bundleCacheDir;
    }
  }

  console.log("[REMOTION] Building Webpack bundle (cached for future exports)...");
  const entryPoint = path.join(frontendRoot, "remotion", "index.ts");
  return await bundle({
    entryPoint,
    outDir: bundleCacheDir,
    webpackOverride: (config) => {
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@": path.join(frontendRoot, "src"),
      };
      return config;
    },
  });
}

function startMediaServer(mediaFilePath) {
  return new Promise((resolve, reject) => {
    const ext = path.extname(mediaFilePath).toLowerCase();
    const mime =
      ext === ".mp4"
        ? "video/mp4"
        : ext === ".webm"
          ? "video/webm"
          : ext === ".wav"
            ? "audio/wav"
            : ext === ".mp3"
              ? "audio/mpeg"
              : "application/octet-stream";

    const server = http.createServer((req, res) => {
      if (!req.url || !req.url.startsWith("/media")) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const stat = fs.statSync(mediaFilePath);
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Content-Type": mime,
        });
        fs.createReadStream(mediaFilePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          "Content-Length": stat.size,
          "Accept-Ranges": "bytes",
          "Content-Type": mime,
        });
        fs.createReadStream(mediaFilePath).pipe(res);
      }
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/media${ext}` });
    });
  });
}

async function main() {
  const [, , propsJsonPath, outputPath, mediaFilePath] = process.argv;
  if (!propsJsonPath || !outputPath) {
    console.error("Usage: node remotion/render.mjs <props.json> <outputPath> [mediaFile]");
    process.exit(1);
  }

  const t0 = Date.now();
  const inputProps = JSON.parse(fs.readFileSync(propsJsonPath, "utf-8"));
  const overlayOnly = Boolean(inputProps.exportOverlayOnly);
  let server = null;

  if (!overlayOnly && mediaFilePath) {
    const started = await startMediaServer(mediaFilePath);
    server = started.server;
    inputProps.mediaUrl = started.url;
  } else {
    inputProps.mediaUrl = "";
  }

  try {
    const serveUrl = await getServeUrl();

    const chromeExecutable =
      process.env.REMOTION_CHROME_EXECUTABLE || process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
    const rawConcurrency = parseInt(process.env.REMOTION_CONCURRENCY || "", 10);
    // Respect explicit REMOTION_CONCURRENCY (e.g. 1 on low-RAM HF Spaces),
    // otherwise use all available local CPU cores for fast transparent vector rendering.
    const defaultLocal = Math.max(2, os.cpus().length - 1);
    const concurrency =
      Number.isFinite(rawConcurrency) && rawConcurrency > 0 ? rawConcurrency : defaultLocal;

    const resolution = String(inputProps.resolution || "1080p").toLowerCase();
    const crf = resolution === "4k" ? 15 : resolution === "2k" ? 16 : 17;

    console.log(
      overlayOnly
        ? `[REMOTION] Rendering transparent caption overlay (vp9/yuva420p/png) concurrency=${concurrency} res=${resolution} fps=${inputProps.fps || 30}`
        : `[REMOTION] Rendering full composition concurrency=${concurrency} (res=${resolution}, fps=${inputProps.fps || 30}, crf=${crf}, bt709, yuv420p)`
    );

    const composition = await selectComposition({
      serveUrl,
      id: "FluxoCutCaption",
      inputProps,
      browserExecutable: chromeExecutable,
    });

    console.log(
      `[REMOTION] Output spec: ${composition.width}x${composition.height} @ ${composition.fps}fps (${composition.durationInFrames} frames)`
    );

    const totalFrames = composition.durationInFrames;
    let lastPct = -1;
    let lastEmitMs = 0;
    await renderMedia({
      composition,
      serveUrl,
      ...(overlayOnly
        ? {
            codec: "vp9",
            imageFormat: "png",
            pixelFormat: "yuva420p",
            muted: true,
          }
        : {
            codec: "h264",
            crf,
            pixelFormat: "yuv420p",
            colorSpace: "bt709",
            imageFormat: "jpeg",
            jpegQuality: 95,
            audioBitrate: "256k",
            x264Preset: "veryfast",
          }),
      outputLocation: outputPath,
      inputProps,
      concurrency,
      browserExecutable: chromeExecutable,
      onProgress: ({ progress, renderedFrames }) => {
        const now = Date.now();
        const pct = Math.min(100, Math.round(progress * 100));
        const currentFrame = Number.isFinite(renderedFrames)
          ? Math.min(totalFrames, Math.max(0, Math.round(renderedFrames)))
          : Math.min(totalFrames, Math.max(0, Math.round(progress * totalFrames)));
        const elapsedSec = Math.max(0.1, (now - t0) / 1000);
        const renderFps = currentFrame > 0 ? Math.round(currentFrame / elapsedSec) : 0;
        const etaSeconds =
          progress > 0.02
            ? Math.max(0, Math.round(((1 - progress) * elapsedSec) / progress))
            : 0;

        if (now - lastEmitMs >= 250 || pct >= 100) {
          lastEmitMs = now;
          console.log(
            `[REMOTION_PROGRESS] ${JSON.stringify({
              currentFrame,
              totalFrames,
              percent: pct,
              renderFps,
              etaSeconds,
            })}`
          );
        }

        const decile = Math.floor(progress * 10) * 10;
        if (decile > lastPct) {
          lastPct = decile;
          console.log(`[REMOTION] Progress: ${decile}% (${elapsedSec.toFixed(1)}s)`);
        }
      },
    });

    console.log(`[REMOTION] Done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    if (server) server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
