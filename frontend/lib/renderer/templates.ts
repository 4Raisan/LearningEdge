import Konva from "konva";
import { computeSceneLayout, measureTextWidth, wrapTextLines, type LayoutFontPair, type TextMeasureContext } from "./layout";
import { renderSceneVisual } from "./motionVisuals";
import { renderStickmanStoryScene } from "./storyStage";
import {
  THEME,
  type SceneTransitionKind,
  type ThemeColorTokens,
  type VideoThemeOverrides,
  type VideoThemeTokens,
} from "./theme";
import type { ComputedSceneLayout, PositionedItem, SceneSpec, SceneTemplate, SentenceCue } from "./types";
import {
  createOffscreenCanvas,
  drawChipLabel,
  drawConnector,
  drawGlobalProgressBar,
  drawHighlightBox,
  drawKineticMaskText,
  drawMotionBackdrop,
  drawVectorIcon,
  easeOutCubic,
  easeOutExpo,
  progressWindow,
  resolveIconName,
  resolvePalette,
  roundedRectPath,
  type MotionPalette,
} from "./visualKit";

export interface RenderOptions {
  showCaptions?: boolean;
  width?: number;
  height?: number;
  theme?: string;
  themeOverrides?: VideoThemeOverrides;
  legacyThemeColors?: Partial<ThemeColorTokens>;
  strictTheme?: boolean;
  customThemes?: Record<string, VideoThemeTokens | VideoThemeOverrides>;
  transition?: SceneTransitionKind;
  sceneIndex?: number;
  sceneTotal?: number;
  sceneDurationMs?: number;
}

const layoutCache = new WeakMap<SceneSpec, { key: string; layout: ComputedSceneLayout }>();
const cardSpriteCache = new Map<string, HTMLCanvasElement>();

function getCachedLayout(
  scene: SceneSpec,
  width: number,
  height: number,
  themeKey: string,
  fonts: LayoutFontPair
): ComputedSceneLayout {
  const key = `${scene.scene_id}:${themeKey}:${fonts.display}:${fonts.body}:${width}x${height}:${scene.items.length}:${scene.title}:${scene.subtitle ?? ""}`;
  const hit = layoutCache.get(scene);
  if (hit && hit.key === key) {
    return hit.layout;
  }
  const computed = computeSceneLayout(scene, width, height, undefined, fonts);
  layoutCache.set(scene, { key, layout: computed });
  return computed;
}

export interface ComputedCaptionLayout {
  fontSize: number;
  lines: string[];
  truncated: boolean;
  lineHeight: number;
  padY: number;
  bottomMargin: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
}

/**
 * Computes bottom-anchored caption layout enforced at >= 5% frame-height legibility floor.
 * Clamps wrapped line count inside the reserved `captionZoneHeight` band (ellipsis on the last
 * fitting line when over-long) so 3+ line captions can never overlap scene content above.
 */
export function computeCaptionLayout(
  caption: string,
  width: number,
  height: number,
  palette: Pick<MotionPalette, "captionSize" | "captionWeight" | "bodyFont">,
  ctx?: TextMeasureContext
): ComputedCaptionLayout {
  const scale = Math.min(width, height) / 1080;
  const fontSize = Math.max(
    Math.round(height * 0.05),
    Math.round(palette.captionSize * scale)
  );
  const capWeight = (String(palette.captionWeight) === "700" ? "700" : "600") as "600" | "700";
  const boxX = THEME.safeMargin;
  const boxWidth = Math.max(240, width - THEME.safeMargin * 2);
  const maxTextW = Math.max(200, boxWidth - 48);
  const lineHeight = Math.ceil(fontSize * 1.24);
  const padY = 10;
  const bottomMargin = Math.max(10, Math.round(height * 0.014));
  const maxBoxH = Math.max(lineHeight + padY * 2, THEME.captionZoneHeight - bottomMargin);
  const maxLines = Math.max(1, Math.floor((maxBoxH - padY * 2) / lineHeight));

  const wrapped = wrapTextLines(caption, maxTextW, fontSize, capWeight, ctx, palette.bodyFont);
  let truncated = false;
  let lines = wrapped;
  if (wrapped.length > maxLines) {
    truncated = true;
    lines = wrapped.slice(0, maxLines);
    const tail = lines[lines.length - 1] ?? "";
    const words = tail.split(/\s+/).filter(Boolean);
    let trimmed = "";
    while (words.length > 0) {
      const candidate = `${words.join(" ")}…`;
      if (measureTextWidth(candidate, fontSize, capWeight, ctx, palette.bodyFont) <= maxTextW) {
        trimmed = candidate;
        break;
      }
      words.pop();
    }
    if (!trimmed) {
      let raw = tail;
      while (raw.length > 1 && measureTextWidth(`${raw}…`, fontSize, capWeight, ctx, palette.bodyFont) > maxTextW) {
        raw = raw.slice(0, -1);
      }
      trimmed = `${raw}…`;
    }
    lines[lines.length - 1] = trimmed;
  }

  const boxHeight = Math.max(1, lines.length) * lineHeight + padY * 2;
  const boxY = Math.max(8, height - bottomMargin - boxHeight);

  return {
    fontSize,
    lines,
    truncated,
    lineHeight,
    padY,
    bottomMargin,
    boxX,
    boxY,
    boxWidth,
    boxHeight,
  };
}

