<script lang="ts">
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
  }: {
    value?: string;
    label?: string;
  } = $props();

  let open = $state(false);
  let rootEl: HTMLDivElement | undefined = $state();
  let options = $state(getVideoThemeOptions());

  $effect(() =>
    subscribeThemeRegistry(() => {
      options = getVideoThemeOptions();
    })
  );

  let normalizedId = $derived(normalizeVideoThemeId(value || DEFAULT_VIDEO_THEME_ID));
  let selected = $derived(
    options.find((opt) => opt.id === normalizedId) ?? options[0]
  );
  let explainerOptions = $derived(options.filter((opt) => opt.category !== "story"));
  let storyOptions = $derived(options.filter((opt) => opt.category === "story"));

  function choose(id: string) {
    if (!isKnownVideoTheme(id)) return;
    value = normalizeVideoThemeId(id);
    open = false;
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
        <b style={`color:${selected.inkPreview}`}>Aa</b>
      </span>
    </span>
    <span class="trigger-text">{selected.label}</span>
    {#if selected.category === "story"}
      <span class="story-badge">Story</span>
    {/if}
    <svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  </button>

  {#if open}
    <div class="popover" role="listbox" aria-label={label}>
      {#if explainerOptions.length > 0}
        <div class="group-heading">LearningEdge · Built-in Explainer Themes ({explainerOptions.length})</div>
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
              <span class="check" aria-hidden="true">✓</span>
            {/if}
          </button>
        {/each}
      {/if}

      {#if storyOptions.length > 0}
        <div class="group-heading story-heading">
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
              class="thumb"
              style={`background:${opt.bgPreview};border-color:${active ? opt.accentPreview : "rgba(148,163,184,0.32)"}`}
              aria-hidden="true"
            >
              <span class="thumb-story" style={`background:${opt.surfacePreview};color:${opt.inkPreview}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="5.5" r="3" />
                  <path d="M12 8.5v6.5M8 12l4-1.5 4 1.5M9 21l3-6 3 6" />
                </svg>
                <span class="thumb-dots">
                  <i style={`background:${opt.accentPreview}`}></i>
                  <i style={`background:${opt.accentSecondaryPreview}`}></i>
                </span>
              </span>
            </span>
            <span class="option-meta">
              <strong>
                {#if opt.repoStyleId}<span class="repo-id-badge">{opt.repoStyleId}</span>{/if}
                {opt.label}
              </strong>
              <small>{opt.tagline}</small>
            </span>
            {#if active}
              <span class="check" aria-hidden="true">✓</span>
            {/if}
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
    width: min(470px, calc(100vw - 32px));
    max-height: 390px;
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

  .thumb-card,
  .thumb-story {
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
    font-size: 12px;
    font-weight: 700;
    color: var(--accent, #38bdf8);
    flex: none;
  }
</style>
