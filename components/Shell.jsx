"use client";
// Every product screen outside the overview: the same rail, the same top bar.
//
// The "View as" control lives here because this demo lets one person stand in
// for four. In a real deployment it would be whoever signed in.
import { useRouter } from "next/navigation";
import Rail from "@/components/Console";
import { people } from "@/data/files";
import { useStore } from "@/lib/store";

export default function Shell({ active = "queue", crumb = null, children }) {
  const router = useRouter();
  const { person, setPerson, restart, ready } = useStore();
  const change = (e) => {
    if (e.target.value === "restart") { restart(); router.push("/"); return; }
    setPerson(e.target.value);
    router.push(people[e.target.value].home);
  };
  if (!ready) return null;
  return (
    <div className="console">
      <Rail active={active} />
      <div className="console-main">
        <header className="console-top">
          <div className="crumbs">
            <span className="muted">Tarnfield</span>
            <span className="muted">/</span>
            <strong>{crumb ?? "Queue"}</strong>
          </div>
          <label className="viewas">
            <span className="muted small">View as</span>
            <select value={person} onChange={change}>
              {Object.entries(people).map(([k, p]) => <option key={k} value={k}>{p.name}, {p.role}</option>)}
              <option value="restart">Restart the demo</option>
            </select>
          </label>
        </header>
        <div className="console-body">{children}</div>
      </div>
    </div>
  );
}
