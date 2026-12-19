import { getDatabase } from '@/db/database';
import type { AppDatabase, SqlParam } from '@/db/types';
import type {
  CardSchedule,
  ReviewAttempt,
  ReviewCardState,
  ScheduledCard,
} from '@/features/review/types';

type ScheduledCardRow = {
  vocabulary_id: string;
  state: ReviewCardState;
  step_index: number;
  interval_days: number;
  ease_factor: number;
  next_review_at: string;
  attempt_count: number;
};

const SELECT_SCHEDULED_CARD = `
  SELECT
    r.vocabulary_id,
    r.state,
    r.step_index,
    r.interval_days,
    r.ease_factor,
    r.next_review_at,
    (
      SELECT COUNT(*)
      FROM review_attempt ra
      WHERE ra.vocabulary_id = r.vocabulary_id
    ) AS attempt_count
  FROM vocabulary_review r
  INNER JOIN vocabulary v
    ON v.id = r.vocabulary_id`;

async function findScheduledCard(
  db: AppDatabase,
  clauses: string,
  ...params: SqlParam[]
): Promise<ScheduledCard | null> {
  const row = await db.getFirstAsync<ScheduledCardRow>(
    `${SELECT_SCHEDULED_CARD} ${clauses} LIMIT 1;`,
    ...params,
  );

  if (!row) {
    return null;
  }

  return {
    vocabularyId: row.vocabulary_id,
    attemptCount: row.attempt_count,
    schedule: {
      state: row.state,
      stepIndex: row.step_index,
      intervalDays: row.interval_days,
      easeFactor: row.ease_factor,
      dueAt: row.next_review_at,
    },
  };
}

export async function insertInitialReviewState(
  vocabularyId: string,
  nextReviewAt: string,
): Promise<void> {
  const db = await getDatabase();

  // The remaining columns default to a new, never-studied card.
  await db.runAsync(
    'INSERT INTO vocabulary_review (vocabulary_id, next_review_at) VALUES (?, ?);',
    vocabularyId,
    nextReviewAt,
  );
}

export function findCardByVocabularyId(
  db: AppDatabase,
  vocabularyId: string,
): Promise<ScheduledCard | null> {
  return findScheduledCard(db, 'WHERE r.vocabulary_id = ?', vocabularyId);
}

export function findNextLearningCard(
  db: AppDatabase,
  dueBeforeIso: string,
): Promise<ScheduledCard | null> {
  return findScheduledCard(
    db,
    `WHERE r.state IN ('learning', 'relearning') AND r.next_review_at <= ?
     ORDER BY r.next_review_at ASC`,
    dueBeforeIso,
  );
}

export function findNextReviewCard(
  db: AppDatabase,
  dueBeforeIso: string,
): Promise<ScheduledCard | null> {
  return findScheduledCard(
    db,
    `WHERE r.state = 'review' AND r.next_review_at <= ?
     ORDER BY r.next_review_at ASC, v.created_at ASC`,
    dueBeforeIso,
  );
}

export function findNextNewCard(db: AppDatabase): Promise<ScheduledCard | null> {
  return findScheduledCard(db, `WHERE r.state = 'new' ORDER BY v.created_at ASC, v.rowid ASC`);
}

export async function countCardsByState(
  db: AppDatabase,
  input: { nowIso: string; learnAheadIso: string },
): Promise<{ new: number; learning: number; review: number }> {
  const row = await db.getFirstAsync<{ new: number; learning: number; review: number }>(
    `SELECT
       COALESCE(SUM(state = 'new'), 0) AS new,
       COALESCE(SUM(state IN ('learning', 'relearning') AND next_review_at <= ?), 0) AS learning,
       COALESCE(SUM(state = 'review' AND next_review_at <= ?), 0) AS review
     FROM vocabulary_review;`,
    input.learnAheadIso,
    input.nowIso,
  );

  return row ?? { new: 0, learning: 0, review: 0 };
}

/** Counts words whose first ever review happened at or after the given time. */
export async function countWordsIntroducedSince(
  db: AppDatabase,
  sinceIso: string,
): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM (
       SELECT vocabulary_id
       FROM review_attempt
       GROUP BY vocabulary_id
       HAVING MIN(reviewed_at) >= ?
     );`,
    sinceIso,
  );

  return row?.count ?? 0;
}

export async function findEarliestDueAt(db: AppDatabase): Promise<string | null> {
  const row = await db.getFirstAsync<{ due_at: string | null }>(
    `SELECT MIN(next_review_at) AS due_at
     FROM vocabulary_review
     WHERE state != 'new';`,
  );

  return row?.due_at ?? null;
}

export async function updateCardSchedule(
  db: AppDatabase,
  vocabularyId: string,
  schedule: CardSchedule,
): Promise<void> {
  await db.runAsync(
    `UPDATE vocabulary_review
     SET state = ?,
         step_index = ?,
         interval_days = ?,
         ease_factor = ?,
         next_review_at = ?
     WHERE vocabulary_id = ?;`,
    schedule.state,
    schedule.stepIndex,
    schedule.intervalDays,
    schedule.easeFactor,
    schedule.dueAt,
    vocabularyId,
  );
}

export async function insertReviewAttempt(
  db: AppDatabase,
  attempt: ReviewAttempt,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO review_attempt (
      id,
      vocabulary_id,
      rating,
      review_direction,
      reviewed_at
    ) VALUES (?, ?, ?, ?, ?);`,
    attempt.id,
    attempt.vocabularyId,
    attempt.rating,
    attempt.reviewDirection,
    attempt.reviewedAt,
  );
}

export async function countQuizEligibleVocabulary(db: AppDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(DISTINCT v.id) AS count
     FROM vocabulary v
     WHERE EXISTS (
       SELECT 1
       FROM review_attempt ra
       WHERE ra.vocabulary_id = v.id
     );`,
  );

  return row?.count ?? 0;
}
