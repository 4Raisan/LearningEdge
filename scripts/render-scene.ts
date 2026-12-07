import "konva/napi-backend";
import Konva from "konva";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { auditSceneLayout, paginateScenes } from "../frontend/lib/renderer/layout";
import { extractCanvasRgbaBuffer, renderSceneAtTime, type NativePixelCanvasLike } from "../frontend/lib/renderer/templates";
import {
  resolveThemeTokens,
  THEME,
  type VideoThemeOverrides,
  type VideoThemeTokens,
} from "../frontend/lib/renderer/theme";
import type { SceneSpec, SentenceCue } from "../frontend/lib/renderer/types";

interface RenderJobInput {
  scene: SceneSpec;
  cues: SentenceCue[];
  fps?: number;
  frame_count?: number;
  width?: number;
  height?: number;
  theme?: string;
  theme_overrides?: VideoThemeOverrides;
  custom_themes?: Record<string, VideoThemeTokens | VideoThemeOverrides>;
  scene_index?: number;
  scene_total?: number;
  output_mp4?: string;
  ffmpeg_path?: string;
  show_captions?: boolean;
  snapshot_dir?: string | null;
}

interface PaginateInput {
  scenes: SceneSpec[];
  width?: number;
  height?: number;
  theme?: string;
  theme_overrides?: VideoThemeOverrides;
  custom_themes?: Record<string, VideoThemeTokens | VideoThemeOverrides>;
}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--") && i + 1 < argv.length) {
      out[a.slice(2)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

async function writeChunk(stream: NodeJS.WritableStream, buf: Uint8Array): Promise<void> {
  if (!stream.write(buf)) {
    await new Promise<void>((resolve, reject) => {
      const onDrain = () => {
        cleanup();
        resolve();
      };
      const onErr = (err: Error) => {
        cleanup();
        reject(err);
      };
      const cleanup = () => {
        stream.off("drain", onDrain);
        stream.off("error", onErr);
      };
      stream.once("drain", onDrain);
      stream.once("error", onErr);
    });
  }
}

async function runPaginate(inputPath: string, outputPath: string, themeArg?: string) {
  const raw = await fs.readFile(inputPath, "utf8");
  const parsed = JSON.parse(raw) as PaginateInput | { scenes: SceneSpec[] } | SceneSpec[];
  const scenes = Array.isArray(parsed) ? parsed : parsed.scenes;
  const width = !Array.isArray(parsed) && "width" in parsed && parsed.width ? parsed.width : THEME.width;
  const height = !Array.isArray(parsed) && "height" in parsed && parsed.height ? parsed.height : THEME.height;
  const rawTheme = themeArg ?? (!Array.isArray(parsed) && "theme" in parsed ? parsed.theme : undefined);
  const overrides = !Array.isArray(parsed) && "theme_overrides" in parsed ? parsed.theme_overrides : undefined;
  const customThemes = !Array.isArray(parsed) && "custom_themes" in parsed ? parsed.custom_themes : undefined;

  const resolvedTheme = resolveThemeTokens(rawTheme, overrides, undefined, {
    strict: true,
    customThemes,
  });

  const layoutFonts = { display: resolvedTheme.fonts.display, body: resolvedTheme.fonts.body };
  const paginated = paginateScenes(scenes, width, height, undefined, layoutFonts);
  const audits = paginated.map((scene) => ({
    scene_id: scene.scene_id,
    metrics: auditSceneLayout(scene, width, height, undefined, layoutFonts),
  }));

  for (const a of audits) {
    if (
      a.metrics.min_font_size < THEME.minFontSize ||
      a.metrics.max_overlap_count > 0 ||
      a.metrics.out_of_bounds_count > 0
    ) {
      throw new Error(
        `Layout audit failed after pagination for ${a.scene_id}: ${JSON.stringify(a.metrics)}`
      );
    }
  }

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(
    outputPath,
    JSON.stringify({ theme: resolvedTheme.id, scenes: paginated, audits }, null, 2),
    "utf8"
  );
}

async function runStill(
  inputPath: string,
  outputPath: string,
  timeMsArg?: string,
  themeArg?: string
) {
  const raw = await fs.readFile(inputPath, "utf8");
  const job = JSON.parse(raw) as RenderJobInput;
  const resolvedTheme = resolveThemeTokens(themeArg ?? job.theme, job.theme_overrides, undefined, {
    strict: true,
    customThemes: job.custom_themes,
  });
  const width = job.width ?? THEME.width;
  const height = job.height ?? THEME.height;
  const timeMs = timeMsArg !== undefined ? Number(timeMsArg) : 1200;
  const cues = job.cues ?? [];
  const showCaptions = job.show_captions ?? true;

  const layoutFonts = { display: resolvedTheme.fonts.display, body: resolvedTheme.fonts.body };
  const audit = auditSceneLayout(job.scene, width, height, undefined, layoutFonts);
  if (
    audit.min_font_size < THEME.minFontSize ||
    audit.max_overlap_count > 0 ||
    audit.out_of_bounds_count > 0
  ) {
    throw new Error(
      `Scene ${job.scene.scene_id} failed layout readability audit: min_font=${audit.min_font_size}, overlaps=${audit.max_overlap_count}, oob=${audit.out_of_bounds_count}`
    );
  }

  const stage = new Konva.Stage({ width, height });
  const layer = new Konva.Layer({ id: "scene-layer", listening: false });
  stage.add(layer);

  renderSceneAtTime(stage, job.scene, Number.isFinite(timeMs) ? timeMs : 1200, cues, {
    showCaptions,
    width,
    height,
    theme: resolvedTheme.id,
    themeOverrides: job.theme_overrides,
    customThemes: job.custom_themes,
    strictTheme: true,
    sceneIndex: job.scene_index ?? 0,
    sceneTotal: job.scene_total ?? 1,
    sceneDurationMs: 4000,
  });

  const canvasEl = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
  if (!canvasEl.toBuffer) {
    stage.destroy();
    throw new Error("Canvas backend does not support PNG export via toBuffer().");
  }
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, canvasEl.toBuffer("image/png"));
  stage.destroy();
  console.log(
    JSON.stringify({
      scene_id: job.scene.scene_id,
      theme: resolvedTheme.id,
      time_ms: timeMs,
      output_png: outputPath,
      audit: {
        min_font_size: audit.min_font_size,
        max_overlap_count: audit.max_overlap_count,
        out_of_bounds_count: audit.out_of_bounds_count,
      },
    })
  );
}

