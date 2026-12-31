"use client";
import Link from "next/link";
import Shell from "@/components/Shell";
import { useFile } from "@/lib/store";
import { Tag } from "@/components/ui";

export default function Records() {
  const done = [useFile("larkmoor"), useFile("fernhill")].filter((f) => f.progress.stage === "decided");
  return (
    <Shell active="records" crumb="Records">
      <header><h1>Records</h1><p className="muted">Every decided file, with who decided what, when and why.</p></header>
      {done.length ? <ul className="rows">{done.map((f) => <li key={f.data.id}><div className="grow"><Link className="row-link" href={`/records/${f.data.id}`}>{f.data.name}</Link><p className="muted">Decided by {f.progress.decidedBy} at {f.progress.decidedAt}.</p></div><Tag tone={f.progress.outcome === "Quote" ? "ok" : "neutral"}>{f.progress.outcome}</Tag></li>)}</ul>
        : <p className="empty">Nothing has been decided yet. A record appears here as soon as someone saves a decision.</p>}
    </Shell>
  );
}
