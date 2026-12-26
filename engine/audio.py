#!/usr/bin/env python3
"""Soundtrack builder:  python3 audio.py cues.json out.wav   (cues.json is written by make.js)

Mixing model (fixed gain staging, NOT auto-normalised effects):
  layer      | target RMS (with voice) | (no voice)
  voice      | -20 dBFS                |  —
  music bed  | -32 dBFS                | -25 dBFS
  ambience   | -57 dBFS                | -50 dBFS   (birds, murmur, traffic, water, crickets, rain) — ~25 dB under the music, barely there
  effects    | -48 dBFS                | -41 dBFS   (steps, coins, horn, bell, animal calls, phone, knock…) — ~16 dB under the music
Each layer is normalised once over the parts where it is active, then set to its target, so the per-event
`vol` values only change balance INSIDE a layer and can never make ambience louder than the music.
Ambience/effects are ducked under the voice. Real recordings in sounds/<name>.(wav|mp3) replace synths.
"""
import json, sys, os, subprocess, io, numpy as np, soundfile as sf
from scipy.signal import lfilter, butter, sosfilt

cue = json.load(open(sys.argv[1])); OUT = sys.argv[2]
SR = 44100
N = int((cue['total'] + 0.5) * SR)
rng = np.random.default_rng(7)

def at(t): return int(t * SR)
def env(n, a=0.01, r=0.1):
    e = np.ones(n); ai, ri = max(1, min(n, int(a * SR))), max(1, min(n, int(r * SR)))
    e[:ai] = np.linspace(0, 1, ai); e[-ri:] *= np.linspace(1, 0, ri); return e
def add(buf, sig, t, gain=1.0):
    i = at(t)
    if i < 0: sig = sig[-i:]; i = 0
    if isinstance(buf, tuple):
        bl, br, pan = buf[0], buf[1], float(CUR_PAN[0])
        j = min(len(bl), i + len(sig))
        if i < len(bl) and j > i:
            ang = (np.clip(pan, -1.0, 1.0) + 1.0) * (np.pi / 4.0)
            seg = sig[:j - i] * gain
            bl[i:j] += seg * np.cos(ang); br[i:j] += seg * np.sin(ang)
        return
    j = min(len(buf), i + len(sig))
    if i < len(buf) and j > i: buf[i:j] += sig[:j - i] * gain
CUR_PAN = [0.0]
def lp(x, a): return lfilter([a], [1, -(1 - a)], x)
def band(x, lo, hi):
    sos = butter(2, [lo / (SR / 2), hi / (SR / 2)], btype='band', output='sos'); return sosfilt(sos, x)
def lowp(x, fc):
    sos = butter(2, fc / (SR / 2), btype='low', output='sos'); return sosfilt(sos, x)
def highp(x, fc):
    sos = butter(2, fc / (SR / 2), btype='high', output='sos'); return sosfilt(sos, x)
def harm(f0, n, k=8, roll=1.0):
    """harmonic tone with a time-varying f0 array (len n)"""
    ph = 2 * np.pi * np.cumsum(f0) / SR; s = np.zeros(n)
    for h in range(1, k + 1): s += np.sin(h * ph) / (h ** roll)
    return s
NAMES = {'C': -9, 'C#': -8, 'D': -7, 'D#': -6, 'E': -5, 'F': -4, 'F#': -3, 'G': -2, 'G#': -1, 'A': 0, 'A#': 1, 'B': 2}
def nf(n): return 440 * 2 ** ((NAMES[n[:-1]] + (int(n[-1]) - 4) * 12) / 12)
_AUDIO_CACHE = {}
def load_audio(p):
    if p in _AUDIO_CACHE: return _AUDIO_CACHE[p]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'wav', '-'], capture_output=True, check=True).stdout
    x, _ = sf.read(io.BytesIO(raw))
    _AUDIO_CACHE[p] = x
    return x
SOUNDS = cue.get('soundsDir')
ROOT_SOUNDS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'sounds')
ENGINE_SOUNDS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds')
_EXTS = ('.wav', '.mp3', '.ogg', '.m4a', '.flac')
_SOUND_ALIASES = {
    'steps': ['footstep', 'footsteps'],
    'footstep': ['footsteps', 'steps'],
    'whoosh': ['woosh'],
    'jam': ['jam', 'traffic_jam', 'noisy_city_traffic'],
    'traffic': ['traffic_jam', 'noisy_city_traffic'],
    'brake_screech': ['car_braking', 'brake'],
    'birds': ['bird', 'chirp', 'chirping', 'sparrow'],
    'bark': ['barking', 'dog_bark', 'dog'],
    'horn': ['car_horn', 'honk', 'traffic_horn'],
    'bell': ['rickshaw_bell', 'cycle_bell', 'bicycle_bell'],
    'murmur': ['crowd', 'chatter', 'bazar', 'market'],
    'crowd': ['murmur', 'chatter', 'market'],
    'wind': ['breeze', 'gust', 'howling_wind'],
    'crickets': ['cricket', 'night_insects'],
    'water': ['river', 'stream', 'waves', 'pond'],
    'rain': ['rainfall', 'drizzle', 'thunder_rain'],
    'rooster': ['cock', 'cock_a_doodle'],
    'music_horror': ['horror', 'horror_background_atmosphere', 'paranormal_horror', 'scary_foley'],
    'music_tense': ['thriller', 'dangerous', 'true_evil', 'horror'],
    'music_comedy': ['comedy_sneaky', 'cheesy_chirp'],
    'music_action': ['aggressive', 'community_running', 'luminewave'],
}
def _norm_sound(s):
    return s.lower().replace('-', '_').replace(' ', '_')
def _find_sound_candidates(base_dir, name):
    if not base_dir or not os.path.isdir(base_dir): return []
    cands = []
    nm = _norm_sound(name)
    files = sorted(f for f in os.listdir(base_dir) if f.lower().endswith(_EXTS))
    for ext in _EXTS:
        p = os.path.join(base_dir, name + ext)
        if os.path.exists(p): cands.append(p)
    sub = os.path.join(base_dir, name)
    if os.path.isdir(sub):
        for fn in sorted(os.listdir(sub)):
            if fn.lower().endswith(_EXTS): cands.append(os.path.join(sub, fn))
    # Normalized exact match (e.g. footstep_on_wood_foley -> footstep-on-wood-foley.mp3)
    for fn in files:
        stem = _norm_sound(os.path.splitext(fn)[0])
        if stem == nm:
            p = os.path.join(base_dir, fn)
            if p not in cands: cands.append(p)
    # Prefix / token / alias match (e.g. footstep -> footstep-on-wood-foley.mp3, horror -> horror*.mp3)
    terms = [nm] + _SOUND_ALIASES.get(nm, [])
    for term in terms:
        for fn in files:
            stem = _norm_sound(os.path.splitext(fn)[0])
            tokens = stem.split('_')
            if stem.startswith(term + '_') or term in tokens or (len(term) >= 4 and term in stem):
                p = os.path.join(base_dir, fn)
                if p not in cands: cands.append(p)
    return cands
def real(name, vary=False):
    seen_dirs = []
    for d in (SOUNDS, ROOT_SOUNDS, ENGINE_SOUNDS):
        if d and d not in seen_dirs:
            seen_dirs.append(d)
            cands = _find_sound_candidates(d, name)
            if cands:
                pick = cands[int(rng.integers(0, len(cands)))] if (vary and len(cands) > 1) else cands[0]
                return load_audio(pick)
    return None
