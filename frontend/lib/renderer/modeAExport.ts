import type { SceneSpec } from "./types";

export interface ModeAStyleDef {
  id: string;
  repoStyleId: string;
  label: string;
  tagline: string;
  visualPromptPrefix: string;
  paletteHint: string;
  motionCue: string;
}

/**
 * Official Mode A (AI Video Generation) styles from
 * kaomei/stickman-video-director (MIT) — exported as structured prompts
 * for external AI video generators rather than faked on the 2D canvas.
 */
export const MODE_A_STYLES: ModeAStyleDef[] = [
  {
    id: "a1-classic-bw",
    repoStyleId: "A1",
    label: "Classic Black & White",
    tagline: "Crisp monochrome ink animation with clean editorial staging",
    visualPromptPrefix:
      "Minimalist monochrome stickman 2D animation, clean matte off-white paper backdrop, sharp black ink linework, crisp contact shadows, single subtle crimson focal highlight.",
    paletteHint: "Off-white (#FAF9F6), charcoal ink (#171615), crimson spot accent",
    motionCue: "Measured editorial camera cuts, deliberate gesture beats, clean hold rests",
  },
  {
    id: "a2-modern-pop",
    repoStyleId: "A2",
    label: "Modern Pop",
    tagline: "Punchy flat graphic shapes, saturated accents & rhythmic motion",
    visualPromptPrefix:
      "Modern flat vector stickman motion graphic, high-contrast bold poster shapes, vibrant cobalt and amber accents, snappy easing transitions, zero muddy gradients.",
    paletteHint: "Crisp ivory, cobalt blue, warm amber, ink outlines",
    motionCue: "Punchy overshoot easing, synchronized graphic pops, crisp cut transitions",
  },
  {
    id: "a3-prehistoric-cave",
    repoStyleId: "A3",
    label: "Prehistoric Cave",
    tagline: "Ochre pigment murals on rough sandstone cave walls by torchlight",
    visualPromptPrefix:
      "Prehistoric cave painting stick-figure animation, mineral ochre, burnt umber and charcoal pigments over textured limestone wall, warm flickering firelight casting soft shadows.",
    paletteHint: "Sandstone (#8D6E52), charcoal soot (#1E1915), terracotta ochre (#C65D2E)",
    motionCue: "Organic flickering warm rim light, slow lateral stone-wall pan",
  },
  {
    id: "a4-cozy-storytelling",
    repoStyleId: "A4",
    label: "Cozy Storytelling",
    tagline: "Warm tabletop sketchbook, dappled light & calm afternoon pacing",
    visualPromptPrefix:
      "Warm cozy sketchbook stickman diorama, soft cream paper grain, dappled afternoon sunlight through window frames, muted sage and walnut ink tones, calm atmospheric depth.",
    paletteHint: "Warm parchment (#F7F0E4), walnut ink, sage green, muted clay",
    motionCue: "Gentle breathing ease, slow push-in, unhurried narration holds",
  },
  {
    id: "a5-historical-cartoon",
    repoStyleId: "A5",
    label: "Historical Cartoon",
    tagline: "Layered architectural town & woodcut-ink educational scenes",
    visualPromptPrefix:
      "Illustrated historical cartoon scene with crisp ink stickman characters, woodcut cross-hatching textures, slate rooftops and timber frames, warm archival parchment lighting.",
    paletteHint: "Archival buff (#EFE5CE), slate blue, iron-gall brown ink",
    motionCue: "Multi-plane parallax drift across historic props, measured narrative pan",
  },
  {
    id: "a6-amber-noir",
    repoStyleId: "A6",
    label: "Amber Noir",
    tagline: "Night city alleys lit by tungsten shopfronts & stark silhouettes",
    visualPromptPrefix:
      "Atmospheric amber noir animation, dark twilight street alley, glowing warm tungsten amber windows cutting across deep slate shadows, stark expressive silhouette character motion.",
    paletteHint: "Midnight slate (#0E131F), tungsten amber (#F59E0B), warm orange highlight",
    motionCue: "Moody slow tracking shot, long cast shadows, sudden backlight silhouettes",
  },
  {
    id: "a7-rubber-hose",
    repoStyleId: "A7",
    label: "Rubber Hose Animation",
    tagline: "1930s bouncy noodle-limb vintage ink-and-paint aesthetic",
    visualPromptPrefix:
      "Vintage 1930s rubber-hose stickman cartoon, cel-shaded warm gray cobblestone street, subtle film grain vignette, gloved hands, floppy elastic limb arcs, exaggerated squash and stretch.",
    paletteHint: "Vintage cel grey (#B8C0B4), sepia ink, white cartoon gloves",
    motionCue: "Continuous bounce cycle, looping arm arcs, playful slapstick windup",
  },
  {
    id: "a8-studio-ghibli",
    repoStyleId: "A8",
    label: "Studio Ghibli",
    tagline: "Lush painted skies, sunlit coastal breeze & hand-crafted depth",
    visualPromptPrefix:
      "Hand-painted gouache anime scenic background, towering cumulus clouds over Mediterranean cobalt sky, sunlit foliage and stone terrace, expressive stick-character protagonist integrated into painted light.",
    paletteHint: "Cerulean sky (#3B82F6), cloud cream, olive foliage, terracotta tiles",
    motionCue: "Sweeping breezy camera drift, wind-rippled prop motion, contemplative pauses",
  },
  {
    id: "a9-voxel-sandbox",
    repoStyleId: "A9",
    label: "Voxel Sandbox",
    tagline: "Block-world 3D voxel stage with warm volumetric lantern bounce",
    visualPromptPrefix:
      "Stylized 3D voxel block-world scene, crisp cubic geometry stick figure with glowing cube lantern, warm global illumination bouncing off stone voxel ruins and moody dusk ambient light.",
    paletteHint: "Deep twilight indigo, warm torch amber (#FBBF24), voxel stone grey",
    motionCue: "Smooth 3D diorama orbit, crisp voxel block placement pop",
  },
];