async function runRender(inputPath: string) {
  const raw = await fs.readFile(inputPath, "utf8");
  const job = JSON.parse(raw) as RenderJobInput;
  const resolvedTheme = resolveThemeTokens(job.theme, job.theme_overrides, undefined, {
    strict: true,
    customThemes: job.custom_themes,
  });
  const width = job.width ?? THEME.width;
  const height = job.height ?? THEME.height;
  const fps = job.fps ?? 30;
  const ffmpegPath = job.ffmpeg_path || process.env.LEARNINGEDGE_FFMPEG_PATH || "ffmpeg";
  const showCaptions = job.show_captions ?? false;
  if (!job.output_mp4) {
    throw new Error("Missing output_mp4 in render job JSON.");
  }

  const layoutFonts = { display: resolvedTheme.fonts.display, body: resolvedTheme.fonts.body };
  const audit = auditSceneLayout(job.scene, width, height, undefined, layoutFonts);
  if (
    audit.min_font_size < THEME.minFontSize ||
    audit.max_overlap_count > 0 ||
    audit.out_of_bounds_count > 0
  ) {
    throw new Error(
      `Scene ${job.scene.scene_id} failed layout readability audit: min_font=${audit.min_font_size}, overlaps=${audit.max_overlap_count}, oob=${audit.out_of_bounds_count}`
    );
  }

  await fs.mkdir(path.dirname(job.output_mp4), { recursive: true });
  if (job.snapshot_dir) {
    await fs.mkdir(job.snapshot_dir, { recursive: true });
  }

  const stage = new Konva.Stage({ width, height });
  const layer = new Konva.Layer({ id: "scene-layer" });
  stage.add(layer);

  const ffmpegArgs = [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-s",
    `${width}x${height}`,
    "-r",
    `${fps}`,
    "-i",
    "pipe:0",
    "-c:v",
    "libx264",
    "-preset",
    "superfast",
    "-threads",
    "2",
    "-pix_fmt",
    "yuv420p",
    "-r",
    `${fps}`,
    "-video_track_timescale",
    "30000",
    "-movflags",
    "+faststart",
    job.output_mp4,
  ];

  const proc = spawn(ffmpegPath, ffmpegArgs, { stdio: ["pipe", "pipe", "pipe"] });
  let stderr = "";
  proc.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  const exitPromise = new Promise<void>((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
    });
  });

  const snapshotFrames = new Set<number>();
  const frameCount = Math.max(1, job.frame_count ?? 120);
  if (job.snapshot_dir && job.cues.length > 0) {
    for (const cue of job.cues) {
      const f = Math.min(
        frameCount - 1,
        Math.floor(((cue.start_ms + 320) / 1000) * fps)
      );
      snapshotFrames.add(f);
    }
  }

  const totalFrames = frameCount;
  const sceneDurationMs = (totalFrames / fps) * 1000;
  const renderOpts = {
    showCaptions,
    width,
    height,
    theme: resolvedTheme.id,
    themeOverrides: job.theme_overrides,
    customThemes: job.custom_themes,
    strictTheme: true,
    sceneIndex: job.scene_index ?? 0,
    sceneTotal: job.scene_total ?? 1,
    sceneDurationMs,
  };

  for (let frame = 0; frame < totalFrames; frame++) {
    const timeMs = (frame / fps) * 1000;
    renderSceneAtTime(stage, job.scene, timeMs, job.cues, renderOpts);

    const canvasEl = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
    const buf = extractCanvasRgbaBuffer(canvasEl, width, height);

    await writeChunk(proc.stdin, buf);

    if (job.snapshot_dir && snapshotFrames.has(frame) && canvasEl.toBuffer) {
      const pngPath = path.join(job.snapshot_dir, `${job.scene.scene_id}_f${frame}.png`);
      await fs.writeFile(pngPath, canvasEl.toBuffer("image/png"));
    }

    if (frame % 30 === 29) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    if (frame % 60 === 59) {
      (globalThis as { gc?: () => void }).gc?.();
    }
  }

  proc.stdin.end();
  await exitPromise;
  stage.destroy();
  console.log(
    JSON.stringify({
      scene_id: job.scene.scene_id,
      frame_count: totalFrames,
      fps,
      output_mp4: job.output_mp4,
      audit: {
        min_font_size: audit.min_font_size,
        max_overlap_count: audit.max_overlap_count,
        out_of_bounds_count: audit.out_of_bounds_count,
      },
    })
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = args.mode || "render";
  if (!args.input) {
    throw new Error("Missing --input <path>");
  }
  if (mode === "paginate") {
    if (!args.output) {
      throw new Error("Missing --output <path> for paginate mode");
    }
    await runPaginate(args.input, args.output, args.theme);
  } else if (mode === "still") {
    if (!args.output) {
      throw new Error("Missing --output <path> for still mode");
    }
    await runStill(args.input, args.output, args["time-ms"], args.theme);
  } else if (mode === "render") {
    await runRender(args.input);
  } else {
    throw new Error(`Unknown --mode ${mode}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
