"use client";
// Screens 00b, 02 and 07. One queue, with a tab for each step a file goes through.
import { useEffect, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import { inbox, sampleRows } from "@/data/files";
import { useFile, useStore } from "@/lib/store";
import { Button, Choices, Tag } from "@/components/ui";

const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
// Which tab a submission the agents saved belongs in. These are the only two
// stages the agents set; everything after that is a person's doing.
const SAVED_TAB = { "Just arrived": "check", "Needs check": "check" };

const shortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

// What the Checker found, in one line.
function savedKnow(row) {
  const problems = row.problems ?? [];
  if (!problems.length) return ["Every fact was found, and they all match.", "ok", "Ready to approve"];
  const more = problems.length > 1 ? ` And ${problems.length - 1} more.` : "";
  return [`${problems[0].what}${more}`, problems.length > 1 ? "bad" : "warn", `${problems.length} problem${problems.length === 1 ? "" : "s"}`];
}
const count = (n, one, many) => `${NUMBER[n] ?? n} ${n === 1 ? one : many}`;
// Which tab a file belongs in at each stage
const TAB = { reading: "check", ready: "check", check: "check", waiting: "waiting", facts: "check", approved: "check", decide: "ready", compare: "ready", referred: "referred", seniorCompare: "referred", decided: "decided" };

function know(f) {
  const { progress, rule } = f;
  switch (progress.stage) {
    case "reading": return ["The agents are reading the documents.", "info", "Being prepared"];
    case "waiting": return ["We asked about the locations and the 2022 claims.", "neutral", "Waiting"];
    case "facts": return progress.openProblems?.length ? ["Passed on with open questions.", "warn", "Open questions"] : ["Dan answered both questions.", "ok", "Ready to approve"];
    case "approved": return ["The facts are approved.", "ok", "Ready to hand over"];
    case "ready": case "check": return ["The form says 12 locations, the spreadsheet lists 14. Claims for 2022 are missing.", "bad", "2 problems"];
    default:
      if (!rule.reasons.length) return ["Complete, matching and inside every rule."];
      return [[rule.reasons.includes("On a limit") && "One building is right on the age limit.", rule.reasons.some((r) => r !== "On a limit") && "Some questions are still open."].filter(Boolean).join(" ")];
  }
}

export default function Queue({ tab }) {
  const live = [useFile("larkmoor"), useFile("fernhill")];

  // Submissions the agents really read and saved. They go above the demo file
  // and the example rows, because they are the only rows that are true.
  const [saved, setSaved] = useState([]);
  useEffect(() => {
    let on = true;
    fetch("/api/queue")
      .then((r) => r.json())
      .then((d) => on && setSaved(d.rows ?? []))
      .catch(() => {});
    return () => { on = false; };
  }, []);

  const savedIn = (t) => saved.filter((r) => SAVED_TAB[r.stage] === t);
  const inTab = (t) => live.filter((f) => TAB[f.progress.stage] === t);
  const total = (t) => savedIn(t).length + inTab(t).length + (sampleRows[t]?.length ?? 0);
  const tabs = [["arrived", "Just arrived", inbox.length], ["check", "Needs check", total("check")], ["waiting", "Waiting for broker", total("waiting")], ["ready", "Ready for decision", total("ready")], ["referred", "Referred", total("referred")], ["decided", "Decided", total("decided")]];
  const n = total(tab);
  const title = {
    arrived: [count(inbox.length, "email", "emails") + " came in this morning", "The Reader agent opens each new email and works out what it is."],
    check: [count(n, "file needs", "files need") + " a check", "Sorted by the date cover is needed, soonest first."],
    waiting: [count(n, "file is", "files are") + " waiting for a broker", "The agents watch the inbox and update the file when the broker replies."],
    ready: [count(n, "file is", "files are") + " ready for a decision", "The label comes from fixed rules. You can change it before you open a file."],
    referred: [count(n, "file was", "files were") + " referred", "These need someone with higher authority."],
    decided: [count(n, "file has", "files have") + " been decided", "Open one to see its full record."],
  }[tab] ?? ["This tab doesn't exist", "Pick one below."];
  return (
    <Shell>
      <header><h1>{title[0]}</h1><p className="muted">{title[1]}</p></header>
      <nav className="tabs" aria-label="Status">{tabs.map(([k, t, c]) => <Link key={k} href={`/queue/${k}`} className={k === tab ? "on" : ""} aria-current={k === tab ? "page" : undefined}>{t} <span>{c}</span></Link>)}</nav>
      {tab === "arrived" ? <Arrived /> : <Files tab={tab} live={inTab(tab)} saved={savedIn(tab)} />}
    </Shell>
  );
}

function Arrived() {
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Arrived</th><th>Email</th><th>What it is</th><th>What happens next</th></tr></thead>
      <tbody>{inbox.map((m) => (
        <tr key={m.subject} className={m.id ? "new" : ""}>
          <td className="muted nowrap">{m.time}</td>
          <td>{m.id ? <Link className="row-link" href={`/file/${m.id}`}>{m.subject}</Link> : <strong>{m.subject}</strong>}<br /><span className="small muted">{m.from}, {m.firm}. {m.count}.</span></td>
          <td><Tag tone={m.tone}>{m.kind}</Tag></td><td>{m.next}</td>
        </tr>))}</tbody>
    </table></div>
  );
}