def loop_crossfade(r, n, fade_s=0.35):
    if len(r) == 0: return np.zeros(n)
    if len(r) >= n: return r[:n].copy()
    cf = min(int(fade_s * SR), len(r) // 4)
    if cf < 16: return np.tile(r, n // len(r) + 1)[:n]
    step = len(r) - cf
    out = np.zeros(n + len(r))
    w_in = np.linspace(0, 1, cf); w_out = 1.0 - w_in
    pos = 0
    while pos < n:
        seg = r.copy()
        if pos > 0: seg[:cf] *= w_in
        end = pos + len(seg)
        if pos > 0: out[pos:pos + cf] *= w_out
        out[pos:end] += seg
        pos += step
    return out[:n]

# ================================================================== VOICE
voice = np.zeros(N)
if cue.get('voice'):
    v = load_audio(cue['voice'])
    for a, b, t in cue['voicePlacement']:
        seg = v[at(a):at(b)].copy()
        if len(seg) == 0: continue
        f = min(len(seg) // 2, int(0.012 * SR)); seg[:f] *= np.linspace(0, 1, f); seg[len(seg) - f:] *= np.linspace(1, 0, f)
        add(voice, seg, t)
HAS_VOICE = bool(np.any(voice))

# ================================================================== MUSIC
score = np.zeros(N)
def pad(chord, dur, vol):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for note in chord:
        f = nf(note)
        for det in (-0.6, 0.6): s += np.sin(2 * np.pi * (f + det) * t) * 0.5 + 0.1 * np.sin(2 * np.pi * 2 * (f + det) * t)
    s *= env(n, min(1.2, dur / 3), min(1.4, dur / 2.5)) * (1 + 0.06 * np.sin(2 * np.pi * 0.3 * t))
    return s / len(chord) * vol
def pluck(note, dur=2.2, vol=1.0, bright=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = nf(note)
    s = np.sin(2 * np.pi * f * t) + 0.3 * bright * np.sin(4 * np.pi * f * t) * np.exp(-t * 3) + 0.1 * bright * np.sin(6 * np.pi * f * t) * np.exp(-t * 5)
    return s * np.exp(-t * 2.2) * env(n, 0.004, 0.2) * vol
def bass_note(note, dur=1.2, vol=0.14):
    n = int(dur * SR); t = np.arange(n) / SR; f = nf(note) * 0.5
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-t * 4)
    return s * env(n, 0.015, min(0.28, dur * 0.45)) * vol
def perc_hit(kind, vol=0.08):
    if kind == 'baya':   # soft warm tabla/dholak bass thump
        d = 0.22; n = int(d * SR); t = np.arange(n) / SR
        f = 105 - 28 * np.clip(t / d, 0, 1)
        return np.sin(2 * np.pi * f * t) * np.exp(-t * 14) * vol * 1.4
    if kind == 'daya':   # crisp light wooden tap / rim
        d = 0.11; n = int(d * SR); t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 430 * t) * np.exp(-t * 32) + 0.35 * band(rng.standard_normal(n), 1400, 3800) * np.exp(-t * 45)) * vol * 0.75
    d = 0.06; n = int(d * SR); t = np.arange(n) / SR  # shaker
    return band(rng.standard_normal(n), 4200, 9500) * np.exp(-t * 42) * vol * 0.35
def progression(buf, t0, t1, chords, bar, vol, arp=None, arpvol=0.0, bright=1.0, up=0, groove=None):
    t = t0; i = 0
    while t < t1 - 0.3:
        d = min(bar, t1 - t); ch = chords[i % len(chords)]
        add(buf, pad(ch, d + 0.8, vol), t)
        add(buf, bass_note(ch[0], min(d, bar * 0.9), vol * 0.85), t)
        if arp:
            notes = [n[:-1] + str(int(n[-1]) + up) for n in ch] + [ch[0][:-1] + str(int(ch[0][-1]) + up + 1)]
            for k, step in enumerate(arp):
                if t + step < t1: add(buf, pluck(notes[k % len(notes)], vol=arpvol, bright=bright), t + step)
        if groove:
            for step, kind, gv in groove:
                if t + step < t1 - 0.08: add(buf, perc_hit(kind, vol * gv), t + step)
        t += bar; i += 1
AM, F, C, G, DM, E = ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'], ['D3', 'F3', 'A3'], ['E2', 'G#2', 'B2']
GRV_LIGHT = [(0.0, 'baya', 0.55), (0.75, 'shaker', 0.45), (1.5, 'daya', 0.55), (2.25, 'shaker', 0.45)]
GRV_HAPPY = [(0.0, 'baya', 0.65), (0.625, 'shaker', 0.45), (1.25, 'daya', 0.65), (1.56, 'baya', 0.35), (1.875, 'shaker', 0.5)]
GRV_COMEDY = [(0.0, 'baya', 0.72), (0.5, 'daya', 0.55), (1.0, 'shaker', 0.5), (1.5, 'daya', 0.72), (2.0, 'baya', 0.6)]
GRV_ACTION = [(0.0, 'baya', 0.95), (0.4, 'shaker', 0.6), (0.8, 'baya', 0.75), (1.2, 'daya', 0.8), (1.6, 'baya', 0.85), (2.0, 'daya', 0.75)]
def tense(buf, t0, t1, vol):
    n = at(t1 - t0); t = np.arange(n) / SR; ramp = np.clip(t / max(0.1, t1 - t0), 0, 1)
    d = (np.sin(2 * np.pi * 55 * t) + 0.7 * np.sin(2 * np.pi * 58.27 * t) + 0.3 * np.sin(2 * np.pi * 110 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.5 + 2.5 * ramp) * t) ** 2)
    add(buf, d * env(n, 2.0, 1.5) * (0.4 + 0.6 * ramp) * vol * 0.2, t0)
MOODS = {
    'theme':    lambda b, a, z, v: progression(b, a, z, [AM, F, C, G], 4.0, 0.16 * v, [0, 1, 2, 3], 0.09 * v, groove=GRV_LIGHT),
    'sad':      lambda b, a, z, v: progression(b, a, z, [AM, F, DM, E], 4.0, 0.14 * v, [0, 2], 0.07 * v),
    'memory':   lambda b, a, z, v: progression(b, a, z, [F, C, G, AM], 3.2, 0.15 * v, [0, .4, .8, 1.2, 1.6, 2.0, 2.4], 0.06 * v, 0.4, 1),
    'sparse':   lambda b, a, z, v: progression(b, a, z, [AM, DM], 5.0, 0.12 * v, [0], 0.06 * v),
    'swell':    lambda b, a, z, v: progression(b, a, z, [AM, F, DM, E], 2.2, 0.18 * v, [0, .55, 1.1, 1.65], 0.08 * v),
    'light':    lambda b, a, z, v: progression(b, a, z, [C, G, AM, F], 3.0, 0.12 * v, [0, .75, 1.5, 2.25], 0.06 * v, 0.6, groove=GRV_LIGHT),
    'happy':    lambda b, a, z, v: progression(b, a, z, [C, F, G, C], 2.5, 0.13 * v, [0, .3125, .625, .9375, 1.25, 1.5625, 1.875, 2.1875], 0.06 * v, 0.7, 1, groove=GRV_HAPPY),
    'comedy':   lambda b, a, z, v: progression(b, a, z, [C, G, AM, F], 2.4, 0.12 * v, [0, .4, .8, 1.2, 1.6, 2.0], 0.085 * v, 1.1, 1, groove=GRV_COMEDY),
    'satire':   lambda b, a, z, v: progression(b, a, z, [C, G, AM, F], 2.4, 0.12 * v, [0, .4, .8, 1.2, 1.6, 2.0], 0.085 * v, 1.1, 1, groove=GRV_COMEDY),
    'romantic': lambda b, a, z, v: progression(b, a, z, [F, G, AM, C], 3.6, 0.14 * v, [0, .9, 1.8, 2.7], 0.065 * v, 0.5, 1),
    'action':   lambda b, a, z, v: progression(b, a, z, [AM, G, F, E], 2.4, 0.15 * v, [0, .3, .6, .9, 1.2, 1.5, 1.8, 2.1], 0.08 * v, 1.0, 0, groove=GRV_ACTION),
    'tense':    lambda b, a, z, v: tense(b, a, z, v),
    'none':     lambda b, a, z, v: None,
}
MEL = {'theme': ['A4', 'C5', 'E5', 'D5', 'C5', 'A4', 'G4', 'A4'], 'sad': ['E5', 'D5', 'C5', 'A4', 'C5', 'B4', 'A4', 'E4'], 'memory': ['C5', 'E5', 'G5', 'E5', 'D5', 'C5', 'A4', 'G4'],
       'happy': ['C5', 'D5', 'E5', 'G5', 'E5', 'D5', 'C5', 'G4'], 'comedy': ['G4', 'E5', 'D5', 'C5', 'E5', 'G5', 'E5', 'D5'], 'satire': ['G4', 'E5', 'D5', 'C5', 'E5', 'G5', 'E5', 'D5'],
       'romantic': ['A4', 'C5', 'E5', 'G5', 'F5', 'E5', 'D5', 'C5'], 'swell': ['A4', 'B4', 'C5', 'E5', 'D5', 'C5', 'B4', 'A4'], 'light': ['G4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'E4']}
def flute(note, dur, vol):
    n = int(dur * SR); t = np.arange(n) / SR; f = nf(note) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)) * env(n, 0.12, min(0.8, dur * 0.6)) * vol
