<script lang="ts">
  import { MODE_A_STYLES } from "../renderer/modeAExport";
  import {
    DEFAULT_VIDEO_THEME_ID,
    getVideoThemeOptions,
    isKnownVideoTheme,
    normalizeVideoThemeId,
    subscribeThemeRegistry,
  } from "../renderer/theme";

  let {
    value = $bindable<string>(DEFAULT_VIDEO_THEME_ID),
    label = "Video theme",
    mode = "all",
    onSelectModeA,
  }: {
    value?: string;
    label?: string;
    mode?: "educator" | "creator" | "all";
    onSelectModeA?: (modeAId: string) => void;
  } = $props();

  let open = $state(false);
  let rootEl: HTMLDivElement | undefined = $state();
  let allOptions = $state(getVideoThemeOptions());

  $effect(() =>
    subscribeThemeRegistry(() => {
      allOptions = getVideoThemeOptions();
    })
  );

  let normalizedId = $derived(normalizeVideoThemeId(value || DEFAULT_VIDEO_THEME_ID));
  let selected = $derived(
    allOptions.find((opt) => opt.id === normalizedId) ?? allOptions[0]
  );

  let explainerOptions = $derived(
    mode === "creator" ? [] : allOptions.filter((opt) => opt.category !== "story")
  );
  let storyOptions = $derived(
    mode === "educator" ? [] : allOptions.filter((opt) => opt.category === "story")
  );
  let showModeAExport = $derived(mode === "creator");

  function choose(id: string) {
    if (!isKnownVideoTheme(id)) return;
    value = normalizeVideoThemeId(id);
    open = false;
  }

  function chooseModeA(modeAId: string) {
    open = false;
    onSelectModeA?.(modeAId);
  }

  function handleWindowPointerDown(e: PointerEvent) {
    if (!open || !rootEl) return;
    if (!rootEl.contains(e.target as Node)) {
      open = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && open) {
      open = false;
    }
  }
</script>

<svelte:window onpointerdown={handleWindowPointerDown} onkeydown={handleWindowKeydown} />

