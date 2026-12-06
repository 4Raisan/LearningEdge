<script lang="ts">
 import { onMount } from "svelte";
 import { invokeTauri, isTauriRuntime } from "../tauriApi";
 import { APP_VERSION, formatBytes, formatSpeed, type UpdateCheckResult, type UpdateProgress } from "../updater";

 let checking = $state(false);
 let updating = $state(false);
 let info = $state<UpdateCheckResult | null>(null);
 let progress = $state<UpdateProgress | null>(null);
 let errorMsg = $state("");

 const displayVersion = $derived(info?.current_version ?? APP_VERSION);

 async function checkForUpdates() {
  if (!isTauriRuntime() || checking || updating) return;
  checking = true;
  errorMsg = "";
  try {
   info = await invokeTauri<UpdateCheckResult>("check_app_update");
  } catch (e) {
   errorMsg = String(e);
  } finally {
   checking = false;
  }
 }

 async function startUpdate() {
  if (!info || updating) return;
  if (info.is_portable || !info.setup_asset_url || !info.setup_asset_name) {
   try {
    await invokeTauri("open_external_url", { url: info.release_url });
   } catch (e) {
    errorMsg = String(e);
   }
   return;
  }

  updating = true;
  errorMsg = "";
  progress = {
   downloaded_bytes: 0,
   total_bytes: info.setup_asset_size ?? null,
   percent: 0,
   speed_bytes_per_sec: 0,
   stage: "downloading",
   message: null,
  };

  let unlisten: (() => void) | null = null;
  try {
   const ev = await import("@tauri-apps/api/event");
   unlisten = await ev.listen<UpdateProgress>("app-update-progress", (event) => {
    progress = event.payload;
   });
   await invokeTauri("download_and_apply_update", {
    downloadUrl: info.setup_asset_url,
    assetName: info.setup_asset_name,
    checksumsUrl: info.checksums_url ?? null,
   });
  } catch (e) {
   errorMsg = String(e);
   updating = false;
   progress = null;
  } finally {
   unlisten?.();
  }
 }

 onMount(() => {
  void checkForUpdates();
 });
</script>

<div class="update-bar" aria-live="polite">
 <span class="ver-tag" title={"LearningEdge v" + displayVersion}>v{displayVersion}</span>

 {#if updating && progress}
  {#if progress.stage === "installing"}
   <span class="update-installing">Installing &amp; restarting…</span>
  {:else}
   <div
    class="update-progress"
    title={progress.total_bytes
     ? `${formatBytes(progress.downloaded_bytes)} / ${formatBytes(progress.total_bytes)}`
     : formatBytes(progress.downloaded_bytes)}
   >
    <progress max="100" value={progress.percent}></progress>
    <span class="update-pct">{Math.round(progress.percent)}%</span>
    <span class="update-speed">{formatSpeed(progress.speed_bytes_per_sec)}</span>
   </div>
  {/if}
 {:else if checking}
  <span class="update-muted">Checking…</span>
 {:else if info?.update_available}
  <button
   type="button"
   class="update-action"
   title={info.is_portable
    ? `Open GitHub Releases to download v${info.latest_version}`
    : `Download and install v${info.latest_version} silently`}
   onclick={startUpdate}
  >
   {info.is_portable ? `Download v${info.latest_version} ↗` : `Update v${info.latest_version}`}
  </button>
 {:else if errorMsg}
  <button
   type="button"
   class="update-badge warn"
   title={errorMsg + " (Click to retry)"}
   onclick={checkForUpdates}
  >
   Update check failed
  </button>
 {:else if info}
  <button
   type="button"
   class="update-badge latest"
   title="Up to date (Click to check again)"
   onclick={checkForUpdates}
  >
   <i class="dot" aria-hidden="true"></i>Latest
  </button>
 {:else if isTauriRuntime()}
  <button type="button" class="update-badge" onclick={checkForUpdates}>Check updates</button>
 {/if}
</div>

<style>
 .update-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--border, #2b3035);
  background: var(--panel-alt, #15191b);
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
  max-width: 100%;
 }
 .ver-tag {
  font-weight: 600;
  color: var(--text, #f4f4f5);
  font-variant-numeric: tabular-nums;
 }
 .update-muted {
  color: var(--muted, #9aa4ad);
 }
 .update-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  margin: 0;
  font-size: 11.5px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted, #9aa4ad);
  cursor: pointer;
 }
 .update-badge:hover {
  border-color: var(--border, #394248);
  color: var(--text, #ffffff);
 }
 .update-badge.latest {
  color: #78dca7;
 }
 .update-badge.warn {
  color: #f3b37a;
 }
 .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #56dba4;
  flex: none;
 }
 .update-action {
  padding: 3px 9px;
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  border-radius: 999px;
  border: 1px solid #4fa880;
  background: #1c4c37;
  color: #e9fff3;
  cursor: pointer;
 }
 .update-action:hover {
  background: #236146;
 }
 .update-progress {
  display: inline-flex;
  align-items: center;
  gap: 6px;
 }
 .update-progress progress {
  width: 84px;
  height: 8px;
  accent-color: #56dba4;
 }
 .update-pct,
 .update-speed {
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  color: var(--text, #f4f4f5);
 }
 .update-speed {
  color: #78dca7;
  font-weight: 600;
 }
 .update-installing {
  color: #78dca7;
  font-weight: 600;
  font-size: 11.5px;
 }
</style>