function Files({ tab, live, saved = [] }) {
  const { person } = useStore();
  const decision = ["ready", "referred", "decided"].includes(tab);
  const samples = sampleRows[tab] ?? [];
  if (!saved.length && !live.length && !samples.length) return <p className="empty">Nothing here right now.</p>;
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Business</th><th>What to know</th><th>{decision ? "Label" : "State"}</th><th>{decision ? "Insured value" : "Broker"}</th><th>Cover needed</th></tr></thead>
      <tbody>
        {saved.map((r) => {
          const [text, tone, tag] = savedKnow(r);
          return (
            <tr key={r.id}>
              <td>
                <Link className="row-link" href={`/file/${r.id}`}>{r.business ?? r.subject}</Link>
                <br />
                <span className="small muted">
                  Read by the agents{r.simulated ? ", from the sample mailbox" : ""}
                </span>
              </td>
              <td>{text}</td>
              <td><Tag tone={tone}>{tag}</Tag></td>
              <td className="muted">{r.broker ?? "Not found"}</td>
              <td className="muted nowrap">{r.coverNeeded ?? shortDate(r.receivedAt)}</td>
            </tr>
          );
        })}
        {live.map((f) => {
          const [text, tone, tag] = know(f);
          return (
            <tr key={f.data.id}>
              <td><Link className="row-link" href={tab === "decided" ? `/records/${f.data.id}` : `/file/${f.data.id}`}>{f.data.name}</Link></td>
              <td>{text}</td>
              <td>{decision ? <Label file={f} editable={person === "mark" && f.progress.stage === "decide"} /> : <Tag tone={tone}>{tag}</Tag>}</td>
              <td className="muted">{decision ? f.data.value : f.data.broker}</td><td className="muted nowrap">{f.data.coverNeeded}</td>
            </tr>);
        })}
        {samples.map((r) => (
          <tr key={r.name}><td><strong>{r.name}</strong><br /><span className="small muted">Example row</span></td><td>{r.know}</td>
            <td><Tag tone={r.state ? r.state[0] : r.label === "Clear" ? "ok" : "warn"}>{r.state ? r.state[1] : r.label}</Tag></td>
            <td className="muted">{r.value ?? r.broker}</td><td className="muted nowrap">{r.cover}</td></tr>))}
      </tbody>
    </table></div>
  );
}

// The rules set the label. The underwriter can change it before opening the file.
function Label({ file, editable }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(file.label);
  const [why, setWhy] = useState("");
  useEffect(() => { // Escape closes the box
    if (!open) return;
    const close = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  const save = () => {
    file.update({ override: { label: pick, why } }, ["11:15 am", "Mark", `Changed the label to ${pick.toLowerCase()}. "${why.trim()}"`]);
    setOpen(false);
  };
  return (
    <div className="label-cell">
      <Tag tone={file.label === "Clear" ? "ok" : "warn"}>{file.label}</Tag>
      {editable && <Button kind="quiet" aria-expanded={open} onClick={() => { setPick(file.label); setOpen(!open); }}>Change</Button>}
      {open && (
        <div className="popover" role="dialog" aria-label={`Change the label for ${file.data.name}`}>
          <Choices legend={file.data.name} name={`label-${file.data.id}`} options={[["Clear", "Clear"], ["Difficult", "Difficult"]]} value={pick} onChange={setPick} />
          <label className="field"><span className="h3">Why?</span><input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="A few words for the record" /></label>
          <Button wide disabled={pick === file.label || !why.trim()} onClick={save}>Save label</Button>
          <Button kind="quiet" onClick={() => setOpen(false)}>Cancel</Button>
          <p className="small muted">Your change goes in the record.</p>
        </div>)}
    </div>
  );
}
