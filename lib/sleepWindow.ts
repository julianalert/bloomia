// The arithmetic of the sleep program: what one diary night adds up to, a week's averages,
// and the sleep window (how long to spend in bed) that follows from them.
//
// Everything here is a pure function of its arguments: no clock, no storage, no imports
// from the app except types. The window is never stored. It is worked out again from the
// whole diary every time, so the same diary always gives the same window.
//
// Times are "HH:MM" on a 24-hour clock, dates are "YYYY-MM-DD", durations are minutes.

import type { DiaryEntry } from "@/types/program";

// ── The rules ──

/**
 * The shortest window ever recommended: 6 hours. Deliberately conservative for a
 * self-guided program. Supervised programs sometimes go lower; with nobody watching how
 * she copes during the day, this one does not, however little she sleeps.
 */
export const WINDOW_FLOOR_MINUTES = 360;
/** The longest window ever recommended: 8.5 hours */
export const WINDOW_CAP_MINUTES = 510;
/** The first window is her average sleep plus this */
export const FIRST_WINDOW_BUFFER_MINUTES = 30;
/** Windows are whole quarter hours, and move by one quarter hour at a time */
export const WINDOW_STEP_MINUTES = 15;
/** A week asleep for at least this share of the time in bed: the window grows by one step */
export const EXTEND_AT_EFFICIENCY = 0.85;
/** A week asleep for less than this share: the window shrinks by one step. In between: unchanged. */
export const SHORTEN_BELOW_EFFICIENCY = 0.8;
/** Diary mornings needed within 7 days before anything is worked out from them */
export const MIN_DIARY_MORNINGS = 5;
/** Program day (day 0 = the day she bought it) on which the window starts: when session 2 opens */
export const FIRST_WINDOW_DAY = 7;

// ── Times and dates ──

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const DAY_MS = 86_400_000;
const DAY_MINUTES = 1440;

export const isTime = (v: unknown): v is string => typeof v === "string" && TIME.test(v);

/** Days since 1 January 1970 for a "YYYY-MM-DD" date, or NaN if it is not a real date */
export function dayNumber(date: string): number {
  if (typeof date !== "string" || !DATE.test(date)) return NaN;
  const [y, m, d] = date.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  // 31 February and the like roll over into the next month: not a real date
  return new Date(ms).getUTCDate() === d ? Math.round(ms / DAY_MS) : NaN;
}

export const isDate = (v: unknown): v is string => typeof v === "string" && Number.isFinite(dayNumber(v));

/** The "YYYY-MM-DD" date for a day number */
export const dateOfDay = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);

export const addDays = (date: string, days: number): string => dateOfDay(dayNumber(date) + days);

