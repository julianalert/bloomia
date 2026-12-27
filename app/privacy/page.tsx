import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import "./privacy.css";

// What this page says must stay true to the code: the assessment (lib/quiz.ts), our own
// funnel tracking (lib/track.ts), Meta's tag (lib/meta-pixel.ts), the Protocol's writing
// (lib/generateProtocol.ts) and the emails (app/api/abandoned-cart, lib/deliverProtocol.ts).
// Change one, change the other.

export const metadata: Metadata = {
  title: "Privacy policy — Bloomia",
  description:
    "What Bloomia collects to write your Protocol, who helps us process it, what our advertising tag tells Meta, and how to have your data deleted.",
};

const CONTACT = "hello@getbloomia.com";
const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="flow legal">
        <article className="panel prose">
          <h1>Privacy policy</h1>
          <p className="muted">Last updated: December 27, 2026</p>

          <p>
            Bloomia writes a personalized menopause management Protocol from the answers you give in our
            assessment. Those answers are about your health, so this page says plainly what we collect, who
            sees it and how to have it deleted. Questions: <Mail />.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Your assessment answers:</strong> your symptoms and the one that disrupts you most, your
              stage, how long you have had symptoms, whether you use hormone therapy, the health conditions
              you tick, your sleep, how you eat, how active you are, what you want most, and your age. They
              are saved as you go, from your first answer.
            </li>
            <li>
              <strong>Your first name and your email address,</strong> asked at the end of the assessment.
            </li>
            <li>
              <strong>Your order:</strong> whether it was paid, when, and Stripe&rsquo;s reference for the
              payment. We never see or store your card number.
            </li>
            <li>
              <strong>Your Protocol,</strong> once it is written.
            </li>
            <li>
              <strong>How the assessment is used:</strong> which screens were seen and completed, the options
              chosen on each one (never anything you type), whether you are on a phone, and where your visit
              came from (the site that sent you, or the ad or email link you followed). This is tied to a
              random number kept in your browser, not to your name.
            </li>
          </ul>

          <h2>What we use it for</h2>
          <ul>
            <li>To write your Protocol and send it to you.</li>
            <li>To take your payment and answer you if you write to us.</li>
            <li>
              To email you about your assessment if you complete it without ordering: a short series of
              emails that refer to the answers you gave. Every one has an unsubscribe link, and one click
              stops them.
            </li>
            <li>To see where people leave the assessment, so we can make it better.</li>
            <li>To know which of our ads lead to an order.</li>
          </ul>
          <p>We do not sell your answers, and we do not give them to advertisers.</p>

          <h2>Who helps us process it</h2>
          <ul>
            <li>
              <strong>Supabase</strong> stores our database: your answers, your name and email, your order and
              your Protocol.
            </li>
            <li>
              <strong>Anthropic</strong> provides the AI model that drafts your Protocol. It receives your
              answers, your first name and your age. It does not receive your email address.
            </li>
            <li>
              <strong>Stripe</strong> takes the payment on its own page. It receives your email address and
              your payment details.
            </li>
            <li>
              <strong>Resend</strong> sends our emails. It receives your email address, your first name and
              the content of each email.
            </li>
            <li>
              <strong>Vercel</strong> hosts the site and, like any host, sees technical details such as your
              IP address.
            </li>
            <li>
              <strong>Simple Analytics</strong> counts visits and steps of the assessment without cookies and
              without identifying you.
            </li>
            <li>
              <strong>Meta</strong> measures our Facebook and Instagram ads. See the next section.
            </li>
          </ul>
          <p>
            Some of these companies are based in the United States, so your data may be processed there.
          </p>

          <h2>Our Facebook and Instagram ads</h2>
          <p>
            We advertise on Facebook and Instagram, which belong to Meta. Meta&rsquo;s tag is on our home
            page, our assessment, our order page and our confirmation page. It sets cookies that remember you
            came from one of our ads, and it tells Meta four things: that a page was seen, that an assessment
            was completed, that the pay button was pressed, and that an order was paid, with its amount and a
            reference that does not name you. Meta also receives technical details such as your IP address
            and your browser.
          </p>
          <p>
            We never send Meta your answers, your symptoms, your name or your email address. But these pages
            are about menopause, so Meta can tell that you visited a site on that subject.
          </p>
          <p>
            The tag is not loaded at all when your device is set to a European time zone. Elsewhere you can
            block it in your browser&rsquo;s settings, and the site works the same.
          </p>

          <h2>What stays in your browser</h2>
          <ul>
            <li>Your progress in the assessment, so you can pick up where you left off.</li>
            <li>The random number and the source of your visit described above.</li>
            <li>Meta&rsquo;s cookies, where its tag is loaded.</li>
          </ul>
          <p>We set no other advertising or analytics cookies.</p>

          <h2>Your Protocol&rsquo;s link</h2>
          <p>
            Your Protocol is on a private page whose address we email to you. Anyone who has that address can
            read it, so keep it to yourself.
          </p>

          <h2>How long we keep it</h2>
          <p>
            We keep your answers and your Protocol so that your link keeps working, until you ask us to
            delete them.
          </p>

          <h2>Your choices</h2>
          <p>
            Write to <Mail /> from the address you gave us, and we will send you a copy of what we hold about
            you, correct it, or delete it: your answers, your Protocol, your name and your email. Stripe keeps
            payment records for as long as the law requires.
          </p>

          <h2>Not medical advice</h2>
          <p>
            Bloomia provides lifestyle and wellness guidance for adults. It is not a medical service, and your
            answers are not a medical record.
          </p>

          <h2>Changes</h2>
          <p>If what we do with your data changes, this page changes first, with a new date at the top.</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
