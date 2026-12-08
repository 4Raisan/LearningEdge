use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::path::PathBuf;
use tauri::State;

use crate::credentials;
use crate::db;
use crate::kg;
use crate::models::{
    CoverageReport, DreamSuggestion, KnowledgeGraphSnapshot, ModelCapabilities, PipelineLogEntry,
    PipelineRunRecord, PresetConfig, RunArtifactsBundle, ScenePlan, SourceSearchHit,
    StageProviderKind, TranscriptFixture, TranscriptSegment, VerifiedNotes,
};
use crate::pipeline::orchestrator::{
    append_run_log, create_pipeline_run, load_run_artifacts_bundle, read_run_logs,
};
use crate::providers::text::{build_text_provider, merge_repaired_scenes};
use crate::providers::known_model_capabilities;
use crate::providers::narration::list_windows_voices;
use crate::sidecars::ToolPaths;
use crate::worker::{enqueue_pipeline_job, PipelineJob};

pub struct AppState {
    pub pool: SqlitePool,
    pub tools: ToolPaths,
    pub data_dir: PathBuf,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EnqueueFixtureResponse {
    pub run_id: String,
    pub status: String,
}

#[tauri::command]
pub async fn run_lecture_text(
    state: State<'_, AppState>,
    lecture_text: String,
    use_codex: Option<bool>,
    settings: Option<crate::studio::LectureSettings>,
) -> Result<EnqueueFixtureResponse, String> {
    let run_id = enqueue_configured(&state.pool, &state.data_dir, &lecture_text, use_codex.unwrap_or(false), settings)
        .await
        .map_err(|e| e.to_string())?;
    Ok(EnqueueFixtureResponse { run_id, status: "queued".into() })
}

pub async fn enqueue_lecture_text(
    pool: &SqlitePool,
    data_dir: &std::path::Path,
    lecture_text: &str,
    use_codex: bool,
) -> anyhow::Result<String> {
    enqueue_configured(pool, data_dir, lecture_text, use_codex, None).await
}

pub async fn enqueue_configured(pool: &SqlitePool, data_dir: &std::path::Path, lecture_text: &str,
    use_codex: bool, settings: Option<crate::studio::LectureSettings>) -> anyhow::Result<String> {
    let text = lecture_text.trim();
    anyhow::ensure!(!text.is_empty(), "Enter some lecture text first.");
    let lecture_id = format!("lecture-{}", uuid::Uuid::new_v4());
    let output_dir = data_dir.join("runs").join(&lecture_id);
    tokio::fs::create_dir_all(&output_dir).await?;
    let mut offset = 0;
    let segments = text.lines().map(str::trim).filter(|line| !line.is_empty())
        .enumerate().map(|(index, line)| {
            let start_ms = offset;
            offset += line.split_whitespace().count() as u64 * 400;
            TranscriptSegment {
                id: format!("{lecture_id}-text-{}", index + 1),
                start_ms,
                end_ms: offset,
                speaker: None,
                topic_id: None,
                topic_title: None,
                text: line.into(),
            }
        }).collect();
    let transcript = TranscriptFixture {
        lecture_id: lecture_id.clone(),
        title: text.chars().take_while(|ch| *ch != '\n').take(80).collect(),
        course: None,
        segments,
    };
    let source = output_dir.join("lecture-text.json");
    tokio::fs::write(&source, serde_json::to_vec(&transcript)?).await?;
    let mut preset = PresetConfig::default();
    let mut concept_stage = preset.notes_stage.clone();
    concept_stage.provider = StageProviderKind::Ollama;
    concept_stage.model = "qwen3:4b".into();
    if use_codex {
        preset.id = "lecture-codex-cli".into();
        preset.name = "Codex subscription".into();
        preset.offline_only = false;
        concept_stage.provider = StageProviderKind::CodexCli;
        concept_stage.model = "codex-default".into();
        concept_stage.thinking = crate::models::ThinkingLevel::Low;
    }
    preset.notes_stage = concept_stage.clone();
    preset.verify_stage = concept_stage.clone();
    preset.coverage_stage = concept_stage;
    if let Some(settings) = settings {
        let notes = settings.notes.config().map_err(anyhow::Error::msg)?;
        let video = settings.video.config().map_err(anyhow::Error::msg)?;
        preset.offline_only = notes.provider == StageProviderKind::Ollama && video.provider == StageProviderKind::Ollama;
        preset.note_depth = settings.depth;
        preset.auto_graph = settings.auto_graph;
        preset.sfx_enabled = settings.sfx_enabled;
        if settings.portrait { std::mem::swap(&mut preset.width, &mut preset.height); }
        preset.app_mode = settings.app_mode;
        if preset.app_mode == crate::models::AppMode::Creator
            && settings.video_theme.trim().is_empty()
        {
            preset.video_theme = "whiteboard".to_string();
        } else {
            preset.video_theme = settings.video_theme;
        }
        if !settings.voice.trim().is_empty() {
            preset.narration_voice = settings.voice.trim().to_string();
        }
        if !settings.character_voices.is_empty() {
            for (speaker, voice_id) in settings.character_voices {
                let key = speaker.trim().to_ascii_lowercase();
                let val = voice_id.trim().to_string();
                if !key.is_empty() && !val.is_empty() {
                    preset.character_voices.insert(key, val);
                }
            }
        }
        preset.verify_stage = notes.clone();
        preset.notes_stage = notes;
        preset.scene_plan_stage = video.clone();
        preset.coverage_stage = video;
    }
    let run_id = create_pipeline_run(pool, &lecture_id, &preset, &output_dir, None).await?;
    let job = PipelineJob {
        run_id: run_id.clone(),
        transcript_path: source.to_string_lossy().into_owned(),
        slides_path: None,
    };
    if let Err(error) = enqueue_pipeline_job(pool, job).await {
        let _ = db::update_run_status(pool, &run_id, "failed", None, None, Some(&error.to_string()), None).await;
        return Err(error);
    }
    Ok(run_id)
}

#[tauri::command]
pub async fn run_fixture_pipeline(
    state: State<'_, AppState>,
    preset_id: Option<String>,
) -> Result<EnqueueFixtureResponse, String> {
    let pid = preset_id.unwrap_or_else(|| "preset-local-default".to_string());
    let preset = db::get_preset(&state.pool, &pid)
        .await
        .map_err(|e| e.to_string())?
        .unwrap_or_default();

    let transcript_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_lecture.json");
    let slides_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_slides.json");

    let run_id_dir = format!("run-{}", uuid::Uuid::new_v4());
    let output_dir = state.data_dir.join("runs").join(&run_id_dir);

    let run_id = create_pipeline_run(
        &state.pool,
        "lec-cpu-caching-01",
        &preset,
        &output_dir,
        None,
    )
    .await
    .map_err(|e| e.to_string())?;

    enqueue_pipeline_job(
        &state.pool,
        PipelineJob {
            run_id: run_id.clone(),
            transcript_path: transcript_path.to_string_lossy().to_string(),
            slides_path: Some(slides_path.to_string_lossy().to_string()),
        },
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(EnqueueFixtureResponse {
        run_id,
        status: "queued".to_string(),
    })
}

#[tauri::command]
pub async fn retry_run_with_scene_plan(
    state: State<'_, AppState>,
    run_id: String,
    scene_plan: ScenePlan,
) -> Result<EnqueueFixtureResponse, String> {
    let run = db::get_pipeline_run(&state.pool, &run_id).await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Pipeline run not found".to_string())?;
    let text_path = PathBuf::from(&run.output_dir).join("lecture-text.json");
    let is_text_run = text_path.is_file();
    let json = serde_json::to_string(&scene_plan).map_err(|e| e.to_string())?;
    db::set_run_scene_plan_override(&state.pool, &run_id, Some(&json), "queued")
        .await
        .map_err(|e| e.to_string())?;

    let transcript_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_lecture.json");
    let slides_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_slides.json");

    enqueue_pipeline_job(
        &state.pool,
        PipelineJob {
            run_id: run_id.clone(),
            transcript_path: if is_text_run { text_path } else { transcript_path }.to_string_lossy().into_owned(),
            slides_path: (!is_text_run).then(|| slides_path.to_string_lossy().into_owned()),
        },
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(EnqueueFixtureResponse {
        run_id,
        status: "queued".to_string(),
    })
}

#[tauri::command]
pub async fn repair_run_coverage_gaps(
    state: State<'_, AppState>,
    run_id: String,
) -> Result<EnqueueFixtureResponse, String> {
    let run = db::get_pipeline_run(&state.pool, &run_id)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Pipeline run not found".to_string())?;
    let out_dir = PathBuf::from(&run.output_dir);
    let preset: PresetConfig =
        serde_json::from_str(&run.preset_snapshot_json).map_err(|e| format!("Invalid run preset: {e}"))?;

    let verified_bytes = tokio::fs::read(out_dir.join("verified_notes.json"))
        .await
        .map_err(|e| format!("Failed to read verified notes: {e}"))?;
    let verified_notes: VerifiedNotes = serde_json::from_slice(&verified_bytes)
        .map_err(|e| format!("Invalid verified notes JSON: {e}"))?;

    let plan_bytes = tokio::fs::read(out_dir.join("scene_plan.json"))
        .await
        .map_err(|e| format!("Failed to read scene plan: {e}"))?;
    let existing_plan: ScenePlan = serde_json::from_slice(&plan_bytes)
        .map_err(|e| format!("Invalid scene plan JSON: {e}"))?;

    let coverage_bytes = tokio::fs::read(out_dir.join("coverage_report.json"))
        .await
        .map_err(|e| format!("Failed to read coverage report: {e}"))?;
    let coverage_report: CoverageReport = serde_json::from_slice(&coverage_bytes)
        .map_err(|e| format!("Invalid coverage report JSON: {e}"))?;

    let covered_ids: std::collections::HashSet<&str> = existing_plan
        .scenes
        .iter()
        .flat_map(|s| s.note_point_ids.iter().map(String::as_str))
        .collect();
    let issue_point_ids: std::collections::HashSet<&str> = coverage_report
        .issues
        .iter()
        .map(|i| i.note_point_id.as_str())
        .collect();

    let missing_points: Vec<_> = verified_notes
        .points
        .iter()
        .filter(|pt| {
            issue_point_ids.contains(pt.id.as_str())
                || (pt.required && !covered_ids.contains(pt.id.as_str()))
        })
        .cloned()
        .collect();

    if missing_points.is_empty() {
        return Err("No missing or incomplete concepts remain to repair.".to_string());
    }

    let provider = build_text_provider(preset.offline_only, &preset.scene_plan_stage)
        .map_err(|e| e.to_string())?;
    let repaired = provider
        .repair_missing_scenes(
            &verified_notes,
            &existing_plan,
            &missing_points,
            &coverage_report.issues,
            &preset.video_theme,
        )
        .await
        .map_err(|e| e.to_string())?;

    let merged_plan = merge_repaired_scenes(&existing_plan, repaired, &coverage_report.issues);
    let patched_json = serde_json::to_string(&merged_plan).map_err(|e| e.to_string())?;
    db::set_run_scene_plan_override(&state.pool, &run_id, Some(&patched_json), "queued")
        .await
        .map_err(|e| e.to_string())?;

    let text_path = out_dir.join("lecture-text.json");
    let is_text_run = text_path.is_file();
    let transcript_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_lecture.json");
    let slides_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_slides.json");

    enqueue_pipeline_job(
        &state.pool,
        PipelineJob {
            run_id: run_id.clone(),
            transcript_path: if is_text_run {
                text_path
            } else {
                transcript_path
            }
            .to_string_lossy()
            .into_owned(),
            slides_path: (!is_text_run).then(|| slides_path.to_string_lossy().into_owned()),
        },
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(EnqueueFixtureResponse {
        run_id,
        status: "queued".to_string(),
    })
}

#[tauri::command]
pub async fn get_run_artifacts(
    state: State<'_, AppState>,
    run_id: String,
) -> Result<RunArtifactsBundle, String> {
    load_run_artifacts_bundle(&state.pool, &run_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_run_logs(
    state: State<'_, AppState>,
    run_id: String,
) -> Result<Vec<PipelineLogEntry>, String> {
    let run = db::get_pipeline_run(&state.pool, &run_id)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Run '{run_id}' not found"))?;
    Ok(read_run_logs(std::path::Path::new(&run.output_dir)))
}

#[tauri::command]
pub async fn retry_failed_run(
    state: State<'_, AppState>,
    run_id: String,
) -> Result<PipelineRunRecord, String> {
    let run = db::get_pipeline_run(&state.pool, &run_id)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Run '{run_id}' not found"))?;
    if run.status == "running" || run.status == "queued" {
        return Err(format!("Run '{run_id}' is already {}.", run.status));
    }

    let failed_stage = run
        .current_stage
        .clone()
        .unwrap_or_else(|| "failed".to_string());
    db::update_run_status(
        &state.pool,
        &run_id,
        "queued",
        Some("queued"),
        None,
        None,
        None,
    )
    .await
    .map_err(|e| e.to_string())?;

    let out_dir = PathBuf::from(&run.output_dir);
    append_run_log(
        &out_dir,
        PipelineLogEntry {
            timestamp: db::now_rfc3339(),
            level: "info".to_string(),
            stage: "retry".to_string(),
            message: format!("Retrying run from '{failed_stage}' while reusing cached notes, scene plan, audio, and rendered clips."),
            command: None,
            exit_code: None,
            stderr: None,
        },
    );

    let text_path = out_dir.join("lecture-text.json");
    let is_text_run = text_path.is_file();
    let transcript_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_lecture.json");
    let slides_path = state
        .tools
        .project_root
        .join("fixtures")
        .join("cpu_caching_slides.json");

    enqueue_pipeline_job(
        &state.pool,
        PipelineJob {
            run_id: run_id.clone(),
            transcript_path: if is_text_run {
                text_path
            } else {
                transcript_path
            }
            .to_string_lossy()
            .into_owned(),
            slides_path: (!is_text_run).then(|| slides_path.to_string_lossy().into_owned()),
        },
    )
    .await
    .map_err(|e| e.to_string())?;

    db::get_pipeline_run(&state.pool, &run_id)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Run '{run_id}' disappeared after retry"))
}

#[tauri::command]
pub async fn list_runs(state: State<'_, AppState>) -> Result<Vec<PipelineRunRecord>, String> {
    db::list_pipeline_runs(&state.pool)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_presets(state: State<'_, AppState>) -> Result<Vec<PresetConfig>, String> {
    db::list_presets(&state.pool)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn save_preset(
    state: State<'_, AppState>,
    preset: PresetConfig,
    is_default: bool,
) -> Result<(), String> {
    db::upsert_preset(&state.pool, &preset, is_default)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_windows_voices() -> Result<Vec<String>, String> {
    tokio::task::spawn_blocking(list_windows_voices)
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_voice_catalog() -> Result<crate::models::VoiceCatalog, String> {
    tokio::task::spawn_blocking(|| {
        let windows_sapi =
            crate::providers::narration::list_windows_voice_entries().unwrap_or_default();
        let edge = crate::providers::edge_tts::list_edge_voice_entries().unwrap_or_default();
        crate::models::VoiceCatalog { edge, windows_sapi }
    })
    .await
    .map_err(|e| e.to_string())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ExternalEnginesStatus {
    pub manim_available: bool,
    pub manim_path: Option<String>,
    pub edge_tts_available: bool,
    pub ffmpeg_available: bool,
    pub sapi_voice_count: usize,
}

#[tauri::command]
pub async fn get_external_engines_status(
    state: State<'_, AppState>,
) -> Result<ExternalEnginesStatus, String> {
    let ffmpeg_available = state.tools.ffmpeg.is_file() || state.tools.ffmpeg.to_string_lossy() == "ffmpeg";
    let status = tokio::task::spawn_blocking(move || {
        let manim = crate::sidecars::find_manim_cli();
        let edge_tts_available = crate::sidecars::find_edge_tts_cmd().is_some();
        let sapi_voice_count = crate::providers::narration::list_windows_voices()
            .map(|v| v.len())
            .unwrap_or(0);
        ExternalEnginesStatus {
            manim_available: manim.is_some(),
            manim_path: manim.map(|p| p.to_string_lossy().into_owned()),
            edge_tts_available,
            ffmpeg_available,
            sapi_voice_count,
        }
    })
    .await
    .map_err(|e| e.to_string())?;
    Ok(status)
}

#[tauri::command]
pub async fn get_provider_capabilities() -> Result<Vec<ModelCapabilities>, String> {
    Ok(known_model_capabilities())
}

#[tauri::command]
pub async fn store_provider_secret(
    credential_ref: String,
    secret: String,
) -> Result<(), String> {
    credentials::store_secret(&credential_ref, &secret).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn check_provider_secret(credential_ref: String) -> Result<bool, String> {
    Ok(credentials::has_secret(&credential_ref))
}

#[tauri::command]
pub async fn search_sources_fts(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<SourceSearchHit>, String> {
    db::search_source_segments_fts(&state.pool, &query, 20)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_knowledge_graph(
    state: State<'_, AppState>,
) -> Result<KnowledgeGraphSnapshot, String> {
    kg::get_knowledge_graph(&state.pool)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn merge_kg_concepts(
    state: State<'_, AppState>,
    keep_id: String,
    merge_id: String,
) -> Result<(), String> {
    kg::merge_duplicate_concepts(&state.pool, &keep_id, &merge_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run_dreaming(state: State<'_, AppState>) -> Result<Vec<DreamSuggestion>, String> {
    kg::run_dreaming(&state.pool)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn review_dream_suggestion(
    state: State<'_, AppState>,
    suggestion_id: String,
    accept: bool,
) -> Result<(), String> {
    kg::review_dream_suggestion(&state.pool, &suggestion_id, accept)
        .await
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn open_provider_usage(provider: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::{env, os::windows::process::CommandExt, path::PathBuf, process::Command};
        let mut command = match provider {
            "antigravity" => {
                let exe = env::var_os("LOCALAPPDATA").map(PathBuf::from)
                    .map(|dir| dir.join("agy/bin/agy.exe"))
                    .filter(|file| file.is_file())
                    .or_else(|| env::split_paths(&env::var_os("PATH")?)
                        .map(|dir| dir.join("agy.exe")).find(|file| file.is_absolute() && file.is_file()))
                    .ok_or("Install Antigravity CLI to view its usage.")?;
                let mut cmd = Command::new(exe);
                cmd.creation_flags(0x00000010); // CREATE_NEW_CONSOLE for the interactive CLI
                cmd
            }
            "codex" => {
                let mut cmd = Command::new(PathBuf::from(env::var_os("SystemRoot").ok_or("Missing Windows directory")?).join("explorer.exe"));
                cmd.arg("https://chatgpt.com/codex/settings/usage");
                cmd
            }
            _ => return Err("Unknown usage provider".into()),
        };
        command.spawn().map(|_| ()).map_err(|e| format!("Could not open {provider} usage: {e}"))
    }
    #[cfg(not(windows))]
    Err(format!("Opening {provider} usage requires the Windows desktop app."))
}

