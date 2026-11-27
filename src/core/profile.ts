import type { LearningProfile, Rating } from './types';
import { STEP_MAX, STEP_MIN } from './constants';
import { clamp } from './extension';

export const DEFAULT_PROFILE: LearningProfile = { step: 0, ratings: [] };
const WINDOW = 10;
const DECAY = 0.85;
const MIN_RATINGS = 3;
const VALUE: Record<Rating, number> = { liked: 1, okay: 0, too_much: -1.5 };

export function applyRating(profile: LearningProfile, rating: Rating, at: number): LearningProfile {
  const ratings = [{ rating, at }, ...profile.ratings].slice(0, 30);
  if (ratings.length < MIN_RATINGS || rating === 'okay') return { step: profile.step, ratings };
  const score = ratings.slice(0, WINDOW).reduce((s, r, i) => s + VALUE[r.rating] * DECAY ** i, 0);
  const target = clamp(Math.trunc(score / 1.5), STEP_MIN, STEP_MAX);
  return { step: profile.step + clamp(target - profile.step, -1, 1), ratings };
}
