import "konva/napi-backend";
import Konva from "konva";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { auditSceneLayout, computeSceneLayout, paginateScene, paginateScenes } from "../frontend/lib/renderer/layout";
import {
  adaptSvgForPalette,
  placeDiagramEdgeLabels,
  routeDiagramEdge,
  sanitizeSvgMarkup,
  type DiagramNodeBox,
} from "../frontend/lib/renderer/motionVisuals";
import { computeArmElbowBendDir, resolveStoryBeat, twoBoneIK } from "../frontend/lib/renderer/storyStage";
import { computeGrammarBlocking, createSeededRng, getStyleGrammar, STYLE_GRAMMARS } from "../frontend/lib/renderer/styleGrammar";
import { buildModeAStoryboardPackage, isModeAStyleId, MODE_A_STYLES } from "../frontend/lib/renderer/modeAExport";
import { executeCodeSceneOps, validateCodeSceneSpec } from "../frontend/lib/renderer/codeSceneSandbox";
import { drawPixelSparks } from "../frontend/lib/renderer/pixelfx";
import { computeCaptionLayout, extractCanvasRgbaBuffer, renderSceneAtTime, type NativePixelCanvasLike } from "../frontend/lib/renderer/templates";
import {
  DEFAULT_VIDEO_THEME_ID,
  mergeTokens,
  normalizeVideoThemeId,
  pal,
  registerTheme,
  resolveThemeTokens,
  THEME,
  THEME_PRESETS,
  UnknownVideoThemeError,
  unregisterTheme,
  VIDEO_THEME_OPTIONS,
  VIDEO_THEMES,
  withAlpha,
} from "../frontend/lib/renderer/theme";
import { measureChipLabel, resolvePalette } from "../frontend/lib/renderer/visualKit";
import type { SceneSpec, SentenceCue } from "../frontend/lib/renderer/types";

const denseFixturePath = path.resolve(
  __dirname,
  "../fixtures/dense_overflow_scenes.json"
);

