import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { WorkItem } from "@/components/ui/pieces";
import type { Visibility } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { publicDb, type Db } from "@/lib/supabase/server";
import { rows } from "@/modules/discovery/queries";

export type Profile = {
  id: string; handle: string; name: string; account_type: "student" | "faculty" | "researcher" | "mentor"; created_at: string;
  current_work?: string; bio?: string; interests?: string[]; skills?: string[]; links?: Record<string, string>; hidden_fields?: string[];
};

/** A profile and the work on it, as `db` is allowed to see them. */
export async function loadMember(db: Db, handle: string) {
  const profile = must(await db.rpc("member_profile", { p_handle: handle })) as Profile | null;
  if (!profile) return null;

  const summary = "id, type, title, excerpt:question, body, fields, seeking, published_at, visibility";
  const [own, joined, affiliations] = await Promise.all([
    db.from("contributions").select(summary).eq("creator_id", profile.id).neq("type", "project")
      .not("published_at", "is", null).order("published_at", { ascending: false }).limit(50).then(rows),
    db.from("contribution_members")
      .select(`is_author, credit, contribution:contributions!inner(${summary}, creator_id, project_members(member_id, role))`)
      .eq("member_id", profile.id).not("contribution.published_at", "is", null).limit(100).then(rows),
    db.from("affiliations").select("id, organisation, role").eq("member_id", profile.id).order("created_at").then(rows),
  ]);
  const toItem = (c: {
    id: string; type: WorkItem["type"]; title: string; excerpt: string; body: string; fields: string[]; seeking: string;
    published_at: string | null; visibility: Visibility;
  }) => ({
    id: c.id, type: c.type, title: c.title, excerpt: (c.excerpt || c.body).slice(0, 240), fields: c.fields, seeking: c.seeking,
    published_at: c.published_at, visibility: c.visibility,
  });
  return {
    profile,
    affiliations,
    work: own.map(toItem),
    collaborations: joined
      .filter(({ contribution: c }) => c.type === "project" || c.creator_id !== profile.id)
      .map(({ contribution: c, is_author, credit }) => ({
        ...toItem(c), is_author, credit, role: c.project_members.find((m) => m.member_id === profile.id)?.role ?? null,
      })),
    credited: joined.filter((m) => m.is_author || m.credit)
      .map(({ contribution: c, is_author, credit }) => ({ ...toItem(c), is_author, credit })),
  };
}
export type MemberPage = NonNullable<Awaited<ReturnType<typeof loadMember>>>;

export async function getPublicMember(handle: string) {
  "use cache";
  cacheLife("public");
  cacheTag(`member:${handle}`, "feed"); // "feed" expires whenever work is published or changes visibility.
  return loadMember(publicDb(), handle);
}
