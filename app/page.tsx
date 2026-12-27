/* eslint-disable @next/next/no-img-element */
import { Icon, Stamp } from "@/components/icons";
import { Bloom, Drawing } from "@/components/illustrations";
import { SiteFooter, SiteHeader } from "@/components/site";
import "./home.css";

// Each figure is from a published source, named under the row (checked 2026-12-27):
// the first two are shares of posts and of clinic notes, not of women.
const stats: [string, string][] = [
  ["77%", "Of top posts in a menopause forum are about how women feel"],
  ["26%", "Of doctors’ menopause notes mention it"],
  ["42%", "Of US women aged 40–44 aren’t sure what stage they’re in"],
];

// How she feels first, then what a clinic would list
const symptoms: [string, boolean][] = [
  ["Not feeling like yourself", true],
  ["Irritability you can’t explain", true],
  ["Anxiety out of nowhere", true],
  ["Forgetting words mid-sentence", true],
  ["Low mood for no reason", false],
  ["Brain fog at work", false],
  ["Exhausted by noon", false],
  ["Waking at 3am", true],
  ["Palpitations that frighten you", false],
  ["Lost interest in intimacy", false],
  ["Night sweats", false],
  ["Hot flashes", false],
  ["Belly weight that won’t shift", false],
  ["Aching joints", false],
];

const costs: { scene: number; title: string; text: string }[] = [
  {
    scene: 2,
    title: "Your work",
    text: "Brain fog, concentration lapses, and exhaustion from broken sleep are silently eroding your performance. Women report losing hours of productive work every day during peak menopause years.",
  },
  {
    scene: 3,
    title: "Your relationships",
    text: "Mood swings that you can’t explain. Irritability at people who don’t deserve it. Distance from your partner. The people closest to you are feeling the fallout of a hormonal shift no one prepared you for.",
  },
  {
    scene: 5,
    title: "Your sense of self",
    text: "The weight you can’t shift. The hair that’s thinning. The face that looks tired even after a full night. It’s not vanity — it’s a signal that your body needs a different kind of support now.",
  },
  {
    scene: 4,
    title: "Your health trajectory",
    text: "Estrogen’s drop accelerates bone density loss, raises cardiovascular risk, and shifts insulin sensitivity. The decisions you make in perimenopause shape the next 30 years. Generic advice doesn’t account for that.",
  },
];

const inside: { icon: string; title: string; text: string; tag: string }[] = [
  {
    icon: "body",
    title: "What’s happening in your body",
    text: "The specific hormonal mechanisms behind your symptom cluster — explained clearly, without overwhelm.",
    tag: "Personalised",
  },
  {
    icon: "nutrition",
    title: "Nutrition Protocol",
    text: "Foods, meal timing, and the one dietary shift most likely to reduce your top symptoms within 2 weeks.",
    tag: "Action plan",
  },
  {
    icon: "sleep",
    title: "Sleep Rescue Plan",
    text: "A step-by-step evening and waking protocol designed for hormonal sleep disruption — not generic insomnia.",
    tag: "Personalised",
  },
  {
    icon: "movement",
    title: "Movement Strategy",
    text: "What to do, what to reduce, and how to exercise with your hormones — not against them.",
    tag: "6-week plan",
  },
  {
    icon: "supplements",
    title: "Supplement Evidence Guide",
    text: "What the research supports for menopause symptoms, what it doesn’t, and what to check with your pharmacist first.",
    tag: "Evidence-graded",
  },
  {
    icon: "brief",
    title: "Your Doctor’s Brief",
    text: "A print-ready summary of your symptoms, questions to ask, and treatments to request — so you leave no appointment empty-handed.",
    tag: "Print-ready",
  },
];

const steps: [string, string][] = [
  [
    "Answer a short assessment",
    "Tell us about your symptoms, sleep, nutrition, lifestyle, and goals. Takes about 2 minutes. No medical jargon, no pressure.",
  ],
  [
    "Your Protocol is built",
    "Your answers shape your Protocol — your symptoms, health context, and goals brought together into one coherent plan.",
  ],
  [
    "Ready in minutes",
    "Your Protocol opens on screen as soon as it’s built — usually within a few minutes of payment — and the link lands in your inbox. Print it, save it, take it to your doctor. It’s yours.",
  ],
];

