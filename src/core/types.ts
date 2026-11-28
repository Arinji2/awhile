export type Rating = 'liked' | 'okay' | 'too_much';
export type EndReason = 'completed' | 'early' | 'hard_stop';
export type ThemeChoice = 'system' | 'light' | 'dark' | 'colorful';
export type ThemeName = 'light' | 'dark' | 'colorful';
export type ExtensionLevel = 'standard' | 'intense' | 'extreme';
export type HardStop =
  | { readonly mode: 'off' }
  | { readonly mode: 'noExtend' }
  | { readonly mode: 'time'; readonly minutesOfDay: number };

export interface Prefs {
  onboarded: boolean;
  theme: ThemeChoice;
  extensionEnabled: boolean;
  extensionLevel: ExtensionLevel;
  extensionMaxMin: number | null; // "Never go past"; null means off
  hardStop: HardStop;
  burnoutGuard: boolean;
  sound: boolean;
  haptics: boolean;
  keepAwake: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  lastDurationMin: number;
}

export interface RatingEvent {
  readonly rating: Rating;
  readonly at: number;
}

export interface LearningProfile {
  step: number;
  ratings: RatingEvent[];
}

export interface Session {
  id: string;
  startedAt: number;
  endedAt: number | null;
  label: string;
}

export interface FocusBlockRecord {
  id: string;
  sessionId: string;
  plannedMs: number;
  startedAt: number;
  endedAt: number;
  activeMs: number;
  pausedMs: number;
  extensionEnabled: boolean;
  extensionSelectedMs: number;
  endReason: EndReason;
  rating: Rating | null;
  ratedAt: number | null;
}

export interface BreakRecord {
  id: string;
  sessionId: string;
  startedAt: number;
  endedAt: number;
  plannedMs: number | null;
  durationMs: number;
}

export interface PauseInterval {
  start: number;
  end: number | null;
}

export interface ActiveBlock {
  id: string;
  sessionId: string;
  plannedMs: number;
  extensionMs: number;
  ceilingMs: number;
  extensionEnabled: boolean;
  extensionLevel?: ExtensionLevel;
  startedAt: number;
  status: 'running' | 'paused';
  activeMsAccrued: number;
  lastResumedAt: number | null;
  pauses: PauseInterval[];
  hardStopAt: number | null;
}

export interface ActiveBreak {
  id: string;
  sessionId: string;
  startedAt: number;
  plannedMs: number | null;
}

export type BurnoutLevel = 'none' | 'mild' | 'high' | 'cooldown';

export type BurnoutReason =
  'none' | 'session_streak' | 'daily_load' | 'recent_friction' | 'overload';

export interface BurnoutMetrics {
  readonly todayFocusMs: number;
  readonly todayExtraMs: number;
  readonly sessionBlocksSinceBreak: number;
  readonly sessionFocusMsSinceBreak: number;
  readonly recentEarlyCount: number;
  readonly recentTooMuchCount: number;
}

export interface BurnoutAssessment {
  readonly level: BurnoutLevel;
  readonly reason: BurnoutReason;
  readonly ceilingMultiplier: number;
  readonly extraZeroPct: number;
  readonly preferLowerTiers: boolean;
  readonly suggestBreak: boolean;
  readonly suggestLighter: boolean;
  readonly metrics: BurnoutMetrics;
}

export type Flow =
  | { kind: 'idle' }
  | { kind: 'block' }
  | { kind: 'result'; blockId: string }
  | { kind: 'break' }
  | { kind: 'ready' }
  | { kind: 'summary'; sessionId: string };

export interface Runtime {
  flow: Flow;
  sessionId: string | null;
  block: ActiveBlock | null;
  breakState: ActiveBreak | null;
}

export interface ExportFile {
  app: 'awhile';
  schemaVersion: number;
  exportedAt: number;
  prefs: Prefs;
  profile: LearningProfile;
  sessions: Session[];
  blocks: FocusBlockRecord[];
  breaks: BreakRecord[];
}