def section(m):
    buf = np.zeros(N); a, b, v = m['t0'], m['t1'], m.get('vol', 1)
    r = real('music_' + m['mood'])
    if r is not None:
        i0, i1 = at(a), min(N, at(b)); n = i1 - i0
        if n > 0: buf[i0:i1] = loop_crossfade(r, n, 0.5) * 0.3
    else:
        MOODS.get(m['mood'], MOODS['sad'])(buf, a, b, v)
        if cue.get('melody', True) and m['mood'] in MEL:
            mel = MEL[m['mood']]; t = a + 1.2; k = 0; step = 2.0 if m['mood'] in ('sad', 'memory', 'swell') else 1.6
            while t < b - 1.5:
                if k % 8 not in (3, 7): add(buf, flute(mel[k % len(mel)], step * 1.6, 0.045 * v), t)
                t += step; k += 1
    i0, i1 = max(0, at(a)), min(N, at(b))
    if i1 > i0:
        e = np.ones(i1 - i0); f = min(len(e) // 2, int(1.6 * SR))
        if f > 0:
            fade = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0, 1, f)))
            e[:f] = fade; e[-f:] = fade[::-1]
        buf[i0:i1] *= e; buf[:i0] = 0; buf[i1:] = 0
        seg = buf[i0:i1]; r = np.sqrt(np.mean(seg ** 2))   # every mood section at the same loudness (tense drones were ~10 dB hotter)
        if r > 0: buf *= (0.05 / r) * v * (0.8 if m['mood'] in ('tense', 'sparse') else 1.0)
    return buf
for m in cue.get('moods', []): score += section(m)
card = cue.get('card')

# ================================================================== AMBIENCE (continuous, very soft)
amb = np.zeros(N)
def chirp(buf, t, f0, f1, dur, vol):
    n = int(dur * SR); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(np.linspace(f0, f1, n)) / SR
    add(buf, np.sin(ph) * np.sin(np.pi * tt / dur) ** 2 * vol, t)
def A_birds(e):
    t = e['t0'] + rng.uniform(0.3, 1.5); dens = e.get('density', 0.6)
    while t < e['t1'] - 0.5:
        f = rng.uniform(2600, 4600); n = rng.integers(2, 5)
        for k in range(n): chirp(amb, t + k * rng.uniform(0.08, 0.13), f, f * rng.uniform(1.05, 1.35), rng.uniform(0.05, 0.09), e.get('vol', 1) * rng.uniform(0.5, 1))
        t += rng.exponential(1 / dens) + 0.4
def A_murmur(e):   # distant crowd: several band-limited "voices" with syllable rhythm
    n = at(e['t1'] - e['t0']); s = np.zeros(n); tt = np.arange(n) / SR
    for k in range(6):
        syl = np.clip(np.sin(2 * np.pi * rng.uniform(2.5, 5) * tt + rng.uniform(0, 6)) + rng.uniform(-0.2, 0.4), 0, None)
        syl = lp(syl, 0.002) * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.05, 0.2) * tt + k))
        s += band(rng.standard_normal(n), 250 + 60 * k, 900 + 80 * k) * syl
    add(amb, s * env(n, 1.0, 1.0) * e.get('vol', 1), e['t0'])
def A_traffic(e):
    n = at(e['t1'] - e['t0']); tt = np.arange(n) / SR
    # Layered Dhaka street traffic: diesel bus chug (58/86 Hz) + asphalt tire noise + passing vehicle swells + subtle distant street hum
    rumble = lowp(rng.standard_normal(n), 240) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.09 * tt))
    diesel = (0.32 * np.sin(2 * np.pi * 58 * tt + 0.4 * np.sin(2 * np.pi * 11 * tt)) + 0.22 * np.sin(2 * np.pi * 87 * tt)) * (0.65 + 0.35 * np.sin(2 * np.pi * 13 * tt))
    rush = band(rng.standard_normal(n), 260, 1200) * (0.25 + 0.35 * np.maximum(0, np.sin(2 * np.pi * 0.38 * tt)))
    s = 0.72 * rumble + 0.38 * diesel + 0.32 * rush
    add(amb, s * env(n, 0.8, 0.8) * e.get('vol', 1), e['t0'])
    t = e['t0'] + rng.uniform(1.8, 3.6)
    while t < e['t1'] - 1.2:
        if rng.random() < 0.65:
            F_horn({'t0': t, 'vol': e.get('vol', 1) * 0.35, 'pan': rng.uniform(-0.6, 0.6)})
        else:
            F_bell({'t0': t, 'vol': e.get('vol', 1) * 0.32, 'pan': rng.uniform(-0.6, 0.6)})
        t += rng.uniform(2.6, 5.2)
def A_water(e):
    n = at(e['t1'] - e['t0']); tt = np.arange(n) / SR
    s = band(rng.standard_normal(n), 200, 1400) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 0.25 * tt)))
    add(amb, s * env(n, 1.0, 1.0) * e.get('vol', 1), e['t0'])
def A_rain(e):
    n = at(e['t1'] - e['t0']); add(amb, band(rng.standard_normal(n), 800, 6000) * env(n, 1.2, 1.2) * e.get('vol', 1), e['t0'])
def A_crickets(e):
    t = e['t0']
    while t < e['t1']:
        for k in range(rng.integers(3, 6)): chirp(amb, t + k * 0.045, 4300, 4500, 0.03, e.get('vol', 1) * 0.6)
        t += rng.uniform(0.4, 1.0)
def A_wind(e):
    n = at(e['t1'] - e['t0']); tt = np.arange(n) / SR
    s = band(rng.standard_normal(n), 140, 720) * (0.45 + 0.55 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.14 * tt)))
    add(amb, s * env(n, 1.2, 1.2) * e.get('vol', 1), e['t0'])
AMB = {'birds': A_birds, 'murmur': A_murmur, 'crowd': A_murmur, 'traffic': A_traffic, 'jam': A_traffic, 'water': A_water, 'rain': A_rain, 'crickets': A_crickets, 'wind': A_wind}

# ================================================================== EFFECTS (one-shots tied to visible things, stereo panned)
fxL, fxR = np.zeros(N), np.zeros(N)
fx = (fxL, fxR)
def tone_env(n, a, r): return env(n, a, r)
def F_moo(e):
    d = 1.5; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 105 + 35 * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.7 * (1 - 0.3 * tt / d)
    s = lowp(harm(f0, n, 10, 0.9), 900) * env(n, 0.25, 0.45); add(fx, s * e.get('vol', 1), e['t0'])
def F_bleat(e):
    d = 0.75; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 390 * (1 + 0.07 * np.sin(2 * np.pi * 7.5 * tt))
    s = band(harm(f0, n, 7, 1.0), 300, 2500) * env(n, 0.05, 0.25) * (0.7 + 0.3 * np.sin(2 * np.pi * 7.5 * tt)); add(fx, s * e.get('vol', 1), e['t0'])
def F_rooster(e):
    t = e['t0']
    for f0, f1, d in [(480, 600, 0.14), (640, 700, 0.16), (620, 660, 0.18), (760, 480, 0.75)]:
        n = int(d * SR); s = band(harm(np.linspace(f0, f1, n), n, 6, 0.8), 300, 3500) * env(n, 0.02, 0.08 if d < 0.3 else 0.3)
        add(fx, s * e.get('vol', 1) * 0.8, t); t += d + 0.03
def F_cluck(e):
    t = e['t0']
    for k in range(rng.integers(3, 6)):
        d = 0.06; n = int(d * SR); s = band(harm(np.full(n, rng.uniform(650, 850)), n, 5), 400, 3000) * env(n, 0.005, 0.04); add(fx, s * e.get('vol', 1) * 0.7, t); t += rng.uniform(0.12, 0.3)
