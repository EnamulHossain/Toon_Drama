#!/usr/bin/env node
// Keeps the lists in references/ equal to the engine. Text between
//   <!-- AUTO:name -->  and  <!-- /AUTO:name -->
// is rewritten from the code; everything outside the marks is written by hand.
//   node engine/tools/refdocs.js            rewrite the lists
//   node engine/tools/refdocs.js --check    exit 1 if a list is out of date, or a `do` verb is missing from screenplay.md
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), REF = path.join(ROOT, 'references');
const E = require('../envs'), L = require('../lib'), D = require('../designer'), K = require('../cast_presets'), A = require('../actions'), M = require('../motion');
const { PROPS } = require('../props'), { SPECIES } = require('../animals');
const code = (l) => l.map(x => `\`${x}\``).join(' ');

/** what every location really offers, read from the drawing itself */
function locations() {
  const draw = (t, extras) => { L.resetUid(); return E.kit({ id: t, type: t, time: 'day', extras }).draw({ T: 1, cx: 960, cz: 1 }).replace(/id="[^"]*"|url\(#[^)]*\)/g, ''); };
  return E.TYPES.map(t => {
    const k = E.kit({ id: t, type: t, time: 'day' }), a = k.anchors();
    const seats = [...new Set(a.seats.map(s => s.type))];
    return { t, w: k.bw, indoor: !!k.indoor, door: a.doors.length > 0, seats, lie: !!(A.BEDS[t] || a.beds?.length), pillars: (a.pillars?.length ?? 0) > 0, windows: (a.windows?.length ?? 0) > 0, ledges: (a.ledges?.length ?? 0) > 0, extras: draw(t, ['cow']) !== draw(t, []) };
  });
}

function sections() {
  const locs = locations(), yes = (v) => v ? 'yes' : '';
  const counts = () => `${E.TYPES.length} location types · ${Object.keys(PROPS).length} props · ${E.DYN_PROPS.length} moving stage props · ${SPECIES.length} animal species · ${K.list().length} ready characters · ${D.OUTFIT.length} outfits`;
  const withSeat = (s) => locs.filter(x => x.seats.includes(s)).map(x => x.t);
  return {
    'environment-design.md': {
      counts,
      anchors: () => [
        `**Doors** (\`enter:a:door>x\`, \`exit:a:door\`, \`open_door:a\`): ${code(locs.filter(x => x.door).map(x => x.t))}`,
        `**Bed to lie on** (\`lie:a\`, \`lie_down:a\`, \`sleep:a\` lock to it): ${code(locs.filter(x => x.lie).map(x => x.t))}`,
        `**Pillars** (\`lean:a\`, \`peek:a\` IK-lock): ${code(locs.filter(x => x.pillars).map(x => x.t))}`,
        `**Windows** (\`peek:a\`, \`lean:a\` IK-lock): ${code(locs.filter(x => x.windows).map(x => x.t))}`,
        `**Ledges / Railings** (\`hold_railing:a\` IK-lock): ${code(locs.filter(x => x.ledges).map(x => x.t))}`,
        ...['chair', 'sofa', 'bench', 'bed'].map(s => `**\`sit:a:${s}\`**: ${code(withSeat(s))}`),
        `**\`extras\` are drawn only here** (animals and outdoor objects; elsewhere they are silently not seen): ${code(locs.filter(x => x.extras).map(x => x.t))}`,
      ].join('\n\n'),
      table: () => ['| type | width | in/out | door | seats | extras |', '|---|---|---|---|---|---|',
        ...locs.map(x => `| \`${x.t}\` | ${x.w} | ${x.indoor ? 'in' : 'out'} | ${yes(x.door)} | ${x.seats.join(' ')} | ${yes(x.extras)} |`)].join('\n'),
    },
    'character-design.md': {
      ages: () => ['| `age` | size (adult = 1) | head radius `R` | shoulder width |', '|---|---|---|---|',
        ...Object.entries(D.AGE).map(([k, v]) => `| \`${k}\` | ${v.sc} | ${v.R} | ${v.tw} |`),
        `| \`toddler\` | ${+(D.AGE.child.sc * 0.79).toFixed(2)} | ${D.AGE.child.R} | ${D.AGE.child.tw} |`].join('\n'),
      presets: () => ['| `preset` | who it is |', '|---|---|', ...K.list().map(p => `| \`${p.key}\` | ${p.desc.replace(/\|/g, '/')} |`)].join('\n'),
      outfits: () => code(D.OUTFIT),
    },
    'screenplay.md': {
      counts,
      verbs: () => [['Movement, posture and two people', [...new Set([...A.BODY, ...Object.keys(A.POSTURE)])]], ['Gestures and small acting', A.GESTURES], ['Reactions (`react:a:<name>`)', A.REACTIONS],
        ['Expressions', A.EXPRS], ['Camera and light', A.STAGE], ['Walking styles', Object.keys(M.GAITS).filter(g => !['load', 'push', 'pull', 'back', 'climb', 'run'].includes(g))], ['Vehicles', Object.keys(M.VEH)]]
        .map(([t, l]) => `- **${t}:** ${code(l)}`).join('\n'),
    },
  };
}

function run(check) {
  const stale = [];
  for (const [file, parts] of Object.entries(sections())) {
    const p = path.join(REF, file); let t = fs.readFileSync(p, 'utf8'); const before = t;
    for (const [name, make] of Object.entries(parts)) {
      const re = new RegExp(`(<!-- AUTO:${name} -->\\r?\\n)[\\s\\S]*?(<!-- /AUTO:${name} -->)`);
      if (!re.test(t)) { stale.push(`${file}: the mark AUTO:${name} is missing`); continue; }
      t = t.replace(re, (_, a, b) => a + make() + '\n' + b);
    }
    if (t !== before) { if (check) stale.push(`${file} is out of date, run: node engine/tools/refdocs.js`); else { fs.writeFileSync(p, t); console.log('updated', file); } }
  }
  const sp = fs.readFileSync(path.join(REF, 'screenplay.md'), 'utf8').replace(/<!-- AUTO:verbs -->[\s\S]*?<!-- \/AUTO:verbs -->/, '');
  const missing = [...A.VERBS].filter(v => !new RegExp('\\b' + v + '\\b').test(sp));
  if (missing.length) stale.push('screenplay.md does not explain: ' + missing.join(' '));
  stale.forEach(m => console.log(m));
  return !stale.length;
}
if (require.main === module) process.exit(run(process.argv.includes('--check')) ? 0 : 1);
module.exports = { run, locations };
