import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { must } from "@/lib/supabase/must";
import { memberDb, publicDb, type Db } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";
import type { Work } from "@/modules/contributions/queries";

async function load(db: Db, id: string) {
  const [tasks, milestones, entries] = await Promise.all([
    db.from("tasks").select("id, title, status, due_on, assignee_id, assignee:profiles!tasks_assignee_id_fkey(handle, name)").eq("project_id", id).order("created_at"),
    db.from("milestones").select("id, title, done").eq("project_id", id).order("created_at"),
    db.from("project_entries").select("id, kind, title, body, url, created_at, author:profiles!project_entries_created_by_fkey(handle, name)")
      .eq("project_id", id).order("created_at", { ascending: false }),
  ]);
  return { tasks: must(tasks) ?? [], milestones: must(milestones) ?? [], entries: must(entries) ?? [] };
}

async function loadPublic(id: string) {
  "use cache";
  cacheLife("public");
  cacheTag(`work:${id}`);
  return load(publicDb(), id);
}

/** Tasks, milestones and entries. Public projects share one cached copy; others are read as the member. */
export const getProjectWork = cache(async (id: string, isPublic: boolean) =>
  isPublic || !(await getViewer()) ? loadPublic(id) : load(await memberDb(), id));

export const isPublic = (work: Work) => Boolean(work.published_at) && !work.hidden_at && work.visibility === "public";
