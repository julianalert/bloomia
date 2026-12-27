// "A page for your partner": lays out the written passages (lib/partnerContent.ts) that
// match what she picked in the assessment. Nothing is generated: the same answers always
// give the same page. One printable page of HTML, with its own styles.

import { PARTNER } from "@/lib/partnerContent";
import type { IntakeData } from "@/types/intake";

/** Most blocks a page carries: enough to be recognised, short enough to be read */
const MAX_BLOCKS = 5;

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Her hardest symptom first, then the others in the order she picked them */
export function partnerBlocks(intake: IntakeData): string[] {
  const picked = (intake.symptoms ?? []).filter((s) => s in PARTNER.symptoms);
  const worst = intake.worst_symptom && picked.includes(intake.worst_symptom) ? [intake.worst_symptom] : [];
  return Array.from(new Set([...worst, ...picked])).slice(0, MAX_BLOCKS);
}

export function renderPartnerPage(intake: IntakeData, firstName: string): string {
  const name = escapeHtml(firstName.trim() || "She");
  const say = (text: string) => escapeHtml(text).replace(/\{name\}/g, name);
  const list = (items: string[]) => items.map((item) => `<li>${say(item)}</li>`).join("\n          ");

  const blocks = partnerBlocks(intake)
    .map((key) => {
      const block = PARTNER.symptoms[key];
      return `
      <section class="block">
        <h3>${say(block.heading)}</h3>
        <p>${say(block.whatIsHappening)}</p>
        <div class="cols">
          <div><h4>What helps</h4><ul>
          ${list(block.helps)}
          </ul></div>
          <div class="avoid"><h4>What to skip</h4><ul>
          ${list(block.avoid)}
          </ul></div>
        </div>
      </section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>For the person who lives with ${name} — Bloomia</title>
<style>
  @font-face{font-family:DM;src:url('/type/body.woff2') format('woff2');font-weight:100 1000;font-display:swap}
  @font-face{font-family:News;src:url('/type/editorial.woff2') format('woff2');font-weight:200 800;font-display:swap}
  *{box-sizing:border-box}
  body{margin:0;background:#f8eeeb;color:#371b2a;font:16px/1.6 DM,Arial,sans-serif;-webkit-font-smoothing:antialiased}
  .bar{max-width:760px;margin:0 auto;padding:18px 20px 0;display:flex;justify-content:space-between;align-items:center;gap:12px}
  .bar a{color:#86163f;font-weight:600;font-size:.93rem}
  .bar button{font:inherit;font-weight:600;font-size:.93rem;color:#fff;background:#a51947;border:0;border-radius:80px;padding:10px 20px;cursor:pointer}
  .page{max-width:760px;margin:18px auto 48px;background:#fffcf8;border-radius:14px;padding:44px 48px;box-shadow:0 10px 40px #5821410f}
  .brand{font:550 1.7rem/1 News,Georgia,serif;letter-spacing:-.05em;color:#571830}
  .kicker{margin-top:26px;font-size:.74rem;text-transform:uppercase;letter-spacing:.13em;font-weight:720;color:#a51947}
  h1{font:460 2.3rem/1.08 News,Georgia,serif;letter-spacing:-.04em;margin:10px 0 18px}
  h2{font:460 1.5rem/1.15 News,Georgia,serif;letter-spacing:-.025em;margin:34px 0 12px}
  h3{font:600 1.08rem/1.3 DM,Arial,sans-serif;margin:0 0 6px}
  h4{font-size:.72rem;text-transform:uppercase;letter-spacing:.12em;font-weight:720;color:#35684e;margin:0 0 6px}
  .avoid h4{color:#a04618}
  p{margin:0 0 12px;color:#594450}
  ul{margin:0;padding-left:18px;color:#594450}
  li{margin-bottom:6px}
  .block{padding:18px 0;border-top:1px solid #eadbdc;break-inside:avoid}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:10px}
  .plain{list-style:none;padding:0}
  .plain li{padding:10px 0;border-top:1px solid #eadbdc}
  .plain li:first-child{border-top:0}
  .help{margin-top:26px;padding:16px 18px;border-radius:12px;background:#f8e5e7;color:#7e2944;font-size:.94rem}
  .closing{margin-top:24px;font:italic 400 1.15rem/1.5 News,Georgia,serif;color:#571830}
  .foot{margin-top:28px;padding-top:16px;border-top:1px solid #eadbdc;font-size:.8rem;color:#735563}
  @media(max-width:640px){.page{padding:28px 22px;margin:14px 12px 36px}h1{font-size:1.85rem}.cols{grid-template-columns:1fr;gap:14px}}
  @media print{body{background:#fff}.bar{display:none}.page{box-shadow:none;margin:0;padding:0;max-width:none}}
</style>
</head>
<body>
  <div class="bar">
    <a href="./">← Back to your extras</a>
    <button type="button" onclick="window.print()">Print or save as PDF</button>
  </div>
  <main class="page">
    <div class="brand">bloomia</div>
    <div class="kicker">A page for the person who lives with her</div>
    <h1>What ${name} wants you to know.</h1>
    ${PARTNER.opening.map((text) => `<p>${say(text)}</p>`).join("\n    ")}

    <h2>What you may have been seeing</h2>
    ${blocks}

    <h2>What this is not</h2>
    <ul class="plain">
      ${list(PARTNER.notThis)}
    </ul>

    <h2>What helps, whatever the day is like</h2>
    <ul>
      ${list(PARTNER.alwaysHelps)}
    </ul>

    <h2>How to talk about it</h2>
    ${PARTNER.talking.map((text) => `<p>${say(text)}</p>`).join("\n    ")}

    <div class="help"><strong>When to get help.</strong> ${say(PARTNER.whenToGetHelp)}</div>

    <p class="closing">${say(PARTNER.closing)}</p>

    <div class="foot">Bloomia provides evidence-informed lifestyle and wellness guidance. This page is put together from what ${name} told us and is not a diagnosis or medical advice.</div>
  </main>
</body>
</html>`;
}
