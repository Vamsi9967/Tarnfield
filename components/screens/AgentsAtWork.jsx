"use client";
// Screens 00c and 01. The agents read by themselves, then stop and wait for a
// person. Nothing here is on a timer.
//
// Two ways to see the same agents:
//   The run recorded earlier shows at once, and says when it was recorded. The
//   deployed link always has this, so it never waits on a model.
//   "Run the agents now" calls them for real, one step at a time, and each row
//   changes when that agent actually finishes.
import { useState } from "react";
import { Button, FileHeader, Tag } from "@/components/ui";

const STEPS = ["parse", "read", "check", "email"];

async function callAgent(step, body) {
  const response = await fetch(`/api/agents/${step}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The agent did not answer.");
  return data;
}

export default function AgentsAtWork({ file }) {
  const { data, progress, update } = file;
  const recorded = data.agents;
  const [live, setLive] = useState(null); // { step, done:{}, error }

  const running = live && !live.error && live.step !== "finished";

  async function runLive() {
    setLive({ step: "parse", done: {} });
    try {
      const parsed = await callAgent("parse", { submission: "larkmoor" });
      setLive({ step: "read", done: { parse: parsed } });

      const read = await callAgent("read", { submission: "larkmoor" });
      setLive({ step: "check", done: { parse: parsed, read } });

      const checked = await callAgent("check", { submission: "larkmoor", facts: read.facts });
      setLive({ step: "email", done: { parse: parsed, read, check: checked } });

      const drafted = checked.problems.length
        ? await callAgent("email", { problems: checked.problems, business: data.name })
        : { email: null };

      setLive({ step: "finished", done: { parse: parsed, read, check: checked, email: drafted } });
      // Carry the live result forward, so the next screens show what just ran.
      update(
        { liveProblems: checked.problems, email: drafted.email?.body ?? progress.email, ranLiveAt: new Date().toISOString() },
        [new Date().toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }), "Agents", `Ran live. Found ${checked.problems.length} problem${checked.problems.length === 1 ? "" : "s"}.`]
      );
    } catch (error) {
      setLive((l) => ({ ...(l ?? { done: {} }), error: error.message }));
    }
  }

  const stepState = (step) => {
    if (!live) return "recorded";
    if (live.error && live.step === step) return "failed";
    if (live.done?.[step]) return "done";
    if (live.step === step) return "working";
    return STEPS.indexOf(step) < STEPS.indexOf(live.step) ? "done" : "waiting";
  };

  const tagFor = (step, doneText) => {
    const state = stepState(step);
    if (state === "working") return ["info", "Working"];
    if (state === "failed") return ["bad", "Failed"];
    if (state === "waiting") return [null, "Not started"];
    return ["ok", doneText];
  };

  // What each agent says, from whichever run we are showing.
  const l = live?.done ?? {};
  const readResult = l.read;
  const checkResult = l.check;
  const emailResult = l.email?.email;

  const factCount = readResult?.facts.length ?? recorded.reader.factCount;
  const checkedCount = readResult?.checkedCount ?? recorded.reader.checkedCount;
  const kind = readResult?.kind ?? recorded.reader.kind;
  const problems = checkResult?.problems ?? recorded.problems;
  const emailOk = emailResult ? emailResult.complete : recorded.emailDraft?.complete;

  const documents = l.parse?.documents ?? null;

  // Each agent says one of three things: what it is about to do, what it is
  // doing, or what it found. A live run must never show a result from the
  // recorded run for an agent that has not run yet.
  const textFor = (step, { waiting, working, done }) => {
    const state = stepState(step);
    if (state === "working") return working;
    if (state === "waiting") return waiting;
    return done;
  };

  const agents = [
    [
      "Opening the documents",
      textFor("parse", {
        waiting: "Splits the email and reads each document, page by page and cell by cell.",
        working: "Splitting the email and reading each document.",
        done: `${(documents ?? data.documents).length} documents, read page by page and cell by cell.`,
      }),
      tagFor("parse", "Done"),
    ],
    [
      "Reader",
      textFor("read", {
        waiting: "Starts when the documents are open.",
        working: "Working out what the email is and pulling out the facts.",
        done: `${kind}. Found ${factCount} facts, ${checkedCount} with a source that checks out.`,
      }),
      tagFor("read", "Done"),
    ],
    [
      "Checker",
      textFor("check", {
        waiting: "Starts when the Reader has the facts.",
        working: "Comparing the facts with what the guide asks for.",
        done: problems.length
          ? problems.map((p) => p.what).join(" ")
          : "Nothing missing and nothing conflicting.",
      }),
      tagFor("check", `Done, ${problems.length} problem${problems.length === 1 ? "" : "s"}`),
    ],
    [
      "Email writer",
      textFor("email", {
        waiting: "Starts if the Checker finds a problem.",
        working: "Drafting one email that covers every problem.",
        done: problems.length
          ? `One email to the broker is ready.${emailOk ? " It covers every problem." : ""}`
          : "Not needed. There is nothing to ask the broker.",
      }),
      tagFor("email", "Done"),
    ],
  ];

  const later = [
    ["Rule checker", "Starts when you approve the facts.", "Waiting for you"],
    ["Briefer", "Prepares the key facts and the AI's view for the underwriter.", "Not started"],
  ];

  const when = new Date(recorded.recordedAt);
  return (
    <>
      <FileHeader
        crumb={["Queue", "New"]}
        name={data.name}
        tag={running ? "Being prepared" : "Ready to check"}
        tone="info"
        sub={`${data.broker}. Arrived today at 9:12 am. Cover needed by ${data.coverNeeded}.`}
      />
      <div className="cols narrow-left">
        <section className="stack">
          <h2>What the broker sent</h2>
          <ul className="rows">
            {(documents ?? data.documents).map((d) => {
              const name = d.doc ?? d.name;
              const detail = d.pieces ? `${d.pieces} readable piece${d.pieces === 1 ? "" : "s"}` : d.detail;
              return (
                <li key={name}>
                  <div className="grow"><strong>{name}</strong><p className="small muted">{detail}</p></div>
                  <Tag tone={stepState("parse") === "waiting" ? "neutral" : stepState("parse") === "working" ? "info" : "ok"}>
                    {stepState("parse") === "waiting" ? "Next" : stepState("parse") === "working" ? "Reading now" : "Read"}
                  </Tag>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="stack">
          <h2>What the agents are doing</h2>
          <ul className="rows agents" aria-live="polite">
            {agents.map(([name, text, tag]) => (
              <li key={name} className={tag?.[0] === "info" ? "working" : tag?.[0] ? "" : "idle"}>
                <strong>{name}</strong><span className="grow">{text}</span>
                <Tag tone={tag?.[0]}>{tag?.[1]}</Tag>
              </li>
            ))}
            {later.map(([name, text, wait]) => (
              <li key={name} className="idle"><strong>{name}</strong><span className="grow">{text}</span><Tag>{wait}</Tag></li>
            ))}
          </ul>

          {live?.error && (
            <p className="muted" role="alert">
              <strong>The agents could not finish.</strong> {live.error} You can carry on with the run recorded earlier, or do this file by hand.
            </p>
          )}

          <p className="muted">
            {running
              ? "The agents are running now. Nobody pressed start in the real product either: they begin when the email arrives."
              : live?.step === "finished"
                ? "The agents have stopped and are waiting for you. Nothing goes to the broker until you send it."
                : `Showing a real run of the agents, recorded ${when.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} at ${when.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })} on ${recorded.model}. The agents have stopped and are waiting for you.`}
          </p>

          <div className="actions">
            <Button disabled={running} onClick={() => update({ stage: "check" })}>Check this file</Button>
            <Button kind="secondary" disabled={running} onClick={runLive}>
              {running ? "Running the agents…" : live?.step === "finished" ? "Run the agents again" : "Run the agents now"}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
