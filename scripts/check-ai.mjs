// Sends one small request to the AI service to check the key in .env.
// Run it with: npm run ai:check
import { groq } from "../src/lib/ai/groq.ts";

if (!groq.isConfigured()) {
  console.error("GROQ_API_KEY is empty in .env, so AI features are off.");
  process.exit(1);
}

const reply = await groq.ask({
  instructions: "Name the job title in the text.",
  text: "Acme is hiring a frontend developer in Kyiv.",
  answer: {
    name: "job",
    schema: {
      type: "object",
      properties: { jobTitle: { type: "string" } },
      required: ["jobTitle"],
      additionalProperties: false,
    },
  },
});

if (reply.failure) {
  console.error(`It does not work yet (${reply.failure}): ${reply.detail}.`);
  if (reply.failure === "refused") {
    console.error("Check that GROQ_API_KEY in .env is the whole key.");
  }
  process.exit(1);
}
console.log("The AI service works. It answered:", reply.answer);
