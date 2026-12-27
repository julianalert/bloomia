// The frame every sleep program page sits in, and the small pages shown when a link cannot
// open what it points at.

import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import "./program.css";

export function ProgramShell({ children }: { children: ReactNode }) {
  return (
    <>
      <FunnelHeader>
        <span className="prog-mark">
          <Icon name="sleep" /> Sleep program
        </span>
      </FunnelHeader>
      <main className="flow program">
        <div className="prog-wrap">{children}</div>
      </main>
    </>
  );
}

/** Text from the program content, one paragraph for each blank-line-separated block */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block, i) => (
          <p key={i} className={className}>
            {block}
          </p>
        ))}
    </>
  );
}

/** A short page with one way forward */
export function Signpost({
  title,
  children,
  href,
  action,
}: {
  title: string;
  children: ReactNode;
  href: string;
  action: string;
}) {
  return (
    <ProgramShell>
      <section className="panel prog-panel prog-signpost">
        <span className="stamp c0">
          <Icon name="lock" strokeWidth={1.6} />
        </span>
        <h1>{title}</h1>
        <div className="prog-signpost-text">{children}</div>
        <Link className="main" href={href}>
          {action} <Icon name="arrow" />
        </Link>
      </section>
    </ProgramShell>
  );
}

/** The link belongs to an order that did not buy the sleep program */
export function NoProgram({ token }: { token: string }) {
  return (
    <Signpost title="This link has no sleep program" href={`/extras/${token}`} action="See what you can add">
      <p>The 8-Week Sleep Program is not part of this order. You can add it from your extras page.</p>
    </Signpost>
  );
}
