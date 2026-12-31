// The Reader. Runs when an email arrives.
// It works out what the email is, and pulls out the facts, each with its source.
// It is never told what it will find. Everything comes from the documents.
import { z } from "zod";
import { ask, asPrompt, sourceList } from "./model.js";
import { checkSource } from "../read/submission.js";
import { countedFacts } from "./counted.js";
import { THIS_YEAR } from "../../data/files.js";

const Fact = z.object({
  id: z.string().describe("A short name with no spaces, like total_insured_value"),
  name: z.string().describe("What a person would call this fact, like Total insured value"),
  value: z.string().describe("The value, in plain words, as the document gives it"),
  source: z.string().describe("One source label, copied exactly from the list of sources"),
});

const ReaderOutput = z.object({
  kind: z.enum(["New submission", "Broker's reply", "Not a submission", "Not sure"]),
  kindReason: z.string().describe("One short sentence saying why, naming what in the email led you there"),
  facts: z.array(Fact),
});

const SYSTEM = `You are the Reader. You are the first agent to see a broker's email.

Your job has two parts.

Part 1. Decide what this email is, from these four:
- "New submission": a broker is asking Tarnfield to consider a new piece of business.
- "Broker's reply": a broker is answering an earlier question about a submission we already hold.
- "Not a submission": anything else, such as a meeting request or a general question.
- "Not sure": you genuinely cannot tell.

Part 2. Pull out the facts, each with its source.

Record a fact for each of these, where the documents give it: business name; type
of business; years trading; number of employees; number of locations; the state
or states; total insured value; the oldest building and the year it was built;
the newest building; the largest insured value of one building; whether buildings
have sprinklers; how many have a commercial kitchen; how many have a swimming
pool; claims, year by year; the total paid on claims; the largest claim; the type
of cover wanted; the date cover starts; how long cover runs for; whether the form
is signed, and by whom; the broker firm; the broker contact.

How to record them:
- One fact per thing, in plain words, exactly as the document gives it.
- If two documents give a different value for the same thing, record BOTH, as two
  separate facts, each with its own source. Do not choose between them, do not
  reconcile them, and do not point out that they differ. That is another agent's job.
- For claims, record one fact for each year the claims document actually covers.
  Do not add a year it does not cover.
- Leave out anything the documents do not give. Never report a fact with an empty
  or guessed value.
- "source" must be copied exactly from the list of sources, character for
  character. A source you invent will be thrown away.`;

export async function runReader(submission) {
  const { pieces, email } = submission;

  const prompt = `Here is the email and everything attached to it.

The only sources you may cite, copied exactly:
${sourceList(pieces)}

The documents:

${asPrompt(pieces)}`;

  const result = await ask({
    agent: "Reader",
    system: SYSTEM,
    prompt,
    schema: ReaderOutput,
    effort: "medium",
  });

  // Now the code checks the Reader's work. Every fact must name a source that
  // exists and that really contains the value. Anything else is "not found".
  const seen = new Set();
  const facts = result.data.facts.map((fact) => {
    const check = checkSource(pieces, fact.source, fact.value);
    let id = fact.id || "fact";
    while (seen.has(id)) id = `${id}_2`;
    seen.add(id);
    return {
      id,
      name: fact.name,
      value: check.ok ? fact.value : "Not found",
      claimedValue: fact.value,
      source: check.ok ? fact.source : null,
      claimedSource: fact.source,
      checked: check.ok,
      why: check.why,
    };
  });

  // Counts, sums and comparisons come from code, not from the agent. Where a
  // computed fact covers the same ground, it wins: arithmetic beats reading.
  const counted = countedFacts(submission, THIS_YEAR);
  const plain = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const countedNames = new Set(counted.map((f) => plain(f.name)));
  // Also by id: the agent can give the same fact a different name and the same
  // id, and two facts sharing an id is two answers to one question.
  const countedIds = new Set(counted.map((f) => f.id));
  const readFacts = facts.filter(
    (f) => !countedNames.has(plain(f.name)) && !countedIds.has(f.id),
  );

  return {
    kind: result.data.kind,
    kindReason: result.data.kindReason,
    facts: [...counted, ...readFacts],
    readFacts,
    counted,
    email,
    checkedCount: [...counted, ...readFacts].filter((f) => f.checked).length,
    notFoundCount: [...counted, ...readFacts].filter((f) => !f.checked).length,
    meta: { model: result.model, ms: result.ms, usage: result.usage },
  };
}
