use anyhow::{anyhow, Result};
use sqlx::SqlitePool;
use std::path::Path;
use std::time::Instant;

use crate::db;
use crate::models::{
    BenchmarkMetrics, CoverageReport, NarrationProviderKind, PipelineLogEntry, PipelineRunRecord,
    PreparedSources, PresetConfig, RunArtifactsBundle, ScenePlan, StageTimingMetric,
    VerifiedNotes,
};
use crate::pipeline::coverage::verify_scene_plan_coverage;
use crate::pipeline::ingest::{prepare_sources_from_files, sha256_hex};
use crate::pipeline::render::render_scene_plan_to_video;
use crate::providers::edge_tts::EdgeTtsProvider;
use crate::providers::model_audio::ModelAudio;
use crate::providers::narration::{NarrationProvider, WindowsSapiProvider};
use crate::providers::text::build_text_provider;
use crate::sidecars::ToolPaths;

#[cfg(windows)]
fn query_peak_working_set_bytes() -> u64 {
    // Lightweight self-process memory query using standard Win32 FFI without extra crate overhead
    #[repr(C)]
    #[allow(non_snake_case)]
    struct ProcessMemoryCounters {
        cb: u32,
        PageFaultCount: u32,
        PeakWorkingSetSize: usize,
        WorkingSetSize: usize,
        QuotaPeakPagedPoolUsage: usize,
        QuotaPagedPoolUsage: usize,
        QuotaPeakNonPagedPoolUsage: usize,
        QuotaNonPagedPoolUsage: usize,
        PagefileUsage: usize,
        PeakPagefileUsage: usize,
    }
    extern "system" {
        fn GetCurrentProcess() -> isize;
        fn K32GetProcessMemoryInfo(
            process: isize,
            ppsmem_counters: *mut ProcessMemoryCounters,
            cb: u32,
        ) -> i32;
    }
    unsafe {
        let mut pmc = std::mem::zeroed::<ProcessMemoryCounters>();
        pmc.cb = std::mem::size_of::<ProcessMemoryCounters>() as u32;
        if K32GetProcessMemoryInfo(GetCurrentProcess(), &mut pmc, pmc.cb) != 0 {
            pmc.PeakWorkingSetSize as u64
        } else {
            0
        }
    }
}

#[cfg(not(windows))]
fn query_peak_working_set_bytes() -> u64 {
    0
}

pub async fn create_pipeline_run(
    pool: &SqlitePool,
    lecture_id: &str,
    preset: &PresetConfig,
    output_dir: &Path,
    override_scene_plan: Option<&ScenePlan>,
) -> Result<String> {
    let run_id = format!("run-{}", uuid::Uuid::new_v4());
    let preset_json = serde_json::to_string(preset)?;
    let settings_hash = sha256_hex(preset_json.as_bytes());
    let override_json = override_scene_plan
        .map(serde_json::to_string)
        .transpose()?;
    let now = db::now_rfc3339();

    let rec = PipelineRunRecord {
        id: run_id.clone(),
        lecture_id: lecture_id.to_string(),
        preset_id: preset.id.clone(),
        preset_snapshot_json: preset_json,
        status: "queued".to_string(),
        current_stage: Some("queued".to_string()),
        held_reason: None,
        error_message: None,
        output_dir: output_dir.to_string_lossy().to_string(),
        source_hash: String::new(),
        settings_hash,
        override_scene_plan_json: override_json,
        metrics_json: None,
        created_at: now.clone(),
        updated_at: now,
    };
    db::insert_pipeline_run(pool, &rec).await?;
    Ok(run_id)
}

async fn load_cached_json<T: serde::de::DeserializeOwned>(
    pool: &SqlitePool,
    run_id: &str,
    stage_name: &str,
    expected_hash: &str,
) -> Result<Option<T>> {
    if let Some((saved_hash, path_str, _)) = db::get_stage_artifact(pool, run_id, stage_name).await?
    {
        if saved_hash == expected_hash && Path::new(&path_str).is_file() {
            let raw = tokio::fs::read_to_string(&path_str).await?;
            let parsed: T = serde_json::from_str(&raw)?;
            return Ok(Some(parsed));
        }
    }
    Ok(None)
}

