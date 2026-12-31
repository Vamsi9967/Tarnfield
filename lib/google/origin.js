// The address the browser actually used.
//
// Behind Vercel's proxy request.url can say localhost, and a redirect URI that
// does not match the one on the Google client to the character is refused.
export function originOf(request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}
