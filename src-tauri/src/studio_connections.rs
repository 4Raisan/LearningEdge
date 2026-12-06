use crate::{commands::AppState, models::VerifiedNotes, pipeline::ingest::sha256_hex, providers::text::ConceptTextProvider};
use serde_json::{json, Value};
use std::{path::PathBuf,process::Command};
use tauri::State;
use super::Choice;

pub(super) fn hosted_endpoint(raw: &str) -> Result<String,String> {
    let url=reqwest::Url::parse(raw.trim()).map_err(|_|"Invalid API base URL")?;
    let loopback=matches!(url.host_str(),Some("localhost"|"127.0.0.1"|"[::1]"));
    if !(url.scheme()=="https" || loopback && url.scheme()=="http") || url.host().is_none() ||
        !url.username().is_empty() || url.password().is_some() || url.query().is_some() || url.fragment().is_some() {
        return Err("Use an HTTPS API base URL, or HTTP on localhost.".into())
    }
    Ok(url.as_str().trim_end_matches('/').to_owned())
}
pub(super) fn hosted_ref(base:&str)->String {format!("hosted-{}",sha256_hex(base.as_bytes()))}

#[tauri::command]
pub fn hosted_key(endpoint:String,key:String)->Result<(),String>{
    crate::credentials::store_secret(&hosted_ref(&hosted_endpoint(&endpoint)?),&key).map_err(|e|e.to_string())
}
#[tauri::command]
pub async fn studio_verify(choice:Choice)->Result<(),String>{
    let result=ConceptTextProvider::new(choice.config()?).chat_json("Reply only with the JSON object {\"available\":true}. Do not use tools.", "{}").await.map_err(|e|e.to_string())?;
    if result["available"]!=true {return Err("Model did not return the required structured response.".into())}
    Ok(())
}
fn run_agy_models_raw() -> Result<Vec<(String, String)>, String> {
    #[cfg(windows)]
    let mut cmd = {
        let mut command = Command::new("cmd.exe");
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000).args(["/d", "/c", "agy", "models"]);
        command
    };
    #[cfg(not(windows))]
    let mut cmd = {
        let mut command = Command::new("agy");
        command.arg("models");
        command
    };
    let out = cmd.output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err("Antigravity model discovery failed".into());
    }
    let items: Vec<(String, String)> = String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                return None;
            }
            if let Some((id, label)) = trimmed.split_once('\t') {
                let id = id.trim();
                let label = label.trim();
                if id.is_empty() {
                    return None;
                }
                Some((id.to_owned(), label.to_owned()))
            } else {
                None
            }
        })
        .collect();
    Ok(items)
}

#[tauri::command]
pub async fn antigravity_status()->Result<bool,String>{
    tokio::task::spawn_blocking(||{
        Ok(run_agy_models_raw().is_ok_and(|items| !items.is_empty()))
    }).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn hosted_models(endpoint:String)->Result<Vec<String>,String>{
    let base=hosted_endpoint(&endpoint)?;
    let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(12))
        .redirect(reqwest::redirect::Policy::none()).build().map_err(|e|e.to_string())?;
    let mut request=client.get(format!("{base}/models"));
    if let Ok(token)=crate::credentials::get_secret(&hosted_ref(&base)){request=request.bearer_auth(token);}
    let body:Value=request.send().await.map_err(|e|e.to_string())?.error_for_status().map_err(|e|e.to_string())?.json().await.map_err(|e|e.to_string())?;
    Ok(body["data"].as_array().ok_or("Endpoint did not return a model list")?.iter().filter_map(|m|m["id"].as_str().map(str::to_owned)).collect())
}
#[tauri::command]
pub async fn agy_models()->Result<Vec<String>,String>{
    tokio::task::spawn_blocking(||{
        let items = run_agy_models_raw()?;
        let ids: Vec<String> = items.iter().map(|(id, _)| id.clone()).collect();
        crate::providers::text::update_agy_models_cache(ids);
        Ok(items
            .into_iter()
            .map(|(id, label)| if label.is_empty() { id } else { format!("{id}\t{label}") })
            .collect())
    }).await.map_err(|e|e.to_string())?
}
pub fn markdown(notes:&VerifiedNotes)->String {
    let mut text=format!("# {}\n",notes.title);
    for p in &notes.points {
        text.push_str(&format!("\n## {}\n\n{}\n\n{}\n",p.title,p.definition,p.reasoning));
        for detail in [&p.qualification,&p.example].into_iter().flatten(){text.push_str(&format!("\n{detail}\n"));}
        text.push_str(&format!("\nSources · {}\n",p.source_refs.join(", ")));
    }
    text
}
#[tauri::command]
pub async fn concept_markdown(state:State<'_,AppState>,concept_id:String)->Result<Vec<Value>,String>{
    let runs:Vec<String>=sqlx::query_scalar("SELECT DISTINCT r.output_dir FROM pipeline_runs r JOIN kg_concept_links l ON r.lecture_id=l.lecture_id WHERE l.concept_id=? AND r.status='completed' ORDER BY r.created_at DESC")
        .bind(concept_id).fetch_all(&state.pool).await.map_err(|e|e.to_string())?;
    let mut docs=Vec::new();
    for run in runs{
        let dir=PathBuf::from(run);
        let path=dir.join("verified_notes.md");
        let body=match tokio::fs::read_to_string(&path).await{
            Ok(text)=>text,
            Err(e) if e.kind()==std::io::ErrorKind::NotFound=>{
                let Ok(raw)=tokio::fs::read(dir.join("verified_notes.json")).await else{continue};
                let notes:VerifiedNotes=serde_json::from_slice(&raw).map_err(|e|e.to_string())?;
                let text=markdown(&notes);
                tokio::fs::write(&path,&text).await.map_err(|e|e.to_string())?;
                text
            }
            Err(e)=>return Err(e.to_string())
        };
        docs.push(json!({"title":body.lines().next().unwrap_or("Lecture notes").trim_start_matches('#').trim(),"body":body,"path":path}));
    }
    Ok(docs)
}

#[tauri::command]
pub async fn open_concept_note(state:State<'_,AppState>,concept_id:String,index:usize)->Result<(),String>{
    let notes=concept_markdown(state,concept_id).await?;
    let path=notes.get(index).and_then(|n|n["path"].as_str()).ok_or("Lecture note unavailable")?;
    Command::new("explorer.exe").arg(path).spawn().map(|_|()).map_err(|e|e.to_string())
}