const faq: [string, string][] = [
  [
    "Is this medical advice?",
    "No — and we’re upfront about that. Bloomia provides evidence-based lifestyle and wellness guidance grounded in published research. It is not a diagnosis or prescription. The Doctor’s Brief section is specifically designed to help you have a better conversation with your healthcare provider.",
  ],
  [
    "Is my Protocol written by AI?",
    "Partly, and we’d rather say so. The passages that speak to your own situation are drafted by an AI model from your assessment answers, inside a structure and safety rules we wrote. No doctor reviews it before it reaches you — which is why it is lifestyle guidance, not medical advice, and why it comes with a brief to take to your own doctor. The supplement guide is not written by AI: it is the same for every woman and contains no doses.",
  ],
  [
    "I’m already on HRT — is this still useful?",
    "Absolutely. HRT addresses hormonal symptoms — but it doesn’t tell you how to eat, move, and sleep in a way that works with your hormonal environment. Many women on HRT still struggle with weight, sleep, and energy. Your Protocol is calibrated around your HRT status.",
  ],
  [
    "What happens to my answers?",
    "Your intake responses are used solely to generate your Protocol. They are never sold, shared, or used for marketing. Your health information is private — full stop.",
  ],
  [
    "How is this different from a generic menopause guide?",
    "A generic guide gives the same advice to every woman. Your Protocol is generated from your specific answers — your symptoms, their severity, your diet, your sleep patterns, your goals, and your health context. The result is a document that reads like it was written for you — because it was.",
  ],
  [
    "What if I’m not happy with it?",
    "If your Protocol doesn’t feel genuinely personalised and useful, email us within 30 days for a full refund. No questions asked. We’re confident enough in what we’ve built to stand behind it completely.",
  ],
];

const includes = [
  "20+ page personalised PDF protocol",
  "Your hormonal mechanics explained clearly",
  "Nutrition plan mapped to your symptoms",
  "Sleep rescue protocol for your disruption type",
  "Movement strategy for your hormonal stage",
  "Supplement evidence guide: what’s worth it, what isn’t",
  "Doctor’s brief — print and take to your appointment",
  "Ready in minutes — on screen and in your inbox",
  "30-day money-back guarantee",
];

const bars = [72, 88, 64, 56, 80, 44, 36, 28, 60, 48, 70, 32];

