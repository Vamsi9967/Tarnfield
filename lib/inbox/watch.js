// Watching a real mailbox.
//
// This is the piece that stands in for Tarnfield's shared inbox. It is
// ordinary software, not an agent: it notices a new email and hands the raw
// bytes to readSubmission. Nothing below knows what a submission is.
//
// RUN THIS ON YOUR OWN MACHINE ONLY.
// The deployed link is open to anyone who has it. A mailbox connected to it
// is a mailbox they can read. Use a throwaway account, never a personal one.
import { ImapFlow } from "imapflow";

export function inboxConfig(env = process.env) {
  const user = env.INBOX_USER;
  const pass = env.INBOX_PASSWORD;
  if (!user || !pass) return null;
  return {
    host: env.INBOX_HOST ?? "imap.gmail.com",
    port: Number(env.INBOX_PORT ?? 993),
    secure: true,
    auth: { user, pass },
    logger: false,
  };
}

// Every unread message in the folder, oldest first, as raw bytes. Marks each
// one read, so the same submission is never prepared twice.
export async function fetchNewMail(config, { folder = "INBOX", limit = 5 } = {}) {
  const client = new ImapFlow(config);
  const found = [];
  await client.connect();
  try {
    const lock = await client.getMailboxLock(folder);
    try {
      const unseen = await client.search({ seen: false });
      for (const uid of (unseen ?? []).slice(0, limit)) {
        const message = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true });
        if (!message?.source) continue;
        found.push({
          uid,
          from: message.envelope?.from?.[0]?.address ?? "unknown",
          subject: message.envelope?.subject ?? "(no subject)",
          date: message.envelope?.date ?? null,
          raw: message.source,
        });
        await client.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
  return found;
}
