use anyhow::{anyhow, Context, Result};
use async_trait::async_trait;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;

use super::narration::{concat_wav_files, pad_wav_to_duration, parse_wav_metadata, NarrationProvider};
use crate::models::{
    DialogueLine, PresetConfig, SceneAudioResult, SceneSpec, SentenceCue, VoiceCatalogEntry,
};
use crate::sidecars;

const DEFAULT_EDGE_VOICE: &str = "en-US-AvaMultilingualNeural";
const DEFAULT_EDGE_MALE_VOICE: &str = "en-US-AndrewMultilingualNeural";
const DEFAULT_EDGE_ALT_VOICE: &str = "en-US-BrianMultilingualNeural";
const DEFAULT_EDGE_ALT_FEMALE_VOICE: &str = "en-US-EmmaMultilingualNeural";
const DEFAULT_SAPI_MALE_VOICE: &str = "Microsoft David Desktop";
const DEFAULT_SAPI_FEMALE_VOICE: &str = "Microsoft Zira Desktop";
const DEFAULT_SAPI_ALT_VOICE: &str = "Microsoft Mark";

/// Neural TTS narration provider backed by Microsoft's Edge Read Aloud service via `edge-tts`,
/// normalized to 48 kHz mono 16-bit PCM WAV with FFmpeg `loudnorm`.
pub struct EdgeTtsProvider {
    ffmpeg: PathBuf,
}

impl EdgeTtsProvider {
    pub fn new(ffmpeg: PathBuf) -> Self {
        Self { ffmpeg }
    }
}

/// Normalizes an explicit Edge voice specifier without collapsing `"mixed"` onto a single voice.
pub fn resolve_voice(voice: &str) -> &str {
    let trimmed = voice.trim();
    if trimmed.is_empty() {
        DEFAULT_EDGE_VOICE
    } else {
        trimmed
    }
}

pub fn format_rate(rate: i32) -> String {
    let clamped = rate.clamp(-50, 50);
    format!("{clamped:+}%")
}

fn configure_command(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let _ = cmd;
}

/// Parses `edge-tts --list-voices` tabular output into structured real voice entries.
pub fn parse_edge_voices_output(raw: &str) -> Vec<VoiceCatalogEntry> {
    let mut entries = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty()
            || trimmed.starts_with("Name")
            || trimmed.starts_with("----")
        {
            continue;
        }
        let mut parts = trimmed.split_whitespace();
        let Some(id) = parts.next() else {
            continue;
        };
        if !id.ends_with("Neural") && !id.contains('-') {
            continue;
        }
        let gender = parts.next().unwrap_or("Unknown").to_string();
        let mut segs = id.split('-');
        let locale = match (segs.next(), segs.next()) {
            (Some(lang), Some(region)) => format!("{lang}-{region}"),
            _ => "en-US".to_string(),
        };
        let short = id
            .strip_prefix(&format!("{locale}-"))
            .unwrap_or(id)
            .strip_suffix("Neural")
            .unwrap_or(id);
        entries.push(VoiceCatalogEntry {
            id: id.to_string(),
            label: format!("{short} ({gender}, {locale})"),
            provider: "edge_tts".to_string(),
            gender,
            locale,
        });
    }
    entries.sort_by(|a, b| {
        let a_enus = a.locale.eq_ignore_ascii_case("en-US");
        let b_enus = b.locale.eq_ignore_ascii_case("en-US");
        let a_en = a.locale.to_ascii_lowercase().starts_with("en-");
        let b_en = b.locale.to_ascii_lowercase().starts_with("en-");
        b_enus
            .cmp(&a_enus)
            .then_with(|| b_en.cmp(&a_en))
            .then_with(|| a.id.cmp(&b.id))
    });
    entries
}

