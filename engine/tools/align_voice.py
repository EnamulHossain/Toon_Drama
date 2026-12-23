#!/usr/bin/env python3
"""
Auto Voice Alignment Tool for bangla-toon-drama.

Modes:
  - auto (default): Uses faster-whisper or openai-whisper if installed,
                    otherwise falls back seamlessly to acoustic DP silence-snapping.
  - silence:        Zero extra deps (numpy + soundfile + ffmpeg). Uses dynamic programming
                    to align N transcript cues onto M detected speech blocks in real audio.
  - whisper:        Requires faster-whisper or openai-whisper.

Outputs (non-destructive by default):
  - words_aligned.json   (compatible with engine/transcript.js)
  - voice_aligned.srt    (synced SRT subtitles)
  - voice_aligned.wav    (only when NOT --retime: audio placed on target timeline with clean fades)
  - align_report.json    (structured report with per-cue metrics)
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import wave
from typing import Dict, List, Optional, Tuple

import numpy as np

try:
    import soundfile as sf
except ImportError:
    sf = None


def load_audio_mono(path: str, target_sr: int = 24000) -> Tuple[np.ndarray, int]:
    """Load any audio file (wav/mp3/m4a/ogg/flac/aac) as float32 mono."""
    ext = os.path.splitext(path)[1].lower()
    if ext == '.wav' and sf is not None:
        y, sr = sf.read(path, dtype='float32', always_2d=True)
        y = y.mean(axis=1)
        return y, int(sr)
    if ext == '.wav':
        with wave.open(path, 'rb') as w:
            sr = w.getframerate()
            ch = w.getnchannels()
            sw = w.getsampwidth()
            raw = w.readframes(w.getnframes())
            if sw == 2:
                y = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
            elif sw == 4:
                y = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
            else:
                raise ValueError(f'Unsupported WAV sample width: {sw}')
            if ch > 1:
                y = y.reshape(-1, ch).mean(axis=1)
            return y, int(sr)
    # Fallback via ffmpeg to temp PCM wav
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        tmp_path = tmp.name
    try:
        cmd = [
            'ffmpeg', '-y', '-v', 'error', '-i', path,
            '-ac', '1', '-ar', str(target_sr), '-f', 'wav', tmp_path
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f'ffmpeg decode failed: {res.stderr.strip()}')
        with wave.open(tmp_path, 'rb') as w:
            raw = w.readframes(w.getnframes())
            y = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
            return y, target_sr
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def save_wav_mono(path: str, y: np.ndarray, sr: int) -> None:
    pk = float(np.max(np.abs(y))) if len(y) else 0.0
    if pk > 0.96:
        y = y * (0.96 / pk)
    pcm = (np.clip(y, -1.0, 1.0) * 32767.0).astype(np.int16)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def detect_speech_blocks(
    y: np.ndarray,
    sr: int,
    min_silence: float = 0.24,
    win_ms: int = 20,
    min_block: float = 0.08,
) -> Tuple[List[Dict], np.ndarray, float]:
    """Detect speech blocks separated by pauses >= min_silence seconds."""
    win = max(1, int(sr * win_ms / 1000))
    n_win = len(y) // win
    if n_win == 0:
        return [], np.zeros(0, dtype=np.float32), win / sr
    frames = y[: n_win * win].reshape(n_win, win)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    p95 = float(np.percentile(rms, 95)) if len(rms) else 0.0
    thr = max(0.010, p95 * 0.055)
    hop_s = win / sr
    silent = rms < thr

    # Gather silence spans >= min_silence
    sil_spans = []
    i = 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]:
                j += 1
            if (j - i) * hop_s >= min_silence:
                sil_spans.append((i * hop_s, j * hop_s))
            i = j
        else:
            i += 1

    # Raw blocks between silence spans
    dur = len(y) / sr
    raw_blocks = []
    cur = 0.0
    for a, b in sil_spans:
        if a - cur >= min_block:
            raw_blocks.append((cur, a))
        cur = b
    if dur - cur >= min_block:
        raw_blocks.append((cur, dur))

    # Filter out ultra-quiet isolated breath/click blips
    blocks = []
    for a, b in raw_blocks:
        seg = y[int(a * sr): int(b * sr)]
        b_rms = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0
        b_dur = b - a
        if b_dur < 0.28 and b_rms < max(0.020, p95 * 0.14):
            continue
        blocks.append({
            'start': round(a, 4),
            'end': round(b, 4),
            'dur': round(b_dur, 4),
            'rms': round(b_rms, 4),
        })

    # Attach gap_before / gap_after
    for idx, bl in enumerate(blocks):
        bl['gap_before'] = round(bl['start'] - (blocks[idx - 1]['end'] if idx > 0 else 0.0), 4)
        bl['gap_after'] = round((blocks[idx + 1]['start'] - bl['end']) if idx + 1 < len(blocks) else 0.0, 4)

    return blocks, rms, hop_s


def clean_weight(text: str) -> float:
    """Character weight approximating Bangla/English spoken syllable count."""
    t = re.sub(r'[\s।,;:!?—–\-"\'()\[\]{}…\.]+', '', str(text or ''))
    return max(1.5, float(len(t)))


def dp_align_cues_to_blocks(cues: List[Dict], blocks: List[Dict], audio_dur: float) -> List[Tuple[int, int]]:
    """
    Monotonic DP partitioning of M speech blocks into N contiguous non-empty cue spans.
    Returns list of (b_start_idx, b_end_idx_inclusive) of length N.
    """
    N = len(cues)
    M = len(blocks)
    if N == 0:
        return []
    if M == 0:
        return [(0, 0)] * N
    if M < N:
        # Fewer detected silence blocks than cues: fall back to proportional time mapping
        return []

    weights = [clean_weight(c['text']) for c in cues]
    tot_w = sum(weights)
    tot_speech = sum(b['dur'] for b in blocks)
    # Estimate speaking rate from total speech vs total characters
    avg_char_dur = tot_speech / max(1.0, tot_w)

    # Prefix sums of block active speech durations
    pref_sp = [0.0]
    for b in blocks:
        pref_sp.append(pref_sp[-1] + b['dur'])

    # Normalize loudness for speaker-change acoustic contrast bonus
    rms_vals = [b['rms'] for b in blocks]
    rms_std = float(np.std(rms_vals)) or 1.0

    def seg_cost(ci: int, bi: int, bj: int) -> float:
        # Active speech duration inside blocks[bi..bj]
        sp_dur = max(0.05, pref_sp[bj + 1] - pref_sp[bi])
        est_dur = max(0.25, weights[ci] * avg_char_dur)
        # Penalize mismatch between expected character duration and real speech duration
        dur_err = math.log(sp_dur / est_dur)
        cost = 5.5 * (dur_err ** 2)

        # Penalize spanning across very long pauses inside a SINGLE cue (likely a cue break!)
        for k in range(bi, bj):
            g = blocks[k]['gap_after']
            if g >= 0.55:
                cost += 3.2 * (g - 0.45)
            elif g >= 0.42:
                cost += 0.9 * (g - 0.35)

        # Reward ending a cue right before a natural pause
        if ci < N - 1 and bj < M - 1:
            g_after = blocks[bj]['gap_after']
            if g_after >= 0.52:
                cost -= 1.6 + min(1.4, (g_after - 0.52) * 2.0)
            elif g_after >= 0.36:
                cost -= 0.55
            else:
                cost += 1.4  # unlikely cue boundary with tiny pause

            # Speaker-change contrast bonus (gentle)
            if cues[ci].get('speaker') != cues[ci + 1].get('speaker'):
                rms_jump = abs(blocks[bj]['rms'] - blocks[bj + 1]['rms']) / rms_std
                cost -= min(0.8, 0.35 * rms_jump)
        return cost

    INF = 1e18
    dp = [[INF] * M for _ in range(N)]
    prev = [[-1] * M for _ in range(N)]

    for bj in range(0, M - (N - 1)):
        dp[0][bj] = seg_cost(0, 0, bj)

    for ci in range(1, N):
        min_bj = ci
        max_bj = M - (N - ci)
        for bj in range(min_bj, max_bj + 1):
            best_c = INF
            best_p = -1
            for bi in range(ci, bj + 1):
                c0 = dp[ci - 1][bi - 1]
                if c0 >= INF * 0.5:
                    continue
                val = c0 + seg_cost(ci, bi, bj)
                if val < best_c:
                    best_c = val
                    best_p = bi - 1
            dp[ci][bj] = best_c
            prev[ci][bj] = best_p

    # Backtrack from last cue ending at M - 1
    spans = [(0, 0)] * N
    cur_end = M - 1
    for ci in range(N - 1, -1, -1):
        p = prev[ci][cur_end]
        if ci > 0 and p < 0:
            raise RuntimeError(f'DP backtrack failed at cue {ci}, end={cur_end}')
        b_start = 0 if ci == 0 else p + 1
        spans[ci] = (b_start, cur_end)
        cur_end = p
    return spans


def slice_with_fade(y: np.ndarray, sr: int, a: float, b: float, fade_ms: float = 18.0) -> np.ndarray:
    i0 = max(0, int(round(a * sr)))
    i1 = min(len(y), int(round(b * sr)))
    seg = y[i0:i1].copy()
    fn = min(len(seg) // 2, int(round(sr * fade_ms / 1000.0)))
    if fn > 0:
        ramp = 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, fn, dtype=np.float32))
        seg[:fn] *= ramp
        seg[-fn:] *= ramp[::-1]
    return seg


def distribute_words(words: List[Dict], t0: float, t1: float, blocks_sub: Optional[List[Dict]] = None, shift: float = 0.0) -> List[Dict]:
    """Spread words smoothly across [t0, t1], respecting active block energy when available."""
    if not words:
        return []
    weights = [clean_weight(w['word']) for w in words]
    tot_w = sum(weights)
    if not blocks_sub or len(blocks_sub) <= 1:
        dur = max(0.05, t1 - t0)
        cur = t0
        out = []
        for w, wt in zip(words, weights):
            wd = dur * (wt / tot_w)
            nw = dict(w)
            nw['start'] = round(cur, 3)
            nw['end'] = round(cur + wd, 3)
            cur += wd
            out.append(nw)
        out[-1]['end'] = round(t1, 3)
        return out

    # Cumulative active speech time mapped back to real timeline coordinates (skips internal pauses cleanly!)
    active = []
    acc = 0.0
    for bl in blocks_sub:
        bs, be = bl['start'] + shift, bl['end'] + shift
        active.append((acc, acc + bl['dur'], bs, be))
        acc += bl['dur']

    def map_pos(u: float) -> float:
        target = max(0.0, min(acc, u * acc))
        for a0, a1, ts, te in active:
            if target <= a1 or a1 == active[-1][1]:
                frac = 0.0 if a1 <= a0 else (target - a0) / (a1 - a0)
                return ts + frac * (te - ts)
        return t1

    cur_w = 0.0
    out = []
    for w, wt in zip(words, weights):
        u0 = cur_w / tot_w
        u1 = (cur_w + wt) / tot_w
        cur_w += wt
        nw = dict(w)
        nw['start'] = round(map_pos(u0), 3)
        nw['end'] = round(max(map_pos(u0) + 0.04, map_pos(u1)), 3)
        out.append(nw)
    out[0]['start'] = round(t0, 3)
    out[-1]['end'] = round(t1, 3)
    return out


def try_whisper_align(audio_path: str, cues: List[Dict], all_words: List[Dict], model_name: str, lang: str) -> Optional[List[Dict]]:
    """Run faster-whisper or openai-whisper if available; return word list [{word, start, end}] or None."""
    try:
        from faster_whisper import WhisperModel
        print(f'[align] Using faster-whisper (model={model_name}, lang={lang})...', file=sys.stderr)
        wm = WhisperModel(model_name, compute_type='int8')
        segs, _ = wm.transcribe(audio_path, language=lang or None, word_timestamps=True)
        out = []
        for s in segs:
            for wd in (s.words or []):
                out.append({'word': wd.word.strip(), 'start': float(wd.start), 'end': float(wd.end)})
        return out if out else None
    except ImportError:
        pass
    except Exception as e:
        print(f'[align] faster-whisper failed ({e}); falling back to silence DP.', file=sys.stderr)

    try:
        import whisper
        print(f'[align] Using openai-whisper (model={model_name}, lang={lang})...', file=sys.stderr)
        wm = whisper.load_model(model_name)
        res = wm.transcribe(audio_path, language=lang or None, word_timestamps=True)
        out = []
        for s in res.get('segments', []):
            for wd in s.get('words', []):
                out.append({'word': wd['word'].strip(), 'start': float(wd['start']), 'end': float(wd['end'])})
        return out if out else None
    except ImportError:
        return None
    except Exception as e:
        print(f'[align] openai-whisper failed ({e}); falling back to silence DP.', file=sys.stderr)
        return None


def map_whisper_words_to_script(script_words: List[Dict], wh_words: List[Dict], audio_dur: float) -> List[Dict]:
    """Map Whisper recognized word timestamps back onto original script spelling monotonically."""
    from difflib import SequenceMatcher
    if not wh_words:
        return []
    n, m = len(script_words), len(wh_words)
    # Match tokens proportionally with sequence matcher anchors
    s_norm = [re.sub(r'[^\w\u0980-\u09FF]+', '', w['word']).lower() for w in script_words]
    w_norm = [re.sub(r'[^\w\u0980-\u09FF]+', '', w['word']).lower() for w in wh_words]
    sm = SequenceMatcher(None, s_norm, w_norm, autojunk=False)
    anchors = {}
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            anchors[blk.a + k] = (wh_words[blk.b + k]['start'], wh_words[blk.b + k]['end'])

    # Interpolate unmatched script words cleanly between neighboring anchors
    res = [dict(w) for w in script_words]
    known = sorted(anchors.keys())
    if not known:
        return distribute_words(script_words, wh_words[0]['start'], min(audio_dur, wh_words[-1]['end']))

    for i in range(n):
        if i in anchors:
            res[i]['start'] = round(anchors[i][0], 3)
            res[i]['end'] = round(anchors[i][1], 3)
        else:
            prev_k = max([k for k in known if k < i], default=None)
            next_k = min([k for k in known if k > i], default=None)
            t0 = anchors[prev_k][1] if prev_k is not None else wh_words[0]['start']
            t1 = anchors[next_k][0] if next_k is not None else wh_words[-1]['end']
            i0 = (prev_k + 1) if prev_k is not None else 0
            i1 = (next_k - 1) if next_k is not None else n - 1
            sub = distribute_words(script_words[i0: i1 + 1], t0, max(t0 + 0.08, t1))
            res[i] = sub[i - i0]
    return res


def fmt_srt(t: float) -> str:
    ms = max(0, int(round(t * 1000)))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def write_outputs(
    out_dir: str,
    prefix: str,
    meta: Dict,
    aligned_segs: List[Dict],
    aligned_words: List[Dict],
    report: Dict,
    y_out: Optional[np.ndarray],
    sr: int,
) -> Dict[str, str]:
    os.makedirs(out_dir, exist_ok=True)
    paths = {}
    json_path = os.path.join(out_dir, f'{prefix}_aligned.json')
    srt_path = os.path.join(out_dir, f'{prefix}_aligned.srt')
    rep_path = os.path.join(out_dir, 'align_report.json')

    payload = {
        'metadata': meta,
        'segments': aligned_segs,
        'words': aligned_words,
    }
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    paths['json'] = json_path

    srt_blocks = []
    for i, seg in enumerate(aligned_segs, 1):
        srt_blocks.append(f"{i}\n{fmt_srt(seg['start'])} --> {fmt_srt(seg['end'])}\n{seg['text']}\n")
    with open(srt_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(srt_blocks))
    paths['srt'] = srt_path

    if y_out is not None:
        wav_path = os.path.join(out_dir, f'{prefix}_aligned.wav')
        save_wav_mono(wav_path, y_out, sr)
        paths['audio'] = wav_path

    with open(rep_path, 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    paths['report'] = rep_path
    return paths


def main() -> int:
    ap = argparse.ArgumentParser(description='Auto Voice Alignment Tool')
    ap.add_argument('--audio', required=True)
    ap.add_argument('--input-json', required=True, help='Normalized cues+words JSON prepared by engine/align.js')
    ap.add_argument('--out-dir', required=True)
    ap.add_argument('--prefix', default='voice')
    ap.add_argument('--method', choices=['auto', 'silence', 'whisper'], default='auto')
    ap.add_argument('--model', default='small')
    ap.add_argument('--lang', default='bn')
    ap.add_argument('--target', type=float, default=None, help='Target output duration in seconds (pads/places cues cleanly)')
    ap.add_argument('--retime', action='store_true', help='Only retime JSON/SRT onto real audio without modifying audio file')
    ap.add_argument('--min-silence', type=float, default=0.24)
    ap.add_argument('--fade-ms', type=float, default=18.0)
    ap.add_argument('--pad-pre', type=float, default=0.06, help='Extra padding before each cue slice (sec)')
    ap.add_argument('--pad-post', type=float, default=0.08, help='Extra padding after each cue slice (sec)')
    args = ap.parse_args()

    with open(args.input_json, 'r', encoding='utf-8') as f:
        data = json.load(f)
    cues = data.get('cues', [])
    orig_meta = data.get('metadata', {})
    if not cues:
        print('ERROR: no cues found in transcript', file=sys.stderr)
        return 1

    all_words = []
    for ci, c in enumerate(cues):
        for w in c['words']:
            nw = dict(w)
            nw.setdefault('cue', c.get('cue', ci + 1))
            nw.setdefault('speaker', c.get('speaker', 'speaker_0'))
            all_words.append(nw)

    y, sr = load_audio_mono(args.audio)
    audio_dur = len(y) / sr
    script_end = max(float(c.get('end', 0.0)) for c in cues)
    target_dur = args.target if args.target is not None else (audio_dur if args.retime else (script_end if script_end > audio_dur + 0.5 else audio_dur))

    used_method = args.method
    wh_words = None
    if args.method in ('auto', 'whisper'):
        wh_words = try_whisper_align(args.audio, cues, all_words, args.model, args.lang)
        if wh_words:
            used_method = 'whisper'
        elif args.method == 'whisper':
            print('ERROR: Whisper requested (--method whisper) but faster-whisper / openai-whisper is not installed.', file=sys.stderr)
            return 2
        else:
            used_method = 'silence'

    blocks, _, _ = detect_speech_blocks(y, sr, min_silence=args.min_silence)
    cue_reports = []
    aligned_words: List[Dict] = []
    aligned_segs: List[Dict] = []
    y_out: Optional[np.ndarray] = None

    if used_method == 'whisper' and wh_words:
        mapped = map_whisper_words_to_script(all_words, wh_words, audio_dur)
        # Group back by cue
        pos = 0
        for ci, c in enumerate(cues):
            nw = len(c['words'])
            cw = mapped[pos: pos + nw]
            pos += nw
            aligned_words.extend(cw)
            aligned_segs.append({
                'cue': c.get('cue', ci + 1),
                'speaker': c.get('speaker', 'speaker_0'),
                'start': cw[0]['start'],
                'end': cw[-1]['end'],
                'text': c['text'],
            })
            cue_reports.append({
                'cue': c.get('cue', ci + 1),
                'speaker': c.get('speaker'),
                'orig_span': [round(c.get('start', 0), 3), round(c.get('end', 0), 3)],
                'aligned_span': [cw[0]['start'], cw[-1]['end']],
                'dur': round(cw[-1]['end'] - cw[0]['start'], 3),
            })
        if not args.retime and target_dur > audio_dur + 0.05:
            y_out = np.zeros(int(round(target_dur * sr)), dtype=np.float32)
            y_out[:len(y)] = y
    else:
        # Silence DP alignment
        spans = dp_align_cues_to_blocks(cues, blocks, audio_dur)
        if not spans:
            # Fallback proportional alignment if audio has fewer pauses than cues
            tot_w = sum(clean_weight(c['text']) for c in cues)
            cur = 0.0
            for ci, c in enumerate(cues):
                cd = audio_dur * (clean_weight(c['text']) / tot_w)
                a0, a1 = cur, min(audio_dur, cur + cd)
                cur = a1
                cw = distribute_words(c['words'], a0, a1)
                aligned_words.extend(cw)
                aligned_segs.append({
                    'cue': c.get('cue', ci + 1),
                    'speaker': c.get('speaker', 'speaker_0'),
                    'start': round(a0, 3),
                    'end': round(a1, 3),
                    'text': c['text'],
                })
                cue_reports.append({
                    'cue': c.get('cue', ci + 1),
                    'speaker': c.get('speaker'),
                    'mode': 'proportional_fallback',
                    'orig_span': [round(c.get('start', 0), 3), round(c.get('end', 0), 3)],
                    'audio_span': [round(a0, 3), round(a1, 3)],
                    'aligned_span': [round(a0, 3), round(a1, 3)],
                })
        else:
            # Extract acoustic slices for each cue
            slices = []
            for ci, (bi, bj) in enumerate(spans):
                raw_a = blocks[bi]['start']
                raw_b = blocks[bj]['end']
                # Safe padding constrained so we don't bleed into neighbor block
                prev_end = blocks[bi - 1]['end'] if bi > 0 else 0.0
                next_start = blocks[bj + 1]['start'] if bj + 1 < len(blocks) else audio_dur
                sa = max(prev_end, raw_a - min(args.pad_pre, (raw_a - prev_end) * 0.45))
                sb = min(next_start, raw_b + min(args.pad_post, (next_start - raw_b) * 0.45))
                slices.append((sa, sb, blocks[bi: bj + 1]))

            if args.retime or target_dur <= audio_dur + 0.5:
                # Keep original audio timeline untouched, snap JSON/SRT directly onto real speech spans
                for ci, c in enumerate(cues):
                    sa, sb, bsub = slices[ci]
                    cw = distribute_words(c['words'], sa, sb, bsub, shift=0.0)
                    aligned_words.extend(cw)
                    aligned_segs.append({
                        'cue': c.get('cue', ci + 1),
                        'speaker': c.get('speaker', 'speaker_0'),
                        'start': round(sa, 3),
                        'end': round(sb, 3),
                        'text': c['text'],
                    })
                    cps = clean_weight(c['text']) / max(0.1, sb - sa)
                    cue_reports.append({
                        'cue': c.get('cue', ci + 1),
                        'speaker': c.get('speaker'),
                        'orig_span': [round(c.get('start', 0), 3), round(c.get('end', 0), 3)],
                        'audio_span': [round(sa, 3), round(sb, 3)],
                        'aligned_span': [round(sa, 3), round(sb, 3)],
                        'chars_per_sec': round(cps, 1),
                    })
                if not args.retime and target_dur > audio_dur + 0.05:
                    y_out = np.zeros(int(round(target_dur * sr)), dtype=np.float32)
                    y_out[:len(y)] = y
            else:
                # Place acoustic slices onto target_dur timeline preserving target cue start cues & breathing gaps!
                n_out = int(round(target_dur * sr))
                y_out = np.zeros(n_out, dtype=np.float32)
                placed = []
                min_gap = 0.25
                # Reserve subtle tail after last cue for outro card if target > script_end else 0.08
                prev_end_dst = 0.0
                tot_slices_dur = sum(sb - sa for sa, sb, _ in slices)
                slack = max(0.0, target_dur - tot_slices_dur)
                even_gap = slack / max(1, len(cues))

                for ci, c in enumerate(cues):
                    sa, sb, bsub = slices[ci]
                    sd = sb - sa
                    # Remaining audio duration after this cue
                    rem_audio = sum((slices[k][1] - slices[k][0]) for k in range(ci + 1, len(cues)))
                    rem_min_gaps = min_gap * max(0, len(cues) - ci - 1)
                    max_start = target_dur - rem_audio - rem_min_gaps - sd

                    # Desired start: cue's target start from JSON/SRT, nudged if needed to stay monotonic & fit
                    desired = float(c.get('start', prev_end_dst + even_gap))
                    min_start = 0.04 if ci == 0 else prev_end_dst + min_gap
                    dst_a = max(min_start, min(max_start, desired))
                    dst_b = dst_a + sd
                    prev_end_dst = dst_b

                    seg_audio = slice_with_fade(y, sr, sa, sb, fade_ms=args.fade_ms)
                    i0 = int(round(dst_a * sr))
                    i1 = min(n_out, i0 + len(seg_audio))
                    y_out[i0:i1] += seg_audio[: i1 - i0]

                    shift = dst_a - sa
                    cw = distribute_words(c['words'], dst_a, dst_b, bsub, shift=shift)
                    aligned_words.extend(cw)
                    aligned_segs.append({
                        'cue': c.get('cue', ci + 1),
                        'speaker': c.get('speaker', 'speaker_0'),
                        'start': round(dst_a, 3),
                        'end': round(dst_b, 3),
                        'text': c['text'],
                    })
                    cps = clean_weight(c['text']) / max(0.1, sum(b['dur'] for b in bsub))
                    placed.append((dst_a, dst_b))
                    cue_reports.append({
                        'cue': c.get('cue', ci + 1),
                        'speaker': c.get('speaker'),
                        'orig_span': [round(c.get('start', 0), 3), round(c.get('end', 0), 3)],
                        'audio_span': [round(sa, 3), round(sb, 3)],
                        'aligned_span': [round(dst_a, 3), round(dst_b, 3)],
                        'gap_after': None,
                        'chars_per_sec': round(cps, 1),
                    })
                for i in range(len(cue_reports)):
                    if i + 1 < len(cue_reports):
                        cue_reports[i]['gap_after'] = round(cue_reports[i + 1]['aligned_span'][0] - cue_reports[i]['aligned_span'][1], 3)
                    else:
                        cue_reports[i]['gap_after'] = round(target_dur - cue_reports[i]['aligned_span'][1], 3)

    final_dur = target_dur if y_out is not None else audio_dur
    meta = {
        **orig_meta,
        'total_duration_seconds': round(final_dur, 3),
        'alignment_method': used_method,
        'alignment_mode': 'retime' if args.retime else ('place_on_target' if y_out is not None else 'retime'),
        'source_audio_seconds': round(audio_dur, 3),
        'source_script_seconds': round(script_end, 3),
        'detected_speech_blocks': len(blocks),
        'timing_note': f'Auto-aligned via engine/make.js --align (method={used_method}).',
    }
    report = {
        'method': used_method,
        'mode': meta['alignment_mode'],
        'audio_duration': round(audio_dur, 3),
        'script_duration': round(script_end, 3),
        'output_duration': round(final_dur, 3),
        'blocks_detected': len(blocks),
        'cues_count': len(cues),
        'cues': cue_reports,
    }
    out_paths = write_outputs(args.out_dir, args.prefix, meta, aligned_segs, aligned_words, report, y_out, sr)
    report['outputs'] = out_paths
    print(json.dumps(report, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
