import Konva from "konva";
import { wrapTextLines, type TextMeasureContext } from "./layout";
import type { SceneVisual, SentenceCue, VisualStageBox } from "./types";
import {
  clamp01,
  drawBarChart,
  drawCallout,
  drawChipLabel,
  drawCountUp,
  drawDonutGauge,
  drawFlowPath,
  drawGlowNode,
  drawGlowRing,
  drawHighlightBox,
  drawKineticMaskText,
  drawLogoReveal,
  drawPolylinePath,
  drawStickFigure,
  drawVectorIcon,
  drawWipeText,
  easeOutBack,
  easeOutCubic,
  measureChipLabel,
  resolveIconName,
  roundedRectPath,
  samplePolylinePoint,
  seg,
  type MotionPalette,
  type Point2D,
} from "./visualKit";

const svgImageCache = new Map<string, { img: HTMLImageElement; width: number; height: number }>();

interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseSvgColor(raw?: string | null): RgbColor | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (!s || s === "none" || s === "transparent" || s === "inherit" || s === "currentcolor") {
    return null;
  }
  if (s === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (s === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const hex3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (hex3) {
    const h = hex3[1];
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: 1,
    };
  }
  const hex6 = /^#([0-9a-f]{6})$/i.exec(s);
  if (hex6) {
    const h = hex6[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  const hex8 = /^#([0-9a-f]{8})$/i.exec(s);
  if (hex8) {
    const h = hex8[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: parseInt(h.slice(6, 8), 16) / 255,
    };
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i.exec(s);
  if (rgb) {
    return {
      r: Math.max(0, Math.min(255, Number(rgb[1]))),
      g: Math.max(0, Math.min(255, Number(rgb[2]))),
      b: Math.max(0, Math.min(255, Number(rgb[3]))),
      a: rgb[4] !== undefined ? Math.max(0, Math.min(1, Number(rgb[4]))) : 1,
    };
  }
  return null;
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function relativeLuminance(c: RgbColor): number {
  const lin = [c.r, c.g, c.b].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function rgbToHsl(c: RgbColor): [number, number, number] {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): RgbColor {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v, a: 1 };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
    a: 1,
  };
}

function ensureColorContrast(
  fg: RgbColor,
  bg: RgbColor,
  minContrast: number,
  fallbackHex: string,
): string {
  if (contrastRatio(fg, bg) >= minContrast) {
    return rgbToHex(fg);
  }
  const [h, s, startL] = rgbToHsl(fg);
  if (s < 0.16) {
    return fallbackHex;
  }
  const bgLum = relativeLuminance(bg);
  const goDarker = bgLum > 0.35;
  let best = fallbackHex;
  for (let i = 1; i <= 24; i++) {
    const step = i / 24;
    const nextL = goDarker
      ? Math.max(0.08, startL * (1 - step))
      : Math.min(0.95, startL + (0.95 - startL) * step);
    const candidate = hslToRgb(h, Math.max(s, 0.35), nextL);
    best = rgbToHex(candidate);
    if (contrastRatio(candidate, bg) >= minContrast) {
      return best;
    }
  }
  return best;
}

function readAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = re.exec(attrs);
  return m ? (m[1] ?? m[2] ?? "") : null;
}

function writeOrReplaceAttr(attrs: string, name: string, value: string): string {
  const re = new RegExp(`(^|\\s)${name}\\s*=\\s*(?:"[^"]*"|'[^']*')`, "i");
  if (re.test(attrs)) {
    return attrs.replace(re, `$1${name}="${value}"`);
  }
  return `${attrs} ${name}="${value}"`;
}

function extractStyleProp(styleStr: string, prop: string): string | null {
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i");
  const m = re.exec(styleStr);
  return m ? m[1].trim() : null;
}

function replaceStyleProp(styleStr: string, prop: string, value: string): string {
  const re = new RegExp(`((?:^|;)\\s*${prop}\\s*:\\s*)([^;]+)`, "i");
  if (re.test(styleStr)) {
    return styleStr.replace(re, `$1${value}`);
  }
  const sep = styleStr.trim().endsWith(";") || !styleStr.trim() ? "" : "; ";
  return `${styleStr}${sep}${prop}: ${value}`;
}

interface OpaqueSvgShape {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  fill: RgbColor;
}

/**
 * Adapts inline `svg_sketch` colors so text and strokes maintain WCAG contrast
 * against the active theme surface (or enclosing opaque shape fill).
 */
export function adaptSvgForPalette(sanitizedSvg: string, palette: MotionPalette): string {
  const surfaceColor = parseSvgColor(palette.surface) ?? parseSvgColor(palette.bg0) ?? { r: 255, g: 255, b: 255, a: 1 };
  const fallbackInk =
    relativeLuminance(surfaceColor) > 0.35
      ? (parseSvgColor(palette.textPrimary) ? palette.textPrimary : "#111827")
      : (parseSvgColor(palette.textPrimary) ? palette.textPrimary : "#f8fafc");

  const vbMatch = /viewBox\s*=\s*["'][^"']*?\s+([\d.]+)\s+([\d.]+)\s*["']/i.exec(sanitizedSvg);
  const vbW = vbMatch ? Number(vbMatch[1]) || 400 : 400;
  const vbH = vbMatch ? Number(vbMatch[2]) || 280 : 280;
  const vbArea = vbW * vbH;

  const opaqueShapes: OpaqueSvgShape[] = [];
  let activeTextAnchor: { x: number; y: number; bg: RgbColor } | null = null;

  const effectiveBgAt = (px: number | null, py: number | null): RgbColor => {
    if (px === null || py === null) return surfaceColor;
    for (let i = opaqueShapes.length - 1; i >= 0; i--) {
      const sh = opaqueShapes[i];
      if (px >= sh.x1 && px <= sh.x2 && py >= sh.y1 && py <= sh.y2) {
        return sh.fill;
      }
    }
    return surfaceColor;
  };

  let styleInjected = false;
  // Set default font-family only via stylesheet so per-element fill attributes (e.g. light text inside dark nodes)
  // are never overridden by CSS cascade specificity. Missing text fills are written directly as attributes below.
  const styleTag = `<style>text, tspan { font-family: ${palette.bodyFont}; }</style>`;

  return sanitizedSvg.replace(/<(\/?)([a-zA-Z0-9:_-]+)([^>]*?)(\/?)>/g, (full, slash: string, rawTag: string, attrs: string, selfClose: string) => {
    const tag = rawTag.toLowerCase();
    if (slash === "/") {
      if (tag === "text") activeTextAnchor = null;
      return full;
    }

    if (tag === "svg") {
      if (styleInjected) return full;
      styleInjected = true;
      return `<${rawTag}${attrs}${selfClose}>${styleTag}`;
    }

    let nextAttrs = attrs;
    const styleAttr = readAttr(nextAttrs, "style");

    if (tag === "rect" || tag === "circle" || tag === "ellipse") {
      const rawFill = readAttr(nextAttrs, "fill") ?? (styleAttr ? extractStyleProp(styleAttr, "fill") : null);
      const parsedFill = parseSvgColor(rawFill);
      if (parsedFill && parsedFill.a >= 0.65 && contrastRatio(parsedFill, surfaceColor) >= 1.4) {
        let box: OpaqueSvgShape | null = null;
        if (tag === "rect") {
          const x = Number(readAttr(nextAttrs, "x") ?? 0);
          const y = Number(readAttr(nextAttrs, "y") ?? 0);
          const w = Number(readAttr(nextAttrs, "width") ?? 0);
          const h = Number(readAttr(nextAttrs, "height") ?? 0);
          if (w > 0 && h > 0 && w * h < vbArea * 0.85) {
            box = { x1: x, y1: y, x2: x + w, y2: y + h, fill: parsedFill };
          }
        } else if (tag === "circle") {
          const cx = Number(readAttr(nextAttrs, "cx") ?? 0);
          const cy = Number(readAttr(nextAttrs, "cy") ?? 0);
          const r = Number(readAttr(nextAttrs, "r") ?? 0);
          if (r > 0 && Math.PI * r * r < vbArea * 0.85) {
            box = { x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r, fill: parsedFill };
          }
        } else {
          const cx = Number(readAttr(nextAttrs, "cx") ?? 0);
          const cy = Number(readAttr(nextAttrs, "cy") ?? 0);
          const rx = Number(readAttr(nextAttrs, "rx") ?? 0);
          const ry = Number(readAttr(nextAttrs, "ry") ?? 0);
          if (rx > 0 && ry > 0 && Math.PI * rx * ry < vbArea * 0.85) {
            box = { x1: cx - rx, y1: cy - ry, x2: cx + rx, y2: cy + ry, fill: parsedFill };
          }
        }
        if (box) opaqueShapes.push(box);
      }
    }

    if (tag === "text" || tag === "tspan") {
      const xRaw = readAttr(nextAttrs, "x");
      const yRaw = readAttr(nextAttrs, "y");
      const xVal = xRaw !== null && Number.isFinite(Number(xRaw)) ? Number(xRaw) : (tag === "tspan" && activeTextAnchor ? activeTextAnchor.x : null);
      const yVal = yRaw !== null && Number.isFinite(Number(yRaw)) ? Number(yRaw) : (tag === "tspan" && activeTextAnchor ? activeTextAnchor.y : null);
      const bg =
        xVal !== null && yVal !== null
          ? effectiveBgAt(xVal, yVal)
          : (tag === "tspan" && activeTextAnchor ? activeTextAnchor.bg : surfaceColor);
      if (tag === "text" && xVal !== null && yVal !== null) {
        activeTextAnchor = { x: xVal, y: yVal, bg };
      }

      const localFallback = relativeLuminance(bg) > 0.35 ? "#111827" : "#f8fafc";
      const explicitFill = readAttr(nextAttrs, "fill");
      const styleFill = styleAttr ? extractStyleProp(styleAttr, "fill") : null;
      const fillToCheck = styleFill ?? explicitFill;
      const parsedTextFill = parseSvgColor(fillToCheck);

      if (parsedTextFill && contrastRatio(parsedTextFill, bg) < 4.5) {
        const adapted = ensureColorContrast(parsedTextFill, bg, 4.5, localFallback);
        if (styleFill !== null && styleAttr !== null) {
          nextAttrs = writeOrReplaceAttr(nextAttrs, "style", replaceStyleProp(styleAttr, "fill", adapted));
        } else {
          nextAttrs = writeOrReplaceAttr(nextAttrs, "fill", adapted);
        }
      } else if (!fillToCheck) {
        nextAttrs = writeOrReplaceAttr(nextAttrs, "fill", bg !== surfaceColor ? localFallback : fallbackInk);
      }
    } else if (
      tag === "rect" ||
      tag === "circle" ||
      tag === "ellipse" ||
      tag === "path" ||
      tag === "line" ||
      tag === "polyline" ||
      tag === "polygon"
    ) {
      const explicitStroke = readAttr(nextAttrs, "stroke");
      const styleStroke = styleAttr ? extractStyleProp(styleAttr, "stroke") : null;
      const strokeToCheck = styleStroke ?? explicitStroke;
      const parsedStroke = parseSvgColor(strokeToCheck);
      if (parsedStroke && contrastRatio(parsedStroke, surfaceColor) < 3.0) {
        const adaptedStroke = ensureColorContrast(parsedStroke, surfaceColor, 3.2, fallbackInk);
        if (styleStroke !== null && styleAttr !== null) {
          nextAttrs = writeOrReplaceAttr(nextAttrs, "style", replaceStyleProp(styleAttr, "stroke", adaptedStroke));
        } else {
          nextAttrs = writeOrReplaceAttr(nextAttrs, "stroke", adaptedStroke);
        }
      }
    }

    return `<${rawTag}${nextAttrs}${selfClose}>`;
  });
}

/**
 * Strips potentially unsafe script/event/external-resource constructs from LLM-authored SVGs
 * and guarantees valid XML namespace and viewBox attributes for headless rasterization.
 */
export function sanitizeSvgMarkup(rawSvg: string): string | null {
  const trimmed = rawSvg.trim();
  const svgStart = trimmed.indexOf("<svg");
  const svgEnd = trimmed.lastIndexOf("</svg>");
  if (svgStart < 0 || svgEnd <= svgStart) return null;

  let cleaned = trimmed.slice(svgStart, svgEnd + 6);
  cleaned = cleaned
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*("javascript:[^"]*"|'javascript:[^']*')/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*("https?:[^"]*"|'https?:[^']*')/gi, "");

  if (!/xmlns\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace("<svg", '<svg viewBox="0 0 400 280"');
  }
  if (!/\bwidth\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace("<svg", '<svg width="400"');
  }
  if (!/\bheight\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace("<svg", '<svg height="280"');
  }
  return cleaned;
}

function loadCachedSvgImage(
  rawSvg: string,
  palette: MotionPalette,
): { img: HTMLImageElement; width: number; height: number } | null {
  const sanitized = sanitizeSvgMarkup(rawSvg);
  if (!sanitized) return null;

  const themedSvg = adaptSvgForPalette(sanitized, palette);
  const cacheKey = `${palette.name}|${palette.surface}|${palette.textPrimary}|${themedSvg}`;
  const hit = svgImageCache.get(cacheKey);
  if (hit) return hit;

  try {
    const img = Konva.Util.createImageElement();
    if (typeof document === "undefined" && typeof Buffer !== "undefined") {
      (img as unknown as { src: Buffer }).src = Buffer.from(themedSvg, "utf8");
    } else {
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(themedSvg)}`;
    }
    const w = Number(img.width) || 400;
    const h = Number(img.height) || 280;
    if (w > 0 && h > 0) {
      if (svgImageCache.size > 96) svgImageCache.clear();
      const entry = { img, width: w, height: h };
      svgImageCache.set(cacheKey, entry);
      return entry;
    }
  } catch {
    return null;
  }
  return null;
}

export function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  topY: number,
  maxW: number,
  maxLines: number,
  startSize: number,
  minSize: number,
  weight: number | string,
  fontFamily: string,
  color: string,
): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const safeMaxW = Math.max(40, maxW);
  const weightStr = String(weight) as "normal" | "bold" | "600" | "700" | "800";

  let chosenSize = minSize;
  let chosenLines: string[] = [];
  for (let sz = startSize; sz >= minSize; sz -= 1) {
    const lines = wrapTextLines(
      cleaned,
      safeMaxW,
      sz,
      weightStr,
      ctx as unknown as TextMeasureContext,
      fontFamily,
    );
    chosenSize = sz;
    chosenLines = lines;
    if (lines.length <= maxLines) break;
  }

  if (chosenLines.length > maxLines) {
    const kept = chosenLines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    ctx.save();
    ctx.font = `${weight} ${chosenSize}px ${fontFamily}`;
    while (last.length > 1 && ctx.measureText(`${last}…`).width > safeMaxW) {
      last = last.slice(0, -1).trimEnd();
    }
    ctx.restore();
    kept[maxLines - 1] = `${last}…`;
    chosenLines = kept;
  }

  const lh = Math.round(chosenSize * 1.18);
  ctx.save();
  ctx.font = `${weight} ${chosenSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  chosenLines.forEach((line, idx) => {
    ctx.fillText(line, cx, topY + idx * lh);
  });
  ctx.restore();
  return chosenLines.length * lh;
}

function isCueActive(
  cueIndex: number | null | undefined,
  timeMs: number,
  cues: SentenceCue[],
): { revealed: boolean; active: boolean; progress: number } {
  if (cues.length === 0 || cueIndex === null || cueIndex === undefined) {
    return { revealed: true, active: false, progress: 1 };
  }
  const idx = Math.max(0, Math.min(cues.length - 1, cueIndex));
  const cue = cues[idx];
  if (timeMs < cue.start_ms) {
    return { revealed: false, active: false, progress: 0 };
  }
  const p = easeOutCubic((timeMs - cue.start_ms) / 360);
  return {
    revealed: true,
    active: timeMs >= cue.start_ms && timeMs <= cue.end_ms,
    progress: p,
  };
}

function drawStageFrame(
  ctx: CanvasRenderingContext2D,
  box: VisualStageBox,
  palette: MotionPalette,
  introP: number,
): void {
  ctx.save();
  ctx.globalAlpha = 0.9 * introP;
  roundedRectPath(ctx, box.x, box.y, box.width, box.height, palette.radius);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = palette.strokeWidth;
  ctx.stroke();

  // Subtle corner accent ticks
  const arm = 16;
  ctx.strokeStyle = palette.accentPrimary;
  ctx.globalAlpha = 0.55 * introP;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(box.x + 12, box.y + arm + 12);
  ctx.lineTo(box.x + 12, box.y + 12);
  ctx.lineTo(box.x + arm + 12, box.y + 12);

  ctx.moveTo(box.x + box.width - arm - 12, box.y + box.height - 12);
  ctx.lineTo(box.x + box.width - 12, box.y + box.height - 12);
  ctx.lineTo(box.x + box.width - 12, box.y + box.height - arm - 12);
  ctx.stroke();
  ctx.restore();
}

function renderKineticTitle(
  ctx: CanvasRenderingContext2D,
  visual: Extract<SceneVisual, { kind: "kinetic_title" }>,
  box: VisualStageBox,
  timeSec: number,
  palette: MotionPalette,
): void {
  const cx = box.x + box.width / 2;
  const chips = (visual.chips ?? []).slice(0, 4);
  const compact = box.height < 400;
  const cy = box.y + box.height * (compact ? 0.22 : 0.29);
  const iconName = resolveIconName(visual.icon, visual.headline, 0);
  const ringR = Math.min(compact ? 30 : 42, Math.min(box.width, box.height) * 0.115);
  const solidChip = palette.chipStyle === "solid";

  drawLogoReveal(
    ctx,
    cx,
    cy,
    ringR,
    palette.accentPrimary,
    palette.accentWarm,
    timeSec,
    0.08,
    iconName,
    palette.glow,
  );

  // Orbiting subtle nodes (only when glow > 0; editorial crisp frame when glow === 0)
  const orbitP = easeOutCubic(seg(timeSec, 0.4, 1.1));
  if (orbitP > 0.02) {
    if (palette.glow > 0) {
      const orbitColors = [palette.accentPrimary, palette.accentSecondary, palette.accentWarm];
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3 + timeSec * 0.25;
        const rr = ringR * 1.5;
        drawGlowNode(
          ctx,
          cx + Math.cos(a) * rr,
          cy + Math.sin(a) * rr,
          3.2,
          orbitColors[i % orbitColors.length],
          orbitP * 0.85,
          palette.glow,
        );
      }
    } else {
      ctx.save();
      ctx.globalAlpha = orbitP * 0.35;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = palette.strokeWidth;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 1.42, 0, Math.PI * 2 * orbitP);
      ctx.stroke();
      ctx.restore();
    }
  }

  let textY = cy + ringR * 1.45 + (compact ? 8 : 12);
  if (visual.eyebrow) {
    const ep = easeOutCubic(seg(timeSec, 0.2, 0.6));
    drawWipeText(
      ctx,
      visual.eyebrow.toUpperCase(),
      cx,
      textY,
      `${palette.kickerWeight} 20px ${palette.bodyFont}`,
      palette.headerKicker,
      ep,
      "center",
    );
    textY += compact ? 24 : 28;
  }

  const headlineSize = Math.max(36, Math.min(compact ? 38 : 42, Math.floor(box.width / 15)));
  drawKineticMaskText(
    ctx,
    visual.headline,
    cx,
    textY,
    `${palette.displayWeight} ${headlineSize}px ${palette.displayFont}`,
    palette.textPrimary,
    timeSec,
    { start: 0.3, stagger: 0.06, dur: 0.45, align: "center" },
  );
  textY += headlineSize + (compact ? 8 : 12);

  if (visual.accent_word) {
    const ap = easeOutBack(seg(timeSec, 0.7, 1.15));
    drawChipLabel(
      ctx,
      visual.accent_word,
      cx,
      textY + 16,
      palette.accentPrimary,
      palette.surfaceActive,
      clamp01(ap),
      21,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
    );
    textY += compact ? 40 : 46;
  }

  if (chips.length > 0 && textY + 18 < box.y + box.height - 8) {
    const totalGap = 10 * (chips.length - 1);
    const chipMaxW = Math.min(185, (box.width - 48 - totalGap) / chips.length);
    const startX = cx - ((chipMaxW + 10) * chips.length - 10) / 2 + chipMaxW / 2;
    chips.forEach((chip, i) => {
      const cp = easeOutCubic(seg(timeSec, 0.75 + i * 0.1, 1.15 + i * 0.1));
      drawChipLabel(
        ctx,
        chip,
        startX + i * (chipMaxW + 10),
        textY + 14,
        i % 2 === 0 ? palette.accentSecondary : palette.accentWarm,
        palette.surfaceActive,
        cp,
        17,
        palette.bodyFont,
        Math.min(10, palette.radius),
        solidChip,
        palette.chipInk,
      );
    });
  }
}

export interface DiagramNodeBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
  col: number;
}

export interface RoutedDiagramEdge {
  points: Point2D[];
  labelPos: Point2D;
}

/**
 * Computes clean orthogonal edge paths and unobstructed label anchors across
 * 1D rows, 2x2 grids, and 2x3 diagram layouts so diagonal lines never cut through nodes.
 */
export function routeDiagramEdge(
  from: DiagramNodeBox,
  to: DiagramNodeBox,
  allNodes: DiagramNodeBox[],
  box: VisualStageBox,
  edgeIndex = 0
): RoutedDiagramEdge {
  const rowDiff = Math.abs(to.row - from.row);
  const colDiff = Math.abs(to.col - from.col);

  // 1. Same row, adjacent columns -> direct horizontal segment
  if (from.row === to.row && colDiff === 1) {
    const dir = Math.sign(to.x - from.x) || 1;
    const x1 = from.x + dir * (from.w / 2 + 4);
    const x2 = to.x - dir * (to.w / 2 + 4);
    return {
      points: [
        [x1, from.y],
        [x2, to.y],
      ],
      labelPos: [(x1 + x2) / 2, from.y - 20],
    };
  }

  // 2. Same column, adjacent rows -> direct vertical segment
  if (from.col === to.col && rowDiff === 1) {
    const dir = Math.sign(to.y - from.y) || 1;
    const y1 = from.y + dir * (from.h / 2 + 4);
    const y2 = to.y - dir * (to.h / 2 + 4);
    return {
      points: [
        [from.x, y1],
        [to.x, y2],
      ],
      labelPos: [from.x + 14, (y1 + y2) / 2],
    };
  }

  // 3. Cross-row and cross-column (e.g. 2x2 diagonal n1 -> n2 or n0 -> n3) -> orthogonal Z-bend
  if (from.row !== to.row && from.col !== to.col) {
    const minRow = Math.min(from.row, to.row);
    const maxRow = Math.max(from.row, to.row);
    const minRowNodes = allNodes.filter((n) => n.row === minRow);
    const maxRowNodes = allNodes.filter((n) => n.row === maxRow);
    const minRowBottom = minRowNodes.length
      ? Math.max(...minRowNodes.map((n) => n.y + n.h / 2))
      : from.y + from.h / 2;
    const maxRowTop = maxRowNodes.length
      ? Math.min(...maxRowNodes.map((n) => n.y - n.h / 2))
      : to.y - to.h / 2;

    const gap = maxRowTop - minRowBottom;
    let midY = (minRowBottom + maxRowTop) / 2;
    if (gap >= 24) {
      const stagger = ((edgeIndex % 3) - 1) * 5;
      midY = Math.max(minRowBottom + 8, Math.min(maxRowTop - 8, midY + stagger));
    }

    const dirY = Math.sign(to.y - from.y) || 1;
    const fromExitY = from.y + dirY * (from.h / 2 + 4);
    const toEntryY = to.y - dirY * (to.h / 2 + 4);
    return {
      points: [
        [from.x, fromExitY],
        [from.x, midY],
        [to.x, midY],
        [to.x, toEntryY],
      ],
      labelPos: [(from.x + to.x) / 2, midY - 12],
    };
  }

  // 4. Same row, non-adjacent (skips intermediate node) -> orthogonal U-route above or below row
  if (from.row === to.row && colDiff > 1) {
    const rowNodes = allNodes.filter((n) => n.row === from.row);
    const rowTop = rowNodes.length ? Math.min(...rowNodes.map((n) => n.y - n.h / 2)) : from.y - from.h / 2;
    const rowBottom = rowNodes.length ? Math.max(...rowNodes.map((n) => n.y + n.h / 2)) : from.y + from.h / 2;
    const useTop = from.row === 0;
    const laneY = useTop
      ? Math.max(box.y + 10, rowTop - 20)
      : Math.min(box.y + box.height - 10, rowBottom + 20);
    const dirY = useTop ? -1 : 1;
    const exitY = from.y + dirY * (from.h / 2 + 4);
    const entryY = to.y + dirY * (to.h / 2 + 4);
    return {
      points: [
        [from.x, exitY],
        [from.x, laneY],
        [to.x, laneY],
        [to.x, entryY],
      ],
      labelPos: [(from.x + to.x) / 2, useTop ? laneY - 12 : laneY + 14],
    };
  }

  // 5. Fallback (same column, non-adjacent rows) -> orthogonal C-route via side gutter
  const dirX = from.col === 0 ? -1 : 1;
  const sideEdge =
    dirX < 0
      ? Math.max(box.x + 10, from.x - from.w / 2 - 22)
      : Math.min(box.x + box.width - 10, from.x + from.w / 2 + 22);
  const exitX = from.x + dirX * (from.w / 2 + 4);
  const entryX = to.x + dirX * (to.w / 2 + 4);
  return {
    points: [
      [exitX, from.y],
      [sideEdge, from.y],
      [sideEdge, to.y],
      [entryX, to.y],
    ],
    labelPos: [sideEdge, (from.y + to.y) / 2],
  };
}

export interface DiagramEdgePlacementInput {
  label: string;
  points: Point2D[];
  defaultAnchor: Point2D;
  color: string;
  alpha: number;
}

export interface PlacedDiagramEdgeLabel {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  color: string;
  alpha: number;
}

function rectOverlapArea(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): number {
  const ox = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
  const oy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  return ox * oy;
}

/**
 * Places diagram edge labels along their routed polylines with candidate search
 * so chips avoid covering diagram nodes, peer edge labels, and stage borders.
 */
export function placeDiagramEdgeLabels(
  edges: DiagramEdgePlacementInput[],
  nodeBoxes: DiagramNodeBox[],
  stageBox: VisualStageBox,
  calloutTopY: number,
  ctx: CanvasRenderingContext2D,
  palette: Pick<MotionPalette, "bodyFont">,
): PlacedDiagramEdgeLabel[] {
  const placed: PlacedDiagramEdgeLabel[] = [];
  const maxChipW = Math.max(96, Math.min(168, Math.floor(stageBox.width * 0.29)));
  const boundsMinX = stageBox.x + 8;
  const boundsMaxX = stageBox.x + stageBox.width - 8;
  const boundsMinY = stageBox.y + 8;
  const boundsMaxY = Math.max(boundsMinY + 32, calloutTopY - 6);

  const row0Nodes = nodeBoxes.filter((n) => n.row === 0);
  const row0Top = row0Nodes.length ? Math.min(...row0Nodes.map((n) => n.y - n.h / 2)) : stageBox.y + 40;
  const maxRow = nodeBoxes.length ? Math.max(...nodeBoxes.map((n) => n.row)) : 0;
  const lastRowNodes = nodeBoxes.filter((n) => n.row === maxRow);
  const lastRowBottom = lastRowNodes.length
    ? Math.max(...lastRowNodes.map((n) => n.y + n.h / 2))
    : stageBox.y + stageBox.height - 40;
  const row1Nodes = nodeBoxes.filter((n) => n.row === 1);
  const interRowMidY =
    row0Nodes.length && row1Nodes.length
      ? (Math.max(...row0Nodes.map((n) => n.y + n.h / 2)) + Math.min(...row1Nodes.map((n) => n.y - n.h / 2))) / 2
      : null;

  for (const edge of edges) {
    if (!edge.label.trim() || edge.points.length < 2) continue;
    const measured = measureChipLabel(ctx, edge.label, 12, palette.bodyFont, maxChipW);
    const cw = measured.width;
    const ch = measured.height;
    if (cw <= 0 || ch <= 0) continue;

    const midAnchor = edge.defaultAnchor;
    const candidates: Array<{ cx: number; cy: number; anchorX: number; anchorY: number }> = [
      { cx: midAnchor[0], cy: midAnchor[1], anchorX: midAnchor[0], anchorY: midAnchor[1] },
    ];

    const ts = [0.5, 0.34, 0.66, 0.2, 0.8];
    const dxs = [0, -32, 32, -64, 64, -96, 96];
    const dys = [0, -18, 18, -34, 34];

    for (const t of ts) {
      const [ax, ay] = samplePolylinePoint(edge.points, t);
      for (const dy of dys) {
        for (const dx of dxs) {
          candidates.push({ cx: ax + dx, cy: ay + dy, anchorX: ax, anchorY: ay });
        }
      }
      if (interRowMidY !== null) {
        for (const dy of [-18, 0, 18]) {
          for (const dx of [0, -56, 56, -110, 110]) {
            candidates.push({ cx: ax + dx, cy: interRowMidY + dy, anchorX: ax, anchorY: ay });
          }
        }
      }
      if (boundsMinY + ch <= row0Top - 6) {
        for (const topY of [row0Top - ch / 2 - 8, row0Top - ch / 2 - 36]) {
          if (topY - ch / 2 >= boundsMinY) {
            for (const dx of [0, -48, 48, -96, 96]) {
              candidates.push({ cx: ax + dx, cy: topY, anchorX: ax, anchorY: ay });
            }
          }
        }
      }
      if (lastRowBottom + ch + 6 <= boundsMaxY) {
        const botY = lastRowBottom + ch / 2 + 8;
        for (const dx of [0, -48, 48, -96, 96]) {
          candidates.push({ cx: ax + dx, cy: botY, anchorX: ax, anchorY: ay });
        }
      }
    }

    let bestScore = Number.POSITIVE_INFINITY;
    let bestCand = candidates[0];

    for (const cand of candidates) {
      const clampedCx = Math.max(boundsMinX + cw / 2, Math.min(boundsMaxX - cw / 2, cand.cx));
      const clampedCy = Math.max(boundsMinY + ch / 2, Math.min(boundsMaxY - ch / 2, cand.cy));
      const rx = clampedCx - cw / 2;
      const ry = clampedCy - ch / 2;

      let penalty = 0;

      // Hard penalty for covering diagram nodes (4px breathing pad)
      for (const node of nodeBoxes) {
        const area = rectOverlapArea(
          rx,
          ry,
          cw,
          ch,
          node.x - node.w / 2 - 4,
          node.y - node.h / 2 - 4,
          node.w + 8,
          node.h + 8,
        );
        if (area > 0) {
          penalty += 12000 + area * 80;
        }
      }

      // Hard penalty for covering earlier placed edge labels (4px pad)
      for (const prev of placed) {
        const area = rectOverlapArea(
          rx,
          ry,
          cw,
          ch,
          prev.x - prev.width / 2 - 4,
          prev.y - prev.height / 2 - 4,
          prev.width + 8,
          prev.height + 8,
        );
        if (area > 0) {
          penalty += 15000 + area * 100;
        }
      }

      // Stage bounds penalty if stage was tighter than chip
      if (cand.cx - cw / 2 < boundsMinX || cand.cx + cw / 2 > boundsMaxX) {
        penalty += 1500;
      }
      if (cand.cy - ch / 2 < boundsMinY || cand.cy + ch / 2 > boundsMaxY) {
        penalty += 1500;
      }

      penalty += Math.hypot(clampedCx - edge.defaultAnchor[0], clampedCy - edge.defaultAnchor[1]) * 0.25;

      if (penalty < bestScore) {
        bestScore = penalty;
        bestCand = { cx: clampedCx, cy: clampedCy, anchorX: cand.anchorX, anchorY: cand.anchorY };
      }
    }

    placed.push({
      label: edge.label,
      x: bestCand.cx,
      y: bestCand.cy,
      width: cw,
      height: ch,
      anchorX: bestCand.anchorX,
      anchorY: bestCand.anchorY,
      color: edge.color,
      alpha: edge.alpha,
    });
  }

  return placed;
}

function renderDiagram(
  ctx: CanvasRenderingContext2D,
  visual: Extract<SceneVisual, { kind: "diagram" }>,
  box: VisualStageBox,
  timeMs: number,
  timeSec: number,
  cues: SentenceCue[],
  palette: MotionPalette,
): void {
  const nodes = (visual.nodes ?? []).slice(0, 6);
  if (nodes.length === 0) return;

  const cols = nodes.length <= 3 ? nodes.length : Math.ceil(nodes.length / 2);
  const rows = Math.ceil(nodes.length / cols);
  const edges = visual.edges ?? [];
  const hasEdgeLabels = edges.some((e) => Boolean(e.label?.trim()));

  const idxById = new Map(nodes.map((n, i) => [n.id, i]));
  const hasTopSkipEdge = edges.some((e) => {
    const fi = idxById.get(e.from);
    const ti = idxById.get(e.to);
    if (fi === undefined || ti === undefined) return false;
    return Math.floor(fi / cols) === 0 && Math.floor(ti / cols) === 0 && Math.abs((fi % cols) - (ti % cols)) > 1;
  });

  const calloutMaxW = Math.max(120, box.width - 32);
  const calloutMetrics = visual.callout
    ? measureChipLabel(ctx, visual.callout, 18, palette.bodyFont, calloutMaxW)
    : null;
  const calloutReserve = calloutMetrics && calloutMetrics.height > 0 ? calloutMetrics.height + 14 : 0;
  const topLaneReserve = hasTopSkipEdge ? 34 : 10;

  const padX = 20;
  const padY = 18;
  const usableW = Math.max(180, box.width - padX * 2);
  const usableH = Math.max(140, box.height - padY - topLaneReserve - calloutReserve - 12);
  const cellW = usableW / cols;
  const cellH = usableH / rows;
  const widthRatio = cols >= 3 ? (hasEdgeLabels ? 0.64 : 0.72) : (hasEdgeLabels ? 0.68 : 0.74);
  const heightRatio = rows >= 2 && hasEdgeLabels ? 0.56 : 0.72;
  const nodeW = Math.min(184, cellW * widthRatio);
  const nodeH = Math.min(108, cellH * heightRatio);

  const posById = new Map<string, DiagramNodeBox>();
  const allNodeBoxes: DiagramNodeBox[] = [];
  nodes.forEach((n, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const cx = box.x + padX + cellW * (c + 0.5);
    const cy = box.y + padY + topLaneReserve + cellH * (r + 0.5);
    const nodeBox: DiagramNodeBox = { id: n.id, x: cx, y: cy, w: nodeW, h: nodeH, row: r, col: c };
    posById.set(n.id, nodeBox);
    allNodeBoxes.push(nodeBox);
  });

  // Draw edge lines and traveling packets first so nodes layer cleanly above endpoints
  const pendingEdgeLabels: DiagramEdgePlacementInput[] = [];
  edges.forEach((edge, idx) => {
    const from = posById.get(edge.from);
    const to = posById.get(edge.to);
    if (!from || !to) return;

    const routed = routeDiagramEdge(from, to, allNodeBoxes, box, idx);
    const pts = routed.points;
    const cueState = isCueActive(edge.cue_index, timeMs, cues);
    const rev = edge.cue_index != null ? cueState.progress : easeOutCubic(seg(timeSec, 0.2 + idx * 0.12, 0.65 + idx * 0.12));
    const edgeColor = cueState.active ? palette.accentWarm : palette.accentPrimary;

    drawPolylinePath(ctx, pts, rev, edgeColor, 0.78, 2.4, {
      arrow: true,
      dash: edge.dashed ? [6, 6] : undefined,
    });

    if (rev >= 0.9 && (edge.packet ?? true)) {
      drawFlowPath(ctx, pts, timeSec + idx * 0.2, edgeColor, 0.45, 2.2);
      const travel = (timeSec * 0.65 + idx * 0.31) % 1;
      const [px, py] = samplePolylinePoint(pts, travel);
      drawGlowNode(ctx, px, py, 3.8, palette.accentWarm, 0.95, palette.glow);
    }

    if (edge.label && rev > 0.45) {
      pendingEdgeLabels.push({
        label: edge.label,
        points: pts,
        defaultAnchor: routed.labelPos,
        color: edgeColor,
        alpha: rev * 0.95,
      });
    }
  });

  // Draw nodes with clean word wrapping (never horizontal glyph squishing)
  const accents = [palette.accentPrimary, palette.accentSecondary, palette.accentWarm];
  nodes.forEach((n, idx) => {
    const geom = posById.get(n.id)!;
    const cueState = isCueActive(n.cue_index, timeMs, cues);
    const rev = n.cue_index != null ? Math.max(0.28, cueState.progress) : easeOutCubic(seg(timeSec, 0.15 + idx * 0.12, 0.6 + idx * 0.12));
    const col = n.accent || accents[idx % accents.length];

    const rx = geom.x - geom.w / 2;
    const ry = geom.y - geom.h / 2;

    ctx.save();
    ctx.globalAlpha = cueState.revealed ? Math.max(0.32, rev) : 0.25;
    roundedRectPath(ctx, rx, ry, geom.w, geom.h, Math.min(12, palette.radius));
    ctx.fillStyle = cueState.active ? palette.surfaceActive : palette.bgStart;
    ctx.fill();
    ctx.strokeStyle = cueState.active ? palette.accentWarm : col;
    ctx.lineWidth = cueState.active ? palette.activeStrokeWidth : palette.strokeWidth;
    ctx.stroke();

    const iconSize = Math.min(22, Math.max(16, Math.round(geom.h * 0.21)));
    const iconY = ry + Math.round(iconSize * 0.78) + 4;
    const iconName = resolveIconName(n.icon, `${n.label} ${n.sublabel ?? ""}`, idx);
    drawVectorIcon(ctx, iconName, geom.x, iconY, iconSize, col, rev);

    const textTopY = iconY + Math.round(iconSize * 0.55) + 4;
    const innerTextW = Math.max(48, geom.w - 14);
    const labelUsedH = drawWrappedCenteredText(
      ctx,
      n.label,
      geom.x,
      textTopY,
      innerTextW,
      2,
      16,
      12,
      palette.displayWeight,
      palette.displayFont,
      palette.textPrimary,
    );

    if (n.sublabel) {
      const subY = textTopY + labelUsedH + 3;
      const remH = ry + geom.h - 5 - subY;
      if (remH >= 12) {
        const maxSubLines = remH >= 28 ? 2 : 1;
        drawWrappedCenteredText(
          ctx,
          n.sublabel,
          geom.x,
          subY,
          innerTextW,
          maxSubLines,
          13,
          10.5,
          palette.bodyWeight,
          palette.bodyFont,
          palette.textMuted,
        );
      }
    }
    ctx.restore();

    if (cueState.active) {
      drawHighlightBox(ctx, rx - 3, ry - 3, geom.w + 6, geom.h + 6, palette.accentWarm, cueState.progress, 0.85, palette.radius);
    }
  });

  // Draw collision-avoided edge labels after nodes so chips never cover nodes or each other
  const solidChip = palette.chipStyle === "solid";
  const calloutCenterY = calloutMetrics
    ? box.y + box.height - calloutMetrics.height / 2 - 8
    : box.y + box.height;
  const calloutTopY = calloutMetrics ? calloutCenterY - calloutMetrics.height / 2 : box.y + box.height;
  const placedLabels = placeDiagramEdgeLabels(
    pendingEdgeLabels,
    allNodeBoxes,
    box,
    calloutTopY,
    ctx,
    palette,
  );
  for (const lbl of placedLabels) {
    const dist = Math.hypot(lbl.x - lbl.anchorX, lbl.y - lbl.anchorY);
    if (dist > 22) {
      ctx.save();
      ctx.globalAlpha = lbl.alpha * 0.55;
      ctx.strokeStyle = lbl.color;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(lbl.anchorX, lbl.anchorY);
      ctx.lineTo(lbl.x, lbl.y);
      ctx.stroke();
      ctx.restore();
    }
    drawChipLabel(
      ctx,
      lbl.label,
      lbl.x,
      lbl.y,
      lbl.color,
      palette.bgStart,
      lbl.alpha,
      12,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
      lbl.width,
    );
  }

  if (visual.callout && calloutMetrics) {
    const cp = easeOutCubic(seg(timeSec, 0.9, 1.45));
    drawChipLabel(
      ctx,
      visual.callout,
      box.x + box.width / 2,
      calloutCenterY,
      palette.accentWarm,
      palette.surfaceActive,
      cp,
      18,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
      calloutMaxW,
    );
  }
}

function renderChart(
  ctx: CanvasRenderingContext2D,
  visual: Extract<SceneVisual, { kind: "chart" }>,
  box: VisualStageBox,
  timeSec: number,
  palette: MotionPalette,
): void {
  const solidChip = palette.chipStyle === "solid";
  const titleY = box.y + 22;
  if (visual.title) {
    drawWipeText(
      ctx,
      visual.title,
      box.x + box.width / 2,
      titleY,
      `${palette.displayWeight} 26px ${palette.displayFont}`,
      palette.textPrimary,
      seg(timeSec, 0.05, 0.42),
      "center",
    );
  }

  const bars = visual.bars ?? [];
  const chartType = (visual.chart_type || "").toLowerCase();
  const contentTop = visual.title ? box.y + 62 : box.y + 28;
  const contentH = Math.max(120, box.height - (visual.title ? 86 : 52));

  if ((chartType === "bar" || bars.length > 0) && bars.length > 0) {
    drawBarChart(
      ctx,
      bars,
      {
        x: box.x + 12,
        y: contentTop,
        width: box.width - 24,
        height: contentH - (visual.callout ? 36 : 0),
      },
      timeSec,
      0.25,
      palette,
      palette.bodyFont,
    );
  } else if (chartType === "donut" || (visual.percent !== null && visual.percent !== undefined)) {
    const pct = Math.max(0, Math.min(100, visual.percent ?? 75));
    const cx = box.x + box.width / 2;
    const cy = contentTop + contentH * 0.44;
    const r = Math.min(82, Math.min(box.width, contentH) * 0.28);
    const p = seg(timeSec, 0.2, 1.35);

    drawDonutGauge(ctx, cx, cy, r, pct / 100, p, palette.accentPrimary, palette.border, 14, palette.glow);
    drawCountUp(ctx, pct, cx, cy, `${palette.displayWeight} 42px ${palette.displayFont}`, palette.textPrimary, p, {
      suffix: "%",
    });

    if (visual.metric_label) {
      ctx.save();
      ctx.globalAlpha = easeOutCubic(seg(timeSec, 0.5, 1.0));
      drawWrappedCenteredText(
        ctx,
        visual.metric_label,
        cx,
        cy + r + 24,
        box.width - 40,
        2,
        22,
        15,
        palette.bodyWeight,
        palette.bodyFont,
        palette.textSecondary,
      );
      ctx.restore();
    }
  } else {
    const cx = box.x + box.width / 2;
    const cy = contentTop + contentH * 0.42;
    const r = Math.min(78, Math.min(box.width, contentH) * 0.26);
    const p = seg(timeSec, 0.2, 1.2);
    const pulse = 1 + 0.03 * Math.sin(timeSec * 2.5);
    drawGlowRing(ctx, cx, cy, r * pulse, palette.accentPrimary, 0.75, 2.5, palette.glow);
    drawGlowRing(ctx, cx, cy, r * 1.24, palette.accentSecondary, 0.35, 1.5, palette.glow);

    const val = visual.metric_value ?? 100;
    drawCountUp(ctx, val, cx, cy, `${palette.displayWeight} 46px ${palette.displayFont}`, palette.accentWarm, p, {
      prefix: visual.metric_prefix ?? "",
      suffix: visual.metric_suffix ?? "",
    });
    if (visual.metric_label) {
      ctx.save();
      ctx.globalAlpha = easeOutCubic(seg(timeSec, 0.45, 0.95));
      drawWrappedCenteredText(
        ctx,
        visual.metric_label,
        cx,
        cy + r + 26,
        box.width - 40,
        2,
        22,
        15,
        palette.bodyWeight,
        palette.bodyFont,
        palette.textSecondary,
      );
      ctx.restore();
    }
  }

  if (visual.callout) {
    const calloutW = Math.max(120, box.width - 32);
    const cm = measureChipLabel(ctx, visual.callout, 18, palette.bodyFont, calloutW);
    drawChipLabel(
      ctx,
      visual.callout,
      box.x + box.width / 2,
      box.y + box.height - cm.height / 2 - 8,
      palette.accentWarm,
      palette.surfaceActive,
      easeOutCubic(seg(timeSec, 0.9, 1.4)),
      18,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
      calloutW,
    );
  }
}

function renderMetaphor(
  ctx: CanvasRenderingContext2D,
  visual: Extract<SceneVisual, { kind: "metaphor" }>,
  box: VisualStageBox,
  timeSec: number,
  palette: MotionPalette,
): void {
  const solidChip = palette.chipStyle === "solid";
  const cy = box.y + box.height * 0.46;
  const hasFigure = Boolean(visual.character_pose);
  const leftX = box.x + box.width * (hasFigure ? 0.28 : 0.24);
  const rightX = box.x + box.width * (hasFigure ? 0.77 : 0.76);
  const r = Math.min(46, Math.min(box.width, box.height) * 0.13);

  const lp = easeOutBack(seg(timeSec, 0.05, 0.45));
  const rp = easeOutBack(seg(timeSec, 0.18, 0.58));
  const linkP = easeOutCubic(seg(timeSec, 0.14, 0.56));

  // Connecting bridge & traveling packet
  const bridge: Point2D[] = [[leftX + r + 14, cy], [rightX - r - 14, cy]];
  drawPolylinePath(ctx, bridge, linkP, palette.accentSecondary, 0.75, 2.6, { arrow: true });
  if (linkP > 0.85) {
    drawFlowPath(ctx, bridge, timeSec, palette.accentPrimary, 0.5, 2.2);
    const [px, py] = samplePolylinePoint(bridge, (timeSec * 0.7) % 1);
    drawGlowNode(ctx, px, py, 4.2, palette.accentWarm, 0.95, palette.glow);
  }
  if (visual.connector_label && linkP > 0.4) {
    drawChipLabel(
      ctx,
      visual.connector_label,
      (leftX + rightX) / 2,
      cy - 28,
      palette.accentWarm,
      palette.bgStart,
      linkP,
      18,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
    );
  }

  // Left medallion
  const leftIcon = resolveIconName(visual.left_icon, visual.left_label, 0);
  drawGlowRing(ctx, leftX, cy, r, palette.accentPrimary, clamp01(lp), 2.5, palette.glow);
  drawVectorIcon(ctx, leftIcon, leftX, cy, r * 0.98, palette.accentPrimary, clamp01(lp));
  ctx.save();
  ctx.globalAlpha = clamp01(lp);
  drawWrappedCenteredText(
    ctx,
    visual.left_label,
    leftX,
    cy + r + 14,
    box.width * 0.4,
    2,
    20,
    14,
    palette.displayWeight,
    palette.displayFont,
    palette.textPrimary,
  );
  ctx.restore();

  // Optional stick figure guide cleanly left of the medallion ring
  if (visual.character_pose) {
    const pose = (["idle", "walk", "point", "cheer", "sad"].includes(visual.character_pose)
      ? visual.character_pose
      : "point") as "idle" | "walk" | "point" | "cheer" | "sad";
    drawStickFigure(
      ctx,
      Math.max(box.x + 28, leftX - r - 38),
      cy + r + 6,
      Math.min(68, box.height * 0.21),
      palette.accentWarm,
      pose,
      timeSec,
      clamp01(lp) * 0.92,
    );
  }

  // Right medallion
  const rightIcon = resolveIconName(visual.right_icon, visual.right_label, 1);
  drawGlowRing(ctx, rightX, cy, r, palette.accentSecondary, clamp01(rp), 2.5, palette.glow);
  drawVectorIcon(ctx, rightIcon, rightX, cy, r * 0.98, palette.accentSecondary, clamp01(rp));
  ctx.save();
  ctx.globalAlpha = clamp01(rp);
  drawWrappedCenteredText(
    ctx,
    visual.right_label,
    rightX,
    cy + r + 14,
    box.width * 0.42,
    2,
    20,
    14,
    palette.displayWeight,
    palette.displayFont,
    palette.textPrimary,
  );
  ctx.restore();

  if (visual.caption) {
    const capMaxW = Math.max(120, box.width - 32);
    const cm = measureChipLabel(ctx, visual.caption, 18, palette.bodyFont, capMaxW);
    drawChipLabel(
      ctx,
      visual.caption,
      box.x + box.width / 2,
      box.y + box.height - cm.height / 2 - 8,
      palette.accentWarm,
      palette.surfaceActive,
      easeOutCubic(seg(timeSec, 0.5, 1.0)),
      18,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
      capMaxW,
    );
  }
}

function renderSvgSketch(
  ctx: CanvasRenderingContext2D,
  visual: Extract<SceneVisual, { kind: "svg_sketch" }>,
  box: VisualStageBox,
  timeSec: number,
  palette: MotionPalette,
): void {
  const solidChip = palette.chipStyle === "solid";
  const loaded = loadCachedSvgImage(visual.svg, palette);
  const capMaxW = Math.max(120, box.width - 32);
  const capMetrics = visual.caption
    ? measureChipLabel(ctx, visual.caption, 18, palette.bodyFont, capMaxW)
    : null;
  const capReserve = capMetrics && capMetrics.height > 0 ? capMetrics.height + 16 : 0;

  const pad = 20;
  const maxW = Math.max(120, box.width - pad * 2);
  const maxH = Math.max(120, box.height - pad * 2 - capReserve);
  const reveal = easeOutCubic(seg(timeSec, 0.05, 0.55));

  if (loaded) {
    const scale = Math.min(maxW / loaded.width, maxH / loaded.height);
    const drawW = loaded.width * scale;
    const drawH = loaded.height * scale;
    const breathe = 1 + 0.012 * Math.sin(timeSec * 1.7);
    const cx = box.x + box.width / 2;
    const cy = box.y + pad + maxH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(breathe, breathe);
    ctx.globalAlpha = reveal;
    ctx.beginPath();
    ctx.rect(-drawW / 2, -drawH / 2, drawW * reveal, drawH);
    ctx.clip();
    ctx.drawImage(loaded.img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    // Graceful geometric fallback if SVG markup fails validation
    drawLogoReveal(
      ctx,
      box.x + box.width / 2,
      box.y + box.height * 0.46,
      54,
      palette.accentPrimary,
      palette.accentWarm,
      timeSec,
      0.1,
      "sparkles",
      palette.glow,
    );
  }

  if (visual.caption && capMetrics) {
    drawChipLabel(
      ctx,
      visual.caption,
      box.x + box.width / 2,
      box.y + box.height - capMetrics.height / 2 - 8,
      palette.accentPrimary,
      palette.surfaceActive,
      easeOutCubic(seg(timeSec, 0.55, 1.05)),
      18,
      palette.bodyFont,
      Math.min(10, palette.radius),
      solidChip,
      palette.chipInk,
      capMaxW,
    );
  }
}

/**
 * Renders the scene's hero or split visual stage (kinetic typography, animated diagram,
 * chart, visual metaphor, or custom sanitized SVG sketch) inside `box`.
 */
export function renderSceneVisual(
  ctx: CanvasRenderingContext2D,
  visual: SceneVisual,
  box: VisualStageBox,
  timeMs: number,
  cues: SentenceCue[],
  palette: MotionPalette,
  _sceneDurationMs: number,
): void {
  const timeSec = timeMs / 1000;
  const introP = easeOutCubic(seg(timeSec, 0, 0.45));
  drawStageFrame(ctx, box, palette, introP);

  switch (visual.kind) {
    case "kinetic_title":
      renderKineticTitle(ctx, visual, box, timeSec, palette);
      break;
    case "diagram":
      renderDiagram(ctx, visual, box, timeMs, timeSec, cues, palette);
      break;
    case "chart":
      renderChart(ctx, visual, box, timeSec, palette);
      break;
    case "metaphor":
      renderMetaphor(ctx, visual, box, timeSec, palette);
      break;
    case "svg_sketch":
      renderSvgSketch(ctx, visual, box, timeSec, palette);
      break;
  }
}
