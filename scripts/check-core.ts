import assert from 'node:assert/strict';

import { MS, SCHEMA_VERSION } from '../src/core/constants';
import {
  baseCeilingMin,
  buildDistribution,
  computeCeilingMin,
  effectiveLevel,
  extensionSchedule,
  pickExtensionMs,
  selectExtension,
} from '../src/core/extension';
import { formatClock, formatDuration, spokenDuration } from '../src/core/format';
import { DEFAULT_PROFILE, applyRating } from '../src/core/profile';
import { parseExport } from '../src/core/schema';
import { shortBlockSuggestion } from '../src/core/stats';
import {
  activeMsAt,
  grantedExtensionMs,
  pauseBlock,
  resumeBlock,
  snapshot,
} from '../src/core/timer';
import { formatClockTime, nextOccurrence } from '../src/core/time';
import type {
  ActiveBlock,
  ExportFile,
  FocusBlockRecord,
  LearningProfile,
  Session,
} from '../src/core/types';

const START = 1_700_000_000_000;

function record(overrides: Partial<FocusBlockRecord> = {}): FocusBlockRecord {
  return {
    id: 'block',
    sessionId: 'session',
    plannedMs: 25 * MS.minute,
    startedAt: START,
    endedAt: START + 25 * MS.minute,
    activeMs: 25 * MS.minute,
    pausedMs: 0,
    extensionEnabled: false,
    extensionSelectedMs: 0,
    endReason: 'completed',
    rating: null,
    ratedAt: null,
    ...overrides,
  };
}

function block(overrides: Partial<ActiveBlock> = {}): ActiveBlock {
  return {
    id: 'active',
    sessionId: 'session',
    plannedMs: 25 * MS.minute,
    extensionMs: 5 * MS.minute,
    ceilingMs: 5 * MS.minute,
    extensionEnabled: true,
    startedAt: START,
    status: 'running',
    activeMsAccrued: 0,
    lastResumedAt: START,
    pauses: [],
    hardStopAt: null,
    ...overrides,
  };
}

// 1. Level ceilings: fraction of planned, with an absolute maximum.
assert.equal(baseCeilingMin(25, 'standard'), 12);
assert.equal(baseCeilingMin(60, 'standard'), 30);
assert.equal(baseCeilingMin(90, 'standard'), 30);
assert.equal(baseCeilingMin(3, 'standard'), 1);
assert.equal(baseCeilingMin(25, 'intense'), 25);
assert.equal(baseCeilingMin(60, 'intense'), 60);
assert.equal(baseCeilingMin(90, 'intense'), 60);
assert.equal(baseCeilingMin(3, 'intense'), 3);
assert.equal(baseCeilingMin(25, 'extreme'), 37);
assert.equal(baseCeilingMin(60, 'extreme'), 90);
assert.equal(baseCeilingMin(90, 'extreme'), 90);
assert.equal(baseCeilingMin(3, 'extreme'), 4);

// 2. Distribution invariants and per-level zero chance.
const levels = ['standard', 'intense', 'extreme'] as const;
for (const level of levels) {
  for (const ceiling of [1, 3, 6, 15, 30, 60, 90]) {
    const dist = buildDistribution(ceiling, level);
    const total = dist.reduce((sum, outcome) => sum + outcome.pct, 0);
    assert.ok(Math.abs(total - 100) < 0.001, `pct sum ${ceiling}/${level}`);
    assert.ok(
      dist.some((outcome) => outcome.minutes === 0),
      `zero outcome ${ceiling}/${level}`
    );
    assert.ok(
      dist.every((outcome) => outcome.minutes <= ceiling),
      `ceiling bound ${ceiling}/${level}`
    );
  }
}
assert.equal(buildDistribution(20, 'standard')[0]?.pct, 15);
assert.equal(buildDistribution(20, 'intense')[0]?.pct, 5);
assert.equal(buildDistribution(20, 'extreme')[0]?.pct, 0);

// 3. Intense, 25 min block: ceiling 25 → 0 / 4 / 8 / 13 / 19 / 25.
assert.deepEqual(buildDistribution(25, 'intense'), [
  { minutes: 0, pct: 5 },
  { minutes: 4, pct: 9.5 },
  { minutes: 8, pct: 19 },
  { minutes: 13, pct: 28.5 },
  { minutes: 19, pct: 23.75 },
  { minutes: 25, pct: 14.25 },
]);

// 4. Ceiling honours never-go-past, noExtend and a time hard stop.
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    level: 'intense',
    maxMin: 15,
    hardStop: { mode: 'off' },
    hardStopAt: null,
    startedAt: START,
  }),
  15
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    level: 'intense',
    maxMin: null,
    hardStop: { mode: 'noExtend' },
    hardStopAt: null,
    startedAt: START,
  }),
  0
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    level: 'intense',
    maxMin: null,
    hardStop: { mode: 'time', minutesOfDay: 0 },
    hardStopAt: START + 75 * MS.minute,
    startedAt: START,
  }),
  15
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    level: 'extreme',
    maxMin: null,
    hardStop: { mode: 'time', minutesOfDay: 0 },
    hardStopAt: START + 70 * MS.minute,
    startedAt: START,
  }),
  10
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    level: 'standard',
    maxMin: 90,
    hardStop: { mode: 'off' },
    hardStopAt: null,
    startedAt: START,
  }),
  30
);