export function isModeAStyleId(id: string): boolean {
  const clean = (id ?? "").trim().toLowerCase();
  return MODE_A_STYLES.some((s) => s.id === clean || s.repoStyleId.toLowerCase() === clean);
}

export function getModeAStyleDef(id: string): ModeAStyleDef {
  const clean = (id ?? "").trim().toLowerCase();
  return (
    MODE_A_STYLES.find((s) => s.id === clean || s.repoStyleId.toLowerCase() === clean) ??
    MODE_A_STYLES[0]
  );
}

export interface ModeAScenePrompt {
  scene_id: string;
  title: string;
  visual_prompt: string;
  dialogue_beats: Array<{
    speaker: string;
    line: string;
    action_cue: string;
  }>;
}

export interface ModeAStoryboardPackage {
  schema_version: "kaomei-mode-a-export-v1";
  source_repo: "kaomei/stickman-video-director";
  license: "MIT";
  style_id: string;
  repo_style_id: string;
  style_label: string;
  aspect_ratio: "16:9" | "9:16";
  scenes: ModeAScenePrompt[];
  markdown: string;
}

function defaultBeatsForScene(scene: SceneSpec): Array<{ speaker: string; line: string; action_cue: string }> {
  const lines = scene.narration_sentences.length > 0 ? scene.narration_sentences : [scene.title];
  return lines.map((line, idx) => {
    const spk =
      scene.narration_speakers?.[idx] ??
      scene.story?.beats?.[idx]?.speaker ??
      (idx % 2 === 0 ? "Kai" : "Mira");
    const beat = scene.story?.beats?.[idx];
    const cue = beat
      ? `${beat.action.replace(/_/g, " ")} (${beat.cause} -> ${beat.effect})`
      : "Physical prop demonstration with clear cause and effect";
    return {
      speaker: spk.toUpperCase(),
      line,
      action_cue: cue,
    };
  });
}

/**
 * Generates an external AI-video prompt & storyboard export for Kaomei Mode A styles (A1–A9).
 */
export function buildModeAStoryboardPackage(
  styleId: string,
  title: string,
  scenes: SceneSpec[],
  aspectRatio: "16:9" | "9:16" = "16:9",
): ModeAStoryboardPackage {
  const style = getModeAStyleDef(styleId);
  const safeScenes =
    scenes.length > 0
      ? scenes
      : [
          {
            scene_id: "scene-01",
            base_scene_id: "scene-01",
            part_index: 1,
            part_total: 1,
            title: title || "Concept Story",
            template: "concept_reveal" as const,
            note_point_ids: [],
            source_refs: [],
            narration_sentences: [title || "Two characters exchange a concept draft across the stage."],
            items: [],
          },
        ];

  const scenePrompts: ModeAScenePrompt[] = safeScenes.map((scene) => {
    const beats = defaultBeatsForScene(scene);
    const beatSummary = beats
      .map((b, idx) => `Beat ${idx + 1} [${b.speaker}]: ${b.action_cue}`)
      .join(" | ");
    return {
      scene_id: scene.scene_id,
      title: scene.title,
      visual_prompt: `${style.visualPromptPrefix} Aspect ${aspectRatio}. Palette: ${style.paletteHint}. Camera/Motion: ${style.motionCue}. Scene: "${scene.title}". ${beatSummary}`,
      dialogue_beats: beats,
    };
  });

  const mdLines = [
    `# External AI Video Prompt Package (${style.repoStyleId} · ${style.label})`,
    `- **Source Grammar:** kaomei/stickman-video-director (MIT · Mode A Prompt Export)`,
    `- **Aspect Ratio:** ${aspectRatio}`,
    `- **Global Style Prompt:** ${style.visualPromptPrefix}`,
    `- **Palette:** ${style.paletteHint}`,
    `- **Camera & Pacing:** ${style.motionCue}`,
    ``,
    ...scenePrompts.flatMap((sp, idx) => [
      `## Scene ${idx + 1}: ${sp.title}`,
      `**Prompt:**`,
      `> ${sp.visual_prompt}`,
      ``,
      `**Voice & Action Beats:**`,
      ...sp.dialogue_beats.map(
        (b, bi) => `${bi + 1}. **${b.speaker}:** "${b.line}" _[${b.action_cue}]_`
      ),
      ``,
    ]),
  ];

  return {
    schema_version: "kaomei-mode-a-export-v1",
    source_repo: "kaomei/stickman-video-director",
    license: "MIT",
    style_id: style.id,
    repo_style_id: style.repoStyleId,
    style_label: style.label,
    aspect_ratio: aspectRatio,
    scenes: scenePrompts,
    markdown: mdLines.join("\n"),
  };
}