pub fn append_run_log(out_dir: &Path, entry: PipelineLogEntry) {
    if let Err(err) = (|| -> Result<()> {
        std::fs::create_dir_all(out_dir)?;
        let log_path = out_dir.join("pipeline.log");
        use std::io::Write;
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log_path)?;
        let line = serde_json::to_string(&entry)?;
        writeln!(f, "{line}")?;
        Ok(())
    })() {
        tracing::warn!("Failed to append pipeline log in {}: {err}", out_dir.display());
    }
}

pub fn read_run_logs(out_dir: &Path) -> Vec<PipelineLogEntry> {
    let log_path = out_dir.join("pipeline.log");
    let Ok(raw) = std::fs::read_to_string(log_path) else {
        return Vec::new();
    };
    raw.lines()
        .filter_map(|line| serde_json::from_str::<PipelineLogEntry>(line.trim()).ok())
        .collect()
}

pub async fn execute_pipeline_run(
    pool: &SqlitePool,
    tools: &ToolPaths,
    run_id: &str,
    transcript_path: &Path,
    slides_path: Option<&Path>,
) -> Result<PipelineRunRecord> {
    let run = db::get_pipeline_run(pool, run_id)
        .await?
        .ok_or_else(|| anyhow!("Pipeline run '{run_id}' not found"))?;
    let preset: PresetConfig = serde_json::from_str(&run.preset_snapshot_json)?;
    let out_dir = Path::new(&run.output_dir);
    tokio::fs::create_dir_all(out_dir).await?;

    let overall_start = Instant::now();
    let mut stage_metrics = Vec::new();
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "ingest".to_string(),
            message: format!("Starting pipeline run '{run_id}' (theme='{}').", preset.video_theme),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    // Stage 1: Ingest sources
    db::update_run_status(pool, run_id, "running", Some("ingest"), None, None, None).await?;
    let t0 = Instant::now();
    let prepared: PreparedSources = prepare_sources_from_files(pool, transcript_path, slides_path).await?;
    let ingest_path = out_dir.join("prepared_sources.json");
    tokio::fs::write(&ingest_path, serde_json::to_string_pretty(&prepared)?).await?;
    db::upsert_stage_artifact(
        pool,
        run_id,
        "ingest",
        &prepared.source_hash,
        &ingest_path.to_string_lossy(),
        "{}",
    )
    .await?;
    let ingest_ms = t0.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "ingest".to_string(),
        duration_ms: ingest_ms,
        reused: false,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "ingest".to_string(),
            message: format!("Ingested {} transcript segments in {ingest_ms}ms.", prepared.transcript_segments.len()),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    // Stage 2: Generate notes (reusable by source_hash + notes_stage settings + note_depth)
    db::update_run_status(pool, run_id, "running", Some("notes"), None, None, None).await?;
    let t1 = Instant::now();
    let notes_input_hash = sha256_hex(
        serde_json::to_string(&serde_json::json!({
            "source_hash": &prepared.source_hash,
            "depth": &preset.note_depth,
            "structure": &preset.structure_preference,
            "emphasis": &preset.emphasis,
            "stage": &preset.notes_stage,
            "offline_only": preset.offline_only
        }))?
        .as_bytes(),
    );
    let (notes_draft, notes_reused) =
        if let Some(cached) = load_cached_json::<VerifiedNotes>(pool, run_id, "notes", &notes_input_hash).await? {
            (cached, true)
        } else {
            let provider = build_text_provider(preset.offline_only, &preset.notes_stage)?;
            let generated = provider
                .generate_notes(
                    &prepared,
                    &preset.note_depth,
                    &preset.structure_preference,
                    &preset.emphasis,
                )
                .await?;
            let path = out_dir.join("notes_draft.json");
            tokio::fs::write(&path, serde_json::to_string_pretty(&generated)?).await?;
            db::upsert_stage_artifact(
                pool,
                run_id,
                "notes",
                &notes_input_hash,
                &path.to_string_lossy(),
                "{}",
            )
            .await?;
            (generated, false)
        };
    let notes_ms = t1.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "notes".to_string(),
        duration_ms: notes_ms,
        reused: notes_reused,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "notes".to_string(),
            message: format!(
                "Notes stage {} ({} points, {notes_ms}ms).",
                if notes_reused { "reused from cache" } else { "generated" },
                notes_draft.points.len()
            ),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    // Stage 3: Verify notes against sources
    db::update_run_status(pool, run_id, "running", Some("verify_notes"), None, None, None).await?;
    let t2 = Instant::now();
    let verify_input_hash = sha256_hex(
        serde_json::to_string(&serde_json::json!({
            "notes_hash": &notes_input_hash,
            "stage": &preset.verify_stage,
            "offline_only": preset.offline_only
        }))?
        .as_bytes(),
    );
    let (verified_notes, verify_reused) = if let Some(cached) =
        load_cached_json::<VerifiedNotes>(pool, run_id, "verify_notes", &verify_input_hash).await?
    {
        (cached, true)
    } else {
        let provider = build_text_provider(preset.offline_only, &preset.verify_stage)?;
        let verified = provider.verify_notes(&prepared, &notes_draft).await?;
        let path = out_dir.join("verified_notes.json");
        tokio::fs::write(&path, serde_json::to_string_pretty(&verified)?).await?;
        db::upsert_stage_artifact(
            pool,
            run_id,
            "verify_notes",
            &verify_input_hash,
            &path.to_string_lossy(),
            "{}",
        )
        .await?;
        (verified, false)
    };
    let verify_ms = t2.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "verify_notes".to_string(),
        duration_ms: verify_ms,
        reused: verify_reused,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "verify_notes".to_string(),
            message: format!(
                "Verify notes stage {} ({verify_ms}ms).",
                if verify_reused { "reused from cache" } else { "completed" }
            ),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    if !verified_notes.verification_passed {
        let reason = verified_notes.flags.first()
            .map(|flag| format!("Notes need review. {}", flag.message))
            .unwrap_or_else(|| "Notes need review before rendering.".into());
        db::update_run_status(
            pool,
            run_id,
            "held_for_review",
            Some("verify_notes"),
            Some(&reason),
            None,
            None,
        )
        .await?;
        return Ok(db::get_pipeline_run(pool, run_id).await?.unwrap());
    }

    tokio::fs::write(out_dir.join("verified_notes.md"), crate::studio::markdown(&verified_notes)).await?;
    // Stage 4: Scene plan (or override plan)
    db::update_run_status(pool, run_id, "running", Some("scene_plan"), None, None, None).await?;
    let t3 = Instant::now();
    let (scene_plan, plan_reused) = if let Some(ref override_json) = run.override_scene_plan_json {
        let plan: ScenePlan = serde_json::from_str(override_json)?;
        let path = out_dir.join("scene_plan.json");
        tokio::fs::write(&path, serde_json::to_string_pretty(&plan)?).await?;
        (plan, false)
    } else {
        let normalized_theme = crate::providers::text::normalize_story_theme_id(&preset.video_theme);
        let story_mode = crate::providers::text::is_story_theme(&normalized_theme);
        let plan_input_hash = sha256_hex(
            serde_json::to_string(&serde_json::json!({
                "verify_hash": &verify_input_hash,
                "stage": &preset.scene_plan_stage,
                "authoring": include_str!("../../../docs/motion-authoring.md"),
                "offline_only": preset.offline_only,
                "story_mode": story_mode,
                "video_theme": if story_mode { normalized_theme.as_str() } else { "explainer" }
            }))?
            .as_bytes(),
        );
        if let Some(cached) =
            load_cached_json::<ScenePlan>(pool, run_id, "scene_plan", &plan_input_hash).await?
        {
            (cached, true)
        } else {
            let provider = build_text_provider(preset.offline_only, &preset.scene_plan_stage)?;
            let plan = provider
                .generate_scene_plan(&verified_notes, &preset.video_theme)
                .await?;
            let path = out_dir.join("scene_plan.json");
            tokio::fs::write(&path, serde_json::to_string_pretty(&plan)?).await?;
            db::upsert_stage_artifact(
                pool,
                run_id,
                "scene_plan",
                &plan_input_hash,
                &path.to_string_lossy(),
                "{}",
            )
            .await?;
            (plan, false)
        }
    };
    let plan_ms = t3.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "scene_plan".to_string(),
        duration_ms: plan_ms,
        reused: plan_reused,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "scene_plan".to_string(),
            message: format!(
                "Scene plan stage {} ({} scenes, {plan_ms}ms).",
                if plan_reused { "reused from cache" } else { "generated" },
                scene_plan.scenes.len()
            ),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    // Stage 5: Two-phase Coverage Check (cached by verified_notes + scene_plan + coverage_stage)
    db::update_run_status(pool, run_id, "running", Some("coverage_check"), None, None, None).await?;
    let t4 = Instant::now();
    let cov_input_hash = sha256_hex(
        serde_json::to_string(&serde_json::json!({
            "verify_hash": &verify_input_hash,
            "scene_plan": &scene_plan,
            "stage": &preset.coverage_stage,
            "offline_only": preset.offline_only
        }))?
        .as_bytes(),
    );
    let coverage_provider = build_text_provider(preset.offline_only, &preset.coverage_stage)?;
    let (coverage_report, coverage_reused) = if let Some(cached) =
        load_cached_json::<CoverageReport>(pool, run_id, "coverage_check", &cov_input_hash).await?
    {
        (cached, true)
    } else {
        let report =
            verify_scene_plan_coverage(&verified_notes, &scene_plan, Some(coverage_provider.as_ref()))
                .await?;
        let coverage_path = out_dir.join("coverage_report.json");
        tokio::fs::write(&coverage_path, serde_json::to_string_pretty(&report)?).await?;
        db::upsert_stage_artifact(
            pool,
            run_id,
            "coverage_check",
            &cov_input_hash,
            &coverage_path.to_string_lossy(),
            "{}",
        )
        .await?;
        (report, false)
    };
    let coverage_path = out_dir.join("coverage_report.json");
    let cov_ms = t4.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "coverage_check".to_string(),
        duration_ms: cov_ms,
        reused: coverage_reused,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "coverage_check".to_string(),
            message: format!(
                "Coverage check {} (passed={}, issues={}, {cov_ms}ms).",
                if coverage_reused { "reused from cache" } else { "completed" },
                coverage_report.passed,
                coverage_report.issues.len()
            ),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    if !coverage_report.passed {
        let held_reason = coverage_report
            .issues
            .iter()
            .map(|i| i.message.as_str())
            .collect::<Vec<_>>()
            .join(" | ");
        let metrics = BenchmarkMetrics {
            total_duration_ms: overall_start.elapsed().as_millis() as u64,
            peak_working_set_bytes: query_peak_working_set_bytes(),
            stages: stage_metrics,
            reused_audio_count: 0,
            reused_clip_count: 0,
        };
        let metrics_json = serde_json::to_string_pretty(&metrics)?;
        tokio::fs::write(out_dir.join("benchmark_metrics.json"), &metrics_json).await?;
        db::update_run_status(
            pool,
            run_id,
            "held_for_review",
            Some("coverage_check"),
            Some(&held_reason),
            None,
            Some(&metrics_json),
        )
        .await?;
        return Ok(db::get_pipeline_run(pool, run_id).await?.unwrap());
    }

    // Stage 6: Narration-first + Konva scene rendering + FFmpeg assembly
    db::update_run_status(
        pool,
        run_id,
        "running",
        Some("narration_and_render"),
        None,
        None,
        None,
    )
    .await?;
    let t5 = Instant::now();
    let narration: Box<dyn NarrationProvider> = match preset.narration_provider {
        NarrationProviderKind::Auto => {
            if preset.offline_only {
                Box::new(WindowsSapiProvider)
            } else {
                Box::new(EdgeTtsProvider::new(tools.ffmpeg.clone()))
            }
        }
        NarrationProviderKind::EdgeTts => {
            if preset.offline_only {
                return Err(anyhow!(
                    "Offline mode blocks Edge Neural TTS; use Windows SAPI or disable offline-only mode."
                ));
            }
            Box::new(EdgeTtsProvider::new(tools.ffmpeg.clone()))
        }
        NarrationProviderKind::WindowsSapi => Box::new(WindowsSapiProvider),
        NarrationProviderKind::ModelAudio => {
            Box::new(ModelAudio::new(&preset.scene_plan_stage, preset.offline_only)?)
        }
    };
    let render_stats = render_scene_plan_to_video(
        pool,
        tools,
        narration.as_ref(),
        run_id,
        &verified_notes,
        &scene_plan,
        &preset,
        out_dir,
    )
    .await?;
    let render_ms = t5.elapsed().as_millis() as u64;
    stage_metrics.push(StageTimingMetric {
        stage: "narration_and_render".to_string(),
        duration_ms: render_ms,
        reused: false,
    });
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "narration_and_render".to_string(),
            message: format!(
                "Narration and render completed in {render_ms}ms (reused_audio={}, reused_clips={}).",
                render_stats.reused_audio_count, render_stats.reused_clip_count
            ),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    db::update_run_status(pool, run_id, "running", Some("verify_export"), None, None, None).await?;
    let mut final_plan: ScenePlan = serde_json::from_slice(&tokio::fs::read(out_dir.join("paginated_scene_plan.json")).await?)?;
    for scene in &mut final_plan.scenes {
        let entry = render_stats.manifest.scenes.iter().find(|e| e.scene_id == scene.scene_id)
            .ok_or_else(|| anyhow!("Export missing scene {}", scene.scene_id))?;
        scene.narration_sentences = entry.cues.iter().map(|c|c.text.clone()).collect();
    }
    let report = verify_scene_plan_coverage(&verified_notes, &final_plan, Some(coverage_provider.as_ref())).await?;
    tokio::fs::write(&coverage_path, serde_json::to_vec_pretty(&report)?).await?;
    if !report.passed {
        db::update_run_status(pool, run_id, "held_for_review", Some("verify_export"), Some("The rendered script has unresolved coverage gaps."), None, None).await?;
        return Ok(db::get_pipeline_run(pool, run_id).await?.unwrap());
    }
    let metrics = BenchmarkMetrics {
        total_duration_ms: overall_start.elapsed().as_millis() as u64,
        peak_working_set_bytes: query_peak_working_set_bytes(),
        stages: stage_metrics,
        reused_audio_count: render_stats.reused_audio_count,
        reused_clip_count: render_stats.reused_clip_count,
    };
    let metrics_json = serde_json::to_string_pretty(&metrics)?;
    tokio::fs::write(out_dir.join("benchmark_metrics.json"), &metrics_json).await?;

    db::update_run_status(
        pool,
        run_id,
        "completed",
        Some("completed"),
        None,
        None,
        Some(&metrics_json),
    )
    .await?;
    append_run_log(
        out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "completed".to_string(),
            message: format!("Pipeline run completed in {}ms.", metrics.total_duration_ms),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    Ok(db::get_pipeline_run(pool, run_id).await?.unwrap())
}

pub async fn load_run_artifacts_bundle(
    pool: &SqlitePool,
    run_id: &str,
) -> Result<RunArtifactsBundle> {
    let run = db::get_pipeline_run(pool, run_id)
        .await?
        .ok_or_else(|| anyhow!("Run '{run_id}' not found"))?;
    let out_dir = std::path::PathBuf::from(&run.output_dir);

    async fn read_opt<T: serde::de::DeserializeOwned>(p: std::path::PathBuf) -> Option<T> {
        if let Ok(raw) = tokio::fs::read_to_string(p).await {
            serde_json::from_str(&raw).ok()
        } else {
            None
        }
    }

    Ok(RunArtifactsBundle {
        run,
        prepared_sources: read_opt(out_dir.join("prepared_sources.json")).await,
        verified_notes: read_opt(out_dir.join("verified_notes.json")).await,
        scene_plan: read_opt(out_dir.join("paginated_scene_plan.json"))
            .await
            .or(read_opt(out_dir.join("scene_plan.json")).await),
        coverage_report: read_opt(out_dir.join("coverage_report.json")).await,
        video_manifest: read_opt(out_dir.join("video_manifest.json")).await,
        benchmark_metrics: read_opt(out_dir.join("benchmark_metrics.json")).await,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[tokio::test]
    async fn retry_failed_run_reuses_all_upstream_stages_with_zero_reexecution() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("retry_test.db");
        let out_dir = dir.path().join("run_out");
        let lecture_path = dir.path().join("mini_lecture.json");
        std::fs::create_dir_all(&out_dir).unwrap();
        std::fs::write(
            &lecture_path,
            serde_json::to_string_pretty(&serde_json::json!({
                "lecture_id": "lec-retry-mini",
                "title": "Git Local History",
                "segments": [{
                    "id": "seg-1",
                    "start_ms": 0,
                    "end_ms": 6000,
                    "topic_id": "np-1",
                    "topic_title": "Local Commits",
                    "text": "Git stores commits locally because version control happens on your disk before syncing."
                }]
            }))
            .unwrap(),
        )
        .unwrap();

        let pool = db::init_db(&db_path).await.unwrap();
        let project_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .to_path_buf();
        let real_tools = crate::sidecars::resolve_tools(Some(&project_root)).unwrap();
        let mut broken_tools = real_tools.clone();
        broken_tools.ffmpeg = dir.path().join("missing_ffmpeg.exe");

        let mut preset = PresetConfig::default();
        preset.narration_provider = NarrationProviderKind::WindowsSapi;
        preset.video_theme = "paper".to_string();
        preset.width = 1280;
        preset.height = 720;
        preset.fps = 15;

        let run_id = create_pipeline_run(&pool, "lec-retry-mini", &preset, &out_dir, None)
            .await
            .unwrap();

        // Attempt 1: fails at narration_and_render due to missing node binary
        let err = execute_pipeline_run(&pool, &broken_tools, &run_id, &lecture_path, None)
            .await
            .expect_err("expected Attempt 1 to fail at render stage");
        append_run_log(
            &out_dir,
            PipelineLogEntry {
                timestamp: db::now_rfc3339(),
                level: "error".to_string(),
                stage: "narration_and_render".to_string(),
                message: err.to_string(),
                command: None,
                exit_code: None,
                stderr: None,
            },
        );
        db::update_run_status(
            &pool,
            &run_id,
            "failed",
            Some("failed"),
            None,
            Some(&err.to_string()),
            None,
        )
        .await
        .unwrap();

        let logs_after_fail = read_run_logs(&out_dir);
        assert!(logs_after_fail.iter().any(|l| l.level == "error"));

        // Attempt 2: retry same run_id after fixing tool path; upstream stages must all report reused=true
        db::update_run_status(&pool, &run_id, "queued", Some("queued"), None, None, None)
            .await
            .unwrap();
        let completed = execute_pipeline_run(&pool, &real_tools, &run_id, &lecture_path, None)
            .await
            .expect("retry attempt 2 should complete cleanly");
        assert_eq!(completed.status, "completed");

        let bundle = load_run_artifacts_bundle(&pool, &run_id).await.unwrap();
        let metrics = bundle.benchmark_metrics.expect("expected metrics");
        for stage_name in ["notes", "verify_notes", "scene_plan", "coverage_check"] {
            let st = metrics
                .stages
                .iter()
                .find(|s| s.stage == stage_name)
                .unwrap_or_else(|| panic!("missing stage {stage_name}"));
            assert!(st.reused, "expected stage '{stage_name}' to be reused on retry");
        }
        assert!(metrics.reused_audio_count >= 1, "expected cached narration audio to be reused");

        let final_logs = read_run_logs(&out_dir);
        assert!(final_logs.iter().any(|l| l.message.contains("reused from cache")));
    }
}
