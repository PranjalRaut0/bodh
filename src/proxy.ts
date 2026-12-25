import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, isSessionCookie, memberHint, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const membersOnly = /^\/(home|research|create|notifications|settings|moderation|me)(\/|$)|^\/projects\/?$|^\/c\/[^/]+\/edit/;

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  let response = NextResponse.next({ request });
  let signedIn = false;

  // Visitors have no session cookie and skip this entirely.
  if (request.cookies.getAll().some((c) => isSessionCookie(c.name))) {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }

  if (!signedIn && request.cookies.has(memberHint)) response.cookies.delete(memberHint);

  const redirectTo = !signedIn && membersOnly.test(pathname)
    ? `/sign-in?next=${encodeURIComponent(pathname + search)}`
    : signedIn && pathname === "/" ? "/home" : null;
  if (redirectTo) {
    const redirect = NextResponse.redirect(new URL(redirectTo, request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|txt|xml)$).*)"],
};
