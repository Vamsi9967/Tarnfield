# Deploying Tarnfield

Two steps. Nothing here contains a key; the values stay with you.

## 1. The repository

```bash
gh auth login
```

Then, from the project folder:

```bash
gh repo create tarnfield --source . --private --push
```

Use `--public` instead of `--private` if you want the people assessing this to
read the code without being invited.

## 2. Vercel

Import the repository at https://vercel.com/new, or let the project be created
for you and deployed from the branch.

## 3. Environment variables

Add these in **Vercel → Project → Settings → Environment Variables**, for
Production and Preview. Copy each value from your own `.env.local`.

| Name | Needed for | Without it |
| --- | --- | --- |
| `GEMINI_API_KEY` | All five agents | The recorded run still shows; reading anything new fails with a message |
| `SUPABASE_URL` | Storing submissions | Nothing is saved; files cannot be opened from the queue |
| `SUPABASE_SECRET_KEY` | Storing submissions | As above |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser sign-in | Sign-in is unavailable |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser sign-in | As above |

Optional:

| Name | Needed for |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Connecting a Gmail inbox |
| `GOOGLE_CLIENT_SECRET` | Connecting a Gmail inbox |
| `INBOUND_SECRET` | Accepting forwarded mail at `/api/inbound` |
| `AGENT_MODEL` | Choosing a model other than the default |

The two `NEXT_PUBLIC_` values are built into the JavaScript the browser
downloads, by design. The others are server-only and must never be given a
`NEXT_PUBLIC_` name.

## 4. Google, after the first deploy

If you add the Google variables, the OAuth client needs the deployed callback
URL added to its **Authorized redirect URIs**:

```
https://<your-deployment>.vercel.app/api/google/callback
```

The app stays an unverified test app, so add your own Google account under
**Test users**. See the Google note in README.md for why verification is out of
scope here.

## What works with no variables at all

- `/file/larkmoor` — the recorded run, all the way through to a decision and a
  record
- `/connect` — the welcome and the agent tour

Everything else tells you what is missing rather than failing silently.