describe("Shared Konva Scene Layout, Pagination, and Renderer", () => {
  it("splits dense concept_reveal, process_diagram, and timeline scenes without clipping or shrinking text", () => {
    const raw = fs.readFileSync(denseFixturePath, "utf8");
    const parsed = JSON.parse(raw) as { scenes: SceneSpec[] };
    expect(parsed.scenes.length).toBe(3);

    for (const orig of parsed.scenes) {
      const split = paginateScene(orig, THEME.width, THEME.height);
      expect(split.length).toBeGreaterThanOrEqual(2);

      // Every item and sentence must remain preserved across continuation parts
      const totalItems = split.reduce((acc, s) => acc + s.items.length, 0);
      expect(totalItems).toBe(orig.items.length);

      const totalSentences = split.reduce(
        (acc, s) => acc + s.narration_sentences.length,
        0
      );
      expect(totalSentences).toBeGreaterThanOrEqual(orig.narration_sentences.length);

      for (const part of split) {
        expect(part.part_total).toBe(split.length);
        const audit = auditSceneLayout(part, THEME.width, THEME.height);
        expect(audit.min_font_size).toBeGreaterThanOrEqual(18);
        expect(audit.max_overlap_count).toBe(0);
        expect(audit.out_of_bounds_count).toBe(0);
      }
    }

    const combined = paginateScenes(parsed.scenes);
    expect(combined.length).toBeGreaterThanOrEqual(6);
  });

  it("renders progressive sentence-cue reveals across all 3 templates with Konva napi-backend", () => {
    const raw = fs.readFileSync(denseFixturePath, "utf8");
    const parsed = JSON.parse(raw) as { scenes: SceneSpec[] };
    const split = paginateScenes(parsed.scenes);

    const templatesToCheck = ["concept_reveal", "process_diagram", "timeline"] as const;
    for (const tpl of templatesToCheck) {
      const scene = split.find((s) => s.template === tpl)!;
      expect(scene).toBeDefined();

      const cues: SentenceCue[] = scene.narration_sentences.map((text, idx) => ({
        sentence_index: idx,
        text,
        start_ms: idx * 2000,
        end_ms: (idx + 1) * 2000,
      }));

      const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
      const layer = new Konva.Layer({ id: "scene-layer" });
      stage.add(layer);

      renderSceneAtTime(stage, scene, 50, cues, { showCaptions: true });
      const canvasEl = layer.getNativeCanvasElement() as unknown as {
        getContext: (id: "2d") => CanvasRenderingContext2D;
      };
      const frameEarly = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );

      const laterMs = cues.length > 1 ? cues[cues.length - 1].start_ms + 350 : 2500;
      renderSceneAtTime(stage, scene, laterMs, cues, { showCaptions: true });
      const frameLate = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );

      expect(frameEarly.byteLength).toBe(THEME.width * THEME.height * 4);
      expect(Buffer.compare(frameEarly, frameLate)).not.toBe(0);
      stage.destroy();
    }
  });

  it("paginates, audits, and animates comparison_grid and recap_ladder templates", () => {
    for (const tpl of ["comparison_grid", "recap_ladder"] as const) {
      const denseScene: SceneSpec = {
        scene_id: `dense-${tpl}`,
        base_scene_id: `dense-${tpl}`,
        part_index: 1,
        part_total: 1,
        title: `${tpl} showcase`,
        subtitle: "Key contrasts and takeaways",
        template: tpl,
        note_point_ids: ["concept-1"],
        source_refs: ["source-1"],
        narration_sentences: [
          "First point compares throughput versus tail latency.",
          "Second point balances cache hit ratio against memory budget.",
          "Third point summarizes write-back coherency tradeoffs.",
          "Fourth point locks in the final engineering checklist.",
          "Fifth point wraps up with measurement guidance.",
        ],
        items: Array.from({ length: 5 }, (_, idx) => ({
          id: `${tpl}-item-${idx + 1}`,
          badge: `Point ${idx + 1}`,
          label: `Aspect ${idx + 1} · Tradeoff Analysis`,
          detail:
            "Explains concrete mechanism, performance bounds, and practical engineering implications across workloads.",
          cue_index: idx,
        })),
      };

      const parts = paginateScenes([denseScene]);
      expect(parts.length).toBeGreaterThanOrEqual(2);
      for (const part of parts) {
        const audit = auditSceneLayout(part);
        expect(audit.min_font_size).toBeGreaterThanOrEqual(THEME.minFontSize);
        expect(audit.max_overlap_count).toBe(0);
        expect(audit.out_of_bounds_count).toBe(0);
      }

      const cues: SentenceCue[] = parts[0].narration_sentences.map((text, idx) => ({
        sentence_index: idx,
        text,
        start_ms: idx * 1800,
        end_ms: (idx + 1) * 1800,
      }));
      const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
      const layer = new Konva.Layer({ id: "scene-layer" });
      stage.add(layer);
      renderSceneAtTime(stage, parts[0], 120, cues, {
        showCaptions: true,
        theme: "night",
        sceneIndex: 0,
        sceneTotal: parts.length,
        sceneDurationMs: 4000,
      });
      const canvasEl = layer.getNativeCanvasElement() as unknown as {
        getContext: (id: "2d") => CanvasRenderingContext2D;
      };
      const f1 = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );
      renderSceneAtTime(stage, parts[0], 2100, cues, {
        showCaptions: true,
        theme: "night",
        sceneIndex: 0,
        sceneTotal: parts.length,
        sceneDurationMs: 4000,
      });
      const f2 = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );
      expect(Buffer.compare(f1, f2)).not.toBe(0);
      stage.destroy();
    }
  });

  it("sanitizes inline SVGs while preserving vector geometry", () => {
    const dirty = `<svg viewBox="0 0 200 120" onload="alert(1)"><script>evil()</script><foreignObject><div>no</div></foreignObject><circle cx="60" cy="60" r="40" stroke="#38bdf8" fill="none"/></svg>`;
    const clean = sanitizeSvgMarkup(dirty);
    expect(clean).not.toBeNull();
    expect(clean!).not.toContain("<script");
    expect(clean!).not.toContain("onload");
    expect(clean!).not.toContain("foreignObject");
    expect(clean!).toContain("<circle");
    expect(clean!).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it("audits, paginates, and animates all five SceneVisual kinds in landscape and portrait", () => {
    const visualScenes: SceneSpec[] = [
      {
        scene_id: "vis-kinetic",
        base_scene_id: "vis-kinetic",
        part_index: 1,
        part_total: 1,
        title: "What Is an IP Address?",
        subtitle: "Unique network identity",
        template: "concept_reveal",
        note_point_ids: ["np-1"],
        source_refs: ["src-1"],
        narration_sentences: [
          "Every device on a network needs a unique IP address so packets reach the right destination.",
          "Without it, routers cannot tell which machine should receive incoming traffic.",
        ],
        visual_layout: "hero",
        visual: {
          kind: "kinetic_title",
          eyebrow: "NETWORK FUNDAMENTALS",
          headline: "Unique Device Identity",
          accent_word: "32-bit IPv4 / 128-bit IPv6",
          icon: "globe",
          chips: ["Routing", "Addressing", "Packets"],
        },
        items: [
          {
            id: "vk-1",
            badge: "Core",
            icon: "globe",
            stat: "4 bytes",
            label: "Unique Network ID",
            detail: "Identifies a device on a local or global network.",
            cue_index: 0,
          },
          {
            id: "vk-2",
            badge: "Why",
            icon: "router",
            label: "Guides Every Packet",
            detail: "Prevents traffic collisions across shared links.",
            cue_index: 1,
          },
        ],
      },
      {
        scene_id: "vis-diagram",
        base_scene_id: "vis-diagram",
        part_index: 1,
        part_total: 1,
        title: "How Packets Traverse Routers",
        template: "process_diagram",
        note_point_ids: ["np-2"],
        source_refs: ["src-2"],
        narration_sentences: [
          "Your laptop sends a packet with a destination IP to the local router.",
          "Each router inspects the prefix and forwards the packet toward the destination server.",
        ],
        visual_layout: "split",
        visual: {
          kind: "diagram",
          nodes: [
            { id: "n1", label: "Laptop", sublabel: "192.168.1.12", icon: "cpu", cue_index: 0 },
            { id: "n2", label: "Router", sublabel: "Gateway Hop", icon: "router", cue_index: 0 },
            { id: "n3", label: "Server", sublabel: "93.184.216.34", icon: "server", cue_index: 1 },
          ],
          edges: [
            { from: "n1", to: "n2", label: "LAN", packet: true, cue_index: 0 },
            { from: "n2", to: "n3", label: "WAN", packet: true, cue_index: 1 },
          ],
          callout: "Hop-by-hop prefix forwarding",
        },
        items: [
          { id: "vd-1", badge: "Step 1", icon: "cpu", label: "Originate Packet", detail: "Source and destination IPs are stamped in the header.", cue_index: 0 },
          { id: "vd-2", badge: "Step 2", icon: "router", label: "Forward by Prefix", detail: "Each router checks its routing table for the next hop.", cue_index: 1 },
        ],
      },
      {
        scene_id: "vis-chart",
        base_scene_id: "vis-chart",
        part_index: 1,
        part_total: 1,
        title: "IPv4 vs IPv6 Address Space",
        template: "comparison_grid",
        note_point_ids: ["np-3"],
        source_refs: ["src-3"],
        narration_sentences: [
          "IPv4 provides about 4.3 billion addresses, whereas IPv6 expands to 128-bit space.",
        ],
        visual_layout: "split",
        visual: {
          kind: "chart",
          chart_type: "bar",
          title: "Bit Width Comparison",
          bars: [
            { label: "IPv4", value: 32, suffix: "-bit" },
            { label: "IPv6", value: 128, suffix: "-bit" },
          ],
          callout: "IPv6 solves address exhaustion",
        },
        items: [
          { id: "vc-1", stat: "32-bit", icon: "chart", label: "IPv4 Space", detail: "4.3 billion addresses, now exhausted.", cue_index: 0 },
        ],
      },
      {
        scene_id: "vis-metaphor",
        base_scene_id: "vis-metaphor",
        part_index: 1,
        part_total: 1,
        title: "Street Address Analogy",
        template: "concept_reveal",
        note_point_ids: ["np-4"],
        source_refs: ["src-4"],
        narration_sentences: [
          "Just like a postal letter needs a street address to reach the right house, data needs an IP address.",
        ],
        visual_layout: "split",
        visual: {
          kind: "metaphor",
          left_label: "Postal Street Address",
          left_icon: "house",
          right_label: "Device IP Address",
          right_icon: "globe",
          connector_label: "Maps destination",
          character_pose: "point",
          caption: "Exact delivery target",
        },
        items: [
          { id: "vm-1", badge: "Analogy", icon: "house", label: "Mail Delivery", detail: "Every house on a street needs a distinct number.", cue_index: 0 },
        ],
      },
      {
        scene_id: "vis-svg",
        base_scene_id: "vis-svg",
        part_index: 1,
        part_total: 1,
        title: "Network Header Sketch",
        template: "concept_reveal",
        note_point_ids: ["np-5"],
        source_refs: ["src-5"],
        narration_sentences: [
          "Every packet wraps payload bytes behind a header holding source and destination addresses.",
        ],
        visual_layout: "split",
        visual: {
          kind: "svg_sketch",
          svg: `<svg viewBox="0 0 400 280"><rect x="30" y="70" width="140" height="120" rx="12" fill="#0c4a6e" stroke="#38bdf8" stroke-width="3"/><text x="100" y="135" fill="#f8fafc" font-size="18" text-anchor="middle" font-family="Segoe UI, sans-serif">Header (IP)</text><rect x="180" y="70" width="190" height="120" rx="12" fill="#1e1b4b" stroke="#818cf8" stroke-width="3"/><text x="275" y="135" fill="#f8fafc" font-size="18" text-anchor="middle" font-family="Segoe UI, sans-serif">Payload Data</text></svg>`,
          caption: "Packet anatomy",
        },
        items: [
          { id: "vs-1", badge: "Structure", icon: "packet", label: "Header + Payload", detail: "Routers read only the header to route the frame.", cue_index: 0 },
        ],
      },
    ];

    for (const [w, h] of [[1280, 720], [720, 1280]]) {
      const parts = paginateScenes(visualScenes, w, h);
      expect(parts.length).toBeGreaterThanOrEqual(visualScenes.length);
      for (const part of parts) {
        const audit = auditSceneLayout(part, w, h);
        expect(audit.min_font_size).toBeGreaterThanOrEqual(THEME.minFontSize);
        expect(audit.max_overlap_count).toBe(0);
        expect(audit.out_of_bounds_count).toBe(0);
      }
    }

    // Confirm animated frame progression for every SceneVisual kind
    for (const scene of visualScenes) {
      const cues: SentenceCue[] = scene.narration_sentences.map((text, idx) => ({
        sentence_index: idx,
        text,
        start_ms: idx * 1500,
        end_ms: (idx + 1) * 1500,
      }));
      const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
      const layer = new Konva.Layer({ id: "scene-layer" });
      stage.add(layer);

      renderSceneAtTime(stage, scene, 120, cues, { showCaptions: true, theme: "night" });
      const canvasEl = layer.getNativeCanvasElement() as unknown as {
        getContext: (id: "2d") => CanvasRenderingContext2D;
      };
      const early = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );

      renderSceneAtTime(stage, scene, 1800, cues, { showCaptions: true, theme: "night" });
      const late = Buffer.from(
        canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height).data
      );
      expect(Buffer.compare(early, late)).not.toBe(0);
      stage.destroy();
    }
  });

  it("renders portrait timelines in one scene, centers sparse split/comparison layouts, and drops duplicate kinetic_title on continuations", () => {
    // 1. Portrait 3-item timeline fits on a single vertical-spine page without splitting 3x
    const portraitTimeline: SceneSpec = {
      scene_id: "tl-portrait",
      base_scene_id: "tl-portrait",
      part_index: 1,
      part_total: 1,
      title: "Evolution of Key Exchange",
      template: "timeline",
      note_point_ids: ["np-1"],
      source_refs: ["src-1"],
      narration_sentences: ["In 1976 Diffie-Hellman arrived.", "In 1977 RSA launched.", "Today TLS rules."],
      items: [
        { id: "t1", badge: "1976", label: "Diffie-Hellman", detail: "Shared secret over public links.", cue_index: 0 },
        { id: "t2", badge: "1977", label: "RSA", detail: "Asymmetric encryption.", cue_index: 1 },
        { id: "t3", badge: "Today", label: "Hybrid TLS", detail: "Fast symmetric stream.", cue_index: 2 },
      ],
    };
    const tlParts = paginateScene(portraitTimeline, 720, 1280);
    expect(tlParts.length).toBe(1);
    const tlAudit = auditSceneLayout(tlParts[0], 720, 1280);
    expect(tlAudit.max_overlap_count).toBe(0);
    expect(tlAudit.out_of_bounds_count).toBe(0);

    // 2. Sparse split-layout right card & comparison_grid row are vertically centered
    const sparseSplit: SceneSpec = {
      scene_id: "sparse-split",
      base_scene_id: "sparse-split",
      part_index: 1,
      part_total: 1,
      title: "Single Card Split",
      template: "concept_reveal",
      note_point_ids: ["np-2"],
      source_refs: ["src-2"],
      narration_sentences: ["Single metric explanation."],
      visual_layout: "split",
      visual: { kind: "chart", chart_type: "metric", metric_value: 400, metric_label: "Cycles" },
      items: [{ id: "sp-1", stat: "400x", label: "Stall", detail: "RAM miss cost.", cue_index: 0 }],
    };
    const splitLayout = computeSceneLayout(sparseSplit, 1280, 720);
    expect(splitLayout.positionedItems[0].y).toBeGreaterThan(splitLayout.contentTop + 80);

    // 3. Dense kinetic_title drops duplicate hero visual on part 2+
    const denseKinetic: SceneSpec = {
      scene_id: "dense-k",
      base_scene_id: "dense-k",
      part_index: 1,
      part_total: 1,
      title: "Intro",
      template: "concept_reveal",
      note_point_ids: ["np-3"],
      source_refs: ["src-3"],
      narration_sentences: ["Sentence one.", "Sentence two.", "Sentence three."],
      visual_layout: "hero",
      visual: { kind: "kinetic_title", headline: "Intro", chips: ["A", "B"] },
      items: Array.from({ length: 4 }, (_, i) => ({
        id: `dk-${i}`,
        label: `Item ${i + 1}`,
        detail: "Long enough detail text so four items paginate cleanly across two hero/card scenes.",
        cue_index: Math.min(2, i),
      })),
    };
    const dkParts = paginateScene(denseKinetic, 1280, 720);
    expect(dkParts.length).toBeGreaterThanOrEqual(2);
    expect(dkParts[0].visual?.kind).toBe("kinetic_title");
    expect(dkParts[1].visual).toBeNull();
  });

  it("routes 2x2 cross-row and 1x3 non-adjacent diagram edges orthogonally without intersecting nodes", () => {
    const box = { x: 48, y: 160, width: 640, height: 420 };
    const nodes2x2: DiagramNodeBox[] = [
      { id: "n0", x: 200, y: 260, w: 160, h: 96, row: 0, col: 0 },
      { id: "n1", x: 520, y: 260, w: 160, h: 96, row: 0, col: 1 },
      { id: "n2", x: 200, y: 460, w: 160, h: 96, row: 1, col: 0 },
      { id: "n3", x: 520, y: 460, w: 160, h: 96, row: 1, col: 1 },
    ];

    const zRoute = routeDiagramEdge(nodes2x2[1], nodes2x2[2], nodes2x2, box, 1);
    expect(zRoute.points.length).toBe(4);
    for (let i = 1; i < zRoute.points.length; i++) {
      const dx = Math.abs(zRoute.points[i][0] - zRoute.points[i - 1][0]);
      const dy = Math.abs(zRoute.points[i][1] - zRoute.points[i - 1][1]);
      expect(dx < 1e-6 || dy < 1e-6).toBe(true);
    }
    // Horizontal gutter segment must lie cleanly between row 0 bottom (308) and row 1 top (412)
    expect(zRoute.points[1][1]).toBeGreaterThan(nodes2x2[1].y + nodes2x2[1].h / 2);
    expect(zRoute.points[1][1]).toBeLessThan(nodes2x2[2].y - nodes2x2[2].h / 2);

    const nodes1x3: DiagramNodeBox[] = [
      { id: "a", x: 160, y: 360, w: 140, h: 90, row: 0, col: 0 },
      { id: "b", x: 360, y: 360, w: 140, h: 90, row: 0, col: 1 },
      { id: "c", x: 560, y: 360, w: 140, h: 90, row: 0, col: 2 },
    ];
    const uRoute = routeDiagramEdge(nodes1x3[0], nodes1x3[2], nodes1x3, box, 0);
    expect(uRoute.points.length).toBe(4);
    for (let i = 1; i < uRoute.points.length; i++) {
      const dx = Math.abs(uRoute.points[i][0] - uRoute.points[i - 1][0]);
      const dy = Math.abs(uRoute.points[i][1] - uRoute.points[i - 1][1]);
      expect(dx < 1e-6 || dy < 1e-6).toBe(true);
    }
    // Horizontal bypass lane must stay strictly above intermediate node b
    expect(uRoute.points[1][1]).toBeLessThan(nodes1x3[1].y - nodes1x3[1].h / 2);
  });

  it("extractCanvasRgbaBuffer returns byte-for-byte identical RGBA pixels to getImageData", () => {
    const sample: SceneSpec = {
      scene_id: "rgba-parity",
      base_scene_id: "rgba-parity",
      part_index: 1,
      part_total: 1,
      title: "RGBA Parity Test",
      template: "process_diagram",
      note_point_ids: ["np-1"],
      source_refs: ["src-1"],
      narration_sentences: ["Fast path parity check."],
      visual_layout: "split",
      visual: {
        kind: "diagram",
        nodes: [
          { id: "n0", label: "Ingress" },
          { id: "n1", label: "Router" },
          { id: "n2", label: "Worker" },
          { id: "n3", label: "Store" },
        ],
        edges: [
          { from: "n0", to: "n1" },
          { from: "n1", to: "n2", label: "dispatch" },
          { from: "n2", to: "n3" },
        ],
      },
      items: [{ id: "it-1", label: "Clean Routing", detail: "Orthogonal Z-bend verified.", cue_index: 0 }],
    };

    const cues: SentenceCue[] = [
      { sentence_index: 0, text: "Fast path parity check.", start_ms: 0, end_ms: 2500 },
    ];
    const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
    const layer = new Konva.Layer({ id: "scene-layer", listening: false });
    stage.add(layer);

    renderSceneAtTime(stage, sample, 1200, cues, { showCaptions: true, theme: "night" });
    const canvasEl = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
    const direct = extractCanvasRgbaBuffer(canvasEl, THEME.width, THEME.height);
    const img = canvasEl.getContext("2d").getImageData(0, 0, THEME.width, THEME.height);
    const copy = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);

    expect(direct.byteLength).toBe(copy.byteLength);
    expect(Buffer.compare(Buffer.from(direct), copy)).toBe(0);
    stage.destroy();
  });

  it("enforces studio token contract, WCAG contrast, layout audits, and distinct pixel output across all presets", () => {
    expect(DEFAULT_VIDEO_THEME_ID).toBe("paper");
    expect(normalizeVideoThemeId("")).toBe("paper");
    expect(normalizeVideoThemeId("night")).toBe("midnight");
    expect(normalizeVideoThemeId("light")).toBe("paper");
    expect(normalizeVideoThemeId("chalkboard")).toBe("chalk");
    expect(normalizeVideoThemeId("warm-print")).toBe("ember");
    expect(normalizeVideoThemeId("ember")).toBe("ember");
    expect(normalizeVideoThemeId("blueprint")).toBe("blueprint");
    expect(normalizeVideoThemeId("forest")).toBe("forest");

    expect(VIDEO_THEME_OPTIONS).toHaveLength(16);
    expect(THEME_PRESETS.paper.glow).toBe(0);
    expect(THEME_PRESETS.paper.surface.chip).toBe("solid");
    expect(THEME_PRESETS.chalk.glow).toBe(0);
    expect(THEME_PRESETS.brutalist.surface.radius).toBe(0);
    expect(THEME_PRESETS.brutalist.surface.hardShadow).toBe(true);
    expect(THEME_PRESETS.brutalist.glow).toBe(0);
    expect(THEME_PRESETS.forest.glow).toBe(0);

    // Legibility floor checks at 720p & 1080p
    expect(THEME.titleFontSize).toBeGreaterThanOrEqual(Math.round(THEME.height * 0.05));
    expect(THEME.subtitleFontSize).toBeGreaterThanOrEqual(Math.round(THEME.height * 0.03));
    expect(THEME.detailFontSize).toBeGreaterThanOrEqual(Math.round(THEME.height * 0.03));

    const parseHex = (hex: string): [number, number, number] => {
      const h = hex.replace("#", "");
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16),
      ];
    };
    const relLum = ([r, g, b]: [number, number, number]): number => {
      const lin = [r, g, b].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    };
    const contrast = (hexA: string, hexB: string): number => {
      const la = relLum(parseHex(hexA));
      const lb = relLum(parseHex(hexB));
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };

    const requiredColorKeys = [
      "bg0",
      "panel",
      "line",
      "ink",
      "dim",
      "faint",
      "cyan",
      "teal",
      "amber",
      "magenta",
      "green",
      "red",
      "blue",
      "violet",
    ] as const;

    for (const opt of VIDEO_THEME_OPTIONS) {
      const resolved = resolveThemeTokens(opt.id);
      const t = resolved.tokens;
      expect(resolved.fellBack).toBe(false);
      expect(["dark", "light"]).toContain(t.mode);
      for (const k of requiredColorKeys) {
        expect(typeof t.color[k]).toBe("string");
        expect(t.color[k].length).toBeGreaterThan(0);
      }
      expect(resolved.fonts.display.length).toBeGreaterThan(0);
      expect(resolved.fonts.body.length).toBeGreaterThan(0);
      expect(resolved.fonts.mono.length).toBeGreaterThan(0);
      expect(typeof t.surface.fill).toBe("string");
      expect(typeof t.surface.nodeCore).toBe("string");
      expect(typeof t.bg.kind).toBe("string");
      expect(typeof t.header.kicker).toBe("string");
      expect(typeof t.caption.fill).toBe("string");
      expect(t.caption.size).toBeGreaterThanOrEqual(54);
      expect(typeof t.progress.track).toBe("string");
      expect(contrast(t.color.ink, t.color.bg0)).toBeGreaterThanOrEqual(4.5);
    }

    const denseThemeScene: SceneSpec = {
      scene_id: "theme-smoke",
      base_scene_id: "theme-smoke",
      part_index: 1,
      part_total: 1,
      title: "Asymmetric Cryptographic Key Exchange & Verification",
      subtitle: "Comparing computational hardness assumptions",
      template: "concept_reveal",
      note_point_ids: ["np-1"],
      source_refs: ["src-1"],
      narration_sentences: [
        "Public-key cryptography separates the encryption key from the decryption secret.",
        "Digital signatures prove authenticity without revealing private signing material.",
      ],
      visual_layout: "split",
      visual: {
        kind: "kinetic_title",
        eyebrow: "SECURITY FOUNDATIONS",
        headline: "Asymmetric Trust",
        accent_word: "2048-bit / Ed25519",
        icon: "shield",
        chips: ["Confidentiality", "Integrity", "Non-repudiation"],
      },
      items: [
        {
          id: "t-1",
          badge: "Key Pair",
          icon: "key",
          label: "Public Distribution + Private Custody",
          detail: "Anyone can encrypt or verify using the public key, while only the owner decrypts or signs.",
          cue_index: 0,
        },
        {
          id: "t-2",
          badge: "Verification",
          icon: "check",
          label: "Deterministic Signature Audit",
          detail: "Recipients confirm message integrity against tampering across untrusted transport networks.",
          cue_index: 1,
        },
      ],
    };

    const cuesBase: SentenceCue[] = denseThemeScene.narration_sentences.map((text, idx) => ({
      sentence_index: idx,
      text,
      start_ms: idx * 2000,
      end_ms: (idx + 1) * 2000,
    }));

    const renderedFrames = new Map<string, Buffer>();
    for (const opt of VIDEO_THEME_OPTIONS) {
      const parts = paginateScene(denseThemeScene, THEME.width, THEME.height, undefined, opt.id);
      const audit = auditSceneLayout(parts[0], THEME.width, THEME.height, undefined, opt.id);
      expect(audit.min_font_size).toBeGreaterThanOrEqual(THEME.minFontSize);
      expect(audit.max_overlap_count).toBe(0);
      expect(audit.out_of_bounds_count).toBe(0);

      const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
      const layer = new Konva.Layer({ id: "scene-layer", listening: false });
      stage.add(layer);
      renderSceneAtTime(stage, parts[0], 1100, cuesBase.slice(0, parts[0].narration_sentences.length), {
        showCaptions: true,
        theme: opt.id,
        sceneIndex: 0,
        sceneTotal: parts.length,
        sceneDurationMs: 4000,
      });

      const canvasEl = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
      const buf = Buffer.from(extractCanvasRgbaBuffer(canvasEl, THEME.width, THEME.height));
      renderedFrames.set(opt.id, buf);

      // Verify corner pixels match light stock on light explainer themes (story themes render full-bleed scenic stages)
      const resolvedOpt = resolveThemeTokens(opt.id);
      if (resolvedOpt.tokens.mode === "light" && resolvedOpt.tokens.renderStyle !== "story") {
        const cornerIdx = (12 * THEME.width + 12) * 4;
        const cornerLum = 0.2126 * buf[cornerIdx] + 0.7152 * buf[cornerIdx + 1] + 0.0722 * buf[cornerIdx + 2];
        expect(cornerLum).toBeGreaterThan(200);
      }
      stage.destroy();
    }

    const ids = VIDEO_THEME_OPTIONS.map((o) => o.id);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        expect(Buffer.compare(renderedFrames.get(ids[i])!, renderedFrames.get(ids[j])!)).not.toBe(0);
      }
    }
  });

  it("validates theme resolution order, custom registration, loud fallback, and backward alias pixel parity", () => {
    // 1. Helpers: mergeTokens, pal, withAlpha
    const merged = mergeTokens(THEME_PRESETS.paper, {
      glow: 0,
      header: { kicker: "blue" },
    });
    expect(merged.header.kicker).toBe("blue");
    expect(merged.header.rule).toBe("red");
    expect(pal("blue", THEME_PRESETS.paper.color)).toBe("#24558f");
    expect(withAlpha("#38bdf8", 0.5)).toBe("rgba(56, 189, 248, 0.5)");
    expect(withAlpha("#abc", 0.25)).toBe("rgba(170, 187, 204, 0.25)");
    expect(withAlpha("rgb(10, 20, 30)", 0.4)).toBe("rgba(10, 20, 30, 0.4)");

    // 2. Resolution precedence: preset -> themeOverrides -> legacyColors, plus customThemes inheritance
    const precedence = resolveThemeTokens(
      "paper",
      { glow: 0.2, color: { red: "#991122" } },
      { red: "#770011" }
    );
    expect(precedence.tokens.glow).toBe(0.2);
    expect(precedence.color.red).toBe("#770011");

    // Partial customThemes override on a named preset must inherit that preset (paper), not midnight
    const customInheritPaper = resolveThemeTokens("paper", undefined, undefined, {
      customThemes: { paper: { glow: 0.15 } },
    });
    expect(customInheritPaper.tokens.mode).toBe("light");
    expect(customInheritPaper.color.bg0).toBe("#f5f0e6");
    expect(customInheritPaper.tokens.glow).toBe(0.15);

    // 3. Registering & unregistering a custom project theme (and preset override via resolvePalette)
    registerTheme("studio-custom", {
      mode: "dark",
      color: { bg0: "#14101a", panel: "#211a2c", ink: "#f5f3ff", amber: "#f59e0b" },
      glow: 0,
      bg: { kind: "flat", vignette: 0.15 },
    });
    try {
      expect(normalizeVideoThemeId("studio-custom")).toBe("studio-custom");
      const custom = resolveThemeTokens("studio-custom");
      expect(custom.id).toBe("studio-custom");
      expect(custom.fellBack).toBe(false);
      expect(custom.color.bg0).toBe("#14101a");
      expect(custom.tokens.bg.kind).toBe("flat");
    } finally {
      expect(unregisterTheme("studio-custom")).toBe(true);
    }

    registerTheme("paper", { glow: 0.4, color: { red: "#7c2d12" } });
    try {
      const overriddenPal = resolvePalette("paper");
      expect(overriddenPal.glow).toBe(0.4);
      expect(overriddenPal.accentPrimary).toBe("#7c2d12");
    } finally {
      expect(unregisterTheme("paper")).toBe(true);
    }
    expect(resolvePalette("paper").glow).toBe(0);

    // 3b. Theme-aware layout font measurement supports LayoutFontPair directly (custom monospace body wraps wider)
    const monoFontPair = { display: resolveThemeTokens("blueprint").fonts.display, body: resolveThemeTokens("blueprint").fonts.mono };
    const serifFontPair = { display: resolveThemeTokens("paper").fonts.display, body: resolveThemeTokens("paper").fonts.body };
    const longLineScene: SceneSpec = {
      scene_id: "font-layout-check",
      base_scene_id: "font-layout-check",
      part_index: 1,
      part_total: 1,
      title: "Font Pair Measurement",
      template: "concept_reveal",
      note_point_ids: ["np-1"],
      source_refs: ["src-1"],
      narration_sentences: ["Font differences affect line wrapping."],
      items: [
        {
          id: "fl-1",
          label: "Wrapping Sensitivity",
          detail: "Monospace glyphs consume noticeably more horizontal advance width than proportional humanist glyphs in narrow split layouts.",
          cue_index: 0,
        },
      ],
    };
    const monoLayout = computeSceneLayout(longLineScene, THEME.width, THEME.height, undefined, monoFontPair);
    const serifLayout = computeSceneLayout(longLineScene, THEME.width, THEME.height, undefined, serifFontPair);
    expect(monoLayout.positionedItems[0].detailLines.length).toBeGreaterThanOrEqual(
      serifLayout.positionedItems[0].detailLines.length
    );

    // 4. Loud unknown theme gate (strict throws; non-strict logs console.warn + flags fellBack to paper)
    expect(() =>
      resolveThemeTokens("nonexistent-theme-xyz", undefined, undefined, { strict: true })
    ).toThrow(UnknownVideoThemeError);

    const warnOrig = console.warn;
    const warnings: string[] = [];
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      const fallback = resolveThemeTokens("nonexistent-theme-xyz");
      expect(fallback.fellBack).toBe(true);
      expect(fallback.unknownTheme).toBe("nonexistent-theme-xyz");
      expect(fallback.id).toBe("paper");
      expect(warnings.some((w) => w.includes("nonexistent-theme-xyz"))).toBe(true);
    } finally {
      console.warn = warnOrig;
    }

    // 5. Default & alias pixel parity: "" === paper === light, "night" === midnight, forest distinct
    const sample: SceneSpec = {
      scene_id: "compat-parity",
      base_scene_id: "compat-parity",
      part_index: 1,
      part_total: 1,
      title: "Backward Compatibility Check",
      template: "concept_reveal",
      note_point_ids: ["np-1"],
      source_refs: ["src-1"],
      narration_sentences: ["Existing runs keep working identically."],
      items: [
        {
          id: "it-1",
          badge: "Compat",
          label: "Preset Default",
          detail: "Empty string defaults to paper while night, light, and forest remain valid.",
          cue_index: 0,
        },
      ],
    };
    const cues: SentenceCue[] = [
      { sentence_index: 0, text: "Existing runs keep working identically.", start_ms: 0, end_ms: 3000 },
    ];
    const renderFrame = (theme?: string, extraCapSize?: number) => {
      const stage = new Konva.Stage({ width: THEME.width, height: THEME.height });
      const layer = new Konva.Layer({ id: "scene-layer", listening: false });
      stage.add(layer);
      renderSceneAtTime(stage, sample, 1200, cues, {
        showCaptions: true,
        theme,
        themeOverrides: extraCapSize ? { caption: { size: extraCapSize } } : undefined,
      });
      const canvasEl = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
      const buf = Buffer.from(extractCanvasRgbaBuffer(canvasEl, THEME.width, THEME.height));
      stage.destroy();
      return buf;
    };

    const emptyBuf = renderFrame("");
    const nightBuf = renderFrame("night");
    const midnightBuf = renderFrame("midnight");
    const lightBuf = renderFrame("light");
    const paperBuf = renderFrame("paper");
    const forestBuf = renderFrame("forest");

    expect(Buffer.compare(emptyBuf, paperBuf)).toBe(0);
    expect(Buffer.compare(lightBuf, paperBuf)).toBe(0);
    expect(Buffer.compare(nightBuf, midnightBuf)).toBe(0);
    expect(Buffer.compare(forestBuf, paperBuf)).not.toBe(0);
    // Forest top-left corner has dark emerald channel dominance (g > b >= r)
    const fIdx = (12 * THEME.width + 12) * 4;
    expect(forestBuf[fIdx + 1]).toBeGreaterThan(forestBuf[fIdx]);

    // 6. Over-long (3+/4+ line) caption clamping preserves >= 5% font height and never enters content zone
    const overLongCaption =
      "Spaced repetition schedules each recall review right before your memory trace decays too deeply, strengthening neural consolidation across expanding intervals without wasting study hours on material you already retain effortlessly over long multi-week examination cycles.";
    for (const themeId of ["paper", "midnight", "blueprint"] as const) {
      const palTheme = resolvePalette(themeId);
      const cap = computeCaptionLayout(overLongCaption, THEME.width, THEME.height, palTheme);
      expect(cap.fontSize).toBeGreaterThanOrEqual(Math.round(THEME.height * 0.05));
      expect(cap.truncated).toBe(true);
      expect(cap.lines.length).toBeLessThanOrEqual(2);
      expect(cap.lines[cap.lines.length - 1].endsWith("…")).toBe(true);
      expect(cap.boxY).toBeGreaterThanOrEqual(THEME.height - THEME.captionZoneHeight);
      expect(cap.boxY + cap.boxHeight).toBeLessThanOrEqual(THEME.height);
    }

    const oversizedCapBuf = renderFrame("paper", 84);
    expect(Buffer.compare(oversizedCapBuf, paperBuf)).not.toBe(0);
  });

  it("places dense 6-node diagram edge labels with zero overlaps and wraps long chip captions without squishing", () => {
    const stageBox = { x: 52, y: 120, width: 670, height: 440 };
    const cols = 3;
    const cellW = (stageBox.width - 40) / cols;
    const cellH = (stageBox.height - 96) / 2;
    const nodeW = Math.min(184, cellW * 0.64);
    const nodeH = Math.min(108, cellH * 0.56);
    const nodeIds = ["proc", "kernel", "ns", "cgroup", "layers", "vol"];
    const nodeBoxes: DiagramNodeBox[] = nodeIds.map((id, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      return {
        id,
        x: stageBox.x + 20 + cellW * (col + 0.5),
        y: stageBox.y + 52 + cellH * (row + 0.5),
        w: nodeW,
        h: nodeH,
        row,
        col,
      };
    });
    const byId = new Map(nodeBoxes.map((n) => [n.id, n]));
    const edgeSpecs = [
      { from: "proc", to: "kernel", label: "Shared kernel" },
      { from: "kernel", to: "ns", label: "Scopes visibility" },
      { from: "proc", to: "ns", label: "Private system view" },
      { from: "kernel", to: "cgroup", label: "Resource limits" },
      { from: "proc", to: "layers", label: "Packaged app" },
      { from: "layers", to: "vol", label: "Persist writes" },
    ];
    const inputs = edgeSpecs.map((e, idx) => {
      const routed = routeDiagramEdge(byId.get(e.from)!, byId.get(e.to)!, nodeBoxes, stageBox, idx);
      return {
        label: e.label,
        points: routed.points,
        defaultAnchor: routed.labelPos,
        color: "#2563eb",
        alpha: 1,
      };
    });

    const canvas = Konva.Util.createCanvasElement();
    canvas.width = THEME.width;
    canvas.height = THEME.height;
    const ctx = canvas.getContext("2d")!;

    const placed = placeDiagramEdgeLabels(inputs, nodeBoxes, stageBox, stageBox.y + stageBox.height - 46, ctx, {
      bodyFont: THEME.fontFamily,
    });
    expect(placed).toHaveLength(6);

    const overlaps = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
      Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx)) *
        Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by)) >
      0;

    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (const n of nodeBoxes) {
        expect(
          overlaps(a.x - a.width / 2, a.y - a.height / 2, a.width, a.height, n.x - n.w / 2, n.y - n.h / 2, n.w, n.h)
        ).toBe(false);
      }
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        expect(
          overlaps(
            a.x - a.width / 2,
            a.y - a.height / 2,
            a.width,
            a.height,
            b.x - b.width / 2,
            b.y - b.height / 2,
            b.width,
            b.height
          )
        ).toBe(false);
      }
    }

    const longChip = measureChipLabel(
      ctx,
      "The workload determines whether you need a separate kernel, a private app environment, or separate packages.",
      18,
      THEME.fontFamily,
      560
    );
    expect(longChip.width).toBeLessThanOrEqual(560);
    expect(longChip.lines.length).toBeGreaterThanOrEqual(2);
    expect(longChip.height).toBeGreaterThanOrEqual(50);
  });

  it("adapts light-colored svg_sketch text and pale strokes for light themes while preserving text inside dark boxes", () => {
    const rawSvg = `<svg viewBox="0 0 400 280">
      <rect x="20" y="30" width="150" height="200" rx="10" fill="none" stroke="#38bdf8" stroke-width="2"/>
      <text x="95" y="55" fill="#f8fafc" font-size="14" text-anchor="middle">Virtual Machine</text>
      <rect x="40" y="90" width="110" height="44" rx="6" fill="#0c4a6e" stroke="#34d399" stroke-width="2"/>
      <text x="95" y="116" fill="#f8fafc" font-size="13" text-anchor="middle">Guest Kernel</text>
      <path d="M180 130 L240 130" stroke="#fbbf24" stroke-width="3"/>
    </svg>`;
    const sanitized = sanitizeSvgMarkup(rawSvg)!;
    const brutalistPal = resolvePalette("brutalist");
    const adapted = adaptSvgForPalette(sanitized, brutalistPal);

    // Light text on transparent white surface must be darkened; text inside dark #0c4a6e box stays #f8fafc
    expect(adapted).toMatch(/Virtual Machine/);
    expect(adapted).not.toMatch(/x="95"\s+y="55"[^>]*fill="#f8fafc"/i);
    expect(adapted).toMatch(/x="95"\s+y="116"[^>]*fill="#f8fafc"/i);
    // Pale yellow #fbbf24 stroke on #ffffff surface must darken away from #fbbf24
    expect(adapted).not.toMatch(/stroke="#fbbf24"/i);

    // B1-B9 aliases resolve without fallback
    for (const [alias, canonical] of [
      ["b1", "minimal-line"],
      ["b2", "colorful-sketch"],
      ["b3", "retro-tv"],
      ["b4", "survival-thriller"],
      ["b5", "avatar-explainer"],
      ["b6", "meme-story"],
      ["b7", "pixel-theater"],
      ["b8", "greek-myth"],
      ["b9", "whiteboard"],
    ] as const) {
      expect(normalizeVideoThemeId(alias)).toBe(canonical);
      const resolved = resolveThemeTokens(canonical);
      expect(resolved.fellBack).toBe(false);
      expect(resolved.tokens.renderStyle).toBe("story");
    }
    expect(resolveThemeTokens("paper").tokens.renderStyle ?? "explainer").toBe("explainer");
    expect(resolveThemeTokens("midnight").tokens.renderStyle ?? "explainer").toBe("explainer");

    const ik = twoBoneIK(0, 0, 400, 0, 42, 40, 1);
    expect(Math.hypot(ik.endX, ik.endY)).toBeLessThanOrEqual(82);
  });

  it("resolves recurring cast and animated story beats across Git vs GitHub without slide cards", () => {
    const gitStoryScene: SceneSpec = {
      scene_id: "scene-git-story",
      base_scene_id: "scene-git-story",
      part_index: 1,
      part_total: 1,
      title: "How Git & GitHub Work Together",
      template: "comparison_grid",
      note_point_ids: ["np-1"],
      source_refs: ["src:1"],
      narration_sentences: [
        "First, Kai saves local commits offline with Git.",
        "Next, Kai pushes those revisions up to the GitHub cloud vault.",
        "Finally, Mira reviews the pull request and merges it safely.",
      ],
      items: [],
      story: {
        style_id: "greek-myth",
        setting: "desk",
        cast: [
          { id: "kai", name: "Kai", role: "builder", pose: "work", x_slot: 0.24, facing: 1 },
          { id: "mira", name: "Mira", role: "reviewer", pose: "point", x_slot: 0.76, facing: -1 },
        ],
        beats: [
          {
            cue_index: 0,
            setting: "desk",
            action: "save_local_revision",
            prop: "commit_ledger",
            cause: "Kai saves edits offline",
            effect: "Local history locks v1->v3",
            camera: "medium",
            actors: [{ id: "kai", name: "Kai", role: "builder", pose: "work", x_slot: 0.25, facing: 1 }],
          },
          {
            cue_index: 1,
            setting: "cloud_vault",
            action: "push_to_cloud",
            prop: "cloud_vault",
            cause: "Kai pushes commits up",
            effect: "Cloud vault mirrors history",
            camera: "pan_right",
            actors: [
              { id: "kai", name: "Kai", role: "builder", pose: "reach", x_slot: 0.22, facing: 1 },
              { id: "mira", name: "Mira", role: "reviewer", pose: "cheer", x_slot: 0.78, facing: -1 },
            ],
          },
          {
            cue_index: 2,
            setting: "agora",
            action: "review_and_merge",
            prop: "review_scroll",
            cause: "Mira inspects proposed diff",
            effect: "Approved & merged cleanly",
            camera: "medium",
            actors: [
              { id: "kai", name: "Kai", role: "builder", pose: "present", x_slot: 0.23, facing: 1 },
              { id: "mira", name: "Mira", role: "reviewer", pose: "point", x_slot: 0.77, facing: -1 },
            ],
          },
        ],
      },
    };
    const cues: SentenceCue[] = gitStoryScene.narration_sentences.map((text, idx) => ({
      sentence_index: idx,
      text,
      start_ms: idx * 3000,
      end_ms: (idx + 1) * 3000 - 150,
    }));

    const b0 = resolveStoryBeat(gitStoryScene, cues, 1200, 9000, "greek-myth");
    const b1 = resolveStoryBeat(gitStoryScene, cues, 4500, 9000, "greek-myth");
    const b2 = resolveStoryBeat(gitStoryScene, cues, 7800, 9000, "greek-myth");
    expect(b0.action).toBe("save_local_revision");
    expect(b1.action).toBe("push_to_cloud");
    expect(b2.action).toBe("review_and_merge");
    expect(b1.actors.length).toBe(2);
    expect(b2.actors[0].name).toBe("Kai");
    expect(b2.actors[1].name).toBe("Mira");

    for (const themeId of ["greek-myth", "whiteboard", "pixel-theater"] as const) {
      const stage = new Konva.Stage({ width: 1280, height: 720 });
      const layer = new Konva.Layer({ id: "scene-layer", listening: false });
      stage.add(layer);
      renderSceneAtTime(stage, gitStoryScene, 4600, cues, {
        showCaptions: true,
        theme: themeId,
        sceneIndex: 0,
        sceneTotal: 1,
        sceneDurationMs: 9000,
      });
      const canvas = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
      const rgba = extractCanvasRgbaBuffer(canvas, 1280, 720);
      expect(rgba.length).toBe(1280 * 720 * 4);
      stage.destroy();
    }
  });

  it("keeps Story Stage IK elbows natural and prevents bridge chasm under compare_tools fulcrum", () => {
    // Reaching left horizontally (e.g. Mira facing -1): elbow bends downward (midY > rootY)
    const leftReachBend = computeArmElbowBendDir(-80, 12, false);
    const leftReach = twoBoneIK(0, 0, -80, 12, 55, 52, leftReachBend);
    expect(leftReach.midY).toBeGreaterThan(leftReach.rootY);

    // Reaching right horizontally (e.g. Kai facing 1): elbow bends downward (midY > rootY)
    const rightReachBend = computeArmElbowBendDir(80, 12, true);
    const rightReach = twoBoneIK(0, 0, 80, 12, 55, 52, rightReachBend);
    expect(rightReach.midY).toBeGreaterThan(rightReach.rootY);

    // Resting left arm hanging vertically: elbow bows outward to the left (midX < rootX)
    const leftHangBend = computeArmElbowBendDir(-14, 90, false);
    const leftHang = twoBoneIK(0, 0, -14, 90, 55, 52, leftHangBend);
    expect(leftHang.midX).toBeLessThan(leftHang.rootX);

    // Resting right arm hanging vertically: elbow bows outward to the right (midX > rootX)
    const rightHangBend = computeArmElbowBendDir(14, 90, true);
    const rightHang = twoBoneIK(0, 0, 14, 90, 55, 52, rightHangBend);
    expect(rightHang.midX).toBeGreaterThan(rightHang.rootX);

    // Bridge setting paired with compare_tools must still render solid ground (#F3F4F6) below fulcrum
    const bridgeCompareScene: SceneSpec = {
      scene_id: "scene-bridge-compare",
      base_scene_id: "scene-bridge-compare",
      part_index: 1,
      part_total: 1,
      title: "Compare Over Bridge Setting",
      template: "comparison_grid",
      note_point_ids: ["np-1"],
      source_refs: ["src:1"],
      narration_sentences: ["Git works locally offline, whereas GitHub hosts remotely."],
      items: [],
      story: {
        style_id: "whiteboard",
        setting: "bridge",
        cast: [
          { id: "kai", name: "Kai", role: "builder", pose: "present", x_slot: 0.23, facing: 1 },
          { id: "mira", name: "Mira", role: "reviewer", pose: "point", x_slot: 0.77, facing: -1 },
        ],
        beats: [
          {
            cue_index: 0,
            setting: "bridge",
            action: "compare_tools",
            prop: "scale_balance",
            cause: "Side by side",
            effect: "Solid ground stays intact",
            camera: "wide",
            actors: [
              { id: "kai", name: "Kai", role: "builder", pose: "present", x_slot: 0.23, facing: 1 },
              { id: "mira", name: "Mira", role: "reviewer", pose: "point", x_slot: 0.77, facing: -1 },
            ],
          },
        ],
      },
    };
    const stage = new Konva.Stage({ width: 1280, height: 720 });
    const layer = new Konva.Layer({ id: "scene-layer", listening: false });
    stage.add(layer);
    renderSceneAtTime(stage, bridgeCompareScene, 1500, [], {
      showCaptions: false,
      theme: "whiteboard",
      sceneIndex: 0,
      sceneTotal: 1,
      sceneDurationMs: 4000,
    });
    const canvas = layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike;
    const rgba = extractCanvasRgbaBuffer(canvas, 1280, 720);
    // Pixel right under the fulcrum center at x=640, y=600 must be solid floor (#F3F4F6 => 243,244,246), not white chasm (#FFFFFF)
    const idx = (600 * 1280 + 640) * 4;
    expect(rgba[idx]).toBeLessThan(250);
    expect(rgba[idx + 1]).toBeLessThan(250);
    expect(rgba[idx + 2]).toBeLessThan(250);
    stage.destroy();
  });

  it("enforces distinct per-style directing grammars, deterministic RNG, and >= 5% caption legibility", () => {
    const ids = Object.keys(STYLE_GRAMMARS);
    expect(ids).toHaveLength(9);

    // 1. Every B1-B9 style has a unique layoutMode and distinct blocking/prop placement
    const layoutModes = new Set(ids.map((id) => getStyleGrammar(id).layoutMode));
    expect(layoutModes.size).toBe(9);

    const blockingSignatures = new Set(
      ids.map((id) => {
        const b = computeGrammarBlocking(
          getStyleGrammar(id),
          [
            { id: "kai", name: "Kai" },
            { id: "mira", name: "Mira" },
          ],
          "kai",
          1280,
          720,
        );
        return `${Math.round(b.kaiX)}:${Math.round(b.miraX)}:${Math.round(b.propCenterX)}:${b.kaiScale.toFixed(2)}`;
      })
    );
    expect(blockingSignatures.size).toBe(9);

    // 2. Seeded RNG produces identical streams without Math.random()
    const r1 = createSeededRng("survival-thriller:test");
    const r2 = createSeededRng("survival-thriller:test");
    for (let i = 0; i < 8; i++) {
      expect(r1()).toBe(r2());
    }

    // 3. Rendered frames are byte-identical across retries and structurally distinct across styles
    const scene: SceneSpec = {
      scene_id: "grammar-check",
      base_scene_id: "grammar-check",
      part_index: 1,
      part_total: 1,
      title: "Two-Character Message Exchange",
      template: "concept_reveal",
      note_point_ids: ["np-1"],
      source_refs: ["src:1"],
      narration_sentences: [
        "Kai passes the signed local revision to Mira across the workspace.",
        "Mira verifies the signature and confirms every requirement is complete.",
      ],
      narration_speakers: ["kai", "mira"],
      items: [{ id: "it-1", label: "Handoff", detail: "Passes signed revision" }],
      story: {
        style_id: "minimal-line",
        setting: "agora",
        cast: [
          { id: "kai", name: "Kai", role: "builder", pose: "present" },
          { id: "mira", name: "Mira", role: "reviewer", pose: "inspect" },
        ],
        beats: [
          {
            cue_index: 0,
            setting: "agora",
            action: "hand_off",
            prop: "review_scroll",
            cause: "Kai hands message",
            effect: "Mira checks notes",
            camera: "medium",
            speaker: "kai",
          },
          {
            cue_index: 1,
            setting: "agora",
            action: "review_and_merge",
            prop: "review_scroll",
            cause: "Mira verifies",
            effect: "Revision accepted",
            camera: "closeup",
            speaker: "mira",
          },
        ],
      },
    };
    const cues: SentenceCue[] = scene.narration_sentences.map((text, sentence_index) => ({
      sentence_index,
      text,
      start_ms: sentence_index * 2500,
      end_ms: (sentence_index + 1) * 2500,
      speaker: sentence_index === 0 ? "kai" : "mira",
    }));

    const renderTheme = (themeId: string) => {
      const stg = new Konva.Stage({ width: 1280, height: 720 });
      const layer = new Konva.Layer({ id: "scene-layer", listening: false });
      stg.add(layer);
      renderSceneAtTime(stg, scene, 1500, cues, {
        showCaptions: true,
        theme: themeId,
        sceneIndex: 0,
        sceneTotal: 1,
        sceneDurationMs: 5000,
      });
      const buf = extractCanvasRgbaBuffer(
        layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike,
        1280,
        720,
      );
      stg.destroy();
      return Buffer.from(buf);
    };

    const minimalA = renderTheme("minimal-line");
    const minimalB = renderTheme("minimal-line");
    expect(minimalA.equals(minimalB)).toBe(true);

    const thriller = renderTheme("survival-thriller");
    const meme = renderTheme("meme-story");
    const myth = renderTheme("greek-myth");
    expect(minimalA.equals(thriller)).toBe(false);
    expect(thriller.equals(meme)).toBe(false);
    expect(meme.equals(myth)).toBe(false);

    // 4. >= 5% frame-height caption legibility floor across themes at 720p (>= 36px)
    for (const id of ids) {
      const cap = computeCaptionLayout("Testing caption floor.", 1280, 720, resolvePalette(id));
      expect(cap.fontSize).toBeGreaterThanOrEqual(Math.round(720 * 0.05));
    }
  });

  it("supports Mode A AI prompt export (A1-A9), deterministic pixelfx, and safe CodeSceneSandbox", () => {
    // Mode A export covers all 9 A1..A9 kaomei styles cleanly
    expect(MODE_A_STYLES).toHaveLength(9);
    expect(isModeAStyleId("a8-studio-ghibli")).toBe(true);
    expect(isModeAStyleId("minimal-line")).toBe(false);
    const pkg = buildModeAStoryboardPackage("A8", "Git Workflows", []);
    expect(pkg.repo_style_id).toBe("A8");
    expect(pkg.markdown).toContain("kaomei/stickman-video-director");
    expect(pkg.scenes[0].visual_prompt).toContain("Studio Ghibli".replace("Studio Ghibli", "gouache anime"));

    // Sandbox rejects Math.random(), eval(), fetch(), and <5% illegible text
    const badScript = validateCodeSceneSpec([], "const r = Math.random(); eval('1');", 720);
    expect(badScript.valid).toBe(false);
    expect(badScript.errors.length).toBeGreaterThanOrEqual(2);

    const tinyText = validateCodeSceneSpec(
      [{ kind: "text", text: "tiny", x: 100, y: 100, color: "#111", fontSize: 18 }],
      undefined,
      720,
    );
    expect(tinyText.valid).toBe(false);

    const safeOps = [
      { kind: "rect" as const, x: 40, y: 40, w: 400, h: 120, fill: "#FAF9F6", stroke: "#171615" },
      { kind: "text" as const, text: "Legible Heading", x: 64, y: 100, color: "#171615", fontSize: 40 },
    ];
    expect(validateCodeSceneSpec(safeOps, undefined, 720).valid).toBe(true);

    // Execute sandbox + pixelfx on a Konva native canvas deterministically
    const stg = new Konva.Stage({ width: 320, height: 180 });
    const layer = new Konva.Layer();
    stg.add(layer);
    const ctx = (layer.getNativeCanvasElement() as unknown as { getContext: (id: "2d") => CanvasRenderingContext2D }).getContext("2d");
    executeCodeSceneOps(ctx, safeOps, 720);
    drawPixelSparks(ctx, 160, 90, 0.35, "test-seed");
    const rgbaA = extractCanvasRgbaBuffer(layer.getNativeCanvasElement() as unknown as NativePixelCanvasLike, 320, 180);
    expect(rgbaA.some((v) => v > 0)).toBe(true);
    stg.destroy();
  });
});