def F_bark(e):
    t = e['t0']
    for k in range(2):
        d = 0.18; n = int(d * SR); s = band(harm(np.linspace(460, 300, n), n, 8) + 0.6 * rng.standard_normal(n), 250, 3000) * env(n, 0.01, 0.1); add(fx, s * e.get('vol', 1), t); t += 0.32
def F_caw(e):
    t = e['t0']
    for k in range(2):
        d = 0.32; n = int(d * SR); s = band(harm(np.linspace(620, 540, n), n, 9, 0.7) + 0.4 * rng.standard_normal(n), 400, 3500) * env(n, 0.02, 0.12); add(fx, s * e.get('vol', 1) * 0.7, t); t += 0.45
def F_quack(e):
    t = e['t0']
    for k in range(2):
        d = 0.22; n = int(d * SR); s = band(harm(np.linspace(300, 260, n), n, 10, 0.6), 500, 2500) * env(n, 0.01, 0.1); add(fx, s * e.get('vol', 1) * 0.8, t); t += 0.3
def _vary(e, pct=0.07):
    return rng.uniform(1 - pct, 1 + pct), e.get('vol', 1) * rng.uniform(0.88, 1.08)
def F_horn(e):   # Dhaka car/bus horn: crisp dual-tone or deep bus air-horn with slight pitch variation
    t = e['t0']; pm, vm = _vary(e, 0.06)
    is_bus = rng.random() < 0.45
    f1, f2 = ((225, 282) if is_bus else (415, 523))
    f1 *= pm; f2 *= pm
    for k in range(rng.integers(1, 3)):
        d = rng.uniform(0.24, 0.45) if is_bus else rng.uniform(0.16, 0.30); n = int(d * SR); tt = np.arange(n) / SR
        s = (harm(np.full(n, f1), n, 5, 0.7) + 0.9 * harm(np.full(n, f2), n, 5, 0.7)) * 0.5
        add(fx, lowp(s, 2200) * env(n, 0.015, 0.06) * vm * (0.65 if is_bus else 0.55), t); t += d + 0.11
def F_bell(e):   # rickshaw bell: tring-tring
    t = e['t0']; pm, vm = _vary(e, 0.05)
    for k in range(rng.integers(2, 4)):
        d = 0.6; n = int(d * SR); tt = np.arange(n) / SR
        s = (np.sin(2 * np.pi * 2450 * pm * tt) + 0.6 * np.sin(2 * np.pi * 3420 * pm * tt) + 0.3 * np.sin(2 * np.pi * 5100 * pm * tt)) * np.exp(-tt * 9)
        add(fx, s * vm * 0.5, t); t += 0.13
def F_step_hit(e):
    pm, vm = _vary(e, 0.08)
    d = 0.065; n = int(d * SR); tt = np.arange(n) / SR
    s = (lowp(rng.standard_normal(n), 1350 * pm) + 0.35 * np.sin(2 * np.pi * 95 * pm * tt)) * env(n, 0.002, 0.05)
    add(fx, s * vm * 0.8, e['t0'])
def F_steps(e):
    t = e['t0']; k = 0
    while t < e['t1']:
        d = 0.06; n = int(d * SR); s = lowp(rng.standard_normal(n), 1400) * env(n, 0.003, 0.05)
        add(fx, s * e.get('vol', 1) * (0.8 + 0.2 * (k % 2)), t); t += 0.44 + rng.uniform(-0.03, 0.03); k += 1
def F_coins(e):
    pm, vm = _vary(e, 0.06)
    for k in range(3): chirp(fx, e['t0'] + k * 0.07, (3200 + k * 400) * pm, 3000 * pm, 0.05, vm * 1.2)
def F_knock(e):
    for k in range(3):
        d = 0.08; n = int(d * SR); tt = np.arange(n) / SR; add(fx, (np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 40) + 0.3 * lowp(rng.standard_normal(n), 900)) * e.get('vol', 1), e['t0'] + k * 0.26)
def F_phone(e):
    t = e['t0']
    while t < e['t1']:
        for k, f in enumerate([1318.5, 1046.5, 1568]): m = int(0.12 * SR); add(fx, np.sin(2 * np.pi * f * np.arange(m) / SR) * env(m, 0.005, 0.05) * e.get('vol', 1) * 0.6, t + k * 0.13)
        t += 1.0
def F_heartbeat(e):
    t = e['t0']; bpm = e.get('bpm', 64)
    while t < e['t1']:
        for off, f, g in [(0, 55, 1.0), (0.17, 48, 0.7)]:
            d = 0.16; n = int(d * SR); tt = np.arange(n) / SR; add(fx, np.sin(2 * np.pi * f * tt) * np.exp(-tt * 22) * g * e.get('vol', 1), t + off)
        bpm = min(e.get('maxBpm', 110), bpm + 3); t += 60 / bpm
def F_click(e): chirp(fx, e['t0'], 1200, 1500, 0.05, e.get('vol', 1))
def F_pop(e): chirp(fx, e['t0'], 500, 900, 0.07, e.get('vol', 1))
def F_stamp(e):
    d = 0.12; n = int(d * SR); tt = np.arange(n) / SR; add(fx, np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 30) * e.get('vol', 1), e['t0'])
def F_stinger(e):
    d = 1.8; n = int(d * SR); tt = np.arange(n) / SR; add(fx, np.sin(2 * np.pi * 42 * tt) * np.exp(-tt * 2.2) * e.get('vol', 1) * 0.9, e['t0'])
def F_slip(e):   # brake screech / quick skid + low thud
    d = 0.45; n = int(d * SR); tt = np.arange(n) / SR
    screech = band(harm(np.linspace(1480, 920, n), n, 4, 0.8) + 0.5 * rng.standard_normal(n), 800, 2800) * env(n, 0.02, 0.18)
    thud = np.sin(2 * np.pi * 95 * tt[:int(0.12 * SR)]) * np.exp(-tt[:int(0.12 * SR)] * 26)
    s = screech * 0.6; s[:len(thud)] += thud * 0.5
    add(fx, s * e.get('vol', 1) * 0.75, e['t0'])
def F_whoosh(e):
    n = int(0.6 * SR); y = band(rng.standard_normal(n), 300, 2500) * np.sin(np.pi * np.arange(n) / n) ** 2; add(fx, y * e.get('vol', 1) * 0.3, e['t0'] - 0.4)
def F_meow(e):
    d = 0.7; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 520 + 240 * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.7 - 160 * (tt / d)
    add(fx, band(harm(f0, n, 7, 1.1), 350, 3200) * env(n, 0.06, 0.25) * e.get('vol', 1), e['t0'])
def F_roar(e):
    d = 1.4; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 85 + 28 * np.sin(np.pi * tt / d)
    s = harm(f0, n, 12, 0.75) + 0.8 * band(rng.standard_normal(n), 140, 1100)
    add(fx, lowp(s, 1400) * env(n, 0.14, 0.45) * e.get('vol', 1) * 0.9, e['t0'])
def F_howl(e):
    d = 1.6; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 320 + 210 * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.85
    add(fx, band(harm(f0, n, 5, 1.3), 260, 2400) * env(n, 0.18, 0.4) * e.get('vol', 1), e['t0'])
def F_neigh(e):
    d = 1.1; n = int(d * SR); tt = np.arange(n) / SR
    f0 = (680 - 280 * (tt / d)) * (1 + 0.09 * np.sin(2 * np.pi * 13 * tt))
    add(fx, band(harm(f0, n, 8, 0.9), 300, 3500) * env(n, 0.05, 0.35) * e.get('vol', 1) * 0.85, e['t0'])
def F_bray(e):
    t = e['t0']
    for f0, f1, d in [(620, 760, 0.22), (320, 260, 0.28), (590, 710, 0.22), (300, 240, 0.32)]:
        n = int(d * SR); add(fx, band(harm(np.linspace(f0, f1, n), n, 7, 0.9), 260, 3000) * env(n, 0.03, 0.08) * e.get('vol', 1) * 0.8, t); t += d + 0.04
def F_trumpet(e):
    d = 1.0; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 420 + 220 * np.sin(np.pi * np.clip(tt / 0.55, 0, 1)) - 120 * np.clip((tt - 0.5) / 0.5, 0, 1)
    add(fx, band(harm(f0, n, 10, 0.7), 300, 4200) * env(n, 0.06, 0.3) * e.get('vol', 1) * 0.9, e['t0'])
