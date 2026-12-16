#!/usr/bin/env node
// Print the transcript (.json or .srt) as numbered sentences: index, speaker, start-end (voice time), text.
// Sentence indexes are what sbub(i, ...) and project({dialogue:[...]}) use. [tags] get an index too.
//   node inspect.js transcript.json [--md]   |   node inspect.js story.srt [--md]   |   node inspect.js words.json spelling.srt (both together)
const F = require('../framework');
const path = require('path'), TR = require('../transcript');
const files = process.argv.slice(2).filter(a => !a.startsWith('--')).map(f => path.resolve(f));
if (!files.length) { console.log('usage: node inspect.js transcript.json [spelling.srt] [--md]'); process.exit(1); }
const srtLast = files.sort((a, b) => /\.(srt|vtt)$/i.test(a) - /\.(srt|vtt)$/i.test(b));
const P = F.project({ transcript: srtLast[0], srt: srtLast[1], gaps: [[0, 0]] });
if (TR.describe(P.trInfo)) console.log(TR.describe(P.trInfo));
const md = process.argv.includes('--md');
const spk = {}; P.SENTS.forEach(s => spk[s.spk] = (spk[s.spk] || 0) + 1);
console.log(`speakers: ${Object.entries(spk).map(([k, v]) => `${k} (${v} lines)`).join(', ')}   voice ends at ${P.AUDIO_END.toFixed(2)}s\n`);
if (md) console.log('| # | spk | start | end | text |\n|---|---|---|---|---|');
P.SENTS.forEach((s, i) => md
  ? console.log(`| ${i} | ${s.spk} | ${s.s.toFixed(2)} | ${s.e.toFixed(2)} | ${s.tag ? '*' + s.tag + '*' : s.t} |`)
  : console.log(`${String(i).padStart(3)}  spk${s.spk}  ${s.s.toFixed(2).padStart(7)}-${s.e.toFixed(2).padEnd(7)} ${s.tag ? '(' + s.tag + ')' : s.t}`));
