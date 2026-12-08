import type { StoryActor } from "./types";

export type StyleLayoutMode =
  | "editorial_asymmetric"
  | "storybook_parallax"
  | "crt_broadcast"
  | "noir_letterbox"
  | "avatar_pip_stage"
  | "comic_split_panels"
  | "pixel_rpg_stage"
  | "classical_frieze"
  | "whiteboard_drawon";

export type CameraBehaviorKind =
  | "static_editorial"
  | "gentle_push"
  | "crt_monitor_lock"
  | "noir_dolly_push"
  | "speaker_pip_focus"
  | "comic_whip_snap"
  | "quantized_pan"
  | "frieze_pan"
  | "flat_overhead_draw";

export type TransitionGrammarKind =
  | "geometric_wipe"
  | "watercolor_dissolve"
  | "vhs_sync_glitch"
  | "spotlight_iris"
  | "card_slide"
  | "comic_shutter"
  | "pixel_dither"
  | "stone_curtain"
  | "marker_erase";

export type BannerStyleKind =
  | "hairline_left"
  | "ribbon_center"
  | "crt_osd"
  | "noir_slug"
  | "speaker_pill"
  | "comic_blast"
  | "rpg_quest"
  | "classical_plaque"
  | "marker_header";

export interface StyleBlockingSpec {
  kaiSlotX: number;
  miraSlotX: number;
  floorYRatio: number;
  kaiFloorYRatio?: number;
  miraFloorYRatio?: number;
  kaiScale: number;
  miraScale: number;
  propXRatio: number;
  propYRatio: number;
  propScale: number;
  stageLeftRatio: number;
  stageRightRatio: number;
  miraMode: "stage" | "pip_monitor" | "avatar_pod" | "split_panel";
}

export interface StyleCameraSpec {
  behavior: CameraBehaviorKind;
  zoomRange: [number, number];
  panRangeX: [number, number];
  letterboxRatio: number;
  vignette: number;
}

export interface StyleMotionSpec {
  tempo: "deliberate" | "warm" | "broadcast" | "tense" | "snappy" | "frenetic" | "retro_step" | "majestic" | "sketch_draw";
  stepOnFps: number | null;
  springOvershoot: number;
  transition: TransitionGrammarKind;
}

export interface StyleTreatmentSpec {
  limbWidth: number;
  handStyle: "round" | "white_glove" | "none";
  hairTufts: boolean;
  dotEyes: boolean;
  eyebrowMood: "neutral" | "raised" | "focused";
  costume: "minimal" | "casual" | "anchor" | "trench" | "host" | "comic" | "pixel" | "hellenic" | "sketch";
}

export interface StyleGrammarSpec {
  styleId: string;
  repoStyleId: string;
  label: string;
  layoutMode: StyleLayoutMode;
  shotRecipeRefs: string[];
  blocking: StyleBlockingSpec;
  camera: StyleCameraSpec;
  motion: StyleMotionSpec;
  treatment: StyleTreatmentSpec;
  bannerStyle: BannerStyleKind;
}

/**
 * Deterministic 32-bit FNV-1a string hash. Never uses Math.random().
 */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG derived from integer or string seed.
 */