def F_oink(e):
    t = e['t0']
    for k in range(2):
        d = 0.22; n = int(d * SR); tt = np.arange(n) / SR
        s = band(harm(np.linspace(140, 185, n), n, 8, 0.7) + 0.35 * rng.standard_normal(n), 150, 1600)
        add(fx, s * env(n, 0.02, 0.09) * e.get('vol', 1) * 0.85, t); t += 0.28
def F_chirp_song(e):
    t = e['t0']
    for k in range(3):
        f = rng.uniform(2400, 4200); chirp(fx, t, f, f * 1.28, 0.08, e.get('vol', 1) * 0.9); t += 0.14
def F_squawk(e):
    t = e['t0']
    for k in range(2):
        d = 0.22; n = int(d * SR); add(fx, band(harm(np.linspace(980, 740, n), n, 8, 0.65), 600, 4200) * env(n, 0.01, 0.08) * e.get('vol', 1) * 0.8, t); t += 0.3
def F_cuckoo(e):
    t = e['t0']
    for f0, gap in [(690, 0.22), (550, 0.55)]:
        d = 0.16; n = int(d * SR); add(fx, harm(np.full(n, f0), n, 3, 1.8) * env(n, 0.03, 0.07) * e.get('vol', 1) * 0.9, t); t += gap
def F_hoot(e):
    t = e['t0']
    for d, gap in [(0.24, 0.35), (0.65, 0.2)]:
        n = int(d * SR); add(fx, harm(np.full(n, 330), n, 2, 2.2) * env(n, 0.05, 0.15) * e.get('vol', 1) * 0.9, t); t += gap
def F_coo(e):
    t = e['t0']
    for k in range(3):
        d = 0.22; n = int(d * SR); tt = np.arange(n) / SR; f0 = 420 * (1 + 0.03 * np.sin(2 * np.pi * 16 * tt))
        add(fx, harm(f0, n, 3, 1.8) * env(n, 0.04, 0.09) * e.get('vol', 1) * 0.8, t); t += 0.28
def F_eagle_cry(e): chirp(fx, e['t0'], 3200, 1750, 0.55, e.get('vol', 1) * 0.9)
def F_peacock_call(e):
    d = 0.85; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 1350 - 420 * (tt / d)
    add(fx, band(harm(f0, n, 7, 0.8), 700, 4500) * env(n, 0.05, 0.25) * e.get('vol', 1) * 0.8, e['t0'])
def F_honk(e):
    t = e['t0']
    for k in range(2):
        d = 0.28; n = int(d * SR); add(fx, band(harm(np.linspace(380, 340, n), n, 9, 0.7), 300, 2600) * env(n, 0.02, 0.09) * e.get('vol', 1) * 0.8, t); t += 0.36
def F_gobble(e):
    t = e['t0']
    for k in range(5):
        chirp(fx, t, 580 + (k % 2) * 190, 480 + (k % 2) * 140, 0.07, e.get('vol', 1) * 0.85); t += 0.09
def F_peep(e):
    t = e['t0']
    for k in range(3): chirp(fx, t + k * 0.14, 3400, 4200, 0.06, e.get('vol', 1) * 0.75)
def F_croak(e):
    t = e['t0']
    for k in range(2):
        d = 0.16; n = int(d * SR); tt = np.arange(n) / SR; f0 = 140 + 90 * (tt / d)
        add(fx, band(harm(f0, n, 8, 0.7), 180, 1800) * env(n, 0.01, 0.06) * e.get('vol', 1) * 0.85, t); t += 0.24
def F_hiss(e):
    d = 0.75; n = int(d * SR); add(fx, band(rng.standard_normal(n), 2800, 7500) * env(n, 0.06, 0.25) * e.get('vol', 1) * 0.65, e['t0'])
def F_buzz(e):
    d = 0.85; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 210 * (1 + 0.06 * np.sin(2 * np.pi * 7 * tt))
    add(fx, band(harm(f0, n, 10, 0.8), 200, 2600) * env(n, 0.1, 0.2) * e.get('vol', 1) * 0.65, e['t0'])
def F_flutter(e):
    d = 0.55; n = int(d * SR); tt = np.arange(n) / SR
    s = band(rng.standard_normal(n), 500, 2400) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 16 * tt)))
    add(fx, s * env(n, 0.05, 0.15) * e.get('vol', 1) * 0.65, e['t0'])
def F_chatter(e):
    t = e['t0']
    for k in range(5): chirp(fx, t, 850 + (k % 3) * 260, 1300 + (k % 2) * 320, 0.07, e.get('vol', 1) * 0.85); t += 0.11
def F_squeak(e):
    t = e['t0']
    for k in range(3): chirp(fx, t + k * 0.12, 3600, 5200, 0.05, e.get('vol', 1) * 0.7)
def F_sonar_squeak(e):
    t = e['t0']
    for k in range(4): chirp(fx, t + k * 0.09, 5800, 4400, 0.035, e.get('vol', 1) * 0.65)
def F_dolphin_click(e):
    t = e['t0']
    for k in range(3): chirp(fx, t + k * 0.14, 1800, 4200, 0.06, e.get('vol', 1) * 0.8)
def F_whale_song(e):
    d = 1.6; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 160 + 95 * np.sin(np.pi * tt / d)
    add(fx, lowp(harm(f0, n, 4, 1.5), 900) * env(n, 0.3, 0.5) * e.get('vol', 1) * 0.8, e['t0'])
def F_seal_bark(e):
    t = e['t0']
    for k in range(3):
        d = 0.14; n = int(d * SR); add(fx, band(harm(np.linspace(380, 260, n), n, 6, 0.85), 250, 2200) * env(n, 0.01, 0.06) * e.get('vol', 1) * 0.8, t); t += 0.22
def F_splash(e):
    d = 0.55; n = int(d * SR); add(fx, band(rng.standard_normal(n), 400, 4200) * env(n, 0.02, 0.35) * e.get('vol', 1) * 0.7, e['t0'])
def F_mosquito_buzz(e):
    d = 1.2; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 640 + 85 * np.sin(2 * np.pi * 2.4 * tt) + 25 * np.sin(2 * np.pi * 11 * tt)
    add(fx, band(harm(f0, n, 6, 0.9), 450, 4800) * env(n, 0.15, 0.25) * e.get('vol', 1) * 0.75, e['t0'])
def F_scuttle(e):
    t = e['t0']
    for k in range(6):
        d = 0.03; n = int(d * SR); add(fx, band(rng.standard_normal(n), 1800, 5200) * env(n, 0.002, 0.025) * e.get('vol', 1) * 0.6, t); t += 0.055

def F_bonk(e):   # cartoon knock: low thud + short wooden "bonk" + a boing tail
    v = e.get('vol', 1)
    d = 0.14; n = int(d * SR); tt = np.arange(n) / SR
    add(fx, (np.sin(2 * np.pi * np.linspace(240, 110, n) * tt) * np.exp(-tt * 24) + 0.35 * lowp(rng.standard_normal(n), 1500) * np.exp(-tt * 50)) * v, e['t0'])
    chirp(fx, e['t0'] + 0.04, 420, 210, 0.2, v * 0.45)
def F_thud(e):   # a body lands
    d = 0.3; n = int(d * SR); tt = np.arange(n) / SR
    add(fx, (np.sin(2 * np.pi * np.linspace(130, 48, n) * tt) * np.exp(-tt * 13) + 0.5 * lowp(rng.standard_normal(n), 700) * np.exp(-tt * 30)) * e.get('vol', 1), e['t0'])
def F_zip(e):    # a fast dash: quick rising sweep, then a whoosh
    d = 0.32; n = int(d * SR); tt = np.arange(n) / SR
    f = np.linspace(380, 2100, n) ** 1.0
    add(fx, band(harm(f, n, 4, 0.7), 300, 4500) * env(n, 0.02, 0.18) * e.get('vol', 1) * 0.55, e['t0'])
    F_whoosh({'t0': e['t0'] + 0.05, 'vol': e.get('vol', 1) * 0.5})
