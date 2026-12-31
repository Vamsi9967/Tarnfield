// The Briefer. Runs after the Rule checker, and is the last agent.
// It prepares what an underwriter reads first: a few key facts, a suggestion,
// the reason for it, and what it is not sure about.
//
// It suggests. It never decides. On a difficult file its output must not reach
// the browser until the underwriter has saved their own first choice.
import { z } from "zod";
import { ask } from "./model.js";

const BrieferOutput = z.object({
  keyFacts: z
    .array(z.object({ name: z.string(), value: z.string(), source: z.string() }))
    .describe("The three facts an underwriter should read first."),
  suggestion: z.enum(["quote", "decline", "refer"]),
  reason: z.string().describe("Two or three short sentences. Name the rules that decided it."),
  notSure: z
    .array(z.object({ about: z.string(), why: z.string() }))
    .describe("What you would want to know and the facts do not say."),
});

const SYSTEM = `You prepare a submission for a Tarnfield underwriter to decide on.

You suggest. The underwriter decides. Write for someone who will read this in
under a minute and then make up their own mind.

Choosing a suggestion:
- "quote" when every rule is inside and nothing is open.
- "decline" when a rule is outside and nothing would change that.
- "refer" when something is on the limit, something cannot be told, or the
  file needs an underwriter with higher authority.
Say which rules decided it, by number.

What you are not sure about:
- For every rule that is on the limit, outside, or cannot be told, say what you
  would want to know that the facts do not tell you. Be specific about the
  location or the year it concerns.
- Where a rule sits on a limit because of a building's age, remember that the
  age by itself does not say whether that building is a risk today. Name what
  would tell an underwriter that, and say plainly that the facts do not give
  it. Do not say what the answer might be.
- Include anything else a careful underwriter would ask that the documents
  simply do not cover.
- Never fill a gap with a guess, an average or general knowledge. If the facts
  do not say, that is the point.

Pick the three key facts because they matter to the decision, not because they
are the first three you read.`;

export async function runBriefer(facts, ruleResults) {
  const factLines = facts
    .filter((f) => f.checked)
    .map((f) => `- ${f.name}: ${f.value} (${f.source})`)
    .join("\n");

  const ruleLines = ruleResults
    .map((r) => `- ${r.id} ${r.verdict}: ${r.text}${r.basis ? ` [${r.basis}]` : ""}`)
    .join("\n");

  const result = await ask({
    agent: "Briefer",
    system: SYSTEM,
    prompt: `The approved facts:\n${factLines}\n\nThe rule results:\n${ruleLines}`,
    schema: BrieferOutput,
  });

  // A key fact must be a fact that was approved, with the source it was
  // approved under. The agent may not restate one from memory.
  const byName = new Map(facts.filter((f) => f.checked).map((f) => [f.name.toLowerCase(), f]));
  const keyFacts = result.data.keyFacts.map((k) => {
    const real = byName.get(k.name.toLowerCase());
    return real
      ? { name: real.name, value: real.value, source: real.source, fromFacts: true }
      : { ...k, fromFacts: false };
  });

  return {
    ...result.data,
    keyFacts,
    model: result.model,
    provider: result.provider,
    ms: result.ms,
    usage: result.usage,
  };
}
