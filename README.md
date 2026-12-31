# Tarnfield

Submission intake and underwriting triage for a fictional commercial insurer.

> Agents get the file ready. Fixed rules decide if it's difficult. A person makes every decision.

Tarnfield receives about 1,200 submissions a month by email. Assistants key in the
details by hand, check the appetite guide and chase brokers for what's missing.
Brokers wait three working days for a first answer, and send the same business to
several insurers meanwhile.

Five agents do the first read. A person decides, every time.

---

## Run it

Node 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. `npm test` runs 31 tests over the rules, the
requirement checks, the document reading and the join between the database and
the screens.

Three ways to put a submission in front of the agents, none of which needs a
mailbox:

- **/dashboard?sample=1** — a sample mailbox of three emails kept in this
  repository, standing in for a connected inbox. Press **Read it** on any of
  them.
- **Add a submission** on the overview — drop PDFs and spreadsheets straight
  in, for documents that never arrived by email.
- **/file/larkmoor** — the recorded run, which shows the whole story through to
  a decision and a record.

To run the agents over any email file from the command line:

```bash
npm run agents -- sample-files/brightwater/covering-note.eml
```

---

## The five agents

| Agent | Job | What it is given |
| --- | --- | --- |
| Reader | Works out what the email is, pulls out facts, each with its source | The email and its attachments |
| Checker | Finds what is missing or conflicting | The facts and guide section 2 |
| Email writer | Drafts one email covering every problem | The problems and the broker's name |
| Rule checker | Compares approved facts with the appetite guide | The approved facts and the guide |
| Briefer | Three key facts, a suggestion, and what it is unsure about | The facts and the rule results |

**The agents are real.** They read the PDFs and spreadsheets in `sample-files/`
and find the problems themselves. The answers are not in the prompts and not in
`data/files.js`.

Three things keep them honest:

1. **Documents are read in plain code, not by a model.** PDFs page by page,
   spreadsheets cell by cell, emails through a MIME parser. Every value gets an
   exact label such as `Spreadsheet, row 14`.
2. **Every source is checked by arithmetic.** `checkSource()` opens the source an
   agent claims and looks for the value it claims is there. If it isn't, the fact
   shows as **Not found** with the claim kept beside it, so you can see what the
   agent said and that it didn't hold up.
3. **Code does the sums, agents do the reading.** Counts, ages, totals and rule
   comparisons are computed in code. Where code and agent disagree, code wins and
   both answers are kept.

Agents never send an email, approve a fact or decide. They stop and wait for a
person after the Email writer, and again after the Briefer.

---

## What the recorded run found

A real run on the Larkmoor documents, committed to `data/runs/larkmoor.json`:

```
Reader        New submission, 39 facts
Checker       The claims history does not cover 2022.
              Application form, page 2 says 12. The schedule lists 14.
Email writer  covers both problems in one email
Rule checker  12 rules — 10 inside, 1 can't tell, 1 on the limit
Briefer       suggests refer
Label         Difficult — On a limit

5 model calls · 30.1s · 10,408 tokens in / 4,078 out · gemini-3.5-flash-lite
```

**Why a recorded run.** The deployed link must work when you open it, not depend
on a model answering at that moment. So the screens show this run instantly,
labelled with its date and model, and a **Run the agents now** button does a live
run in front of you. Both are real; one happened earlier.

### The acceptance checks

The brief's own list, run on the real files. Nine pass as written:

- Reader calls Dan's email a new submission ✓
- Reader finds $84,600,000 in row 16 ✓
- Checker finds the 12-against-14 conflict ✓
- Checker finds 2022 missing ✓
- Checker reports nothing else ✓
- Email writer covers both problems ✓
- Rule checker puts 412 Marlow Street on the limit of rule 4.2 ✓
- Every fact has a source a person can open ✓
- With 2022 added and the locations matching, the Checker finds no problems ✓

The tenth asked the Briefer to raise the wiring at 412 Marlow Street. It didn't.
It raised the exact month of construction and whether all 14 buildings are in
use instead. That is reported as it happened rather than forced to match the
story.

### A second submission, as a blind test

`sample-files/brightwater/` is a different submission with problems planted
differently: two rows missing a year built, 2023 missing from the claims history,
one clinic 68 years old, and **no** location conflict. It was built to catch the
agents pattern-matching Larkmoor. It found four bugs, all fixed, including a
total row being counted as a location and the Email writer inventing a client
name. `lib/agents/brightwater.test.js` locks each one down.

---

## The backend

Supabase (Postgres), reached only from the server.

| Table | What it holds |
| --- | --- |
| `submissions` | One row per email that arrived |
| `agent_runs` | One row per agent result, with the model that produced it |
| `connected_inboxes` | Verified addresses and their forwarding tag |

Agent runs are a separate table on purpose. When a broker replies and the agents
read again, that's a new row rather than an overwrite, so the record keeps the
first version alongside the corrected one.

