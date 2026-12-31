// The Email writer. Runs if the Checker found a problem.
// It drafts ONE email covering every problem. It never sends anything:
// the assistant checks each problem against the documents, then sends it.
import { z } from "zod";
import { ask } from "./model.js";

const EmailOutput = z.object({
  subject: z.string().describe("A short, plain subject line naming the business."),
  opening: z.string().describe("One or two sentences saying what the submission is and why you are writing."),
  asks: z
    .array(
      z.object({
        problemId: z.string().describe("The id of the problem this asks about."),
        ask: z.string().describe("What you need from the broker, in one sentence."),
      })
    )
    .describe("One ask per problem, in the order they were given."),
  closing: z.string().describe("One short sentence to end on. No promises about a decision."),
});

const SYSTEM = `You draft one email from a Tarnfield underwriting assistant to the broker
who sent a submission.

- One email covering every problem. Never one email per problem.
- Short, polite, and plain. No jargon, no apology, no filler.
- One ask per problem. Say what you need, and name the document it concerns.
- Say what the submission is, so the broker knows which file you mean.
- Do not write a greeting or a sign-off. Those are added for you.
- Name the business exactly as you are given it. Never write any other
  company, person or place name. If you do not know a name, leave it out.
  This email goes to a real broker: an invented name is worse than no name.
- Do not promise a quote, a decision, a price or a date.
- Do not invent a problem, and do not leave one out.
- Sign it from the assistant by name, on behalf of Tarnfield.
- Plain text. No greeting like "I hope this finds you well".`;


// Names the agent made up. An email to a broker that names the wrong client is
// worse than a clumsy one, and a model filling a gap in a sentence is exactly
// where that happens. Everything the writer is allowed to name is known here,
// so anything else is flagged and the email is not treated as ready.
function strayNames(body, allowedText) {
  const allowed = new Set(
    String(allowedText).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ")
  );
  const found = new Set();
  for (const [, name] of body.matchAll(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})+)\b/g)) {
    const parts = name.toLowerCase().split(/\s+/);
    if (!parts.every((w) => allowed.has(w))) found.add(name);
  }
  return [...found];
}

export async function runEmailWriter(problems, { brokerContact, brokerFirm, business, assistant }) {
  if (!problems.length) return null;

  const list = problems
    .map((p, i) => `${i + 1}. [id: ${p.id ?? p.rule}] ${p.what} ${p.detail} (sources: ${p.sources.join("; ")})`)
    .join("\n");

  const result = await ask({
    agent: "Email writer",
    system: SYSTEM,
    prompt: `The submission: ${business}, sent by ${brokerContact} at ${brokerFirm}.
You are writing as ${assistant}, an underwriting assistant at Tarnfield.

The problems to ask about:
${list}`,
    schema: EmailOutput,
  });

  // Every problem must be asked about. If one is missing, say so rather than
  // letting a person send an email that quietly drops a question.
  const ids = problems.map((p) => String(p.id ?? p.rule));
  const asked = result.data.asks.map((a) => a.problemId);
  const missed = ids.filter((id) => !asked.includes(id));

  // The layout is put together here, not by the agent. A model writes good
  // sentences and bad paragraphs, and this has to look like a person wrote it.
  const firstName = brokerContact.split(" ")[0];
  const body = [
    `Hi ${firstName},`,
    "",
    result.data.opening.trim(),
    "",
    ...result.data.asks.flatMap((a, i) => [`${i + 1}. ${a.ask.trim()}`, ""]),
    result.data.closing.trim(),
    "",
    "Thanks,",
    assistant,
    "Tarnfield Commercial Insurance",
  ].join("\n");

  const allowedText = [
    business, brokerContact, brokerFirm, assistant,
    "Tarnfield Commercial Insurance",
    ...problems.flatMap((p) => [p.title, p.what, p.detail, ...(p.sources ?? [])]),
  ].join(" ");
  const invented = strayNames(body, allowedText);

  return {
    invented,
    subject: result.data.subject,
    body,
    parts: result.data,
    problemIds: ids,
    missed,
    complete: missed.length === 0 && invented.length === 0,
    model: result.model,
    provider: result.provider,
    ms: result.ms,
    usage: result.usage,
  };
}