function applySceneTransition(
  ctx: CanvasRenderingContext2D,
  kind: SceneTransitionKind,
  into: number,
  width: number,
  height: number
): void {
  const s = Math.min(width, height) / 1080;
  switch (kind) {
    case "cut":
      return;
    case "rise":
      ctx.globalAlpha = into;
      ctx.translate(0, (1 - easeOutCubic(into)) * 42 * s);
      return;
    case "push":
      ctx.globalAlpha = into;
      ctx.translate((1 - easeOutCubic(into)) * width * 0.06, 0);
      return;
    case "scale": {
      const k = 0.94 + 0.06 * easeOutCubic(into);
      ctx.globalAlpha = into;
      ctx.translate(width / 2, height / 2);
      ctx.scale(k, k);
      ctx.translate(-width / 2, -height / 2);
      return;
    }
    case "wipe":
      ctx.beginPath();
      ctx.rect(0, 0, width * easeOutExpo(into), height);
      ctx.clip();
      return;
    case "fade":
    default:
      ctx.globalAlpha = 0.35 + 0.65 * easeOutCubic(into);
      ctx.translate(0, (1 - easeOutCubic(into)) * 14 * s);
      return;
  }
}

function rawCanvas2d(konvaCtx: Konva.Context): CanvasRenderingContext2D {
  return (konvaCtx as unknown as { _context?: CanvasRenderingContext2D })._context ??
    (konvaCtx as unknown as CanvasRenderingContext2D);
}

function templateDisplayName(tpl: SceneTemplate): string {
  switch (tpl) {
    case "concept_reveal":
      return "CONCEPT REVEAL";
    case "process_diagram":
      return "PROCESS FLOW";
    case "timeline":
      return "TIMELINE";
    case "comparison_grid":
      return "COMPARISON";
    case "recap_ladder":
      return "KEY RECAP";
  }
}

function itemVisibility(
  itemIndex: number,
  totalItems: number,
  cueIndex: number | null | undefined,
  timeMs: number,
  cues: SentenceCue[]
): { opacity: number; slideY: number; revealProgress: number; isActive: boolean } {
  if (cues.length === 0) {
    const staggerMs = itemIndex * 320;
    const p = easeOutCubic((timeMs - staggerMs) / 280);
    return { opacity: Math.max(0.18, p), slideY: (1 - p) * 14, revealProgress: p, isActive: false };
  }

  const idx =
    cueIndex !== null && cueIndex !== undefined && cueIndex >= 0 && cueIndex < cues.length
      ? cueIndex
      : Math.min(cues.length - 1, Math.floor((itemIndex * cues.length) / Math.max(1, totalItems)));

  const cue = cues[idx];
  const revealDuration = 320;
  if (timeMs < cue.start_ms) {
    return { opacity: 0.16, slideY: 12, revealProgress: 0.12, isActive: false };
  }
  const p = easeOutCubic((timeMs - cue.start_ms) / revealDuration);
  const isActive = timeMs >= cue.start_ms && timeMs <= cue.end_ms;
  return { opacity: p, slideY: (1 - p) * 12, revealProgress: p, isActive };
}

function activeCueText(timeMs: number, cues: SentenceCue[]): string {
  if (cues.length === 0) return "";
  const exact = cues.find((c) => timeMs >= c.start_ms && timeMs <= c.end_ms);
  if (exact) return exact.text;
  const last = [...cues].reverse().find((c) => timeMs >= c.start_ms);
  return (last ?? cues[0]).text;
}

