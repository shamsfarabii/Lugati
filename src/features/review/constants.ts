import type { ReviewRating } from '@/features/review/types';

export const REVIEW_RATINGS = ['again', 'hard', 'good', 'easy'] as const;

export const REVIEW_RATING_LABELS: Record<ReviewRating, string> = {
  again: 'Again',
  hard: 'Hard',
  good: 'Good',
  easy: 'Easy',
};

/** Anki's default deck options. */
export const ANKI_CONFIG = {
  newCardsPerDay: 20,
  learningStepsMinutes: [1, 10],
  relearningStepsMinutes: [10],
  graduatingIntervalDays: 1,
  easyIntervalDays: 4,
  startingEase: 2.5,
  minimumEase: 1.3,
  hardMultiplier: 1.2,
  easyBonus: 1.3,
  minimumIntervalDays: 1,
  maximumIntervalDays: 36500,
  /** Learning cards due this soon are shown early when nothing else is left. */
  learnAheadMinutes: 20,
  /** Local hour at which a new study day begins. */
  dayStartHour: 4,
} as const;

export const ESTIMATED_SECONDS_PER_CARD = 12;
