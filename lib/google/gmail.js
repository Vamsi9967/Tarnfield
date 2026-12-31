// Reading a connected mailbox through Gmail's own API.
//
// Ordinary software, not an agent. It does two things: list the recent
// messages that could be a submission, and hand one message's raw bytes to
// the reader. It never decides what an email is - that is the Reader's job.
//
// Every call here is a GET. With a read only token nothing else is possible,
// which is the point.
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

async function get(path, access) {
  const response = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${access}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const why = problem?.error?.message ?? `Gmail answered ${response.status}.`;
    const error = new Error(why);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function mailboxAddress(access) {
  const profile = await get("/profile", access);
  return profile.emailAddress ?? null;
}

// The cheapest question Gmail answers: has anything at all changed?
//
// historyId moves whenever the mailbox does. Asking for it costs one unit,
// where listing messages costs sixty, so the screen can ask every few seconds
// without being a nuisance and only fetch the list when the answer changes.
export async function mailboxState(access) {
  const profile = await get("/profile", access);
  return {
    email: profile.emailAddress ?? null,
    historyId: profile.historyId ?? null,
    total: profile.messagesTotal ?? null,
  };
}

// The messages worth looking at: anything with a file attached that arrived
// recently, newest first. We do not filter on who sent it or what it says -
// the Reader works that out from the documents.
export async function recentWithAttachments(access, { limit = 12, days = 60 } = {}) {
  const query = encodeURIComponent(`has:attachment newer_than:${days}d -in:chats`);
  const list = await get(`/messages?q=${query}&maxResults=${limit}`, access);
  const ids = (list.messages ?? []).map((m) => m.id);

  const headers = "metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date";
  const messages = await Promise.all(
    ids.map(async (id) => {
      const m = await get(`/messages/${id}?format=metadata&${headers}`, access);
      const header = (name) =>
        m.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? null;
      return {
        id,
        from: header("from") ?? "unknown",
        subject: header("subject") ?? "(no subject)",
        date: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : header("date"),
        snippet: m.snippet ?? "",
      };
    }),
  );
  return messages;
}

// One message exactly as it was sent, headers and attachments and all. This is
// the same shape as a downloaded .eml, so readSubmission needs no new code.
export async function rawMessage(access, id) {
  const m = await get(`/messages/${id}?format=raw`, access);
  if (!m.raw) throw new Error("Gmail returned no message body.");
  return Buffer.from(m.raw, "base64url");
}