/** Minutes after midnight for "HH:MM", or NaN */
export function toMinutes(time: string): number {
  if (!isTime(time)) return NaN;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

/** "HH:MM" for a number of minutes after midnight; wraps around the day in both directions */
export function toTime(minutes: number): string {
  const m = ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Minutes from one clock time to the next time the clock shows the other: 23:30 → 06:15 is 405 */
export function minutesBetween(from: string, to: string): number {
  const a = toMinutes(from);
  const b = toMinutes(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  return (b - a + DAY_MINUTES) % DAY_MINUTES;
}

// ── One night ──

export interface NightStats {
  /** Minutes from getting into bed to getting out of it */
  timeInBed: number;
  /** Minutes asleep */
  totalSleep: number;
  /** Share of the time in bed spent asleep, 0 to 1 */
  efficiency: number;
}

/**
 * What one diary night adds up to.
 * Time in bed: getting in → getting out. Total sleep: lights out → final waking, less the
 * time it took to fall asleep and the time awake in the night, never below zero.
 * An entry that cannot be read (a time missing) counts as nothing.
 */
export function nightStats(entry: DiaryEntry): NightStats {
  const timeInBed = minutesBetween(entry.inBed, entry.outOfBed);
  const asleepSpan = minutesBetween(entry.lightsOut, entry.finalWake);
  if (Number.isNaN(timeInBed) || Number.isNaN(asleepSpan)) return { timeInBed: 0, totalSleep: 0, efficiency: 0 };
  const lost = (Number(entry.minutesToSleep) || 0) + (Number(entry.minutesAwake) || 0);
  const totalSleep = Math.max(0, asleepSpan - lost);
  // Capped at 1 so an inconsistent entry can never read as more sleep than time in bed
  const efficiency = timeInBed > 0 ? Math.min(1, totalSleep / timeInBed) : 0;
  return { timeInBed, totalSleep, efficiency };
}

// ── A week ──

export type Diary = Record<string, DiaryEntry>;

export interface WeekStats {
  /** Diary mornings the averages are taken over */
  nights: number;
  /** Average minutes asleep a night */
  totalSleep: number;
  /** Average minutes in bed a night */
  timeInBed: number;
  /** All sleep over all time in bed, 0 to 1 (the usual way to average sleep efficiency) */
  efficiency: number;
}

/** The diary by day number, unreadable dates dropped */
function nightsByDay(diary: Diary | undefined): Map<number, NightStats> {
  const nights = new Map<number, NightStats>();
  for (const [date, entry] of Object.entries(diary ?? {})) {
    const day = dayNumber(date);
    if (Number.isFinite(day) && entry && typeof entry === "object") nights.set(day, nightStats(entry));
  }
  return nights;
}

/** Averages over the nights from day `from` to day `to`, both included */
function statsBetween(nights: Map<number, NightStats>, from: number, to: number): WeekStats | null {
  let count = 0;
  let sleep = 0;
  let bed = 0;
  for (let day = from; day <= to; day++) {
    const night = nights.get(day);
    if (!night) continue;
    count++;
    sleep += night.totalSleep;
    bed += night.timeInBed;
  }
  if (count === 0) return null;
  return {
    nights: count,
    totalSleep: sleep / count,
    timeInBed: bed / count,
    efficiency: bed > 0 ? Math.min(1, sleep / bed) : 0,
  };
}

/**
 * Averages over the diary mornings dated within the 7 days ending `endDate` (that day and
 * the six before it). Null when there are none.
 */
export function weekStats(diary: Diary | undefined, endDate: string): WeekStats | null {
  const end = dayNumber(endDate);
  if (Number.isNaN(end)) return null;
  return statsBetween(nightsByDay(diary), end - 6, end);
}

// ── The sleep window ──

export type WindowResult =
  | {
      status: "need_more";
      /** Diary mornings in the last 7 days */
      have: number;
      /** Diary mornings required in the last 7 days; `need - have` more to go */
      need: number;
    }
  | {
      status: "ok";
      /** Minutes to spend in bed */
      minutes: number;
      /** "HH:MM": getting-up time less the window */
      bedtime: string;
      riseTime: string;
      /** Sleep efficiency over the last 7 days, 0 to 1 */
      efficiency: number;
      /** "YYYY-MM-DD": the next day the window is looked at again */
      nextReview: string;
    };

const clampWindow = (minutes: number): number =>
  Math.min(WINDOW_CAP_MINUTES, Math.max(WINDOW_FLOOR_MINUTES, minutes));

const roundToStep = (minutes: number): number => Math.round(minutes / WINDOW_STEP_MINUTES) * WINDOW_STEP_MINUTES;

/**
 * The window to recommend today, worked out from the whole diary.
 *
 * 1. Fewer than MIN_DIARY_MORNINGS in the 7 days ending today: no window ("need_more").
 * 2. The window starts on the first day, from program day FIRST_WINDOW_DAY on, that had
 *    MIN_DIARY_MORNINGS within its 7 days. First window: average sleep over those 7 days
 *    + FIRST_WINDOW_BUFFER_MINUTES, rounded to a quarter hour, kept between floor and cap.
 * 3. Every 7 days after that (program days 14, 21, … when the diary was kept from the
 *    start) the week just finished is read: efficiency at or above EXTEND_AT_EFFICIENCY
 *    adds a step, below SHORTEN_BELOW_EFFICIENCY removes one, in between changes nothing,
 *    always kept between floor and cap. A week with fewer than MIN_DIARY_MORNINGS says too
 *    little to act on and changes nothing.
 *
 * Diary mornings dated after `today` are ignored. Before program day FIRST_WINDOW_DAY the
 * result is the first window as it would be if it started today.
 *
 * `startedAt` is the ISO time she bought the program; `today` is her local date.
 * Throws if `riseTime` or `today` cannot be read.
 */
export function recommendWindow(input: {
  diary: Diary | undefined;
  riseTime: string;
  startedAt: string | undefined;
  today: string;
}): WindowResult {
  const { diary, riseTime, startedAt, today } = input;
  const end = dayNumber(today);
  if (Number.isNaN(end)) throw new RangeError(`sleepWindow: not a date: ${today}`);
  if (!isTime(riseTime)) throw new RangeError(`sleepWindow: not a time: ${riseTime}`);

  const nights = nightsByDay(diary);
  for (const day of nights.keys()) if (day > end) nights.delete(day);

  const recent = statsBetween(nights, end - 6, end);
  const have = recent?.nights ?? 0;
  if (!recent || have < MIN_DIARY_MORNINGS) return { status: "need_more", have, need: MIN_DIARY_MORNINGS };

  // Where the window starts
  const startDay = dayNumber(String(startedAt ?? "").slice(0, 10));
  const earliest = Math.min(...nights.keys());
  const firstAllowed = Number.isNaN(startDay) ? earliest : Math.max(earliest, startDay + FIRST_WINDOW_DAY);
  let anchor = end;
  for (let day = firstAllowed; day < end; day++) {
    if ((statsBetween(nights, day - 6, day)?.nights ?? 0) >= MIN_DIARY_MORNINGS) {
      anchor = day;
      break;
    }
  }

  const baseline = statsBetween(nights, anchor - 6, anchor) ?? recent;
  let minutes = clampWindow(roundToStep(baseline.totalSleep + FIRST_WINDOW_BUFFER_MINUTES));

  // One reading for each week completed since
  const completed = Math.floor((end - anchor) / 7);
  for (let week = 1; week <= completed; week++) {
    const stats = statsBetween(nights, anchor + 7 * (week - 1) + 1, anchor + 7 * week);
    if (!stats || stats.nights < MIN_DIARY_MORNINGS) continue;
    if (stats.efficiency >= EXTEND_AT_EFFICIENCY) minutes += WINDOW_STEP_MINUTES;
    else if (stats.efficiency < SHORTEN_BELOW_EFFICIENCY) minutes -= WINDOW_STEP_MINUTES;
    minutes = clampWindow(minutes);
  }

  return {
    status: "ok",
    minutes,
    bedtime: toTime(toMinutes(riseTime) - minutes),
    riseTime,
    efficiency: recent.efficiency,
    nextReview: dateOfDay(anchor + 7 * (completed + 1)),
  };
}

// ── Reading a diary entry sent by the browser ──

const MAX_MINUTES_AWAKE = 720;
const MAX_WAKE_COUNT = 30;
/** Longer than this in bed is almost always a.m. and p.m. mixed up */
const MAX_TIME_IN_BED = 1080;

const isCount = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

/**
 * Checks every field of a diary entry and that the night it describes is possible:
 * into bed, lights out, final waking and out of bed in that order, within one night, with
 * no more minutes awake than the night holds. Returns the clean entry, or a sentence to
 * show her.
 */
export function parseDiaryEntry(raw: unknown): { entry: DiaryEntry } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "The diary entry is missing." };
  const r = raw as Record<string, unknown>;
  const { inBed, lightsOut, finalWake, outOfBed, minutesToSleep, wakeCount, minutesAwake } = r;

  if (!isTime(inBed) || !isTime(lightsOut) || !isTime(finalWake) || !isTime(outOfBed)) {
    return { error: "Please fill in all four times." };
  }
  if (!isCount(minutesToSleep, MAX_MINUTES_AWAKE)) {
    return { error: "Minutes to fall asleep should be a whole number, 0 or more." };
  }
  if (!isCount(wakeCount, MAX_WAKE_COUNT)) {
    return { error: "Times you woke should be a whole number, 0 or more." };
  }
  if (!isCount(minutesAwake, MAX_MINUTES_AWAKE)) {
    return { error: "Minutes awake in the night should be a whole number, 0 or more." };
  }
  if (wakeCount === 0 && minutesAwake > 0) {
    return { error: "You entered minutes awake in the night but no wake-ups. Please check those two." };
  }

  const beforeLightsOut = minutesBetween(inBed, lightsOut);
  const asleepSpan = minutesBetween(lightsOut, finalWake);
  const afterWaking = minutesBetween(finalWake, outOfBed);
  const inBedTotal = beforeLightsOut + asleepSpan + afterWaking;
  if (asleepSpan === 0 || inBedTotal >= DAY_MINUTES) {
    return {
      error: "The times should follow each other: into bed, lights out, final waking, out of bed. Please check them.",
    };
  }
  if (inBedTotal > MAX_TIME_IN_BED) {
    return { error: "That adds up to more than 18 hours in bed. Please check a.m. and p.m. on the times." };
  }
  if (minutesToSleep + minutesAwake > asleepSpan) {
    return { error: "The minutes awake add up to more than the night itself. Please check them." };
  }

  return { entry: { inBed, lightsOut, minutesToSleep, wakeCount, minutesAwake, finalWake, outOfBed } };
}