// 5. Draw boundaries.
const dist25 = buildDistribution(25, 'intense');
assert.equal(
  pickExtensionMs(dist25, () => 0),
  0
);
assert.equal(
  pickExtensionMs(dist25, () => 0.9999),
  25 * MS.minute
);

// 5b. Every intensity mode selects inside its own ceiling; off switches stay off.
const basePrefs = {
  extensionEnabled: true,
  extensionLevel: 'intense' as const,
  extensionMaxMin: null,
  hardStop: { mode: 'off' as const },
};
const neutralProfile = { step: 0, ratings: [] };
const modeCeilings = { standard: 12, intense: 25, extreme: 37 } as const;
for (const [level, ceilingMin] of Object.entries(modeCeilings)) {
  let sawExtension = false;
  for (let draw = 0; draw < 40; draw += 1) {
    const picked = selectExtension({
      plannedMs: 25 * MS.minute,
      prefs: { ...basePrefs, extensionLevel: level as keyof typeof modeCeilings },
      profile: neutralProfile,
      hardStopAt: null,
      startedAt: START,
      rng: () => draw / 40,
    });
    assert.ok(picked.extensionMs >= 0 && picked.extensionMs <= ceilingMin * MS.minute);
    assert.equal(picked.ceilingMs, ceilingMin * MS.minute);
    if (picked.extensionMs > 0) sawExtension = true;
  }
  assert.ok(sawExtension, `extension never selected for ${level}`);
}
assert.equal(
  selectExtension({
    plannedMs: 25 * MS.minute,
    prefs: { ...basePrefs, extensionEnabled: false },
    profile: neutralProfile,
    hardStopAt: null,
    startedAt: START,
    rng: () => 0.5,
  }).extensionMs,
  0
);
assert.equal(
  selectExtension({
    plannedMs: 25 * MS.minute,
    prefs: { ...basePrefs, extensionMaxMin: 5 },
    profile: neutralProfile,
    hardStopAt: null,
    startedAt: START,
    rng: () => 0.5,
  }).extensionMs <=
    5 * MS.minute,
  true
);
assert.equal(effectiveLevel({ step: -1, ratings: [] }, 'standard'), 'standard');
assert.equal(effectiveLevel({ step: 1, ratings: [] }, 'standard'), 'intense');
assert.equal(effectiveLevel({ step: 1, ratings: [] }, 'extreme'), 'extreme');

// 6. Timestamp timer math.
const running = block();
assert.equal(snapshot(running, START + 10 * MS.minute).phase, 'focus');
assert.equal(snapshot(running, START + 10 * MS.minute).activeMs, 10 * MS.minute);

const paused = pauseBlock(running, START + 10 * MS.minute);
assert.equal(paused.activeMsAccrued, 10 * MS.minute);
const resumed = resumeBlock(paused, START + 17 * MS.minute);
assert.equal(activeMsAt(resumed, START + 18 * MS.minute), 11 * MS.minute);

const stillCountingDown = snapshot(resumed, START + 33 * MS.minute);
assert.equal(stillCountingDown.phase, 'focus');
assert.equal(stillCountingDown.remainingMs, 4 * MS.minute);

const completed = snapshot(resumed, START + 37 * MS.minute);
assert.equal(completed.phase, 'done');
assert.equal(completed.endReason, 'completed');
assert.equal(completed.activeMs, 30 * MS.minute);

const hardStopped = snapshot(block({ hardStopAt: START + 20 * MS.minute }), START + 25 * MS.minute);
assert.equal(hardStopped.phase, 'done');
assert.equal(hardStopped.endReason, 'hard_stop');
assert.equal(hardStopped.activeMs, 20 * MS.minute);

const pausedPastStop = snapshot(
  pauseBlock(block({ hardStopAt: START + 20 * MS.minute }), START + 10 * MS.minute),
  START + 25 * MS.minute
);
assert.equal(pausedPastStop.phase, 'done');
assert.equal(pausedPastStop.endReason, 'hard_stop');
assert.equal(pausedPastStop.activeMs, 10 * MS.minute);

// 6b. Hidden extension is split into small slices and revealed over the block.
const schedule = extensionSchedule('active', 25 * MS.minute, 5 * MS.minute);
assert.deepEqual(schedule, extensionSchedule('active', 25 * MS.minute, 5 * MS.minute));
assert.equal(
  schedule.reduce((sum, step) => sum + step.amountMs, 0),
  5 * MS.minute
);
assert.ok(schedule.length >= 1 && schedule.length <= 240);
assert.ok(
  schedule.every(
    (step, index) =>
      step.amountMs > 0 &&
      step.atMs > 0 &&
      step.atMs < 25 * MS.minute &&
      (index === 0 || step.atMs >= (schedule[index - 1]?.atMs ?? 0))
  )
);
assert.equal(grantedExtensionMs(running, 0), 0);
assert.equal(grantedExtensionMs(running, 25 * MS.minute), 5 * MS.minute);
assert.equal(snapshot(running, START + MS.minute).remainingMs, 24 * MS.minute);
assert.equal(extensionSchedule('active', 25 * MS.minute, 0).length, 0);

