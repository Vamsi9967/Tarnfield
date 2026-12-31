"use client";
// Welcome to Tarnfield, and connecting an inbox.
//
// Two panes. On the left, what the five agents do. On the right, either the
// agent you picked or the one button that connects a mailbox.
//
// How connecting works now: Google asks the person whether Tarnfield may READ
// their mail, they say yes, and that is the whole setup. Nothing is added to
// their Gmail settings - no forwarding address, no filter, no label - because
// a product that asks a visitor to edit their own mail settings before it can
// show them anything is a product they close.
//
// What Tarnfield can do with that permission is read. It cannot send, reply,
// label, delete or change a setting, and Google shows that list on the consent
// screen, so the promise on this page is one the person can check.
//
// Nothing here gates the product. Anyone with the link can still open the
// sample submission and watch all five agents run.
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui";
import { Hexagon, ShieldCheck } from "lucide-react";
import { signInProblem } from "@/lib/signInProblem";
import { agents } from "./tour";

const sample = () => (window.location.href = "/file/larkmoor");

function Welcome() {
  const params = useSearchParams();
  const problem = params.get("problem");

  // Which pane is on the right: the agent tour, or connecting an inbox.
  const [view, setView] = useState("tour");
  const [picked, setPicked] = useState(agents[0].id);

  // What the server says about the mailbox: null while we ask.
  const [inbox, setInbox] = useState(null);
  const [error, setError] = useState(signInProblem(problem));


  useEffect(() => {
    if (problem || params.get("connected")) setView("connect");
  }, [problem, params]);

  async function load() {
    const data = await fetch("/api/gmail").then((r) => r.json()).catch(() => null);
    setInbox(data ?? { configured: false, connected: false, why: "The server did not answer." });
    if (data?.connected) setView("connect");
  }

  useEffect(() => { load(); }, []);

  async function disconnect() {
    await fetch("/api/google/disconnect", { method: "POST" });
    setInbox({ configured: true, connected: false });
  }

  const agent = agents.find((a) => a.id === picked) ?? agents[0];
  const connected = Boolean(inbox?.connected);

  return (
    <div className="welcome-card">
      <div className="welcome-left">
        <Link href="/" className="welcome-mark"><Hexagon size={16} strokeWidth={1.5} />Tarnfield</Link>

        <div className="welcome-intro">
          <h1>Welcome to Tarnfield.</h1>
          <p className="muted">
            Five agents read each submission and get it ready. You decide.
          </p>
        </div>

        <ul className="welcome-list">
          {agents.map((a) => {
            const Icon = a.icon;
            const on = view === "tour" && a.id === picked;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  className={on ? "on" : ""}
                  aria-current={on ? "true" : undefined}
                  onClick={() => { setPicked(a.id); setView("tour"); }}
                >
                  <span className="welcome-icon"><Icon size={20} strokeWidth={1.5} /></span>
                  <span>
                    <strong>{a.name}</strong>
                    <span className="muted small">{a.row}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="welcome-right">
        {view === "tour" && (
          <>
            <div className="welcome-preview">
              {agent.preview}
              <span className="welcome-example">From the Larkmoor sample submission</span>
            </div>
            <h2>{agent.heading}</h2>
            <p className="muted">{agent.body}</p>
          </>
        )}

        {view === "connect" && inbox === null && (
          <div className="welcome-connect"><h2>Connect your inbox</h2><p className="muted">One moment.</p></div>
        )}

        {view === "connect" && inbox && !inbox.configured && (
          <div className="welcome-connect">
            <h2>Connecting a mailbox is not set up here</h2>
            <p className="muted">
              {inbox.why} The agents still run on the sample submission.
            </p>
          </div>
        )}

        {view === "connect" && inbox?.configured && !connected && (
          <div className="welcome-connect">
            <h2>Connect your inbox</h2>
            <p className="muted">
              Sign in with Google and the agents read what is already in your
              inbox: who each submission is from, and what the PDFs and
              spreadsheets are missing.
            </p>

            <Button onClick={() => (window.location.href = "/api/google/start")}>
              Connect Gmail
            </Button>

            <ul className="promise">
              <li><ShieldCheck size={14} strokeWidth={1.5} /> Read only. Tarnfield cannot send, reply, label or delete.</li>
              <li><ShieldCheck size={14} strokeWidth={1.5} /> Nothing is added to your Gmail settings. No forwarding, no filters.</li>
              <li><ShieldCheck size={14} strokeWidth={1.5} /> Disconnect here, or at myaccount.google.com/permissions.</li>
            </ul>

            {(error || inbox.why) && <p className="error" role="alert">{error ?? inbox.why}</p>}
          </div>
        )}

        {view === "connect" && connected && (
          <div className="welcome-connect">
            <h2>Your inbox is connected</h2>
            <p className="muted">
              Reading <strong>{inbox.email}</strong>, and nothing else. The
              overview lists what has arrived with files attached and lets the
              agents read any of it.
            </p>

            <Button onClick={() => (window.location.href = "/dashboard")}>
              Open the overview
            </Button>

            <ul className="promise">
              <li><ShieldCheck size={14} strokeWidth={1.5} /> Read only. Tarnfield cannot send, reply, label or delete.</li>
              <li><ShieldCheck size={14} strokeWidth={1.5} /> Nothing was added to your Gmail settings.</li>
            </ul>

            {inbox.why && <p className="error" role="alert">{inbox.why}</p>}

            <Button kind="secondary" onClick={disconnect}>Disconnect</Button>
          </div>
        )}

      </div>

      <div className="welcome-foot">
        <div className="welcome-foot-links">
          <button type="button" className="btn quiet" onClick={sample}>
            See a sample submission
          </button>
          <Link href="/queue/check" className="btn quiet">Open the queue</Link>
        </div>

        {view === "tour" ? (
          <Button onClick={() => setView("connect")}>
            {connected ? "Your inbox" : "Connect your inbox"}
          </Button>
        ) : (
          <Button kind="secondary" onClick={() => setView("tour")}>
            Back to the agents
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Connect() {
  return (
    <main className="welcome">
      <Suspense fallback={<div className="welcome-card" />}>
        <Welcome />
      </Suspense>
    </main>
  );
}