/// Enumerates real Microsoft Edge neural voices installed/served via the `edge-tts` CLI.
pub fn list_edge_voice_entries() -> Result<Vec<VoiceCatalogEntry>> {
    let (edge_cmd, prefix_args) = sidecars::find_edge_tts_cmd().ok_or_else(|| {
        anyhow!("edge-tts not found; cannot enumerate Edge Neural voices.")
    })?;
    let mut cmd = Command::new(edge_cmd);
    configure_command(&mut cmd);
    let out = cmd
        .args(&prefix_args)
        .arg("--list-voices")
        .output()
        .context("Failed to execute edge-tts --list-voices")?;
    if !out.status.success() {
        return Err(anyhow!(
            "edge-tts --list-voices failed: {}",
            String::from_utf8_lossy(&out.stderr).trim()
        ));
    }
    let parsed = parse_edge_voices_output(&String::from_utf8_lossy(&out.stdout));
    Ok(parsed)
}

fn baseline_real_voices(is_sapi_mode: bool) -> Vec<VoiceCatalogEntry> {
    if is_sapi_mode {
        vec![
            VoiceCatalogEntry {
                id: DEFAULT_SAPI_MALE_VOICE.to_string(),
                label: "Microsoft David Desktop (Male, en-US)".to_string(),
                provider: "windows_sapi".to_string(),
                gender: "Male".to_string(),
                locale: "en-US".to_string(),
            },
            VoiceCatalogEntry {
                id: DEFAULT_SAPI_FEMALE_VOICE.to_string(),
                label: "Microsoft Zira Desktop (Female, en-US)".to_string(),
                provider: "windows_sapi".to_string(),
                gender: "Female".to_string(),
                locale: "en-US".to_string(),
            },
            VoiceCatalogEntry {
                id: DEFAULT_SAPI_ALT_VOICE.to_string(),
                label: "Microsoft Mark (Male, en-US)".to_string(),
                provider: "windows_sapi".to_string(),
                gender: "Male".to_string(),
                locale: "en-US".to_string(),
            },
        ]
    } else {
        vec![
            VoiceCatalogEntry {
                id: DEFAULT_EDGE_FEMALE_VOICE_ALIAS.to_string(),
                label: "AvaMultilingual (Female, en-US)".to_string(),
                provider: "edge_tts".to_string(),
                gender: "Female".to_string(),
                locale: "en-US".to_string(),
            },
            VoiceCatalogEntry {
                id: DEFAULT_EDGE_MALE_VOICE.to_string(),
                label: "AndrewMultilingual (Male, en-US)".to_string(),
                provider: "edge_tts".to_string(),
                gender: "Male".to_string(),
                locale: "en-US".to_string(),
            },
            VoiceCatalogEntry {
                id: DEFAULT_EDGE_ALT_VOICE.to_string(),
                label: "BrianMultilingual (Male, en-US)".to_string(),
                provider: "edge_tts".to_string(),
                gender: "Male".to_string(),
                locale: "en-US".to_string(),
            },
            VoiceCatalogEntry {
                id: DEFAULT_EDGE_ALT_FEMALE_VOICE.to_string(),
                label: "EmmaMultilingual (Female, en-US)".to_string(),
                provider: "edge_tts".to_string(),
                gender: "Female".to_string(),
                locale: "en-US".to_string(),
            },
        ]
    }
}

const DEFAULT_EDGE_FEMALE_VOICE_ALIAS: &str = DEFAULT_EDGE_VOICE;

fn pick_distinct_voice(
    pool: &[VoiceCatalogEntry],
    gender_pref: Option<&str>,
    used: &[String],
) -> Option<String> {
    let is_used = |id: &str| used.iter().any(|u| u.eq_ignore_ascii_case(id));
    let matches_gender = |v: &VoiceCatalogEntry| -> bool {
        match gender_pref {
            Some(g) => v.gender.eq_ignore_ascii_case(g),
            None => true,
        }
    };
    let tiers: [Box<dyn Fn(&VoiceCatalogEntry) -> bool>; 5] = [
        Box::new(|v| {
            !is_used(&v.id) && matches_gender(v) && v.locale.eq_ignore_ascii_case("en-US")
        }),
        Box::new(|v| {
            !is_used(&v.id)
                && matches_gender(v)
                && v.locale.to_ascii_lowercase().starts_with("en-")
        }),
        Box::new(|v| !is_used(&v.id) && v.locale.eq_ignore_ascii_case("en-US")),
        Box::new(|v| {
            !is_used(&v.id) && v.locale.to_ascii_lowercase().starts_with("en-")
        }),
        Box::new(|v| !is_used(&v.id)),
    ];
    for pred in tiers {
        if let Some(found) = pool.iter().find(|v| pred(v)) {
            return Some(found.id.clone());
        }
    }
    None
}

