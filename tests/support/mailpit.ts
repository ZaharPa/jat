// Mailpit is the local mail server from compose.yaml. Tests always use it, even
// if .env points the app at a real email service.
export const TEST_EMAIL_SETTINGS = {
  SMTP_URL: "smtp://localhost:1025",
  EMAIL_FROM: "JAT <no-reply@jat.localhost>",
};

const API = "http://localhost:8025/api/v1";
const WAIT_MS = 5_000;

type Message = { ID: string; Subject: string };

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);
  if (!response.ok) throw new Error(`Mailpit answered ${response.status}.`);
  return response.json();
}

/** Returns the subjects of all emails sent to an address, newest first. */
export async function getSubjects(to: string): Promise<string[]> {
  return (await findMessages(to)).map((message) => message.Subject);
}

async function findMessages(to: string): Promise<Message[]> {
  const query = encodeURIComponent(`to:"${to}"`);
  const { messages } = await getJson<{ messages: Message[] }>(
    `/search?query=${query}`,
  );
  return messages;
}

/**
 * Waits until an address has received `count` emails, because the app does not
 * wait for sending, and returns the text of the newest.
 */
export async function waitForEmail(to: string, count = 1): Promise<string> {
  const deadline = Date.now() + WAIT_MS;

  while (Date.now() < deadline) {
    const messages = await findMessages(to);
    if (messages.length >= count) {
      const { Text } = await getJson<{ Text: string }>(
        `/message/${messages[0].ID}`,
      );
      return Text;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(`${to} did not receive ${count} email(s) in time.`);
}

/** Returns the first link in an email's text. */
export function getLink(text: string): string {
  const link = text.match(/https?:\/\/\S+/)?.[0];
  if (!link) throw new Error("The email has no link.");
  return link;
}