function renderCardInteriorToCanvas(
  ctx: CanvasRenderingContext2D,
  pos: PositionedItem,
  index: number,
  isActive: boolean,
  accentColor: string,
  palette: MotionPalette,
  template: SceneTemplate,
  isColumnCard: boolean,
  isCompactVisualCard = false
): void {
  const padX = isColumnCard || isCompactVisualCard ? 18 : 22;
  const padY = isCompactVisualCard ? 12 : 14;
  const solidChip = palette.chipStyle === "solid";

  // Card surface
  const cardRadius = palette.radius;
  roundedRectPath(ctx, 0, 0, pos.width, pos.height, cardRadius);
  ctx.fillStyle = isActive ? palette.surfaceActive : palette.surface;
  ctx.fill();
  ctx.strokeStyle = isActive ? accentColor : palette.border;
  ctx.lineWidth = isActive ? palette.activeStrokeWidth : palette.strokeWidth;
  ctx.stroke();

  if (isColumnCard || isCompactVisualCard) {
    const barInset = Math.min(14, Math.max(4, cardRadius));
    roundedRectPath(ctx, barInset, 0, Math.max(24, pos.width - barInset * 2), 4, Math.min(2, cardRadius));
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = isActive ? 0.95 : 0.65;
    ctx.fill();
    ctx.globalAlpha = 1;

    let curY = padY;
    if (pos.badgeLines.length > 0) {
      const lineH = Math.ceil(pos.badgeFontSize * 1.3);
      const badgeH = pos.badgeLines.length * Math.ceil(pos.badgeFontSize * 1.32) + 8;
      const badgeW = Math.max(96, pos.width - padX * 2 - 42);
      const filled = isActive || solidChip;
      roundedRectPath(ctx, padX, curY, badgeW, badgeH, Math.min(7, cardRadius));
      ctx.fillStyle = filled ? accentColor : palette.surfaceActive;
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `${palette.kickerWeight} ${pos.badgeFontSize}px ${palette.bodyFont}`;
      ctx.fillStyle = isActive ? palette.badgeText : solidChip ? palette.chipInk : accentColor;
      ctx.textBaseline = "top";
      pos.badgeLines.forEach((line, i) => {
        ctx.fillText(line, padX + 10, curY + 4 + i * lineH, badgeW - 20);
      });
      curY += badgeH + (isCompactVisualCard ? 8 : 10);
    } else if (isColumnCard) {
      curY += 24;
    }

    const labelLH = Math.ceil(pos.labelFontSize * 1.32);
    ctx.font = `${palette.displayWeight} ${pos.labelFontSize}px ${palette.displayFont}`;
    ctx.fillStyle = palette.textPrimary;
    ctx.textBaseline = "top";
    const labelMaxW = pos.width - padX * 2 - (isCompactVisualCard && pos.badgeLines.length === 0 ? 44 : 0);
    pos.labelLines.forEach((line, i) => {
      ctx.fillText(line, padX, curY + i * labelLH, labelMaxW);
    });
    curY += Math.max(1, pos.labelLines.length) * labelLH + (isCompactVisualCard ? 6 : 10);

    if (pos.detailLines.length > 0) {
      const detailLH = Math.ceil(pos.detailFontSize * 1.3);
      ctx.font = `${palette.bodyWeight} ${pos.detailFontSize}px ${palette.bodyFont}`;
      ctx.fillStyle = palette.textSecondary;
      pos.detailLines.forEach((line, i) => {
        ctx.fillText(line, padX, curY + i * detailLH, pos.width - padX * 2);
      });
    }
    return;
  }

  // Only draw a left accent rail when glow > 0 (midnight/ember); editorial themes stay clean per anti-slop restraint
  if (palette.glow > 0) {
    const barGrad = ctx.createLinearGradient(0, 10, 0, pos.height - 10);
    barGrad.addColorStop(0, accentColor);
    barGrad.addColorStop(1, palette.accentSecondary);
    roundedRectPath(ctx, 0, 10, 6, Math.max(16, pos.height - 20), Math.min(3, cardRadius));
    ctx.fillStyle = barGrad;
    ctx.fill();
  } else if (isActive) {
    const barInset = Math.min(14, Math.max(4, cardRadius));
    roundedRectPath(ctx, barInset, 0, Math.max(24, pos.width - barInset * 2), 4, Math.min(2, cardRadius));
    ctx.fillStyle = accentColor;
    ctx.fill();
  }

  let badgeOffset = 0;
  if (pos.badgeLines.length > 0) {
    const labelStr = template === "recap_ladder" ? `#${index + 1} · ${pos.badgeLines[0]}` : pos.badgeLines[0];
    const badgeW = Math.min(240, labelStr.length * 11.2 + 28);
    const filled = isActive || solidChip;
    roundedRectPath(ctx, padX, padY, badgeW, 30, Math.min(7, cardRadius));
    ctx.fillStyle = filled ? accentColor : palette.surfaceActive;
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `${palette.kickerWeight} ${pos.badgeFontSize}px ${palette.bodyFont}`;
    ctx.fillStyle = isActive ? palette.badgeText : solidChip ? palette.chipInk : accentColor;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(labelStr, padX + badgeW / 2, padY + 15, badgeW - 12);
    ctx.textAlign = "left";
    badgeOffset = badgeW + 14;
  }

  const labelLH = Math.ceil(pos.labelFontSize * 1.32);
  ctx.font = `${palette.displayWeight} ${pos.labelFontSize}px ${palette.displayFont}`;
  ctx.fillStyle = palette.textPrimary;
  ctx.textBaseline = "top";
  const labelW = Math.max(140, pos.width - padX * 2 - badgeOffset - 44);
  pos.labelLines.forEach((line, i) => {
    ctx.fillText(line, padX + badgeOffset, padY + i * labelLH, labelW);
  });

  if (pos.detailLines.length > 0) {
    const labelH = Math.max(1, pos.labelLines.length) * labelLH;
    const detailLH = Math.ceil(pos.detailFontSize * 1.3);
    ctx.font = `${palette.bodyWeight} ${pos.detailFontSize}px ${palette.bodyFont}`;
    ctx.fillStyle = palette.textSecondary;
    pos.detailLines.forEach((line, i) => {
      ctx.fillText(line, padX, padY + labelH + 8 + i * detailLH, pos.width - padX * 2);
    });
  }
}

