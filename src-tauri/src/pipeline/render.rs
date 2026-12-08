use anyhow::{anyhow, Context, Result};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::db;
use crate::models::{
    LayoutMetrics, NarrationProviderKind, NoteVideoTrace, PipelineLogEntry, PresetConfig,
    ScenePlan, SceneSpec, SentenceCue, TimeRangeMs, VerifiedNotes, VideoManifest, VideoSceneEntry,
};
use crate::pipeline::ingest::sha256_hex;
use crate::pipeline::orchestrator::append_run_log;
use crate::providers::edge_tts::{list_edge_voice_entries, resolve_dialogue_lines_for_scene};
use crate::providers::narration::{
    concat_wav_files, list_windows_voice_entries, pad_wav_to_duration, NarrationProvider,
};
use crate::providers::sfx::mix_scene_sfx;
use crate::sidecars::ToolPaths;

#[derive(Debug, Deserialize)]
struct PaginateScriptOut {
    scenes: Vec<SceneSpec>,
    audits: Vec<PaginateAuditItem>,
}

#[derive(Debug, Deserialize)]
struct PaginateAuditItem {
    scene_id: String,
    metrics: LayoutMetrics,
}

#[derive(Debug, Serialize)]
struct RenderSceneJob<'a> {
    scene: &'a SceneSpec,
    cues: &'a [SentenceCue],
    fps: u32,
    frame_count: u32,
    width: u32,
    height: u32,
    theme: &'a str,
    scene_index: usize,
    scene_total: usize,
    output_mp4: String,
    ffmpeg_path: String,
    show_captions: bool,
    snapshot_dir: Option<String>,
}

