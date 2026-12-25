import "server-only";
import { memberDb, type Db } from "@/lib/supabase/server";
import { getFeed, rows } from "./queries";

const comments = "comments(id, body, created_at, deleted_at, author_id, author:profiles!comments_author_id_fkey(handle, name))" as const;
const onMine = `contribution:contributions!inner(id, type, title, activity(id, kind, data, created_at, actor:profiles(handle, name)), ${comments})` as const;
const joinedIn = `contribution:contributions!inner(id, type, title, ${comments})` as const;
const summary = "id, type, title, question, body, fields, published_at, creator:profiles!contributions_creator_id_fkey(handle, name)" as const;

type Follow = { kind: string; value: string };

/** Everything on the signed-in home page, read as the member. All requests start together. */
export async function loadDashboard(me: string) {
  const db = await memberDb();
  const follows = db.from("follows").select("kind, value").eq("member_id", me).order("created_at").then(rows);

  const [projects, tasks, own, saves, followed, memberships, threads, feed] = await Promise.all([
    db.from("project_members").select("project:contributions!inner(id, title, published_at)")
      .eq("member_id", me).order("created_at", { ascending: false }).limit(6).then(rows),
    db.from("tasks").select("due_on, project_id").eq("assignee_id", me).neq("status", "done")
      .order("due_on", { nullsFirst: false }).limit(50).then(rows),
    db.from("contributions").select("id, type, title, published_at").eq("creator_id", me)
      .order("updated_at", { ascending: false }).limit(20).then(rows),
    db.from("saves").select("contribution:contributions!inner(id, type, title)")
      .eq("member_id", me).order("created_at", { ascending: false }).limit(5).then(rows),
    follows.then((list) => loadFollowed(db, me, list)),
    db.from("contribution_members").select(onMine).eq("member_id", me)
      .order("id", { referencedTable: "contribution.activity", ascending: false }).limit(3, { referencedTable: "contribution.activity" })
      .order("created_at", { referencedTable: "contribution.comments", ascending: false }).limit(3, { referencedTable: "contribution.comments" })
      .limit(40).then(rows),
    db.from("comments").select(joinedIn).eq("author_id", me).is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "contribution.comments", ascending: false }).limit(3, { referencedTable: "contribution.comments" })
      .limit(15).then(rows),
    getFeed(),
  ]);

  const mine = projects.map(({ project }) => ({ ...project, tasks: tasks.filter((t) => t.project_id === project.id) }));
  const joined = memberships.map((m) => m.contribution);

  // Things other people did: on work I am part of, and in discussions I have spoken in.
  const news = joined.flatMap((c) => c.activity.map((a) => ({ ...a, on: c })))
    .filter((a) => a.actor && a.on.id && a.actor.handle)
    .toSorted((a, b) => b.id - a.id);
  const said = [...joined, ...threads.map((t) => t.contribution)]
    .flatMap((c) => c.comments.map((k) => ({ ...k, on: { id: c.id, type: c.type, title: c.title } })))
    .filter((k) => !k.deleted_at && k.author_id !== me);
  const talk = [...new Map(said.map((k) => [k.id, k])).values()]
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  return {
    mine,
    drafts: own.filter((c) => !c.published_at && c.type !== "project").slice(0, 3),
    newcomer: !own.length && !mine.length,
    saves: saves.map((s) => s.contribution),
    ...followed,
    news,
    talk,
    community: followed.work.length ? followed.work : feed.recent.map((c) => ({
      id: c.id, type: c.type, title: c.title, fields: c.fields, published_at: c.published_at,
      author: { handle: c.author_handle, name: c.author_name },
    })),
    fromFollows: followed.work.length > 0,
  };
}

/** The topics and people a member follows, and the newest public work matching any of them. */
async function loadFollowed(db: Db, me: string, follows: Follow[]) {
  const topics = follows.filter((f) => f.kind !== "member");
  const ids = follows.filter((f) => f.kind === "member").map((f) => f.value);
  const list = (kind: string) => follows.filter((f) => f.kind === kind)
    .map((f) => `"${f.value.replace(/["\\]/g, "\\$&")}"`).join(",");
  const [fields, tags, members] = [list("field"), list("tag"), list("member")];
  const any = [fields && `fields.ov.{${fields}}`, tags && `tags.ov.{${tags}}`, members && `creator_id.in.(${members})`]
    .filter(Boolean).join(",");

  const [work, people] = await Promise.all([
    any ? db.from("contributions").select(summary).eq("visibility", "public").not("published_at", "is", null)
      .is("hidden_at", null).neq("creator_id", me).or(any).order("published_at", { ascending: false }).limit(5).then(rows) : [],
    ids.length ? db.from("profiles").select("handle, name").in("id", ids).order("name").then(rows) : [],
  ]);
  return {
    topics,
    people,
    work: work.map((c) => ({ ...c, author: c.creator, excerpt: (c.question || c.body).slice(0, 200) })),
  };
}
