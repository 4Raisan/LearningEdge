use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;

use super::narration::parse_wav_metadata;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimeSpanMs {
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioAnalysisReport {
    pub sample_rate: u32,
    pub duration_ms: u64,
    pub rms_envelope: Vec<f32>,
    pub pause_intervals_ms: Vec<TimeSpanMs>,
    pub onset_timestamps_ms: Vec<u64>,
    pub peak_amplitude: f32,
    pub speech_ratio: f32,
}

/// Native Rust PCM audio envelope, silence/pause, and onset cadence analyzer.
/// Replaces Python `librosa` for deterministic offline speech-timing analysis.
pub fn analyze_pcm_samples(
    samples: &[i16],
    sample_rate: u32,
    frame_ms: u64,
    hop_ms: u64,
) -> Result<AudioAnalysisReport> {
    if sample_rate == 0 {
        return Err(anyhow!("Sample rate must be greater than zero"));
    }
    let hop_samples = ((sample_rate as u64 * hop_ms.max(10)) / 1000).max(1) as usize;
    let win_samples = ((sample_rate as u64 * frame_ms.max(hop_ms)) / 1000).max(hop_samples as u64) as usize;
    let duration_ms = ((samples.len() as u64) * 1000) / (sample_rate as u64);

    if samples.is_empty() {
        return Ok(AudioAnalysisReport {
            sample_rate,
            duration_ms: 0,
            rms_envelope: Vec::new(),
            pause_intervals_ms: Vec::new(),
            onset_timestamps_ms: Vec::new(),
            peak_amplitude: 0.0,
            speech_ratio: 0.0,
        });
    }

    let mut peak = 0.0f32;
    for &s in samples {
        let a = (s as f32 / 32768.0).abs();
        if a > peak {
            peak = a;
        }
    }

    let mut rms_envelope = Vec::new();
    let mut pos = 0usize;
    while pos < samples.len() {
        let end = (pos + win_samples).min(samples.len());
        let mut sum_sq = 0.0f64;
        for &s in &samples[pos..end] {
            let v = s as f64 / 32768.0;
            sum_sq += v * v;
        }
        let rms = (sum_sq / (end - pos) as f64).sqrt() as f32;
        rms_envelope.push(rms);
        pos += hop_samples;
    }

    let max_rms = rms_envelope
        .iter()
        .copied()
        .fold(0.0f32, f32::max);
    let silence_thresh = (max_rms * 0.14).max(0.012);

    // Silence/pause intervals (>= 120ms)
    let mut pause_intervals_ms = Vec::new();
    let mut pause_start: Option<u64> = None;
    let mut voiced_frames = 0usize;

    for (idx, &rms) in rms_envelope.iter().enumerate() {
        let t_ms = (idx as u64 * hop_samples as u64 * 1000) / sample_rate as u64;
        if rms < silence_thresh {
            if pause_start.is_none() {
                pause_start = Some(t_ms);
            }
        } else {
            voiced_frames += 1;
            if let Some(st) = pause_start.take() {
                if t_ms > st + 120 {
                    pause_intervals_ms.push(TimeSpanMs {
                        start_ms: st,
                        end_ms: t_ms,
                    });
                }
            }
        }
    }
    if let Some(st) = pause_start {
        if duration_ms > st + 120 {
            pause_intervals_ms.push(TimeSpanMs {
                start_ms: st,
                end_ms: duration_ms,
            });
        }
    }

    // Energy-flux speech onset detection (min 150ms spacing)
    let mut onset_timestamps_ms = Vec::new();
    let flux_thresh = (max_rms * 0.28).max(0.02);
    let mut last_onset: Option<u64> = None;
    for idx in 1..rms_envelope.len() {
        let prev = rms_envelope[idx - 1];
        let curr = rms_envelope[idx];
        let flux = curr - prev;
        if flux > flux_thresh && prev < silence_thresh * 1.6 {
            let t_ms = (idx as u64 * hop_samples as u64 * 1000) / sample_rate as u64;
            if last_onset.map(|lo| t_ms >= lo + 150).unwrap_or(true) {
                onset_timestamps_ms.push(t_ms);
                last_onset = Some(t_ms);
            }
        }
    }

    let speech_ratio = if rms_envelope.is_empty() {
        0.0
    } else {
        voiced_frames as f32 / rms_envelope.len() as f32
    };

    Ok(AudioAnalysisReport {
        sample_rate,
        duration_ms,
        rms_envelope,
        pause_intervals_ms,
        onset_timestamps_ms,
        peak_amplitude: peak,
        speech_ratio,
    })
}

pub fn analyze_wav_file(wav_path: &Path) -> Result<AudioAnalysisReport> {
    let bytes = std::fs::read(wav_path)?;
    let meta = parse_wav_metadata(&bytes)?;
    if meta.bits_per_sample != 16 {
        return Err(anyhow!(
            "Unsupported WAV bit depth {} (expected 16-bit PCM)",
            meta.bits_per_sample
        ));
    }
    let data = &bytes[meta.data_offset..meta.data_offset + meta.data_size];
    let channels = meta.channels.max(1) as usize;
    let frame_stride = channels * 2;
    let mut mono = Vec::with_capacity(data.len() / frame_stride);
    for frame in data.chunks_exact(frame_stride) {
        let mut acc = 0i32;
        for ch in 0..channels {
            let lo = frame[ch * 2];
            let hi = frame[ch * 2 + 1];
            acc += i16::from_le_bytes([lo, hi]) as i32;
        }
        mono.push((acc / channels as i32) as i16);
    }
    analyze_pcm_samples(&mono, meta.sample_rate, 40, 20)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analyzes_rms_onsets_and_pauses_in_pcm_audio() {
        let sr = 16_000u32;
        let mut samples = Vec::new();
        // 0.0-0.4s: first spoken burst (tone)
        for i in 0..(sr * 4 / 10) {
            let v = ((i as f32 * 0.08).sin() * 14000.0) as i16;
            samples.push(v);
        }
        // 0.4-0.9s: silence pause (500ms)
        samples.extend(std::iter::repeat_n(0i16, (sr * 5 / 10) as usize));
        // 0.9-1.3s: second spoken burst
        for i in 0..(sr * 4 / 10) {
            let v = ((i as f32 * 0.11).sin() * 16000.0) as i16;
            samples.push(v);
        }

        let report = analyze_pcm_samples(&samples, sr, 40, 20).unwrap();
        assert_eq!(report.sample_rate, 16_000);
        assert!(report.duration_ms >= 1250);
        assert!(!report.rms_envelope.is_empty());
        assert!(
            !report.pause_intervals_ms.is_empty(),
            "Expected at least one detected pause between bursts"
        );
        let p0 = &report.pause_intervals_ms[0];
        assert!(p0.start_ms >= 350 && p0.end_ms >= 750);
        assert!(
            !report.onset_timestamps_ms.is_empty(),
            "Expected onset detection at the second burst (~900ms)"
        );
    }
}
