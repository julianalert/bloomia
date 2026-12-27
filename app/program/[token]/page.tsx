// The home of The 8-Week Sleep Program, behind a buyer's private link: where she is, the
// safety questions before anything else, this morning's diary and her current plan, her
// last seven nights, and the six sessions.
//
// Read on every visit (nothing cached): sessions open by the calendar, and her diary
// changes daily. The parts that depend on her local date are drawn in the browser
// (Today.tsx); the server only knows how many days have passed since she bought.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { orderByToken } from "@/lib/extras";
import { PROGRAMS, dollars } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";
import {
  PROGRAM_WEEKS,
  daysSince,
  planAccess,
  sessionAccess,
  sessionsInOrder,
  trackOf,
  weekOf,
} from "../access";
import { LocalDate } from "../LocalDate";
import { NoProgram, Paragraphs, ProgramShell } from "../shell";
import { ScreenForm } from "./ScreenForm";
import { Today } from "./Today";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your sleep program — Bloomia",
  robots: { index: false, follow: false },
};

export default async function ProgramHome({ params }: { params: { token: string } }) {
  const { token } = params;
  const order = await orderByToken(token);
  if (!order) notFound();
  const { extras } = order;
  if (extras.program !== "full" && extras.program !== "starter") return <NoProgram token={token} />;

  const now = Date.now();
  const day = daysSince(extras.program_started_at, now);
  const track = trackOf(extras);
  const plan = planAccess(extras, now);
  const sessions = sessionsInOrder().map((session) => ({ session, ...sessionAccess(session, extras, now) }));
  const firstName = order.name.trim().split(/\s+/)[0] ?? "";
  const home = `/program/${token}`;
  const extrasPage = `/extras/${token}`;

  return (
    <ProgramShell>
      {/* 1. WHERE SHE IS */}
      <header className="prog-hero">
        <div className="eyebrow">{PROGRAMS.full.name}</div>
        <h1>{firstName ? `Good to see you, ${firstName}.` : "Good to see you."}</h1>
        <p className="prog-week">
          <span>
            Week {weekOf(day)} of {PROGRAM_WEEKS}
          </span>
          {extras.program === "starter" && <span className="quiet">Your first two weeks</span>}
        </p>
      </header>

      {/* 2. THE SAFETY QUESTIONS, THEN WHAT THEY MEAN FOR HER */}
      {track === "unanswered" && (
        <section className="panel prog-panel prog-screen">
          <div className="eyebrow">Before you start</div>
          <h2>A few questions first</h2>
          <Paragraphs text={PROGRAM.screenIntro} className="prog-lead" />
          <ScreenForm token={token} questions={PROGRAM.screen} />
          <p className="small screen-meanwhile">
            You can read <Link href={`${home}/session/1`}>session 1</Link> in the meantime. The rest opens once you have
            answered.
          </p>
        </section>
      )}
      {track === "no_window" && (
        <section className="panel prog-panel prog-calm">
          <div className="eyebrow">From your answers</div>
          <Paragraphs text={PROGRAM.screenedOutNote} />
        </section>
      )}

      {/* 3 AND 4. TODAY, AND HER LAST SEVEN NIGHTS */}
      {track !== "unanswered" && (
        <Today
          token={token}
          diary={extras.diary ?? {}}
          riseTime={extras.rise_time}
          startedAt={extras.program_started_at}
          track={track}
          planOpen={plan.state === "open"}
          planOpensAt={plan.opensAt}
        />
      )}

      {/* 5. THE SESSIONS */}
      <section className="prog-sessions">
        <h2>Your sessions</h2>
        <ol className="session-list">
          {sessions.map(({ session, state, opensAt }) => {
            const inside = (
              <>
                <span className="session-num">
                  {state === "open" ? session.number : <Icon name="lock" strokeWidth={1.8} />}
                </span>
                <span className="session-body">
                  <span className="session-meta">
                    Session {session.number} · Week {Math.floor(session.unlockDay / 7) + 1} · {session.minutes} min read
                  </span>
                  <span className="session-title">{session.title}</span>
                  <span className="session-status">
                    {state === "open" && (
                      <>
                        Read this session <Icon name="arrow" />
                      </>
                    )}
                    {state === "needs_screen" && "Opens once you have answered the questions above"}
                    {state === "locked_date" && (opensAt ? <>Opens on <LocalDate iso={opensAt} /></> : "Opens later in your program")}
                    {state === "locked_purchase" && (
                      <>
                        Not in your first two weeks. Add the rest of the program for {dollars(PROGRAMS.rest.cents)}{" "}
                        <Icon name="arrow" />
                      </>
                    )}
                  </span>
                </span>
              </>
            );
            return (
              <li key={session.number}>
                {state === "open" ? (
                  <Link className="panel session-card open" href={`${home}/session/${session.number}`}>
                    {inside}
                  </Link>
                ) : state === "locked_purchase" ? (
                  <Link className="panel session-card locked buy" href={extrasPage}>
                    {inside}
                  </Link>
                ) : (
                  <div className="panel session-card locked">{inside}</div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <p className="prog-foot">{PROGRAM.disclaimer}</p>
    </ProgramShell>
  );
}
