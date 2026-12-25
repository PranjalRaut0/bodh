import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { LeafItem } from "@/components/ui/pieces";
import { publicDb, type Db } from "@/lib/supabase/server";

export type Profile = {
  id: string; handle: string; name: string; account_type: "student" | "faculty" | "researcher" | "mentor"; created_at: string;
  current_work?: string; bio?: string; interests?: string[]; skills?: string[]; links?: Record<string, string>; hidden_fields?: string[];
};

/** A profile and the work on it, as `db` is allowed to see them. */
export async function loadMember(db: Db, handle: string) {
  const { data } = await db.rpc("member_profile", { p_handle: handle });
  const profile = data as Profile | null;
  if (!profile) return null;

  const summary = "id, type, title, excerpt:question, body, fields, seeking, published_at, visibility";
  const [own, joined, affiliations] = await Promise.all([
    db.from("contributions").select(summary).eq("creator_id", profile.id).neq("type", "project")
      .not("published_at", "is", null).order("published_at", { ascending: false }).limit(50),
    db.from("contribution_members")
      .select(`is_author, credit, contribution:contributions!inner(${summary}, creator_id, project_members(member_id, role))`)
      .eq("member_id", profile.id).not("contribution.published_at", "is", null).limit(100),
    db.from("affiliations").select("id, organisation, role").eq("member_id", profile.id).order("created_at"),
  ]);
  const leaf = (c: { id: string; type: LeafItem["type"]; title: string; excerpt: string; body: string; fields: string[]; seeking: string; published_at: string | null }): LeafItem => ({
    id: c.id, type: c.type, title: c.title, excerpt: (c.excerpt || c.body).slice(0, 240), fields: c.fields, seeking: c.seeking, published_at: c.published_at,
  });
  return {
    profile,
    affiliations: affiliations.data ?? [],
    work: (own.data ?? []).map(leaf),
    collaborations: (joined.data ?? [])
      .filter(({ contribution: c }) => c.type === "project" || c.creator_id !== profile.id)
      .map(({ contribution: c, is_author, credit }) => ({
        ...leaf(c), is_author, credit, role: c.project_members.find((m) => m.member_id === profile.id)?.role ?? null,
      })),
    credited: (joined.data ?? []).filter((m) => m.is_author || m.credit)
      .map(({ contribution: c, is_author, credit }) => ({ ...leaf(c), is_author, credit })),
  };
}
export type MemberPage = NonNullable<Awaited<ReturnType<typeof loadMember>>>;

export async function getPublicMember(handle: string) {
  "use cache";
  cacheLife("public");
  cacheTag(`member:${handle}`);
  return loadMember(publicDb(), handle);
}
