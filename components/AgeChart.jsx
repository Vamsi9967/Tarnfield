// Shows every building's age against the limit in the appetite guide.
export default function AgeChart({ ages, limit }) {
  const max = limit + 10, x = (a) => `${(a / max) * 100}%`;
  return (
    <div className="agechart" role="img" aria-label={`${ages.length} buildings. The oldest is ${Math.max(...ages)} years old. The limit is ${limit}.`}>
      <div className="plot"><span className="over" style={{ left: x(limit) }} /><span className="limit" style={{ left: x(limit) }} />
        {ages.map((a, i) => <span key={i} className={a >= limit ? "dot at" : "dot"} style={{ left: x(a) }} />)}</div>
      <div className="axis small"><span style={{ left: 0 }} className="first">New</span>{[20, 40].map((a) => <span key={a} style={{ left: x(a) }}>{a} years</span>)}<span className="limit-text" style={{ left: x(limit) }}>{limit} years, the limit</span></div>
    </div>
  );
}
