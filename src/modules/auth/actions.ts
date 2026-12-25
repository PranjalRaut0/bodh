"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountTypes } from "@/config/site";
import { safeNext, text, type ActionState } from "@/lib/forms";
import { memberHint } from "@/lib/supabase/env";
import { memberDb } from "@/lib/supabase/server";

async function remember() {
  (await cookies()).set(memberHint, "1", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
}

export async function signUp(_: ActionState, data: FormData): Promise<ActionState> {
  const name = text(data, "name");
  const type = text(data, "account_type");
  const password = String(data.get("password") ?? "");
  if (!name || name.length > 80) return { error: "Enter your name, up to 80 characters." };
  if (!Object.hasOwn(accountTypes, type)) return { error: "Choose what describes you best." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const db = await memberDb();
  const { data: result, error } = await db.auth.signUp({
    email: text(data, "email"), password, options: { data: { name, account_type: type } },
  });
  if (error) {
    return { error: error.code === "user_already_exists" ? "There is already an account with that email. Sign in instead." : `${error.message}.` };
  }
  if (!result.session) return { ok: true, message: "Check your email for a link to finish creating your account." };
  await remember();
  redirect(safeNext(text(data, "next")));
}

export async function signIn(_: ActionState, data: FormData): Promise<ActionState> {
  const db = await memberDb();
  const { error } = await db.auth.signInWithPassword({
    email: text(data, "email"), password: String(data.get("password") ?? ""),
  });
  if (error) {
    return { error: error.code === "email_not_confirmed" ? "Confirm your email first. The link is in your inbox." : "That email and password do not match an account." };
  }
  await remember();
  redirect(safeNext(text(data, "next")));
}

export async function signOut() {
  await (await memberDb()).auth.signOut({ scope: "local" });
  (await cookies()).delete(memberHint);
  redirect("/");
}
