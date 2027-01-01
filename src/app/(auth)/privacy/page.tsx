import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_HOURS } from "@/lib/demo/demo-user";

export const metadata: Metadata = { title: "Privacy | JAT" };

// Keep this true: change it when JAT stores something new or sends data to
// another service.
export default function PrivacyPage() {
  return (
    <>
      <h1 className="page-title text-3xl!">Privacy</h1>
      <p>
        JAT is a personal learning project, not a company’s product. This page
        says what it does with your data.
      </p>

      <Part heading="What JAT stores">
        <li>Your name, email and timezone, and your password in a scrambled form.</li>
        <li>
          Everything you add: applications, companies, contacts, interviews,
          notes and reminders. Other users cannot see it. The person who runs
          JAT can reach the database, so do not store secrets here.
        </li>
        <li>
          The IP address and browser you sign in with. IP addresses are also
          counted for a short time, to stop people guessing passwords.
        </li>
        <li>
          One cookie that keeps you signed in. There are no ads and no
          analytics.
        </li>
      </Part>

      <Part heading="Who else handles it">
        <li>
          Vercel runs the site and Neon keeps the database, both in Frankfurt,
          Germany. Like any host, Vercel also sees technical data such as your
          IP address.
        </li>
        <li>
          Groq, in the United States, runs the AI features. It gets the title
          and text of a vacancy, only when you ask AI to fill in an application or write
          practice questions. It does not get your name, notes or contacts.
          Groq{" "}
          <a
            href="https://console.groq.com/docs/your-data"
            className="link"
            target="_blank"
            rel="noreferrer"
          >
            says
          </a>{" "}
          it may keep such text for up to 30 days to look into errors or misuse.
        </li>
      </Part>

      <Part heading="Your choices">
        <li>
          Download all your data, or delete your account, in{" "}
          <Link href="/settings" className="link">
            Settings
          </Link>
          . Deleting removes your data at once. The database’s own history can
          still hold it for up to 6 hours.
        </li>
        <li>
          A demo stops working after {DEMO_HOURS} hours. Its data is deleted
          when the next demo is opened.
        </li>
        <li>
          Contacts are other people’s details, so keep only what you need.
        </li>
      </Part>
    </>
  );
}

function Part({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-extrabold">{heading}</h2>
      <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>
    </section>
  );
}
