"use client";
// The small parts every screen shares. They match the Parts page in Figma.
import Link from "next/link";
import { useOpenDocument } from "@/components/Documents";

export const Button = ({ kind = "primary", wide, className = "", ...props }) => <button type="button" className={`btn ${kind} ${wide ? "wide" : ""} ${className}`} {...props} />;
export const Tag = ({ tone = "neutral", children }) => <span className={`tag ${tone}`}>{children}</span>;
export const Card = ({ className = "", ...props }) => <section className={`card ${className}`} {...props} />;

export const Source = ({ children }) => {
  const open = useOpenDocument();
  return (
  <button type="button" className="source" onClick={() => open(children)}>
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 1.75h5.2L12.5 5v9.25H4V1.75Z M9 1.75V5.2h3.5" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
    {children}
  </button>
  );
};

export const OpenDocuments = () => {
  const open = useOpenDocument();
  return <Button kind="secondary" onClick={() => open()}>Open documents</Button>;
};

// A list where only one answer can be picked. Nothing is picked at the start.
export const Choices = ({ legend, name, options, value, onChange, big }) => (
  <fieldset className="choices">
    <legend className={big ? "h2" : "h3"}>{legend}</legend>
    {options.map(([key, text]) => (
      <label key={key} className={value === key ? "choice on" : "choice"}>
        <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />
        {text}
      </label>
    ))}
  </fieldset>
);

// Facts the person taps to say what mattered. More than one can be picked.
export const Chips = ({ legend, options, value, onChange }) => (
  <fieldset className="chips">
    <legend className="h3">{legend}</legend>
    {options.map((o) => {
      const on = value.includes(o);
      return <button key={o} type="button" aria-pressed={on} className={on ? "chip on" : "chip"} onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}>{o}</button>;
    })}
  </fieldset>
);

export const FileHeader = ({ crumb, crumbHref, name, tag, tone, sub, children }) => (
  <header className="file-header">
    <div>
      <p className="small muted"><Link href={crumbHref || "/queue/check"}>{crumb[0]}</Link> / {crumb[1]}</p>
      <h1>{name} <Tag tone={tone}>{tag}</Tag></h1>
      <p className="muted">{sub}</p>
    </div>
    {children}
  </header>
);

export const FactRows = ({ facts }) => (
  <ul className="rows">
    {facts.map((f) => (
      <li key={f.title}>
        <div className="grow"><strong>{f.title}</strong><p className="muted">{f.text}</p></div>
        {f.source ? <Source>{f.source}</Source> : <Tag tone="warn">Not found</Tag>}
      </li>
    ))}
  </ul>
);