def F_twinkle(e): # stars: four tiny bells going up
    for k, f in enumerate([1568, 1976, 2349, 2637]): m = int(0.22 * SR); tt = np.arange(m) / SR; add(fx, np.sin(2 * np.pi * f * tt) * np.exp(-tt * 14) * e.get('vol', 1) * 0.35, e['t0'] + k * 0.07)
def F_boing(e):  # springy wobble
    d = 0.5; n = int(d * SR); tt = np.arange(n) / SR
    f = 260 + 180 * np.sin(2 * np.pi * 7 * tt) * np.exp(-tt * 5) + 60 * np.exp(-tt * 3)
    add(fx, band(harm(f, n, 5, 0.8), 150, 3500) * env(n, 0.005, 0.3) * e.get('vol', 1) * 0.7, e['t0'])
def F_bus_rev(e):  # diesel bus accelerating away (rising engine pitch + exhaust rush)
    d = 1.6; n = int(d * SR); tt = np.arange(n) / SR; u = np.clip(tt / d, 0, 1)
    f0 = 54 + 62 * (u ** 0.8)
    eng = harm(f0, n, 6, 0.65) * (0.55 + 0.45 * np.sin(2 * np.pi * (11 + 8 * u) * tt))
    rush = band(rng.standard_normal(n), 180, 1400) * (u ** 0.6) * 0.5
    add(fx, lowp(eng * 0.65 + rush, 1600) * env(n, 0.08, 0.55) * e.get('vol', 1) * 0.85, e['t0'])
def F_bus_idle(e):  # heavy diesel bus engine idling / chugging
    d = float(e.get('dur', 2.2)); n = int(d * SR); tt = np.arange(n) / SR
    eng = harm(np.full(n, 52), n, 6, 0.68) * (0.58 + 0.42 * np.sin(2 * np.pi * 11.5 * tt))
    add(fx, lowp(eng + 0.25 * lowp(rng.standard_normal(n), 320), 900) * env(n, 0.15, 0.35) * e.get('vol', 1) * 0.8, e['t0'])
def F_bus_horn(e):  # loud Dhaka bus dual-tone hydraulic air horn
    t = e['t0']; pm, vm = _vary(e, 0.05)
    for k in range(rng.integers(1, 3)):
        d = rng.uniform(0.28, 0.48); n = int(d * SR)
        s = (harm(np.full(n, 198 * pm), n, 6, 0.75) + 0.9 * harm(np.full(n, 249 * pm), n, 6, 0.75)) * 0.52
        add(fx, lowp(s, 2300) * env(n, 0.015, 0.06) * vm * 0.82, t); t += d + 0.12
def F_cng_horn(e):  # sharp nasal CNG auto-rickshaw double beep
    t = e['t0']; pm, vm = _vary(e, 0.05)
    for k in range(2):
        d = 0.12; n = int(d * SR)
        s = harm(np.full(n, 640 * pm), n, 5, 0.85) + 0.7 * harm(np.full(n, 860 * pm), n, 4, 0.75)
        add(fx, band(s, 350, 3200) * env(n, 0.008, 0.03) * vm * 0.58, t); t += 0.18
def F_moto_horn(e):  # crisp high motorcycle/scooter horn beep
    t = e['t0']; pm, vm = _vary(e, 0.06)
    for k in range(rng.integers(1, 3)):
        d = 0.10; n = int(d * SR)
        s = harm(np.full(n, 1120 * pm), n, 4, 0.8)
        add(fx, band(s, 600, 3800) * env(n, 0.006, 0.025) * vm * 0.48, t); t += 0.15
def F_bus_slap(e):  # helper slapping metal bus body: dhap-dhap!
    t = e['t0']; pm, vm = _vary(e, 0.08)
    for k in range(2):
        d = 0.15; n = int(d * SR); tt = np.arange(n) / SR
        thump = np.sin(2 * np.pi * np.linspace(145 * pm, 68 * pm, n) * tt) * np.exp(-tt * 22)
        ring = band(rng.standard_normal(n), 280, 1400) * np.exp(-tt * 26) * 0.75
        add(fx, (thump + ring) * vm * 0.95, t); t += 0.17
def F_metro_whoosh(e):  # sleek electric Dhaka Metro Rail speeding past overhead
    d = 1.65; n = int(d * SR); tt = np.arange(n) / SR; u = tt / d
    air = band(rng.standard_normal(n), 260, 3200) * np.sin(np.pi * u) ** 1.4
    hum = np.sin(2 * np.pi * np.cumsum(310 - 115 * u) / SR) * np.sin(np.pi * u) * 0.35
    add(fx, (air * 0.72 + hum) * e.get('vol', 1) * 0.85, e['t0'])
def F_door_creak(e):  # folding bus/room door creak
    d = 0.55; n = int(d * SR); tt = np.arange(n) / SR
    f0 = 240 + 190 * np.sin(np.pi * tt / d) + 35 * np.sin(2 * np.pi * 17 * tt)
    s = band(harm(f0, n, 6, 0.85) + 0.25 * rng.standard_normal(n), 280, 2600) * env(n, 0.04, 0.14)
    add(fx, s * e.get('vol', 1) * 0.55, e['t0'])
def F_crowd_gasp(e):  # quick startled inhale from a crowd
    d = 0.45; n = int(d * SR)
    s = band(rng.standard_normal(n), 450, 2800) * env(n, 0.06, 0.22)
    add(fx, s * e.get('vol', 1) * 0.65, e['t0'])
def F_crowd_laugh(e):  # light comedic chuckle burst
    t = e['t0']
    for k in range(4):
        d = 0.12; n = int(d * SR)
        add(fx, band(rng.standard_normal(n), 320 + k * 25, 1600) * env(n, 0.015, 0.06) * e.get('vol', 1) * 0.65, t); t += 0.16
def F_thud_heavy(e):  # heavy suitcase / sack drop
    d = 0.38; n = int(d * SR); tt = np.arange(n) / SR
    add(fx, (np.sin(2 * np.pi * np.linspace(95, 36, n) * tt) * np.exp(-tt * 11) + 0.6 * lowp(rng.standard_normal(n), 520) * np.exp(-tt * 24)) * e.get('vol', 1) * 1.1, e['t0'])
def F_dig(e):  # spade slicing damp soil + dirt clod thud + metallic scrape overtone
    d = 0.55; n = int(d * SR); tt = np.arange(n) / SR
    env1 = np.exp(-tt * 14.0) * (1.0 - np.exp(-tt * 160.0))
    soil = lowp(rng.standard_normal(n), 950) * env1 * 0.85
    thud = np.sin(2 * np.pi * (82 * np.exp(-tt * 12) + 42) * tt) * np.exp(-tt * 17.0) * 0.72
    scrape = np.sin(2 * np.pi * 1100 * tt + 2.5 * np.sin(2 * np.pi * 85 * tt)) * np.exp(-tt * 26.0) * 0.1
    add(fx, (soil + thud + scrape) * e.get('vol', 1) * 0.9, e['t0'])

def F_beep(e):  # crisp 1000 Hz TV censor beep
    d = float(e.get('dur', 0.38)); n = int(d * SR); tt = np.arange(n) / SR
    ev = np.minimum(1.0, tt / 0.012) * np.minimum(1.0, (d - tt) / 0.02)
    tone = (np.sin(2 * np.pi * 1000 * tt) * 0.75 + np.sin(2 * np.pi * 2000 * tt) * 0.12) * ev
    add(fx, tone * e.get('vol', 1) * 0.95, e['t0'])

def F_sms(e):  # bright double-chime SMS notification ("ting!")
    d = 0.42; n = int(d * SR); tt = np.arange(n) / SR
    c1 = np.sin(2 * np.pi * 1318.5 * tt) * np.exp(-tt * 14.0)
    t2 = np.maximum(0.0, tt - 0.11)
    c2 = np.where(tt >= 0.11, np.sin(2 * np.pi * 1760.0 * t2) * np.exp(-t2 * 11.0), 0.0)
    add(fx, (c1 * 0.6 + c2 * 0.8) * e.get('vol', 1) * 0.9, e['t0'])

