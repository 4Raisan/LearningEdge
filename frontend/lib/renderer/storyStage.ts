import { drawWrappedCenteredText } from "./motionVisuals";
import {
  drawPixelDitherWipe,
  drawPixelSparks,
  drawPixelSpeechBurst,
  drawPixelTorchEmbers,
} from "./pixelfx";
import {
  computeGrammarBlocking,
  computeGrammarCamera,
  createSeededRng,
  getStyleGrammar,
  quantizeTimeForGrammar,
  type ComputedGrammarBlocking,
  type StyleGrammarSpec,
} from "./styleGrammar";
import type { SceneSpec, SentenceCue, StoryActor } from "./types";
import { withAlpha } from "./theme";
import {
  clamp01,
  createOffscreenCanvas,
  drawMotionBackdrop,
  easeOutBack,
  easeOutCubic,
  roundedRectPath,
  seg,
  type MotionPalette,
} from "./visualKit";

export interface StoryCaptionLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  boxWidth: number;
  boxHeight: number;
  boxX: number;
  boxY: number;
  padY: number;
  truncated: boolean;
}

export interface StoryPuppetOptions {
  x: number;
  footY: number;
  scale?: number;
  limbColor?: string;
  headFill?: string;
  limbWidth?: number;
  handStyle?: "round" | "white_glove" | "none";
  facing?: 1 | -1;
  walkPhase?: number | null;
  blink?: boolean;
  dotEyes?: boolean;
  hairTufts?: boolean;
  headbandColor?: string | null;
  mouthState?: "calm" | "smile" | "talk" | "surprised";
  eyebrowMood?: "neutral" | "raised" | "focused";
  tunicColor?: string | null;
  crownColor?: string | null;
  beardColor?: string | null;
  rightTarget?: { x: number; y: number } | null;
  leftTarget?: { x: number; y: number } | null;
}

export type StorySettingKind = "desk" | "cloud_vault" | "agora" | "street" | "bridge";
export type StoryActionKind =
  | "save_local_revision"
  | "branch_experiment"
  | "push_to_cloud"
  | "review_and_merge"
  | "compare_tools"
  | "hand_off"
  | "inspect_artifact";
export type StoryCameraKind = "wide" | "medium" | "closeup" | "pan_right" | "push_in";

export interface ResolvedStoryBeat {
  cueIndex: number;
  speaking: boolean;
  progress: number;
  setting: StorySettingKind;
  action: StoryActionKind;
  prop: string;
  cause: string;
  effect: string;
  camera: StoryCameraKind;
  actors: StoryActor[];
  plateImagePath?: string | null;
  speaker?: string | null;
}

const plateImageCache = new Map<string, { status: "loading" | "ready" | "error"; img?: HTMLImageElement }>();

function getLoadedPlateImage(path?: string | null): HTMLImageElement | null {
  if (!path || typeof Image === "undefined") return null;
  const cached = plateImageCache.get(path);
  if (cached?.status === "ready" && cached.img && cached.img.complete && cached.img.naturalWidth > 0) {
    return cached.img;
  }
  if (!cached) {
    const img = new Image();
    plateImageCache.set(path, { status: "loading", img });
    img.onload = () => {
      plateImageCache.set(path, { status: "ready", img });
    };
    img.onerror = () => {
      plateImageCache.set(path, { status: "error" });
    };
    img.src = path;
  }
  return null;
}

/**
 * Computes anatomical elbow bend direction for `twoBoneIK`:
 * - Reaching mostly horizontally: elbows drop downward (natural gravity).
 * - Hanging mostly vertically: elbows bow outward away from the torso.
 */
export function computeArmElbowBendDir(dx: number, dy: number, isRight: boolean): 1 | -1 {
  if (Math.abs(dx) > Math.abs(dy) * 0.6) {
    return dx >= 0 ? 1 : -1;
  }
  return isRight ? -1 : 1;
}

/**
 * Exact 2-bone analytical Inverse Kinematics adapted from
 * kaomei/stickman-video-director (MIT) so limbs smoothly articulate without detaching.
 */
export function twoBoneIK(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendDir = 1,
): { rootX: number; rootY: number; midX: number; midY: number; endX: number; endY: number; foreAngle: number } {
  let dx = targetX - rootX;
  let dy = targetY - rootY;
  let dist = Math.hypot(dx, dy);
  const minR = Math.abs(len1 - len2) + 2;
  const maxR = Math.max(minR + 2, len1 + len2 - 2);
  if (dist < 1e-4) {
    dx = 1;
    dy = 0;
    dist = minR;
  }
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
    dist = maxR;
  } else if (dist < minR) {
    dx = (dx / dist) * minR;
    dy = (dy / dist) * minR;
    dist = minR;
  }
  const ux = dx / dist;
  const uy = dy / dist;
  const along = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, len1 * len1 - along * along));
  const midX = rootX + along * ux - bendDir * h * uy;
  const midY = rootY + along * uy + bendDir * h * ux;
  const endX = rootX + dx;
  const endY = rootY + dy;
  const foreAngle = Math.atan2(endY - midY, endX - midX);
  return { rootX, rootY, midX, midY, endX, endY, foreAngle };
}

/**
 * Draws an articulated 2-bone IK story character with optional style wardrobe
 * (B1 hair tufts, B4 white cartoon gloves, B8 Greek chiton tunic & laurel crown).
 */
