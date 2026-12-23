import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const login = () => NextResponse.redirect(new URL("/auth", request.url));
  if (!url || !key) return login();
  let response = NextResponse.next({ request });
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items) {
        items.forEach((c) => request.cookies.set(c.name, c.value));
        response = NextResponse.next({ request });
        items.forEach((c) => response.cookies.set(c.name, c.value, c.options));
      },
    },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return login();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/app/:path*"] };
