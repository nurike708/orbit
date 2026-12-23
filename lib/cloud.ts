import { createBrowserClient } from "@supabase/ssr";
import type { Space } from "./model";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db =
  process.env.NEXT_PUBLIC_ENABLE_ACCOUNTS === "true" && url && key
    ? createBrowserClient(url, key)
    : null;
export async function rpc(name: string, args: Record<string, unknown> = {}) {
  if (!db) throw Error("Connect Supabase first");
  const { data, error } = await db.rpc(name, args);
  if (error) throw Error(error.message);
  return data;
}
export async function loadSpaces() {
  return (await rpc("orbit_read")) as Space[];
}
