// What the five agents do, shown with real fragments of the Larkmoor sample.
//
// Everything quoted here is sample data from data/files.js. Nothing is live,
// and nothing is a claim about a real insurer, broker or building.
import { Tag } from "@/components/ui";
import { FileText, GitCompare, PenLine, Scale, Lightbulb } from "lucide-react";

// A fact as the Reader records it: a value and the exact place it came from.
const Fact = ({ name, value, source }) => (
  <div className="tour-fact">
    <span className="tour-fact-name">{name}</span>
    <span className="tour-fact-value">{value}</span>
    <span className="tour-fact-source">{source}</span>
  </div>
);

export const agents = [
  {
    id: "reader",
    name: "Reader",
    row: "Reads the email and its files, and records where each fact came from.",
    icon: FileText,
    heading: "Every fact keeps its source",
    body: "The Reader works out what an email is, then reads the attachments page by page and cell by cell. Each fact it records carries the document and the page, row or cell it sat in, so an underwriter can open the source and see it for themselves. If something is not in the documents, the Reader says so rather than guessing.",
    preview: (
      <div className="tour-stack">
        <Fact name="Total insured value" value="$84.6M" source="Spreadsheet, row 16" />
        <Fact name="Oldest building" value="412 Marlow Street, Dayton. Built 1966." source="Spreadsheet, row 14" />
        <Fact name="Sprinklers" value="In all 14 buildings" source="Spreadsheet, column H" />
      </div>
    ),
  },
  {
    id: "checker",
    name: "Checker",
    row: "Finds what is missing and what does not match.",
    icon: GitCompare,
    heading: "Two problems, both pointed at a document",
    body: "The Checker compares the facts against what a submission must include. It reports only what it can point at. On the Larkmoor file it finds two things: the documents disagree about how many locations there are, and a year is missing from the claims history.",
    preview: (
      <div className="tour-stack">
        <div className="tour-problem">
          <Tag tone="bad">Doesn&rsquo;t match</Tag>
          <p>The form says 12 locations. The spreadsheet lists 14.</p>
          <span className="tour-fact-source">Application form, page 2 and spreadsheet, rows 2 to 15</span>
        </div>
        <div className="tour-problem">
          <Tag tone="warn">Missing</Tag>
          <p>2022 is not in the claims history.</p>
          <span className="tour-fact-source">Claims history, page 1</span>
        </div>
      </div>
    ),
  },
  {
    id: "email",
    name: "Email writer",
    row: "Drafts one email to the broker covering every problem.",
    icon: PenLine,
    heading: "One email, not three over three days",
    body: "Every problem the Checker found goes into a single draft. The assistant reads each one against the documents first, and only she sends it. The agent writes the draft and stops.",
    preview: (
      <div className="tour-email">
        <div className="tour-email-head">
          <span>To</span><span>Dan Hollis, Hollis Reed</span>
          <span>Subject</span><span>Larkmoor Hotel Group &mdash; two questions</span>
        </div>
        <p>
          Thanks for sending Larkmoor over. Two things before we can quote. The
          application form gives 12 locations and the schedule lists 14 &mdash;
          could you confirm which is right? And the claims history covers 2021,
          2023, 2024 and 2025, but not 2022.
        </p>
        <span className="tour-draft">Draft. Priya sends it.</span>
      </div>
    ),
  },
  {
    id: "rules",
    name: "Rule checker",
    row: "Compares the approved facts with the appetite guide.",
    icon: Scale,
    heading: "On the limit is not the same as outside",
    body: "Once the assistant has approved the facts, each one is checked against Tarnfield's appetite guide. 412 Marlow Street was built in 1966, which makes it 60. The guide accepts buildings up to 60, so it sits exactly on the limit. The underwriter sees that, not a pass or a fail.",
    preview: (
      <div className="tour-stack">
        <div className="tour-rule"><span>1.2</span><span className="grow">State is Ohio</span><Tag>Inside</Tag></div>
        <div className="tour-rule"><span>1.3</span><span className="grow">$84.6M of $150M</span><Tag>Inside</Tag></div>
        <div className="tour-rule"><span>3.1</span><span className="grow">3 claims of 6</span><Tag>Inside</Tag></div>
        <div className="tour-rule on"><span>4.2</span><span className="grow">Oldest building is 60</span><Tag tone="warn">On the limit</Tag></div>
      </div>
    ),
  },
  {
    id: "briefer",
    name: "Briefer",
    row: "Prepares the key facts, and says what it is not sure about.",
    icon: Lightbulb,
    heading: "It says what it does not know",
    body: "The Briefer puts the three facts that matter in front of the underwriter, together with what it could not find. On a difficult file its own view stays hidden until the underwriter has made a first choice and said why. The person decides either way.",
    preview: (
      <div className="tour-stack">
        <div className="tour-key">
          <strong>412 Marlow Street is 60 years old</strong>
          <p>It was one of the two locations missing from the form.</p>
          <span className="tour-fact-source">Spreadsheet, row 14</span>
        </div>
        <div className="tour-key">
          <strong>A kitchen fire in 2024 cost $168,000</strong>
          <p>The largest of 3 claims in five years.</p>
          <span className="tour-fact-source">Claims history, page 2</span>
        </div>
        <div className="tour-key unsure">
          <strong>Nothing says when the wiring was replaced</strong>
          <p>We looked in every document. The guide doesn&rsquo;t ask for it.</p>
          <span className="tour-fact-source">Not found</span>
        </div>
      </div>
    ),
  },
];