FX = {'moo': F_moo, 'bleat': F_bleat, 'rooster': F_rooster, 'cluck': F_cluck, 'bark': F_bark, 'caw': F_caw, 'crow': F_caw, 'quack': F_quack,
      'meow': F_meow, 'roar': F_roar, 'howl': F_howl, 'neigh': F_neigh, 'bray': F_bray, 'trumpet': F_trumpet, 'oink': F_oink,
      'chirp_song': F_chirp_song, 'squawk': F_squawk, 'cuckoo': F_cuckoo, 'hoot': F_hoot, 'coo': F_coo, 'eagle_cry': F_eagle_cry,
      'peacock_call': F_peacock_call, 'honk': F_honk, 'gobble': F_gobble, 'peep': F_peep, 'croak': F_croak, 'hiss': F_hiss,
      'buzz': F_buzz, 'mosquito_buzz': F_mosquito_buzz, 'scuttle': F_scuttle, 'flutter': F_flutter, 'chatter': F_chatter, 'squeak': F_squeak,
      'sonar_squeak': F_sonar_squeak, 'dolphin_click': F_dolphin_click, 'whale_song': F_whale_song, 'seal_bark': F_seal_bark, 'splash': F_splash,
      'horn': F_horn, 'bell': F_bell, 'rickshaw_bell': F_bell, 'steps': F_steps, 'step_hit': F_step_hit, 'coins': F_coins, 'knock': F_knock, 'phone': F_phone,
      'heartbeat': F_heartbeat, 'click': F_click, 'pop': F_pop, 'stamp': F_stamp, 'stinger': F_stinger, 'slip': F_slip, 'brake_screech': F_slip, 'whoosh': F_whoosh,
      'bonk': F_bonk, 'thud': F_thud, 'thud_heavy': F_thud_heavy, 'dig': F_dig, 'zip': F_zip, 'twinkle': F_twinkle, 'boing': F_boing,
      'bus_rev': F_bus_rev, 'bus_idle': F_bus_idle, 'bus_horn': F_bus_horn, 'cng_horn': F_cng_horn, 'moto_horn': F_moto_horn, 'bus_slap': F_bus_slap, 'metro_whoosh': F_metro_whoosh,
      'door_creak': F_door_creak, 'crowd_gasp': F_crowd_gasp, 'crowd_laugh': F_crowd_laugh, 'beep': F_beep, 'sms': F_sms}

for e in cue.get('sfx', []):
    typ = e['type']; layer = amb if typ in AMB else fx
    CUR_PAN[0] = float(e.get('pan', 0.0))
    r = real(typ, vary=True)
    if r is not None:
        if typ in AMB and e.get('t1'):
            n = at(e['t1'] - e['t0']); rr = loop_crossfade(r, n, 0.4) * env(n, 1.0, 1.0); add(layer, rr * e.get('vol', 1), e['t0'])
        else: add(layer, r * e.get('vol', 1), e['t0'])
    elif typ in AMB: AMB[typ](e)
    elif typ in FX: FX[typ](e)
CUR_PAN[0] = 0.0
if not cue.get('noWhoosh'):
    for t in cue.get('transitions', []): F_whoosh({'t0': t, 'vol': 0.6})
if card and cue.get('endStinger', True): F_stinger({'t0': card - 0.05})

