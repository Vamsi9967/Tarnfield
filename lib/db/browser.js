// The Supabase client the browser uses, for sign-in only.
//
// This one carries the publishable key, which Next.js inlines into the
// JavaScript it serves. That is safe: the key can only do what row level
// security allows it to, and on the queue tables that is nothing.
"use client";
import { createBrowserClient } from "@supabase/ssr";

let client;

export function browserDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  if (!client) client = createBrowserClient(url, key);
  return client;
}

export function authConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}
