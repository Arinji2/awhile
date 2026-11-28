import type { LearningProfile, Rating } from './types';
import { STEP_MAX, STEP_MIN } from './constants';
import { clamp } from './extension';

export const DEFAULT_PROFILE: LearningProfile = { step: 0, ratings: [] };
const WINDOW = 10; // recent-history window
const DECAY = 0.85; // older ratings matter less
const MIN_RATINGS = 3; // no change until this many explicit ratings
const VALUE: Record<Rating, number> = { liked: 1, okay: 0, too_much: -1.5 }; // "too much" weighs more

/** Newest-first ratings. Moves `step` by at most 1 per event. "Skip" never calls this. */
export function applyRating(profile: LearningProfile, rating: Rating, at: number): LearningProfile {
  const ratings = [{ rating, at }, ...profile.ratings].slice(0, 30);
  if (ratings.length < MIN_RATINGS || rating === 'okay') return { step: profile.step, ratings };
  const score = ratings
    .slice(0, WINDOW)
    .reduce((sum, r, i) => sum + VALUE[r.rating] * DECAY ** i, 0);
  const target = clamp(Math.trunc(score / 1.5), STEP_MIN, STEP_MAX);
  return { step: profile.step + clamp(target - profile.step, -1, 1), ratings };
}
