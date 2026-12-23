// =====================================================================================
//  ALIGN — Auto Voice Alignment Tool (node make.js --align <folder> [options])
//
//  Syncs unaligned .json / .srt transcripts to real voice audio (.wav/.mp3/.m4a/.ogg):
//    - Uses Whisper / faster-whisper automatically if installed (--method auto|whisper)
//    - Falls back cleanly to zero-dep acoustic DP silence-snapping (--method silence)
//
//  Modes:
//    - Default: If script span > audio duration + 0.5s (or --target <sec> is given),
//               slices real audio at natural pauses and places each cue onto the target
//               timeline with smooth cosine fades -> voice_aligned.wav + words_aligned.json
//               + voice_aligned.srt
//    - --retime: Keeps the original audio untouched and only retimes JSON/SRT onto the
//                real acoustic speech blocks.
// =====================================================================================
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const TR = require('./transcript');
const ENGINE = __dirname;
const AUDIO_RE = /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i;

function pickPython() {
  for (const cmd of process.platform === 'win32' ? ['python', 'python3', 'py'] : ['python3', 'python']) {
    const r = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
    if (r.status === 0) return cmd;
  }
  return 'python3';
}

function findAlignFiles(dir) {
  const all = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isFile()).sort();
  const isAligned = (f) => /_aligned\.(wav|mp3|json|srt)$/i.test(f) || /^align_report\.json$/i.test(f);
  const voice = all.filter(f => AUDIO_RE.test(f) && !isAligned(f))
    .sort((a, b) => (/voice|audio|vo/i.test(b) ? 1 : 0) - (/voice|audio|vo/i.test(a) ? 1 : 0))[0];
  const srt = all.filter(f => /\.(srt|vtt)$/i.test(f) && !isAligned(f))[0];
  const json = all.filter(f => {
    if (!/\.json$/i.test(f) || isAligned(f) || /^(screenplay|story|visual_plan|visemes)/i.test(f)) return false;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      return !j.scenes && !j.characters?.[0]?.id && TR.loadWords(j).length > 0;
    } catch { return false; }
  })[0];
  return {
    voice: voice ? path.join(dir, voice) : null,
    json: json ? path.join(dir, json) : null,
    srt: srt ? path.join(dir, srt) : null,
  };
}

/** Normalize any JSON/SRT transcript into cues [{cue, speaker, start, end, text, words:[...]}] */
function normalizeCues(jsonPath, srtPath) {
  const tr = TR.resolve({ transcript: jsonPath || undefined, srt: srtPath || undefined });
  const words = tr.WORDS || [];
  let meta = {};
  if (jsonPath) {
    try {
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      meta = raw.metadata && typeof raw.metadata === 'object' ? { ...raw.metadata } : {};
      // Prefer explicit `cue` groups from JSON when available
      const rawWords = Array.isArray(raw.words) ? raw.words : null;
      if (rawWords && rawWords.length && rawWords[0].cue !== undefined) {
        const byCue = new Map();
        for (const wd of rawWords) {
          const cid = wd.cue;
          if (!byCue.has(cid)) byCue.set(cid, []);
          byCue.get(cid).push({
            word: wd.word ?? wd.text ?? '',
            start: Number(wd.start ?? 0),
            end: Number(wd.end ?? 0),
            speaker: wd.speaker ?? 'speaker_0',
            cue: cid,
          });
        }
        const cues = [...byCue.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([cid, wlist]) => ({
          cue: cid,
          speaker: wlist[0].speaker,
          start: wlist[0].start,
          end: wlist[wlist.length - 1].end,
          text: wlist.map(x => x.word).join(' '),
          words: wlist,
        }));
        return { metadata: meta, cues, info: tr.info };
      }
      // Or use `segments` ranges if present
      if (Array.isArray(raw.segments) && raw.segments.length) {
        const cues = raw.segments.map((seg, i) => {
          const t0 = Number(seg.start ?? 0), t1 = Number(seg.end ?? t0);
          const txt = String(seg.text ?? '').trim();
          const sw = words.filter(w => w.s >= t0 - 0.05 && w.e <= t1 + 0.05);
          const wlist = sw.length
            ? sw.map(w => ({ word: w.t, start: w.s, end: w.e, speaker: seg.speaker ?? String(w.spk ?? 0), cue: seg.cue ?? i + 1 }))
            : txt.split(/\s+/).filter(Boolean).map(tok => ({ word: tok, start: t0, end: t1, speaker: seg.speaker ?? 'speaker_0', cue: seg.cue ?? i + 1 }));
          return { cue: seg.cue ?? i + 1, speaker: seg.speaker ?? wlist[0]?.speaker ?? 'speaker_0', start: t0, end: t1, text: txt, words: wlist };
        });
        return { metadata: meta, cues, info: tr.info };
      }
    } catch { /* fall through to sentence grouping */ }
  }

  // Fallback: group by sentences from transcript.js (works for ElevenLabs, Whisper & standalone SRT)
  const sents = tr.SENTS || [];
  const cues = sents.map((s, i) => {
    const wlist = words.filter(w => w.s >= s.s - 0.01 && w.e <= s.e + 0.01)
      .map(w => ({ word: w.t, start: w.s, end: w.e, speaker: String(s.spk ?? 0), cue: i + 1 }));
    return {
      cue: i + 1,
      speaker: String(s.spk ?? 0),
      start: s.s,
      end: s.e,
      text: s.t,
      words: wlist.length ? wlist : s.t.split(/\s+/).filter(Boolean).map(tok => ({ word: tok, start: s.s, end: s.e, speaker: String(s.spk ?? 0), cue: i + 1 })),
    };
  });
  return { metadata: meta, cues, info: tr.info };
}

