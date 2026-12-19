import type { Vocabulary } from '@/features/vocabulary/types';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export type ReviewDirection = 'arabic_to_meaning' | 'meaning_to_arabic';

export type ReviewCardState = 'new' | 'learning' | 'review' | 'relearning';

export type CardSchedule = {
  state: ReviewCardState;
  /** Position in the learning or relearning steps. */
  stepIndex: number;
  /** Days between reviews. While relearning, the interval the card returns to. */
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
};

export type ScheduledCard = {
  vocabularyId: string;
  schedule: CardSchedule;
  attemptCount: number;
};

export type ReviewAttempt = {
  id: string;
  vocabularyId: string;
  rating: ReviewRating;
  reviewDirection: ReviewDirection;
  reviewedAt: string;
};

export type ReviewCard = {
  /** Changes every time the card is answered, even when the same word comes back. */
  key: string;
  vocabularyId: string;
  reviewDirection: ReviewDirection;
  vocabulary: Vocabulary;
  /** When the card would come back for each answer, such as "10m" or "4d". */
  nextIntervals: Record<ReviewRating, string>;
};

/** Cards left to study today, split the way Anki shows them. */
export type ReviewCounts = {
  new: number;
  learning: number;
  review: number;
};

export type ReviewQueue = {
  card: ReviewCard | null;
  counts: ReviewCounts;
};

export type ReviewOverview = {
  totalVocabulary: number;
  quizEligibleCount: number;
  counts: ReviewCounts;
  /** Whole days until the next card, or null when cards are due now or there are none. */
  daysUntilNextReview: number | null;
};
