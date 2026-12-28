// One session of the sleep program. Guarded the same way as the cards on the program home
// (app/program/access.ts): it must be part of what she bought, open by the calendar, and,
// past session 1, the safety questions must be answered.
//
// Sections marked for one track are shown only to that track: "window" to women doing the
// sleep-window part, "no_window" to women the safety questions ruled out of it. Until the
// questions are answered she sees neither.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { orderByToken } from "@/lib/extras";
import { PROGRAMS, dollars } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";
import { sectionsFor, sessionAccess, sessionsInOrder, trackOf } from "../../../access";
import { LocalDate } from "../../../LocalDate";
import { NoProgram, Paragraphs, ProgramShell, Signpost } from "../../../shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your sleep program | Bloomia",
  robots: { index: false, follow: false },
};

export default async function SessionPage({ params }: { params: { token: string; n: string } }) {
  const { token } = params;
  const order = await orderByToken(token);
  if (!order) notFound();
  const { extras } = order;
  if (extras.program !== "full" && extras.program !== "starter") return <NoProgram token={token} />;

  const sessions = sessionsInOrder();
  const session = /^\d{1,2}$/.test(params.n) ? sessions.find((s) => s.number === Number(params.n)) : undefined;
  if (!session) notFound();

  const now = Date.now();
  const home = `/program/${token}`;
  const extrasPage = `/extras/${token}`;
  const access = sessionAccess(session, extras, now);

  if (access.state === "locked_purchase") {
    return (
      <Signpost
        title={`Session ${session.number} is not in your first two weeks`}
        href={extrasPage}
        action={`Add the rest for ${dollars(PROGRAMS.rest.cents)}`}
      >
        <p>
          You have the first two weeks of the program. The remaining sessions can be added from your extras page.
        </p>
        <p>
          <Link href={home}>Back to your program</Link>
        </p>
      </Signpost>
    );
  }
  if (access.state === "locked_date") {
    return (
      <Signpost title={`Session ${session.number} is not open yet`} href={home} action="Back to your program">
        <p>
          {access.opensAt ? (
            <>
              It opens on <LocalDate iso={access.opensAt} />.
            </>
          ) : (
            "It opens later in your program."
          )}{" "}
          The sessions are spaced out so there is time to practice each one before the next.
        </p>
      </Signpost>
    );
  }
  if (access.state === "needs_screen") {
    return (
      <Signpost title="A few questions first" href={home} action="Answer the questions">
        <p>
          Before session {session.number}, there are a few short safety questions to answer on your program page. They
          decide which version of the program is right for you.
        </p>
      </Signpost>
    );
  }

  const track = trackOf(extras);
  const sections = sectionsFor(session, track);
  const index = sessions.indexOf(session);
  const previous = sessions[index - 1];
  const next = sessions[index + 1];
  const nextAccess = next ? sessionAccess(next, extras, now) : null;

  return (
    <ProgramShell>
      <Link className="prog-back" href={home}>
        <Icon name="back" /> Your program
      </Link>

      <article className="panel session">
        <header className="session-head">
          <div className="eyebrow">
            Session {session.number} of {sessions.length} · {session.minutes} min read
          </div>
          <h1>{session.title}</h1>
          <Paragraphs text={session.intro} className="session-intro" />
        </header>

        {sections.map((section, i) => (
          <section key={i} className="session-section">
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, j) => (
              <p key={j}>{paragraph}</p>
            ))}
            {section.steps && section.steps.length > 0 && (
              <ol className="session-steps">
                {section.steps.map((step, j) => (
                  <li key={j}>
                    <span className="step-n" aria-hidden="true">
                      {j + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}

        <section className="session-practice">
          <div className="eyebrow">Until the next session</div>
          <h2>{session.practice.title}</h2>
          <ul className="practice-list">
            {session.practice.items.map((item, i) => (
              <li key={i}>
                <span className="practice-box" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {track === "unanswered" && (
          <p className="notice session-screen-note">
            Before session 2, there are a few short safety questions to answer on{" "}
            <Link href={home}>your program page</Link>.
          </p>
        )}

        <p className="safety">{PROGRAM.disclaimer}</p>
      </article>

      <nav className="session-nav" aria-label="Sessions">
        {previous ? (
          <Link className="ghost" href={`${home}/session/${previous.number}`}>
            <Icon name="back" /> Session {previous.number}
          </Link>
        ) : (
          <span />
        )}
        {next && nextAccess?.state === "open" && (
          <Link className="main" href={`${home}/session/${next.number}`}>
            Session {next.number} <Icon name="arrow" />
          </Link>
        )}
        {next && nextAccess?.state === "locked_date" && (
          <span className="session-next-note">
            <Icon name="lock" /> Session {next.number} opens{" "}
            {nextAccess.opensAt ? (
              <>
                on <LocalDate iso={nextAccess.opensAt} />
              </>
            ) : (
              "later"
            )}
          </span>
        )}
        {next && nextAccess?.state === "needs_screen" && (
          <Link className="ghost" href={home}>
            Answer the safety questions to open session {next.number} <Icon name="arrow" />
          </Link>
        )}
        {next && nextAccess?.state === "locked_purchase" && (
          <Link className="ghost" href={extrasPage}>
            Add the rest of the program <Icon name="arrow" />
          </Link>
        )}
      </nav>

      <Link className="prog-back end" href={home}>
        <Icon name="back" /> Back to your program
      </Link>
    </ProgramShell>
  );
}