export function createSeededRng(seed: number | string): () => number {
  let state = typeof seed === "string" ? hashSeed(seed) : (seed >>> 0);
  if (state === 0) state = 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Distinct per-style directing grammars for stickman-video-director B1..B9 styles,
 * integrating shot-recipe structures from skills/motion-graphics-studio/references/shot-recipes/.
 */
export const STYLE_GRAMMARS: Record<string, StyleGrammarSpec> = {
  "minimal-line": {
    styleId: "minimal-line",
    repoStyleId: "B1",
    label: "Minimal Line Art",
    layoutMode: "editorial_asymmetric",
    shotRecipeRefs: ["reveal/brand-ink-open", "sequence/list-reveal", "camera-and-depth/front-on"],
    blocking: {
      kaiSlotX: 0.16,
      miraSlotX: 0.43,
      floorYRatio: 0.78,
      kaiScale: 1.18,
      miraScale: 1.16,
      propXRatio: 0.72,
      propYRatio: 0.56,
      propScale: 0.94,
      stageLeftRatio: 0.08,
      stageRightRatio: 0.92,
      miraMode: "stage",
    },
    camera: {
      behavior: "static_editorial",
      zoomRange: [1, 1],
      panRangeX: [0, 0],
      letterboxRatio: 0,
      vignette: 0,
    },
    motion: {
      tempo: "deliberate",
      stepOnFps: null,
      springOvershoot: 0,
      transition: "geometric_wipe",
    },
    treatment: {
      limbWidth: 2.8,
      handStyle: "none",
      hairTufts: true,
      dotEyes: false,
      eyebrowMood: "neutral",
      costume: "minimal",
    },
    bannerStyle: "hairline_left",
  },
  "colorful-sketch": {
    styleId: "colorful-sketch",
    repoStyleId: "B2",
    label: "Colorful Hand-Drawn",
    layoutMode: "storybook_parallax",
    shotRecipeRefs: ["camera-and-depth/depth-layer-moves", "reveal/blur-slide"],
    blocking: {
      kaiSlotX: 0.28,
      miraSlotX: 0.72,
      floorYRatio: 0.75,
      kaiScale: 1.28,
      miraScale: 1.26,
      propXRatio: 0.50,
      propYRatio: 0.60,
      propScale: 1.0,
      stageLeftRatio: 0.06,
      stageRightRatio: 0.94,
      miraMode: "stage",
    },
    camera: {
      behavior: "gentle_push",
      zoomRange: [1.0, 1.055],
      panRangeX: [-0.01, 0.015],
      letterboxRatio: 0,
      vignette: 0.05,
    },
    motion: {
      tempo: "warm",
      stepOnFps: 15,
      springOvershoot: 0.06,
      transition: "watercolor_dissolve",
    },
    treatment: {
      limbWidth: 3.9,
      handStyle: "round",
      hairTufts: false,
      dotEyes: true,
      eyebrowMood: "raised",
      costume: "casual",
    },
    bannerStyle: "ribbon_center",
  },
  "retro-tv": {
    styleId: "retro-tv",
    repoStyleId: "B3",
    label: "Retro TV",
    layoutMode: "crt_broadcast",
    shotRecipeRefs: ["compare-contrast/brand-frame-snap", "rhythm-density/beat-cut-moves"],
    blocking: {
      kaiSlotX: 0.30,
      miraSlotX: 0.74,
      floorYRatio: 0.74,
      kaiFloorYRatio: 0.74,
      miraFloorYRatio: 0.62,
      kaiScale: 1.22,
      miraScale: 1.12,
      propXRatio: 0.48,
      propYRatio: 0.59,
      propScale: 0.86,
      stageLeftRatio: 0.11,
      stageRightRatio: 0.89,
      miraMode: "pip_monitor",
    },
    camera: {
      behavior: "crt_monitor_lock",
      zoomRange: [1.0, 1.015],
      panRangeX: [0, 0],
      letterboxRatio: 0.04,
      vignette: 0.34,
    },
    motion: {
      tempo: "broadcast",
      stepOnFps: 15,
      springOvershoot: 0.03,
      transition: "vhs_sync_glitch",
    },
    treatment: {
      limbWidth: 3.8,
      handStyle: "round",
      hairTufts: false,
      dotEyes: false,
      eyebrowMood: "focused",
      costume: "anchor",
    },
    bannerStyle: "crt_osd",
  },
  "survival-thriller": {
    styleId: "survival-thriller",
    repoStyleId: "B4",
    label: "Survival Thriller",
    layoutMode: "noir_letterbox",
    shotRecipeRefs: ["camera-and-depth/tension-camera-moves", "focus-callout/spotlight-cone"],
    blocking: {
      kaiSlotX: 0.21,
      miraSlotX: 0.78,
      floorYRatio: 0.81,
      kaiFloorYRatio: 0.82,
      miraFloorYRatio: 0.70,
      kaiScale: 1.48,
      miraScale: 0.94,
      propXRatio: 0.51,
      propYRatio: 0.64,
      propScale: 0.95,
      stageLeftRatio: 0.05,
      stageRightRatio: 0.95,
      miraMode: "stage",
    },
    camera: {
      behavior: "noir_dolly_push",
      zoomRange: [1.0, 1.11],
      panRangeX: [-0.012, 0.024],
      letterboxRatio: 0.11,
      vignette: 0.52,
    },
    motion: {
      tempo: "tense",
      stepOnFps: null,
      springOvershoot: 0.02,
      transition: "spotlight_iris",
    },
    treatment: {
      limbWidth: 4.3,
      handStyle: "white_glove",
      hairTufts: false,
      dotEyes: false,
      eyebrowMood: "focused",
      costume: "trench",
    },
    bannerStyle: "noir_slug",
  },
  "avatar-explainer": {
    styleId: "avatar-explainer",
    repoStyleId: "B5",
    label: "Avatar Explainer",
    layoutMode: "avatar_pip_stage",
    shotRecipeRefs: ["compare-contrast/before-after-slider-scrub", "hierarchy-enumerate/card-stack"],
    blocking: {
      kaiSlotX: 0.82,
      miraSlotX: 0.85,
      floorYRatio: 0.74,
      kaiFloorYRatio: 0.67,
      miraFloorYRatio: 0.36,
      kaiScale: 1.38,
      miraScale: 1.05,
      propXRatio: 0.35,
      propYRatio: 0.58,
      propScale: 1.12,
      stageLeftRatio: 0.05,
      stageRightRatio: 0.66,
      miraMode: "avatar_pod",
    },
    camera: {
      behavior: "speaker_pip_focus",
      zoomRange: [1.0, 1.03],
      panRangeX: [0, 0],
      letterboxRatio: 0,
      vignette: 0,
    },
    motion: {
      tempo: "snappy",
      stepOnFps: null,
      springOvershoot: 0.10,
      transition: "card_slide",
    },
    treatment: {
      limbWidth: 4.2,
      handStyle: "round",
      hairTufts: true,
      dotEyes: false,
      eyebrowMood: "raised",
      costume: "host",
    },
    bannerStyle: "speaker_pill",
  },
  "meme-story": {
    styleId: "meme-story",
    repoStyleId: "B6",
    label: "Meme Story Animation",
    layoutMode: "comic_split_panels",
    shotRecipeRefs: ["rhythm-density/sakuga-timing-shift", "rhythm-density/rhythm-interrupt-moves"],
    blocking: {
      kaiSlotX: 0.25,
      miraSlotX: 0.76,
      floorYRatio: 0.77,
      kaiFloorYRatio: 0.77,
      miraFloorYRatio: 0.77,
      kaiScale: 1.48,
      miraScale: 1.44,
      propXRatio: 0.50,
      propYRatio: 0.54,
      propScale: 0.92,
      stageLeftRatio: 0.04,
      stageRightRatio: 0.96,
      miraMode: "split_panel",
    },
    camera: {
      behavior: "comic_whip_snap",
      zoomRange: [1.0, 1.14],
      panRangeX: [-0.03, 0.03],
      letterboxRatio: 0,
      vignette: 0.1,
    },
    motion: {
      tempo: "frenetic",
      stepOnFps: 10,
      springOvershoot: 0.14,
      transition: "comic_shutter",
    },
    treatment: {
      limbWidth: 5.8,
      handStyle: "round",
      hairTufts: false,
      dotEyes: false,
      eyebrowMood: "focused",
      costume: "comic",
    },
    bannerStyle: "comic_blast",
  },
  "pixel-theater": {
    styleId: "pixel-theater",
    repoStyleId: "B7",
    label: "Pixel Theater",
    layoutMode: "pixel_rpg_stage",
    shotRecipeRefs: ["rhythm-density/sakuga-timing-shift", "sequence/canvas-materialize-moves"],
    blocking: {
      kaiSlotX: 0.21,
      miraSlotX: 0.74,
      floorYRatio: 0.74,
      kaiScale: 1.0,
      miraScale: 1.0,
      propXRatio: 0.49,
      propYRatio: 0.62,
      propScale: 1.0,
      stageLeftRatio: 0.04,
      stageRightRatio: 0.96,
      miraMode: "stage",
    },
    camera: {
      behavior: "quantized_pan",
      zoomRange: [1, 1],
      panRangeX: [-0.02, 0.02],
      letterboxRatio: 0,
      vignette: 0.16,
    },
    motion: {
      tempo: "retro_step",
      stepOnFps: 8,
      springOvershoot: 0,
      transition: "pixel_dither",
    },
    treatment: {
      limbWidth: 3.0,
      handStyle: "none",
      hairTufts: false,
      dotEyes: true,
      eyebrowMood: "neutral",
      costume: "pixel",
    },
    bannerStyle: "rpg_quest",
  },
  "greek-myth": {
    styleId: "greek-myth",
    repoStyleId: "B8",
    label: "Greek Mythology",
    layoutMode: "classical_frieze",
    shotRecipeRefs: ["camera-and-depth/steep-tilt-glide", "reveal/type-assembly-moves"],
    blocking: {
      kaiSlotX: 0.31,
      miraSlotX: 0.69,
      floorYRatio: 0.71,
      kaiFloorYRatio: 0.71,
      miraFloorYRatio: 0.71,
      kaiScale: 1.34,
      miraScale: 1.32,
      propXRatio: 0.50,
      propYRatio: 0.56,
      propScale: 0.98,
      stageLeftRatio: 0.11,
      stageRightRatio: 0.89,
      miraMode: "stage",
    },
    camera: {
      behavior: "frieze_pan",
      zoomRange: [1.02, 1.07],
      panRangeX: [-0.025, 0.025],
      letterboxRatio: 0.055,
      vignette: 0.32,
    },
    motion: {
      tempo: "majestic",
      stepOnFps: null,
      springOvershoot: 0.02,
      transition: "stone_curtain",
    },
    treatment: {
      limbWidth: 4.1,
      handStyle: "round",
      hairTufts: false,
      dotEyes: false,
      eyebrowMood: "raised",
      costume: "hellenic",
    },
    bannerStyle: "classical_plaque",
  },
  whiteboard: {
    styleId: "whiteboard",
    repoStyleId: "B9",
    label: "Whiteboard Animation",
    layoutMode: "whiteboard_drawon",
    shotRecipeRefs: ["sequence/document-typewriter-reveal", "reveal/letterspace-materialize"],
    blocking: {
      kaiSlotX: 0.18,
      miraSlotX: 0.82,
      floorYRatio: 0.79,
      kaiScale: 1.24,
      miraScale: 1.24,
      propXRatio: 0.50,
      propYRatio: 0.59,
      propScale: 1.06,
      stageLeftRatio: 0.05,
      stageRightRatio: 0.95,
      miraMode: "stage",
    },
    camera: {
      behavior: "flat_overhead_draw",
      zoomRange: [1.0, 1.015],
      panRangeX: [0, 0],
      letterboxRatio: 0,
      vignette: 0,
    },
    motion: {
      tempo: "sketch_draw",
      stepOnFps: 12,
      springOvershoot: 0,
      transition: "marker_erase",
    },
    treatment: {
      limbWidth: 3.6,
      handStyle: "round",
      hairTufts: true,
      dotEyes: false,
      eyebrowMood: "raised",
      costume: "sketch",
    },
    bannerStyle: "marker_header",
  },
};

export function getStyleGrammar(styleId: string): StyleGrammarSpec {
  return STYLE_GRAMMARS[styleId] ?? STYLE_GRAMMARS["minimal-line"];
}

/**
 * Quantizes time according to the style's stepping rhythm (e.g., 10fps on-3s for meme-story,
 * 8fps retro step for pixel-theater).
 */
export function quantizeTimeForGrammar(timeMs: number, grammar: StyleGrammarSpec): number {
  const stepFps = grammar.motion.stepOnFps;
  if (!stepFps || stepFps <= 0) return timeMs;
  const stepMs = 1000 / stepFps;
  return Math.floor(timeMs / stepMs) * stepMs;
}

export interface ComputedGrammarCamera {
  scale: number;
  tx: number;
  ty: number;
  tiltRad: number;
}

export function computeGrammarCamera(
  grammar: StyleGrammarSpec,
  cameraHint: string,
  progress: number,
  timeMs: number,
  width: number,
  height: number,
): ComputedGrammarCamera {
  const p = Math.max(0, Math.min(1, progress));
  const eased = easeOutCubic(p);
  const [z0, z1] = grammar.camera.zoomRange;
  const [px0, px1] = grammar.camera.panRangeX;

  switch (grammar.camera.behavior) {
    case "static_editorial":
      return { scale: 1, tx: 0, ty: 0, tiltRad: 0 };
    case "gentle_push": {
      const s = z0 + (z1 - z0) * eased;
      const pan = (px0 + (px1 - px0) * eased) * width;
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2 - pan * 0.5,
        ty: (-height * (s - 1)) / 2,
        tiltRad: 0,
      };
    }
    case "crt_monitor_lock": {
      const s = z0 + (z1 - z0) * Math.sin(p * Math.PI);
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2,
        ty: (-height * (s - 1)) / 2,
        tiltRad: 0,
      };
    }
    case "noir_dolly_push": {
      const bonus = cameraHint === "closeup" ? 0.03 : 0;
      const s = z0 + (z1 - z0 + bonus) * eased;
      const drift = (px0 + (px1 - px0) * eased) * width;
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2 - drift,
        ty: (-height * (s - 1)) / 2,
        tiltRad: -0.008 * Math.sin(eased * Math.PI),
      };
    }
    case "speaker_pip_focus":
      return {
        scale: 1 + 0.018 * eased,
        tx: (-width * 0.018 * eased) / 2,
        ty: (-height * 0.018 * eased) / 2,
        tiltRad: 0,
      };
    case "comic_whip_snap": {
      // Three-step rhythm-interrupt-moves punch-in (1.0 -> 1.06 -> 1.14) with 2f settle
      const s = p < 0.3 ? z0 : p < 0.65 ? (z0 + z1) * 0.5 : z1;
      const whipX = p < 0.15 ? Math.sin(p * Math.PI * 6) * width * 0.012 : 0;
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2 + whipX,
        ty: (-height * (s - 1)) / 2,
        tiltRad: p > 0.65 ? 0.009 : -0.006,
      };
    }
    case "quantized_pan": {
      const qTime = quantizeTimeForGrammar(timeMs, grammar);
      const qPhase = Math.sin((qTime / 1000) * 1.4);
      const pan = Math.round(qPhase * width * 0.008);
      return { scale: 1, tx: pan, ty: 0, tiltRad: 0 };
    }
    case "frieze_pan": {
      const s = z0 + (z1 - z0) * eased;
      const pan = (px0 + (px1 - px0) * eased) * width;
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2 - pan,
        ty: (-height * (s - 1)) / 2,
        tiltRad: 0,
      };
    }
    case "flat_overhead_draw":
    default: {
      const s = z0 + (z1 - z0) * eased;
      return {
        scale: s,
        tx: (-width * (s - 1)) / 2,
        ty: (-height * (s - 1)) / 2,
        tiltRad: 0,
      };
    }
  }
}

