import { ANKI_CONFIG } from '@/features/review/constants';
import type { CardSchedule, ReviewRating } from '@/features/review/types';
import { addStudyDays, countStudyDaysBetween } from '@/features/review/utils/studyDay';

const MS_PER_MINUTE = 60 * 1000;

function clampInterval(days: number, minimum: number): number {
  return Math.min(Math.max(Math.round(days), minimum), ANKI_CONFIG.maximumIntervalDays);
}

function adjustEase(easeFactor: number, change: number): number {
  // Rounded so that repeated changes do not build up floating-point noise.
  return Math.max(ANKI_CONFIG.minimumEase, Math.round((easeFactor + change) * 100) / 100);
}

function dueInMinutes(schedule: CardSchedule, minutes: number, now: Date): CardSchedule {
  return { ...schedule, dueAt: new Date(now.getTime() + minutes * MS_PER_MINUTE).toISOString() };
}

function dueInDays(schedule: CardSchedule, intervalDays: number, now: Date): CardSchedule {
  return {
    ...schedule,
    state: 'review',
    stepIndex: 0,
    intervalDays,
    dueAt: addStudyDays(now, intervalDays).toISOString(),
  };
}

/** Hard repeats the current step; on the first step it waits a little longer than Again. */
function getHardStepMinutes(steps: readonly number[], stepIndex: number): number {
  if (stepIndex > 0) {
    return steps[stepIndex];
  }

  return steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[0] * 1.5;
}

function answerStep(schedule: CardSchedule, rating: ReviewRating, now: Date): CardSchedule {
  const isRelearning = schedule.state === 'relearning';
  const steps: readonly number[] = isRelearning
    ? ANKI_CONFIG.relearningStepsMinutes
    : ANKI_CONFIG.learningStepsMinutes;
  const stepIndex = Math.min(schedule.stepIndex, steps.length - 1);
  const current: CardSchedule = {
    ...schedule,
    state: isRelearning ? 'relearning' : 'learning',
    stepIndex,
  };

  switch (rating) {
    case 'again':
      return dueInMinutes({ ...current, stepIndex: 0 }, steps[0], now);
    case 'hard':
      return dueInMinutes(current, getHardStepMinutes(steps, stepIndex), now);
    case 'good': {
      const nextStep = stepIndex + 1;
      if (nextStep < steps.length) {
        return dueInMinutes({ ...current, stepIndex: nextStep }, steps[nextStep], now);
      }

      return dueInDays(
        current,
        isRelearning ? schedule.intervalDays : ANKI_CONFIG.graduatingIntervalDays,
        now,
      );
    }
    case 'easy':
      return dueInDays(
        current,
        isRelearning ? schedule.intervalDays + 1 : ANKI_CONFIG.easyIntervalDays,
        now,
      );
  }
}

function answerReview(schedule: CardSchedule, rating: ReviewRating, now: Date): CardSchedule {
  const { intervalDays, easeFactor } = schedule;

  if (rating === 'again') {
    return dueInMinutes(
      {
        ...schedule,
        state: 'relearning',
        stepIndex: 0,
        intervalDays: ANKI_CONFIG.minimumIntervalDays,
        easeFactor: adjustEase(easeFactor, -0.2),
      },
      ANKI_CONFIG.relearningStepsMinutes[0],
      now,
    );
  }

  // Remembering a word that was overdue earns credit for the extra days.
  const daysLate = Math.max(0, countStudyDaysBetween(new Date(schedule.dueAt), now));

  // Each better answer must wait at least one day longer than the one below it.
  const hardInterval = clampInterval(intervalDays * ANKI_CONFIG.hardMultiplier, intervalDays + 1);
  if (rating === 'hard') {
    return dueInDays({ ...schedule, easeFactor: adjustEase(easeFactor, -0.15) }, hardInterval, now);
  }

  const goodInterval = clampInterval((intervalDays + daysLate / 2) * easeFactor, hardInterval + 1);
  if (rating === 'good') {
    return dueInDays(schedule, goodInterval, now);
  }

  const easyInterval = clampInterval(
    (intervalDays + daysLate) * easeFactor * ANKI_CONFIG.easyBonus,
    goodInterval + 1,
  );
  return dueInDays({ ...schedule, easeFactor: adjustEase(easeFactor, 0.15) }, easyInterval, now);
}

/** Anki's SM-2 scheduler: returns the card's schedule after the given answer. */
export function scheduleCard(
  schedule: CardSchedule,
  rating: ReviewRating,
  now: Date,
): CardSchedule {
  return schedule.state === 'review'
    ? answerReview(schedule, rating, now)
    : answerStep(schedule, rating, now);
}

function formatDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function formatInterval(schedule: CardSchedule, now: Date): string {
  if (schedule.state !== 'review') {
    const minutes = (new Date(schedule.dueAt).getTime() - now.getTime()) / MS_PER_MINUTE;
    return `${Math.round(minutes)}m`;
  }

  const days = schedule.intervalDays;
  if (days < 30) {
    return `${days}d`;
  }

  return days < 365 ? `${formatDecimal(days / 30)}mo` : `${formatDecimal(days / 365)}y`;
}

export function previewIntervals(schedule: CardSchedule, now: Date): Record<ReviewRating, string> {
  const preview = (rating: ReviewRating) => formatInterval(scheduleCard(schedule, rating, now), now);

  return {
    again: preview('again'),
    hard: preview('hard'),
    good: preview('good'),
    easy: preview('easy'),
  };
}
