export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const cookieOptions = {
  httpOnly: true, // Nothing in the browser talks to Supabase, so scripts never need the session.
  sameSite: "lax",
  secure: supabaseUrl?.startsWith("https"),
  path: "/",
} as const;

// Readable by the page so the right navigation shows before the session is checked.
// It is a display hint and grants nothing.
export const memberHint = "bodh_in";

export const isSessionCookie = (name: string) => name.startsWith("sb-") && name.includes("-auth-token");