# ================================================================== MIX (fixed gain staging + subtle stereo spatiality)
def movavg(x, k):   # O(n) moving average (np.convolve with a long kernel is far too slow)
    if k <= 1 or len(x) == 0: return x.astype(float, copy=True) if len(x) else x
    if len(x) <= k: return np.full(len(x), float(np.mean(x)))
    c = np.cumsum(np.concatenate([[0.0], x])); y = (c[k:] - c[:-k]) / k
    pad = len(x) - len(y); return np.concatenate([np.full(pad // 2, y[0] if len(y) else 0), y, np.full(pad - pad // 2, y[-1] if len(y) else 0)])
def active_rms(x):
    if not np.any(x): return 0.0
    k = int(0.05 * SR); e = np.sqrt(np.maximum(movavg(x ** 2, k), 0))
    m = e > (e.max() * 0.05 if e.max() > 0 else 1)
    return np.sqrt(np.mean(x[m] ** 2)) if m.any() else 0.0
def set_level(x, dbfs):
    r = active_rms(x); return x * (10 ** (dbfs / 20) / r) if r > 0 else x
def stereo_widen(x, shift_ms=14, amt=0.22):
    d = max(1, int(shift_ms * SR / 1000))
    if len(x) <= d: return x, x
    r = np.concatenate([np.zeros(d), x[:-d]])
    return x * (1 - amt * 0.5) + r * (amt * 0.5), x * (1 - amt * 0.5) - r * (amt * 0.5)
L = cue.get('levels', {})
fxM = 0.5 * (fxL + fxR)
fx_rms = active_rms(fxM)
def scale_fx(dbfs):
    g = (10 ** (dbfs / 20) / fx_rms) if fx_rms > 0 else 1.0
    return fxL * g, fxR * g
def sidechain_env(x, atk_s=0.025, rel_s=0.38, look_s=0.04):
    """Asymmetric fast-attack, smooth-release sidechain envelope with lookahead."""
    if not np.any(x): return np.zeros_like(x)
    mag = np.abs(x)
    sh = int(look_s * SR)
    if sh > 0 and len(mag) > sh:
        mag = np.concatenate([mag[sh:], np.zeros(sh)])
    # Fast peak follower via short moving average, then asymmetric attack/release
    fast = movavg(mag, max(1, int(0.02 * SR)))
    a_atk = 1.0 - np.exp(-1.0 / max(1.0, atk_s * SR))
    a_rel = 1.0 - np.exp(-1.0 / max(1.0, rel_s * SR))
    out = np.empty_like(fast)
    cur = 0.0
    for idx in range(len(fast)):
        v = fast[idx]
        cur += (a_atk if v > cur else a_rel) * (v - cur)
        out[idx] = cur
    return np.clip(out / (out.max() * 0.24 + 1e-9), 0, 1)

# Auto-drop BGM briefly on comic/shock/brake punchlines so hits pop
DROP_FX = {'bonk', 'stinger', 'slip', 'brake_screech', 'bus_rev', 'crowd_gasp'}
music_drop = np.ones(N)
for e in cue.get('sfx', []):
    if e.get('type') in DROP_FX:
        i0 = max(0, at(e['t0'] - 0.06)); i1 = min(N, at(e['t0'] + 0.42))
        if i1 > i0 + 8:
            d_env = np.linspace(0.28, 1.0, i1 - i0)
            music_drop[i0:i1] = np.minimum(music_drop[i0:i1], d_env)
# Voice-band EQ carve (gentle cut around 1–3 kHz) on music when voice is present
if HAS_VOICE and len(score) > 64:
    score = score - 0.34 * band(score, 1000, 3000)
score *= music_drop
# Pre-scare silence drops: smoothly duck BOTH music AND ambience right before horror stingers
silence_env = np.ones(N)
for sd in cue.get('silenceDrops', []):
    i0 = max(0, at(sd.get('t0', 0))); i1 = min(N, at(sd.get('t1', 0)))
    if i1 <= i0 + 8:
        continue
    fd = min(int(0.06 * SR), (i1 - i0) // 3)
    fr = min(int(0.08 * SR), (i1 - i0) // 3)
    seg = np.full(i1 - i0, 0.025)
    if fd > 1: seg[:fd] = np.linspace(1.0, 0.025, fd)
    if fr > 1: seg[-fr:] = np.linspace(0.025, 1.0, fr)
    silence_env[i0:i1] = np.minimum(silence_env[i0:i1], seg)
score *= silence_env
amb *= silence_env
# Indoor occlusion low-pass on ambience when acoustics says indoor/hall
for ac in cue.get('acoustics', []):
    if ac.get('room') in ('indoor', 'hall'):
        i0, i1 = max(0, at(ac['t0'])), min(N, at(ac['t1']))
        if i1 > i0 + 64:
            amb[i0:i1] = lowp(amb[i0:i1], 1600) * 0.85

def process_dialogue(x):
    """Broadcast-tuned dialogue chain: HPF -> de-mud EQ -> presence EQ -> split-band de-esser -> smooth compressor -> soft limiter."""
    if len(x) < 128 or not np.any(x):
        return x
    # 1) High-pass filter (85 Hz) to remove rumble & plosive thumps
    y = highp(x, 85)
    # 2) Low-mid mud cut (~180-400 Hz) to remove boxiness
    y = y - 0.22 * band(y, 180, 400)
    # 3) Clarity / presence boost (~2.2-4.8 kHz) for crisp Bangla consonants
    y = y + 0.22 * band(y, 2200, 4800)
    # 4) Dynamic split-band de-esser (5.2-9.5 kHz) to tame harsh sibilance (স/শ/চ/ছ)
    sib = band(y, 5200, 9500)
    win_s = max(1, int(0.006 * SR))
    sib_env = movavg(np.abs(sib), win_s)
    sib_act = sib_env[sib_env > 1e-4]
    if len(sib_act) > 64:
        thr_s = float(np.percentile(sib_act, 78))
        over = np.maximum(0.0, sib_env - thr_s) / (thr_s + 1e-6)
        duck_s = np.clip(0.55 * over, 0.0, 0.50)
        y = y - sib * duck_s
    # 5) Smooth dialogue RMS compressor (~3:1 above -16 dBFS RMS)
    r_act = active_rms(y)
    if r_act > 1e-6:
        y = y / (r_act / 0.14)
        win_c = max(1, int(0.035 * SR))
        env = np.sqrt(np.maximum(1e-12, movavg(y * y, win_c)))
        thr = 0.16
        ratio = 3.0
        gain = np.where(env > thr, (thr + (env - thr) / ratio) / (env + 1e-9), 1.0)
        win_g = max(1, int(0.018 * SR))
        gain = movavg(gain, win_g)
        y = y * gain
    # 6) Gentle soft-clip peak limiter for sudden shouts/transients
    pk = float(np.max(np.abs(y)))
    if pk > 0.85:
        y = np.tanh(y / 0.85) * 0.85
    return y

if HAS_VOICE:
    voice = highp(voice, 80) if cue.get('rawVoice') else process_dialogue(voice)
    voice = set_level(voice, L.get('voice', -20))
    score = set_level(score, L.get('music', -32))
    amb = set_level(amb, L.get('ambience', -46))
    # Smooth auto-ducking: ambience dips gently (-5 dB) under active speech and blooms in silent pauses
    win = max(1, int(0.25 * SR))
    v_env = movavg(np.abs(voice), win)
    v_norm = np.clip(v_env / (np.max(v_env) * 0.25 + 1e-6), 0.0, 1.0)
    amb *= (1.0 - 0.44 * v_norm)
    fxL, fxR = scale_fx(L.get('effects', -48))
else:
    score = set_level(score, L.get('music', -25))
    amb = set_level(amb, L.get('ambience', -41))
    fxL, fxR = scale_fx(L.get('effects', -41))
scoreL, scoreR = stereo_widen(score, 12, 0.16)
ambL, ambR = stereo_widen(amb, 19, 0.28)
# Scene-level acoustic room reflections & natural EQ on voice & spatial FX
voiceL, voiceR = voice.copy(), voice.copy()
# Horror / character voice Post-FX: possessed (-5 semitone pitch-down layer), whisper, echo
def pitch_down_layer(sig, ratio=0.75):
    L0 = len(sig)
    if L0 < 64: return np.zeros_like(sig)
    # Resample slower & tile-fold to match original duration cleanly without extra libs
    idx = np.linspace(0, L0 - 1, max(1, int(L0 / ratio)))
    slow = np.interp(idx, np.arange(L0), sig)[:L0]
    if len(slow) < L0: slow = np.pad(slow, (0, L0 - len(slow)))
    return lowp(slow, 1400)
for vfx in cue.get('voiceFx', []):
    if not HAS_VOICE:
        break
    i0, i1 = max(0, at(vfx.get('t0', 0))), min(N, at(vfx.get('t1', 0)))
    if i1 <= i0 + 64:
        continue
    dry = voice[i0:i1]; kind = vfx.get('fx', 'possessed')
    if kind == 'possessed':
        dbl = pitch_down_layer(dry, 0.749) * 0.48  # ~ -5 semitones
        d1 = int(0.045 * SR); d2 = int(0.11 * SR)
        tail = np.zeros_like(dry)
        if len(dry) > d1: tail[d1:] += dbl[:-d1] * 0.65
        if len(dry) > d2: tail[d2:] += dbl[:-d2] * 0.35
        voiceL[i0:i1] += dbl + tail * 0.8
        voiceR[i0:i1] += np.roll(dbl, min(int(0.012 * SR), len(dbl) - 1)) + tail * 0.9
    elif kind == 'whisper':
        wh = band(dry, 900, 5200) * 0.55
        voiceL[i0:i1] = dry * 0.62 + wh
        voiceR[i0:i1] = dry * 0.62 + np.roll(wh, min(int(0.008 * SR), len(wh) - 1))
    elif kind == 'echo':
        for dt_s, g_e in [(0.18, 0.38), (0.36, 0.22), (0.54, 0.12)]:
            ds = int(dt_s * SR)
            if i1 - i0 > ds:
                voiceL[i0 + ds:i1] += dry[:-ds] * g_e
                voiceR[i0 + ds:i1] += dry[:-ds] * (g_e * 0.85)
ROOM_TAPS = {
    'indoor': ([(0.011, 0.18), (0.019, 0.12), (0.031, 0.08), (0.047, 0.05)], 0.16, 3600),
    'hall':   ([(0.022, 0.24), (0.043, 0.19), (0.071, 0.14), (0.108, 0.09), (0.156, 0.05)], 0.26, 4400),
    'street': ([(0.038, 0.14), (0.078, 0.07)], 0.10, 2600),
}
for ac in cue.get('acoustics', []):
    spec = ROOM_TAPS.get(ac.get('room'))
    if not spec:
        continue
    taps, wet, fc = spec
    i0, i1 = max(0, at(ac['t0'])), min(N, at(ac['t1']))
    if i1 <= i0 + 16:
        continue
    tail = min(N, i1 + int(0.2 * SR))
    if HAS_VOICE:
        dry = voice[i0:tail]
        refL, refR = np.zeros_like(dry), np.zeros_like(dry)
        for idx, (dt_s, g_tap) in enumerate(taps):
            sh = int(dt_s * SR)
            if sh < len(dry):
                (refL if idx % 2 == 0 else refR)[sh:] += dry[:len(dry) - sh] * g_tap
        if len(dry) > 64:
            refL = lowp(refL, fc); refR = lowp(refR, fc)
        voiceL[i0:tail] += refL * wet; voiceR[i0:tail] += refR * wet
    # Light tail on localized SFX too
    for fxBuf in (fxL, fxR):
        fdry = fxBuf[i0:tail].copy()
        fref = np.zeros_like(fdry)
        for dt_s, g_tap in taps[:3]:
            sh = int(dt_s * SR)
            if sh < len(fdry): fref[sh:] += fdry[:len(fdry) - sh] * g_tap
        fxBuf[i0:tail] += (lowp(fref, fc) if len(fref) > 64 else fref) * (wet * 0.7)

venv = sidechain_env(voice) if HAS_VOICE else np.zeros(N)
mixL = voiceL + scoreL * (1 - 0.58 * venv) + ambL * (1 - 0.62 * venv) + fxL * (1 - 0.35 * venv)
mixR = voiceR + scoreR * (1 - 0.58 * venv) + ambR * (1 - 0.62 * venv) + fxR * (1 - 0.35 * venv)
pk = max(np.max(np.abs(mixL)), np.max(np.abs(mixR)))
if pk > 0.9: mixL = np.tanh(mixL / 0.9) * 0.9; mixR = np.tanh(mixR / 0.9) * 0.9
sf.write(OUT, np.stack([mixL, mixR], 1), SR, subtype='PCM_16')
try:
    tmp_out = OUT + '.norm.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', OUT, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-ar', str(SR), tmp_out], check=True)
    os.replace(tmp_out, OUT)
except Exception:
    pass
def dbs(x): r = active_rms(x); return round(20 * np.log10(r), 1) if r > 0 else None
print('soundtrack', round(len(mixL) / SR, 2), 's ->', OUT, '| layers dBFS voice', dbs(voice), 'music', dbs(score), 'ambience', dbs(amb), 'effects', dbs(0.5 * (fxL + fxR)))
