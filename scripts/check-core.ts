import assert from 'node:assert/strict';

import { MS } from '../src/core/constants';
import {
  baseCeilingMin,
  buildDistribution,
  computeCeilingMin,
  pickExtensionMs,
} from '../src/core/extension';
import { formatClock, formatDuration, formatOvertime, spokenDuration } from '../src/core/format';
import { DEFAULT_PROFILE, applyRating } from '../src/core/profile';
import { parseExport } from '../src/core/schema';
import { shortBlockSuggestion } from '../src/core/stats';
import { activeMsAt, pauseBlock, resumeBlock, snapshot } from '../src/core/timer';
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

// 1. Base ceiling values.
assert.equal(baseCeilingMin(25), 6);
assert.equal(baseCeilingMin(45), 11);
assert.equal(baseCeilingMin(60), 15);
assert.equal(baseCeilingMin(90), 20);
assert.equal(baseCeilingMin(120), 20);
assert.equal(baseCeilingMin(3), 0);

// 2. Distribution invariants.
for (const ceiling of [1, 3, 6, 15, 20]) {
  for (let step = -3; step <= 2; step += 1) {
    const dist = buildDistribution(ceiling, step);
    const total = dist.reduce((sum, outcome) => sum + outcome.pct, 0);
    assert.ok(Math.abs(total - 100) < 0.001, `pct sum ${ceiling}/${step}`);
    assert.ok(
      dist.some((outcome) => outcome.minutes === 0),
      `zero outcome ${ceiling}/${step}`
    );
    assert.ok(
      dist.every((outcome) => outcome.minutes <= ceiling),
      `ceiling bound ${ceiling}/${step}`
    );
  }
}

// 3. Exact distribution for a 60 min block at a 15 min ceiling.
assert.deepEqual(buildDistribution(15, 0), [
  { minutes: 0, pct: 35 },
  { minutes: 3, pct: 25 },
  { minutes: 5, pct: 20 },
  { minutes: 8, pct: 15 },
  { minutes: 12, pct: 5 },
]);

// 4. Ceiling honours user cap, noExtend and a time hard stop.
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    userCapMin: 5,
    hardStop: { mode: 'off' },
    hardStopAt: null,
    startedAt: START,
  }),
  5
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    userCapMin: 20,
    hardStop: { mode: 'noExtend' },
    hardStopAt: null,
    startedAt: START,
  }),
  0
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    userCapMin: 20,
    hardStop: { mode: 'time', minutesOfDay: 0 },
    hardStopAt: START + 75 * MS.minute,
    startedAt: START,
  }),
  15
);
assert.equal(
  computeCeilingMin({
    plannedMs: 60 * MS.minute,
    userCapMin: 20,
    hardStop: { mode: 'time', minutesOfDay: 0 },
    hardStopAt: START + 70 * MS.minute,
    startedAt: START,
  }),
  10
);

// 5. Draw boundaries.
const dist15 = buildDistribution(15, 0);
assert.equal(
  pickExtensionMs(dist15, () => 0),
  0
);
assert.equal(
  pickExtensionMs(dist15, () => 0.9999),
  12 * MS.minute
);

// 6. Timestamp timer math.
const running = block();
assert.equal(snapshot(running, START + 10 * MS.minute).phase, 'focus');
assert.equal(snapshot(running, START + 10 * MS.minute).activeMs, 10 * MS.minute);

const paused = pauseBlock(running, START + 10 * MS.minute);
assert.equal(paused.activeMsAccrued, 10 * MS.minute);
const resumed = resumeBlock(paused, START + 17 * MS.minute);
assert.equal(activeMsAt(resumed, START + 18 * MS.minute), 11 * MS.minute);

const overtime = snapshot(resumed, START + 33 * MS.minute);
assert.equal(overtime.phase, 'overtime');
assert.equal(overtime.overtimeMs, MS.minute);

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

// 7. Rating adaptation.
let profile: LearningProfile = DEFAULT_PROFILE;
profile = applyRating(profile, 'liked', START);
profile = applyRating(profile, 'liked', START + 1);
assert.equal(profile.step, 0);
profile = applyRating(profile, 'liked', START + 2);
assert.equal(profile.step, 1);
const beforeTooMuch = profile.step;
profile = applyRating(profile, 'too_much', START + 3);
assert.ok(profile.step <= beforeTooMuch);
const beforeOkay = profile.step;
profile = applyRating(profile, 'okay', START + 4);
assert.equal(profile.step, beforeOkay);
for (let i = 0; i < 30; i += 1) {
  const before = profile.step;
  profile = applyRating(profile, 'too_much', START + 5 + i);
  assert.ok(Math.abs(profile.step - before) <= 1);
  assert.ok(profile.step >= -3 && profile.step <= 2);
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
  schemaVersion: 1,
  exportedAt: START + 60 * MS.minute,
  prefs: {
    onboarded: true,
    theme: 'system',
    extensionEnabled: true,
    extensionStyle: 'standard',
    extensionCapMin: 20,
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
assert.equal(formatOvertime(138_000), '+02:18');
assert.equal(formatDuration(2 * MS.hour + 21 * MS.minute), '2h 21m');
assert.equal(formatDuration(45 * MS.minute), '45m');
assert.equal(formatDuration(0), '0m');
assert.equal(formatDuration(30_000), '<1m');
assert.equal(spokenDuration(42 * MS.minute + 18 * MS.second), '42 minutes 18 seconds');
assert.equal(formatClockTime(18 * 60), '18:00');
assert.ok(nextOccurrence(18 * 60, START) > START);

process.stdout.write('core checks passed\n');
