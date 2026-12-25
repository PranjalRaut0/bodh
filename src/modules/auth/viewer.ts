import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isSessionCookie } from "@/lib/supabase/env";
import { memberDb } from "@/lib/supabase/server";

export type Viewer = {
  id: string; handle: string; name: string;
  account_type: "student" | "faculty" | "researcher" | "mentor";
  is_moderator: boolean; unread: number;
};

/** The signed-in member, or null. One query per request however often it is called. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const store = await cookies();
  if (!store.getAll().some((c) => isSessionCookie(c.name))) return null;
  await io(); // Checking the token reads the clock, so this never belongs in a prerender.
  const db = await memberDb();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return null;
  const { data } = await db.rpc("viewer_context");
  return data as Viewer | null;
});

export async function requireViewer() {
  return (await getViewer()) ?? redirect("/sign-in");
}

/** For server actions: the caller's id and a client acting as them. */
export async function actor() {
  const db = await memberDb();
  const { data } = await db.auth.getClaims();
  if (!data?.claims) redirect("/sign-in");
  return { db, id: data.claims.sub };
}
