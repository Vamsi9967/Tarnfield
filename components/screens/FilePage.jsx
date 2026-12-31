"use client";
// Opens a file and shows the right screen for how far it has got, and who is looking.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import { Documents } from "@/components/Documents";
import { people } from "@/data/files";
import { useFile, useStore } from "@/lib/store";
import { Button, FileHeader } from "@/components/ui";
import AgentsAtWork from "./AgentsAtWork";
import AssistantCheck from "./AssistantCheck";
import Waiting from "./Waiting";
import Facts from "./Facts";
import Decision from "./Decision";
import Record from "./Record";

const SCREEN = {
  reading: ["priya", AgentsAtWork], ready: ["priya", AgentsAtWork], check: ["priya", AssistantCheck], waiting: ["priya", Waiting], facts: ["priya", Facts], approved: ["priya", Facts],
  decide: ["mark", Decision], compare: ["mark", Decision], referred: ["helen", Decision], seniorCompare: ["helen", Decision],
};

// A file saved by the agents is named by a database id, not "larkmoor".
const savedFile = (id) => /^[0-9a-f-]{32,36}$/i.test(String(id ?? ""));

export default function FilePage({ id }) {
  const file = useFile(id);
  const store = useStore();
  const { person, setPerson, openFile } = store;
  const router = useRouter();

  // Files the agents really read live in the database, not in data/files.js.
  // Fetch one the first time it is opened, and hand it to the store so every
  // screen below reads it exactly as it reads a demo file.
  const [why, setWhy] = useState(null);
  const missing = !file && savedFile(id);
  useEffect(() => {
    if (!missing) return;
    let live = true;
    fetch(`/api/file/${id}`)
      .then((r) => r.json())
      .then((answer) => {
        if (!live) return;
        if (!answer.ok) return setWhy(answer.why ?? "That file could not be opened.");
        openFile(id, answer.data, answer.progress);
      })
      .catch(() => live && setWhy("The server did not answer."));
    return () => { live = false; };
    // openFile is stable enough for this: it only ever adds a file once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing, id]);

  if (missing) {
    return (
      <Shell>
        <h1>{why ? "We can't open that file" : "Opening the file"}</h1>
        <p className="muted">
          {why ?? "Reading what the agents found, and drafting the email to the broker."}
        </p>
        {why && <p><Link href="/dashboard">Back to the overview</Link></p>}
      </Shell>
    );
  }

  if (!file) return <Shell><h1>We can't find that file</h1><p><Link href="/queue/check">Back to the queue</Link></p></Shell>;
  if (file.progress.stage === "decided") return <Record id={id} />;

  // The decision screens need the Rule checker's results and the Briefer's
  // view. Those two agents have not been run against a saved file yet, so a
  // file read out of the database stops here and says why, rather than
  // showing a decision screen with nothing behind it.
  const deciding = ["decide", "compare", "referred", "seniorCompare"].includes(file.progress.stage);
  if (file.data.live && deciding && !file.data.ai) {
    return (
      <Shell>
        <h1>{file.data.name}</h1>
        <p className="muted">
          The Reader, the Checker and the Email writer have run on this file,
          and the facts are approved. The Rule checker and the Briefer have not
          run on it yet, so there is nothing for an underwriter to weigh up.
        </p>
        <p><Link href="/file/larkmoor">See the decision on the recorded file</Link></p>
      </Shell>
    );
  }

  const [owner, Screen] = SCREEN[file.progress.stage];
  if (person !== owner) return (
    <Shell>
      <FileHeader crumb={["Queue", "In progress"]} name={file.data.name} tag={`With ${people[owner].name}`} sub={`${people[owner].name}, ${people[owner].role}, has this file right now.`} />
      <div><Button onClick={() => setPerson(owner)}>View as {people[owner].name}</Button></div>
    </Shell>);
  return <Shell><Documents file={file}><Screen file={file} go={router.push} setPerson={setPerson} /></Documents></Shell>;
}