fn infer_preferred_gender<'a>(speaker: &str, speaker_ordinal: usize) -> Option<&'a str> {
    let lower = speaker.to_ascii_lowercase();
    if lower == "mira" || lower.contains("female") {
        Some("Female")
    } else if lower == "kai" || lower.contains("male") || lower == "narrator" {
        Some("Male")
    } else if speaker_ordinal % 2 == 0 {
        Some("Male")
    } else {
        Some("Female")
    }
}

fn canonical_installed_voice(requested: &str, pool: &[VoiceCatalogEntry]) -> Option<String> {
    let req = requested.trim();
    if req.is_empty() {
        return None;
    }
    pool.iter()
        .find(|v| v.id.eq_ignore_ascii_case(req))
        .map(|v| v.id.clone())
}

fn find_explicit_preset_voice<'a>(
    character_voices: &'a HashMap<String, String>,
    speaker: &str,
) -> Option<&'a String> {
    character_voices
        .iter()
        .find(|(k, v)| k.eq_ignore_ascii_case(speaker) && !v.trim().is_empty())
        .map(|(_, v)| v)
}

/// Resolves per-sentence speakers and distinct real voices for `scene`, emitting loud warnings
/// whenever a requested voice is missing, incompatible with the active engine, or two speakers
/// would otherwise share one voice.
pub fn resolve_dialogue_lines_for_scene(
    scene: &SceneSpec,
    preset: &PresetConfig,
    available_voices: &[VoiceCatalogEntry],
    is_sapi_mode: bool,
) -> (Vec<DialogueLine>, Vec<String>) {
    let mut warnings = Vec::new();
    let engine_label = if is_sapi_mode {
        "Windows SAPI"
    } else {
        "Edge Neural TTS"
    };

    let pool: Vec<VoiceCatalogEntry> = if available_voices.is_empty() {
        warnings.push(format!(
            "Voice catalogue for {engine_label} was empty; falling back to verified baseline voices."
        ));
        baseline_real_voices(is_sapi_mode)
    } else {
        available_voices.to_vec()
    };

    let sentences: Vec<String> = if scene.narration_sentences.is_empty() {
        vec![format!("Scene {}.", scene.scene_id)]
    } else {
        scene.narration_sentences.clone()
    };

    let is_mixed_mode = preset.narration_voice.trim().eq_ignore_ascii_case("mixed")
        || preset.narration_voice.trim().is_empty()
        || !preset.character_voices.is_empty();

    let mut line_speakers: Vec<Option<String>> = Vec::with_capacity(sentences.len());
    for idx in 0..sentences.len() {
        let explicit = scene
            .narration_speakers
            .get(idx)
            .and_then(|s| s.as_deref())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(ToString::to_string)
            .or_else(|| {
                scene.story.as_ref().and_then(|st| {
                    st.beats
                        .iter()
                        .find(|b| b.cue_index == idx)
                        .and_then(|b| b.speaker.as_deref())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(ToString::to_string)
                })
            })
            .or_else(|| {
                if !is_mixed_mode {
                    return None;
                }
                scene.story.as_ref().and_then(|st| {
                    if st.cast.len() >= 2 {
                        Some(st.cast[idx % st.cast.len()].id.clone())
                    } else {
                        st.cast.first().map(|a| a.id.clone())
                    }
                })
            });
        line_speakers.push(explicit);
    }

    // Collect distinct speakers in deterministic appearance order and resolve their unique voices.
    let mut speaker_voice_map: Vec<(String, String)> = Vec::new();
    let mut used_voices: Vec<String> = Vec::new();

    for speaker_opt in &line_speakers {
        let Some(speaker) = speaker_opt else {
            continue;
        };
        let spk_key = speaker.to_ascii_lowercase();
        if speaker_voice_map.iter().any(|(k, _)| k == &spk_key) {
            continue;
        }
        let ordinal = speaker_voice_map.len();
        let pref_gender = infer_preferred_gender(&spk_key, ordinal);

        let requested = scene
            .story
            .as_ref()
            .and_then(|st| {
                st.cast
                    .iter()
                    .find(|a| {
                        a.id.eq_ignore_ascii_case(speaker) || a.name.eq_ignore_ascii_case(speaker)
                    })
                    .and_then(|a| a.voice.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(ToString::to_string)
            })
            .or_else(|| find_explicit_preset_voice(&preset.character_voices, &spk_key).cloned())
            .or_else(|| {
                let pv = preset.narration_voice.trim();
                if pv.is_empty() || pv.eq_ignore_ascii_case("mixed") {
                    None
                } else {
                    Some(pv.to_string())
                }
            });

        let mut chosen = match requested {
            Some(ref req) if !req.eq_ignore_ascii_case("mixed") => {
                if let Some(canon) = canonical_installed_voice(req, &pool) {
                    canon
                } else {
                    let replacement = pick_distinct_voice(&pool, pref_gender, &used_voices)
                        .or_else(|| pick_distinct_voice(&pool, pref_gender, &[]))
                        .unwrap_or_else(|| pool[0].id.clone());
                    warnings.push(format!(
                        "Voice fallback for speaker '{speaker}': requested '{req}' is missing or unsupported in {engine_label}; using '{replacement}'."
                    ));
                    replacement
                }
            }
            _ => {
                let preferred_default = if is_sapi_mode {
                    match pref_gender {
                        Some("Male") if ordinal == 0 => DEFAULT_SAPI_MALE_VOICE,
                        Some("Female") => DEFAULT_SAPI_FEMALE_VOICE,
                        _ => DEFAULT_SAPI_ALT_VOICE,
                    }
                } else {
                    match pref_gender {
                        Some("Male") if ordinal == 0 => DEFAULT_EDGE_MALE_VOICE,
                        Some("Female") if ordinal <= 1 => DEFAULT_EDGE_VOICE,
                        Some("Female") => DEFAULT_EDGE_ALT_FEMALE_VOICE,
                        _ => DEFAULT_EDGE_ALT_VOICE,
                    }
                };
                if !used_voices
                    .iter()
                    .any(|u| u.eq_ignore_ascii_case(preferred_default))
                {
                    if let Some(canon) = canonical_installed_voice(preferred_default, &pool) {
                        canon
                    } else {
                        pick_distinct_voice(&pool, pref_gender, &used_voices)
                            .unwrap_or_else(|| pool[0].id.clone())
                    }
                } else {
                    pick_distinct_voice(&pool, pref_gender, &used_voices)
                        .unwrap_or_else(|| pool[0].id.clone())
                }
            }
        };

        // Never allow two distinct speakers in the same scene to share one voice silently.
        if let Some((prev_spk, _)) = speaker_voice_map
            .iter()
            .find(|(_, v)| v.eq_ignore_ascii_case(&chosen))
        {
            if let Some(reassigned) = pick_distinct_voice(&pool, pref_gender, &used_voices) {
                warnings.push(format!(
                    "Distinct-voice override in scene '{}': speakers '{prev_spk}' and '{speaker}' resolved to '{chosen}'; reassigned '{speaker}' to '{reassigned}'.",
                    scene.scene_id
                ));
                chosen = reassigned;
            } else {
                warnings.push(format!(
                    "Distinct-voice warning in scene '{}': only one voice ('{chosen}') is available for both '{prev_spk}' and '{speaker}'.",
                    scene.scene_id
                ));
            }
        }

        used_voices.push(chosen.clone());
        speaker_voice_map.push((spk_key, chosen));
    }

    // Default single-narrator voice when sentences have no explicit speaker attribute.
    let narrator_req = find_explicit_preset_voice(&preset.character_voices, "narrator")
        .cloned()
        .unwrap_or_else(|| preset.narration_voice.trim().to_string());
    let default_narrator_voice = if narrator_req.is_empty()
        || narrator_req.eq_ignore_ascii_case("mixed")
    {
        if is_sapi_mode {
            canonical_installed_voice(DEFAULT_SAPI_FEMALE_VOICE, &pool)
                .unwrap_or_else(|| pool[0].id.clone())
        } else {
            canonical_installed_voice(DEFAULT_EDGE_VOICE, &pool)
                .unwrap_or_else(|| pool[0].id.clone())
        }
    } else if let Some(canon) = canonical_installed_voice(&narrator_req, &pool) {
        canon
    } else {
        let replacement = pick_distinct_voice(&pool, Some("Female"), &[])
            .unwrap_or_else(|| pool[0].id.clone());
        warnings.push(format!(
            "Voice fallback for narrator in scene '{}': requested '{narrator_req}' is missing or unsupported in {engine_label}; using '{replacement}'.",
            scene.scene_id
        ));
        replacement
    };

    let lines = sentences
        .into_iter()
        .enumerate()
        .map(|(idx, text)| {
            let speaker = line_speakers[idx].clone();
            let voice = match speaker.as_deref() {
                Some(spk) => speaker_voice_map
                    .iter()
                    .find(|(k, _)| k.eq_ignore_ascii_case(spk))
                    .map(|(_, v)| v.clone())
                    .unwrap_or_else(|| default_narrator_voice.clone()),
                None => default_narrator_voice.clone(),
            };
            DialogueLine {
                sentence_index: idx,
                text,
                speaker,
                voice,
            }
        })
        .collect();

    (lines, warnings)
}

impl EdgeTtsProvider {
    async fn synthesize_lines_internal(
        &self,
        scene_id: &str,
        lines: &[DialogueLine],
        out_wav_path: &Path,
        rate: i32,
    ) -> Result<SceneAudioResult> {
        let parent = out_wav_path
            .parent()
            .context("Missing output directory for Edge TTS WAV")?;
        tokio::fs::create_dir_all(parent).await?;

        let (edge_cmd, prefix_args) = sidecars::find_edge_tts_cmd().ok_or_else(|| {
            anyhow!(
                "edge-tts not found. Install it with 'pip install edge-tts' or switch to offline narration."
            )
        })?;

        let owned_lines: Vec<DialogueLine> = if lines.is_empty() {
            vec![DialogueLine {
                sentence_index: 0,
                text: format!("Scene {scene_id}."),
                speaker: None,
                voice: DEFAULT_EDGE_VOICE.to_string(),
            }]
        } else {
            lines.to_vec()
        };

        let rate_flag = format!("--rate={}", format_rate(rate));
        let temp = tempfile::tempdir_in(parent)?;
        let mut parts = Vec::with_capacity(owned_lines.len());
        let mut cues = Vec::with_capacity(owned_lines.len());
        let mut elapsed_ms = 0u64;

        for (pos, line) in owned_lines.iter().enumerate() {
            let mp3_path = temp.path().join(format!("{pos}.mp3"));
            let raw_wav_path = temp.path().join(format!("{pos}.wav"));

            let cmd_exe = edge_cmd.clone();
            let args_prefix = prefix_args.clone();
            let resolved_voice = resolve_voice(&line.voice);
            let v = if resolved_voice.eq_ignore_ascii_case("mixed") {
                if pos % 2 == 0 {
                    DEFAULT_EDGE_MALE_VOICE.to_string()
                } else {
                    DEFAULT_EDGE_VOICE.to_string()
                }
            } else if resolved_voice.starts_with("Microsoft ") {
                eprintln!(
                    "[EdgeTts WARN] Received Windows SAPI voice '{}' in direct Edge TTS call; substituting '{}'.",
                    resolved_voice, DEFAULT_EDGE_VOICE
                );
                DEFAULT_EDGE_VOICE.to_string()
            } else {
                resolved_voice.to_string()
            };
            let rf = rate_flag.clone();
            let sentence_text = line.text.clone();
            let mp3_c = mp3_path.clone();
            let ffmpeg_c = self.ffmpeg.clone();
            let raw_wav_c = raw_wav_path.clone();
            let voice_for_cue = v.clone();

            tokio::task::spawn_blocking(move || -> Result<()> {
                let mut last_err = None;
                for attempt in 1..=3 {
                    let mut tts_cmd = Command::new(&cmd_exe);
                    configure_command(&mut tts_cmd);
                    tts_cmd
                        .args(&args_prefix)
                        .arg("--voice")
                        .arg(&v)
                        .arg(&rf)
                        .arg("--text")
                        .arg(&sentence_text)
                        .arg("--write-media")
                        .arg(&mp3_c);
                    match tts_cmd.output() {
                        Ok(out) if out.status.success() => {
                            last_err = None;
                            break;
                        }
                        Ok(out) => {
                            last_err = Some(anyhow!(
                                "edge-tts synthesis failed: {}",
                                String::from_utf8_lossy(&out.stderr).trim()
                            ));
                        }
                        Err(e) => {
                            last_err = Some(anyhow!(
                                "Failed to execute {}: {e}",
                                cmd_exe.display()
                            ));
                        }
                    }
                    if attempt < 3 {
                        std::thread::sleep(std::time::Duration::from_millis(700 * attempt));
                    }
                }
                if let Some(err) = last_err {
                    return Err(err);
                }

                let mut dec_cmd = Command::new(&ffmpeg_c);
                configure_command(&mut dec_cmd);
                let dec_out = dec_cmd
                    .args([
                        "-y",
                        "-loglevel",
                        "error",
                        "-i",
                        &mp3_c.to_string_lossy(),
                        "-ar",
                        "48000",
                        "-ac",
                        "1",
                        "-sample_fmt",
                        "s16",
                        &raw_wav_c.to_string_lossy(),
                    ])
                    .output()
                    .context("Failed to execute ffmpeg to decode Edge TTS MP3")?;
                if !dec_out.status.success() {
                    return Err(anyhow!(
                        "ffmpeg decode failed for Edge TTS MP3: {}",
                        String::from_utf8_lossy(&dec_out.stderr).trim()
                    ));
                }
                Ok(())
            })
            .await??;

            let raw_bytes = tokio::fs::read(&raw_wav_path).await?;
            let meta = parse_wav_metadata(&raw_bytes)?;
            let dur_ms = meta.duration_ms.max(150);
            let start_ms = elapsed_ms;
            let end_ms = start_ms + dur_ms;

            cues.push(SentenceCue {
                sentence_index: line.sentence_index,
                text: line.text.clone(),
                start_ms,
                end_ms,
                speaker: line.speaker.clone(),
                voice: Some(voice_for_cue),
            });

            if pos + 1 < owned_lines.len() {
                let padded = pad_wav_to_duration(&raw_wav_path, dur_ms + 180)?;
                elapsed_ms += padded;
            } else {
                elapsed_ms += dur_ms;
            }
            parts.push(raw_wav_path);
        }

        let joined_wav = temp.path().join("joined.wav");
        concat_wav_files(&parts, &joined_wav)?;

        let ffmpeg_c = self.ffmpeg.clone();
        let joined_c = joined_wav.clone();
        let out_c = out_wav_path.to_path_buf();
        tokio::task::spawn_blocking(move || -> Result<()> {
            let mut norm_cmd = Command::new(&ffmpeg_c);
            configure_command(&mut norm_cmd);
            let norm_out = norm_cmd
                .args([
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    &joined_c.to_string_lossy(),
                    "-af",
                    "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    &out_c.to_string_lossy(),
                ])
                .output()
                .context("Failed to execute ffmpeg loudnorm on Edge TTS narration")?;
            if !norm_out.status.success() {
                return Err(anyhow!(
                    "ffmpeg loudnorm failed: {}",
                    String::from_utf8_lossy(&norm_out.stderr).trim()
                ));
            }
            Ok(())
        })
        .await??;

        let final_bytes = tokio::fs::read(out_wav_path).await?;
        let final_meta = parse_wav_metadata(&final_bytes)?;
        let duration_ms = final_meta.duration_ms.max(250);

        for cue in &mut cues {
            cue.start_ms = cue.start_ms.min(duration_ms);
            cue.end_ms = cue.end_ms.min(duration_ms).max(cue.start_ms);
        }
        if let Some(last) = cues.last_mut() {
            last.end_ms = duration_ms;
        }

        Ok(SceneAudioResult {
            scene_id: scene_id.to_string(),
            wav_path: out_wav_path.to_string_lossy().to_string(),
            duration_ms,
            cues,
            cached: false,
        })
    }
}

#[async_trait]
impl NarrationProvider for EdgeTtsProvider {
    async fn synthesize_scene(
        &self,
        scene_id: &str,
        sentences: &[String],
        out_wav_path: &Path,
        voice: &str,
        rate: i32,
    ) -> Result<SceneAudioResult> {
        let lines: Vec<DialogueLine> = if sentences.is_empty() {
            vec![DialogueLine {
                sentence_index: 0,
                text: format!("Scene {scene_id}."),
                speaker: None,
                voice: resolve_voice(voice).to_string(),
            }]
        } else {
            sentences
                .iter()
                .enumerate()
                .map(|(sentence_index, text)| DialogueLine {
                    sentence_index,
                    text: text.clone(),
                    speaker: None,
                    voice: resolve_voice(voice).to_string(),
                })
                .collect()
        };
        self.synthesize_lines_internal(scene_id, &lines, out_wav_path, rate)
            .await
    }

    async fn synthesize_dialogue_lines(
        &self,
        scene_id: &str,
        lines: &[DialogueLine],
        out_wav_path: &Path,
        rate: i32,
    ) -> Result<SceneAudioResult> {
        self.synthesize_lines_internal(scene_id, lines, out_wav_path, rate)
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{SceneTemplate, StoryActor, StoryBeat, StorySceneMeta};

    fn sample_scene_with_two_speakers() -> SceneSpec {
        SceneSpec {
            scene_id: "sc-1".to_string(),
            base_scene_id: "sc-1".to_string(),
            part_index: 1,
            part_total: 1,
            title: "Two Character Dialogue".to_string(),
            subtitle: None,
            template: SceneTemplate::ConceptReveal,
            note_point_ids: vec!["np-1".to_string()],
            source_refs: vec!["src:1".to_string()],
            narration_sentences: vec![
                "Let me pass you this local draft.".to_string(),
                "I received it and verified every note.".to_string(),
            ],
            narration_speakers: vec![Some("kai".to_string()), Some("mira".to_string())],
            items: vec![],
            visual: None,
            visual_layout: None,
            footer_note: None,
            story: Some(StorySceneMeta {
                style_id: "whiteboard".to_string(),
                setting: "desk".to_string(),
                cast: vec![
                    StoryActor {
                        id: "kai".to_string(),
                        name: "Kai".to_string(),
                        role: "builder".to_string(),
                        pose: "work".to_string(),
                        x_slot: Some(0.25),
                        facing: Some(1),
                        voice: None,
                    },
                    StoryActor {
                        id: "mira".to_string(),
                        name: "Mira".to_string(),
                        role: "reviewer".to_string(),
                        pose: "inspect".to_string(),
                        x_slot: Some(0.75),
                        facing: Some(-1),
                        voice: None,
                    },
                ],
                beats: vec![
                    StoryBeat {
                        cue_index: 0,
                        setting: "desk".to_string(),
                        action: "hand_off".to_string(),
                        prop: "commit_ledger".to_string(),
                        cause: "Kai drafts".to_string(),
                        effect: "Passes to Mira".to_string(),
                        camera: "medium".to_string(),
                        actors: vec![],
                        plate_image_path: None,
                        speaker: Some("kai".to_string()),
                    },
                    StoryBeat {
                        cue_index: 1,
                        setting: "desk".to_string(),
                        action: "inspect_artifact".to_string(),
                        prop: "review_scroll".to_string(),
                        cause: "Mira checks".to_string(),
                        effect: "Approved".to_string(),
                        camera: "medium".to_string(),
                        actors: vec![],
                        plate_image_path: None,
                        speaker: Some("mira".to_string()),
                    },
                ],
            }),
        }
    }

    #[test]
    fn resolve_voice_preserves_mixed_instead_of_collapsing() {
        assert_eq!(resolve_voice(""), DEFAULT_EDGE_VOICE);
        assert_eq!(resolve_voice("  "), DEFAULT_EDGE_VOICE);
        assert_eq!(resolve_voice("mixed"), "mixed");
        assert_eq!(resolve_voice("en-GB-SoniaNeural"), "en-GB-SoniaNeural");
    }

    #[test]
    fn parse_edge_voices_output_extracts_real_neural_entries() {
        let sample = "\
Name                              Gender    ContentCategories      VoicePersonalities
--------------------------------  --------  ---------------------  --------------------------------------
en-US-AndrewMultilingualNeural    Male      Conversation, Copilot  Warm, Confident
en-US-AvaMultilingualNeural       Female    Conversation, Copilot  Expressive, Friendly
fr-FR-DeniseNeural                Female    General                Friendly
";
        let entries = parse_edge_voices_output(sample);
        assert_eq!(entries.len(), 3);
        assert_eq!(entries[0].id, "en-US-AndrewMultilingualNeural");
        assert_eq!(entries[0].gender, "Male");
        assert_eq!(entries[0].locale, "en-US");
        assert_eq!(entries[1].id, "en-US-AvaMultilingualNeural");
        assert_eq!(entries[2].id, "fr-FR-DeniseNeural");
    }

    #[test]
    fn resolve_dialogue_assigns_distinct_voices_for_mixed_and_warns_on_missing_or_shared() {
        let scene = sample_scene_with_two_speakers();
        let edge_pool = baseline_real_voices(false);
        let mut preset = PresetConfig::creator_default();
        preset.character_voices.clear();
        preset.narration_voice = "mixed".to_string();

        let (lines, warnings) = resolve_dialogue_lines_for_scene(&scene, &preset, &edge_pool, false);
        assert!(warnings.is_empty(), "unexpected warnings: {warnings:?}");
        assert_eq!(lines.len(), 2);
        assert_ne!(lines[0].voice, lines[1].voice);
        assert_eq!(lines[0].voice, "en-US-AndrewMultilingualNeural");
        assert_eq!(lines[1].voice, "en-US-AvaMultilingualNeural");

        // Assigning the same explicit voice to both characters triggers loud fallback reassignment.
        preset
            .character_voices
            .insert("kai".to_string(), "en-US-AvaMultilingualNeural".to_string());
        preset
            .character_voices
            .insert("mira".to_string(), "en-US-AvaMultilingualNeural".to_string());
        let (dedup_lines, dedup_warn) =
            resolve_dialogue_lines_for_scene(&scene, &preset, &edge_pool, false);
        assert_ne!(dedup_lines[0].voice, dedup_lines[1].voice);
        assert!(dedup_warn
            .iter()
            .any(|w| w.contains("Distinct-voice override")));

        // Missing voice emits a loud warning instead of silent fallback.
        preset
            .character_voices
            .insert("kai".to_string(), "en-US-DoesNotExistNeural".to_string());
        let (_missing_lines, missing_warn) =
            resolve_dialogue_lines_for_scene(&scene, &preset, &edge_pool, false);
        assert!(missing_warn
            .iter()
            .any(|w| w.contains("Voice fallback for speaker 'kai'")));
    }

    #[test]
    fn format_rate_formats_and_clamps_percentages() {
        assert_eq!(format_rate(-4), "-4%");
        assert_eq!(format_rate(0), "+0%");
        assert_eq!(format_rate(10), "+10%");
        assert_eq!(format_rate(-99), "-50%");
        assert_eq!(format_rate(99), "+50%");
    }
}
