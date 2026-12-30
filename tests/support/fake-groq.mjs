// Loaded into the app before the browser tests, so it answers for Groq and no
// request leaves this computer. Put one of the words below in a job description
// to choose the answer.
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (new URL(url).hostname !== "api.groq.com") return realFetch(input, init);

  const text = JSON.parse(init.body).messages.at(-1).content;
  // Long enough to see the page wait.
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (text.includes("FAKE_FAILURE")) return new Response("", { status: 503 });

  const answer = {
    summary: `Summary of: ${text.split("\n")[0]} <b>not bold</b>`,
    requirements: ["React", "Nice to have: SQL"],
  };
  return Response.json({
    choices: [
      { message: { content: JSON.stringify(answer) }, finish_reason: "stop" },
    ],
  });
};
