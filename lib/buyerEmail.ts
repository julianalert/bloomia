// One plain, branded email to a buyer: a heading, a few paragraphs, one button.
// Used when something she bought is ready (an add-on, the sleep program, a new session).
// The Protocol's own delivery email is lib/deliverProtocol.ts.

import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_ADDRESS = "Bloomia <hello@getbloomia.com>";
const SANS = "'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif";
const SERIF = "Newsreader,Georgia,'Times New Roman',serif";

export const escapeEmail = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface BuyerEmail {
  to: string;
  subject: string;
  name?: string;
  heading: string;
  /** Plain text: escaped before sending */
  paragraphs: string[];
  button: { label: string; url: string };
  /** Small print under the button, e.g. an unsubscribe line (may contain links: sent as written) */
  footnoteHtml?: string;
  headers?: Record<string, string>;
}

export function buyerEmailHtml(email: BuyerEmail): string {
  const greeting = email.name ? `Hi ${escapeEmail(email.name)},` : "Hi there,";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0; padding:0; background:#f8eeeb;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8eeeb; padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; background:#fffcf8; border:1px solid #eadbdc; border-radius:16px; overflow:hidden;">
        <tr><td style="background:#42142a; padding:28px 32px;">
          <div style="font-family:${SERIF}; font-size:28px; font-weight:500; line-height:1; color:#fff5ed; letter-spacing:-0.045em;">bloomia</div>
        </td></tr>
        <tr><td style="padding:36px 32px;">
          <p style="margin:0 0 16px; font-family:${SANS}; font-size:16px; color:#371b2a;">${greeting}</p>
          <h1 style="margin:0 0 16px; font-family:${SERIF}; font-size:28px; font-weight:400; line-height:1.15; letter-spacing:-0.025em; color:#371b2a;">${escapeEmail(email.heading)}</h1>
          ${email.paragraphs
            .map(
              (text) =>
                `<p style="margin:0 0 16px; font-family:${SANS}; font-size:15px; line-height:1.7; color:#594450;">${escapeEmail(text)}</p>`
            )
            .join("\n          ")}
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px 0 28px;">
            <tr><td style="border-radius:80px; background:#a51947;">
              <a href="${email.button.url}" style="display:inline-block; padding:16px 40px; font-family:${SANS}; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:80px;">${escapeEmail(email.button.label)} →</a>
            </td></tr>
          </table>
          <p style="margin:0; font-family:${SANS}; font-size:12px; line-height:1.6; color:#735563;">
            Keep this link private: anyone with it can open your pages. Bloomia provides evidence-informed lifestyle and wellness guidance and is not a substitute for medical advice.${
              email.footnoteHtml ? `<br/>${email.footnoteHtml}` : ""
            }
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendBuyerEmail(email: BuyerEmail): Promise<void> {
  const { error } = await resend.emails.send({
    from: FROM_ADDRESS,
    to: email.to,
    subject: email.subject,
    html: buyerEmailHtml(email),
    headers: email.headers,
  });
  if (error) throw new Error(`buyer email not sent: ${error.message}`);
}
