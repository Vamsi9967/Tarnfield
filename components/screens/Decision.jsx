"use client";
// Screens 08, 09, 10 and 11. Our main idea lives here.
// Clear file: the AI's view shows straight away.
// Difficult file: the person chooses first, and only then sees the AI's view.
import { useState } from "react";
import AgeChart from "@/components/AgeChart";
import { AGE_LIMIT, THIS_YEAR } from "@/data/files";
import { buildingAges } from "@/lib/rules";
import { Button, Card, Chips, Choices, FactRows, FileHeader, OpenDocuments, Source } from "@/components/ui";

const OPTIONS = [["Quote", "Quote"], ["Decline", "Decline"], ["Refer", "Refer to someone senior"]];
const SENIOR = "Helen Ortiz";

export default function Decision({ file, go, setPerson }) {
  const { data, progress, label, rule, update } = file;
  const senior = ["referred", "seniorCompare"].includes(progress.stage);
  const first = senior ? progress.seniorFirst : progress.first;   // choice made before the AI's view
  const difficult = label === "Difficult";
  const showAI = !difficult || Boolean(first);
  const corrected = Object.entries(progress.corrections);
  const ages = buildingAges(data, THIS_YEAR);

  const reveal = (choice, mainFact) => senior
    ? update({ stage: "seniorCompare", seniorFirst: { choice, mainFact } }, ["2:04 pm", "Helen", `Chose ${choice.toLowerCase()}, then saw the AI's view.`])
    : update({ stage: "compare", first: { choice, mainFact } }, ["11:20 am", "Mark", `Chose ${choice.toLowerCase()}, then saw the AI's view.`]);

  const save = ({ choice, mattered, note }) => {
    if (senior) { update({ stage: "decided", outcome: choice, decidedBy: SENIOR, decidedAt: "2:10 pm", seniorFinal: { choice, mattered, note } }, ["2:10 pm", "Helen", `Decided to ${choice.toLowerCase()}.`]); setPerson("owen"); go(`/records/${data.id}`); return; }
    if (choice === "Refer") { update({ stage: "referred", final: { choice, mattered, note } }, ["11:24 am", "Mark", `${first?.choice === "Refer" ? "Kept refer" : "Chose refer"} and sent it to ${SENIOR}.`]); setPerson("helen"); go("/queue/referred"); return; }
    update({ stage: "decided", outcome: choice, decidedBy: "Mark Ellison", decidedAt: "11:24 am", final: { choice, mattered, note } }, ["11:24 am", "Mark", `Decided to ${choice.toLowerCase()}.`]); setPerson("owen"); go(`/records/${data.id}`);
  };

  const tag = senior ? ["Referred by Mark", "warn"] : difficult ? ["Difficult file", "warn"] : ["Clear file", "ok"];
  return (
    <>
      <FileHeader crumb={["Queue", senior ? "Referred" : "Ready for decision"]} crumbHref={senior ? "/queue/referred" : "/queue/ready"} name={data.name} tag={tag[0]} tone={tag[1]} sub={data.summary}><OpenDocuments /></FileHeader>
      <div className="cols side">
        <div className="stack loose">
          {senior && <Card className="pad mine"><p className="strong action">Why Mark sent this to you</p><p className="quote">{progress.final.note ? `"${progress.final.note}"` : "Mark didn't add a note."}</p><p className="muted">What mattered to him: {progress.final.mattered.join(", ").toLowerCase()}.</p></Card>}
          {corrected.length > 0 && <Card className="pad"><h3>Priya corrected {corrected.length === 1 ? "a fact" : `${corrected.length} facts`}</h3>{corrected.map(([k, c]) => <p key={k}><span className="muted">{data.facts.find((f) => f.id === k).name}:</span> {c.now} <span className="muted">(was: {c.was})</span></p>)}{showAI && <p className="small muted">The AI's sample view was written before this change. The real agents will read the corrected facts.</p>}</Card>}
          {showAI && difficult && <Compare who={senior ? "Helen" : "Mark"} first={first} ai={data.ai} />}
          {showAI && !difficult && <AIView ai={data.ai} />}
          {!senior && !first && difficult && (
            <Card className="pad stack"><h2>{rule.reasons.includes("On a limit") ? "One building is right on the age limit" : rule.reasons.length ? "Some questions are still open" : "You marked this file difficult"}</h2>
              <p className="muted">{rule.reasons.includes("On a limit") ? "The guide accepts buildings up to 60 years old. 412 Marlow Street was built in 1966, so it is 60. The other 13 are 34 or younger." : progress.override?.why}</p>
              {progress.openProblems?.length > 0 && <p><strong>Also still open:</strong> the number of locations (12 or 14), and the claims history for 2022.</p>}
              <AgeChart ages={ages} limit={AGE_LIMIT} />
              <div className="actions"><Source>Appetite guide, rule 4.2</Source>{data.keyFacts?.[0]?.source && <Source>{data.keyFacts[0].source}</Source>}</div></Card>)}
          {!difficult && data.checks && <section className="stack"><h2>Why this file is clear</h2><FactRows facts={data.checks} /></section>}
          {(senior || !first) && (difficult || !data.checks) && <section className="stack"><h2>{senior ? "The facts behind it" : "Three facts that could change your decision"}</h2><FactRows facts={data.keyFacts ?? []} /></section>}
        </div>
        {showAI ? <Final key={progress.stage} data={data} first={difficult ? first : null} senior={senior} onSave={save} /> : <First key={progress.stage} data={data} senior={senior} onReveal={reveal} />}
      </div>
    </>
  );
}

function First({ data, senior, onReveal }) {
  const [choice, setChoice] = useState(null);
  const [mainFact, setMainFact] = useState(null);
  return (
    <Card className="pad panel">
      <Choices big legend="What would you do?" name="first" options={senior ? OPTIONS.slice(0, 2) : OPTIONS} value={choice} onChange={setChoice} />
      <Choices legend="Which fact matters most?" name="main" options={(data.mainFacts ?? []).map((f) => [f, f])} value={mainFact} onChange={setMainFact} />
      <Button wide disabled={!choice || !mainFact} onClick={() => onReveal(choice, mainFact)}>See the AI's view</Button>
      <div className="hidden-ai"><strong>The AI has a view on this file</strong><p className="muted">{senior ? "You'll see it after you choose, the same as Mark did." : "You'll see it after you choose, so your first opinion stays your own."}</p></div>
    </Card>
  );
}

function Final({ data, first, senior, onSave }) {
  const [choice, setChoice] = useState(first?.choice ?? null); // on a clear file, nothing is picked
  const [mattered, setMattered] = useState([]);
  const [note, setNote] = useState("");
  const base = senior ? OPTIONS.slice(0, 2) : OPTIONS;
  const options = first ? base.map(([k]) => [k, k === first.choice ? `Keep ${k.toLowerCase()}` : `Change to ${k.toLowerCase()}`]) : base;
  const refer = choice === "Refer";
  const ready = choice && mattered.length > 0;
  return (
    <Card className="pad panel">
      <Choices big legend={first ? "Your final decision" : "Your decision"} name="final" options={options} value={choice} onChange={setChoice} />
      <Chips legend="Tap the facts that mattered" options={data.chips ?? []} value={mattered} onChange={setMattered} />
      {refer && <p><span className="h3">Send to</span><br />Helen Ortiz, senior underwriter</p>}
      <label className="field"><span className="h3">Anything to add?</span><textarea rows={3} placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <Button wide disabled={!ready} onClick={() => onSave({ choice, mattered, note: note.trim() })}>{refer ? "Save and refer to Helen" : "Save decision"}</Button>
      {!ready && <p className="small muted">{choice ? "Tap at least one fact that mattered." : "Choose one to save. Nothing is picked for you."}</p>}
    </Card>
  );
}

const AIView = ({ ai }) => <Card className="pad ai"><p className="strong muted">The AI suggests</p><p className="figure">{ai.answer}</p><p>{ai.why}</p></Card>;

function Compare({ first, ai }) {
  const same = first.choice === ai.answer;
  return (
    <>
      <div className="two">
        <Card className="pad mine"><p className="strong action">You chose</p><p className="figure">{first.choice}</p><p className="small strong muted">Main fact</p><p>{first.mainFact}</p></Card>
        <Card className="pad ai"><p className="strong muted">The AI suggests</p><p className="figure">{ai.answer}</p><p className="small strong muted">Why</p><p>{ai.why}</p><p className="small strong muted">Not sure about</p><p>{ai.unsure}</p></Card>
      </div>
      <Card className="pad stack"><h2>{same ? "You agree" : "Where you differ"}</h2>
        <p>{same ? `You both said ${ai.answer.toLowerCase()}. Check that you agree for the right reason: your main fact was ${first.mainFact.toLowerCase()}.` : `You chose ${first.choice.toLowerCase()} because of ${first.mainFact.toLowerCase()}. The AI chose ${ai.answer.toLowerCase()}. Its reasons are above.`}</p></Card>
    </>
  );
}
