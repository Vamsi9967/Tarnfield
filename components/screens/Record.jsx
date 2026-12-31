"use client";
// Screen 12. Built from what people actually did in the demo, not from fixed text.
import Link from "next/link";
import Shell from "@/components/Shell";
import { useFile } from "@/lib/store";
import { Button, Card, FileHeader } from "@/components/ui";

const reasons = (d) => `${d.mattered.join(", ")}.${d.note ? ` "${d.note}"` : ""}`;

export default function Record({ id }) {
  const file = useFile(id);
  if (!file || file.progress.stage !== "decided") return <Shell active="records" crumb="Records"><h1>No record yet</h1><p className="muted">This file hasn't been decided.</p><p><Link href="/records">Back to records</Link></p></Shell>;
  const { data, progress: p, label, rule } = file;
  const steps = [
    p.first && ["Mark's first choice", p.first.choice, `Main fact: ${p.first.mainFact.toLowerCase()}. Chosen before seeing the AI's view.`],
    ["The AI's view", data.ai.answer, `${data.ai.why}${data.ai.unsure.startsWith("Nothing") ? "" : ` Not sure about: ${data.ai.unsure}`}`],
    p.final && ["Mark's final decision", p.final.choice, reasons(p.final)],
    p.seniorFirst && ["Helen's first choice", p.seniorFirst.choice, `Main fact: ${p.seniorFirst.mainFact.toLowerCase()}. Chosen before seeing the AI's view.`],
    p.seniorFinal && ["Helen's decision", p.seniorFinal.choice, reasons(p.seniorFinal)],
  ].filter(Boolean);
  const based = [
    ["File label", `${label}${p.override ? `, changed by Mark. "${p.override.why}"` : rule.reasons.length ? `: ${rule.reasons.join(", ").toLowerCase()}` : ""}`],
    ["Appetite guide", "Version 7, November 2026"],
    ["Facts", `${data.factCount ?? data.facts.length}, each with its source`],
    ["Corrections", Object.keys(p.corrections).length ? Object.values(p.corrections).map((c) => `"${c.was}" became "${c.now}"`).join("; ") : "None"],
  ];
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ file: data.name, sampleData: true, outcome: p.outcome, decidedBy: p.decidedBy, steps, basedOn: based, facts: data.facts.map((f) => (p.corrections[f.id] ? { ...f, value: p.corrections[f.id].now, firstVersion: p.corrections[f.id].was } : f)), history: p.events }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `${data.id}-record.json`; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <Shell active="records" crumb="Records">
      <FileHeader crumb={["Records", "December 2026"]} crumbHref="/records" name={data.name} tag={{ Quote: "Quoted", Decline: "Declined" }[p.outcome]} tone={p.outcome === "Quote" ? "ok" : "neutral"} sub={`Decided by ${p.decidedBy} on Dec 29 at ${p.decidedAt}.`}><Button kind="secondary" onClick={download}>Download record</Button></FileHeader>
      <div className="cols record">
        <div className="stack">
          <ul className="rows steps">{steps.map(([a, b, c]) => <li key={a}><span className="muted name">{a}</span><div className="grow"><h3>{b}</h3><p>{c}</p></div></li>)}</ul>
          <Card className="pad stack"><h3>What the decision was based on</h3><dl>{based.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></Card>
        </div>
        <Card className="pad"><h2>What happened, in order</h2><ol className="timeline">{p.events.map(([t, who, text], i) => <li key={i}><span className="muted">{t}</span><strong>{who}</strong><span>{text}</span></li>)}</ol></Card>
      </div>
    </Shell>
  );
}
