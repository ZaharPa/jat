import { EventEmitter } from "node:events";
import https from "node:https";
import { Readable } from "node:stream";

// Loaded into the app before the browser tests, so it answers for Groq and for
// job sites, and no request leaves this computer. As Groq, it gives the same answer
// to every vacancy, and JAT must drop what the vacancy does not say. FAKE_FAILURE
// in the text makes the request fail, and FAKE_WAIT makes it slow.
const realFetch = globalThis.fetch;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (new URL(url).hostname !== "api.groq.com") return realFetch(input, init);

  const request = JSON.parse(init.body);
  const text = request.messages.at(-1).content;
  await wait(text.includes("FAKE_WAIT") ? 3_000 : 300);
  if (text.includes("FAKE_FAILURE")) return new Response("", { status: 503 });

  const { name } = request.response_format.json_schema;
  const answer = name === "practice_questions" ? getPractice() : getVacancy(text);
  return Response.json({
    choices: [
      { message: { content: JSON.stringify(answer) }, finish_reason: "stop" },
    ],
  });
};

let practiceCount = 0;

/** Numbered, so tests can tell a new set from the one it replaced. */
function getPractice() {
  practiceCount += 1;
  return {
    questions: Array.from({ length: 8 }, (_, index) => ({
      question: `Question ${index + 1} of set ${practiceCount}: why <b>React</b>?`,
      answerTips: `Tip ${index + 1}`,
      quote: ["you need react", "ten years of Java"][index] ?? null,
    })),
  };
}

function getVacancy(text) {
  return {
    jobTitle: text.includes("Backend") ? "Backend Developer" : "Frontend Developer",
    company: text.includes("Initech") ? "Initech" : "Globex",
    location: "Kyiv",
    workArrangement: { value: "HYBRID", quote: "two days a week in the office" },
    employmentType: { value: "FULL_TIME", quote: "Full-time" },
    salary: { min: 2000, max: 2800, quote: "€2,000 to €2,800" },
    salaryCurrency: { value: "EUR", quote: "€2,000 to €2,800" },
    salaryPeriod: { value: "MONTH", quote: "a month" },
    responsibilities: [
      { text: "Build <b>new</b> pages", quote: "build new pages" },
    ],
    requirements: [
      { text: "React", quote: "React" },
      { text: "Ten years of Java", quote: "ten years of Java" },
    ],
  };
}

const PAGES = {
  "/frontend": `<title>Frontend Developer at Globex</title>
    <script type="application/ld+json">{"@type":"JobPosting",
      "title":"Senior Frontend Developer","jobLocation":{"address":"Lviv"}}</script>
    <nav>Menu</nav><h1>Frontend Developer</h1>
    <p>Full-time, two days a week in the office. €2,000 to €2,800 a month.</p>
    <p>You will build new pages. You need React. <i>Not a tag: &lt;b&gt;</i></p>
    <p>${"We have an office with a view of the river. ".repeat(4)}</p>`,
};

// JAT's checks of real addresses have tests of their own, next to their code.
https.get = (url) => {
  const request = new EventEmitter();
  const html = url.hostname === "jobs.example" && PAGES[url.pathname];
  const response = Object.assign(Readable.from(html ? [Buffer.from(html)] : []), {
    statusCode: html ? 200 : 403,
    headers: { "content-type": "text/html" },
  });
  setTimeout(() => request.emit("response", response), 100);
  return request;
};
