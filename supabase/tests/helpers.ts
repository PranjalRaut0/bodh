import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.SUPABASE_SECRET_KEY!;
const auth = { persistSession: false, autoRefreshToken: false };

export const admin = createClient(url, secret, { auth });
export const visitor = createClient(url, key, { auth });
export const apiUrl = url;
export const apiKey = key;

export type Member = { id: string; handle: string; token: string; db: SupabaseClient };

const created: string[] = [];

export async function member(name: string, accountType = "student"): Promise<Member> {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, account_type: accountType },
  });
  if (error) throw error;
  created.push(data.user.id);
  const db = createClient(url, key, { auth });
  const session = await db.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  const profile = await db.from("profiles").select("handle").eq("id", data.user.id).single();
  return {
    id: data.user.id,
    handle: profile.data!.handle,
    token: session.data.session!.access_token,
    db,
  };
}

export async function removeMembers() {
  for (const id of created.splice(0)) await admin.auth.admin.deleteUser(id);
}

export async function contribution(
  owner: Member,
  values: Record<string, unknown> = {},
  publish?: "public" | "collaborators",
) {
  const { data, error } = await owner.db
    .from("contributions")
    .insert({ type: "idea", title: "Sample idea", creator_id: owner.id, ...values })
    .select("id")
    .single();
  if (error) throw error;
  if (publish) ok(await owner.db.rpc("publish_contribution", { p_id: data.id, p_visibility: publish }));
  return data.id as string;
}

export function ok<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

export async function join(owner: Member, id: string, who: Member, role = "contributor") {
  ok(await owner.db.rpc("invite_member", { p_id: id, p_handle: who.handle, p_role: role }));
  const { data } = await who.db.rpc("my_invitations");
  const invitation = data.find((i: { contribution_id: string }) => i.contribution_id === id);
  ok(await who.db.rpc("respond_invitation", { p_invitation: invitation.id, p_accept: true }));
}
