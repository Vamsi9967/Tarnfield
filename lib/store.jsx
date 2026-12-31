"use client";
// Everything the demo remembers: who is looking, and how far each file has got.
import { createContext, useContext, useEffect, useState } from "react";
import { files as sampleFiles, AGE_LIMIT, THIS_YEAR } from "@/data/files";
import { larkmoorFromRun } from "@/lib/fromRun";

// Larkmoor comes from a real run of the agents on the real documents.
// Fernhill is still sample data, and is labelled as such on screen.
const files = { ...sampleFiles, larkmoor: larkmoorFromRun() };
import { labelFile } from "@/lib/rules";

const KEY = "tarnfield-demo";
const start = () => ({
  person: "priya",
  // Files opened out of the database, keyed by their id. The two demo files
  // live in data/files.js; these arrived through the mailbox and were read by
  // the agents, so their content is carried here rather than imported.
  opened: {},
  files: {
    larkmoor: { stage: "reading", checked: [], email: files.larkmoor.email, corrections: {}, events: [["9:12 am", "Broker", "Hollis Reed sent the submission."]] },
    fernhill: { stage: "decide", checked: [], corrections: {}, events: [["8:40 am", "Broker", "Tidewater Risk sent the submission."], ["10:02 am", "Priya", "Approved 20 facts. Policy system filled in."], ["10:03 am", "Rules", "Marked the file clear."]] },
  },
});

const Store = createContext(null);
export const useStore = () => useContext(Store);

export function StoreProvider({ children }) {
  const [state, setState] = useState(start);
  const [ready, setReady] = useState(false);
  // Keep the demo's place if the page is refreshed. Closing the tab starts over.
  useEffect(() => {
    try { const saved = sessionStorage.getItem(KEY); if (saved) setState(JSON.parse(saved)); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} }, [state, ready]);

  const setPerson = (person) => setState((s) => ({ ...s, person }));

  // Put a file the database gave us where the screens can find it. Called once
  // per file, by the page that fetched it.
  const openFile = (id, data, progress) =>
    setState((s) =>
      s.opened?.[id] && s.files[id]
        ? s
        : { ...s, opened: { ...s.opened, [id]: data }, files: { ...s.files, [id]: progress } },
    );
  // Change one file, and optionally add a line to its record.
  const update = (id, change, event) =>
    setState((s) => {
      const f = s.files[id];
      return { ...s, files: { ...s.files, [id]: { ...f, ...change, events: event ? [...f.events, event] : f.events } } };
    });
  const restart = () => setState(start());
  return <Store.Provider value={{ ...state, ready, setPerson, openFile, update, restart }}>{children}</Store.Provider>;
}

// One file: its sample data, its progress, and its label from the rules.
export function useFile(id) {
  const store = useStore();
  const data = files[id] ?? store.opened?.[id];
  const progress = store.files[id];
  // A file the database holds has no progress until the page has fetched it.
  if (!data || !progress) return null;
  const rule = labelFile(data, { openProblems: progress.openProblems, ageLimit: AGE_LIMIT, thisYear: THIS_YEAR });
  const label = progress.override?.label ?? rule.label;
  return { data, progress, rule, label, update: (change, event) => store.update(id, change, event) };
}
