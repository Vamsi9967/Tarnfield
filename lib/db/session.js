// Reading the signed-in person on the server.
//
// The session lives in cookies, so a server component or route handler can ask
// who this is without a round trip to the browser. The publishable key is the
// right one here: we want to act AS that person, not past them.
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export async function sessionClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // In a server component cookies cannot be written. That is not an
        // error: the middleware and the callback route handle refreshing.
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {}
      },
    },
  });
}

// Who is signed in, or null. Always asks Supabase rather than trusting the
// cookie: a cookie can be edited, a verified token cannot.
export async function currentUser() {
  const client = await sessionClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data?.user) return null;
  return { id: data.user.id, email: data.user.email };
}
