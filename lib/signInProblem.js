// Every sign-in problem a visitor can see, in one place and in our own voice.
//
// Supabase returns its own wording ("Email rate limit exceeded"), which tells
// a visitor nothing they can act on. Each message below names what happened
// and what to do instead. Nothing here apologises, and nothing is vague.
//
// The sample submission is the way out of most of these: it runs all five
// agents and needs no sign-in at all.

const sample = "Open the sample submission to see all five agents without signing in.";

// Short codes our own /auth/callback sends, so all the copy lives here.
const ours = {
  // Connecting a mailbox through Google.
  nogoogle: `This deployment has no Google client, so a mailbox cannot be connected. ${sample}`,
  refused: "You said no on Google's screen, so nothing was connected. Nothing in your mailbox changed.",
  state: "That answer did not match the request we made, so we ignored it. Press Connect Gmail again.",
  exchange: "Google would not finish the connection. Press Connect Gmail and try again.",
  expired: "That link has expired, or it was already used. Ask for a new one.",
  nocode: "That link is missing its code. Ask for a new one.",
  noauth: `Sign-in is not set up on this deployment. ${sample}`,
};

export function signInProblem(raw) {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (ours[text]) return ours[text];

  const said = text.toLowerCase();

  // The built-in Supabase mail service sends two an hour, for the whole project.
  if (said.includes("rate limit") || said.includes("too many requests"))
    return `This demo can send two sign-in emails an hour, and that hour is used up. Try again later, or open the sample submission \u2014 it needs no sign-in.`;

  // Without custom SMTP, Supabase only delivers to the project's own team.
  if (said.includes("not authorized") || said.includes("not authorised"))
    return `This demo can only email addresses on the Tarnfield team. ${sample}`;

  if (said.includes("unable to validate email") || (said.includes("invalid") && said.includes("email")))
    return "That address doesn't look right. Check it and try again.";

  if (said.includes("signups not allowed") || said.includes("signup_disabled") || said.includes("signups are disabled"))
    return `Sign-in is closed on this deployment. ${sample}`;

  // Supabase accepted the request but its SMTP server refused the message.
  // Almost always the sender address, the domain's verification, or the
  // credentials in Authentication > Emails > SMTP Settings.
  if (said.includes("error sending") || said.includes("unexpected_failure") || said.includes("smtp"))
    return `The mail server refused the sign-in email. Check the sender address and SMTP settings, or open the sample submission \u2014 it needs no sign-in.`;

  if (said.includes("failed to fetch") || said.includes("network") || said.includes("load failed"))
    return "Sign-in isn't responding. Check your connection and try again.";

  return `Sign-in didn't go through. Try again in a moment, or open the sample submission \u2014 it needs no sign-in.`;
}