function drawCardFast(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  pos: PositionedItem,
  index: number,
  vis: { opacity: number; slideY: number; revealProgress: number; isActive: boolean },
  accentColor: string,
  timeMs: number,
  palette: MotionPalette,
  template: SceneTemplate,
  isColumnCard: boolean,
  isCompactVisualCard = false
): void {
  const x = pos.x;
  const y = pos.y + vis.slideY;

  ctx.save();
  ctx.globalAlpha = vis.opacity;

  // Brutalist offset hard shadow or breathing outer glow halo (when glow > 0)
  if (palette.hardShadow) {
    ctx.save();
    roundedRectPath(ctx, x + 5, y + 5, pos.width, pos.height, palette.radius);
    ctx.fillStyle = palette.border;
    ctx.fill();
    ctx.restore();
  } else if (vis.isActive && palette.glow > 0) {
    const pulse = 0.5 + 0.5 * Math.sin((timeMs / 1000) * 4.5);
    ctx.save();
    roundedRectPath(ctx, x - 2, y - 2, pos.width + 4, pos.height + 4, palette.radius + 2);
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = vis.opacity * (0.16 + pulse * 0.14) * Math.min(1, palette.glow);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }

  const cacheKey = `${sceneId}:${pos.item.id}:${pos.width}x${pos.height}:${palette.name}:${palette.surface}:${palette.border}:${palette.chipStyle}:${palette.strokeWidth}:${palette.displayFont}:${template}:${isColumnCard ? "c" : isCompactVisualCard ? "v" : "r"}:${vis.isActive ? 1 : 0}:${accentColor}:${pos.item.stat ?? ""}:${pos.item.badge ?? ""}:${pos.item.label}:${pos.item.detail}`;
  let sprite = cardSpriteCache.get(cacheKey);
  if (!sprite) {
    const off = createOffscreenCanvas(ctx, Math.ceil(pos.width), Math.ceil(pos.height));
    if (off) {
      const octx = off.getContext("2d");
      if (octx) {
        renderCardInteriorToCanvas(
          octx,
          pos,
          index,
          vis.isActive,
          accentColor,
          palette,
          template,
          isColumnCard,
          isCompactVisualCard
        );
        if (cardSpriteCache.size > 400) cardSpriteCache.clear();
        cardSpriteCache.set(cacheKey, off);
        sprite = off;
      }
    }
  }

  if (sprite) {
    ctx.drawImage(sprite, x, y);
  } else {
    ctx.save();
    ctx.translate(x, y);
    renderCardInteriorToCanvas(
      ctx,
      pos,
      index,
      vis.isActive,
      accentColor,
      palette,
      template,
      isColumnCard,
      isCompactVisualCard
    );
    ctx.restore();
  }

  // Animated semantic vector icon chip in top-right corner
  const cx = x + pos.width - (isColumnCard || isCompactVisualCard ? 24 : 26);
  const cy = y + (isCompactVisualCard ? 27 : 30);
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.fillStyle = vis.isActive ? accentColor : palette.surfaceActive;
  ctx.globalAlpha = vis.opacity * (vis.isActive ? 0.22 : 0.85);
  ctx.fill();
  ctx.strokeStyle = vis.isActive ? accentColor : palette.border;
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = vis.opacity * (vis.isActive ? 0.9 : 0.65);
  ctx.stroke();
  ctx.globalAlpha = vis.opacity;
  const iconName = resolveIconName(
    pos.item.icon,
    `${pos.item.badge ?? ""} ${pos.item.label} ${pos.item.detail}`,
    index
  );
  drawVectorIcon(ctx, iconName, cx, cy, 18, accentColor, vis.revealProgress);

  ctx.restore();
}

