import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import type { Reaction, Role } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { memberDb, publicDb, type Db } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";

const person = "handle, name";

/** Everything one contribution or project page shows, in one request, as `db` may see it. */
async function load(db: Db, id: string) {
  const { data: c, error } = await db.from("contributions").select(`
    id, type, creator_id, title, body, question, details, refs, fields, tags, seeking, status, visibility,
    published_at, hidden_at, created_at, updated_at,
    creator:profiles!contributions_creator_id_fkey(${person}, affiliations(organisation)),
    members:contribution_members(member_id, has_access, can_edit, is_author, credit, member:profiles(${person})),
    team:project_members(member_id, role, created_at, member:profiles(${person})),
    versions:contribution_versions(version, created_at, author:profiles(${person})),
    activity(id, kind, data, created_at, actor:profiles(${person})),
    attachments(id, filename, size, storage_path),
    comments(id, parent_id, author_id, body, created_at, deleted_at, hidden_at, author:profiles!comments_author_id_fkey(${person})),
    reactions(comment_id, kind),
    project:projects!projects_contribution_id_fkey(objective, origin:contributions!projects_origin_contribution_id_fkey(id, title, type)),
    grown:projects!projects_origin_contribution_id_fkey(contribution:contributions!projects_contribution_id_fkey(id, title, type))
  `).eq("id", id)
    .order("created_at", { referencedTable: "comments" })
    .order("version", { referencedTable: "contribution_versions", ascending: false })
    .order("id", { referencedTable: "activity", ascending: false })
    .limit(30, { referencedTable: "activity" })
    .order("created_at", { referencedTable: "attachments" })
    .order("created_at", { referencedTable: "contribution_members" })
    .order("created_at", { referencedTable: "project_members" })
    .maybeSingle();
  // A failed query must not look like missing work, least of all to the cache.
  if (error) throw new Error(error.message);
  if (!c) return null;

  // Only totals leave the server; who reacted is not shown.
  const counts: Record<string, Partial<Record<Reaction, number>>> = {};
  for (const { comment_id, kind } of c.reactions) {
    const of = (counts[comment_id ?? ""] ??= {});
    of[kind as Reaction] = (of[kind as Reaction] ?? 0) + 1;
  }
  return { ...c, reactions: undefined, counts, details: c.details as Record<string, string> };
}
export type Work = NonNullable<Awaited<ReturnType<typeof load>>>;
export type WorkComment = Work["comments"][number];

async function getPublicWork(id: string) {
  "use cache";
  cacheLife("public");
  cacheTag(`work:${id}`);
  return load(publicDb(), id);
}

export type ViewerState = {
  is_creator: boolean; is_collaborator: boolean; can_edit: boolean; can_manage: boolean; can_work: boolean;
  role: Role | null; requested: boolean; saved: boolean; reactions: string[];
};

/** What the signed-in member can do here; null for visitors and for work they cannot open. */
export const getViewerState = cache(async (id: string) => {
  if (!(await getViewer())) return null;
  return must(await (await memberDb()).rpc("viewer_state", { p_id: id })) as ViewerState | null;
});

/** Shared public copy first; only work that is not public is read as the member, uncached. */
export const getWork = cache(async (id: string): Promise<Work | null> => {
  const shared = await getPublicWork(id);
  if (shared) return shared;
  if (!(await getViewer())) return null;
  return load(await memberDb(), id);
});

/** Always as the member: for editing, and for pages where stale text would be a mistake. */
export async function getOwnWork(id: string) {
  return load(await memberDb(), id);
}

export async function getRecentPublicIds() {
  "use cache";
  cacheLife("public");
  cacheTag("feed");
  const rows = must(await publicDb().from("contributions").select("id").neq("type", "project")
    .order("published_at", { ascending: false }).limit(20));
  return (rows ?? []).map((c) => c.id);
}
