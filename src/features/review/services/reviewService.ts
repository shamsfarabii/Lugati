import { getDatabase } from '@/db/database';
import type { AppDatabase } from '@/db/types';
import { createSerialQueue } from '@/features/quiz/utils/createSerialQueue';
import { ANKI_CONFIG } from '@/features/review/constants';
import {
  countCardsByState,
  countQuizEligibleVocabulary,
  countWordsIntroducedSince,
  findCardByVocabularyId,
  findEarliestDueAt,
  findNextLearningCard,
  findNextNewCard,
  findNextReviewCard,
  insertReviewAttempt,
  updateCardSchedule,
} from '@/features/review/repositories/reviewRepository';
import { reviewAnswerSchema, type ReviewAnswer } from '@/features/review/schemas/reviewSchema';
import { ReviewError } from '@/features/review/services/reviewErrors';
import type {
  ReviewCounts,
  ReviewDirection,
  ReviewOverview,
  ReviewQueue,
  ScheduledCard,
} from '@/features/review/types';
import { previewIntervals, scheduleCard } from '@/features/review/utils/ankiScheduler';
import { countStudyDaysBetween, getStudyDayStart } from '@/features/review/utils/studyDay';
import {
  countVocabulary,
  findVocabularyById,
} from '@/features/vocabulary/repositories/vocabularyRepository';
import { createId } from '@/utils/createId';

const enqueueReviewTask = createSerialQueue();

async function getReviewDatabase(): Promise<AppDatabase> {
  return getDatabase();
}

/** Each word has one schedule, so its two directions take turns. */
function getReviewDirection(attemptCount: number): ReviewDirection {
  return attemptCount % 2 === 0 ? 'arabic_to_meaning' : 'meaning_to_arabic';
}

function getLearnAheadIso(now: Date): string {
  return new Date(now.getTime() + ANKI_CONFIG.learnAheadMinutes * 60 * 1000).toISOString();
}

async function getCounts(
  db: AppDatabase,
  now: Date,
): Promise<{ counts: ReviewCounts; totalNew: number }> {
  const byState = await countCardsByState(db, {
    nowIso: now.toISOString(),
    learnAheadIso: getLearnAheadIso(now),
  });
  const introducedToday = await countWordsIntroducedSince(db, getStudyDayStart(now).toISOString());
  const newCardsLeft = Math.max(0, ANKI_CONFIG.newCardsPerDay - introducedToday);

  return {
    counts: { ...byState, new: Math.min(byState.new, newCardsLeft) },
    totalNew: byState.new,
  };
}

/** Learning cards that are due come first, then reviews, then new words. */
async function findNextCard(
  db: AppDatabase,
  counts: ReviewCounts,
  now: Date,
): Promise<ScheduledCard | null> {
  const nowIso = now.toISOString();

  return (
    (await findNextLearningCard(db, nowIso)) ??
    (await findNextReviewCard(db, nowIso)) ??
    (counts.new > 0 ? await findNextNewCard(db) : null) ??
    (await findNextLearningCard(db, getLearnAheadIso(now)))
  );
}

function getDaysUntilNextReview(
  counts: ReviewCounts,
  totalNew: number,
  earliestDueAt: string | null,
  now: Date,
): number | null {
  if (counts.new + counts.learning + counts.review > 0) {
    return null;
  }

  // New words held back by today's limit become available tomorrow.
  if (totalNew > 0) {
    return 1;
  }

  return earliestDueAt ? Math.max(1, countStudyDaysBetween(now, new Date(earliestDueAt))) : null;
}

export async function getReviewOverview(now: Date = new Date()): Promise<ReviewOverview> {
  const db = await getReviewDatabase();
  const [totalVocabulary, quizEligibleCount, { counts, totalNew }, earliestDueAt] =
    await Promise.all([
      countVocabulary(),
      countQuizEligibleVocabulary(db),
      getCounts(db, now),
      findEarliestDueAt(db),
    ]);

  return {
    totalVocabulary,
    quizEligibleCount,
    counts,
    daysUntilNextReview: getDaysUntilNextReview(counts, totalNew, earliestDueAt, now),
  };
}

export async function getReviewQueue(now: Date = new Date()): Promise<ReviewQueue> {
  return enqueueReviewTask(async () => {
    const db = await getReviewDatabase();
    const { counts } = await getCounts(db, now);
    const next = await findNextCard(db, counts, now);

    if (!next) {
      return { card: null, counts };
    }

    const vocabulary = await findVocabularyById(next.vocabularyId);
    if (!vocabulary) {
      throw new ReviewError('Could not load the next word.', 'card-not-found');
    }

    return {
      card: {
        key: `${next.vocabularyId}-${next.attemptCount}`,
        vocabularyId: next.vocabularyId,
        reviewDirection: getReviewDirection(next.attemptCount),
        vocabulary,
        nextIntervals: previewIntervals(next.schedule, now),
      },
      counts,
    };
  });
}

export async function submitReviewAnswer(
  answer: ReviewAnswer,
  now: Date = new Date(),
): Promise<void> {
  return enqueueReviewTask(async () => {
    const parsed = reviewAnswerSchema.safeParse(answer);
    if (!parsed.success) {
      throw new ReviewError(
        parsed.error.issues[0]?.message ?? 'Invalid review answer.',
        'invalid-submission',
      );
    }

    const { vocabularyId, rating } = parsed.data;
    const db = await getReviewDatabase();
    const card = await findCardByVocabularyId(db, vocabularyId);

    if (!card) {
      throw new ReviewError('This word is no longer in your vocabulary.', 'card-not-found');
    }

    await db.withTransactionAsync(async () => {
      await updateCardSchedule(db, vocabularyId, scheduleCard(card.schedule, rating, now));
      await insertReviewAttempt(db, {
        id: createId(),
        vocabularyId,
        rating,
        reviewDirection: getReviewDirection(card.attemptCount),
        reviewedAt: now.toISOString(),
      });
    });
  });
}
