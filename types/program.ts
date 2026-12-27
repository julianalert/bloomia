// The 8-Week Sleep Program: what its content and a buyer's sleep diary look like.
// Content lives in lib/programContent.ts; the pages are under app/program.

/** A block of a session. `audience` limits it to one track; leave it out for everyone. */
export interface ProgramSection {
  heading: string;
  paragraphs: string[];
  /** A short numbered list, when the section is a how-to */
  steps?: string[];
  /**
   * "window": only for women doing the sleep-window part (bed time compressed to match sleep).
   * "no_window": the gentler alternative shown to a woman the safety questions screened out of it.
   */
  audience?: "window" | "no_window";
}

export interface ProgramSession {
  /** 1 to 6 */
  number: number;
  /** Days after she starts that this session opens: 0, 7, 14, 21, 35, 49 */
  unlockDay: number;
  title: string;
  /** Minutes to read */
  minutes: number;
  /** Two or three sentences, written to her */
  intro: string;
  sections: ProgramSection[];
  /** What to do until the next session */
  practice: { title: string; items: string[] };
}

/** A yes to any of these means she skips the sleep-window part */
export interface ScreenQuestion {
  id: string;
  text: string;
}

export interface ProgramContent {
  /** Shown above the safety questions, before session 1 */
  screenIntro: string;
  screen: ScreenQuestion[];
  /** Shown after a yes to any screen question */
  screenedOutNote: string;
  sessions: ProgramSession[];
  /** Shown at the foot of every session */
  disclaimer: string;
}

/** One night, filled in the morning. Times are "HH:MM" on a 24-hour clock. */
export interface DiaryEntry {
  /** Got into bed */
  inBed: string;
  /** Tried to fall asleep */
  lightsOut: string;
  /** Minutes it took to fall asleep */
  minutesToSleep: number;
  /** Times she woke in the night */
  wakeCount: number;
  /** Minutes awake in total during the night */
  minutesAwake: number;
  /** Woke for the last time */
  finalWake: string;
  /** Got out of bed */
  outOfBed: string;
}
