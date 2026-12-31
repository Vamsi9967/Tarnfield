"use client";
// Screen 00a. Tarnfield's own email, not our product. Nothing changes for the broker.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { inbox } from "@/data/files";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui";

export default function Inbox() {
  const [open, setOpen] = useState(0);
  const router = useRouter();
  const { setPerson } = useStore();
  const mail = inbox[open];
  return (
    <div className="mailbox">
      <header className="mail-bar"><strong>Tarnfield shared inbox</strong><span className="small muted">submissions@tarnfield.example</span></header>
      <aside className="mail-folders"><p className="on"><strong>Inbox</strong><span className="small">{inbox.length} new</span></p><p>Sent</p><p>Drafts</p><p>Archive</p></aside>
      <div className="mail-list">
        {inbox.map((m, i) => (
          <button key={m.subject} type="button" className={i === open ? "on" : ""} aria-current={i === open} onClick={() => setOpen(i)}>
            <span className="between"><strong>{m.from}</strong><span className="small muted">{m.time}</span></span>
            <span className={i === open ? "strong" : ""}>{m.subject}</span>
            <span className="small muted">{m.preview}</span>
          </button>
        ))}
      </div>
      <article className="mail-open">
        <h1>{mail.subject}</h1>
        <p className="between line"><strong>{mail.from}, {mail.firm}</strong><span className="small muted">Today, {mail.time}</span></p>
        <p className="pre">{mail.body}</p>
        <div className="attachments">{mail.files.map(([n, d]) => <div key={n}><strong>{n}</strong><span className="small muted">{d}</span></div>)}</div>
      </article>
      <footer className="mail-foot">
        <p>This is Tarnfield's own inbox. The agents watch it and start by themselves.</p>
        <Button onClick={() => { setPerson("priya"); router.push("/queue/arrived"); }}>See what the agents did</Button>
      </footer>
    </div>
  );
}