// Short blocks get a few five-second reveals, spaced out instead of clustered.
const shortSchedule = extensionSchedule('short', MS.minute, 30 * MS.second);
assert.equal(shortSchedule.length, 6);
assert.ok(shortSchedule.every((step) => step.amountMs === 5 * MS.second));
assert.equal(
  shortSchedule.reduce((sum, step) => sum + step.amountMs, 0),
  30 * MS.second
);
for (let index = 1; index < shortSchedule.length; index += 1) {
  assert.ok(
    (shortSchedule[index]?.atMs ?? 0) - (shortSchedule[index - 1]?.atMs ?? 0) >= 9 * MS.second
  );
}

// 7. Rating adaptation: at most one notch, bounded to one level either side.
let profile: LearningProfile = DEFAULT_PROFILE;
profile = applyRating(profile, 'liked', START);
profile = applyRating(profile, 'liked', START + 1);
assert.equal(profile.step, 0);
profile = applyRating(profile, 'liked', START + 2);
assert.equal(profile.step, 1);
const beforeTooMuch = profile.step;
profile = applyRating(profile, 'too_much', START + 3);
assert.ok(profile.step <= beforeTooMuch);
assert.ok(profile.step >= -1);
const beforeOkay = profile.step;
profile = applyRating(profile, 'okay', START + 4);
assert.equal(profile.step, beforeOkay);
for (let i = 0; i < 30; i += 1) {
  const before = profile.step;
  profile = applyRating(profile, 'too_much', START + 5 + i);
  assert.ok(Math.abs(profile.step - before) <= 1);
  assert.ok(profile.step >= -1 && profile.step <= 1);
}

// 8. Short block suggestion.
const healthy = Array.from({ length: 5 }, (_, i) => record({ id: `healthy-${i}` }));
assert.equal(shortBlockSuggestion(healthy), null);
const shortHistory = Array.from({ length: 5 }, (_, i) =>
  record({
    id: `short-${i}`,
    endReason: 'early',
    activeMs: 12 * MS.minute,
    endedAt: START + 12 * MS.minute,
  })
);
const suggestion = shortBlockSuggestion(shortHistory);
assert.notEqual(suggestion, null);
assert.equal((suggestion ?? 0) % 5, 0);
assert.ok((suggestion ?? 0) < 25);

// 9. Export parsing.
const session: Session = {
  id: 'session',
  startedAt: START,
  endedAt: START + 30 * MS.minute,
  label: 'Biology',
};
const sample: ExportFile = {
  app: 'awhile',
  schemaVersion: SCHEMA_VERSION,
  exportedAt: START + 60 * MS.minute,
  prefs: {
    onboarded: true,
    theme: 'system',
    extensionEnabled: true,
    extensionLevel: 'intense',
    extensionMaxMin: null,
    hardStop: { mode: 'off' },
    sound: true,
    haptics: true,
    keepAwake: true,
    reduceMotion: false,
    highContrast: false,
    lastDurationMin: 25,
  },
  profile: { step: 0, ratings: [] },
  sessions: [session],
  blocks: [record({ sessionId: session.id })],
  breaks: [],
};
const parsed = parseExport(JSON.parse(JSON.stringify(sample)));
assert.equal(parsed.ok, true);
if (parsed.ok) {
  assert.equal(parsed.data.blocks.length, 1);
  assert.equal(parsed.droppedBlocks, 0);
}
assert.equal(parseExport({ nonsense: true }).ok, false);
assert.equal(parseExport('garbage').ok, false);

const orphaned = parseExport({
  ...JSON.parse(JSON.stringify(sample)),
  blocks: [record({ sessionId: 'missing' })],
});
assert.equal(orphaned.ok, true);
if (orphaned.ok) {
  assert.equal(orphaned.data.blocks.length, 0);
  assert.equal(orphaned.droppedBlocks, 1);
}

// Formatting and clock helpers used across the app.
assert.equal(formatClock(25 * MS.minute), '25:00');
assert.equal(formatClock(3_600_000), '1:00:00');
assert.equal(formatClock(59_500), '01:00');
assert.equal(formatDuration(2 * MS.hour + 21 * MS.minute), '2h 21m');
assert.equal(formatDuration(45 * MS.minute), '45m');
assert.equal(formatDuration(0), '0m');
assert.equal(formatDuration(30_000), '<1m');
assert.equal(spokenDuration(42 * MS.minute + 18 * MS.second), '42 minutes 18 seconds');
assert.equal(formatClockTime(18 * 60), '18:00');
assert.ok(nextOccurrence(18 * 60, START) > START);

process.stdout.write('core checks passed\n');