export interface ComputedGrammarBlocking {
  kaiX: number;
  kaiFootY: number;
  kaiScale: number;
  miraX: number;
  miraFootY: number;
  miraScale: number;
  propCenterX: number;
  propCenterY: number;
  propScale: number;
  hasMira: boolean;
}

export function computeGrammarBlocking(
  grammar: StyleGrammarSpec,
  actors: StoryActor[],
  activeSpeaker: string | null | undefined,
  width: number,
  height: number,
): ComputedGrammarBlocking {
  const b = grammar.blocking;
  const hasMira = actors.length > 1 || b.miraMode !== "stage";
  const spk = (activeSpeaker ?? "").toLowerCase();

  // In avatar_explainer, swap prominent pod Y/scale smoothly when Mira speaks vs Kai!
  let kaiFootY = (b.kaiFloorYRatio ?? b.floorYRatio) * height;
  let miraFootY = (b.miraFloorYRatio ?? b.floorYRatio) * height;
  let kaiScale = b.kaiScale;
  let miraScale = b.miraScale;
  let kaiX = b.kaiSlotX * width;
  let miraX = b.miraSlotX * width;

  if (grammar.layoutMode === "avatar_pip_stage" && spk === "mira") {
    [kaiFootY, miraFootY] = [miraFootY, kaiFootY];
    [kaiScale, miraScale] = [miraScale, kaiScale];
    [kaiX, miraX] = [miraX, kaiX];
  } else if (grammar.layoutMode === "editorial_asymmetric" && actors.length === 1) {
    kaiX = b.kaiSlotX * width;
  }

  return {
    kaiX,
    kaiFootY,
    kaiScale,
    miraX,
    miraFootY,
    miraScale,
    propCenterX: b.propXRatio * width,
    propCenterY: b.propYRatio * height,
    propScale: b.propScale,
    hasMira,
  };
}
