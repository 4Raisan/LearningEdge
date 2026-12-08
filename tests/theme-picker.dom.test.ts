import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const playwrightPath = [
  "playwright",
  "C:/Users/4Raisan/node_modules/playwright",
].find((candidate) => {
  try {
    require.resolve(candidate);
    return true;
  } catch {
    return false;
  }
});

const chromeExecutable = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((p) => fs.existsSync(p));

describe("DOM Integration: ThemePicker Persistence & Knowledge Graph Deselect", () => {
  let server: ViteDevServer | null = null;
  let baseUrl = "";
  let browser: {
    newPage: () => Promise<any>;
    close: () => Promise<void>;
  } | null = null;

  beforeAll(async () => {
    if (!playwrightPath) {
      throw new Error("Playwright package could not be resolved for DOM tests.");
    }
    const projectRoot = path.resolve(__dirname, "..");
    server = await createServer({
      root: projectRoot,
      logLevel: "silent",
      server: { host: "127.0.0.1", port: 0, strictPort: false },
    });
    await server.listen();
    const resolvedUrl = server.resolvedUrls?.local?.[0];
    const addr = server.httpServer?.address();
    baseUrl =
      resolvedUrl?.replace(/\/$/, "") ??
      (addr && typeof addr !== "string" ? `http://127.0.0.1:${addr.port}` : "");
    if (!baseUrl) {
      throw new Error("Failed to resolve Vite test server URL.");
    }

    const { chromium } = require(playwrightPath);
    browser = await chromium.launch({
      headless: true,
      ...(chromeExecutable ? { executablePath: chromeExecutable } : {}),
      args: ["--no-sandbox", "--disable-gpu"],
    });
  }, 30000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("renders built-in and runtime-registered themes, persists selection via Preferences, and rejects unknown names", async () => {
    const page = await browser!.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: "networkidle" });

      const trigger = page.locator('button[aria-haspopup="listbox"]');
      await trigger.waitFor({ state: "visible" });
      expect(await trigger.innerText()).toContain("Paper");

      await trigger.click();
      const listbox = page.locator('[role="listbox"]');
      const listboxText = await listbox.innerText();
      expect(listboxText.toLowerCase()).toContain("learningedge · built-in explainer themes (7)");
      expect(listboxText.toLowerCase()).not.toContain("b1–b9 code engine");
      expect(await page.locator('[role="listbox"] img').count()).toBe(0);

      const options = page.locator('[role="listbox"] [role="option"]');
      expect(await options.count()).toBe(7);

      // Register a theme at runtime and verify ThemePicker renders it reactively in Educator mode
      const themeModUrl = "/frontend/lib/renderer/theme.ts";
      await page.evaluate(async (url: string) => {
        const mod = await new Function("u", "return import(u)")(url);
        mod.registerTheme(
          "runtime-lab",
          {
            mode: "dark",
            color: { bg0: "#171426", panel: "#231e38", ink: "#f3f0ff", amber: "#f59e0b" },
            glow: 0,
            bg: { kind: "flat", vignette: 0.15 },
          },
          { label: "Runtime Lab", tagline: "Injected in DOM" }
        );
      }, themeModUrl);

      expect(await options.count()).toBe(8);
      const runtimeOpt = page.locator('[role="option"]', { hasText: "Runtime Lab" });
      await runtimeOpt.click();

      expect(await trigger.innerText()).toContain("Runtime Lab");
      const persistedRuntime = await page.evaluate(() => ({
        videoTheme: localStorage.getItem("video-theme"),
        prefs: JSON.parse(localStorage.getItem("studio-models") ?? "{}"),
      }));
      expect(persistedRuntime.videoTheme).toBe("runtime-lab");
      expect(persistedRuntime.prefs.videoTheme).toBe("runtime-lab");

      // Choose a built-in ported theme and verify Preferences persistence across reload
      await trigger.click();
      await page.locator('[role="option"]', { hasText: "Blueprint" }).click();
      expect(await trigger.innerText()).toContain("Blueprint");

      await page.reload({ waitUntil: "networkidle" });
      await trigger.waitFor({ state: "visible" });
      expect(await trigger.innerText()).toContain("Blueprint");

      // Switch to Creator mode: scopes picker to kaomei B1-B9 + A1-A9 with distinct SVG thumbnails & per-character voice selectors
      await page.getByRole("button", { name: "Creator" }).click();
      expect(await trigger.innerText()).toContain("Whiteboard");
      await page.getByLabel("Kai voice").waitFor({ state: "visible" });
      await page.getByLabel("Mira voice").waitFor({ state: "visible" });

      await trigger.click();
      const creatorText = await listbox.innerText();
      expect(creatorText.toLowerCase()).toContain("stickman video director · kaomei (mit · b1–b9 code engine)");
      expect(creatorText.toLowerCase()).toContain("stickman video director · kaomei (mit · a1–a9 external ai prompt export)");
      expect(creatorText).toContain("Greek Mythology");
      expect(creatorText).toContain("Studio Ghibli");
      expect(await options.count()).toBe(18);
      expect(await page.locator('[role="listbox"] img').count()).toBe(0);

      // Verify inline SVG thumbnails across B1..B9 are not identical shapes
      const svgMarkups = await page
        .locator('[role="listbox"] [role="option"] svg')
        .evaluateAll((els: Element[]) => els.slice(0, 9).map((el) => el.innerHTML));
      expect(new Set(svgMarkups).size).toBe(9);

      // Selecting Mode A8 opens the external AI prompt export drawer without corrupting local theme
      await page.locator('[role="option"]', { hasText: "Studio Ghibli" }).click();
      await page.getByRole("region", { name: "Mode A External AI Prompt Export" }).waitFor({ state: "visible" });

      // Switch back to Educator mode cleanly before persistence checks
      await page.getByRole("button", { name: "Educator" }).click();
      expect(await trigger.innerText()).toContain("Blueprint");

      const persistedBlueprint = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("studio-models") ?? "{}")
      );
      expect(persistedBlueprint.videoTheme).toBe("blueprint");

      // Verify unknown theme names are rejected both in strict token resolver and persisted storage
      const strictErrorName = await page.evaluate(async (url: string) => {
        const mod = await new Function("u", "return import(u)")(url);
        try {
          mod.resolveThemeTokens("unknown-theme-xyz", undefined, undefined, { strict: true });
          return null;
        } catch (err) {
          return err instanceof Error ? err.name : String(err);
        }
      }, themeModUrl);
      expect(strictErrorName).toBe("UnknownVideoThemeError");

      await page.evaluate(() => {
        localStorage.setItem("video-theme", "unknown-theme-xyz");
        const cur = JSON.parse(localStorage.getItem("studio-models") ?? "{}");
        cur.videoTheme = "unknown-theme-xyz";
        localStorage.setItem("studio-models", JSON.stringify(cur));
      });
      await page.reload({ waitUntil: "networkidle" });
      await trigger.waitFor({ state: "visible" });
      expect(await trigger.innerText()).toContain("Paper");
      const afterRejection = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("studio-models") ?? "{}")
      );
      expect(afterRejection.videoTheme).toBe("paper");
    } finally {
      await page.close();
    }
  }, 30000);

  it("loads Knowledge Graph without forced selection and clears focus on outside click or Escape", async () => {
    const page = await browser!.newPage();
    try {
      await page.addInitScript(() => {
        const mockSnapshot = {
          concepts: [
            {
              id: "c-attn",
              label: "Self Attention",
              summary: "Computes token compatibility weights across sequences.",
              aliases: [],
              links: [{ id: "l1", lecture_id: "lec-nlp", source_refs: ["s1"] }],
            },
            {
              id: "c-pos",
              label: "Positional Encoding",
              summary: "Injects sequence order into token embeddings.",
              aliases: [],
              links: [{ id: "l2", lecture_id: "lec-nlp", source_refs: ["s2"] }],
            },
            {
              id: "c-ffn",
              label: "Feed Forward Layer",
              summary: "Applies position-wise non-linear transformations.",
              aliases: [],
              links: [{ id: "l3", lecture_id: "lec-nlp", source_refs: ["s3"] }],
            },
          ],
          edges: [
            {
              id: "e1",
              from_concept_id: "c-attn",
              to_concept_id: "c-ffn",
              relation: "leads_to",
              supporting_sources: ["s1"],
            },
          ],
          dream_suggestions: [],
        };
        (window as any).__TAURI_INTERNALS__ = {
          invoke: async (cmd: string) => {
            if (cmd === "get_knowledge_graph") return mockSnapshot;
            if (cmd === "concept_markdown") return [];
            if (cmd === "run_dreaming") return [];
            if (cmd === "updater_status") {
              return {
                current_version: "0.1.0-beta.5",
                install_kind: "portable",
                state: "up_to_date",
              };
            }
            return {};
          },
          convertFileSrc: (p: string) => p,
        };
      });

      await page.goto(baseUrl, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Knowledge Graph & Dreaming" }).click();

      // Initially NO concept should be auto-selected; Dreaming button should stay enabled
      await page.getByText("Select a concept to start chatting.").waitFor({ state: "visible" });
      const checkGraphBtn = page.getByRole("button", { name: /Check graph/ });
      expect(await checkGraphBtn.isDisabled()).toBe(false);

      // Select a concept via Find input -> chat prompt reflects active selection
      const findInput = page.getByLabel("Find a concept");
      await findInput.fill("Self");
      await page.locator(".searchtools .menu button", { hasText: "Self Attention" }).click();
      await page.getByText("Ask about Self Attention").waitFor({ state: "visible" });

      // Tap empty background canvas area outside nodes -> clears selection back to whole graph
      const mapBox = await page.locator(".map").boundingBox();
      expect(mapBox).not.toBeNull();
      await page.mouse.click(mapBox!.x + 12, mapBox!.y + 12);
      await page.getByText("Select a concept to start chatting.").waitFor({ state: "visible" });

      // Also verify Escape clears selection after re-selecting
      await findInput.fill("Feed");
      await page.locator(".searchtools .menu button", { hasText: "Feed Forward Layer" }).click();
      await page.getByText("Ask about Feed Forward Layer").waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await page.getByText("Select a concept to start chatting.").waitFor({ state: "visible" });
    } finally {
      await page.close();
    }
  }, 30000);
});