pub fn paginate_scenes_with_konva(
    tools: &ToolPaths,
    scenes: &[SceneSpec],
    width: u32,
    height: u32,
    theme: &str,
    work_dir: &Path,
) -> Result<(Vec<SceneSpec>, HashMap<String, LayoutMetrics>)> {
    std::fs::create_dir_all(work_dir)?;
    let in_path = work_dir.join("paginate_in.json");
    let out_path = work_dir.join("paginate_out.json");
    let payload = serde_json::json!({
        "scenes": scenes,
        "width": width,
        "height": height,
        "theme": theme
    });
    std::fs::write(&in_path, serde_json::to_string_pretty(&payload)?)?;

    let mut cmd = Command::new(&tools.node);
    cmd.current_dir(&tools.project_root);
    if tools.use_tsx {
        cmd.arg(&tools.tsx_cli);
    }
    let output = cmd
        .arg(&tools.render_script)
        .arg("--mode")
        .arg("paginate")
        .arg("--input")
        .arg(&in_path)
        .arg("--output")
        .arg(&out_path)
        .output()
        .context("Failed to execute Konva paginate script")?;

    if !output.status.success() {
        return Err(anyhow!(
            "Konva pagination failed: {}\n{}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    let raw = std::fs::read_to_string(&out_path)?;
    let parsed: PaginateScriptOut = serde_json::from_str(&raw)?;
    let audits = parsed
        .audits
        .into_iter()
        .map(|a| (a.scene_id, a.metrics))
        .collect();
    Ok((parsed.scenes, audits))
}

fn format_srt_time(ms: u64) -> String {
    let total_secs = ms / 1000;
    let millis = ms % 1000;
    let secs = total_secs % 60;
    let mins = (total_secs / 60) % 60;
    let hours = total_secs / 3600;
    format!("{hours:02}:{mins:02}:{secs:02},{millis:03}")
}

fn build_srt_content(entries: &[VideoSceneEntry]) -> String {
    let mut srt = String::new();
    let mut idx = 1usize;
    for entry in entries {
        for cue in &entry.cues {
            let abs_start = entry.start_ms + cue.start_ms;
            let abs_end = (entry.start_ms + cue.end_ms).max(abs_start + 150);
            srt.push_str(&format!(
                "{idx}\n{} --> {}\n{}\n\n",
                format_srt_time(abs_start),
                format_srt_time(abs_end),
                cue.text.trim()
            ));
            idx += 1;
        }
    }
    srt
}

#[cfg(windows)]
pub(crate) fn query_free_disk_bytes(path: &Path) -> Option<u64> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    extern "system" {
        fn GetDiskFreeSpaceExW(
            lpDirectoryName: *const u16,
            lpFreeBytesAvailableToCaller: *mut u64,
            lpTotalNumberOfBytes: *mut u64,
            lpTotalNumberOfFreeBytes: *mut u64,
        ) -> i32;
    }
    let dir = if path.is_file() {
        path.parent().unwrap_or(path)
    } else {
        path
    };
    let wide: Vec<u16> = OsStr::new(dir)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut avail: u64 = 0;
    let mut total: u64 = 0;
    let mut free: u64 = 0;
    let ok = unsafe {
        GetDiskFreeSpaceExW(wide.as_ptr(), &mut avail, &mut total, &mut free)
    };
    if ok != 0 {
        Some(avail)
    } else {
        None
    }
}

#[cfg(not(windows))]
pub(crate) fn query_free_disk_bytes(path: &Path) -> Option<u64> {
    let _ = path;
    None
}

pub(crate) fn probe_clip_stream_summary(ffprobe: &Path, clip: &Path) -> String {
    let label = clip
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| clip.to_string_lossy().into_owned());
    match Command::new(ffprobe)
        .args([
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,time_base",
            "-of",
            "compact",
        ])
        .arg(clip)
        .output()
    {
        Ok(out) if out.status.success() => {
            let txt = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if txt.is_empty() {
                format!("{label}: no video stream")
            } else {
                format!("{label}: {txt}")
            }
        }
        Ok(out) => format!(
            "{label}: ffprobe_exit={:?} stderr={}",
            out.status.code(),
            String::from_utf8_lossy(&out.stderr).trim()
        ),
        Err(e) => format!("{label}: ffprobe_spawn_error={e}"),
    }
}

fn stream_signature(summary: &str) -> Option<String> {
    let (_, rest) = summary.split_once("stream|")?;
    let mut codec = "";
    let mut width = "";
    let mut height = "";
    let mut pix_fmt = "";
    for part in rest.split('|') {
        if let Some(v) = part.strip_prefix("codec_name=") {
            codec = v;
        } else if let Some(v) = part.strip_prefix("width=") {
            width = v;
        } else if let Some(v) = part.strip_prefix("height=") {
            height = v;
        } else if let Some(v) = part.strip_prefix("pix_fmt=") {
            pix_fmt = v;
        }
    }
    Some(format!("{codec}|{width}x{height}|{pix_fmt}"))
}

#[derive(Debug, Clone)]
pub(crate) struct ConcatReport {
    pub fallback_used: bool,
    pub stream_copy_cmd: String,
    pub stream_copy_exit: Option<i32>,
    pub stream_copy_stderr: String,
    pub fallback_cmd: Option<String>,
    pub fallback_exit: Option<i32>,
    pub fallback_stderr: Option<String>,
    pub clip_streams: Vec<String>,
    pub free_disk_bytes: Option<u64>,
}

pub(crate) fn concat_clips_with_fallback(
    ffmpeg: &Path,
    ffprobe: &Path,
    clips_txt: &Path,
    clip_paths: &[PathBuf],
    combined_video: &Path,
    width: u32,
    height: u32,
    fps: u32,
) -> Result<ConcatReport> {
    let free_dir = combined_video.parent().unwrap_or_else(|| Path::new("."));
    let free_disk_bytes = query_free_disk_bytes(free_dir);
    let clip_streams: Vec<String> = clip_paths
        .iter()
        .map(|p| probe_clip_stream_summary(ffprobe, p))
        .collect();

    if clip_paths.is_empty() {
        return Err(anyhow!(
            "Cannot concat 0 clips (free_disk_bytes={free_disk_bytes:?})"
        ));
    }

    let signatures: std::collections::HashSet<String> = clip_streams
        .iter()
        .filter_map(|s| stream_signature(s))
        .collect();
    let streams_mismatched = signatures.len() > 1 || signatures.is_empty();

    let stream_copy_args = vec![
        "-y".to_string(),
        "-loglevel".to_string(),
        "warning".to_string(),
        "-f".to_string(),
        "concat".to_string(),
        "-safe".to_string(),
        "0".to_string(),
        "-i".to_string(),
        clips_txt.to_string_lossy().into_owned(),
        "-c:v".to_string(),
        "copy".to_string(),
        combined_video.to_string_lossy().into_owned(),
    ];
    let stream_copy_cmd = format!("{} {}", ffmpeg.display(), stream_copy_args.join(" "));

    let concat_out = Command::new(ffmpeg)
        .args(&stream_copy_args)
        .output()
        .with_context(|| format!("Failed to spawn ffmpeg stream-copy concat: {stream_copy_cmd}"))?;
    let stream_copy_exit = concat_out.status.code();
    let stream_copy_stderr = String::from_utf8_lossy(&concat_out.stderr).trim().to_string();
    let stream_copy_stdout = String::from_utf8_lossy(&concat_out.stdout).trim().to_string();
    let out_len = std::fs::metadata(combined_video).map(|m| m.len()).unwrap_or(0);

    if concat_out.status.success() && out_len > 0 && !streams_mismatched {
        return Ok(ConcatReport {
            fallback_used: false,
            stream_copy_cmd,
            stream_copy_exit,
            stream_copy_stderr,
            fallback_cmd: None,
            fallback_exit: None,
            fallback_stderr: None,
            clip_streams,
            free_disk_bytes,
        });
    }

    // Stream-copy concat failed, produced empty output, or encountered heterogeneous stream params:
    // re-encode and normalize every clip into a uniform libx264/yuv420p stream.
    let _ = std::fs::remove_file(combined_video);
    let mut filter_parts = Vec::with_capacity(clip_paths.len() + 1);
    let mut concat_inputs = String::new();
    for i in 0..clip_paths.len() {
        filter_parts.push(format!(
            "[{i}:v]scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},format=yuv420p[v{i}]"
        ));
        concat_inputs.push_str(&format!("[v{i}]"));
    }
    filter_parts.push(format!("{concat_inputs}concat=n={}:v=1:a=0[vout]", clip_paths.len()));
    let filter_complex = filter_parts.join(";");

    let mut fallback_args = vec![
        "-y".to_string(),
        "-loglevel".to_string(),
        "warning".to_string(),
    ];
    for p in clip_paths {
        fallback_args.push("-i".to_string());
        fallback_args.push(p.to_string_lossy().into_owned());
    }
    fallback_args.extend([
        "-filter_complex".to_string(),
        filter_complex,
        "-map".to_string(),
        "[vout]".to_string(),
        "-c:v".to_string(),
        "libx264".to_string(),
        "-preset".to_string(),
        "veryfast".to_string(),
        "-crf".to_string(),
        "20".to_string(),
        "-pix_fmt".to_string(),
        "yuv420p".to_string(),
        "-movflags".to_string(),
        "+faststart".to_string(),
        combined_video.to_string_lossy().into_owned(),
    ]);
    let fallback_cmd = format!("{} {}", ffmpeg.display(), fallback_args.join(" "));
    let fallback_out = Command::new(ffmpeg)
        .args(&fallback_args)
        .output()
        .with_context(|| format!("Failed to spawn ffmpeg normalizing fallback concat: {fallback_cmd}"))?;
    let fallback_exit = fallback_out.status.code();
    let fallback_stderr = String::from_utf8_lossy(&fallback_out.stderr).trim().to_string();
    let fallback_out_len = std::fs::metadata(combined_video).map(|m| m.len()).unwrap_or(0);

    if fallback_out.status.success() && fallback_out_len > 0 {
        return Ok(ConcatReport {
            fallback_used: true,
            stream_copy_cmd,
            stream_copy_exit,
            stream_copy_stderr,
            fallback_cmd: Some(fallback_cmd),
            fallback_exit,
            fallback_stderr: Some(fallback_stderr),
            clip_streams,
            free_disk_bytes,
        });
    }

    let free_after = query_free_disk_bytes(free_dir);
    Err(anyhow!(
        "ffmpeg concat failed (stream-copy exit_code={stream_copy_exit:?}, out_bytes={out_len}, mismatched={streams_mismatched}; \
stream_copy_stderr=\"{stream_copy_stderr}\"; stream_copy_stdout=\"{stream_copy_stdout}\"; \
fallback exit_code={fallback_exit:?}, fallback_out_bytes={fallback_out_len}, fallback_stderr=\"{fallback_stderr}\"; \
streams=[{}]; free_disk_bytes={free_after:?})",
        clip_streams.join("; ")
    ))
}

pub fn ffprobe_media_json(tools: &ToolPaths, media_path: &Path) -> Result<serde_json::Value> {
    let out = Command::new(&tools.ffprobe)
        .args([
            "-v",
            "error",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            &media_path.to_string_lossy(),
        ])
        .output()
        .with_context(|| format!("Failed to invoke ffprobe on {}", media_path.display()))?;

    if !out.status.success() {
        return Err(anyhow!(
            "ffprobe failed: {}",
            String::from_utf8_lossy(&out.stderr)
        ));
    }
    Ok(serde_json::from_slice(&out.stdout)?)
}

pub struct RenderRunStats {
    pub manifest: VideoManifest,
    pub reused_audio_count: usize,
    pub reused_clip_count: usize,
}

pub fn compute_audio_cache_key(
    scene: &SceneSpec,
    scene_idx: usize,
    scene_total: usize,
    dialogue_lines: &[crate::models::DialogueLine],
    preset: &PresetConfig,
    fps: u32,
) -> Result<(String, String)> {
    let nar_input = serde_json::json!({
        "scene_id": &scene.scene_id,
        "scene_index": scene_idx,
        "scene_total": scene_total,
        "title": &scene.title,
        "sentences": &scene.narration_sentences,
        "dialogue_lines": dialogue_lines,
        "voice": &preset.narration_voice,
        "character_voices": &preset.character_voices,
        "rate": preset.narration_rate,
        "narration_provider": &preset.narration_provider,
        "sfx_enabled": preset.sfx_enabled,
        "narration_engine": "multi-voice-v2",
        "model_config": &preset.scene_plan_stage,
        "fps": fps,
    });
    let nar_hash = sha256_hex(serde_json::to_string(&nar_input)?.as_bytes());
    Ok((format!("audio:{nar_hash}"), nar_hash))
}

pub async fn render_scene_plan_to_video(
    pool: &SqlitePool,
    tools: &ToolPaths,
    narration: &dyn NarrationProvider,
    run_id: &str,
    notes: &VerifiedNotes,
    plan: &ScenePlan,
    preset: &PresetConfig,
    output_dir: &Path,
) -> Result<RenderRunStats> {
    tokio::fs::create_dir_all(output_dir).await?;
    let audio_dir = output_dir.join("audio");
    let clips_dir = output_dir.join("clips");
    tokio::fs::create_dir_all(&audio_dir).await?;
    tokio::fs::create_dir_all(&clips_dir).await?;

    let tools_clone = tools.clone();
    let scenes_clone = plan.scenes.clone();
    let work_dir = output_dir.to_path_buf();
    let width = preset.width;
    let height = preset.height;
    let theme_c = preset.video_theme.clone();
    let fps = preset.fps.max(1);

    let (paginated_scenes, audits) = tokio::task::spawn_blocking(move || {
        paginate_scenes_with_konva(&tools_clone, &scenes_clone, width, height, &theme_c, &work_dir)
    })
    .await??;

    // Persist paginated scene plan for UI inspection
    tokio::fs::write(
        output_dir.join("paginated_scene_plan.json"),
        serde_json::to_string_pretty(&ScenePlan {
            lecture_id: plan.lecture_id.clone(),
            title: plan.title.clone(),
            scenes: paginated_scenes.clone(),
        })?,
    )
    .await?;

    struct PreparedScene<'a> {
        scene_idx: usize,
        scene: &'a SceneSpec,
        wav_path: PathBuf,
        frame_count: u32,
        clip_duration_ms: u64,
        cues: Vec<SentenceCue>,
        reused_audio: bool,
        clip_cache_key: String,
        target_clip: PathBuf,
        reused_clip: bool,
    }

    let mut entries = Vec::with_capacity(paginated_scenes.len());
    let mut padded_wavs = Vec::with_capacity(paginated_scenes.len());
    let mut clip_paths = Vec::with_capacity(paginated_scenes.len());
    let mut cursor_ms = 0u64;
    let mut reused_audio_count = 0usize;
    let mut reused_clip_count = 0usize;

    let scene_total = paginated_scenes.len().max(1);
    let mut prepared = Vec::with_capacity(paginated_scenes.len());

    let is_sapi_mode = preset.narration_provider == NarrationProviderKind::WindowsSapi
        || (preset.narration_provider == NarrationProviderKind::Auto && preset.offline_only);
    let available_voices = tokio::task::spawn_blocking(move || {
        if is_sapi_mode {
            list_windows_voice_entries()
        } else {
            list_edge_voice_entries()
        }
    })
    .await
    .map_err(|e| anyhow!(e))
    .and_then(|res| res)
    .unwrap_or_else(|err| {
        append_run_log(
            output_dir,
            PipelineLogEntry {
                timestamp: db::now_rfc3339(),
                level: "warn".to_string(),
                stage: "narration_and_render".to_string(),
                message: format!("Voice catalogue lookup failed ({err}); falling back loudly to verified baseline voices."),
                command: None,
                exit_code: None,
                stderr: None,
            },
        );
        Vec::new()
    });

    // Phase A: Narration first & audio/clip cache lookup
    for (scene_idx, scene) in paginated_scenes.iter().enumerate() {
        let (dialogue_lines, voice_warnings) =
            resolve_dialogue_lines_for_scene(scene, preset, &available_voices, is_sapi_mode);
        for warning in voice_warnings {
            eprintln!("[Narration WARN] {warning}");
            append_run_log(
                output_dir,
                PipelineLogEntry {
                    timestamp: db::now_rfc3339(),
                    level: "warn".to_string(),
                    stage: "narration_and_render".to_string(),
                    message: warning,
                    command: None,
                    exit_code: None,
                    stderr: None,
                },
            );
        }

        let (audio_cache_key, nar_hash) =
            compute_audio_cache_key(scene, scene_idx, scene_total, &dialogue_lines, preset, fps)?;

        let cached_audio = match db::get_scene_artifact(pool, &audio_cache_key).await? {
            Some((cached_path, dur_ms, fc, cues_json)) if Path::new(&cached_path).is_file() => {
                let parsed_cues: Vec<SentenceCue> = serde_json::from_str(&cues_json)?;
                reused_audio_count += 1;
                Some((PathBuf::from(cached_path), dur_ms, fc, parsed_cues, true))
            }
            _ => None,
        };

        let (wav_path, raw_duration_ms, frame_count, cues, reused_audio) =
            if let Some(hit) = cached_audio {
                hit
            } else {
                let target_wav = audio_dir.join(format!("{}_{}.wav", scene.scene_id, &nar_hash[..8]));
                let synth = narration
                    .synthesize_dialogue_lines(
                        &scene.scene_id,
                        &dialogue_lines,
                        &target_wav,
                        preset.narration_rate,
                    )
                    .await?;
                let fc = (((synth.duration_ms as f64 / 1000.0) * fps as f64).ceil() as u32).max(1);
                let target_ms = (((fc as f64) / (fps as f64)) * 1000.0).round() as u64;
                let padded_ms = pad_wav_to_duration(&target_wav, target_ms)?;
                if preset.sfx_enabled {
                    mix_scene_sfx(
                        &target_wav,
                        scene_idx,
                        scene_total,
                        &synth.cues,
                        &scene.scene_id,
                        &scene.title,
                    )?;
                }
                db::upsert_scene_artifact(
                    pool,
                    &audio_cache_key,
                    run_id,
                    &scene.scene_id,
                    "audio",
                    &target_wav.to_string_lossy(),
                    padded_ms,
                    fc,
                    &serde_json::to_string(&synth.cues)?,
                )
                .await?;
                (target_wav, padded_ms, fc, synth.cues, false)
            };

        let clip_duration_ms = (((frame_count as f64) / (fps as f64)) * 1000.0).round() as u64;
        let _ = raw_duration_ms;

        let clip_input = serde_json::json!({
            "scene": scene,
            "cues": &cues,
            "frame_count": frame_count,
            "fps": fps,
            "width": width,
            "height": height,
            "theme": preset.video_theme,
            "scene_index": scene_idx,
            "scene_total": scene_total,
            "renderer_version": "konva-motion-engine-v11"
        });
        let clip_hash = sha256_hex(serde_json::to_string(&clip_input)?.as_bytes());
        let clip_cache_key = format!("clip:{clip_hash}");

        let (target_clip, reused_clip) = match db::get_scene_artifact(pool, &clip_cache_key).await? {
            Some((path, _, _, _)) if Path::new(&path).is_file() => {
                reused_clip_count += 1;
                (PathBuf::from(path), true)
            }
            _ => (
                clips_dir.join(format!("{}_{}.mp4", scene.scene_id, &clip_hash[..8])),
                false,
            ),
        };

        prepared.push(PreparedScene {
            scene_idx,
            scene,
            wav_path,
            frame_count,
            clip_duration_ms,
            cues,
            reused_audio,
            clip_cache_key,
            target_clip,
            reused_clip,
        });
    }

    // Phase B: Render uncached Konva motion graphics clips in bounded parallel batches
    let sem = std::sync::Arc::new(tokio::sync::Semaphore::new(3));
    let mut join_set: tokio::task::JoinSet<Result<usize>> = tokio::task::JoinSet::new();
    for p in &prepared {
        if p.reused_clip {
            continue;
        }
        let sem_c = sem.clone();
        let tools_c = tools.clone();
        let scene_c = p.scene.clone();
        let cues_c = p.cues.clone();
        let theme_c = preset.video_theme.clone();
        let target_clip_c = p.target_clip.clone();
        let out_dir_c = output_dir.to_path_buf();
        let scene_idx = p.scene_idx;
        let frame_count = p.frame_count;
        join_set.spawn(async move {
            let _permit = sem_c.acquire_owned().await?;
            run_konva_scene_export(
                &tools_c,
                &out_dir_c,
                &scene_c,
                &cues_c,
                fps,
                frame_count,
                width,
                height,
                &theme_c,
                scene_idx,
                scene_total,
                &target_clip_c,
            )
            .await?;
            Ok(scene_idx)
        });
    }
    while let Some(res) = join_set.join_next().await {
        res??;
    }

    // Phase C: Persist newly rendered clips & assemble ordered entries
    for p in prepared {
        if !p.reused_clip {
            db::upsert_scene_artifact(
                pool,
                &p.clip_cache_key,
                run_id,
                &p.scene.scene_id,
                "clip",
                &p.target_clip.to_string_lossy(),
                p.clip_duration_ms,
                p.frame_count,
                &serde_json::to_string(&p.cues)?,
            )
            .await?;
        }

        let metrics = audits.get(&p.scene.scene_id).cloned().unwrap_or(LayoutMetrics {
            min_font_size: 18.0,
            max_overlap_count: 0,
            out_of_bounds_count: 0,
        });

        let start_ms = cursor_ms;
        let end_ms = cursor_ms + p.clip_duration_ms;
        cursor_ms = end_ms;

        padded_wavs.push(p.wav_path);
        clip_paths.push(p.target_clip.clone());

        entries.push(VideoSceneEntry {
            scene_id: p.scene.scene_id.clone(),
            base_scene_id: p.scene.base_scene_id.clone(),
            part_index: p.scene.part_index,
            part_total: p.scene.part_total,
            template: p.scene.template.clone(),
            note_point_ids: p.scene.note_point_ids.clone(),
            source_refs: p.scene.source_refs.clone(),
            audio_duration_ms: p.clip_duration_ms,
            frame_count: p.frame_count,
            start_ms,
            end_ms,
            cues: p.cues,
            clip_path: p.target_clip.to_string_lossy().to_string(),
            reused_audio: p.reused_audio,
            reused_clip: p.reused_clip,
            layout_metrics: metrics,
        });
    }

    // 3. Stream-copy concat clips + concatenate WAVs + generate SRT + mux final MP4
    let clips_txt = output_dir.join("clips.txt");
    let concat_lines: Vec<String> = clip_paths
        .iter()
        .map(|p| {
            let rel_or_abs = p.strip_prefix(output_dir).unwrap_or(p.as_path());
            let norm = rel_or_abs.to_string_lossy().replace('\\', "/").replace('\'', "'\\''");
            format!("file '{norm}'")
        })
        .collect();
    tokio::fs::write(&clips_txt, concat_lines.join("\n")).await?;

    let combined_video = output_dir.join("combined_video.mp4");
    let combined_audio = output_dir.join("combined_audio.wav");
    let captions_srt = output_dir.join("explainer.srt");
    let final_mp4 = output_dir.join("explainer.mp4");

    let srt_content = build_srt_content(&entries);
    tokio::fs::write(&captions_srt, srt_content).await?;

    let wavs_clone = padded_wavs.clone();
    let combined_audio_clone = combined_audio.clone();
    tokio::task::spawn_blocking(move || concat_wav_files(&wavs_clone, &combined_audio_clone))
        .await??;

    let ffmpeg = tools.ffmpeg.clone();
    let ffprobe = tools.ffprobe.clone();
    let clips_txt_c = clips_txt.clone();
    let clip_paths_c = clip_paths.clone();
    let combined_video_c = combined_video.clone();
    let combined_audio_c = combined_audio.clone();
    let captions_srt_c = captions_srt.clone();
    let final_mp4_c = final_mp4.clone();

    let out_dir_log = output_dir.to_path_buf();

    let (concat_report, mux_cmd, mux_exit, mux_stderr) = tokio::task::spawn_blocking(move || -> Result<(ConcatReport, String, Option<i32>, String)> {
        let report = concat_clips_with_fallback(
            &ffmpeg,
            &ffprobe,
            &clips_txt_c,
            &clip_paths_c,
            &combined_video_c,
            width,
            height,
            fps,
        )?;

        let mux_args = [
            "-y",
            "-loglevel",
            "warning",
            "-i",
            &combined_video_c.to_string_lossy(),
            "-i",
            &combined_audio_c.to_string_lossy(),
            "-i",
            &captions_srt_c.to_string_lossy(),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-map",
            "2:s:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-c:s",
            "mov_text",
            "-metadata:s:s:0",
            "language=eng",
            "-movflags",
            "+faststart",
            &final_mp4_c.to_string_lossy(),
        ];
        let mux_cmd = format!("{} {}", ffmpeg.display(), mux_args.join(" "));
        let mux_out = Command::new(&ffmpeg).args(mux_args).output()?;
        let mux_exit = mux_out.status.code();
        let mux_stderr = String::from_utf8_lossy(&mux_out.stderr).trim().to_string();
        let mux_len = std::fs::metadata(&final_mp4_c).map(|m| m.len()).unwrap_or(0);
        if !mux_out.status.success() || mux_len == 0 {
            let free_bytes = query_free_disk_bytes(final_mp4_c.parent().unwrap_or_else(|| Path::new(".")));
            return Err(anyhow!(
                "ffmpeg final mux failed: exit_code={mux_exit:?}, out_bytes={mux_len}, free_disk_bytes={free_bytes:?}, stderr=\"{mux_stderr}\", stdout=\"{}\"",
                String::from_utf8_lossy(&mux_out.stdout).trim(),
            ));
        }
        Ok((report, mux_cmd, mux_exit, mux_stderr))
    })
    .await??;

    append_run_log(
        &out_dir_log,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: if concat_report.fallback_used { "warn" } else { "info" }.to_string(),
            stage: "narration_and_render".to_string(),
            message: format!(
                "FFmpeg concat {} ({} clips, free_disk_bytes={:?}; streams=[{}])",
                if concat_report.fallback_used { "used re-encode fallback" } else { "stream-copy succeeded" },
                concat_report.clip_streams.len(),
                concat_report.free_disk_bytes,
                concat_report.clip_streams.join("; "),
            ),
            command: Some(concat_report.fallback_cmd.unwrap_or(concat_report.stream_copy_cmd)),
            exit_code: concat_report.fallback_exit.or(concat_report.stream_copy_exit),
            stderr: concat_report
                .fallback_stderr
                .filter(|s| !s.is_empty())
                .or_else(|| (!concat_report.stream_copy_stderr.is_empty()).then_some(concat_report.stream_copy_stderr)),
        },
    );
    append_run_log(
        &out_dir_log,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "narration_and_render".to_string(),
            message: "FFmpeg final MP4 + AAC + SRT mux completed.".to_string(),
            command: Some(mux_cmd),
            exit_code: mux_exit,
            stderr: (!mux_stderr.is_empty()).then_some(mux_stderr),
        },
    );

    // 4. Verify exported video streams using ffprobe
    let tools_probe = tools.clone();
    let final_mp4_probe = final_mp4.clone();
    let probe = tokio::task::spawn_blocking(move || ffprobe_media_json(&tools_probe, &final_mp4_probe))
        .await??;
    let streams = probe["streams"]
        .as_array()
        .ok_or_else(|| anyhow!("ffprobe returned no streams for {}", final_mp4.display()))?;
    let has_video = streams.iter().any(|s| s["codec_type"] == "video");
    let has_audio = streams.iter().any(|s| s["codec_type"] == "audio");
    let has_sub = streams.iter().any(|s| s["codec_type"] == "subtitle");
    if !has_video || !has_audio || !has_sub {
        return Err(anyhow!(
            "Exported video missing required streams (video={has_video}, audio={has_audio}, subtitle={has_sub})"
        ));
    }

    // 5. Build end-to-end source -> note -> video timestamp traceability index
    let media = final_mp4.clone();
    let ffmpeg = tools.ffmpeg.clone();
    let exported = tokio::task::spawn_blocking(move || Command::new(ffmpeg)
        .arg("-v").arg("error").arg("-i").arg(media)
        .args(["-map", "0:s:0", "-f", "srt", "pipe:1"]).output()).await??;
    if !exported.status.success() { return Err(anyhow!("Could not read the exported caption track.")); }
    let subtitles = String::from_utf8(exported.stdout)?.replace("\r\n", "\n");
    let actual: Vec<_> = subtitles.trim().split("\n\n")
        .flat_map(|cue| cue.lines().skip(2)).flat_map(str::split_whitespace).collect();
    let expected: Vec<_> = entries.iter().flat_map(|scene| &scene.cues)
        .flat_map(|cue| cue.text.split_whitespace()).collect();
    if actual != expected { return Err(anyhow!("Exported captions differ from the timed narration script.")); }
    let mut trace_index = Vec::with_capacity(notes.points.len());
    for pt in &notes.points {
        let matching: Vec<&VideoSceneEntry> = entries
            .iter()
            .filter(|e| e.note_point_ids.contains(&pt.id))
            .collect();
        if pt.required && !matching.iter().any(|scene| scene.end_ms > scene.start_ms) {
            return Err(anyhow!("Required concept '{}' has no timed segment in the export.", pt.title));
        }
        let scene_ids = matching.iter().map(|e| e.scene_id.clone()).collect();
        let video_segments = matching
            .iter()
            .map(|e| TimeRangeMs {
                scene_id: e.scene_id.clone(),
                start_ms: e.start_ms,
                end_ms: e.end_ms,
            })
            .collect();

        trace_index.push(NoteVideoTrace {
            note_point_id: pt.id.clone(),
            note_title: pt.title.clone(),
            source_refs: pt.source_refs.clone(),
            scene_ids,
            video_segments,
        });
    }

    let manifest = VideoManifest {
        run_id: run_id.to_string(),
        lecture_id: notes.lecture_id.clone(),
        video_path: final_mp4.to_string_lossy().to_string(),
        captions_path: captions_srt.to_string_lossy().to_string(),
        fps,
        width,
        height,
        total_duration_ms: cursor_ms,
        scenes: entries,
        trace_index,
    };

    tokio::fs::write(
        output_dir.join("video_manifest.json"),
        serde_json::to_string_pretty(&manifest)?,
    )
    .await?;

    Ok(RenderRunStats {
        manifest,
        reused_audio_count,
        reused_clip_count,
    })
}

