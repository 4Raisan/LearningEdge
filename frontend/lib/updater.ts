import pkg from "../../package.json";

export const APP_VERSION: string = pkg.version;

export interface UpdateCheckResult {
  current_version: string;
  latest_version: string;
  update_available: boolean;
  is_portable: boolean;
  release_url: string;
  release_notes: string;
  setup_asset_url?: string | null;
  setup_asset_name?: string | null;
  setup_asset_size?: number | null;
  checksums_url?: string | null;
}

export interface UpdateProgress {
  downloaded_bytes: number;
  total_bytes?: number | null;
  percent: number;
  speed_bytes_per_sec: number;
  stage: "downloading" | "installing";
  message?: string | null;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) {
    return "0 KB/s";
  }
  const kb = bytesPerSec / 1024;
  if (kb < 1024) {
    return kb < 100 ? `${kb.toFixed(1)} KB/s` : `${Math.round(kb)} KB/s`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB/s`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 KB";
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}
