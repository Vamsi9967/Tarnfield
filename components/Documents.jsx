"use client";
// Clicking any source opens the document it came from, so a person can check the fact.
import { createContext, useContext, useRef, useState } from "react";
import { inbox } from "@/data/files";
import { Button } from "@/components/ui";

const Open = createContext(null);
export const useOpenDocument = () => useContext(Open);

const TABS = ["Application form", "Locations and values", "Claims history", "Covering note", "Appetite guide"];
// Turns a source such as "Spreadsheet, row 14" into the document to show
const tabFor = (source = "") => source.startsWith("Spreadsheet") ? TABS[1] : source.startsWith("Claims") ? TABS[2] : source.startsWith("Covering") ? TABS[3] : source.startsWith("Appetite") ? TABS[4] : source.startsWith("Broker email") ? "Dan's reply" : TABS[0];

export function Documents({ file, children }) {
  const ref = useRef(null);
  const [source, setSource] = useState(null);
  const [tab, setTab] = useState(TABS[0]);
  const { data, progress } = file;
  // The broker's reply is part of the recorded Larkmoor run. A file that
  // arrived today has no reply to show, so that tab is not offered for one.
  const replied = progress.openProblems?.length === 0 && data.id === "larkmoor";
  const tabs = replied ? [...TABS, "Dan's reply"] : TABS;
  const open = (s) => { setSource(s ?? null); setTab(tabFor(s)); ref.current?.showModal(); };
  const row = Number(source?.match(/row (\d+)/)?.[1]);
  const from = data.facts.filter((f) => source && f.source === source);
  return (
    <Open.Provider value={open}>
      {children}
      <dialog ref={ref} aria-label="Documents" onClick={(e) => e.target === ref.current && ref.current.close()}>
        <div className="viewer">
          <div className="between"><h2>{source ?? "Documents"}</h2><Button kind="secondary" onClick={() => ref.current.close()}>Close</Button></div>
          {!data.form ? <p className="muted">The sample documents only exist for Larkmoor Hotel Group. This example file has facts, but no documents behind them yet.</p> : <>
            <div className="tabs">{tabs.map((t) => <button key={t} type="button" aria-pressed={t === tab} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
            {tab === TABS[0] && <table><tbody>{data.form.map(([k, v]) => <tr key={k}><td className="muted">{k}</td><td>{v}</td></tr>)}</tbody></table>}
            {tab === TABS[1] && <table><thead><tr><th>Row</th><th>Address</th><th>Built</th><th>Value</th></tr></thead><tbody>{data.rows.map((r) => <tr key={r.row} className={r.row === row ? "found" : ""}><td>{r.row}</td><td>{r.address}</td><td>{r.built}</td><td>{r.value}</td></tr>)}</tbody></table>}
            {tab === TABS[2] && <table><thead><tr><th>Year</th><th>Claims</th><th>Paid</th></tr></thead><tbody>{data.claims.map((c) => <tr key={c.year}><td>{c.year}</td><td>{c.missing && replied ? "None, sent later by Dan" : c.claims}</td><td>{c.missing && replied ? "$0" : c.paid}</td></tr>)}</tbody></table>}
            {tab === TABS[3] && <p className="pre">{inbox[0].body}</p>}
            {tab === TABS[4] && <table><tbody><tr className={source?.includes("2.1") ? "found" : ""}><td>Rule 2.1</td><td>A submission needs claims history for the last five full years.</td></tr><tr className={source?.includes("4.2") ? "found" : ""}><td>Rule 4.2</td><td>Buildings up to 60 years old are accepted.</td></tr></tbody></table>}
            {tab === "Dan's reply" && <p className="pre">{"Hi Priya,\n\n14 is right. We added two hotels after the form was filled in. The 2022 claims history is attached. There were no claims that year.\n\nDan"}</p>}
            {from.length > 0 && <p><strong>Facts taken from here:</strong> {from.map((f) => `${f.name.toLowerCase()}, ${f.value}`).join("; ")}</p>}
            <p className="small muted">This is a sample document, and only part of it is shown.</p></>}
        </div>
      </dialog>
    </Open.Provider>
  );
}