export function drawStoryPuppet(ctx: CanvasRenderingContext2D, opts: StoryPuppetOptions): void {
  const s = opts.scale ?? 1;
  const x = opts.x;
  const footY = opts.footY;
  const facing = opts.facing ?? 1;
  const limbColor = opts.limbColor ?? "#171615";
  const headFill = opts.headFill ?? "#FDFBF7";
  const lw = (opts.limbWidth ?? 4.2) * s;
  const hipSpread = 14 * s;
  const legUpper = 44 * s;
  const legLower = 44 * s;
  const armUpper = 42 * s;
  const armLower = 40 * s;
  const headR = 26 * s;

  const walkPhase = opts.walkPhase ?? null;
  const bob = walkPhase !== null ? Math.abs(Math.sin(walkPhase)) * 5 * s : 0;
  const baseHipY = footY - (legUpper + legLower) + 4 * s - bob;
  const shoulderY = baseHipY - 72 * s;
  const headX = x + facing * 2 * s;
  const headY = shoulderY - headR - 14 * s;

  // Ground contact shadow
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x, footY + 3 * s, 32 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Legs (2-bone IK)
  for (const side of [-1, 1] as const) {
    const hx = x + side * hipSpread;
    let fx = x + side * (hipSpread + 3 * s);
    let fy = footY;
    if (walkPhase !== null) {
      const ph = walkPhase + (side === 1 ? 0 : Math.PI);
      fx = x + Math.sin(ph) * 24 * s;
      fy = footY - Math.max(0, -Math.cos(ph)) * 12 * s;
    }
    const leg = twoBoneIK(hx, baseHipY, fx, fy, legUpper, legLower, -facing);
    ctx.save();
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(leg.rootX, leg.rootY);
    ctx.lineTo(leg.midX, leg.midY);
    ctx.lineTo(leg.endX, leg.endY);
    ctx.stroke();

    ctx.fillStyle = limbColor;
    ctx.beginPath();
    ctx.ellipse(leg.endX + facing * 5 * s, leg.endY, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const drawArm = (isRight: boolean) => {
    const sideSign = isRight ? 1 : -1;
    const sx = x + sideSign * 14 * s;
    const sy = shoulderY + 6 * s;
    const fallbackTarget = {
      x: sx + sideSign * 22 * s,
      y: sy + armUpper + armLower - 14 * s,
    };
    const tgt = isRight ? (opts.rightTarget ?? fallbackTarget) : (opts.leftTarget ?? fallbackTarget);
    const bendDir = computeArmElbowBendDir(tgt.x - sx, tgt.y - sy, isRight);
    const ik = twoBoneIK(sx, sy, tgt.x, tgt.y, armUpper, armLower, bendDir);

    ctx.save();
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(ik.rootX, ik.rootY);
    ctx.lineTo(ik.midX, ik.midY);
    ctx.lineTo(ik.endX, ik.endY);
    ctx.stroke();

    if (opts.handStyle === "white_glove") {
      ctx.fillStyle = "#FAF9F6";
      ctx.strokeStyle = limbColor;
      ctx.lineWidth = Math.max(2, lw * 0.55);
      ctx.beginPath();
      ctx.ellipse(ik.endX, ik.endY, 8 * s, 6.5 * s, ik.foreAngle, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (opts.handStyle !== "none") {
      ctx.fillStyle = headFill;
      ctx.strokeStyle = limbColor;
      ctx.lineWidth = Math.max(1.8, lw * 0.5);
      ctx.beginPath();
      ctx.arc(ik.endX, ik.endY, 5.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // 2. Back arm behind torso
  drawArm(facing < 0);

  // 3. Torso (draped tunic or clean stickman spine)
  ctx.save();
  if (opts.tunicColor) {
    ctx.fillStyle = opts.tunicColor;
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = Math.max(2, lw * 0.6);
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, shoulderY);
    ctx.lineTo(x + 16 * s, shoulderY);
    ctx.lineTo(x + 24 * s, baseHipY + 26 * s);
    ctx.lineTo(x - 24 * s, baseHipY + 26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = opts.crownColor ?? "#D4A442";
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x - 14 * s, shoulderY + 4 * s);
    ctx.lineTo(x + 18 * s, baseHipY + 12 * s);
    ctx.stroke();
    ctx.fillStyle = opts.crownColor ?? "#E7BA52";
    ctx.beginPath();
    ctx.arc(x + facing * 10 * s, shoulderY + 6 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseHipY);
    ctx.lineTo(x, shoulderY - 4 * s);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Head + expression
  ctx.save();
  ctx.translate(headX, headY);
  ctx.fillStyle = headFill;
  ctx.strokeStyle = limbColor;
  ctx.lineWidth = Math.max(2.2, lw * 0.65);
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (opts.hairTufts) {
    ctx.lineWidth = Math.max(2, lw * 0.55);
    ctx.beginPath();
    ctx.moveTo(-4 * s, -headR);
    ctx.quadraticCurveTo(-8 * s, -headR - 11 * s, 2 * s, -headR - 8 * s);
    ctx.moveTo(2 * s, -headR);
    ctx.quadraticCurveTo(8 * s, -headR - 10 * s, 12 * s, -headR - 4 * s);
    ctx.stroke();
  }

  if (opts.headbandColor) {
    ctx.strokeStyle = opts.headbandColor;
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.arc(0, 0, headR * 0.92, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  if (opts.beardColor) {
    ctx.fillStyle = opts.beardColor;
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = Math.max(1.5, lw * 0.45);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.78, 4 * s);
    ctx.quadraticCurveTo(0, headR * 1.48, headR * 0.78, 4 * s);
    ctx.quadraticCurveTo(0, headR * 0.85, -headR * 0.78, 4 * s);
    ctx.fill();
    ctx.stroke();
  }

  if (opts.crownColor) {
    ctx.fillStyle = opts.crownColor;
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = Math.max(1.5, lw * 0.45);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.72, -headR * 0.72);
    ctx.lineTo(-headR * 0.85, -headR * 1.28);
    ctx.lineTo(-headR * 0.35, -headR * 0.98);
    ctx.lineTo(0, -headR * 1.38);
    ctx.lineTo(headR * 0.35, -headR * 0.98);
    ctx.lineTo(headR * 0.85, -headR * 1.28);
    ctx.lineTo(headR * 0.72, -headR * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const ex = facing * 5 * s;
  ctx.fillStyle = limbColor;
  ctx.strokeStyle = limbColor;
  if (opts.blink) {
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(ex - 9 * s, -3 * s);
    ctx.lineTo(ex - 3 * s, -3 * s);
    ctx.moveTo(ex + 3 * s, -3 * s);
    ctx.lineTo(ex + 9 * s, -3 * s);
    ctx.stroke();
  } else if (opts.dotEyes) {
    ctx.beginPath();
    ctx.arc(ex - 6 * s, -4 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.arc(ex + 6 * s, -4 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(ex - 6 * s, -4 * s, 2.5 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(ex + 6 * s, -4 * s, 2.5 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.eyebrowMood === "raised") {
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(ex - 10 * s, -12 * s);
    ctx.quadraticCurveTo(ex - 6 * s, -15 * s, ex - 2 * s, -11 * s);
    ctx.moveTo(ex + 2 * s, -11 * s);
    ctx.quadraticCurveTo(ex + 6 * s, -15 * s, ex + 10 * s, -12 * s);
    ctx.stroke();
  } else if (opts.eyebrowMood === "focused") {
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(ex - 10 * s, -12 * s);
    ctx.lineTo(ex - 2 * s, -9 * s);
    ctx.moveTo(ex + 10 * s, -12 * s);
    ctx.lineTo(ex + 2 * s, -9 * s);
    ctx.stroke();
  }

  ctx.lineWidth = 2.1 * s;
  ctx.lineCap = "round";
  if (opts.mouthState === "talk") {
    ctx.beginPath();
    ctx.ellipse(ex + facing * 1 * s, 8 * s, 4.2 * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.mouthState === "surprised") {
    ctx.beginPath();
    ctx.arc(ex, 8 * s, 4.8 * s, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.mouthState === "smile") {
    ctx.beginPath();
    ctx.arc(ex, 5 * s, 7 * s, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(ex - 5 * s, 8 * s);
    ctx.lineTo(ex + 5 * s, 8 * s);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Front arm
  drawArm(facing >= 0);
}

function activeBeatTiming(
  scene: SceneSpec,
  timeMs: number,
  cues: SentenceCue[],
  sceneDurationMs: number,
): { cueIndex: number; speaking: boolean; progress: number } {
  if (cues.length > 0) {
    for (let i = 0; i < cues.length; i++) {
      const c = cues[i];
      if (timeMs >= c.start_ms && timeMs <= c.end_ms) {
        return {
          cueIndex: c.sentence_index,
          speaking: true,
          progress: clamp01((timeMs - c.start_ms) / Math.max(250, c.end_ms - c.start_ms)),
        };
      }
    }
    let last = cues[0];
    for (const c of cues) {
      if (timeMs >= c.start_ms) last = c;
    }
    return { cueIndex: last.sentence_index, speaking: false, progress: 1 };
  }
  const n = Math.max(1, scene.story?.beats?.length ?? 0, scene.narration_sentences.length, scene.items.length);
  const perBeat = sceneDurationMs / n;
  const idx = Math.min(n - 1, Math.floor(timeMs / Math.max(1, perBeat)));
  return {
    cueIndex: idx,
    speaking: (timeMs % Math.max(1, perBeat)) < perBeat * 0.85,
    progress: clamp01((timeMs - idx * perBeat) / Math.max(250, perBeat)),
  };
}

function normalizeSetting(raw?: string | null): StorySettingKind {
  switch ((raw ?? "").toLowerCase()) {
    case "cloud_vault":
    case "cloud":
    case "olympus":
      return "cloud_vault";
    case "agora":
    case "hall":
    case "review":
      return "agora";
    case "street":
    case "city":
      return "street";
    case "bridge":
    case "chasm":
      return "bridge";
    default:
      return "desk";
  }
}

function normalizeAction(raw?: string | null): StoryActionKind {
  switch ((raw ?? "").toLowerCase()) {
    case "branch_experiment":
    case "branch":
      return "branch_experiment";
    case "push_to_cloud":
    case "push":
    case "upload":
      return "push_to_cloud";
    case "review_and_merge":
    case "review":
    case "merge":
      return "review_and_merge";
    case "compare_tools":
    case "compare":
      return "compare_tools";
    case "hand_off":
      return "hand_off";
    case "inspect_artifact":
      return "inspect_artifact";
    default:
      return "save_local_revision";
  }
}

function normalizeCamera(raw?: string | null): StoryCameraKind {
  switch ((raw ?? "").toLowerCase()) {
    case "medium":
      return "medium";
    case "closeup":
      return "closeup";
    case "pan_right":
      return "pan_right";
    case "push_in":
      return "push_in";
    default:
      return "wide";
  }
}

function defaultActorsForAction(action: StoryActionKind): StoryActor[] {
  switch (action) {
    case "save_local_revision":
    case "branch_experiment":
      return [{ id: "kai", name: "Kai", role: "builder", pose: "work", x_slot: 0.25, facing: 1 }];
    case "push_to_cloud":
      return [
        { id: "kai", name: "Kai", role: "builder", pose: "reach", x_slot: 0.22, facing: 1 },
        { id: "mira", name: "Mira", role: "reviewer", pose: "cheer", x_slot: 0.78, facing: -1 },
      ];
    case "review_and_merge":
    case "compare_tools":
    case "hand_off":
      return [
        { id: "kai", name: "Kai", role: "builder", pose: "present", x_slot: 0.23, facing: 1 },
        { id: "mira", name: "Mira", role: "reviewer", pose: "point", x_slot: 0.77, facing: -1 },
      ];
    default:
      return [
        { id: "kai", name: "Kai", role: "builder", pose: "walk", x_slot: 0.28, facing: 1 },
        { id: "mira", name: "Mira", role: "reviewer", pose: "think", x_slot: 0.74, facing: -1 },
      ];
  }
}

function inferBeatFromText(text: string, idx: number, styleId: string): Omit<ResolvedStoryBeat, "cueIndex" | "speaking" | "progress"> {
  const lower = text.toLowerCase();
  if (!lower.includes("offline") && /(github|cloud|push|upload|share|internet|host)/.test(lower)) {
    return {
      setting: "cloud_vault",
      action: "push_to_cloud",
      prop: "cloud_vault",
      cause: "Kai pushes commits up",
      effect: "Cloud vault mirrors history",
      camera: "pan_right",
      actors: defaultActorsForAction("push_to_cloud"),
    };
  }
  if (/(review|team|collaborat|pull|merge|gui)/.test(lower)) {
    return {
      setting: "agora",
      action: "review_and_merge",
      prop: "review_scroll",
      cause: "Mira checks the changes",
      effect: "Approved & merged cleanly",
      camera: "medium",
      actors: defaultActorsForAction("review_and_merge"),
    };
  }
  if (/(branch|revert|separate|experiment|isolated)/.test(lower)) {
    return {
      setting: "bridge",
      action: "branch_experiment",
      prop: "branch_fork",
      cause: "Splits an experimental path",
      effect: "Main track stays safe",
      camera: "wide",
      actors: defaultActorsForAction("branch_experiment"),
    };
  }
  if (/(owner|linux|microsoft|open[- ]source|free|tier|vs)/.test(lower)) {
    return {
      setting: "agora",
      action: "compare_tools",
      prop: "scale_balance",
      cause: "Local engine vs cloud host",
      effect: "Two roles balance workflow",
      camera: "wide",
      actors: defaultActorsForAction("compare_tools"),
    };
  }
  if (/(offline|local|commit|snapshot|history|save|revision)/.test(lower)) {
    return {
      setting: styleId === "pixel-theater" ? "street" : "desk",
      action: "save_local_revision",
      prop: "commit_ledger",
      cause: "Kai saves edits offline",
      effect: "Local history locks v1->v3",
      camera: "medium",
      actors: defaultActorsForAction("save_local_revision"),
    };
  }
  const cycle: StoryActionKind[] = ["save_local_revision", "push_to_cloud", "review_and_merge"];
  const action = cycle[idx % cycle.length];
  const setting: StorySettingKind =
    action === "save_local_revision" ? "desk" : action === "push_to_cloud" ? "cloud_vault" : "agora";
  return {
    setting,
    action,
    prop: action === "push_to_cloud" ? "cloud_vault" : action === "review_and_merge" ? "review_scroll" : "commit_ledger",
    cause: idx === 0 ? "Kai starts local draft" : idx === 1 ? "Shares work upward" : "Mira inspects result",
    effect: idx === 0 ? "Saved checkpoint ready" : idx === 1 ? "Synced for team" : "Verified & accepted",
    camera: idx === 1 ? "pan_right" : "medium",
    actors: defaultActorsForAction(action),
  };
}

/**
 * Resolves the active shot-by-shot story beat from `scene.story.beats` (or falls
 * back to action inference from narration text, never a text slide board).
 */
export function resolveStoryBeat(
  scene: SceneSpec,
  cues: SentenceCue[],
  timeMs: number,
  sceneDurationMs: number,
  styleId: string,
): ResolvedStoryBeat {
  const timing = activeBeatTiming(scene, timeMs, cues, sceneDurationMs);
  const beats = scene.story?.beats ?? [];
  const matched =
    beats.find((b) => b.cue_index === timing.cueIndex) ??
    beats[Math.min(beats.length - 1, timing.cueIndex)] ??
    null;

  const resolvedSpeaker =
    cues.find((c) => c.sentence_index === timing.cueIndex)?.speaker ??
    scene.narration_speakers?.[timing.cueIndex] ??
    matched?.speaker ??
    (timing.cueIndex % 2 === 0 ? "kai" : "mira");

  if (matched) {
    const action = normalizeAction(matched.action);
    return {
      cueIndex: timing.cueIndex,
      speaking: timing.speaking,
      progress: timing.progress,
      setting: normalizeSetting(matched.setting || scene.story?.setting),
      action,
      prop: matched.prop || "commit_ledger",
      cause: matched.cause || "Action in motion",
      effect: matched.effect || "State updated",
      camera: normalizeCamera(matched.camera),
      actors:
        matched.actors && matched.actors.length > 0
          ? matched.actors
          : scene.story?.cast && scene.story.cast.length > 0
            ? scene.story.cast
            : defaultActorsForAction(action),
      plateImagePath: matched.plate_image_path,
      speaker: resolvedSpeaker,
    };
  }

  const cueText =
    cues.find((c) => c.sentence_index === timing.cueIndex)?.text ??
    scene.narration_sentences[timing.cueIndex] ??
    scene.items[timing.cueIndex]?.detail ??
    scene.title;
  const inferred = inferBeatFromText(cueText, timing.cueIndex, styleId);
  return {
    cueIndex: timing.cueIndex,
    speaking: timing.speaking,
    progress: timing.progress,
    ...inferred,
    speaker: resolvedSpeaker,
  };
}

interface StoryPaletteTheme {
  isDark: boolean;
  limb: string;
  kaiHead: string;
  miraHead: string;
  kaiTunic: string | null;
  miraTunic: string | null;
  kaiCrown: string | null;
  miraHeadband: string | null;
  propFill: string;
  propStroke: string;
  accentA: string;
  accentB: string;
  success: string;
  floorColor: string;
  benchColor: string;
}

function styleTheme(id: string, palette: MotionPalette): StoryPaletteTheme {
  switch (id) {
    case "greek-myth":
      return {
        isDark: true,
        limb: "#24140D",
        kaiHead: "#F2C7A2",
        miraHead: "#F7D3B5",
        kaiTunic: "#A3331E",
        miraTunic: "#1F5D63",
        kaiCrown: "#E5B24C",
        miraHeadband: "#E5B24C",
        propFill: "#F6EAD1",
        propStroke: "#9E6E2D",
        accentA: "#D97706",
        accentB: "#38BDF8",
        success: "#15803D",
        floorColor: "#3E261A",
        benchColor: "#78482B",
      };
    case "survival-thriller":
      return {
        isDark: true,
        limb: "#EEF2F6",
        kaiHead: "#FFFFFF",
        miraHead: "#DCE4EF",
        kaiTunic: null,
        miraTunic: null,
        kaiCrown: null,
        miraHeadband: "#EF4444",
        propFill: "#131C2B",
        propStroke: "#EF4444",
        accentA: "#EF4444",
        accentB: "#FBBF24",
        success: "#22C55E",
        floorColor: "#0F172A",
        benchColor: "#1E293B",
      };
    case "retro-tv":
      return {
        isDark: true,
        limb: "#E2E8F0",
        kaiHead: "#FFF7DF",
        miraHead: "#E2F8F5",
        kaiTunic: null,
        miraTunic: null,
        kaiCrown: null,
        miraHeadband: "#38BDF8",
        propFill: "#101E28",
        propStroke: "#5EEAD4",
        accentA: "#5EEAD4",
        accentB: "#F59E0B",
        success: "#34D399",
        floorColor: "#141D26",
        benchColor: "#263442",
      };
    case "avatar-explainer":
      return {
        isDark: false,
        limb: "#171615",
        kaiHead: "#FFE3C4",
        miraHead: "#FDE8D7",
        kaiTunic: "#0F766E",
        miraTunic: "#1D4ED8",
        kaiCrown: null,
        miraHeadband: "#F59E0B",
        propFill: "#FFFFFF",
        propStroke: "#0F766E",
        accentA: "#0F766E",
        accentB: "#2563EB",
        success: "#16A34A",
        floorColor: "#E2E8F0",
        benchColor: "#94A3B8",
      };
    case "colorful-sketch":
      return {
        isDark: false,
        limb: "#241E1A",
        kaiHead: "#FFF6EA",
        miraHead: "#FFF0D6",
        kaiTunic: "#D95D39",
        miraTunic: "#2A7B88",
        kaiCrown: null,
        miraHeadband: "#F59E0B",
        propFill: "#FFFDF7",
        propStroke: "#241E1A",
        accentA: "#D95D39",
        accentB: "#2A7B88",
        success: "#15803D",
        floorColor: "#E4DAC7",
        benchColor: "#B08968",
      };
    case "meme-story":
      return {
        isDark: false,
        limb: "#171319",
        kaiHead: "#FFFFFF",
        miraHead: "#FEF08A",
        kaiTunic: null,
        miraTunic: null,
        kaiCrown: null,
        miraHeadband: "#EC4899",
        propFill: "#FFFFFF",
        propStroke: "#171319",
        accentA: "#EF4444",
        accentB: "#2563EB",
        success: "#16A34A",
        floorColor: "#E2E8F0",
        benchColor: "#CBD5E1",
      };
    case "whiteboard":
      return {
        isDark: false,
        limb: "#111827",
        kaiHead: "#FFFFFF",
        miraHead: "#FFFFFF",
        kaiTunic: null,
        miraTunic: null,
        kaiCrown: null,
        miraHeadband: "#2563EB",
        propFill: "#FFFFFF",
        propStroke: "#111827",
        accentA: "#1D4ED8",
        accentB: "#DC2626",
        success: "#15803D",
        floorColor: "#F3F4F6",
        benchColor: "#E5E7EB",
      };
    default: // minimal-line
      return {
        isDark: palette.mode === "dark",
        limb: palette.mode === "dark" ? "#F1F5F9" : "#171615",
        kaiHead: "#FDFDFC",
        miraHead: "#F4F1EA",
        kaiTunic: null,
        miraTunic: null,
        kaiCrown: null,
        miraHeadband: palette.accentPrimary,
        propFill: palette.surface,
        propStroke: palette.textPrimary,
        accentA: palette.accentPrimary,
        accentB: palette.accentSecondary ?? "#0EA5E9",
        success: "#15803D",
        floorColor: "#EAE3D2",
        benchColor: "#CBBF9E",
      };
  }
}

function drawStoryEnvironment(
  ctx: CanvasRenderingContext2D,
  id: string,
  setting: StorySettingKind,
  action: StoryActionKind,
  width: number,
  height: number,
  timeMs: number,
  palette: MotionPalette,
  st: StoryPaletteTheme,
  grammar: StyleGrammarSpec,
  blocking: ComputedGrammarBlocking,
): void {
  const t = timeMs / 1000;
  const floorY = grammar.blocking.floorYRatio * height;
  const rng = createSeededRng(`${id}:${setting}:${action}`);

  if (grammar.layoutMode === "classical_frieze") {
    const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (setting === "cloud_vault") {
      wallGrad.addColorStop(0, "#101C3B");
      wallGrad.addColorStop(0.45, "#2B416A");
      wallGrad.addColorStop(0.76, "#5C3A28");
      wallGrad.addColorStop(1, "#2A1810");
    } else {
      wallGrad.addColorStop(0, "#24150E");
      wallGrad.addColorStop(0.24, "#5E3121");
      wallGrad.addColorStop(0.76, "#7A452C");
      wallGrad.addColorStop(1, "#2A1810");
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, width, height);

    // Temple frieze + Attic Greek meander border
    ctx.fillStyle = "#3A1F16";
    ctx.fillRect(0, 0, width, 66);
    ctx.strokeStyle = "#C99646";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(0, 55, width, 10);
    for (let x = 8; x < width - 24; x += 40) {
      ctx.strokeRect(x, 57, 22, 5);
    }

    // Elevated stepped marble temple podium
    ctx.fillStyle = "#C7B599";
    ctx.fillRect(width * 0.08, floorY, width * 0.84, 16);
    ctx.fillStyle = "#9D8B70";
    ctx.fillRect(width * 0.05, floorY + 16, width * 0.90, height - floorY - 16);
    ctx.strokeStyle = "#6F583F";
    ctx.lineWidth = 2;
    ctx.strokeRect(width * 0.08, floorY, width * 0.84, 16);

    // Fluted Doric columns flanking the sanctuary
    for (const colX of [48, width - 98]) {
      const colW = 50;
      const colGrad = ctx.createLinearGradient(colX, 0, colX + colW, 0);
      colGrad.addColorStop(0, "#B79C78");
      colGrad.addColorStop(0.45, "#EFE2C8");
      colGrad.addColorStop(1, "#8D7250");
      ctx.fillStyle = colGrad;
      ctx.fillRect(colX, 62, colW, floorY - 62);
      ctx.fillStyle = "#D8C29D";
      ctx.fillRect(colX - 8, 60, colW + 16, 14);
      ctx.fillRect(colX - 6, floorY - 12, colW + 12, 12);
      ctx.strokeStyle = "rgba(74, 48, 28, 0.35)";
      ctx.lineWidth = 1.5;
      for (let fx = colX + 9; fx < colX + colW - 6; fx += 10) {
        ctx.beginPath();
        ctx.moveTo(fx, 76);
        ctx.lineTo(fx, floorY - 14);
        ctx.stroke();
      }
    }

    // Dual golden sconces
    const flicker = 0.88 + 0.12 * Math.sin(t * 11) + 0.06 * Math.cos(t * 17);
    for (const torchX of [144, width - 144]) {
      const torchY = 185;
      const glow = ctx.createRadialGradient(torchX, torchY, 6, torchX, torchY, 150 * flicker);
      glow.addColorStop(0, "rgba(255, 214, 118, 0.52)");
      glow.addColorStop(0.45, "rgba(235, 130, 42, 0.18)");
      glow.addColorStop(1, "rgba(235, 130, 42, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(torchX - 160, torchY - 160, 320, 320);
      ctx.fillStyle = "#4A2E1B";
      ctx.fillRect(torchX - 4, torchY + 6, 8, 40);
      ctx.fillStyle = "#FFB732";
      ctx.beginPath();
      ctx.ellipse(torchX, torchY - 4, 10 * flicker, 18 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPixelTorchEmbers(ctx, torchX, torchY - 12, timeMs, `temple:${torchX}`, 7, 3);
    }
    return;
  }

  if (grammar.layoutMode === "whiteboard_drawon") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    // Dry-erase aluminum frame clear of header typography + marker tray
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 8, width - 24, height - 16);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(28, floorY + 2, width - 56, 12);
    // Dry-erase marker & eraser silhouettes resting on tray
    ctx.fillStyle = "#1D4ED8";
    roundedRectPath(ctx, width * 0.24, floorY - 6, 44, 10, 3);
    ctx.fill();
    ctx.fillStyle = "#DC2626";
    roundedRectPath(ctx, width * 0.30, floorY - 6, 44, 10, 3);
    ctx.fill();
    ctx.fillStyle = "#334155";
    roundedRectPath(ctx, width * 0.68, floorY - 8, 56, 12, 3);
    ctx.fill();
  } else {
    drawMotionBackdrop(ctx, width, height, timeMs, palette);
  }

  if (grammar.layoutMode === "editorial_asymmetric") {
    // Minimal right blueprint architectural zone + left quiet cast zone
    ctx.save();
    ctx.fillStyle = withAlpha(palette.surface, 0.68);
    ctx.strokeStyle = withAlpha(st.propStroke, 0.22);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    roundedRectPath(ctx, width * 0.52, height * 0.17, width * 0.43, floorY - height * 0.19, 12);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // Fine registration crosshairs at architectural zone corners
    for (const [rx, ry] of [
      [width * 0.52, height * 0.17],
      [width * 0.95, floorY - height * 0.02],
    ]) {
      ctx.strokeStyle = st.accentA;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx - 7, ry);
      ctx.lineTo(rx + 7, ry);
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx, ry + 7);
      ctx.stroke();
    }
    ctx.restore();
  } else if (grammar.layoutMode === "storybook_parallax") {
    // 3 parallax rolling landscape planes behind cottage window
    ctx.save();
    const drift = (t * 8) % width;
    ctx.fillStyle = withAlpha(st.accentB, 0.10);
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    for (let px = 0; px <= width; px += 64) {
      ctx.lineTo(px, floorY - 72 - Math.sin((px + drift * 0.4) * 0.008) * 28);
    }
    ctx.lineTo(width, floorY);
    ctx.closePath();
    ctx.fill();

    // Seeded drifting paper-cutout clouds
    ctx.fillStyle = "rgba(255, 253, 247, 0.85)";
    for (let c = 0; c < 3; c++) {
      const baseCx = (rng() * width * 0.7 + width * 0.15 + t * (6 + c * 3)) % (width + 140) - 70;
      const cy = height * (0.20 + c * 0.06);
      roundedRectPath(ctx, baseCx, cy, 88 + c * 14, 24, 12);
      ctx.fill();
    }

    // Sketched cottage window left
    ctx.strokeStyle = "#2B2622";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 92, 108, 128);
    ctx.fillStyle = "#DCE7ED";
    ctx.fillRect(52, 96, 100, 120);
    ctx.beginPath();
    ctx.moveTo(102, 96);
    ctx.lineTo(102, 216);
    ctx.moveTo(52, 156);
    ctx.lineTo(152, 156);
    ctx.stroke();
    ctx.restore();
  } else if (grammar.layoutMode === "noir_letterbox") {
    // Overhead interrogation spotlight + seeded slanted rain streaks
    ctx.save();
    const cone = ctx.createLinearGradient(width * 0.25, 0, width * 0.56, floorY);
    cone.addColorStop(0, "rgba(251, 191, 36, 0.26)");
    cone.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(width * 0.20, 0);
    ctx.lineTo(width * 0.07, floorY + 20);
    ctx.lineTo(width * 0.64, floorY + 20);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(203, 213, 225, 0.16)";
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 24; r++) {
      const rx = rng() * width;
      const ry = ((rng() * height + t * (280 + (r % 4) * 50)) % (floorY - 40)) + 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14, ry + 32);
      ctx.stroke();
    }
    ctx.restore();
  } else if (grammar.layoutMode === "comic_split_panels") {
    // Dynamic 2-panel diagonal comic layout with bold white gutter + radial speedlines
    ctx.save();
    ctx.fillStyle = "rgba(254, 249, 195, 0.42)";
    ctx.strokeStyle = "#171319";
    ctx.lineWidth = 4;
    roundedRectPath(ctx, width * 0.04, height * 0.15, width * 0.44, floorY - height * 0.12, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(224, 242, 254, 0.48)";
    roundedRectPath(ctx, width * 0.52, height * 0.15, width * 0.44, floorY - height * 0.12, 12);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(23, 19, 25, 0.08)";
    ctx.lineWidth = 2;
    const cx = width * 0.5;
    const cy = height * 0.45;
    for (let a = 0; a < 14; a++) {
      const ang = (a / 14) * Math.PI * 2 + Math.sin(t) * 0.025;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 240, cy + Math.sin(ang) * 160);
      ctx.lineTo(cx + Math.cos(ang) * 760, cy + Math.sin(ang) * 500);
      ctx.stroke();
    }
    ctx.restore();
  } else if (grammar.layoutMode === "avatar_pip_stage") {
    // Left oversized prop canvas + Right host pod stack
    ctx.save();
    ctx.fillStyle = withAlpha("#FFFFFF", 0.94);
    ctx.strokeStyle = withAlpha(st.accentA, 0.35);
    ctx.lineWidth = 2.5;
    roundedRectPath(ctx, width * 0.04, height * 0.16, width * 0.62, floorY - height * 0.13, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = withAlpha("#0F172A", 0.05);
    roundedRectPath(ctx, width * 0.69, height * 0.16, width * 0.27, floorY - height * 0.13, 18);
    ctx.fill();
    ctx.restore();
  } else if (grammar.layoutMode === "crt_broadcast") {
    // Broadcast studio backdrop inside CRT screen + scanline band
    ctx.save();
    ctx.strokeStyle = "rgba(94, 234, 212, 0.08)";
    ctx.lineWidth = 1;
    for (let sy = 40; sy < height - 40; sy += 6) {
      ctx.beginPath();
      ctx.moveTo(width * 0.08, sy);
      ctx.lineTo(width * 0.92, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ground plane or bridge chasm
  ctx.save();
  if (grammar.layoutMode === "avatar_pip_stage") {
    // Only floor left prop stage, not host column
    ctx.fillStyle = st.floorColor;
    ctx.fillRect(width * 0.04, floorY, width * 0.62, 16);
    ctx.restore();
    return;
  }
  if (setting === "bridge" && action === "branch_experiment") {
    ctx.fillStyle = st.floorColor;
    ctx.fillRect(0, floorY, width * 0.34, height - floorY);
    ctx.fillRect(width * 0.66, floorY, width * 0.34, height - floorY);
    ctx.strokeStyle = st.propStroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width * 0.34, floorY);
    ctx.lineTo(width * 0.34, height);
    ctx.moveTo(width * 0.66, height);
    ctx.lineTo(width * 0.66, floorY);
    ctx.lineTo(width, floorY);
    ctx.stroke();
  } else {
    ctx.fillStyle = st.floorColor;
    ctx.fillRect(0, floorY, width, height - floorY);
    ctx.strokeStyle = withAlpha(st.propStroke, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width, floorY);
    ctx.stroke();
  }
  ctx.restore();
  void blocking;
}

function drawStoryPropStage(
  ctx: CanvasRenderingContext2D,
  id: string,
  beat: ResolvedStoryBeat,
  width: number,
  height: number,
  timeMs: number,
  palette: MotionPalette,
  st: StoryPaletteTheme,
  grammar: StyleGrammarSpec,
  blocking: ComputedGrammarBlocking,
): { kaiHandTarget: { x: number; y: number }; miraHandTarget: { x: number; y: number } } {
  const baseCx = width * 0.5;
  const baseCy = height * 0.77;
  const cx = blocking.propCenterX;
  const cy = grammar.blocking.floorYRatio * height;
  const s = blocking.propScale;

  const mapPt = (pt: { x: number; y: number }) => ({
    x: cx + (pt.x - baseCx) * s,
    y: cy + (pt.y - baseCy) * s,
  });

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.translate(-baseCx, -baseCy);
  const rawTargets = drawStoryPropStageBase(ctx, id, beat, width, height, timeMs, palette, st);
  ctx.restore();

  // Animated marker tip following the reveal front on B9 Whiteboard
  if (grammar.layoutMode === "whiteboard_drawon" && beat.progress < 0.75) {
    const reveal = clamp01(seg(beat.progress, 0, 0.45) * 1.15);
    if (reveal > 0.04 && reveal < 0.99) {
      const tipX = width * 0.14 + width * 0.72 * reveal;
      const tipY = cy - 95 + Math.sin(beat.progress * 26) * 28;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(-0.48);
      ctx.fillStyle = "#1D4ED8";
      roundedRectPath(ctx, -4, -34, 9, 28, 3);
      ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.moveTo(-3, -6);
      ctx.lineTo(5, -6);
      ctx.lineTo(1, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    kaiHandTarget: mapPt(rawTargets.kaiHandTarget),
    miraHandTarget: mapPt(rawTargets.miraHandTarget),
  };
}

function drawStoryPropStageBase(
  ctx: CanvasRenderingContext2D,
  id: string,
  beat: ResolvedStoryBeat,
  width: number,
  height: number,
  timeMs: number,
  palette: MotionPalette,
  st: StoryPaletteTheme,
): { kaiHandTarget: { x: number; y: number }; miraHandTarget: { x: number; y: number } } {
  const t = timeMs / 1000;
  const floorY = height * 0.77;
  const p = beat.progress;
  const reveal = id === "whiteboard" ? clamp01(seg(p, 0, 0.45) * 1.15) : 1;

  ctx.save();
  if (reveal < 0.99) {
    ctx.beginPath();
    ctx.rect(width * 0.14, 70, width * 0.72 * reveal, floorY - 50);
    ctx.clip();
  }

  if (beat.action === "save_local_revision") {
    // Physical local desk + computer / inscribed ledger with locking revision nodes
    const deskX = width * 0.30;
    const deskY = floorY - 76;
    const deskW = width * 0.40;

    // Desk slab & legs
    ctx.fillStyle = st.benchColor;
    ctx.strokeStyle = st.propStroke;
    ctx.lineWidth = 2.4;
    roundedRectPath(ctx, deskX, deskY, deskW, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(deskX + 26, deskY + 18, 12, 58);
    ctx.fillRect(deskX + deskW - 38, deskY + 18, 12, 58);

    // Local device / parchment ledger seated on desk
    const devX = deskX + 28;
    const devY = deskY - 82;
    const devW = 112;
    const devH = 78;
    ctx.fillStyle = st.propFill;
    roundedRectPath(ctx, devX, devY, devW, devH, 8);
    ctx.fill();
    ctx.stroke();
    // Typing indicator lines
    const lineReveal = clamp01(seg(p, 0.05, 0.6));
    ctx.strokeStyle = st.accentA;
    ctx.lineWidth = 3.5;
    for (let l = 0; l < 3; l++) {
      const lp = clamp01(lineReveal * 3 - l);
      if (lp <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(devX + 14, devY + 20 + l * 18);
      ctx.lineTo(devX + 14 + (devW - 28) * lp, devY + 20 + l * 18);
      ctx.stroke();
    }

    // Sequential revision nodes rising from the desk ledger (v1 -> v2 -> v3)
    const chainY = deskY - 42;
    const labels = ["v1", "v2", "v3"];
    for (let i = 0; i < 3; i++) {
      const stepP = easeOutBack(seg(p, i * 0.22, i * 0.22 + 0.34));
      if (stepP <= 0.02) continue;
      const nx = deskX + 204 + i * 108;
      const ny = chainY - (i === 2 ? Math.sin(t * 4) * 3 : 0);
      if (i > 0) {
        ctx.strokeStyle = st.accentA;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(nx - 78, ny);
        ctx.lineTo(nx - 30, ny);
        ctx.stroke();
      }
      ctx.fillStyle = i === 2 ? st.success : st.accentA;
      ctx.strokeStyle = st.propStroke;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(nx, ny, 24 * stepP, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 18px ${palette.monoFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels[i], nx, ny);
    }

    // Offline badge beside the ledger (no cloud dependency)
    const lockP = easeOutCubic(seg(p, 0.45, 0.85));
    if (lockP > 0.05) {
      ctx.globalAlpha = lockP;
      ctx.fillStyle = withAlpha(st.success, 0.16);
      ctx.strokeStyle = st.success;
      ctx.lineWidth = 2;
      roundedRectPath(ctx, deskX + 186, deskY - 122, 246, 36, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.isDark ? "#ECFDF5" : st.success;
      ctx.font = `700 15px ${palette.bodyFont}`;
      ctx.textAlign = "center";
      ctx.fillText("LOCAL REVISION SAVED", deskX + 309, deskY - 104);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    return {
      kaiHandTarget: { x: devX + 22, y: devY + 48 + Math.sin(t * 10) * 6 },
      miraHandTarget: { x: width * 0.82, y: floorY - 120 },
    };
  }

  if (beat.action === "branch_experiment") {
    const mainY = floorY - 56;
    const branchY = floorY - 168;
    const forkX = width * 0.36;
    const endX = width * 0.72;
    const dragP = easeOutCubic(seg(p, 0.18, 0.78));

    // Main unbroken timeline path
    ctx.strokeStyle = st.success;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(width * 0.24, mainY);
    ctx.lineTo(width * 0.78, mainY);
    ctx.stroke();

    // Parallel elevated branch path
    ctx.strokeStyle = st.accentA;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(forkX, mainY);
    ctx.bezierCurveTo(forkX + 55, mainY, forkX + 55, branchY, forkX + 110, branchY);
    ctx.lineTo(endX, branchY);
    ctx.stroke();

    // Branch nodes + active moving experiment plank (whiteboard drag marquee if B9)
    const plankX = forkX + 120 + (endX - forkX - 240) * dragP * 0.5;
    const plankY = branchY - 26;
    ctx.fillStyle = st.propFill;
    ctx.strokeStyle = st.accentA;
    ctx.lineWidth = 2.6;
    roundedRectPath(ctx, plankX, plankY, 176, 46, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = st.isDark ? "#FFF7E6" : "#111827";
    ctx.font = `700 16px ${palette.monoFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("feature-branch", plankX + 88, plankY + 23);

    if (id === "whiteboard" && p > 0.2 && p < 0.85) {
      ctx.strokeStyle = "#2563EB";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(plankX - 6, plankY - 6, 188, 58);
      ctx.setLineDash([]);
    }

    // "main intact" anchor node
    ctx.fillStyle = st.success;
    ctx.beginPath();
    ctx.arc(forkX, mainY, 14, 0, Math.PI * 2);
    ctx.arc(width * 0.68, mainY, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return {
      kaiHandTarget: { x: plankX + 10, y: branchY - 4 },
      miraHandTarget: { x: width * 0.72, y: mainY - 12 },
    };
  }

  if (beat.action === "push_to_cloud") {
    // Local terminal pedestal (left), glowing elevated Cloud Vault (top-center), Mira receiver (right)
    const localX = width * 0.31;
    const localY = floorY - 72;
    const cloudX = width * 0.52;
    const cloudY = height * 0.29;
    const rightX = width * 0.70;
    const rightY = floorY - 72;

    // Upload parabolic conduit & download conduit
    ctx.strokeStyle = withAlpha(st.accentB, 0.6);
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(localX, localY - 20);
    ctx.quadraticCurveTo((localX + cloudX) / 2 - 20, cloudY + 10, cloudX - 54, cloudY + 26);
    ctx.moveTo(cloudX + 54, cloudY + 26);
    ctx.quadraticCurveTo((cloudX + rightX) / 2 + 20, cloudY + 10, rightX, rightY - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cloud Vault emblem
    const synced = p > 0.58;
    ctx.fillStyle = st.propFill;
    ctx.strokeStyle = synced ? st.success : st.accentB;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cloudX - 36, cloudY + 10, 32, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(cloudX, cloudY - 14, 40, Math.PI, 0);
    ctx.arc(cloudX + 40, cloudY + 8, 30, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = synced ? st.success : st.accentB;
    ctx.font = `700 17px ${palette.monoFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(synced ? "CLOUD SYNCED" : "GITHUB CLOUD", cloudX, cloudY + 10);

    // Local & remote pedestals
    for (const [px, py, lbl] of [
      [localX, localY, "LOCAL"],
      [rightX, rightY, "TEAM"],
    ] as const) {
      ctx.fillStyle = st.benchColor;
      ctx.strokeStyle = st.propStroke;
      ctx.lineWidth = 2.2;
      roundedRectPath(ctx, px - 42, py, 84, 72, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.propFill;
      roundedRectPath(ctx, px - 28, py - 32, 56, 30, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.isDark ? "#F8FAFC" : "#0F172A";
      ctx.font = `700 13px ${palette.monoFont}`;
      ctx.fillText(lbl, px, py + 24);
    }

    // Animated packet flying along path from local -> cloud -> team
    const travel = clamp01(p * 1.15);
    const packetPt =
      travel < 0.55
        ? (() => {
            const u = travel / 0.55;
            const inv = 1 - u;
            return {
              x: inv * inv * localX + 2 * inv * u * ((localX + cloudX) / 2 - 20) + u * u * (cloudX - 48),
              y: inv * inv * (localY - 24) + 2 * inv * u * (cloudY + 10) + u * u * (cloudY + 22),
            };
          })()
        : (() => {
            const u = (travel - 0.55) / 0.45;
            const inv = 1 - u;
            return {
              x: inv * inv * (cloudX + 48) + 2 * inv * u * ((cloudX + rightX) / 2 + 20) + u * u * rightX,
              y: inv * inv * (cloudY + 22) + 2 * inv * u * (cloudY + 10) + u * u * (rightY - 24),
            };
          })();

    ctx.fillStyle = st.accentA;
    ctx.strokeStyle = st.propStroke;
    ctx.lineWidth = 2;
    roundedRectPath(ctx, packetPt.x - 16, packetPt.y - 12, 32, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return {
      kaiHandTarget: { x: localX - 28, y: localY - 28 },
      miraHandTarget: { x: rightX + 28, y: rightY - 40 },
    };
  }

  if (beat.action === "compare_tools") {
    // Fulcrum balance comparing Local CLI vs Hosted Cloud
    const cx = width * 0.5;
    const pivotY = floorY - 120;
    const tilt = Math.sin(t * 1.8) * 0.06;

    // Fulcrum triangle
    ctx.fillStyle = st.benchColor;
    ctx.strokeStyle = st.propStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 28, floorY);
    ctx.lineTo(cx, pivotY);
    ctx.lineTo(cx + 28, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Beam
    ctx.save();
    ctx.translate(cx, pivotY);
    ctx.rotate(tilt);
    ctx.strokeStyle = st.propStroke;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-185, 0);
    ctx.lineTo(185, 0);
    ctx.stroke();
    ctx.restore();

    const leftPanX = cx - Math.cos(tilt) * 185;
    const leftPanY = pivotY - Math.sin(tilt) * 185;
    const rightPanX = cx + Math.cos(tilt) * 185;
    const rightPanY = pivotY + Math.sin(tilt) * 185;

    for (const [px, py, title, sub, col] of [
      [leftPanX, leftPanY, "GIT", "Local · Offline", st.accentA],
      [rightPanX, rightPanY, "GITHUB", "Cloud · Hosted", st.accentB],
    ] as const) {
      ctx.fillStyle = st.propFill;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      roundedRectPath(ctx, px - 86, py - 74, 172, 68, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = `700 20px ${palette.displayFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, px, py - 50);
      ctx.fillStyle = st.isDark ? "#CBD5E1" : "#374151";
      ctx.font = `600 14px ${palette.bodyFont}`;
      ctx.fillText(sub, px, py - 26);
    }

    ctx.restore();
    return {
      kaiHandTarget: { x: leftPanX - 64, y: leftPanY - 36 },
      miraHandTarget: { x: rightPanX + 64, y: rightPanY - 36 },
    };
  }

  // review_and_merge / hand_off / inspect_artifact: Shared central review pedestal between Kai & Mira
  const pedX = width * 0.5;
  const pedY = floorY - 94;
  ctx.fillStyle = st.benchColor;
  ctx.strokeStyle = st.propStroke;
  ctx.lineWidth = 2.4;
  roundedRectPath(ctx, pedX - 88, pedY, 176, 94, 6);
  ctx.fill();
  ctx.stroke();

  // Central Pull Request scroll / blueprint sitting atop pedestal
  const scrollX = pedX - 66;
  const scrollY = pedY - 96;
  ctx.fillStyle = st.propFill;
  ctx.strokeStyle = st.propStroke;
  ctx.lineWidth = 2.4;
  roundedRectPath(ctx, scrollX, scrollY, 132, 90, 8);
  ctx.fill();
  ctx.stroke();
  // Diff lines (red removal + green addition)
  ctx.strokeStyle = st.accentA;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(scrollX + 18, scrollY + 26);
  ctx.lineTo(scrollX + 94, scrollY + 26);
  ctx.stroke();
  ctx.strokeStyle = st.success;
  ctx.beginPath();
  ctx.moveTo(scrollX + 18, scrollY + 46);
  ctx.lineTo(scrollX + 108, scrollY + 46);
  ctx.moveTo(scrollX + 18, scrollY + 64);
  ctx.lineTo(scrollX + 86, scrollY + 64);
  ctx.stroke();

  // Animated magnifying glass sweeping, followed by green approval check seal
  const approved = p > 0.58;
  const lensX = pedX + Math.sin(t * 3) * 24;
  const lensY = scrollY + 40 + Math.cos(t * 4) * 8;
  if (!approved) {
    ctx.strokeStyle = st.accentB;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(lensX, lensY, 20, 0, Math.PI * 2);
    ctx.moveTo(lensX + 14, lensY + 14);
    ctx.lineTo(lensX + 34, lensY + 34);
    ctx.stroke();
  } else {
    const sealP = easeOutBack(seg(p, 0.58, 0.85));
    ctx.fillStyle = st.success;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pedX, scrollY - 22, 24 * sealP, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pedX - 9 * sealP, scrollY - 22);
    ctx.lineTo(pedX - 2 * sealP, scrollY - 15 * sealP - 22 * (1 - sealP));
    ctx.lineTo(pedX + 10 * sealP, scrollY - 30);
    ctx.stroke();
  }

  ctx.restore();
  return {
    kaiHandTarget: { x: scrollX - 8, y: scrollY + 48 },
    miraHandTarget: approved
      ? { x: pedX + 26, y: scrollY - 14 }
      : { x: lensX + 32, y: lensY + 32 },
  };
}

function renderPixelTheaterStory(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  width: number,
  height: number,
  timeMs: number,
  palette: MotionPalette,
  beat: ResolvedStoryBeat,
  caption: StoryCaptionLayout | null,
  grammar: StyleGrammarSpec,
): void {
  const qMs = quantizeTimeForGrammar(timeMs, grammar);
  const t = qMs / 1000;
  const pw = 320;
  const ph = 180;
  const off = createOffscreenCanvas(ctx, pw, ph);
  if (off) {
    const pctx = off.getContext("2d");
    if (pctx) {
      pctx.fillStyle = "#080E1C";
      pctx.fillRect(0, 0, pw, ph);

      // Stars & crescent moon
      pctx.fillStyle = "#94A3B8";
      for (const [sx, sy] of [[24, 18], [62, 12], [95, 28], [134, 15], [178, 22], [220, 14], [295, 24]]) {
        pctx.fillRect(sx, sy, 1, 1);
      }
      pctx.fillStyle = "#FFF0CC";
      pctx.fillRect(274, 14, 7, 7);
      pctx.fillStyle = "#080E1C";
      pctx.fillRect(277, 14, 5, 5);

      // Quantized parallax city silhouette background
      const camOffset = Math.round(Math.sin(t * 1.4) * 3);
      const buildings: Array<[number, number, number, string]> = [
        [18 + camOffset, 56, 46, "#131C31"],
        [72 + camOffset, 42, 42, "#18233D"],
        [208 + camOffset, 48, 44, "#162038"],
        [258 + camOffset, 38, 46, "#131C31"],
      ];
      for (const [bx, by, bw, col] of buildings) {
        pctx.fillStyle = col;
        pctx.fillRect(bx, by, bw, 134 - by);
        for (let wy = by + 6; wy < 126; wy += 9) {
          for (let wx = bx + 5; wx < bx + bw - 6; wx += 8) {
            pctx.fillStyle = ((wx * 7 + wy * 13) % 5) === 0 ? "#FBBF24" : "#223154";
            pctx.fillRect(wx, wy, 4, 5);
          }
        }
      }

      // Stage theater curtains left & right (unique B7 Pixel Theater silhouette)
      pctx.fillStyle = "#5B1A26";
      pctx.fillRect(0, 0, 14, 134);
      pctx.fillRect(pw - 14, 0, 14, 134);
      pctx.fillStyle = "#7F2536";
      pctx.fillRect(0, 0, 6, 134);
      pctx.fillRect(pw - 6, 0, 6, 134);

      // Ground sidewalk
      pctx.fillStyle = "#1E293B";
      pctx.fillRect(0, 134, pw, 12);
      pctx.fillStyle = "#0F172A";
      pctx.fillRect(0, 146, pw, 34);

      // Pixel action props centered between sprites
      if (beat.action === "push_to_cloud") {
        pctx.fillStyle = "#71C4C0";
        pctx.fillRect(142, 42, 36, 16);
        pctx.fillRect(148, 36, 24, 6);
        const u = clamp01(beat.progress);
        const px = Math.round(92 + u * 64);
        const py = Math.round(112 - Math.sin(u * Math.PI) * 58);
        pctx.fillStyle = "#FBBF24";
        pctx.fillRect(px - 4, py - 3, 8, 6);
      } else if (beat.action === "review_and_merge" || beat.action === "compare_tools" || beat.action === "hand_off") {
        pctx.fillStyle = "#334155";
        pctx.fillRect(136, 114, 48, 20);
        pctx.fillStyle = beat.progress > 0.58 ? "#22C55E" : "#38BDF8";
        pctx.fillRect(150, 96, 20, 16);
      } else {
        pctx.fillStyle = "#334155";
        pctx.fillRect(114, 116, 86, 18);
        for (let i = 0; i < 3; i++) {
          if (beat.progress > i * 0.24) {
            pctx.fillStyle = i === 2 ? "#22C55E" : "#FBBF24";
            pctx.fillRect(124 + i * 24, 100, 14, 12);
          }
        }
      }

      const drawPixelMan = (ox: number, oy: number, col: string, dir: 1 | -1, talking: boolean) => {
        pctx.fillStyle = col;
        pctx.fillRect(ox - 4, oy - 33, 9, 1);
        pctx.fillRect(ox - 5, oy - 32, 1, 7);
        pctx.fillRect(ox + 5, oy - 32, 1, 7);
        pctx.fillRect(ox - 4, oy - 25, 9, 1);
        pctx.fillRect(ox + dir * 2 - 1, oy - 30, 1, 2);
        pctx.fillRect(ox + dir * 2 + 2, oy - 30, 1, 2);
        if (talking) {
          pctx.fillStyle = "#FBBF24";
          pctx.fillRect(ox + dir * 2, oy - 27, 2, 1);
          pctx.fillStyle = col;
        }
        pctx.fillRect(ox, oy - 24, 1, 13);
        pctx.fillRect(ox - 3, oy - 11, 2, 1);
        pctx.fillRect(ox - 4, oy - 10, 1, 10);
        pctx.fillRect(ox + 2, oy - 11, 2, 1);
        pctx.fillRect(ox + 4, oy - 10, 1, 10);
        const armWave = Math.round(Math.sin(t * 4) * 2);
        if (dir > 0) {
          pctx.fillRect(ox + 1, oy - 20, 9, 1);
          pctx.fillRect(ox + 10, oy - 20 + armWave, 5, 1);
        } else {
          pctx.fillRect(ox - 10, oy - 20, 9, 1);
          pctx.fillRect(ox - 15, oy - 20 + armWave, 5, 1);
        }
      };

      const walkBob = Math.abs(Math.sin(t * 3)) > 0.7 ? -1 : 0;
      const isMiraSpeaking = (beat.speaker ?? "").toLowerCase() === "mira";
      const kaiPx = Math.round(grammar.blocking.kaiSlotX * pw) + camOffset;
      const miraPx = Math.round(grammar.blocking.miraSlotX * pw) + camOffset;
      drawPixelMan(kaiPx, 134 + walkBob, "#FFFFFF", 1, beat.speaking && !isMiraSpeaking);
      if (beat.actors.length > 1) {
        drawPixelMan(miraPx, 134, "#71C4C0", -1, beat.speaking && isMiraSpeaking);
      }

      drawPixelSparks(pctx, 160, 96, (t % 2) / 2, `pixel:${beat.cueIndex}`, ["#FBBF24", "#71C4C0", "#FFFFFF"], 10, 2);
      if (beat.progress < 0.08) {
        drawPixelDitherWipe(pctx, 0, 0, pw, ph, (0.08 - beat.progress) / 0.08, "#080E1C", 4);
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, width, height);
      ctx.restore();
    }
  }

  drawStoryStateBanner(ctx, width, scene.title, beat, palette, true, grammar);

  if (caption && caption.lines.length > 0) {
    const safeFont = Math.max(Math.round(height * 0.05), caption.fontSize);
    const spkLabel = (beat.speaker ?? "KAI").toUpperCase();
    ctx.save();
    ctx.fillStyle = "#080E1C";
    ctx.fillRect(caption.boxX, caption.boxY, caption.boxWidth, caption.boxHeight);
    ctx.strokeStyle = "#71C4C0";
    ctx.lineWidth = 3;
    ctx.strokeRect(caption.boxX, caption.boxY, caption.boxWidth, caption.boxHeight);

    // RPG Speaker nameplate tab atop dialogue box
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(caption.boxX + 18, caption.boxY - 22, 110, 22);
    ctx.strokeRect(caption.boxX + 18, caption.boxY - 22, 110, 22);
    ctx.font = `700 13px ${palette.monoFont}`;
    ctx.fillStyle = "#FBBF24";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(spkLabel, caption.boxX + 73, caption.boxY - 11);

    ctx.font = `700 ${safeFont}px ${palette.monoFont}`;
    ctx.fillStyle = "#FFF0CC";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    caption.lines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, caption.boxY + caption.padY + caption.lineHeight * (idx + 0.5));
    });
    ctx.restore();
  }
}

function drawStoryStateBanner(
  ctx: CanvasRenderingContext2D,
  width: number,
  title: string,
  beat: ResolvedStoryBeat,
  palette: MotionPalette,
  darkBg: boolean,
  grammar: StyleGrammarSpec,
): void {
  const label = `${beat.cause}  ->  ${beat.effect}`;
  ctx.save();

  switch (grammar.bannerStyle) {
    case "hairline_left": {
      // B1 Minimal Line: editorial left-aligned title + thin accent rule
      ctx.font = `700 24px ${palette.displayFont}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(title, width * 0.06, 20, width * 0.44);
      ctx.strokeStyle = palette.accentPrimary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width * 0.06, 52);
      ctx.lineTo(width * 0.44, 52);
      ctx.stroke();
      ctx.font = `600 14px ${palette.monoFont}`;
      ctx.fillStyle = palette.textSecondary;
      ctx.fillText(label, width * 0.06, 60, width * 0.44);
      ctx.restore();
      return;
    }
    case "noir_slug": {
      // B4 Survival Thriller: stark cinema scene slug inside top letterbox matte
      ctx.font = `700 22px ${palette.displayFont}`;
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title.toUpperCase(), width * 0.06, 26, width * 0.56);
      ctx.font = `700 14px ${palette.monoFont}`;
      ctx.fillStyle = "#EF4444";
      ctx.textAlign = "right";
      ctx.fillText(label, width * 0.94, 26, width * 0.34);
      ctx.restore();
      return;
    }
    case "crt_osd": {
      // B3 Retro TV: broadcast OSD banner anchored cleanly inside top tube bevel
      ctx.font = `700 21px ${palette.monoFont}`;
      ctx.fillStyle = "#5EEAD4";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, width * 0.11, 34, width * 0.58);
      ctx.fillStyle = "rgba(16, 30, 40, 0.86)";
      roundedRectPath(ctx, width * 0.11, 62, Math.min(width * 0.48, 460), 28, 4);
      ctx.fill();
      ctx.font = `600 14px ${palette.monoFont}`;
      ctx.fillStyle = "#FBBF24";
      ctx.fillText(label, width * 0.125, 76, width * 0.45);
      ctx.restore();
      return;
    }
    case "comic_blast": {
      // B6 Meme Story: bold tilted comic box with hard offset shadow
      ctx.font = `700 25px ${palette.displayFont}`;
      ctx.fillStyle = "#171319";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(title, width * 0.5, 14, width - 200);
      ctx.font = `700 15px ${palette.bodyFont}`;
      const bw = Math.min(width - 180, Math.max(280, ctx.measureText(label).width + 44));
      const bx = (width - bw) / 2;
      ctx.fillStyle = "#171319";
      ctx.fillRect(bx + 4, 54, bw, 32);
      ctx.fillStyle = "#FEF08A";
      ctx.strokeStyle = "#171319";
      ctx.lineWidth = 2.6;
      ctx.fillRect(bx, 50, bw, 32);
      ctx.strokeRect(bx, 50, bw, 32);
      ctx.fillStyle = "#171319";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width * 0.5, 66);
      ctx.restore();
      return;
    }
    case "speaker_pill": {
      // B5 Avatar Explainer: left-stage header + speaker indicator badge
      const spk = (beat.speaker ?? "Kai").toUpperCase();
      ctx.font = `700 24px ${palette.displayFont}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, width * 0.05, 34, width * 0.58);
      ctx.font = `700 14px ${palette.monoFont}`;
      ctx.fillStyle = palette.accentPrimary;
      ctx.fillText(`SPEAKING: ${spk} · ${label}`, width * 0.05, 68, width * 0.58);
      ctx.restore();
      return;
    }
    case "marker_header": {
      // B9 Whiteboard: dry-erase title clear of aluminum border + blue marker rule
      ctx.font = `700 24px ${palette.displayFont}`;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(title, width * 0.5, 22, width - 220);
      ctx.font = `600 14px ${palette.bodyFont}`;
      const pillW = Math.min(width - 180, Math.max(260, ctx.measureText(label).width + 36));
      const pillX = (width - pillW) / 2;
      roundedRectPath(ctx, pillX, 58, pillW, 28, 14);
      ctx.fillStyle = "rgba(248, 250, 252, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "rgba(29, 78, 216, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#1E3A8A";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width * 0.5, 72);
      ctx.restore();
      return;
    }
    default: {
      drawWrappedCenteredText(
        ctx,
        title,
        width * 0.5,
        12,
        width - 220,
        1,
        26,
        20,
        palette.displayWeight,
        palette.displayFont,
        darkBg ? "#FBEBD0" : palette.textPrimary,
      );

      ctx.font = `600 15px ${palette.bodyFont}`;
      const pillW = Math.min(width - 140, Math.max(260, ctx.measureText(label).width + 36));
      const pillX = (width - pillW) / 2;
      const pillY = 74;
      roundedRectPath(ctx, pillX, pillY, pillW, 30, 15);
      ctx.fillStyle = darkBg ? "rgba(15, 23, 42, 0.72)" : withAlpha(palette.surface, 0.92);
      ctx.fill();
      ctx.strokeStyle = darkBg ? "rgba(229, 178, 76, 0.55)" : withAlpha(palette.accentPrimary, 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = darkBg ? "#FDE68A" : palette.textSecondary;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width / 2, pillY + 15);
      ctx.restore();
    }
  }
}

function drawStoryCaption(
  ctx: CanvasRenderingContext2D,
  id: string,
  width: number,
  height: number,
  palette: MotionPalette,
  caption: StoryCaptionLayout | null,
): void {
  if (!caption || caption.lines.length === 0) return;
  const safeFont = Math.max(Math.round(height * 0.05), caption.fontSize);
  ctx.save();
  if (id === "greek-myth") {
    const bottomGrad = ctx.createLinearGradient(0, height - 150, 0, height);
    bottomGrad.addColorStop(0, "rgba(18, 10, 6, 0)");
    bottomGrad.addColorStop(1, "rgba(18, 10, 6, 0.88)");
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, height - 150, width, 150);

    ctx.font = `700 ${safeFont}px ${palette.displayFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "#1B0F09";
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.fillStyle = "#FFF7E6";
    caption.lines.forEach((ln, idx) => {
      const cy = caption.boxY + caption.padY + caption.lineHeight * (idx + 0.5);
      ctx.strokeText(ln, width / 2, cy);
      ctx.fillText(ln, width / 2, cy);
    });
  } else if (id === "whiteboard") {
    ctx.font = `600 ${safeFont}px ${palette.bodyFont}`;
    ctx.fillStyle = "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    caption.lines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, caption.boxY + caption.padY + caption.lineHeight * (idx + 0.5));
    });
  } else {
    roundedRectPath(
      ctx,
      caption.boxX,
      caption.boxY,
      caption.boxWidth,
      caption.boxHeight,
      Math.min(palette.captionRadius, caption.boxHeight / 2),
    );
    ctx.fillStyle = palette.captionBg;
    ctx.fill();
    ctx.strokeStyle = palette.captionBorder;
    ctx.lineWidth = id === "colorful-sketch" || id === "meme-story" ? 2 : 1.4;
    ctx.stroke();
    ctx.font = `${palette.captionWeight} ${safeFont}px ${palette.bodyFont}`;
    ctx.fillStyle = palette.captionInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    caption.lines.forEach((ln, idx) => {
      ctx.fillText(ln, width / 2, caption.boxY + caption.padY + caption.lineHeight * (idx + 0.5));
    });
  }
  ctx.restore();
}

function drawStyleFramingOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: ResolvedStoryBeat,
  timeMs: number,
  grammar: StyleGrammarSpec,
): void {
  ctx.save();
  if (grammar.layoutMode === "noir_letterbox") {
    // 2.39:1 top matte cinema bar (keep bottom open/subtle gradient so captions remain readable)
    const barH = Math.round(height * grammar.camera.letterboxRatio * 0.72);
    ctx.fillStyle = "#04070E";
    ctx.fillRect(0, 0, width, barH);
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.25, width * 0.5, height * 0.5, width * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(2,6,14,0.52)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  } else if (grammar.layoutMode === "crt_broadcast") {
    // Rounded CRT outer tube bezel frame + VHF sync pulse at beat start
    ctx.strokeStyle = "#080D14";
    ctx.lineWidth = 42;
    roundedRectPath(ctx, 18, 12, width - 36, height - 24, 34);
    ctx.stroke();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    roundedRectPath(ctx, 38, 30, width - 76, height - 60, 22);
    ctx.stroke();

    // Live CH-03 tally dot & timecode overlay
    const pulse = Math.sin((timeMs / 1000) * 5) > 0;
    ctx.fillStyle = pulse ? "#EF4444" : "#7F1D1D";
    ctx.beginPath();
    ctx.arc(width - 165, 52, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 14px monospace`;
    ctx.fillStyle = "#E2E8F0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("CH-03 ON AIR", width - 151, 52);

    if (beat.progress < 0.08) {
      // VHS sync tear bar at beat transitions
      ctx.fillStyle = "rgba(94, 234, 212, 0.22)";
      ctx.fillRect(42, height * 0.34, width - 84, 8);
    }
  } else if (grammar.layoutMode === "classical_frieze") {
    // Bottom temple framing rail tint
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.45, width * 0.3, width * 0.5, height * 0.5, width * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(20,10,5,0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/**
 * Full-frame animated Stickman Story Stage renderer for B1–B9 treatments
 * (kaomei/stickman-video-director Code Engine B reference) driven by per-style
 * directing grammars in `styleGrammar.ts`.
 */
export function renderStickmanStoryScene(
  ctx: CanvasRenderingContext2D,
  scene: SceneSpec,
  timeMs: number,
  cues: SentenceCue[],
  palette: MotionPalette,
  opts: {
    width: number;
    height: number;
    sceneIndex: number;
    sceneTotal: number;
    sceneDurationMs: number;
    caption: StoryCaptionLayout | null;
  },
): void {
  const { width, height, caption } = opts;
  const id = palette.name;
  const grammar = getStyleGrammar(id);
  const effectiveTimeMs = quantizeTimeForGrammar(timeMs, grammar);
  const t = effectiveTimeMs / 1000;
  const beat = resolveStoryBeat(scene, cues, effectiveTimeMs, opts.sceneDurationMs, id);

  // Optional B8 illustrated plate compositing when an external plate image is supplied & loaded
  const plateImg = getLoadedPlateImage(beat.plateImagePath);
  if (plateImg) {
    const cam = computeGrammarCamera(grammar, beat.camera, beat.progress, effectiveTimeMs, width, height);
    ctx.save();
    ctx.translate(cam.tx, cam.ty);
    ctx.scale(cam.scale, cam.scale);
    ctx.drawImage(plateImg, 0, 0, width, height);
    ctx.restore();
    drawStoryStateBanner(ctx, width, scene.title, beat, palette, true, grammar);
    drawStoryCaption(ctx, id, width, height, palette, caption);
    return;
  }

  if (grammar.layoutMode === "pixel_rpg_stage") {
    renderPixelTheaterStory(ctx, scene, width, height, effectiveTimeMs, palette, beat, caption, grammar);
    return;
  }

  const st = styleTheme(id, palette);
  const cam = computeGrammarCamera(grammar, beat.camera, beat.progress, effectiveTimeMs, width, height);
  const blocking = computeGrammarBlocking(grammar, beat.actors, beat.speaker, width, height);

  ctx.save();
  ctx.translate(cam.tx, cam.ty);
  if (cam.tiltRad !== 0) {
    ctx.translate(width / 2, height / 2);
    ctx.rotate(cam.tiltRad);
    ctx.translate(-width / 2, -height / 2);
  }
  ctx.scale(cam.scale, cam.scale);

  // 1. Environment & stage geometry driven by active grammar
  drawStoryEnvironment(ctx, id, beat.setting, beat.action, width, height, effectiveTimeMs, palette, st, grammar, blocking);

  // 2. Physical props positioned in grammar's designated stage zone
  const targets = drawStoryPropStage(ctx, id, beat, width, height, effectiveTimeMs, palette, st, grammar, blocking);

  // 3. Grammar-specific cast blocking & active speaker focus
  const isMiraSpeaking = (beat.speaker ?? "").toLowerCase() === "mira";
  const kai = beat.actors[0] ?? { id: "kai", name: "Kai", pose: "work", x_slot: grammar.blocking.kaiSlotX, facing: 1 };
  const kaiWalk = kai.pose === "walk" || (grammar.motion.tempo !== "deliberate" && beat.progress < 0.16) ? t * 7 : null;
  const kaiSwing = Math.sin(t * 2.6) * 6;
  const miraSwing = Math.cos(t * 2.6) * 6;
  const limbW = grammar.treatment.limbWidth;

  if (grammar.layoutMode === "avatar_pip_stage") {
    // Draw stacked Speaker Pods on right column (active speaker prominent & highlighted)
    for (const pod of [
      {
        who: "kai",
        label: "KAI",
        x: blocking.kaiX,
        footY: blocking.kaiFootY,
        scale: blocking.kaiScale,
        active: !isMiraSpeaking,
        headFill: st.kaiHead,
        tunic: st.kaiTunic,
        headband: null as string | null,
      },
      {
        who: "mira",
        label: "MIRA",
        x: blocking.miraX,
        footY: blocking.miraFootY,
        scale: blocking.miraScale,
        active: isMiraSpeaking,
        headFill: st.miraHead,
        tunic: st.miraTunic,
        headband: st.miraHeadband,
      },
    ]) {
      const podW = pod.active ? 236 : 186;
      const podH = pod.active ? 198 : 148;
      const podX = pod.x - podW / 2;
      const podY = pod.footY - podH + 14;
      const bustScale = pod.active ? 1.24 : 0.94;
      const bustFootY = podY + podH * 0.62 + 138 * bustScale;
      const charCenterX = pod.x + 12;
      ctx.save();
      ctx.fillStyle = pod.active ? "#FFFFFF" : "#F1F5F9";
      ctx.strokeStyle = pod.active ? st.accentA : "#CBD5E1";
      ctx.lineWidth = pod.active ? 4 : 2;
      roundedRectPath(ctx, podX, podY, podW, podH, 16);
      ctx.fill();
      ctx.stroke();
      ctx.clip();

      drawStoryPuppet(ctx, {
        x: charCenterX,
        footY: bustFootY,
        scale: bustScale,
        limbColor: st.limb,
        headFill: pod.headFill,
        limbWidth: limbW,
        handStyle: grammar.treatment.handStyle,
        hairTufts: grammar.treatment.hairTufts,
        dotEyes: grammar.treatment.dotEyes,
        tunicColor: pod.tunic,
        headbandColor: pod.headband,
        facing: -1,
        blink: ((t + (pod.who === "mira" ? 1.1 : 0)) % 3.4) > 3.22,
        mouthState: beat.speaking && pod.active && Math.sin(t * 14) > -0.05 ? "talk" : "smile",
        eyebrowMood: "raised",
        leftTarget: { x: charCenterX - 46, y: podY + podH * 0.66 + kaiSwing },
        rightTarget: { x: charCenterX + 36, y: podY + podH * 0.72 },
      });

      ctx.fillStyle = pod.active ? st.accentA : "#64748B";
      roundedRectPath(ctx, podX + 10, podY + 10, 68, 22, 11);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 12px ${palette.monoFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pod.label, podX + 44, podY + 21);
      ctx.restore();
    }
  } else {
    // Kai Puppet
    drawStoryPuppet(ctx, {
      x: blocking.kaiX,
      footY: blocking.kaiFootY,
      scale: blocking.kaiScale,
      limbColor: st.limb,
      headFill: st.kaiHead,
      limbWidth: limbW,
      handStyle: grammar.treatment.handStyle,
      hairTufts: grammar.treatment.hairTufts,
      dotEyes: grammar.treatment.dotEyes,
      tunicColor: st.kaiTunic,
      crownColor: grammar.treatment.costume === "hellenic" ? st.kaiCrown : null,
      beardColor: grammar.treatment.costume === "hellenic" ? "#9A4A23" : null,
      facing: 1,
      walkPhase: kaiWalk,
      blink: (t % 3.4) > 3.22,
      mouthState: beat.speaking && !isMiraSpeaking && Math.sin(t * 14) > -0.05 ? "talk" : "smile",
      eyebrowMood: grammar.treatment.eyebrowMood,
      rightTarget: { x: targets.kaiHandTarget.x, y: targets.kaiHandTarget.y + kaiSwing },
      leftTarget: { x: blocking.kaiX - 34 * blocking.kaiScale, y: blocking.kaiFootY - 90 * blocking.kaiScale + Math.cos(t * 2.2) * 7 },
    });

    if (blocking.hasMira) {
      if (grammar.blocking.miraMode === "pip_monitor") {
        // B3 Retro TV: frame Mira inside inset Picture-in-Picture studio monitor!
        const monX = width * 0.63;
        const monY = height * 0.25;
        const monW = width * 0.24;
        const monH = height * 0.37;
        ctx.save();
        ctx.fillStyle = "#0F172A";
        ctx.strokeStyle = isMiraSpeaking ? "#F59E0B" : "#5EEAD4";
        ctx.lineWidth = isMiraSpeaking ? 4 : 2.5;
        roundedRectPath(ctx, monX, monY, monW, monH, 10);
        ctx.fill();
        ctx.stroke();
        ctx.clip();

        // Monitor lower-third waveform bar
        ctx.fillStyle = "rgba(94, 234, 212, 0.16)";
        ctx.fillRect(monX, monY + monH - 36, monW, 36);
        ctx.fillStyle = "#5EEAD4";
        ctx.font = `700 13px ${palette.monoFont}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(isMiraSpeaking ? "REMOTE · SPEAKING" : "REMOTE · MIRA", monX + 12, monY + monH - 18);

        drawStoryPuppet(ctx, {
          x: monX + monW * 0.52,
          footY: monY + monH + 42,
          scale: blocking.miraScale,
          limbColor: st.limb,
          headFill: st.miraHead,
          limbWidth: limbW,
          handStyle: grammar.treatment.handStyle,
          headbandColor: st.miraHeadband,
          tunicColor: st.miraTunic,
          facing: -1,
          blink: ((t + 1.1) % 3.7) > 3.52,
          mouthState: beat.speaking && isMiraSpeaking && Math.cos(t * 14) > -0.05 ? "talk" : "calm",
          eyebrowMood: "raised",
          leftTarget: { x: monX + monW * 0.24, y: monY + monH * 0.72 + miraSwing },
          rightTarget: { x: monX + monW * 0.78, y: monY + monH * 0.72 },
        });
        ctx.restore();
      } else {
        drawStoryPuppet(ctx, {
          x: blocking.miraX,
          footY: blocking.miraFootY,
          scale: blocking.miraScale,
          limbColor: st.limb,
          headFill: st.miraHead,
          limbWidth: limbW,
          handStyle: grammar.treatment.handStyle,
          hairTufts: grammar.treatment.hairTufts,
          dotEyes: grammar.treatment.dotEyes,
          headbandColor: st.miraHeadband,
          tunicColor: st.miraTunic,
          facing: -1,
          blink: ((t + 1.1) % 3.7) > 3.52,
          mouthState: beat.speaking && isMiraSpeaking && Math.cos(t * 14) > -0.05 ? "talk" : beat.progress > 0.65 ? "smile" : "calm",
          eyebrowMood: grammar.treatment.eyebrowMood,
          leftTarget: { x: targets.miraHandTarget.x, y: targets.miraHandTarget.y + miraSwing },
          rightTarget: { x: blocking.miraX + 34 * blocking.miraScale, y: blocking.miraFootY - 90 * blocking.miraScale + Math.sin(t * 2.2) * 7 },
        });
      }
    }
  }

  // B6 Meme Story: active speaker comic speech starburst marker + pixelfx burst
  if (grammar.layoutMode === "comic_split_panels" && beat.speaking) {
    const bx = isMiraSpeaking ? blocking.miraX - 42 : blocking.kaiX + 42;
    const by = blocking.kaiFootY - 210;
    drawPixelSpeechBurst(ctx, bx, by, beat.progress, "#EF4444", `meme:${beat.cueIndex}`, 10);
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#171319";
    ctx.lineWidth = 2.6;
    roundedRectPath(ctx, bx - 46, by - 18, 92, 34, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#EF4444";
    ctx.font = `700 14px ${palette.displayFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isMiraSpeaking ? "MIRA!" : "KAI!", bx, by - 1);
    ctx.restore();
  }

  ctx.restore();

  // 4. Grammar-specific frame chrome (CRT bezel / Noir letterbox / vignette)
  drawStyleFramingOverlay(ctx, width, height, beat, effectiveTimeMs, grammar);

  // 5. Style-specific banner + safe >=5% legibility caption
  drawStoryStateBanner(ctx, width, scene.title, beat, palette, st.isDark, grammar);
  drawStoryCaption(ctx, id, width, height, palette, caption);
}
