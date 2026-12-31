"use client";
// Screens 05 and 06. Priya can correct any fact. The first version always stays in the record.
import { useState } from "react";
import { Button, Card, FileHeader, Source, Tag } from "@/components/ui";

export default function Facts({ file, go, setPerson }) {
  const { data, progress, rule, update } = file;
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState(null);
  const [text, setText] = useState("");
  const sent = progress.stage === "approved";
  const stillOpen = progress.openProblems?.length ?? 0;
  const open = stillOpen > 0;
  // The broker's contact, and how many facts this file really holds. Both read
  // from the file, because this screen also shows submissions that arrived
  // today with a different broker and a different number of facts.
  const who = String(data.brokerContact ?? "").trim().split(/\s+/)[0] || "The broker";
  const total = data.facts.length;
  const shown = Math.min(total, all ? 20 : 8);
  const save = (f, was) => { if (text.trim() && text !== was) update({ corrections: { ...progress.corrections, [f.id]: { was, now: text.trim() } } }, ["11:06 am", "Priya", `Corrected ${f.name.toLowerCase()} from "${was}" to "${text.trim()}".`]); setEditing(null); };
  const handOver = () => {
    update({ stage: "decide" }, ["11:09 am", "Rules", `Marked the file ${rule.label.toLowerCase()}${rule.reasons.length ? `: ${rule.reasons.join(", ").toLowerCase()}` : ""}.`]);
    setPerson("mark"); go("/queue/ready");
  };
  return (
    <>
      <FileHeader
        crumb={["Queue", "Needs check"]}
        name={data.name}
        tag={open ? `${stillOpen} open question${stillOpen === 1 ? "" : "s"}` : "No problems left"}
        tone={open ? "warn" : "ok"}
        sub={`${data.broker}. ${open ? `${who} hasn't replied.` : `${who} replied.`}${data.coverNeeded ? ` Cover needed by ${data.coverNeeded}.` : ""}`}
      />
      <div className="cols side">
        <section className="stack"><h2>Facts from this file</h2>
          <ul className="rows facts">{data.facts.slice(0, shown).map((f) => {
            const fix = progress.corrections[f.id], isOpen = open && f.open, value = fix?.now ?? (isOpen ? f.open : f.value);
            return (
              <li key={f.id}><span className="muted name">{f.name}</span>
                <div className="grow">{editing === f.id ? (
                  <form className="edit" onSubmit={(e) => { e.preventDefault(); save(f, value); }}><input autoFocus aria-label={`Correct ${f.name}`} value={text} onChange={(e) => setText(e.target.value)} /><Button type="submit">Save</Button><Button kind="quiet" onClick={() => setEditing(null)}>Cancel</Button></form>
                ) : (<><strong>{value}</strong> {fix ? <Tag tone="info">Corrected</Tag> : isOpen ? <Tag tone="warn">{f.problem}</Tag> : f.problem && <Tag tone="ok">Fixed</Tag>}{fix && <p className="small muted">First version: {fix.was}</p>}</>)}</div>
                <Source>{isOpen ? f.openSource : f.source}</Source>
                {!sent && editing !== f.id && <Button kind="quiet" aria-label={`Correct ${f.name}`} onClick={() => { setText(value); setEditing(f.id); }}>Correct</Button>}
              </li>);
          })}</ul>
          {total > 8 && (
            <div>
              <Button kind="quiet" onClick={() => setAll(!all)}>
                {all ? "Show fewer facts" : `See the other ${total - 8} fact${total - 8 === 1 ? "" : "s"}`}
              </Button>
            </div>
          )}
          <p className="small muted">If you correct a fact, the first version stays in the record.</p>
        </section>
        <Card className="pad panel"><h2>Finish this file</h2>
          <h3>Policy system</h3>
          {sent ? <><p className="muted">All {total} facts were filled in for you. Nothing to retype.</p><div><Tag tone="ok">Sent at 11:08 am</Tag></div></> : <><p className="muted">These {total} facts will fill in the policy system. You won't need to retype them.</p>
            <Button wide onClick={() => update({ stage: "approved" }, ["11:08 am", "Priya", `Approved ${total} facts. Policy system filled in.`])}>Approve and send</Button></>}
          <hr /><h3>Hand over</h3><p className="muted">{sent ? "Mark sees the facts, their sources and what changed." : "Opens once the facts are approved."}</p>
          <Button wide disabled={!sent} onClick={handOver}>Ready for underwriter</Button>
        </Card>
      </div>
    </>
  );
}