async fn run_konva_scene_export(
    tools: &ToolPaths,
    output_dir: &Path,
    scene: &SceneSpec,
    cues: &[SentenceCue],
    fps: u32,
    frame_count: u32,
    width: u32,
    height: u32,
    theme: &str,
    scene_index: usize,
    scene_total: usize,
    output_mp4: &Path,
) -> Result<()> {
    let job_path = output_mp4.with_extension("render_job.json");
    let job = RenderSceneJob {
        scene,
        cues,
        fps,
        frame_count,
        width,
        height,
        theme,
        scene_index,
        scene_total,
        output_mp4: output_mp4.to_string_lossy().to_string(),
        ffmpeg_path: tools.ffmpeg.to_string_lossy().to_string(),
        show_captions: false,
        snapshot_dir: Some(output_mp4.with_extension("review").to_string_lossy().into_owned()),
    };
    tokio::fs::write(&job_path, serde_json::to_string_pretty(&job)?).await?;

    let mut cmd_parts = vec![tools.node.to_string_lossy().into_owned(), "--expose-gc".to_string()];
    if tools.use_tsx {
        cmd_parts.push(tools.tsx_cli.to_string_lossy().into_owned());
    }
    cmd_parts.push(tools.render_script.to_string_lossy().into_owned());
    cmd_parts.push("--mode".to_string());
    cmd_parts.push("render".to_string());
    cmd_parts.push("--input".to_string());
    cmd_parts.push(job_path.to_string_lossy().into_owned());
    let cmd_str = cmd_parts.join(" ");

    let tools_c = tools.clone();
    let job_path_c = job_path.clone();
    let out = tokio::task::spawn_blocking(move || {
        let mut cmd = Command::new(&tools_c.node);
        cmd.current_dir(&tools_c.project_root).arg("--expose-gc");
        if tools_c.use_tsx {
            cmd.arg(&tools_c.tsx_cli);
        }
        cmd.arg(&tools_c.render_script)
            .arg("--mode")
            .arg("render")
            .arg("--input")
            .arg(&job_path_c)
            .output()
    })
    .await??;

    let _ = tokio::fs::remove_file(&job_path).await;
    let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
    let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();

    if !out.status.success() {
        append_run_log(
            output_dir,
            PipelineLogEntry {
                timestamp: db::now_rfc3339(),
                level: "error".to_string(),
                stage: "narration_and_render".to_string(),
                message: format!("Konva clip export failed for '{}'", scene.scene_id),
                command: Some(cmd_str),
                exit_code: out.status.code(),
                stderr: Some(if stderr.is_empty() { stdout.clone() } else { stderr.clone() }),
            },
        );
        return Err(anyhow!(
            "Konva clip export failed for '{}' (exit_code={:?}): {}\n{}",
            scene.scene_id,
            out.status.code(),
            stdout,
            stderr
        ));
    }
    append_run_log(
        output_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "narration_and_render".to_string(),
            message: format!("Rendered scene clip '{}' ({frame_count} frames).", scene.scene_id),
            command: Some(cmd_str),
            exit_code: out.status.code(),
            stderr: (!stderr.is_empty()).then_some(stderr),
        },
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn find_bin(name: &str) -> PathBuf {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .to_path_buf();
        let bundled = root.join("src-tauri").join("binaries").join(format!("{name}-x86_64-pc-windows-msvc.exe"));
        if bundled.is_file() {
            return bundled;
        }
        PathBuf::from(if cfg!(windows) { format!("{name}.exe") } else { name.to_string() })
    }

    #[test]
    fn concat_fallback_recovers_from_mismatched_codecs_with_diagnostics() {
        let ffmpeg = find_bin("ffmpeg");
        let ffprobe = find_bin("ffprobe");
        let dir = tempfile::tempdir().unwrap();
        let clip_a = dir.path().join("clip_a.mkv");
        let clip_b = dir.path().join("clip_b.mp4");
        let combined = dir.path().join("combined.mp4");
        let clips_txt = dir.path().join("clips.txt");

        // ffv1 inside mkv cannot be stream-copied into .mp4, so stream-copy concat must fail and fallback must recover.
        let s1 = Command::new(&ffmpeg)
            .args(["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=red:s=320x180:d=0.5", "-c:v", "ffv1"])
            .arg(&clip_a)
            .status()
            .unwrap();
        assert!(s1.success());
        let s2 = Command::new(&ffmpeg)
            .args(["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=blue:s=640x360:d=0.5", "-c:v", "libx264", "-pix_fmt", "yuv420p"])
            .arg(&clip_b)
            .status()
            .unwrap();
        assert!(s2.success());

        let list = format!(
            "file '{}'\nfile '{}'\n",
            clip_a.to_string_lossy().replace('\\', "/"),
            clip_b.to_string_lossy().replace('\\', "/")
        );
        std::fs::write(&clips_txt, list).unwrap();

        let report = concat_clips_with_fallback(
            &ffmpeg,
            &ffprobe,
            &clips_txt,
            &[clip_a, clip_b],
            &combined,
            640,
            360,
            30,
        )
        .expect("re-encode fallback should succeed when stream copy fails");

        assert!(report.fallback_used);
        assert_eq!(report.fallback_exit, Some(0));
        assert_eq!(report.clip_streams.len(), 2);
        assert!(report.free_disk_bytes.is_some());
        assert!(std::fs::metadata(&combined).unwrap().len() > 0);
        let normalized_probe = probe_clip_stream_summary(&ffprobe, &combined);
        assert!(normalized_probe.contains("codec_name=h264"), "expected normalized h264: {normalized_probe}");
        assert!(normalized_probe.contains("width=640"), "expected 640px width: {normalized_probe}");
        assert!(normalized_probe.contains("height=360"), "expected 360px height: {normalized_probe}");
    }

    #[test]
    fn concat_failure_reports_exit_code_stderr_streams_and_free_disk_bytes() {
        let ffmpeg = find_bin("ffmpeg");
        let ffprobe = find_bin("ffprobe");
        let dir = tempfile::tempdir().unwrap();
        let clip_a = dir.path().join("missing_clip.mp4");
        let clips_txt = dir.path().join("clips.txt");
        let combined = dir.path().join("nonexistent_dir").join("combined.mp4");

        std::fs::write(&clips_txt, "file 'missing_clip.mp4'\n").unwrap();
        let err = concat_clips_with_fallback(
            &ffmpeg,
            &ffprobe,
            &clips_txt,
            &[clip_a],
            &combined,
            640,
            360,
            30,
        )
        .expect_err("expected failure for missing input clip and nonexistent output dir");

        let msg = err.to_string();
        assert!(msg.contains("exit_code="), "missing exit_code in: {msg}");
        assert!(msg.contains("stream_copy_stderr="), "missing stream_copy_stderr in: {msg}");
        assert!(msg.contains("fallback_stderr="), "missing fallback_stderr in: {msg}");
        assert!(msg.contains("streams=["), "missing streams summary in: {msg}");
        assert!(msg.contains("free_disk_bytes="), "missing free_disk_bytes in: {msg}");
    }

    #[test]
    fn compute_audio_cache_key_changes_when_character_voice_changes() {
        use crate::models::{DialogueLine, SceneTemplate};
        let scene = SceneSpec {
            scene_id: "sc-1".to_string(),
            base_scene_id: "sc-1".to_string(),
            part_index: 1,
            part_total: 1,
            title: "Dialogue".to_string(),
            subtitle: None,
            template: SceneTemplate::ConceptReveal,
            note_point_ids: vec!["np-1".to_string()],
            source_refs: vec!["src:1".to_string()],
            narration_sentences: vec!["Line A".to_string(), "Line B".to_string()],
            narration_speakers: vec![Some("kai".to_string()), Some("mira".to_string())],
            items: vec![],
            visual: None,
            visual_layout: None,
            footer_note: None,
            story: None,
        };
        let mut preset = PresetConfig::creator_default();
        let lines_a = vec![
            DialogueLine {
                sentence_index: 0,
                text: "Line A".to_string(),
                speaker: Some("kai".to_string()),
                voice: "en-US-AndrewMultilingualNeural".to_string(),
            },
            DialogueLine {
                sentence_index: 1,
                text: "Line B".to_string(),
                speaker: Some("mira".to_string()),
                voice: "en-US-AvaMultilingualNeural".to_string(),
            },
        ];
        let (key_1, _) = compute_audio_cache_key(&scene, 0, 1, &lines_a, &preset, 30).unwrap();

        preset
            .character_voices
            .insert("kai".to_string(), "en-US-BrianMultilingualNeural".to_string());
        let mut lines_b = lines_a.clone();
        lines_b[0].voice = "en-US-BrianMultilingualNeural".to_string();
        let (key_2, _) = compute_audio_cache_key(&scene, 0, 1, &lines_b, &preset, 30).unwrap();
        assert_ne!(key_1, key_2);
    }
}
