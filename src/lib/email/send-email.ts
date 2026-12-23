import { createTransport } from "nodemailer";

export type Email = { subject: string; text: string };

const smtpUrl = process.env.SMTP_URL;
const from = process.env.EMAIL_FROM;

if (!smtpUrl || !from) {
  throw new Error(
    "SMTP_URL or EMAIL_FROM is not set. Copy the lines from .env.example to .env.",
  );
}

const transport = createTransport(smtpUrl);

/** Sends an email. A failure is logged, not thrown. */
export async function sendEmail(to: string, email: Email): Promise<void> {
  try {
    await transport.sendMail({ from, to, ...email });
  } catch (error) {
    // Log only the reason: the email holds a link that gives access.
    const reason = error instanceof Error ? error.message : "unknown error";
    console.error(`Could not send the email "${email.subject}": ${reason}`);
  }
}
