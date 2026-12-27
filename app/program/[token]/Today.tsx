"use client";

// The two panels of the program home that depend on what day it is for her: "Today" (this
// morning's diary and her current plan) and her last seven nights.
//
// "Today" is the date on her own phone, which the server cannot know, so nothing here is
// drawn until the page is loaded in her browser. Clock times are written the way her
// device writes them (11:45 PM or 23:45), to match the time boxes of the diary.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, Stamp } from "@/components/icons";
import {
  MIN_DIARY_MORNINGS,
  WINDOW_STEP_MINUTES,
  addDays,
  isDate,
  isTime,
  nightStats,
  recommendWindow,
  weekStats,
  type Diary,
  type WindowResult,
} from "@/lib/sleepWindow";
import type { DiaryEntry } from "@/types/program";
import { LocalDate } from "../LocalDate";
import { DiaryForm } from "./DiaryForm";
import { RiseTimeForm } from "./RiseTimeForm";

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date as her device has it, "YYYY-MM-DD" */
function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A "YYYY-MM-DD" date as a Date at local midnight */
function asLocal(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const longDate = (date: string) =>
  asLocal(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** "HH:MM" the way her device writes the time */
function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** 370 → "6 h 10 min" */
function duration(minutes: number): string {
  const whole = Math.round(minutes);
  const h = Math.floor(whole / 60);
  const m = whole % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

export interface TodayProps {
  token: string;
  diary: Diary;
  riseTime?: string;
  startedAt?: string;
  /** window: she does the sleep-window part. no_window: the safety questions ruled it out. */
  track: "window" | "no_window";
  /** Session 2 is open: she can choose a getting-up time, and the plan begins */
  planOpen: boolean;
  /** ISO time session 2 opens, while it is closed */
  planOpensAt?: string;
}

export function Today(props: TodayProps) {
  const { token, startedAt, track, planOpen, planOpensAt } = props;
  const router = useRouter();

  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    let shown = localDate();
    setToday(shown);
    // A page left open overnight: when she comes back to it, it is a new morning
    const onVisible = () => {
      const now = localDate();
      if (document.visibilityState !== "visible" || now === shown) return;
      shown = now;
      setToday(now);
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  // What she has just saved shows at once; the page then loads again behind it
  const [savedNights, setSavedNights] = useState<Diary>({});
  const [savedRise, setSavedRise] = useState<string | null>(null);
  const [editingDiary, setEditingDiary] = useState(false);
  const [editingRise, setEditingRise] = useState(false);

  if (!today) {
    return (
      <section className="panel prog-panel prog-today" aria-busy="true">
        <div className="eyebrow">Today</div>
        <p className="muted prog-loading">Getting your day ready…</p>
      </section>
    );
  }

  const diary: Diary = { ...props.diary, ...savedNights };
  const riseTime = savedRise ?? props.riseTime;
  const rise = isTime(riseTime) ? riseTime : undefined;
  const thisMorning: DiaryEntry | undefined = diary[today];
  const lastNight = thisMorning ? nightStats(thisMorning) : null;
  const week = weekStats(diary, today);
  const mornings = week?.nights ?? 0;
  // Her first seven diary days, once they are no longer among the last seven
  const firstMorning = Object.keys(diary).filter(isDate).sort()[0];
  const firstWeek =
    firstMorning && addDays(firstMorning, 6) < addDays(today, -6) ? weekStats(diary, addDays(firstMorning, 6)) : null;
  const moreNeeded = Math.max(0, MIN_DIARY_MORNINGS - mornings);

  let sleepWindow: WindowResult | null = null;
  if (track === "window" && planOpen && rise) {
    sleepWindow = recommendWindow({ diary, riseTime: rise, startedAt, today });
  }

  const morningsToGo = (n: number) => (n === 1 ? "one more morning" : `${n} more mornings`);

  return (
    <>
      <section className="panel prog-panel prog-today">
        <div className="eyebrow">Today · {longDate(today)}</div>

        {/* THIS MORNING'S DIARY */}
        {!thisMorning || editingDiary ? (
          <>
            <h2>This morning’s diary</h2>
            <p className="prog-lead">Seven short questions about last night. It takes about a minute.</p>
            <DiaryForm
              // A new morning starts from empty boxes
              key={today}
              token={token}
              date={today}
              initial={thisMorning}
              onCancel={thisMorning ? () => setEditingDiary(false) : undefined}
              onSaved={(entry) => {
                setSavedNights((current) => ({ ...current, [today]: entry }));
                setEditingDiary(false);
                router.refresh();
              }}
            />
          </>
        ) : (
          <div className="diary-done">
            <span className="stamp c5">
              <Icon name="check" strokeWidth={2} />
            </span>
            <div>
              <h2>This morning’s diary is done</h2>
              {lastNight && (
                <p>
                  Last night: about {duration(lastNight.totalSleep)} asleep, {duration(lastNight.timeInBed)} in bed.
                </p>
              )}
              <button type="button" className="prog-textlink" onClick={() => setEditingDiary(true)}>
                Change this entry
              </button>
            </div>
          </div>
        )}

        <hr />

        {/* HER PLAN */}
        <h3 className="plan-title">Your plan</h3>
        {!planOpen ? (
          <p>
            Your plan begins with session 2
            {planOpensAt ? (
              <>
                , which opens on <LocalDate iso={planOpensAt} />
              </>
            ) : null}
            . Until then, keep the getting-up time you chose in session 1 and fill in your diary each morning.
          </p>
        ) : !rise || editingRise ? (
          <>
            <RiseTimeForm
              token={token}
              current={rise}
              onCancel={rise ? () => setEditingRise(false) : undefined}
              onSaved={(value) => {
                setSavedRise(value);
                setEditingRise(false);
                router.refresh();
              }}
            />
            {!rise && track === "window" && (
              <p className="small plan-note">
                {moreNeeded > 0
                  ? `Your sleep window appears here once you have chosen, and filled in your diary on ${morningsToGo(moreNeeded)}.`
                  : "Your sleep window appears here once you have chosen."}
              </p>
            )}
          </>
        ) : (
          <div className="plan">
            <div className="plan-item">
              <Stamp name="clock" tone={1} />
              <div className="plan-body">
                <div className="plan-label">Getting up</div>
                <div className="plan-value">{clock(rise)}</div>
                <p className="small">Every day, weekends included.</p>
              </div>
              <button type="button" className="prog-textlink" onClick={() => setEditingRise(true)}>
                Change
              </button>
            </div>

            {track === "window" && sleepWindow?.status === "ok" && (
              <div className="plan-item">
                <Stamp name="sleep" tone={0} />
                <div className="plan-body">
                  <div className="plan-label">Your sleep window</div>
                  <div className="plan-value">
                    In bed from {clock(sleepWindow.bedtime)} to {clock(sleepWindow.riseTime)}
                  </div>
                  <p className="small">
                    {clock(sleepWindow.bedtime)} is the earliest you go to bed. If you are not sleepy then, stay up
                    until you are.
                  </p>
                  <p className="small">
                    That is {duration(sleepWindow.minutes)} in bed, worked out from your diary. It is looked at again on{" "}
                    {longDate(sleepWindow.nextReview)}, and never moves by more than {WINDOW_STEP_MINUTES} minutes at a
                    time.
                  </p>
                </div>
              </div>
            )}

            {track === "window" && sleepWindow?.status === "need_more" && (
              <div className="plan-item">
                <Stamp name="sleep" tone={0} />
                <div className="plan-body">
                  <div className="plan-label">Your sleep window</div>
                  <p>
                    Your sleep window is worked out from your diary. Fill it in on{" "}
                    {morningsToGo(sleepWindow.need - sleepWindow.have)} and it appears here.
                  </p>
                </div>
              </div>
            )}

            {track === "no_window" && (
              <div className="plan-item">
                <Stamp name="sleep" tone={0} />
                <div className="plan-body">
                  <div className="plan-label">Your routine</div>
                  <ul className="plan-routine">
                    <li>Get up at {clock(rise)}, seven days a week.</li>
                    <li>Go to bed at your steady bedtime or later, and only when you are sleepy.</li>
                    <li>Do not go to bed early to make up for a bad night.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* HER LAST SEVEN NIGHTS */}
      <section className="panel prog-panel prog-nights">
        <h2>Your last 7 nights</h2>
        {week ? (
          <Nights diary={diary} today={today} />
        ) : (
          <p className="muted">Nothing here yet. Your nights appear as you fill in your diary each morning.</p>
        )}
        {week && (
          <p className="nights-reading">
            {week.nights === 1
              ? `One night so far: you slept about ${duration(week.totalSleep)} and spent ${duration(week.timeInBed)} in bed.`
              : `Over these ${week.nights} nights, you slept about ${duration(week.totalSleep)} a night and spent ${duration(week.timeInBed)} in bed.`}{" "}
            Your sleep efficiency, the share of your time in bed that you were asleep, was {percent(week.efficiency)}.
          </p>
        )}
        {firstWeek && (
          <p className="small nights-first">
            Your first week, to set beside it: about {duration(firstWeek.totalSleep)} asleep a night,{" "}
            {duration(firstWeek.timeInBed)} in bed, sleep efficiency {percent(firstWeek.efficiency)}.
          </p>
        )}
      </section>
    </>
  );
}

/** One row a night: a bar for the time in bed, filled for the part asleep */
function Nights({ diary, today }: { diary: Diary; today: string }) {
  const rows = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const entry = diary[date];
    return { date, stats: entry ? nightStats(entry) : null };
  });
  // Ten hours fills the row, unless she was in bed for longer
  const scale = Math.max(600, ...rows.map((row) => row.stats?.timeInBed ?? 0));

  return (
    <>
      <p className="small nights-key">
        <span className="key asleep" /> Asleep
        <span className="key inbed" /> In bed
        <span className="nights-key-note">Each night is listed under the morning after.</span>
      </p>
      <ol className="nights">
        {rows.map(({ date, stats }) => (
          <li key={date} className={stats ? undefined : "empty"}>
            <span className="night-day">
              {date === today ? "Today" : asLocal(date).toLocaleDateString("en-US", { weekday: "short" })}
            </span>
            <div className="night-main">
              <div className="night-bar" aria-hidden="true">
                {stats && (
                  <span style={{ width: `${(stats.timeInBed / scale) * 100}%` }}>
                    <i style={{ width: `${stats.efficiency * 100}%` }} />
                  </span>
                )}
              </div>
              <div className="night-text">
                {stats ? (
                  <>
                    <b>{duration(stats.totalSleep)}</b> asleep · {duration(stats.timeInBed)} in bed ·{" "}
                    {percent(stats.efficiency)}
                  </>
                ) : (
                  "No diary entry"
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
