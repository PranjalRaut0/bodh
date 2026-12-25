import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { memberHint } from "@/lib/supabase/env";
import { memberDb } from "@/lib/supabase/server";

// Used once the hosted project asks people to confirm their email.
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  if (token && type) {
    const { error } = await (await memberDb()).auth.verifyOtp({ type, token_hash: token });
    if (!error) {
      const response = NextResponse.redirect(new URL("/home", request.url));
      response.cookies.set(memberHint, "1", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
      return response;
    }
  }
  return NextResponse.redirect(new URL("/sign-in", request.url));
}