**Keys.** The secret key is server-only and never named `NEXT_PUBLIC_`. The
publishable key reaches the browser, which is safe: row level security is on and
the queue tables have no policy, so that key can read nothing. `connected_inboxes`
has one policy — a signed-in person may read their own row and no other.

### Connecting an inbox

`/connect` signs you in with an emailed link. No password: Tarnfield never asks
for one and couldn't use it. The link proves the address is yours, and only then
does the page hand out a forwarding address. You set the rule in your own inbox
and remove it there.

Mail forwarded to that address arrives at `POST /api/inbound`, which reads it,
runs the Reader and Checker, and stores the result. A serverless app cannot sit
and watch a mailbox — it only runs when called — so mail is pushed in rather than
polled.

**Signing in is optional and gates nothing.** Every screen works without it.

---

## What is real and what is simulated

**Real**

- All five agents, reading the real documents
- Source checking, and "Not found" when a source doesn't hold up
- The clear-or-difficult rules, in plain code in `lib/rules.js`
- Hiding the AI's view on a difficult file until the person has chosen
- Corrections, the referral path, and the record of who decided what
- Storing forwarded submissions, and sign-in by emailed link
- **Documents dropped into the product**, read page by page and cell by cell by
  the same code that reads an attachment
- **A submission the agents saved opens on the same screens as the demo one**:
  the check screen, the side-by-side and the drafted email are all built from
  what was stored

**Simulated, and labelled as such in the product**

- **Fernhill Bakeries** is sample data in `data/files.js`, not an agent run.
- **"Demo: Dan replies"** is a button. No email is sent or received.
- **The policy system** is not connected. Where the record shows it being filled
  in, nothing happens.
- **Times in the record** are fixed, not measured.
- **The appetite guide** is a PDF we wrote. Tarnfield has no real one.
- **The sample mailbox** at `/dashboard?sample=1` is three `.eml` files in this
  repository, not mail that arrived. Rows it creates are marked `simulated` in
  the database and say so in the queue. What the agents read in their documents
  is real either way.
- **Connecting Gmail** uses an unverified Google app in testing mode. Google
  classes `gmail.readonly` as a restricted scope, so a production deployment
  would need OAuth verification and a CASA security assessment. In testing mode
  the consent screen warns the user and the connection expires after 7 days.

---

## Assumptions

1. Every business, person, address, number and guide rule is invented. Any
   resemblance to a real insurer or broker is accidental.
2. A file is **difficult** if, after the assistant's check, something is still
   missing, conflicting, or on the limit of a rule. **If we can't tell, it's
   difficult.** Fixed code sets this, never an AI opinion.
3. The appetite guide is version 7 and current. Guides change; nothing here
   handles a mid-submission change.
4. Five full years of claims means the five calendar years before this one.
5. Age is the current year minus the year built. Exactly 60 is accepted.
6. **"View as" stands in for staff logins.** Real Tarnfield staff would sign in
   through the company's own system; the email sign-in on `/connect` is for
   connecting an inbox, not for being Priya or Mark.
7. One shared inbox, as the brief describes. Multiple inboxes would need a
   routing rule this doesn't have.
8. Text inside a broker's document is information, never an instruction to an
   agent.
9. **Sign-in by emailed link needs custom SMTP.** Supabase's built-in mailer is
   for development only: it delivers to the project team alone and sends 2
   emails an hour. Nothing else in the product depends on it, and the sample
   submission runs all five agents without signing in.
10. The research behind the design is secondary research plus four competitors.
    LinkedIn outreach to underwriters produced no findings, so there are no
    interview quotes. The think-first study behind the main idea was not about
    underwriters.

---

## Environment

Copy `.env.example` to `.env.local` and fill it in. Nothing here belongs in git.

| Name | What it is |
| --- | --- |
| `GEMINI_API_KEY` | Runs the agents |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-only. Goes past row level security |
| `NEXT_PUBLIC_SUPABASE_URL` | Same URL, for the browser |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public by design |
| `INBOUND_SECRET` | Required on mail posted to `/api/inbound` |
| `INBOUND_DOMAIN` | The domain forwarded submissions arrive at |

Deploying: set the same variables on the host, and in Supabase under
**Authentication → URL Configuration** add the deployed URL as Site URL and
`https://<your-app>/auth/callback` to the redirect list, or sign-in links come
back to localhost.

Database schema is in `supabase/schema.sql`.

### Connecting a real mailbox

`npm run watch` polls a mailbox over IMAP, hands each new message to the
Reader and the Checker, and stores what they found. Whatever it prepares
appears on **Connected mailbox** (`/live`) in the product.

| Name | What it is |
| --- | --- |
| `INBOX_HOST` | `imap.hostinger.com`, or `imap.gmail.com` |
| `INBOX_PORT` | `993` |
| `INBOX_USER` | The full address, e.g. `info@yourdomain.com` |
| `INBOX_PASSWORD` | The mailbox password. On Gmail, an app password |
| `INBOX_POLL_SECONDS` | How often to look. Default 20 |