function align(opts = {}) {
  const dir = opts.dir ? path.resolve(opts.dir) : null;
  const found = dir && fs.existsSync(dir) && fs.statSync(dir).isDirectory() ? findAlignFiles(dir) : { voice: null, json: null, srt: null };
  const voice = opts.voice ? path.resolve(opts.voice) : found.voice;
  const json = opts.json ? path.resolve(opts.json) : found.json;
  const srt = opts.srt ? path.resolve(opts.srt) : found.srt;

  if (!voice || !fs.existsSync(voice)) throw new Error('Audio file not found. Pass a folder with --align <dir> or specify --voice <file>.');
  if (!json && !srt) throw new Error('Transcript (.json or .srt) not found. Specify --json <file> and/or --srt <file>.');

  const outDir = opts.out ? path.resolve(opts.out) : (dir ?? path.dirname(voice));
  fs.mkdirSync(outDir, { recursive: true });

  const norm = normalizeCues(json, srt);
  const tmpInput = path.join(os.tmpdir(), `btd_align_${process.pid}_${Date.now()}.json`);
  fs.writeFileSync(tmpInput, JSON.stringify({ metadata: norm.metadata, cues: norm.cues }, null, 2), 'utf8');

  try {
    const pyArgs = [
      path.join(ENGINE, 'tools', 'align_voice.py'),
      '--audio', voice,
      '--input-json', tmpInput,
      '--out-dir', outDir,
      '--prefix', opts.prefix || 'voice',
      '--method', opts.method || 'auto',
      '--model', opts.model || 'small',
      '--lang', opts.lang || 'bn',
      '--min-silence', String(opts.minSilence ?? 0.24),
    ];
    if (opts.target !== undefined && opts.target !== null && opts.target !== true) pyArgs.push('--target', String(opts.target));
    if (opts.retime) pyArgs.push('--retime');

    const py = pickPython();
    const res = spawnSync(py, pyArgs, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    if (res.stderr) process.stderr.write(res.stderr);
    if (res.status !== 0) throw new Error(`align_voice.py exited ${res.status}`);

    const report = JSON.parse(res.stdout.trim().split('\n').pop());
    // Also alias words_aligned.json if prefix is 'voice' for convenience
    const legacyWords = path.join(outDir, 'words_aligned.json');
    if (report.outputs?.json && !fs.existsSync(legacyWords) && path.basename(report.outputs.json) !== 'words_aligned.json') {
      fs.copyFileSync(report.outputs.json, legacyWords);
      report.outputs.wordsJson = legacyWords;
    }

    // Print crisp readable table
    console.log(`\nAuto Voice Alignment (${report.method} · ${report.mode})`);
    console.log(`  audio:  ${report.audio_duration.toFixed(3)}s   script: ${report.script_duration.toFixed(3)}s   output: ${report.output_duration.toFixed(3)}s   blocks: ${report.blocks_detected}   cues: ${report.cues_count}\n`);
    console.log('  cue  speaker          orig             audio            aligned          gap     rate');
    for (const c of report.cues) {
      const spk = String(c.speaker ?? '').slice(0, 14).padEnd(14);
      const os1 = `${c.orig_span[0].toFixed(2)}-${c.orig_span[1].toFixed(2)}`.padEnd(15);
      const as1 = c.audio_span ? `${c.audio_span[0].toFixed(2)}-${c.audio_span[1].toFixed(2)}`.padEnd(15) : '-'.padEnd(15);
      const al1 = `${c.aligned_span[0].toFixed(2)}-${c.aligned_span[1].toFixed(2)}`.padEnd(15);
      const gap = c.gap_after != null ? `${c.gap_after.toFixed(2)}s`.padEnd(6) : '-'.padEnd(6);
      const cps = c.chars_per_sec != null ? `${c.chars_per_sec.toFixed(1)} ch/s` : '-';
      console.log(`  ${String(c.cue).padStart(3)}  ${spk}  ${os1}  ${as1}  ${al1}  ${gap}  ${cps}`);
    }
    console.log('\nOutputs:');
    for (const [k, p] of Object.entries(report.outputs || {})) console.log(`  ${k.padEnd(8)} -> ${p}`);
    return report;
  } finally {
    try { fs.unlinkSync(tmpInput); } catch { /* ignore */ }
  }
}

module.exports = { align, findAlignFiles, normalizeCues };
