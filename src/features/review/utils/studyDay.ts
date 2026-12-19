import { ANKI_CONFIG } from '@/features/review/constants';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Like Anki, a study day starts at 4 am local time, so late-night reviews count as today. */
export function getStudyDayStart(date: Date): Date {
  const start = new Date(date);
  start.setHours(ANKI_CONFIG.dayStartHour, 0, 0, 0);

  if (start.getTime() > date.getTime()) {
    start.setDate(start.getDate() - 1);
  }

  return start;
}

export function addStudyDays(date: Date, days: number): Date {
  const start = getStudyDayStart(date);
  start.setDate(start.getDate() + days);
  return start;
}

export function countStudyDaysBetween(from: Date, to: Date): number {
  // Rounded because a day is 23 or 25 hours long when daylight saving changes.
  return Math.round(
    (getStudyDayStart(to).getTime() - getStudyDayStart(from).getTime()) / MS_PER_DAY,
  );
}