{#snippet storyGrammarThumb(styleId: string, bg: string, surf: string, ink: string, a1: string, a2: string)}
  <svg width="36" height="22" viewBox="0 0 36 22" fill="none" aria-hidden="true">
    <rect x="0.5" y="0.5" width="35" height="21" rx="2.5" fill={bg} stroke={surf} stroke-width="0.8" />
    {#if styleId === "minimal-line"}
      <circle cx="8" cy="8" r="2" stroke={ink} stroke-width="1.2" />
      <path d="M8 10v6M5.5 12h5" stroke={ink} stroke-width="1.2" stroke-linecap="round" />
      <rect x="17" y="4" width="15" height="14" rx="1.5" stroke={a1} stroke-width="1.1" stroke-dasharray="2 1.5" fill="none" />
      <line x1="20" y1="11" x2="29" y2="11" stroke={ink} stroke-width="1" />
    {:else if styleId === "colorful-sketch"}
      <path d="M1 16 Q10 10 19 14 T35 13 L35 21 L1 21 Z" fill={a2} opacity="0.28" />
      <circle cx="9" cy="10" r="2" fill={a1} />
      <circle cx="27" cy="10" r="2" fill={a2} />
      <rect x="14" y="9" width="8" height="6" rx="1" fill={surf} stroke={ink} stroke-width="1" />
    {:else if styleId === "retro-tv"}
      <rect x="2" y="2" width="32" height="18" rx="3" stroke={a1} stroke-width="1.2" fill="none" />
      <line x1="3" y1="7" x2="33" y2="7" stroke={a1} stroke-opacity="0.25" stroke-width="0.7" />
      <line x1="3" y1="13" x2="33" y2="13" stroke={a1} stroke-opacity="0.25" stroke-width="0.7" />
      <circle cx="11" cy="11" r="2" fill={ink} />
      <rect x="21" y="5" width="10" height="8" rx="1.2" stroke={a2} stroke-width="1" fill={surf} />
    {:else if styleId === "survival-thriller"}
      <rect x="1" y="1" width="34" height="3.5" fill="#020617" />
      <polygon points="10,4 5,19 20,19" fill={a2} opacity="0.28" />
      <circle cx="8" cy="10" r="2.5" fill={ink} />
      <path d="M8 12.5v6.5" stroke={ink} stroke-width="1.8" />
      <circle cx="28" cy="12" r="1.4" fill={a1} opacity="0.8" />
    {:else if styleId === "avatar-explainer"}
      <rect x="2.5" y="3.5" width="19" height="15" rx="2" fill={surf} stroke={a1} stroke-width="1" />
      <rect x="24" y="3.5" width="9.5" height="6.8" rx="2" fill={surf} stroke={a1} stroke-width="1.2" />
      <rect x="24" y="11.7" width="9.5" height="6.8" rx="2" fill={surf} stroke={a2} stroke-width="1" />
      <circle cx="28.7" cy="6.8" r="1.6" fill={a1} />
    {:else if styleId === "meme-story"}
      <rect x="2" y="3" width="14" height="16" rx="1.5" fill={surf} stroke={ink} stroke-width="1.2" />
      <rect x="20" y="3" width="14" height="16" rx="1.5" fill={surf} stroke={ink} stroke-width="1.2" />
      <circle cx="9" cy="9" r="2.3" fill={a1} />
      <circle cx="27" cy="9" r="2.3" fill={a2} />
      <line x1="18" y1="2" x2="18" y2="20" stroke={a1} stroke-width="1.4" />
    {:else if styleId === "pixel-theater"}
      <rect x="1" y="1" width="4" height="15" fill={a1} />
      <rect x="31" y="1" width="4" height="15" fill={a1} />
      <rect x="8" y="8" width="5" height="8" fill={a2} opacity="0.4" />
      <rect x="23" y="7" width="5" height="9" fill={a2} opacity="0.4" />
      <rect x="4" y="16.5" width="28" height="4" stroke={a2} stroke-width="0.9" fill="#080E1C" />
    {:else if styleId === "greek-myth"}
      <rect x="2.5" y="4" width="3" height="13" fill="#D8C29D" />
      <rect x="30.5" y="4" width="3" height="13" fill="#D8C29D" />
      <rect x="5" y="16.5" width="26" height="3.5" fill="#C7B599" />
      <circle cx="13" cy="10" r="1.8" fill={a2} />
      <circle cx="23" cy="10" r="1.8" fill={a1} />
    {:else}
      <rect x="2" y="2" width="32" height="18" rx="1.5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.4" />
      <path d="M9 12 Q16 6 24 12" stroke={a1} stroke-width="1.4" fill="none" />
      <rect x="10" y="17" width="16" height="1.8" rx="0.9" fill="#64748B" />
    {/if}
  </svg>
{/snippet}

<div class="theme-picker" bind:this={rootEl}>
  <span class="picker-label">{label}</span>
  <button
    type="button"
    class="trigger"
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label={`${label}: ${selected.label}`}
    onclick={() => (open = !open)}
  >
    <span
      class="mini-swatch"
      style={`background:${selected.bgPreview};border-color:${selected.accentPreview};color:${selected.inkPreview};font-family:${selected.displayFont}`}
      aria-hidden="true"
    >
      <span class="mini-card" style={`background:${selected.surfacePreview}`}>
        <i style={`background:${selected.accentPreview}`}></i>
        <b style={`color:${selected.inkPreview}`}>{selected.repoStyleId ?? "Aa"}</b>
      </span>
    </span>
    <span class="trigger-text">{selected.label}</span>
    {#if selected.category === "story"}
      <span class="story-badge">{selected.repoStyleId ?? "Story"}</span>
    {/if}
    <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  </button>

  {#if open}
    <div class="popover" role="listbox" aria-label={label}>
      {#if explainerOptions.length > 0}
        <div class="group-heading">
          LearningEdge · Built-in Explainer Themes ({explainerOptions.length})
        </div>
        {#each explainerOptions as opt (opt.id)}
          {@const active = opt.id === selected.id}
          <button
            type="button"
            class="option"
            class:active
            role="option"
            aria-selected={active}
            onclick={() => choose(opt.id)}
          >
            <span
              class="thumb"
              style={`background:${opt.bgPreview};border-color:${active ? opt.accentPreview : "rgba(148,163,184,0.32)"}`}
              aria-hidden="true"
            >
              <span class="thumb-card" style={`background:${opt.surfacePreview}`}>
                <span class="thumb-type" style={`color:${opt.inkPreview};font-family:${opt.displayFont}`}>Aa</span>
                <span class="thumb-dots">
                  <i style={`background:${opt.accentPreview}`}></i>
                  <i style={`background:${opt.accentSecondaryPreview}`}></i>
                </span>
              </span>
            </span>
            <span class="option-meta">
              <strong>{opt.label}</strong>
              <small>{opt.tagline}</small>
            </span>
            {#if active}
              <span class="check" aria-hidden="true">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            {/if}
          </button>
        {/each}
      {/if}

      {#if storyOptions.length > 0}
        <div class="group-heading" class:story-heading={explainerOptions.length > 0}>
          Stickman Video Director · kaomei (MIT · B1–B9 Code Engine)
        </div>
        {#each storyOptions as opt (opt.id)}
          {@const active = opt.id === selected.id}
          <button
            type="button"
            class="option"
            class:active
            role="option"
            aria-selected={active}
            onclick={() => choose(opt.id)}
          >
            <span
              class="thumb thumb-svg"
              style={`border-color:${active ? opt.accentPreview : "rgba(148,163,184,0.36)"}`}
              aria-hidden="true"
            >
              {@render storyGrammarThumb(
                opt.id,
                opt.bgPreview,
                opt.surfacePreview,
                opt.inkPreview,
                opt.accentPreview,
                opt.accentSecondaryPreview
              )}
            </span>
            <span class="option-meta">
              <strong>
                {#if opt.repoStyleId}<span class="repo-id-badge">{opt.repoStyleId}</span>{/if}
                {opt.label}
              </strong>
              <small>{opt.tagline}</small>
            </span>
            {#if active}
              <span class="check" aria-hidden="true">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            {/if}
          </button>
        {/each}
      {/if}

      {#if showModeAExport}
        <div class="group-heading story-heading">
          Stickman Video Director · kaomei (MIT · A1–A9 External AI Prompt Export)
        </div>
        {#each MODE_A_STYLES as ma (ma.id)}
          <button
            type="button"
            class="option"
            role="option"
            aria-selected={false}
            onclick={() => chooseModeA(ma.id)}
          >
            <span class="thumb thumb-svg" aria-hidden="true">
              <svg width="36" height="22" viewBox="0 0 36 22" fill="none">
                <rect x="0.5" y="0.5" width="35" height="21" rx="2.5" fill="#111827" stroke="#64748B" stroke-width="0.9" />
                <text x="18" y="13" text-anchor="middle" fill="#FBBF24" font-size="8.5" font-weight="700" font-family="monospace">{ma.repoStyleId}</text>
              </svg>
            </span>
            <span class="option-meta">
              <strong>
                <span class="repo-id-badge prompt-badge">{ma.repoStyleId} · PROMPT</span>
                {ma.label}
              </strong>
              <small>{ma.tagline}</small>
            </span>
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>

<style>
  .theme-picker {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .picker-label {
    font-size: 13px;
    white-space: nowrap;
  }

  .trigger {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 3px 9px 3px 5px;
    border-radius: 6px;
    border: 1px solid var(--border, #333);
    background: var(--panel, #171717);
    color: var(--text, #f0f0f0);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    min-height: 28px;
  }

  .trigger:hover {
    border-color: var(--accent, #38bdf8);
  }

  .mini-swatch {
    width: 24px;
    height: 18px;
    border-radius: 4px;
    border: 1px solid;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 2px;
    box-sizing: border-box;
    flex: none;
  }

  .mini-card {
    width: 100%;
    height: 100%;
    border-radius: 2px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 8.5px;
    line-height: 1;
  }

  .mini-card i {
    width: 4px;
    height: 4px;
    border-radius: 999px;
    flex: none;
  }

  .mini-card b {
    font-weight: 700;
  }

  .trigger-text {
    line-height: 1;
  }

  .chev {
    opacity: 0.7;
    flex: none;
  }

  .popover {
    position: absolute;
    bottom: calc(100% + 6px);
    left: 0;
    z-index: 40;
    width: min(500px, calc(100vw - 32px));
    max-height: 400px;
    overflow-y: auto;
    padding: 8px;
    border-radius: 10px;
    border: 1px solid var(--border, #334155);
    background: var(--panel, #14171f);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.52);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }

  @media (max-width: 520px) {
    .popover {
      width: 280px;
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .option {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text, #f0f0f0);
    text-align: left;
    cursor: pointer;
  }

  .option:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .option.active {
    border-color: var(--accent, #38bdf8);
    background: rgba(56, 189, 248, 0.1);
  }

  .thumb {
    width: 42px;
    height: 28px;
    border-radius: 5px;
    border: 1.5px solid;
    padding: 3px;
    box-sizing: border-box;
    display: inline-flex;
    align-items: stretch;
    flex: none;
  }

  .thumb-svg {
    padding: 1.5px;
    align-items: center;
    justify-content: center;
  }

  .thumb-card {
    width: 100%;
    border-radius: 3px;
    padding: 0 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .story-badge,
  .repo-id-badge {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(56, 189, 248, 0.16);
    color: var(--accent, #38bdf8);
    line-height: 1.3;
  }

  .repo-id-badge {
    margin-right: 4px;
    font-size: 9px;
  }

  .prompt-badge {
    background: rgba(245, 158, 11, 0.18);
    color: #fbbf24;
  }

  .group-heading {
    grid-column: 1 / -1;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted, #94a3b8);
    padding: 4px 6px 2px;
  }

  .story-heading {
    margin-top: 6px;
    padding-top: 8px;
    border-top: 1px solid rgba(148, 163, 184, 0.2);
  }

  .thumb-type {
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
  }

  .thumb-dots {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
  }

  .thumb-dots i {
    width: 5px;
    height: 5px;
    border-radius: 999px;
  }

  .option-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }

  .option-meta strong {
    font-size: 12.5px;
    font-weight: 650;
    line-height: 1.2;
  }

  .option-meta small {
    font-size: 10.5px;
    color: var(--muted, #94a3b8);
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .check {
    color: var(--accent, #38bdf8);
    display: inline-flex;
    flex: none;
  }
</style>
