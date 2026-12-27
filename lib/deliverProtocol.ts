import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_ADDRESS = "Bloomia <hello@getbloomia.com>";

/** What she added to her order at checkout, and the page that holds it */
export interface DeliveredExtras {
  url: string;
  names: string[];
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function emailHtml(name: string, protocolUrl: string, extras?: DeliveredExtras): string {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi there,";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Newsreader:ital,wght@0,400;0,500;1,400&display=swap" rel="stylesheet" /></head>
<body style="margin:0; padding:0; background:#f8eeeb;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8eeeb; padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px; background:#fffcf8; border:1px solid #eadbdc; border-radius:16px; overflow:hidden;">
        <tr><td style="background:#42142a; padding:28px 32px;">
          <div style="font-family:Newsreader,Georgia,'Times New Roman',serif; font-size:28px; font-weight:500; line-height:1; color:#fff5ed; letter-spacing:-0.045em;">bloomia</div>
        </td></tr>
        <tr><td style="padding:36px 32px;">
          <p style="margin:0 0 16px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:16px; color:#371b2a;">${greeting}</p>
          <h1 style="margin:0 0 16px; font-family:Newsreader,Georgia,'Times New Roman',serif; font-size:30px; font-weight:400; line-height:1.15; letter-spacing:-0.025em; color:#371b2a;">Your personalized Menopause Protocol is ready.</h1>
          <p style="margin:0 0 28px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:15px; line-height:1.7; color:#594450;">
            We've built your 20+ page protocol from your assessment — what's happening in your body, your nutrition and sleep plans, a movement strategy, a supplement evidence guide, and a doctor's brief. It's all waiting for you online, ready to read, print, or take to your next appointment.
          </p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
            <tr><td style="border-radius:80px; background:#a51947;">
              <a href="${protocolUrl}" style="display:inline-block; padding:16px 40px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:80px;">View your Protocol →</a>
            </td></tr>
          </table>
${
            extras?.names.length
              ? `<p style="margin:0 0 28px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:15px; line-height:1.7; color:#594450;">
            You also added ${extras.names.join(" and ")}. <a href="${extras.url}" style="color:#a51947; font-weight:600;">Open your extras →</a>
          </p>`
              : ""
          }
          <p style="margin:0 0 8px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:13px; line-height:1.6; color:#735563;">
            Or paste this link into your browser:
          </p>
          <p style="margin:0 0 24px; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:13px; line-height:1.6; word-break:break-all;">
            <a href="${protocolUrl}" style="color:#a51947;">${protocolUrl}</a>
          </p>
          <p style="margin:0; font-family:'DM Sans',-apple-system,'Segoe UI',Arial,sans-serif; font-size:12px; line-height:1.6; color:#735563;">
            Keep this link private — anyone with it can view your protocol. Bloomia provides evidence-informed lifestyle and wellness guidance and is not a substitute for medical advice.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function deliverProtocol(
  protocolUrl: string,
  email: string,
  name: string,
  extras?: DeliveredExtras
): Promise<void> {
  // Resend reports a refused email in its answer; it does not throw
  const { error } = await resend.emails.send({
    from: FROM_ADDRESS,
    to: email,
    subject: name ? `${name}, your Bloomia Protocol is ready` : "Your Bloomia Protocol is ready",
    html: emailHtml(name ?? "", protocolUrl, extras),
  });
  if (error) throw new Error(`delivery email not sent: ${error.message}`);
}
