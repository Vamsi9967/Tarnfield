"use client";
// The screen a person lands on once their mailbox is connected.
//
// Laid out like the consoles people already use all day: a fixed list of
// places on the left, what you are looking at along the top, and the work
// itself in cards.
//
// It watches. While this screen is open it asks Gmail every ten seconds
// whether anything has changed - one number, historyId, which moves whenever
// the mailbox does. Only when it moves does it fetch the list, and anything
// that arrived since you connected is handed to the agents on its own. You
// do not press anything.
//
// Noticing is ordinary software, not an agent, which is why it lives here and
// in a one-line route rather than in a prompt. The agents only read.
//
// Every number on this screen is counted from what is really there. Nothing
// is a placeholder, and anything we do not know yet says so.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Tag } from "@/components/ui";
import Rail from "@/components/Console";
import {
  Mail, RefreshCw, Paperclip, CircleCheck, CircleAlert, Eye, EyeOff,
  Upload, X,
} from "lucide-react";

// How often to ask whether anything changed. Ten seconds is often enough to
// feel immediate and rare enough that Gmail never notices us.
const EVERY = 10000;

const when = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const clock = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
};

function sender(from) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(String(from ?? ""));
  if (m) return { name: m[1].trim() || m[2], address: m[2] };
  return { name: String(from ?? "unknown"), address: "" };
}

