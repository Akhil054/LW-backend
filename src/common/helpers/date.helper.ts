import { PATTERNS } from '../../constants/validation.constants.js';

/** Today's calendar date (YYYY-MM-DD) in a time zone, e.g. 'Asia/Kolkata'. */
export const todayIn = (timeZone: string, now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

/** A YYYY-MM-DD string that is a real calendar date (rejects 2026-02-30). */
export const isRealIsoDate = (value: string): boolean => {
  if (!PATTERNS.ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};
