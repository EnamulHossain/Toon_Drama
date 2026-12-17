#!/usr/bin/env python3
"""Analyze voice-over audio frequency/amplitude + optional transcript phonemes per video frame -> visemes.json.
Usage: python3 analyze_voice.py <audio_file> <out_visemes.json> [fps=30] [transcript.json|srt]
"""
import json, sys, subprocess, io, os, re
import numpy as np, soundfile as sf

if len(sys.argv) < 3:
    sys.exit(1)

audio_path, out_path = sys.argv[1], sys.argv[2]
fps = int(sys.argv[3]) if len(sys.argv) > 3 else 30
tr_path = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] and os.path.exists(sys.argv[4]) else None
SR = 16000

def load_words(p):
    if not p:
        return []
    raw = open(p, encoding='utf-8').read().strip()
    if p.endswith('.srt') or not raw.startswith('{'):
        out = []
        def ts(m): return int(m[0]) * 3600 + int(m[1]) * 60 + int(m[2]) + int(m[3]) / 1000
        for blk in re.split(r'\r?\n\s*\r?\n', raw):
            ls = [l.strip() for l in blk.splitlines() if l.strip()]
            tm = next((l for l in ls if '-->' in l), None)
            if not tm: continue
            ms = re.findall(r'(\d+):(\d+):(\d+)[,.](\d+)', tm)
            if len(ms) < 2: continue
            s, e = ts(ms[0]), ts(ms[1])
            txt = ' '.join(ls[ls.index(tm) + 1:])
            ws = re.findall(r'\S+', txt)
            if ws:
                dt = (e - s) / len(ws)
                for j, w in enumerate(ws):
                    out.append((s + j * dt, s + (j + 1) * dt, w))
        return out
    j = json.loads(raw)
    out = []
    for seg in (j.get('segments') or [{'words': j.get('words', [])}]):
        if seg.get('words'):
            for w in seg['words']:
                s, e = w.get('start', w.get('start_time')), w.get('end', w.get('end_time'))
                if s is not None and e is not None:
                    out.append((float(s), float(e), str(w.get('word', w.get('text', '')))))
        elif seg.get('text'):
            ws = str(seg['text']).split()
            if ws:
                s, e = float(seg['start']), float(seg['end'])
                dt = (e - s) / len(ws)
                for k, w in enumerate(ws):
                    out.append((s + k * dt, s + (k + 1) * dt, w))
    return out

WORDS = load_words(tr_path)
BILABIAL = set('পফবভমpbmPBM')
ROUNDED = set('ওউঊৌোুূoOuU')
OPEN_V = set('আঅএঐােৈaAeE')

def word_hint(t):
    for ws, we, w in WORDS:
        if ws <= t < we and len(w):
            u = (t - ws) / max(1e-4, we - ws)
            ch = w[min(len(w) - 1, int(u * len(w)))]
            if ch in BILABIAL: return 'line'
            if ch in ROUNDED: return 'o'
            if ch in OPEN_V: return 'open'
            return None
    return None

raw = subprocess.run(
    ['ffmpeg', '-v', 'error', '-i', audio_path, '-ac', '1', '-ar', str(SR), '-f', 'wav', '-'],
    capture_output=True, check=True
).stdout
y, _ = sf.read(io.BytesIO(raw))
if y.ndim > 1:
    y = y.mean(axis=1)

hop = max(1, SR // fps)
n_frames = max(1, len(y) // hop)
rms = np.zeros(n_frames)
low_ratio = np.zeros(n_frames)
high_ratio = np.zeros(n_frames)

win = np.hanning(hop)
freqs = np.fft.rfftfreq(hop, 1.0 / SR)
for i in range(n_frames):
    seg = y[i * hop:(i + 1) * hop]
    if len(seg) < hop:
        break
    rms[i] = np.sqrt(np.mean(seg ** 2))
    spec = np.abs(np.fft.rfft(seg * win))
    tot = np.sum(spec) + 1e-9
    low_ratio[i] = np.sum(spec[(freqs >= 180) & (freqs <= 750)]) / tot
    high_ratio[i] = np.sum(spec[(freqs >= 1200) & (freqs <= 4200)]) / tot

# Adaptive peak normalization so quiet & loud voices map consistently
active = rms[rms > np.percentile(rms, 30)]
ref = float(np.percentile(active, 92)) if len(active) else float(np.max(rms) + 1e-6)
ref = max(ref, 1e-5)

visemes = []
for i in range(n_frames):
    e = rms[i] / ref
    hint = word_hint(i / fps) if WORDS else None
    if e < 0.14:
        visemes.append('line')
    elif hint == 'line' and e < 0.72:
        visemes.append('line')
    elif e < 0.36:
        visemes.append('o' if hint == 'o' and e >= 0.22 else 'mid')
    elif hint == 'o' or (low_ratio[i] > 0.56 and high_ratio[i] < 0.26):
        visemes.append('o')
    else:
        visemes.append('open')

with open(out_path, 'w') as f:
    # energy = how loud the voice is, 0 silent .. 1 normal speech; the engine picks the shape from the letters of the word
    json.dump({'fps': fps, 'frames': visemes, 'energy': [round(float(min(1.6, x / ref)), 2) for x in rms[:len(visemes)]]}, f)
print(f'visemes: {len(visemes)} frames @ {fps}fps -> {out_path}')