function Flourish() {
  return (
    <svg aria-hidden="true" viewBox="0 0 174 15" fill="none">
      <path fill="currentColor" d="M1 14C50-3 123-3 173 7C177 8 169 10 151 8C93 3 35 9 2 15Z" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="bloom-home">
        <section className="hero">
          <div className="portrait">
            <img src="/bloomia.webp" width="1536" height="1024" alt="A woman smiling in the morning light" />
          </div>
          <Bloom />
          <div className="frame herobox">
            <div className="herocopy">
              <div className="eyebrow">
                <img alt="" src="/favicon.svg" width="23" height="23" />
                It’s not just you
              </div>
              <h1>
                You don’t feel like
                <br />
                yourself anymore.
                <br />
                <em>
                  There’s a{" "}
                  <span className="flourish">
                    reason.
                    <Flourish />
                  </span>
                </em>
              </h1>
              <p>
                The short fuse. The fog. The 3am wake-ups. <strong>It may be perimenopause</strong>, which can begin
                years before your periods stop, and many women are never told. Get a plan built around what you’re
                living with, ready in minutes.
              </p>
              <div className="actions">
                <a className="main" href="/assessment">
                  Take the free check <Icon name="arrow" />
                </a>
                <a className="subaction" href="#inside">
                  See what’s inside
                </a>
              </div>
              <div className="trust">
                <Icon name="lock" />
                Free <span>·</span> 2 minutes <span>·</span> Your plan is $27 if you want it
              </div>
            </div>
            <a href="#inside" className="floating tint-0" aria-label="See what’s inside your Protocol">
              <div className="dayhead">
                <Drawing i={0} />
                <div>
                  <span>20+ page Protocol</span>
                  <strong>Built around your symptoms</strong>
                </div>
              </div>
              <div className="mini-track">
                {Array.from({ length: 6 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
            </a>
          </div>
        </section>

        <section className="frame stats" aria-label="What women say, in numbers">
          {stats.map(([value, label]) => (
            <div key={value}>
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
          <p className="stats-source">
            Sources: JAMA Network Open, 2026 (577 forum posts and 646 clinic notes); The Menopause Society, 2026
            (7,600 US women aged 35 and over).
          </p>
        </section>

        <section className="section frame two problem">
          <div>
            <div className="eyebrow">The problem</div>
            <h2>
              Somewhere along the way, <em>you stopped feeling like you.</em>
            </h2>
            <p>
              You snap at the people you love, then lie awake hating that you did. You lose a word mid-sentence and
              quietly wonder what is happening to your mind. Things that never scared you now do. And when you ask,
              you’re told it’s stress, or your age, or that your tests are normal. You are not weak, and you are not
              imagining it. These can be early signs of perimenopause, and they can arrive long before the first hot
              flash. What nobody has given you is a plan for <i>your</i> situation.
            </p>
            <div className="chips cloud">
              {symptoms.map(([label, intense]) => (
                <span key={label} className={"chip" + (intense ? " on" : "")}>
                  {label}
                </span>
              ))}
            </div>
          </div>
          <figure className="notepage tint-3">
            <div className="noteheader">
              <span className="brand tiny">
                <img alt="" src="/favicon.svg" />
                bloomia
              </span>
              In her words
            </div>
            <blockquote>
              “The brainfog, anger, and anxiety have had a huge impact — it’s terrifying to lose myself that way. I
              thought I should be OK because I was on HRT. The more we talk about this and fight for the correct
              treatment for us personally, the more everyone will ‘get it’. It is a personal ride every woman goes on
              and there isn’t a one-solution fix for all.”
            </blockquote>
            <div className="rule" />
            <figcaption className="eyebrow">Jennifer, 51 · perimenopause community</figcaption>
          </figure>
        </section>

        <div className="tint">
          <section className="section frame cost">
            <div className="lead center">
              <div className="eyebrow">What it’s actually costing you</div>
              <h2>
                This isn’t “just” menopause. <em>It’s your whole life.</em>
              </h2>
              <p>
                Menopause symptoms don’t stay in the bedroom. They follow you to work, into your relationships, into
                the mirror. And the longer they go unmanaged with a plan that’s actually built for you — the higher
                the cost.
              </p>
            </div>
            <div className="cost-grid">
              {costs.map((c, i) => (
                <article key={c.title} className={"tint-" + [2, 3, 0, 4][i]}>
                  <Drawing i={c.scene} />
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </div>
                </article>
              ))}
            </div>
            <div className="panel why">
              <h3>
                Why nothing has worked so far — <em>and it’s not your fault</em>
              </h3>
              <ul>
                <li>
                  Generic menopause advice is written for the average woman. But your symptoms are a specific
                  combination that no average addresses.
                </li>
                <li>
                  Your doctor has 10 minutes and limited menopause training. 47% of GPs feel underprepared to advise
                  on menopause management.
                </li>
                <li>
                  The internet gives you conflicting information until you give up. Information overload is one of the
                  top four barriers women report.
                </li>
                <li>
                  Apps track symptoms but don’t tell you what to actually <i>do</i> about them — let alone in what
                  order, or calibrated to your life.
                </li>
                <li>
                  Supplement brands promise results without understanding your full picture — HRT status, health
                  conditions, diet, stress load.
                </li>
              </ul>
            </div>
          </section>
        </div>

        <section className="short frame turning">
          <img alt="" width="44" height="44" src="/favicon.svg" />
          <h2>
            What you need isn’t more information. <em>It’s your protocol.</em>
          </h2>
          <p>
            Not a generic guide. Not a symptom tracker. A <strong>complete, evidence-based action plan</strong> built
            from your specific answers — your symptoms, your stage, your body, your goals. Written as if a specialist
            sat down with you for two hours and designed it just for you.
          </p>
        </section>

        <section className="frame two sample tint-3" id="protocol">
          <div className="samplebg">
            <Bloom />
            <div className="paper docmock">
              <div className="paperhead">
                <span className="brand tiny">
                  <img alt="" src="/favicon.svg" />
                  bloomia
                </span>
                BL-2026-00847
              </div>
              <h3>
                Your Menopause <em>Protocol</em>
              </h3>
              <p className="docname">Prepared for Sarah, 48 — Late perimenopause</p>
              <div className="docbars" aria-hidden="true">
                {bars.map((h, i) => (
                  <i key={i} style={{ height: h + "%" }} />
                ))}
              </div>
              <div className="docpills">
                <span>Late Perimenopause</span>
                <span>2 yr symptoms</span>
                <span>4 focus areas</span>
                <span>6-week plan</span>
              </div>
              <div className="doclines" aria-hidden="true">
                <i className="accent" />
                <i />
                <i className="med" />
                <i />
                <i className="shortline" />
                <i />
                <i className="med" />
              </div>
            </div>
          </div>
          <div>
            <div className="eyebrow">The solution</div>
            <h2>
              Your Personalized Menopause Management <em>Protocol</em>
            </h2>
            <p>
              A 20+ page document, generated specifically from your intake, that tells you exactly what to do — for
              your symptoms, your stage, your life.
            </p>
            <ul className="checklist">
              <li>
                <Icon name="check" />
                <span>
                  Explains <i>what’s actually happening</i> in your body right now — in plain language
                </span>
              </li>
              <li>
                <Icon name="check" />A 6-week nutrition plan built around your diet, restrictions, and symptom triggers
              </li>
              <li>
                <Icon name="check" />A sleep rescue protocol designed for your specific disruption pattern
              </li>
              <li>
                <Icon name="check" />A movement strategy calibrated to your activity level and hormonal state
              </li>
              <li>
                <Icon name="check" />A supplement evidence guide: what’s worth discussing, and what isn’t
              </li>
              <li>
                <Icon name="check" />A doctor’s brief you can print and take to your next appointment
              </li>
            </ul>
            <a className="main" href="/assessment">
              Start my assessment <Icon name="arrow" />
            </a>
          </div>
        </section>

        <section className="section frame interests" id="inside">
          <div className="eyebrow center">What’s inside your Protocol</div>
          <h2>
            Six sections. <em>One clear plan.</em>
          </h2>
          <div className="inside-grid">
            {inside.map((s, i) => (
              <article key={s.title} className={"tint-" + i}>
                <Stamp name={s.icon} tone={i} />
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  <span className="tag">{s.tag}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="process" id="how">
          <Bloom />
          <div className="section frame two">
            <div>
              <div className="eyebrow">How it works</div>
              <h2>
                From your answers to your plan — <em>in minutes</em>
              </h2>
              <a className="main" href="/assessment">
                Start my assessment <Icon name="arrow" />
              </a>
            </div>
            <ol className="steps">
              {steps.map(([title, text], i) => (
                <li key={title}>
                  <span aria-hidden="true">0{i + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="tint">
          <section className="section frame faq" id="faq">
            <div>
              <div className="eyebrow">FAQs</div>
              <h2>
                Common <em>questions.</em>
              </h2>
              <span className="privacy-link">
                <Icon name="lock" size={17} />
                Private &amp; confidential
              </span>
            </div>
            <div>
              {faq.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <section className="section frame" id="pricing">
          <div className="pricing tint-3">
            <Bloom />
            <div className="pricing-copy">
              <div className="eyebrow">One-time · No subscription</div>
              <h2>
                Your Personalized Menopause Management <em>Protocol</em>
              </h2>
              <div className="amount">
                <b className="price">
                  <sup>$</sup>27
                </b>
                <span>One payment. Yours forever.</span>
              </div>
              <a className="main" href="/assessment">
                Start my assessment — $27 <Icon name="arrow" />
              </a>
              <div className="trust">
                <span>
                  <Icon name="lock" /> Stripe secured
                </span>
                <span>
                  <Icon name="shield" /> Private &amp; confidential
                </span>
                <span>
                  <Icon name="check" /> 30-day guarantee
                </span>
              </div>
            </div>
            <div className="paper">
              <div className="paperhead">
                <span className="brand tiny">
                  <img alt="" src="/favicon.svg" />
                  bloomia
                </span>
                What you get
              </div>
              <ul className="checklist">
                {includes.map((t) => (
                  <li key={t}>
                    <Icon name="check" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="short frame">
          <img alt="" width="44" height="44" src="/favicon.svg" />
          <h2>
            You’ve been managing this long enough. <em>It’s time for a plan.</em>
          </h2>
          <p>Two minutes to answer. Ready in minutes. A Protocol built entirely around you — finally.</p>
          <a className="main" href="/assessment">
            Build my Protocol — $27 <Icon name="arrow" />
          </a>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