export interface NativePixelCanvasLike {
  data?: () => Uint8Array;
  getContext: (id: "2d") => CanvasRenderingContext2D;
  toBuffer?: (mime: string) => Uint8Array;
}

/**
 * Extract raw RGBA pixels using native `@napi-rs/canvas` `data()` when available
 * to avoid unmanaged `getImageData()` allocations, falling back to 2D `getImageData`.
 */
export function extractCanvasRgbaBuffer(
  canvasEl: NativePixelCanvasLike,
  width: number,
  height: number
): Uint8Array {
  if (typeof canvasEl.data === "function") {
    return canvasEl.data();
  }
  const img = canvasEl.getContext("2d").getImageData(0, 0, width, height);
  return new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength);
}

/**
 * Pure timestamp-driven Konva motion-graphics renderer shared by live preview & FFmpeg export.
 */
export function renderSceneAtTime(
  stage: Konva.Stage,
  scene: SceneSpec,
  timeMs: number,
  cues: SentenceCue[],
  options?: RenderOptions
): void {
  const width = options?.width ?? THEME.width;
  const height = options?.height ?? THEME.height;
  const showCaptions = options?.showCaptions ?? true;
  const sceneIndex = options?.sceneIndex ?? 0;
  const sceneTotal = options?.sceneTotal ?? 1;
  const lastCueEnd = cues.length > 0 ? cues[cues.length - 1].end_ms : 4000;
  const sceneDurationMs = options?.sceneDurationMs ?? Math.max(4000, lastCueEnd);
  const palette = resolvePalette(
    options?.theme,
    options?.themeOverrides,
    options?.legacyThemeColors,
    { strict: options?.strictTheme, customThemes: options?.customThemes }
  );

  if (stage.width() !== width) stage.width(width);
  if (stage.height() !== height) stage.height(height);

  let layer = stage.findOne<Konva.Layer>("#scene-layer");
  if (!layer) {
    layer = new Konva.Layer({ id: "scene-layer", listening: false });
    stage.add(layer);
  }

  const layout = getCachedLayout(scene, width, height, palette.name, {
    display: palette.displayFont,
    body: palette.bodyFont,
  });
  const introP = progressWindow(timeMs, 0, 520);
  const transitionKind = options?.transition ?? palette.transition;
  const transitionP = progressWindow(timeMs, 0, 450);

  let shape = layer.findOne<Konva.Shape>("#motion-scene");
  if (!shape) {
    shape = new Konva.Shape({ id: "motion-scene", listening: false });
    layer.add(shape);
  }
  shape.sceneFunc((konvaCtx) => {
        const ctx = rawCanvas2d(konvaCtx);

        if (palette.renderStyle === "story") {
          const rawCaption = showCaptions ? activeCueText(timeMs, cues) : null;
          const cap = rawCaption
            ? computeCaptionLayout(
                rawCaption,
                width,
                height,
                palette,
                ctx as unknown as TextMeasureContext
              )
            : null;
          renderStickmanStoryScene(ctx, scene, timeMs, cues, palette, {
            width,
            height,
            sceneIndex,
            sceneTotal,
            sceneDurationMs,
            caption: cap,
          });
          return;
        }

        // 1. Continuous ambient backdrop + top global progress bar
        drawMotionBackdrop(ctx, width, height, timeMs, palette);
        drawGlobalProgressBar(ctx, width, sceneIndex, sceneTotal, timeMs, sceneDurationMs, palette);

        ctx.save();
        applySceneTransition(ctx, transitionKind, transitionP, width, height);

        // Header divider line
        ctx.save();
        const divGrad = ctx.createLinearGradient(THEME.safeMargin, 0, width - THEME.safeMargin, 0);
        divGrad.addColorStop(0, palette.headerRule);
        divGrad.addColorStop(0.5, palette.accentSecondary);
        divGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = divGrad;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(THEME.safeMargin, layout.headerBottom);
        ctx.lineTo(THEME.safeMargin + (width - THEME.safeMargin * 2) * easeOutCubic(introP), layout.headerBottom);
        ctx.stroke();
        ctx.restore();

        // 2. Clean top-right kicker pill
        const sceneTag = sceneTotal > 1 ? `SCENE ${sceneIndex + 1}/${sceneTotal} · ` : "";
        const kickerText = `${sceneTag}${templateDisplayName(scene.template)}`;
        ctx.save();
        const kx = width - THEME.safeMargin - 216;
        roundedRectPath(ctx, kx, 34, 216, 34, Math.min(8, palette.radius));
        ctx.fillStyle = palette.surface;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = palette.strokeWidth;
        ctx.stroke();
        ctx.font = `${palette.kickerWeight} ${THEME.badgeFontSize - 2}px ${palette.bodyFont}`;
        ctx.fillStyle = palette.headerKicker;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(kickerText, kx + 108, 51, 200);
        ctx.restore();

        // 3. Kinetic headline & clean subtitle
        const titleLH = Math.ceil(THEME.titleFontSize * 1.25);
        layout.titleLines.forEach((line, idx) => {
          ctx.save();
          if (palette.glow > 0 && palette.headerGlow > 0) {
            ctx.shadowColor = palette.accentPrimary;
            ctx.shadowBlur = 10 * palette.glow * palette.headerGlow;
          }
          drawKineticMaskText(
            ctx,
            line,
            THEME.safeMargin,
            34 + idx * titleLH,
            `${palette.displayWeight} ${THEME.titleFontSize}px ${palette.displayFont}`,
            palette.textPrimary,
            timeMs / 1000,
            { start: idx * 0.08, stagger: 0.045, dur: 0.4 }
          );
          ctx.restore();
        });

        const cleanSub =
          scene.subtitle && !scene.subtitle.startsWith("Verified note ") ? scene.subtitle : "";
        if (cleanSub && layout.subtitleLines.length > 0) {
          const titleH = Math.max(1, layout.titleLines.length) * Math.ceil(THEME.titleFontSize * 1.32);
          const subLH = Math.ceil(THEME.subtitleFontSize * 1.3);
          ctx.save();
          ctx.globalAlpha = easeOutCubic(introP);
          ctx.font = `${palette.bodyWeight} ${THEME.subtitleFontSize}px ${palette.bodyFont}`;
          ctx.fillStyle = palette.textMuted;
          ctx.textBaseline = "top";
          layout.subtitleLines.forEach((line, i) => {
            ctx.fillText(line, THEME.safeMargin, 34 + titleH + 4 + i * subLH, width - THEME.safeMargin * 2);
          });
          ctx.restore();
        }

        // 4. Visual stage (kinetic_title, diagram, chart, metaphor, svg_sketch) + cards
        if (layout.visualBox && scene.visual) {
          renderSceneVisual(
            ctx,
            scene.visual,
            layout.visualBox,
            timeMs,
            cues,
            palette,
            sceneDurationMs
          );
          layout.positionedItems.forEach((pos, idx) => {
            const vis = itemVisibility(
              idx,
              layout.positionedItems.length,
              pos.item.cue_index,
              timeMs,
              cues
            );
            const accent = idx % 2 === 0 ? palette.accentPrimary : palette.accentSecondary;
            drawCardFast(
              ctx,
              scene.scene_id,
              pos,
              idx,
              vis,
              vis.isActive ? palette.accentWarm : accent,
              timeMs,
              palette,
              scene.template,
              false,
              true
            );
            if (vis.isActive) {
              drawHighlightBox(
                ctx,
                pos.x - 1,
                pos.y + vis.slideY - 1,
                pos.width + 2,
                pos.height + 2,
                palette.accentWarm,
                vis.revealProgress,
                0.7,
                palette.radius
              );
            }
          });
        } else if (scene.template === "concept_reveal" || scene.template === "recap_ladder") {
          if (scene.template === "recap_ladder" && layout.positionedItems.length > 1) {
            for (let idx = 0; idx < layout.positionedItems.length - 1; idx++) {
              const curr = layout.positionedItems[idx];
              const next = layout.positionedItems[idx + 1];
              const nextVis = itemVisibility(idx + 1, layout.positionedItems.length, next.item.cue_index, timeMs, cues);
              drawConnector(
                ctx,
                curr.x + 14,
                curr.y + curr.height + 2,
                next.x + 14,
                next.y - 2,
                nextVis.revealProgress,
                timeMs,
                palette.accentWarm,
                palette.accentPrimary
              );
            }
          }
          layout.positionedItems.forEach((pos, idx) => {
            const vis = itemVisibility(idx, layout.positionedItems.length, pos.item.cue_index, timeMs, cues);
            const accent =
              scene.template === "recap_ladder"
                ? idx % 2 === 0 ? palette.accentWarm : palette.accentPrimary
                : vis.isActive ? palette.accentPrimary : palette.accentSecondary;
            drawCardFast(ctx, scene.scene_id, pos, idx, vis, accent, timeMs, palette, scene.template, false);
          });
        } else if (scene.template === "comparison_grid") {
          if (layout.positionedItems.length === 2 && width - THEME.safeMargin * 2 >= 820) {
            const left = layout.positionedItems[0];
            const right = layout.positionedItems[1];
            const midX = (left.x + left.width + right.x) / 2;
            const topY = Math.min(left.y, right.y) + 12;
            const botY = Math.max(left.y + left.height, right.y + right.height) - 12;
            ctx.save();
            ctx.strokeStyle = palette.border;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([6, 6]);
            ctx.globalAlpha = 0.65 * easeOutCubic(introP);
            ctx.beginPath();
            ctx.moveTo(midX, topY);
            ctx.lineTo(midX, botY);
            ctx.stroke();
            ctx.restore();
            drawChipLabel(
              ctx,
              "VS",
              midX,
              (topY + botY) / 2,
              palette.accentWarm,
              palette.surfaceActive,
              easeOutCubic(introP),
              18,
              palette.bodyFont,
              Math.min(10, palette.radius),
              palette.chipStyle === "solid",
              palette.chipInk
            );
          }
          layout.positionedItems.forEach((pos, idx) => {
            const vis = itemVisibility(idx, layout.positionedItems.length, pos.item.cue_index, timeMs, cues);
            const colAccent = idx % 2 === 0 ? palette.accentPrimary : palette.accentSecondary;
            drawCardFast(ctx, scene.scene_id, pos, idx, vis, colAccent, timeMs, palette, scene.template, true);
          });
        } else if (scene.template === "process_diagram") {
          for (let idx = 0; idx < layout.positionedItems.length - 1; idx++) {
            const pos = layout.positionedItems[idx];
            const next = layout.positionedItems[idx + 1];
            const vis = itemVisibility(idx + 1, layout.positionedItems.length, next.item.cue_index, timeMs, cues);
            const midY = pos.y + Math.floor(pos.height / 2);
            drawConnector(
              ctx,
              pos.x + pos.width + 4,
              midY,
              next.x - 4,
              midY,
              vis.revealProgress,
              timeMs,
              palette.accentPrimary,
              palette.accentWarm
            );
          }
          layout.positionedItems.forEach((pos, idx) => {
            const vis = itemVisibility(idx, layout.positionedItems.length, pos.item.cue_index, timeMs, cues);
            drawCardFast(ctx, scene.scene_id, pos, idx, vis, palette.accentPrimary, timeMs, palette, scene.template, true);
          });
        } else {
          // timeline: vertical left-spine in portrait, horizontal top-spine in landscape
          const innerW = width - THEME.safeMargin * 2;
          if (innerW < 820 && layout.positionedItems.length > 0) {
            const spineX = THEME.safeMargin + 16;
            const firstPos = layout.positionedItems[0];
            const lastPos = layout.positionedItems[layout.positionedItems.length - 1];
            const topY = firstPos.y + 18;
            const botY = lastPos.y + Math.min(lastPos.height - 18, 42);
            drawConnector(
              ctx,
              spineX,
              topY,
              spineX,
              Math.max(topY + 24, botY),
              introP,
              timeMs,
              palette.accentSecondary,
              palette.accentWarm
            );

            layout.positionedItems.forEach((pos, idx) => {
              const vis = itemVisibility(idx, layout.positionedItems.length, pos.item.cue_index, timeMs, cues);
              const nodeY = pos.y + 28 + vis.slideY;

              ctx.save();
              if (vis.isActive && palette.glow > 0) {
                const haloR = 13 + 3.5 * Math.sin((timeMs / 1000) * 5);
                ctx.globalAlpha = 0.28 * Math.min(1, palette.glow);
                ctx.fillStyle = palette.accentWarm;
                ctx.beginPath();
                ctx.arc(spineX, nodeY, haloR, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.globalAlpha = Math.max(0.4, vis.opacity);
              ctx.fillStyle = vis.isActive ? palette.accentWarm : palette.accentPrimary;
              ctx.beginPath();
              ctx.arc(spineX, nodeY, vis.isActive ? 9 : 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = palette.bgStart;
              ctx.lineWidth = 2;
              ctx.stroke();

              ctx.globalAlpha = Math.max(0.25, vis.opacity);
              ctx.strokeStyle = vis.isActive ? palette.accentWarm : palette.border;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(spineX + 9, nodeY);
              ctx.lineTo(pos.x, nodeY);
              ctx.stroke();
              ctx.restore();

              drawCardFast(ctx, scene.scene_id, pos, idx, vis, palette.accentWarm, timeMs, palette, scene.template, false);
            });
          } else {
            const spineY = layout.contentTop + 56;
            drawConnector(
              ctx,
              THEME.safeMargin,
              spineY,
              width - THEME.safeMargin,
              spineY,
              introP,
              timeMs,
              palette.accentSecondary,
              palette.accentWarm
            );

            layout.positionedItems.forEach((pos, idx) => {
              const vis = itemVisibility(idx, layout.positionedItems.length, pos.item.cue_index, timeMs, cues);
              const centerX = pos.x + Math.floor(pos.width / 2);

              ctx.save();
              if (vis.isActive && palette.glow > 0) {
                const haloR = 14 + 4 * Math.sin((timeMs / 1000) * 5);
                ctx.globalAlpha = 0.28 * Math.min(1, palette.glow);
                ctx.fillStyle = palette.accentWarm;
                ctx.beginPath();
                ctx.arc(centerX, spineY, haloR, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.globalAlpha = Math.max(0.4, vis.opacity);
              ctx.fillStyle = vis.isActive ? palette.accentWarm : palette.accentPrimary;
              ctx.beginPath();
              ctx.arc(centerX, spineY, vis.isActive ? 10 : 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = palette.bgStart;
              ctx.lineWidth = 2;
              ctx.stroke();

              ctx.globalAlpha = Math.max(0.25, vis.opacity);
              ctx.strokeStyle = vis.isActive ? palette.accentWarm : palette.border;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(centerX, spineY + 10);
              ctx.lineTo(centerX, pos.y + vis.slideY);
              ctx.stroke();

              if (pos.item.badge) {
                ctx.globalAlpha = Math.max(0.35, vis.opacity);
                ctx.font = `${palette.displayWeight} ${THEME.labelFontSize}px ${palette.displayFont}`;
                ctx.fillStyle = vis.isActive ? palette.accentWarm : palette.accentPrimary;
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillText(pos.item.badge, centerX, spineY - 38, pos.width);
              }
              ctx.restore();

              drawCardFast(ctx, scene.scene_id, pos, idx, vis, palette.accentWarm, timeMs, palette, scene.template, true);
            });
          }
        }

        ctx.restore();

        // 5. Bottom-anchored legible caption box (>= 5% frame height; clamped to reserved caption zone)
        if (showCaptions) {
          const caption = activeCueText(timeMs, cues);
          if (caption) {
            const cap = computeCaptionLayout(
              caption,
              width,
              height,
              palette,
              ctx as unknown as TextMeasureContext
            );
            const maxTextW = Math.max(200, cap.boxWidth - 48);

            ctx.save();
            roundedRectPath(
              ctx,
              cap.boxX,
              cap.boxY,
              cap.boxWidth,
              cap.boxHeight,
              Math.min(palette.captionRadius, cap.boxHeight / 2)
            );
            ctx.fillStyle = palette.captionBg;
            ctx.fill();
            ctx.strokeStyle = palette.captionBorder;
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.font = `${palette.captionWeight} ${cap.fontSize}px ${palette.bodyFont}`;
            ctx.fillStyle = palette.captionInk;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            cap.lines.forEach((ln, idx) => {
              ctx.fillText(ln, width / 2, cap.boxY + cap.padY + cap.lineHeight * (idx + 0.5), maxTextW);
            });
            ctx.restore();
          }
        }
      });

  layer.draw();
}
