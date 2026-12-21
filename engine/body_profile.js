// =====================================================================================
//  BODY PROFILE — distinct body-language, gesture, breathing, blink & uncanny-motion
//  profiles per character archetype so elders, children, villains, timid villagers,
//  and possessed horror entities never move or talk identically.
// =====================================================================================

const PROFILES = {
  default: {
    id: 'default',
    gestureScale: 0.9,
    headNodScale: 1.0,
    headSwayScale: 1.0,
    headDroop: 0,
    headTiltBias: 0,
    blinkRate: 1.0,
    noBlink: false,
    steppedFps: 0,
    breathRate: 1.0,
    breathAmp: 1.0,
    tremble: 0,
    gait: 'normal',
  },
  elder: {
    id: 'elder',
    gestureScale: 0.52,
    headNodScale: 0.65,
    headSwayScale: 0.58,
    headDroop: 3,
    headTiltBias: 0,
    blinkRate: 0.85,
    noBlink: false,
    steppedFps: 0,
    breathRate: 0.82,
    breathAmp: 1.15,
    tremble: 0.45,
    gait: 'old',
  },
  child: {
    id: 'child',
    gestureScale: 1.18,
    headNodScale: 1.25,
    headSwayScale: 1.28,
    headDroop: 0,
    headTiltBias: 0,
    blinkRate: 1.22,
    noBlink: false,
    steppedFps: 0,
    breathRate: 1.32,
    breathAmp: 1.1,
    tremble: 0,
    gait: 'child',
  },
  villain: {
    id: 'villain',
    gestureScale: 0.86,
    headNodScale: 0.72,
    headSwayScale: 0.42,
    headDroop: -2,
    headTiltBias: 0,
    blinkRate: 0.55,
    noBlink: false,
    steppedFps: 0,
    breathRate: 0.88,
    breathAmp: 1.2,
    tremble: 0,
    gait: 'angry',
  },
  possessed: {
    id: 'possessed',
    gestureScale: 0.3,
    headNodScale: 0.32,
    headSwayScale: 0.18,
    headDroop: 1,
    headTiltBias: 11,
    blinkRate: 0,
    noBlink: true,
    steppedFps: 12,
    breathRate: 0.5,
    breathAmp: 0.4,
    tremble: 0.9,
    gait: 'stagger',
  },
  timid: {
    id: 'timid',
    gestureScale: 0.62,
    headNodScale: 0.82,
    headSwayScale: 0.74,
    headDroop: 3.5,
    headTiltBias: 0,
    blinkRate: 1.35,
    noBlink: false,
    steppedFps: 0,
    breathRate: 1.18,
    breathAmp: 1.2,
    tremble: 0.55,
    gait: 'tired',
  },
  female_grace: {
    id: 'female_grace',
    gestureScale: 0.74,
    headNodScale: 0.88,
    headSwayScale: 0.92,
    headDroop: 0,
    headTiltBias: 0,
    blinkRate: 1.0,
    noBlink: false,
    steppedFps: 0,
    breathRate: 0.98,
    breathAmp: 0.95,
    tremble: 0,
    gait: 'normal',
  },
};

/** Infers the best matching profile id from a character spec (Bengali + English cues). */
function inferProfile(spec = {}) {
  const txt = `${spec.id ?? ''} ${spec.name ?? ''} ${spec.role ?? ''} ${spec.archetype ?? ''} ${spec.description ?? ''}`.toLowerCase();
  if (spec.possessed || spec.face?.eyeGlow || /possessed|ভর-করা|ভরকরা|ছায়ামূর্তি|ছায়ামূর্তি|অশুভ\s*সত্তা|ghost|demon|bhairab/.test(txt)) {
    return 'possessed';
  }
  if (/villain|antagonist|tantrik|তান্ত্রিক|খলনায়ক|খলনায়ক|গুন্ডা|দস্যু|জল্লাদ/.test(txt)) {
    return 'villain';
  }
  if (/elder|old|দাদু|দাদি|নানা|নানি|বৃদ্ধ|পুঁথি-বিশারদ|বিশারদ/.test(spec.age ?? '') || /দাদু|দাদি|নানা|নানি|বৃদ্ধ|পুঁথি-বিশারদ/.test(txt)) {
    return 'elder';
  }
  if (['baby', 'toddler', 'child', 'kid'].includes(spec.age) || /শিশু|বাচ্চা|ছেলে|মেয়ে|মেয়ে/.test(spec.role ?? '')) {
    return 'child';
  }
  if (/timid|scared|shy|ভীতু|নম্র|সংকুচিত|কামলা/.test(txt)) {
    return 'timid';
  }
  if (spec.gender === 'female') return 'female_grace';
  return 'default';
}

/** Resolves a complete profile object from optional explicit `spec.bodyProfile` (string or override object). */
function resolveProfile(spec = {}) {
  const explicit = spec.bodyProfile;
  if (typeof explicit === 'string' && PROFILES[explicit]) return { ...PROFILES[explicit] };
  const base = PROFILES[inferProfile(spec)] ?? PROFILES.default;
  if (explicit && typeof explicit === 'object') return { ...base, ...explicit, id: explicit.id ?? base.id };
  return { ...base };
}

module.exports = { PROFILES, inferProfile, resolveProfile };