export default function Dashboard({ sample = false }) {
  const [inbox, setInbox] = useState(null);
  const [busyId, setBusyId] = useState(null);
  // Nothing can arrive in the sample mailbox, so there is nothing to watch.
  const [watching, setWatching] = useState(!sample);
  const [checkedAt, setCheckedAt] = useState(null);
  // Everything read in this visit, newest first. The tiles count from here,
  // so they only ever report work that really happened.
  const [done, setDone] = useState([]);
  const [open, setOpen] = useState(null);
  // Files someone dropped in, while the agents are reading them.
  const [dropping, setDropping] = useState(false);
  // Which messages arrived after the mailbox was connected. Those are the
  // ones the agents pick up on their own.
  const [fresh, setFresh] = useState(() => new Set());

  // Refs, because the watching loop must not restart every time state moves.
  const history = useRef(null);
  const known = useRef(null);
  const busy = useRef(false);
  const doneIds = useRef(new Set());
  const found = useRef(null);
  const watchingRef = useRef(!sample);
  useEffect(() => { watchingRef.current = watching; }, [watching]);

  // Pressing a button and seeing nothing move reads as broken, even when the
  // panel it opened is further down the page. So anything a person opens on
  // purpose is scrolled to. Agents reading on their own never move the page
  // under someone, which is why this is called by hand and not in an effect.
  const reveal = useCallback(() => {
    requestAnimationFrame(() =>
      found.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }, []);

  const read = useCallback(async (message, { automatic = false } = {}) => {
    busy.current = true;
    setBusyId(message.id);
    const data = await fetch(sample ? "/api/sample/prepare" : "/api/gmail/prepare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: message.id, from: message.from, subject: message.subject, date: message.date }),
    }).then((r) => r.json()).catch(() => ({ ok: false, why: "The agents did not answer." }));
    const entry = { ...data, message, automatic, at: new Date().toISOString() };
    doneIds.current.add(message.id);
    setDone((list) => [entry, ...list.filter((e) => e.message.id !== message.id)]);
    setOpen(entry);
    setBusyId(null);
    busy.current = false;
    if (!automatic) reveal();
    return entry;
  }, [sample, reveal]);

  // Read files someone dropped in. The same two agents, on documents that
  // never came through a mailbox: someone had them on their desk.
  const readDropped = useCallback(async (files) => {
    setDropping(true);
    const body = new FormData();
    for (const file of files) body.append("files", file);

    const data = await fetch("/api/submission/upload", { method: "POST", body })
      .then((r) => r.json())
      .catch(() => ({ ok: false, why: "The agents did not answer." }));

    const entry = {
      ...data,
      message: {
        id: data.savedAs ?? `dropped-${Date.now()}`,
        from: data.from ?? "Added by hand in Tarnfield",
        subject: data.subject ?? files.map((f) => f.name).join(", "),
        date: data.date ?? new Date().toISOString(),
      },
      automatic: false,
      at: new Date().toISOString(),
    };
    setDone((list) => [entry, ...list]);
    setOpen(entry);
    setDropping(false);
    reveal();
    return entry;
  }, [reveal]);

  // Fetch the list. Anything we have not seen before is new: if the mailbox
  // was already connected when it arrived, hand it straight to the agents.
  const load = useCallback(async ({ auto = false } = {}) => {
    const data = await fetch(sample ? "/api/sample/mailbox" : "/api/gmail").then((r) => r.json()).catch(() => null);
    const answer = data ?? { configured: false, connected: false, why: "The server did not answer." };
    setInbox(answer);
    setCheckedAt(new Date().toISOString());

    const messages = answer.messages ?? [];
    if (known.current === null) {
      // The first look. What is already in the mailbox is not news, so it
      // waits for a person to pick it rather than running up a bill.
      known.current = new Set(messages.map((m) => m.id));
      return;
    }

    const arrived = messages.filter((m) => !known.current.has(m.id));
    for (const m of arrived) known.current.add(m.id);
    if (!arrived.length) return;

    setFresh((set) => new Set([...set, ...arrived.map((m) => m.id)]));
    if (!auto) return;

    // Oldest first, one at a time: an agent reading four documents should not
    // be racing three others.
    for (const message of [...arrived].reverse()) {
      if (!watchingRef.current) break;
      if (doneIds.current.has(message.id)) continue;
      await read(message, { automatic: true });
    }
  }, [read, sample]);

  useEffect(() => { load(); }, [load]);

  // The watch itself. One cheap question, and a fetch only when the answer
  // has changed.
  useEffect(() => {
    if (!watching || sample) return;
    let live = true;

    const tick = async () => {
      if (!live || busy.current) return;
      const ping = await fetch("/api/gmail/ping").then((r) => r.json()).catch(() => null);
      if (!live || !ping?.connected) return;
      setCheckedAt(new Date().toISOString());
      if (history.current === null) { history.current = ping.historyId; return; }
      if (ping.historyId === history.current) return;
      history.current = ping.historyId;
      await load({ auto: true });
    };

    const timer = setInterval(tick, EVERY);
    tick();
    return () => { live = false; clearInterval(timer); };
  }, [watching, load, sample]);

  const messages = inbox?.messages ?? [];
  const prepared = done.filter((d) => d.ok);
  const problems = prepared.reduce((n, d) => n + (d.problems?.length ?? 0), 0);
  const submissions = prepared.filter((d) => d.kind === "New submission").length;

  return (
    <div className="console">
      <Rail active="overview" />

      <div className="console-main">
        <header className="console-top">
          <div className="crumbs">
            <span className="muted">Tarnfield</span>
            <span className="muted">/</span>
            <strong>{inbox?.email ?? "No mailbox"}</strong>
            {inbox?.connected && sample && <Tag tone="info">Sample mailbox</Tag>}
            {inbox?.connected && !sample && (
              <Tag tone={watching ? "ok" : "info"}>{watching ? "Watching" : "Paused"}</Tag>
            )}
            {inbox && !inbox.connected && <Tag tone="warn">Not connected</Tag>}
          </div>
          <div className="console-top-actions">
            {inbox?.connected && !sample && (
              <Button kind="secondary" onClick={() => setWatching((on) => !on)}>
                {watching
                  ? <><EyeOff size={14} strokeWidth={1.5} />Pause</>
                  : <><Eye size={14} strokeWidth={1.5} />Watch</>}
              </Button>
            )}
            <Button kind="secondary" onClick={() => load()} disabled={Boolean(busyId)}>
              <RefreshCw size={14} strokeWidth={1.5} />Refresh
            </Button>
          </div>
        </header>

        <div className="console-body">
          {inbox && !inbox.connected && <NotConnected inbox={inbox} sample={sample} />}

          {inbox?.connected && (
            <>
              <section className="tiles">
                <Tile
                  label="Mailbox"
                  figure={sample ? "Sample" : watching ? "Watching" : "Paused"}
                  note={
                    sample
                      ? "Three emails kept in the repository, standing in for a connected inbox."
                      : watching
                        ? `Checked ${clock(checkedAt)}. Read only: Tarnfield cannot send, label or delete.`
                        : "Nothing will be read until you press Watch."
                  }
                  icon={Mail}
                />
                <Tile
                  label="With files attached"
                  figure={messages.length}
                  note={sample ? "Every sample email has documents to read." : "In the last 60 days."}
                  icon={Paperclip}
                />
                <Tile
                  label="Read by the agents"
                  figure={prepared.length}
                  note={
                    submissions
                      ? `${submissions} of them new submissions.`
                      : sample
                        ? "Pick one and the agents read it, for real."
                        : "Anything that arrives now is read on its own."
                  }
                  icon={CircleCheck}
                />
                <Tile
                  label="Problems found"
                  figure={problems}
                  note={prepared.length ? "Missing or conflicting, against the guide." : "Nothing read yet."}
                  icon={CircleAlert}
                />
              </section>
            </>
          )}

          <DropArea onFiles={readDropped} busy={dropping} />

          {inbox?.connected && (
            <>
              <section className="panel">
                <header className="panel-head">
                  <h2>Your inbox</h2>
                  <span className="muted small">
                    {sample
                      ? "The mailbox is a stand-in. The agents that read these documents are real."
                      : watching
                        ? "Anything that arrives while this is open is read on its own. Older mail waits for you."
                        : "Watching is paused. Pick one and the agents read it."}
                  </span>
                </header>

                {messages.length === 0 && (
                  <p className="empty">
                    {sample
                      ? "The sample emails could not be read from disk."
                      : "Nothing in the last 60 days has a file attached. Send yourself a submission: it will appear here on its own."}
                  </p>
                )}

                <ul className="mail-rows">
                  {messages.map((m) => {
                    const who = sender(m.from);
                    const run = done.find((d) => d.message.id === m.id);
                    const reading = busyId === m.id;
                    return (
                      <li key={m.id} className={open?.message?.id === m.id ? "on" : ""}>
                        <div className="mail-who">
                          <strong>{who.name}</strong>
                          <span className="muted small">{who.address}</span>
                        </div>
                        <div className="mail-what">
                          <span>{m.subject}</span>
                          <span className="muted small">{m.snippet}</span>
                        </div>
                        <span className="muted small nowrap">{when(m.date)}</span>
                        <span className="mail-state">
                          {reading && <Tag tone="info">Reading</Tag>}
                          {!reading && run?.ok && (
                            <Tag tone={run.problems?.length ? "warn" : "ok"}>
                              {run.problems?.length ? `${run.problems.length} problems` : "Nothing missing"}
                            </Tag>
                          )}
                          {!reading && run && !run.ok && <Tag tone="bad">Could not read</Tag>}
                          {!reading && !run && fresh.has(m.id) && <Tag tone="ok">Just arrived</Tag>}
                        </span>
                        <Button
                          kind="secondary"
                          disabled={Boolean(busyId)}
                          onClick={() => {
                            if (!run) return read(m);
                            setOpen(run);
                            reveal();
                          }}
                        >
                          {reading ? "Reading…" : run ? "See what it found" : "Read it"}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {busyId && (
                <section className="panel pad">
                  <p className="small muted">
                    The Reader is opening every page and every row, then the Checker
                    compares what it found with the appetite guide.
                  </p>
                </section>
              )}

            </>
          )}

          {open && (
            <div ref={found}>
              <Found run={open} />
            </div>
          )}

          {inbox === null && <p className="empty">{sample ? "Opening the sample mailbox." : "Reading your mailbox."}</p>}
        </div>
      </div>
    </div>
  );
}

// Documents with no email around them.
//
// Not every submission arrives by mail. An underwriter is handed a folder, or
// a broker sends the files through some other system, and the work is the
// same: read them, and say what is missing. The files are read on the server
// by the same code that reads an attachment.
function DropArea({ onFiles, busy }) {
  const [over, setOver] = useState(false);
  const [chosen, setChosen] = useState([]);
  const [refused, setRefused] = useState([]);
  const input = useRef(null);

  const allowed = (file) => /\.(pdf|xlsx)$/i.test(file.name);

  const take = (list) => {
    const files = [...list];
    const keep = files.filter(allowed);
    setRefused(files.filter((f) => !allowed(f)).map((f) => f.name));
    setChosen((had) => [...had, ...keep.filter((f) => !had.some((h) => h.name === f.name))].slice(0, 10));
  };

  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (!busy) take(event.dataTransfer.files);
  };

  return (
    <section className="panel">
      <header className="panel-head">
        <h2>Add a submission</h2>
        <span className="muted small">
          For documents that did not arrive by email. The same agents read them.
        </span>
      </header>

      <div className="pad stack">
        <div
          className={over ? "drop over" : "drop"}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <Upload size={20} strokeWidth={1.5} />
          <p><strong>Drop the documents here</strong></p>
          <p className="muted small">
            The application form, the schedule of locations and values, the claims
            history. PDFs and spreadsheets, up to 10 files.
          </p>
          <Button kind="secondary" disabled={busy} onClick={() => input.current?.click()}>
            Choose files
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            accept=".pdf,.xlsx"
            className="away"
            onChange={(e) => { take(e.target.files); e.target.value = ""; }}
          />
        </div>

        {chosen.length > 0 && (
          <ul className="chosen">
            {chosen.map((file) => (
              <li key={file.name}>
                <Paperclip size={14} strokeWidth={1.5} />
                <span className="grow">{file.name}</span>
                <span className="muted small">{Math.max(1, Math.round(file.size / 1024))} KB</span>
                <button
                  type="button"
                  className="btn quiet"
                  aria-label={`Take ${file.name} off the list`}
                  disabled={busy}
                  onClick={() => setChosen((had) => had.filter((f) => f.name !== file.name))}
                >
                  <X size={14} strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {refused.length > 0 && (
          <p className="small muted">
            Not read: {refused.join(", ")}. Tarnfield reads PDFs and spreadsheets.
          </p>
        )}

        <div className="actions">
          <Button disabled={!chosen.length || busy} onClick={() => onFiles(chosen).then(() => setChosen([]))}>
            {busy ? "The agents are reading…" : `Read ${chosen.length || ""} ${chosen.length === 1 ? "document" : "documents"}`.replace("  ", " ")}
          </Button>
          {chosen.length > 0 && !busy && (
            <Button kind="secondary" onClick={() => { setChosen([]); setRefused([]); }}>Clear</Button>
          )}
          <span className="small muted">
            Nothing is sent anywhere. The files are read, and what the agents find is saved to the queue.
          </span>
        </div>
      </div>
    </section>
  );
}

const Tile = ({ label, figure, note, icon: Icon }) => (
  <article className="tile">
    <header><Icon size={14} strokeWidth={1.5} />{label}</header>
    <p className="tile-figure">{figure}</p>
    <p className="muted small">{note}</p>
  </article>
);

function NotConnected({ inbox, sample }) {
  return (
    <section className="panel pad stack">
      <h2>{sample ? "The sample mailbox could not be opened" : "Connect a mailbox"}</h2>
      <p className="muted">
        {sample
          ? inbox.why
          : inbox.configured
            ? "Sign in with Google and the agents read what is already in your inbox, and anything that arrives after. Nothing is added to your Gmail settings."
            : inbox.why}
      </p>
      {!sample && inbox.configured && (
        <Button onClick={() => (window.location.href = "/api/google/start")}>Connect Gmail</Button>
      )}
      {!sample && (
        <>
          <Link href="/dashboard?sample=1" className="btn secondary">See a sample mailbox</Link>
          <p className="small muted">
            Three emails kept in this repository, read by the same agents. Nothing
            to sign in to.
          </p>
        </>
      )}
      {inbox.why && inbox.configured && !sample && <p className="error" role="alert">{inbox.why}</p>}
    </section>
  );
}

// What the agents found in one real email.
function Found({ run }) {
  if (!run.ok) {
    return (
      <section className="panel pad stack">
        <h2>That one could not be read</h2>
        <p className="error" role="alert">{run.why}</p>
        <p className="small muted">Nothing in your mailbox changed.</p>
      </section>
    );
  }

  const who = sender(run.from);
  const tone = run.kind === "New submission" ? "ok" : run.kind === "Not sure" ? "warn" : "info";

  return (
    <section className="panel">
      <header className="panel-head">
        <h2>{run.business ?? run.subject}</h2>
        <Tag tone={tone}>{run.kind}</Tag>
        {run.automatic && <span className="muted small">Read on its own at {clock(run.at)}</span>}
      </header>

      <div className="found">
        <p className="small muted">
          From <strong>{who.name}</strong>{who.address ? ` (${who.address})` : ""}. {run.kindReason}
        </p>

        <div className="found-cols">
          <div>
            <h3>What was read</h3>
            <ul className="plain">
              {run.documents.map((d, i) => (
                <li key={`${d.doc}-${i}`}>
                  {d.doc}
                  <span className="muted small">
                    {d.type === "pdf" ? ` · ${d.pieces} pages` : d.type === "xlsx" ? ` · ${d.pieces} rows` : ""}
                  </span>
                </li>
              ))}
              {run.unreadable?.map((u) => (
                <li key={u.filename} className="muted">{u.filename} — {u.why}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3>What is missing</h3>
            {run.problems.length === 0 ? (
              <p className="small muted">Nothing, against section 2 of the appetite guide.</p>
            ) : (
              <ul className="plain">
                {run.problems.map((p, i) => (
                  <li key={p.id ?? `${p.rule}-${i + 1}`}>
                    <strong>{p.title}</strong>
                    <span className="muted small"> {p.what}</span>
                    <span className="muted small"> Source: {p.sources.join(", ")}. Rule {p.rule}.</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <p className="small muted">
          {run.facts.length} facts, each with the page, row or cell it came from.{" "}
          {run.savedAs
            ? `Saved to the queue as ${String(run.savedAs).slice(0, 8)}.`
            : run.why
              ? `Not saved: ${run.why}`
              : "Not saved: this deployment has no database."}
        </p>

        {/*
          This opens the saved submission on the same screens as the demo file.
          The file page fetches it from the database by this id, so the link is
          only offered where there is really something to open.
        */}
        {run.savedAs && (
          <Link href={`/file/${run.savedAs}`} className="btn secondary">Open the file</Link>
        )}
      </div>
    </section>
  );
}
