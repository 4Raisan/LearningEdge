use anyhow::{anyhow, Result};
use apalis::prelude::*;
use apalis_sqlite::SqliteStorage;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::path::PathBuf;
use std::time::Duration;
use tracing::{error, info, warn};

use crate::db;
use crate::kg;
use crate::models::PipelineRunRecord;
use crate::pipeline::orchestrator::{execute_pipeline_run, load_run_artifacts_bundle};
use crate::sidecars::ToolPaths;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PipelineJob {
    pub run_id: String,
    pub transcript_path: String,
    pub slides_path: Option<String>,
}

#[derive(Clone)]
pub struct WorkerContextData {
    pub pool: SqlitePool,
    pub tools: ToolPaths,
}

async fn handle_pipeline_job(
    job: PipelineJob,
    data: Data<WorkerContextData>,
) -> Result<(), BoxDynError> {
    info!("Apalis worker starting pipeline run {}", job.run_id);
    let transcript = PathBuf::from(&job.transcript_path);
    let slides = job.slides_path.as_ref().map(PathBuf::from);

    match execute_pipeline_run(
        &data.pool,
        &data.tools,
        &job.run_id,
        &transcript,
        slides.as_deref(),
    )
    .await
    {
        Ok(rec) => {
            if rec.status == "completed" && serde_json::from_str::<crate::models::PresetConfig>(&rec.preset_snapshot_json)?.auto_graph {
                if let Ok(bundle) = load_run_artifacts_bundle(&data.pool, &job.run_id).await {
                    if let Some(notes) = bundle.verified_notes {
                        let _ = kg::populate_kg_from_run(
                            &data.pool,
                            &notes,
                            bundle.video_manifest.as_ref(),
                        )
                        .await;
                    }
                }
            }
            info!("Apalis run {} finished with status {}", job.run_id, rec.status);
            Ok(())
        }
        Err(err) => {
            error!("Apalis run {} failed: {err:#}", job.run_id);
            let _ = db::update_run_status(
                &data.pool,
                &job.run_id,
                "failed",
                Some("failed"),
                None,
                Some(&err.to_string()),
                None,
            )
            .await;
            // Stage-level retries already ran inside providers::text::retry_with_backoff;
            // returning Ok stops Apalis from retrying a failed run 25 times in the background.
            Ok(())
        }
    }
}

pub fn create_storage(pool: &SqlitePool) -> SqliteStorage<PipelineJob> {
    let config = apalis_sqlite::Config::default()
        .queue(std::any::type_name::<PipelineJob>())
        .heartbeat_interval(Duration::from_secs(10))
        .missed_heartbeats(2);
    SqliteStorage::new(pool).with_config(config)
}

pub async fn enqueue_pipeline_job(
    pool: &SqlitePool,
    job: PipelineJob,
) -> Result<()> {
    let mut storage = create_storage(pool);
    storage
        .push(job)
        .await
        .map_err(|e| anyhow!("Failed to enqueue Apalis pipeline job: {e}"))?;
    Ok(())
}

pub async fn recover_stale_jobs(pool: &SqlitePool) -> Result<u64> {
    let res = sqlx::query(
        r#"
        UPDATE Jobs
        SET status = 'Pending',
            lock_at = NULL,
            lock_by = NULL
        WHERE status = 'Running'
          AND (
            lock_by IS NULL
            OR lock_by NOT IN (
              SELECT id FROM Workers WHERE strftime('%s', 'now') - last_seen <= 20
            )
          )
        "#,
    )
    .execute(pool)
    .await?;

    let _ = sqlx::query(
        "DELETE FROM Workers WHERE strftime('%s', 'now') - last_seen > 60",
    )
    .execute(pool)
    .await;

    Ok(res.rows_affected())
}

pub fn spawn_pipeline_worker(
    pool: SqlitePool,
    tools: ToolPaths,
) -> tokio::task::JoinHandle<()> {
    tokio::spawn(async move {
        loop {
            match recover_stale_jobs(&pool).await {
                Ok(n) if n > 0 => info!("Recovered {n} orphaned pipeline job(s) on startup"),
                Ok(_) => {}
                Err(e) => warn!("Failed to recover orphaned pipeline jobs: {e}"),
            }
            let worker_id = format!("learningedge-pipeline-worker-{}", uuid::Uuid::new_v4());
            let backend = create_storage(&pool).poll_with_interval(Duration::from_millis(120));
            let ctx_data = WorkerContextData {
                pool: pool.clone(),
                tools: tools.clone(),
            };
            let worker = WorkerBuilder::new(worker_id.clone())
                .backend(backend)
                .data(ctx_data)
                .on_event(|_ctx, ev| {
                    tracing::debug!("Apalis worker event: {:?}", ev);
                })
                .build(handle_pipeline_job);

            info!("Starting Apalis pipeline worker {worker_id}");
            match worker.run().await {
                Ok(()) => {
                    warn!("Apalis pipeline worker {worker_id} exited cleanly; restarting in 2s");
                }
                Err(err) => {
                    error!("Apalis pipeline worker {worker_id} stopped with error: {err}; restarting in 2s");
                }
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    })
}

pub async fn wait_for_run_terminal(
    pool: &SqlitePool,
    run_id: &str,
    timeout: Duration,
) -> Result<PipelineRunRecord> {
    let deadline = tokio::time::Instant::now() + timeout;
    loop {
        if let Some(rec) = db::get_pipeline_run(pool, run_id).await? {
            if matches!(
                rec.status.as_str(),
                "completed" | "held_for_review" | "failed"
            ) {
                return Ok(rec);
            }
        }
        if tokio::time::Instant::now() >= deadline {
            let cur = db::get_pipeline_run(pool, run_id).await.ok().flatten();
            return Err(anyhow!(
                "Timed out waiting for pipeline run '{run_id}' to reach terminal state (last={:?})",
                cur.map(|r| (r.status, r.current_stage, r.error_message))
            ));
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}