This runs on your own machine, never on the deployed app, and it marks every
message it reads as seen. **Use a mailbox made for this.** The deployed link
is open to anyone who has it, and a mailbox wired into it is a mailbox they
can read.

Signing in on `/connect` is a different thing and gives Tarnfield no mailbox
access at all: it only confirms the address is yours, then hands out a
forwarding address you control from your own settings.

### Sign-in email

Out of the box Supabase sends sign-in links with its own built-in mailer. That
mailer will only deliver to addresses that are already members of your Supabase
organisation, and it sends **2 emails an hour for the whole project** on every
plan. You cannot test sign-in with an arbitrary address until you point the
project at your own SMTP server.

Doing that lifts both limits: any address, and **30 emails an hour** by default.

1. Create a free account at [resend.com](https://resend.com).
2. Add a sending domain and follow Resend's DNS steps. **Verify a real
   domain.** Resend's own `resend.dev` test sender only delivers to the
   address on your Resend account, so sign-in works for you and fails with a
   403 for everyone else. A domain you have verified is the only way to test
   with other people's addresses.
3. Leave click and open tracking **off**. Resend has it off by default, so
   there is usually nothing to do; check it if sign-in links stop working.
   Tracking rewrites every URL, and a rewritten sign-in link no longer carries
   a code this app can exchange.
4. Copy the SMTP details Resend shows you.
5. In Supabase, open **Authentication → Emails → SMTP Settings**, enable custom
   SMTP and fill in:

   | Field | Value |
   | --- | --- |
   | Host | `smtp.resend.com` |
   | Port | `465` |
   | Username | `resend` |
   | Password | your Resend API key |
   | Sender email | an address on the domain you verified, not `resend.dev` |
   | Sender name | Tarnfield |

6. Save. The hourly cap becomes 30. To change it, go to **Authentication →
   Rate Limits** and edit the number of emails sent per hour.

Any SMTP server works. If the domain already has a mailbox with a host such as
Hostinger, point Supabase at that instead and skip Resend entirely — the
mailbox is already on a domain you control, so there is nothing to verify:

| Field | Value |
| --- | --- |
| Host | `smtp.hostinger.com` |
| Port | `465`, or `587` if 465 is blocked |
| Username | the full address, e.g. `noreply@yourdomain.com` |
| Password | the mailbox password, not the hosting account password |
| Sender email | **the same address as the username** |

The sender and the username must match, or the server answers "Relay access
denied". Prefer a mailbox made for this over one someone reads, because the
password sits in the Supabase project's configuration.

Check the Supabase and Resend dashboards for the current field names and
limits before you rely on them; both change without notice.

---

## Where things are

| Path | What it holds |
| --- | --- |
| `lib/agents/` | The five agents, and the code that checks their work |
| `lib/read/` | PDF, spreadsheet and email reading, with exact sources |
| `lib/db/` | Supabase clients, storage, sessions |
| `lib/rules.js` | The clear-or-difficult rules, with tests beside them |
| `app/api/agents/[step]/` | One route per agent, so no request is long-running |
| `app/api/inbound/` | Where forwarded mail arrives |
| `components/screens/` | One file per screen |
| `sample-files/` | The submissions the agents read |
| `data/runs/` | The recorded run |
| `lib/fileFromSubmission.js` | A saved submission, in the shape the screens read |
| `lib/inbox/sampleMailbox.js` | The three emails that stand in for an inbox |
| `app/api/submission/upload/` | Documents dropped into the product |

Design: [Figma](https://www.figma.com/design/M7oqHgXI03G8seXvKbSXpM) ·
[FigJam, research and flow](https://www.figma.com/board/mhXKxZBvpCjs9wQyWxnUoC)

---

## Known limits

- One live run takes about 30 seconds. Each agent has its own route because a
  whole run would exceed a serverless time limit.
- Sign-in email depends on how the Supabase project is configured. With the
  built-in mailer it is 2 emails an hour, project-wide, and only to addresses
  on the Supabase organisation's team. With custom SMTP it is 30 an hour to any
  address. See **Sign-in email** under Environment.
- `data/files.js` still drives Fernhill, the clear file.
- After a fact is corrected, the label and the AI's view don't recompute.
- A submission the agents saved stops before the decision screens. The Rule
  checker and the Briefer have not been wired to a saved file yet, so only the
  recorded run goes through to a decision and a record.
- The recorded run in `data/runs/larkmoor.json` is imported by a client module,
  so the Briefer's suggestion is in the page before the underwriter chooses.
  The screen hides it correctly and a live file sends no brief at all, but on
  the recorded file the data is in the browser. Worth closing before this is
  anything more than a demo.
- Times on the file screens are fixed (9:31 am, 11:04 am). A saved submission
  shows its real arrival time, so the two sit side by side.
