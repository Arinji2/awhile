import { z } from 'zod';

import { SCHEMA_VERSION } from './constants';
import type { ExportFile } from './types';

const ratingSchema = z.enum(['liked', 'okay', 'too_much']);
const endReasonSchema = z.enum(['completed', 'early', 'hard_stop']);
const themeChoiceSchema = z.enum(['system', 'light', 'dark', 'colorful']);
const extensionLevelSchema = z.enum(['standard', 'intense', 'extreme']);

const hardStopSchema = z.union([
  z.object({ mode: z.literal('off') }),
  z.object({ mode: z.literal('noExtend') }),
  z.object({ mode: z.literal('time'), minutesOfDay: z.number() }),
]);

const prefsSchema = z.object({
  onboarded: z.boolean(),
  theme: themeChoiceSchema,
  extensionEnabled: z.boolean(),
  extensionLevel: extensionLevelSchema,
  extensionMaxMin: z.number().nullable(),
  hardStop: hardStopSchema,
  burnoutGuard: z.boolean().default(true),
  sound: z.boolean(),
  haptics: z.boolean(),
  keepAwake: z.boolean(),
  reduceMotion: z.boolean(),
  highContrast: z.boolean(),
  lastDurationMin: z.number(),
});

const profileSchema = z.object({
  step: z.number(),
  ratings: z.array(z.object({ rating: ratingSchema, at: z.number() })),
});

const sessionSchema = z.object({
  id: z.string(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  label: z.string(),
});

const blockSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  plannedMs: z.number(),
  startedAt: z.number(),
  endedAt: z.number(),
  activeMs: z.number(),
  pausedMs: z.number(),
  extensionEnabled: z.boolean(),
  extensionSelectedMs: z.number(),
  endReason: endReasonSchema,
  rating: ratingSchema.nullable(),
  ratedAt: z.number().nullable(),
});

const breakSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  startedAt: z.number(),
  endedAt: z.number(),
  plannedMs: z.number().nullable(),
  durationMs: z.number(),
});

const exportSchema = z.object({
  app: z.literal('awhile'),
  schemaVersion: z.number(),
  exportedAt: z.number(),
  prefs: prefsSchema,
  profile: profileSchema,
  sessions: z.array(sessionSchema),
  blocks: z.array(blockSchema),
  breaks: z.array(breakSchema),
});

export type ParseExportResult =
  { ok: true; data: ExportFile; droppedBlocks: number } | { ok: false; error: string };

export function parseExport(raw: unknown): ParseExportResult {
  const parsed = exportSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: 'This file is not a valid Awhile backup.' };
  }
  if (parsed.data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of Awhile.' };
  }

  const sessionIds = new Set(parsed.data.sessions.map((session) => session.id));
  const blocks = parsed.data.blocks.filter((block) => sessionIds.has(block.sessionId));

  return {
    ok: true,
    data: { ...parsed.data, schemaVersion: SCHEMA_VERSION, blocks },
    droppedBlocks: parsed.data.blocks.length - blocks.length,
  };
}
