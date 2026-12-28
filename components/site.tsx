"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";

export function Logo() {
  return (
    <a className="brand" href="/" aria-label="Bloomia home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" width="42" height="42" src="/favicon.svg" />
      bloomia
    </a>
  );
}

const links: [string, string][] = [
  ["/#how", "How it works"],
  ["/#inside", "What’s inside"],
  ["/#faq", "FAQs"],
  ["/blog", "Blog"],
];

/** Landing-page masthead: section links, the main call to action and a mobile menu. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const burger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        burger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const items = links.map(([href, label]) => (
    <a key={href} href={href} onClick={() => setOpen(false)}>
      {label}
    </a>
  ));

  return (
    <header className="masthead" ref={header}>
      <div className="frame nav">
        <Logo />
        <nav aria-label="Main">{items}</nav>
        <div className="navright">
          <a className="access" href="/assessment">
            <span className="full">Find my starting point</span>
            <span className="brief">Start here</span>
          </a>
          <button
            className="burger"
            ref={burger}
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} size={24} />
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="mnav">
          {items}
        </nav>
      )}
    </header>
  );
}

/** Quiet masthead for the assessment, order and confirmation pages. */
export function FunnelHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="masthead">
      <div className="frame nav">
        <Logo />
        {children && <div className="navnote">{children}</div>}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bloom-foot">
      <div className="frame">
        <div className="footrow">
          <div>
            <Logo />
            <p>Your personalized 6-week plan for perimenopause and menopause, built around your symptoms, your body, your life.</p>
          </div>
          <div>
            <b>Explore</b>
            {links.map(([href, label]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </div>
          <div>
            <b>Get started</b>
            <a href="/assessment">Find my starting point</a>
            <a href="/#pricing">Pricing</a>
          </div>
        </div>
        <div className="underfoot">
          <span>
            © 2026 Bloomia · <a href="/privacy">Privacy policy</a>
          </span>
          <span>
            Bloomia provides evidence-informed lifestyle and wellness guidance. It does not constitute medical advice
            and is not a substitute for consultation with a qualified healthcare provider.
          </span>
        </div>
      </div>
    </footer>
  );
}
