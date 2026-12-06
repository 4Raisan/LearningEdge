use reqwest::Url;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::cmp::Ordering;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::Emitter;
use tokio::io::AsyncWriteExt;

const GITHUB_RELEASES_API: &str =
    "https://api.github.com/repos/4Raisan/LearningEdge/releases?per_page=15";
const GITHUB_RELEASES_PAGE: &str = "https://github.com/4Raisan/LearningEdge/releases";
const ALLOWED_ASSET_HOSTS: &[&str] = &[
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
];

pub fn current_app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

pub fn is_portable_runtime() -> bool {
    if std::env::var("LEARNINGEDGE_PORTABLE").as_deref() == Ok("1") {
        return true;
    }
    if let Ok(exe) = std::env::current_exe() {
        let lower = exe.to_string_lossy().to_ascii_lowercase();
        if lower.contains("\\portable\\") || lower.contains("/portable/") {
            return true;
        }
    }
    false
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ParsedVersion {
    major: u64,
    minor: u64,
    patch: u64,
    pre: Vec<PreSegment>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum PreSegment {
    Num(u64),
    Str(String),
}

fn parse_version(raw: &str) -> ParsedVersion {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let (core, pre_raw) = trimmed
        .split_once('-')
        .map_or((trimmed, ""), |(c, p)| (c, p));
    let mut parts = core.split('.');
    let major = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    let minor = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    let patch = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
    let pre = if pre_raw.is_empty() {
        Vec::new()
    } else {
        pre_raw
            .split('.')
            .filter(|s| !s.is_empty())
            .map(|seg| match seg.parse::<u64>() {
                Ok(n) => PreSegment::Num(n),
                Err(_) => PreSegment::Str(seg.to_ascii_lowercase()),
            })
            .collect()
    };
    ParsedVersion {
        major,
        minor,
        patch,
        pre,
    }
}

pub fn compare_versions(a: &str, b: &str) -> Ordering {
    let pa = parse_version(a);
    let pb = parse_version(b);
    match (pa.major, pa.minor, pa.patch).cmp(&(pb.major, pb.minor, pb.patch)) {
        Ordering::Equal => {}
        ord => return ord,
    }
    match (pa.pre.is_empty(), pb.pre.is_empty()) {
        (true, true) => Ordering::Equal,
        (true, false) => Ordering::Greater,
        (false, true) => Ordering::Less,
        (false, false) => {
            for (sa, sb) in pa.pre.iter().zip(pb.pre.iter()) {
                let ord = match (sa, sb) {
                    (PreSegment::Num(x), PreSegment::Num(y)) => x.cmp(y),
                    (PreSegment::Num(_), PreSegment::Str(_)) => Ordering::Less,
                    (PreSegment::Str(_), PreSegment::Num(_)) => Ordering::Greater,
                    (PreSegment::Str(x), PreSegment::Str(y)) => x.cmp(y),
                };
                if ord != Ordering::Equal {
                    return ord;
                }
            }
            pa.pre.len().cmp(&pb.pre.len())
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub is_portable: bool,
    pub release_url: String,
    pub release_notes: String,
    pub setup_asset_url: Option<String>,
    pub setup_asset_name: Option<String>,
    pub setup_asset_size: Option<u64>,
    pub checksums_url: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateProgressEvent {
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub percent: f64,
    pub speed_bytes_per_sec: f64,
    pub stage: String,
    pub message: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GithubAsset {
    name: String,
    browser_download_url: String,
    size: u64,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    html_url: String,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    assets: Vec<GithubAsset>,
}

fn select_latest_release(releases: &[GithubRelease], current: &str, is_portable: bool) -> UpdateCheckResult {
    let best = releases
        .iter()
        .filter(|r| !r.draft && !r.tag_name.trim().is_empty())
        .max_by(|a, b| compare_versions(&a.tag_name, &b.tag_name));

    let Some(rel) = best else {
        return UpdateCheckResult {
            current_version: current.to_string(),
            latest_version: current.to_string(),
            update_available: false,
            is_portable,
            release_url: GITHUB_RELEASES_PAGE.to_string(),
            release_notes: String::new(),
            setup_asset_url: None,
            setup_asset_name: None,
            setup_asset_size: None,
            checksums_url: None,
        };
    };

    let latest_clean = rel.tag_name.trim().trim_start_matches(['v', 'V']).to_string();
    let update_available = compare_versions(&latest_clean, current) == Ordering::Greater;
    let setup_asset = rel
        .assets
        .iter()
        .find(|a| a.name.to_ascii_lowercase().ends_with("setup.exe"));
    let checksums_asset = rel
        .assets
        .iter()
        .find(|a| {
            let lower = a.name.to_ascii_lowercase();
            lower.contains("sha256sums") && lower.ends_with(".txt")
        });

    UpdateCheckResult {
        current_version: current.to_string(),
        latest_version: latest_clean,
        update_available,
        is_portable,
        release_url: rel.html_url.clone(),
        release_notes: rel.body.clone().unwrap_or_default(),
        setup_asset_url: setup_asset.map(|a| a.browser_download_url.clone()),
        setup_asset_name: setup_asset.map(|a| a.name.clone()),
        setup_asset_size: setup_asset.map(|a| a.size),
        checksums_url: checksums_asset.map(|a| a.browser_download_url.clone()),
    }
}

pub(crate) fn validate_github_asset_url(raw: &str) -> Result<Url, String> {
    let url = Url::parse(raw.trim()).map_err(|e| format!("Invalid update URL: {e}"))?;
    if url.scheme() != "https" {
        return Err("Update download URL must use HTTPS".into());
    }
    let host = url.host_str().unwrap_or("").to_ascii_lowercase();
    if !ALLOWED_ASSET_HOSTS.contains(&host.as_str()) {
        return Err(format!("Disallowed update host: {host}"));
    }
    Ok(url)
}

pub(crate) fn validate_safe_exe_filename(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty()
        || trimmed.contains(['/', '\\', ':', '\0'])
        || trimmed.contains("..")
        || !trimmed.to_ascii_lowercase().ends_with(".exe")
    {
        return Err(format!("Invalid installer filename: {name}"));
    }
    Ok(trimmed.to_string())
}

pub(crate) fn extract_sha256_for_asset(sums_text: &str, asset_name: &str) -> Option<String> {
    for line in sums_text.lines() {
        let mut parts = line.split_whitespace();
        let Some(hash) = parts.next() else { continue };
        let Some(file) = parts.next() else { continue };
        let clean_file = file.trim_start_matches('*');
        if clean_file.eq_ignore_ascii_case(asset_name)
            && hash.len() == 64
            && hash.bytes().all(|b| b.is_ascii_hexdigit())
        {
            return Some(hash.to_ascii_lowercase());
        }
    }
    None
}

#[tauri::command]
pub async fn check_app_update() -> Result<UpdateCheckResult, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent(format!("LearningEdge/{}", current_app_version()))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let releases: Vec<GithubRelease> = client
        .get(GITHUB_RELEASES_API)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Update check request failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("GitHub releases returned an error: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Failed to parse GitHub releases: {e}"))?;

    Ok(select_latest_release(
        &releases,
        current_app_version(),
        is_portable_runtime(),
    ))
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://github.com/4Raisan/LearningEdge")
        || trimmed.chars().any(|c| c.is_control() || c == '"')
    {
        return Err("Only LearningEdge GitHub URLs can be opened".into());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd.exe")
            .creation_flags(0x08000000)
            .args(["/d", "/c", "start", "", trimmed])
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open browser: {e}"))
    }
    #[cfg(not(windows))]
    {
        let _ = trimmed;
        Err("External URL launch is only configured for Windows".into())
    }
}

#[cfg(windows)]
fn spawn_windows_silent_installer(
    setup_exe: &Path,
    update_dir: &Path,
    relaunch_exe: &Path,
) -> Result<(), String> {
    use std::os::windows::process::CommandExt;

    let ps_script = update_dir.join("apply-update.ps1");
    let pid = std::process::id();
    let esc = |p: &Path| p.to_string_lossy().replace('\'', "''");
    let script_body = format!(
        r#"$ErrorActionPreference = 'SilentlyContinue'
$pidToWait = {pid}
$setupExe = '{setup}'
$updateDir = '{udir}'
$relaunchExe = '{relaunch}'

Wait-Process -Id $pidToWait -Timeout 20 -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 350

$proc = Start-Process -FilePath $setupExe -ArgumentList '/S' -Wait -PassThru -WindowStyle Hidden
if ($proc -and $proc.ExitCode -eq 0) {{
    $fallbackExe = Join-Path $env:LOCALAPPDATA 'LearningEdge\learningedge.exe'
    $targetExe = if (Test-Path $relaunchExe) {{ $relaunchExe }} elseif (Test-Path $fallbackExe) {{ $fallbackExe }} else {{ $null }}
    if ($targetExe) {{
        $running = Get-Process -Name 'learningedge' -ErrorAction SilentlyContinue
        if (-not $running) {{
            Start-Process -FilePath $targetExe
        }}
    }}
}}

Remove-Item -Path $setupExe -Force -ErrorAction SilentlyContinue
Remove-Item -Path $PSCommandPath -Force -ErrorAction SilentlyContinue
Remove-Item -Path $updateDir -Force -ErrorAction SilentlyContinue
"#,
        setup = esc(setup_exe),
        udir = esc(update_dir),
        relaunch = esc(relaunch_exe),
    );
    std::fs::write(&ps_script, script_body)
        .map_err(|e| format!("Failed to write update helper script: {e}"))?;

    std::process::Command::new("powershell.exe")
        .creation_flags(0x08000000)
        .args([
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-WindowStyle",
            "Hidden",
            "-File",
        ])
        .arg(&ps_script)
        .spawn()
        .map_err(|e| format!("Failed to launch silent updater: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn download_and_apply_update(
    app: tauri::AppHandle,
    download_url: String,
    asset_name: String,
    checksums_url: Option<String>,
) -> Result<(), String> {
    if is_portable_runtime() {
        return Err("Portable builds update via the GitHub Releases page.".into());
    }

    let url = validate_github_asset_url(&download_url)?;
    let safe_name = validate_safe_exe_filename(&asset_name)?;
    let validated_sums_url = match checksums_url.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(raw) => Some(validate_github_asset_url(raw)?),
        None => None,
    };

    let update_dir = std::env::temp_dir().join("LearningEdge-update");
    tokio::fs::create_dir_all(&update_dir)
        .await
        .map_err(|e| format!("Failed to create temp update folder: {e}"))?;
    let dest_path: PathBuf = update_dir.join(&safe_name);
    let _ = tokio::fs::remove_file(&dest_path).await;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(600))
        .user_agent(format!("LearningEdge/{}", current_app_version()))
        .build()
        .map_err(|e| format!("Failed to build download client: {e}"))?;

    let mut resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Update download failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Update server error: {e}"))?;

    let total_bytes = resp.content_length();
    let mut out_file = tokio::fs::File::create(&dest_path)
        .await
        .map_err(|e| format!("Failed to create installer file: {e}"))?;

    let mut hasher = Sha256::new();
    let mut downloaded_bytes: u64 = 0;
    let started = Instant::now();
    let mut window_started = started;
    let mut window_bytes: u64 = 0;
    let mut last_emit = started;

    let _ = app.emit(
        "app-update-progress",
        UpdateProgressEvent {
            downloaded_bytes: 0,
            total_bytes,
            percent: 0.0,
            speed_bytes_per_sec: 0.0,
            stage: "downloading".into(),
            message: None,
        },
    );

    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Interrupted while downloading update: {e}"))?
    {
        out_file
            .write_all(&chunk)
            .await
            .map_err(|e| format!("Failed to write update chunk: {e}"))?;
        hasher.update(&chunk);

        let chunk_len = chunk.len() as u64;
        downloaded_bytes += chunk_len;
        window_bytes += chunk_len;

        let now = Instant::now();
        if now.duration_since(last_emit) >= Duration::from_millis(140) {
            let win_secs = now.duration_since(window_started).as_secs_f64();
            let total_secs = now.duration_since(started).as_secs_f64().max(0.05);
            let speed = if win_secs >= 0.25 {
                let s = window_bytes as f64 / win_secs;
                window_started = now;
                window_bytes = 0;
                s
            } else {
                downloaded_bytes as f64 / total_secs
            };
            let percent = total_bytes
                .filter(|&t| t > 0)
                .map(|t| ((downloaded_bytes as f64 / t as f64) * 100.0).min(100.0))
                .unwrap_or(0.0);
            let _ = app.emit(
                "app-update-progress",
                UpdateProgressEvent {
                    downloaded_bytes,
                    total_bytes,
                    percent,
                    speed_bytes_per_sec: speed,
                    stage: "downloading".into(),
                    message: None,
                },
            );
            last_emit = now;
        }
    }

    out_file
        .flush()
        .await
        .map_err(|e| format!("Failed to flush installer file: {e}"))?;
    drop(out_file);

    let elapsed = started.elapsed().as_secs_f64().max(0.05);
    let final_speed = downloaded_bytes as f64 / elapsed;
    let _ = app.emit(
        "app-update-progress",
        UpdateProgressEvent {
            downloaded_bytes,
            total_bytes: total_bytes.or(Some(downloaded_bytes)),
            percent: 100.0,
            speed_bytes_per_sec: final_speed,
            stage: "downloading".into(),
            message: None,
        },
    );

    if let Some(sums_url) = validated_sums_url {
        if let Ok(sums_resp) = client.get(sums_url).send().await {
            if let Ok(sums_ok) = sums_resp.error_for_status() {
                if let Ok(sums_text) = sums_ok.text().await {
                    if let Some(expected) = extract_sha256_for_asset(&sums_text, &safe_name) {
                        let actual = hex::encode(hasher.finalize());
                        if !actual.eq_ignore_ascii_case(&expected) {
                            let _ = tokio::fs::remove_file(&dest_path).await;
                            return Err(format!(
                                "Checksum mismatch for {safe_name}: expected {expected}, got {actual}"
                            ));
                        }
                    }
                }
            }
        }
    }

    let _ = app.emit(
        "app-update-progress",
        UpdateProgressEvent {
            downloaded_bytes,
            total_bytes: total_bytes.or(Some(downloaded_bytes)),
            percent: 100.0,
            speed_bytes_per_sec: final_speed,
            stage: "installing".into(),
            message: Some("Installing update and restarting…".into()),
        },
    );

    #[cfg(windows)]
    {
        let current_exe = std::env::current_exe()
            .unwrap_or_else(|_| PathBuf::from("learningedge.exe"));
        spawn_windows_silent_installer(&dest_path, &update_dir, &current_exe)?;
        app.exit(0);
        Ok(())
    }
    #[cfg(not(windows))]
    {
        Err("In-app silent installer upgrade is supported on Windows setup builds only".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_and_beta_versions_correctly() {
        assert_eq!(
            compare_versions("0.1.0-beta.4", "0.1.0-beta.3"),
            Ordering::Greater
        );
        assert_eq!(
            compare_versions("v0.1.0-beta.10", "0.1.0-beta.4"),
            Ordering::Greater
        );
        assert_eq!(
            compare_versions("0.1.0", "0.1.0-beta.9"),
            Ordering::Greater
        );
        assert_eq!(
            compare_versions("0.2.0-beta.1", "0.1.0"),
            Ordering::Greater
        );
        assert_eq!(
            compare_versions("v0.1.0-beta.4", "0.1.0-beta.4"),
            Ordering::Equal
        );
    }

    #[test]
    fn validates_github_asset_urls_and_filenames() {
        assert!(validate_github_asset_url(
            "https://github.com/4Raisan/LearningEdge/releases/download/v0.1.0-beta.4/LearningEdge_0.1.0-beta.4_x64-setup.exe"
        )
        .is_ok());
        assert!(validate_github_asset_url(
            "https://objects.githubusercontent.com/github-production-release-asset/123"
        )
        .is_ok());
        assert!(validate_github_asset_url("http://github.com/foo.exe").is_err());
        assert!(validate_github_asset_url("https://evil.example.com/setup.exe").is_err());

        assert!(validate_safe_exe_filename("LearningEdge_0.1.0-beta.4_x64-setup.exe").is_ok());
        assert!(validate_safe_exe_filename("../evil.exe").is_err());
        assert!(validate_safe_exe_filename("sub/setup.exe").is_err());
        assert!(validate_safe_exe_filename("not-an-exe.zip").is_err());
    }

    #[test]
    fn picks_latest_release_and_setup_asset_from_json() {
        let raw = r#"[
            {
                "tag_name": "v0.1.0-beta.3",
                "html_url": "https://github.com/4Raisan/LearningEdge/releases/tag/v0.1.0-beta.3",
                "body": "Beta 3",
                "draft": false,
                "assets": [
                    { "name": "LearningEdge_0.1.0_x64-setup.exe", "browser_download_url": "https://github.com/4Raisan/LearningEdge/releases/download/v0.1.0-beta.3/LearningEdge_0.1.0_x64-setup.exe", "size": 7003694 }
                ]
            },
            {
                "tag_name": "v0.1.0-beta.5",
                "html_url": "https://github.com/4Raisan/LearningEdge/releases/tag/v0.1.0-beta.5",
                "body": "Beta 5",
                "draft": true,
                "assets": []
            },
            {
                "tag_name": "v0.1.0-beta.4",
                "html_url": "https://github.com/4Raisan/LearningEdge/releases/tag/v0.1.0-beta.4",
                "body": "Beta 4",
                "draft": false,
                "assets": [
                    { "name": "LearningEdge_0.1.0-beta.4_x64-portable.exe", "browser_download_url": "https://github.com/4Raisan/LearningEdge/releases/download/v0.1.0-beta.4/LearningEdge_0.1.0-beta.4_x64-portable.exe", "size": 80000000 },
                    { "name": "LearningEdge_0.1.0-beta.4_x64-setup.exe", "browser_download_url": "https://github.com/4Raisan/LearningEdge/releases/download/v0.1.0-beta.4/LearningEdge_0.1.0-beta.4_x64-setup.exe", "size": 7100000 },
                    { "name": "LearningEdge-0.1.0-beta.4-SHA256SUMS.txt", "browser_download_url": "https://github.com/4Raisan/LearningEdge/releases/download/v0.1.0-beta.4/LearningEdge-0.1.0-beta.4-SHA256SUMS.txt", "size": 210 }
                ]
            }
        ]"#;
        let releases: Vec<GithubRelease> = serde_json::from_str(raw).unwrap();
        let res = select_latest_release(&releases, "0.1.0-beta.3", false);
        assert_eq!(res.latest_version, "0.1.0-beta.4");
        assert!(res.update_available);
        assert_eq!(
            res.setup_asset_name.as_deref(),
            Some("LearningEdge_0.1.0-beta.4_x64-setup.exe")
        );
        assert!(res.checksums_url.is_some());

        let up_to_date = select_latest_release(&releases, "0.1.0-beta.4", true);
        assert!(!up_to_date.update_available);
        assert!(up_to_date.is_portable);
    }

    #[test]
    fn extracts_sha256_entry_for_matching_asset() {
        let sums = "8371fffed58747eb9717bb338fb10a0b035e5893bd730952f5c44d40931a4875  LearningEdge_0.1.0-beta.4_x64-setup.exe\ncfb0c11b1724b266a8e6f137523c004ba809adee7175c3e5ae9f4bb0a1c03427  LearningEdge_0.1.0-beta.4_x64-portable.exe\n";
        assert_eq!(
            extract_sha256_for_asset(sums, "LearningEdge_0.1.0-beta.4_x64-setup.exe").as_deref(),
            Some("8371fffed58747eb9717bb338fb10a0b035e5893bd730952f5c44d40931a4875")
        );
        assert_eq!(extract_sha256_for_asset(sums, "missing.exe"), None);
    }
}
