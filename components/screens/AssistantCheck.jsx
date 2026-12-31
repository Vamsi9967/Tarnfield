"use client";
// Screens 03 and 03b. Both problems must be checked before the email can go.
import { useState } from "react";
import { Button, FileHeader, Tag } from "@/components/ui";

// When the submission arrived. A file read from the database carries its own
// time; the demo file is the recorded run, which arrived at 9:12 am.
function arrived(data) {
  const at = data.agents?.receivedAt;
  if (!at) return "today at 9:12 am";
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return "today at 9:12 am";
  const today = new Date().toDateString() === when.toDateString();
  const time = when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return today
    ? `today at ${time}`
    : `${when.toLocaleDateString(undefined, { day: "numeric", month: "long" })} at ${time}`;
}

// How many locations the application form claims. The rows past that number
// are the ones the form left out, and they are the ones to mark. Worked out
// from the form's own answer, so it is right for any submission.
function saidOnForm(data) {
  const row = (data.form ?? []).find(([name]) => /number of locations/i.test(name));
  const said = Number(String(row?.[1] ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(said) && said > 0 ? said : data.rows.length;
}

// What the agents did before this screen opened.
//
// All of it had already happened by the time a person got here, which is why
// it used to be invisible: the page showed the two problems to tick and said
// nothing about the thirty-odd pages read to find them. Every number below is
// counted from the file itself, never written in.
function AgentsDid({ data, problems }) {
  const reader = data.agents?.reader ?? null;
  const docs = data.documents?.length ?? 0;
  const pieces = (data.documentText ?? []).reduce((n, d) => n + (d.pieces?.length ?? 0), 0);
  const facts = reader?.factCount ?? data.facts?.length ?? 0;
  const checked = reader?.checkedCount ?? null;
  const seconds = data.agents?.totals?.seconds ?? null;
  const email = Boolean(data.agents?.emailDraft);

  if (!facts && !docs) return null;

  return (
    <section className="panel">
      <header className="panel-head">
        <h2>What the agents did before you opened this</h2>
        {seconds && <span className="muted small">{Math.round(seconds)} seconds of reading</span>}
      </header>

      <div className="did">
        <div>
          <strong>{docs} document{docs === 1 ? "" : "s"}</strong>
          <span className="muted small">
            {pieces ? `${pieces} pages, rows and cells, read one at a time` : "Opened and read in full"}
          </span>
        </div>
        <div>
          <strong>{facts} fact{facts === 1 ? "" : "s"}</strong>
          <span className="muted small">
            {checked === facts && facts
              ? "Every one traced back to the page or cell it came from"
              : `${checked ?? 0} traced back to the page or cell it came from`}
          </span>
        </div>
        <div>
          <strong>{problems.length} problem{problems.length === 1 ? "" : "s"}</strong>
          <span className="muted small">Against section 2 of the appetite guide</span>
        </div>
        <div>
          <strong>{email ? "One email drafted" : "No email yet"}</strong>
          <span className="muted small">
            {email ? "Covering every problem. Not sent." : "Write it yourself below."}
          </span>
        </div>
      </div>

      <p className="did-note small muted">
        Nothing was sent, approved or decided. That part is yours.
      </p>
    </section>
  );
}

// The problems come from the Checker. Nothing is listed here by hand.
const toneOf = (kind) => (kind === "conflicting" ? "bad" : "warn");
const tagOf = (kind) => (kind === "conflicting" ? "Doesn't match" : "Missing");

export default function AssistantCheck({ file }) {
  const { data, progress, update } = file;
  // If the agents were run live on this screen, show what they just found.
  // Otherwise show the recorded run.
  const found = progress.liveProblems ?? data.agents.problems;
  // id for telling the problems apart, rule for looking the rule's words up.
  // They are not the same: one rule can raise several problems on one file.
  const problems = found.map((p, i) => ({
    id: p.id ?? `${p.rule}-${i + 1}`,
    rule: p.rule,
    kind: p.kind,
    tone: toneOf(p.kind),
    tag: tagOf(p.kind),
    title: p.title,
    text: p.what,
    detail: p.detail,
    sources: p.sources,
  }));
  const [open, setOpen] = useState(problems[0]?.id);
  const current = problems.find((p) => p.id === open) ?? problems[0];
  const isConflict = current?.kind === "conflicting";
  // The rule's own words, as the Rule checker read them out of the guide.
  const ruleText = data.agents.rules.find((r) => r.id === current?.rule)?.text ?? current?.detail;
  const [editing, setEditing] = useState(false);
  const checked = progress.checked;
  const all = checked.length === problems.length;
  const check = (id) => { update({ checked: [...checked, id] }); const next = problems.find((p) => p.id !== id && !checked.includes(p.id)); if (next) setOpen(next.id); };
  return (
    <>
      <FileHeader crumb={["Queue", "Needs check"]} name={data.name} tag={`${problems.length} problem${problems.length === 1 ? "" : "s"}`} tone="bad" sub={`${data.broker}. Arrived ${arrived(data)}.${data.coverNeeded ? ` Cover needed by ${data.coverNeeded}.` : ""}`} />
      <AgentsDid data={data} problems={problems} />
      <div className="cols check">
        <section className="stack"><h2>Problems to fix</h2>
          {problems.map((p) => (
            <div key={p.id} className={open === p.id ? "card problem on" : "card problem"}>
              <Tag tone={p.tone}>{p.tag}</Tag><h3>{p.title}</h3><p className="muted">{p.text}</p>
              <div className="actions">
                {checked.includes(p.id) ? <Tag tone="ok">Checked by you</Tag> : open === p.id && <Button onClick={() => check(p.id)}>Mark as checked</Button>}
                {open !== p.id && <Button kind="secondary" onClick={() => setOpen(p.id)}>Show the documents</Button>}
              </div>
            </div>))}
          <details><summary>{data.facts.length - problems.length} other facts were found and match</summary><ul className="plain">{data.facts.slice(problems.length).map((f) => <li key={f.id}><span className="muted">{f.name}</span><span>{f.value}</span></li>)}</ul></details>
        </section>
        <section className="stack">
          <h2>{isConflict ? "Compare the two documents" : "See what is missing"}</h2>
          {isConflict && !data.rows.length ? (
            <div className="card pad">
              <p className="muted">
                The spreadsheet could not be read, so there is nothing to compare
                side by side. The Checker's own words and sources are on the left.
              </p>
            </div>
          ) : isConflict ? (
            <div className="docs">
              <div className="card doc"><DocName name="Application form" where="Page 2" /><table><tbody>{data.form.map(([k, v]) => <tr key={k} className={/number of locations/i.test(k) ? "bad" : ""}><td>{k}</td><td className="right">{v}</td></tr>)}</tbody></table></div>
              <div className="card doc"><DocName name="Locations and values" where={`Rows ${data.rows[0].row} to ${data.rows.at(-1).row}`} /><table><thead><tr><th>Row</th><th>Address</th><th>Built</th><th>Value</th></tr></thead><tbody>{data.rows.map((r, i) => <tr key={r.row} className={i >= saidOnForm(data) ? "bad" : ""}><td>{r.row}</td><td>{r.address}</td><td>{r.built}</td><td>{r.value}</td></tr>)}</tbody></table></div>
            </div>
          ) : (
            <div className="docs flip">
              <div className="card doc"><DocName name="Claims history" where="Page 1" /><table><thead><tr><th>Year</th><th>Claims</th><th>Paid</th></tr></thead><tbody>{data.claims.map((c) => <tr key={c.year} className={c.missing ? "warn" : ""}><td>{c.year}</td><td>{c.claims}</td><td>{c.paid}</td></tr>)}</tbody></table></div>
              <div className="card doc"><DocName name="Appetite guide" where={`Rule ${current?.rule}`} /><p className="pad">{ruleText}</p></div>
            </div>)}
          <div className="card pad email">
            <p className="between"><strong>One email to the broker, covering {problems.length === 2 ? "both" : "all of it"}</strong><span className="small muted">{data.brokerContact ? `To ${data.brokerContact}` : "No contact in the documents"}</span></p>
            {editing ? <textarea aria-label="The email to the broker" rows={8} value={progress.email} onChange={(e) => update({ email: e.target.value })} /> : <p className="pre">{progress.email}</p>}
            <div className="actions">
              <Button disabled={!all || !progress.email.trim()} onClick={() => update({ stage: "waiting" }, ["9:31 am", "Priya", "Checked the sources and sent the email."])}>
                {data.brokerContact ? `Send to ${String(data.brokerContact).split(/\s+/)[0]}` : "Send to the broker"}
              </Button>
              <Button kind="secondary" onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit"}</Button>
              <span className="small muted">{all ? "Every problem checked. It goes only when you send it." : "Check every problem first. Then you can send it."}</span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
const DocName = ({ name, where }) => <p className="between doc-name"><strong>{name}</strong><span className="small muted">{where}</span></p>;
