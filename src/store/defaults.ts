import type {
  BreakRecord,
  FocusBlockRecord,
  LearningProfile,
  Prefs,
  Runtime,
  Session,
} from '@/core/types';
import { DEFAULT_PROFILE } from '@/core/profile';

export const createDefaultPrefs = (): Prefs => ({
  onboarded: false,
  theme: 'system',
  extensionEnabled: true,
  extensionLevel: 'intense',
  extensionMaxMin: null,
  hardStop: { mode: 'off' },
  burnoutGuard: true,
  sound: true,
  haptics: true,
  keepAwake: true,
  reduceMotion: false,
  highContrast: false,
  lastDurationMin: 25,
});

export const createDefaultProfile = (): LearningProfile => ({
  step: DEFAULT_PROFILE.step,
  ratings: [],
});

export const createDefaultRuntime = (): Runtime => ({
  flow: { kind: 'idle' },
  sessionId: null,
  block: null,
  breakState: null,
});

export interface AppSnapshot {
  prefs: Prefs;
  profile: LearningProfile;
  sessions: Session[];
  blocks: FocusBlockRecord[];
  breaks: BreakRecord[];
  runtime: Runtime;
}

export const createDefaultSnapshot = (): AppSnapshot => ({
  prefs: createDefaultPrefs(),
  profile: createDefaultProfile(),
  sessions: [],
  blocks: [],
  breaks: [],
  runtime: createDefaultRuntime(),
});

export function normalizeRuntime(
  runtime: Runtime,
  sessions: readonly Session[],
  blocks: readonly FocusBlockRecord[]
): Runtime {
  let flow = runtime.flow;
  const block = flow.kind === 'block' ? runtime.block : null;
  const breakState = flow.kind === 'break' ? runtime.breakState : null;

  if (flow.kind === 'block' && !block) flow = { kind: 'idle' };
  if (flow.kind === 'break' && !breakState) flow = { kind: 'idle' };
  const resultBlockId = flow.kind === 'result' ? flow.blockId : null;
  if (resultBlockId !== null && !blocks.some((item) => item.id === resultBlockId)) {
    flow = { kind: 'idle' };
  }
  const summarySessionId = flow.kind === 'summary' ? flow.sessionId : null;
  if (summarySessionId !== null && !sessions.some((item) => item.id === summarySessionId)) {
    flow = { kind: 'idle' };
  }

  let sessionId: string | null = runtime.sessionId;
  if (flow.kind === 'block') sessionId = block?.sessionId ?? null;
  else if (flow.kind === 'break') sessionId = breakState?.sessionId ?? null;
  else if (flow.kind === 'result') {
    const blockId = flow.blockId;
    sessionId = blocks.find((item) => item.id === blockId)?.sessionId ?? sessionId;
  } else if (flow.kind === 'summary') sessionId = flow.sessionId;
  else sessionId = null;

  return { flow, sessionId, block, breakState };
}
