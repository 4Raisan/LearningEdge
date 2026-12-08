import { createSeededRng } from "./styleGrammar";

/**
 * Deterministic procedural pixel VFX engine inspired by `patch-gg/pixelfx` (MIT).
 * Uses seeded RNG exclusively (`createSeededRng`) so every retried or segmented render is byte-identical.
 */

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Renders deterministic bursting pixel sparks around an impact/handoff anchor.
 */
export function drawPixelSparks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  seed: string,
  colors: string[] = ["#FBBF24", "#71C4C0", "#FFFFFF"],
  count = 14,
  pixelSize = 3,
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 0.98) return;
  const rng = createSeededRng(`sparks:${seed}`);
  ctx.save();
  ctx.globalAlpha = 1 - p;
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 16 + rng() * 34;
    const lifeBias = 0.7 + rng() * 0.5;
    const dist = speed * p * lifeBias;
    const px = Math.round(x + Math.cos(angle) * dist);
    const py = Math.round(y + Math.sin(angle) * dist + p * p * 14);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(px, py, pixelSize, pixelSize);
  }
  ctx.restore();
}

/**
 * Ordered 4x4 Bayer matrix pixel dither wipe overlay for crisp retro scene transitions.
 */
export function drawPixelDitherWipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  coverage: number,
  color = "#080E1C",
  cellSize = 8,
): void {
  const c = Math.max(0, Math.min(1, coverage));
  if (c <= 0.01) return;
  ctx.save();
  ctx.fillStyle = color;
  const threshold = c * 16;
  for (let py = y; py < y + height; py += cellSize) {
    const by = Math.floor(py / cellSize) & 3;
    for (let px = x; px < x + width; px += cellSize) {
      const bx = Math.floor(px / cellSize) & 3;
      if (BAYER_4X4[by][bx] < threshold) {
        ctx.fillRect(px, py, cellSize, cellSize);
      }
    }
  }
  ctx.restore();
}

/**
 * Deterministic pixel-quantized firefly/torch ember particles (`B8` & `B7`).
 */
export function drawPixelTorchEmbers(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeMs: number,
  seed: string,
  count = 8,
  pixelSize = 3,
): void {
  const rng = createSeededRng(`embers:${seed}`);
  const t = Math.floor(timeMs / 80) * 0.08;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const phase = (rng() + t * (0.45 + rng() * 0.5)) % 1;
    const ox = Math.round((rng() - 0.5) * 26 + Math.sin(phase * Math.PI * 2) * 5);
    const oy = Math.round(-phase * 48);
    ctx.globalAlpha = (1 - phase) * 0.85;
    ctx.fillStyle = i % 2 === 0 ? "#FDE68A" : "#F59E0B";
    ctx.fillRect(Math.round(x + ox), Math.round(y + oy), pixelSize, pixelSize);
  }
  ctx.restore();
}

/**
 * Radial comic/pixel impact burst rays triggered on energetic speech or beat hits (`B6` & `B7`).
 */
export function drawPixelSpeechBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  color = "#EF4444",
  seed = "burst",
  rays = 10,
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p > 0.45) return;
  const rng = createSeededRng(`burst:${seed}`);
  const intensity = Math.sin((p / 0.45) * Math.PI);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.78 * intensity;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const r0 = 26 + rng() * 8;
    const r1 = r0 + 18 + 20 * intensity;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
    ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}
