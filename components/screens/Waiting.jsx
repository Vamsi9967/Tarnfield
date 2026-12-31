"use client";
// Screen 04. In the demo the broker's reply is a button. No real email is sent.
//
// Everything named here comes from the file: the broker's contact, and the
// questions the Checker actually raised. Nothing is typed in, so this screen
// is right for a submission that arrived five minutes ago as well as for the
// recorded one.
import { useState } from "react";
import { Button, Card, FileHeader, Tag } from "@/components/ui";

const first = (name) => String(name ?? "").trim().split(/\s+/)[0] || null;

export default function Waiting({ file }) {
  const { data, progress, update } = file;
  const [reminded, setReminded] = useState(false);

  const who = first(data.brokerContact) ?? "the broker";
  const problems = progress.liveProblems ?? data.agents?.problems ?? [];
  const open = problems.length;

  return (
    <>
      <FileHeader
        crumb={["Queue", "Waiting for broker"]}
        crumbHref="/queue/waiting"
        name={data.name}
        tag="Waiting for broker"
        sub={`${data.broker}. You emailed ${who} at 9:31 am.${data.coverNeeded ? ` Cover needed by ${data.coverNeeded}.` : ""}`}
      />
      <div className="cols side">
        <div className="stack loose">
          <section className="stack">
            <h2>What we asked {who}</h2>
            <ul className="rows">
              {problems.map((p, i) => (
                <li key={p.id ?? `${p.rule}-${i + 1}`}>
                  <div className="grow">
                    <strong>{p.title}</strong>
                    <p className="muted">{p.what}</p>
                  </div>
                  <Tag tone={p.kind === "conflicting" ? "bad" : "warn"}>
                    {p.kind === "conflicting" ? "Doesn't match" : "Missing"}
                  </Tag>
                </li>
              ))}
            </ul>
          </section>
          <Card className="pad">
            <p className="between"><strong>Your email to {who}</strong><span className="small muted">Sent at 9:31 am</span></p>
            <p className="pre">{progress.email}</p>
          </Card>
        </div>
        <Card className="pad panel">
          <h2>When {who} replies</h2>
          <p className="muted">The agents read the answer and update the file. It then moves back to Needs check.</p>
          <Button wide onClick={() => update({ stage: "facts", openProblems: [] }, ["11:04 am", "Broker", "Confirmed 14 locations and sent the 2022 claims."])}>
            Demo: {who} replies
          </Button>
          <hr />
          <h2>If {who} doesn&apos;t</h2>
          <p className="muted">You can still pass the file on. Anything unanswered stays marked, so the underwriter sees it and the file counts as difficult.</p>
          <Button kind="secondary" wide disabled={reminded} onClick={() => { setReminded(true); update({}, ["10:30 am", "Priya", `Reminded ${who}.`]); }}>
            {reminded ? "Reminder noted" : `Remind ${who}`}
          </Button>
          <Button
            kind="secondary"
            wide
            onClick={() => update(
              { stage: "facts", openProblems: problems.map((p) => p.kind) },
              ["11:00 am", "Priya", `Passed the file on with ${open} open question${open === 1 ? "" : "s"}.`],
            )}
          >
            Pass on with {open} open question{open === 1 ? "" : "s"}
          </Button>
        </Card>
      </div>
    </>
  );
}
