import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Empty, Leaf, LeafList, LeafSkeleton, MemberLink, PageTitle, Section } from "@/components/ui/pieces";
import { formatDay, href, plural } from "@/lib/format";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { getFeed } from "@/modules/discovery/queries";
import { Invitations } from "@/modules/projects/invitations";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  return (
    <main id="main" className="wrap py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Dashboard /></Suspense>
    </main>
  );
}

const work = "id, type, title, question, body, fields, seeking, published_at, creator:profiles!contributions_creator_id_fkey(handle, name)" as const;

async function Dashboard() {
  const viewer = await requireViewer();
  const db = await memberDb();
  const [projects, tasks, own, saves, follows, updates, feed] = await Promise.all([
    db.from("project_members").select("role, project:contributions!inner(id, title, published_at)").eq("member_id", viewer.id).order("created_at", { ascending: false }).limit(6),
    db.from("tasks").select("id, title, due_on, project_id").eq("assignee_id", viewer.id).neq("status", "done").order("due_on", { nullsFirst: false }).limit(20),
    db.from("contributions").select("id, title").eq("creator_id", viewer.id).limit(1),
    db.from("saves").select("contribution:contributions!inner(id, type, title)").eq("member_id", viewer.id).order("created_at", { ascending: false }).limit(5),
    db.from("follows").select("kind, value").eq("member_id", viewer.id).in("kind", ["field", "tag"]).order("created_at"),
    db.from("contribution_members").select("contribution:contributions!inner(id, type, title, activity(id, kind, data, created_at, actor:profiles(handle, name)), comments(id, body, created_at, deleted_at, author_id, author:profiles(handle, name)))")
      .eq("member_id", viewer.id).order("id", { referencedTable: "contribution.activity", ascending: false }).limit(3, { referencedTable: "contribution.activity" })
      .order("created_at", { referencedTable: "contribution.comments", ascending: false }).limit(3, { referencedTable: "contribution.comments" }).limit(40),
    getFeed(),
  ]);

  const mine = (projects.data ?? []).map((p) => ({ ...p.project, tasks: (tasks.data ?? []).filter((t) => t.project_id === p.project.id) }));
  const newcomer = !own.data?.length && !mine.length;
  const topics = follows.data ?? [];
  const joined = (updates.data ?? []).map((m) => m.contribution);
  const news = joined.flatMap((c) => c.activity.filter((a) => a.actor?.handle !== viewer.handle).map((a) => ({ ...a, on: c })))
    .toSorted((a, b) => b.id - a.id).slice(0, 5);
  const talk = joined.flatMap((c) => c.comments.filter((k) => !k.deleted_at && k.author_id !== viewer.id).map((k) => ({ ...k, on: c })))
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  const followed = await followedWork(viewer.id, topics);
  const community = followed.length ? followed
    : feed.recent.map((c) => ({ id: c.id, type: c.type, title: c.title, fields: c.fields, published_at: c.published_at, author: { handle: c.author_handle, name: c.author_name } }));

  return (
    <>
      <PageTitle>{newcomer ? "Welcome to Bodh" : `Welcome back, ${viewer.name}`}</PageTitle>
      {newcomer ? <FirstSteps /> : null}
      <div className="grid gap-x-14 gap-y-10 md:grid-cols-[minmax(0,1fr)_18rem]">
        <aside className="min-w-0 md:order-2">
          <Suspense fallback={null}><Invitations /></Suspense>
          <Section title="Saved" action={<Link className="link" href="/research/reading">All</Link>}>
            {saves.data?.length ? (
              <ul className="border-t">{saves.data.map(({ contribution: c }) => (
                <li key={c.id} className="border-b py-2.5"><Link className="[overflow-wrap:anywhere] no-underline hover:underline" href={href(c)}>{c.title}</Link></li>
              ))}</ul>
            ) : <p className="hint">Save anything you want to read later.</p>}
          </Section>
          <Section title="Followed interests">
            {topics.length ? (
              <ul className="flex flex-wrap gap-2">{topics.map((t) => (
                <li key={t.kind + t.value}><Link className="mark text-olive no-underline hover:underline" href={`/explore?${t.kind}=${encodeURIComponent(t.value)}`}>{t.value}</Link></li>
              ))}</ul>
            ) : <p className="hint">Open a field or tag in <Link className="link" href="/explore">Explore</Link> and follow it.</p>}
          </Section>
        </aside>
        <div className="min-w-0">
          {newcomer ? null : (
            <Section title="Your projects" action={<Link className="link" href="/projects">All</Link>}>
              {mine.length ? (
                <ul className="border-t">{mine.map((p) => (
                  <li key={p.id} className="border-b py-3.5">
                    <Link className="title text-[1.375rem] [overflow-wrap:anywhere] no-underline hover:underline" href={`/projects/${p.id}`}>{p.title}</Link>
                    <p className="hint">
                      {p.tasks.length ? <Link className="link" href={`/projects/${p.id}/tasks`}>{plural(p.tasks.length, "open task")} for you</Link> : p.published_at ? "No open tasks for you" : "Draft"}
                      {p.tasks[0]?.due_on ? `, next due ${formatDay(p.tasks[0].due_on)}` : ""}
                    </p>
                  </li>
                ))}</ul>
              ) : <Empty>No projects yet. Any idea of yours can become one.</Empty>}
            </Section>
          )}
          {talk.length ? (
            <Section title="Discussions on your work">
              <ul className="border-t">{talk.map((k) => (
                <li key={k.id} className="border-b py-3.5">
                  <p className="line-clamp-2 font-serif text-[1.0625rem] [overflow-wrap:anywhere]">{k.body}</p>
                  <p className="hint"><MemberLink {...k.author} /> on <Link className="link [overflow-wrap:anywhere]" href={`${href(k.on)}${k.on.type === "project" ? "/discussion" : ""}#comment-${k.id}`}>{k.on.title}</Link></p>
                </li>
              ))}</ul>
            </Section>
          ) : null}
          {news.length ? (
            <Section title="Research updates">
              <ul className="border-t">{news.map((a) => (
                <li key={a.id} className="border-b py-3 [overflow-wrap:anywhere]">
                  {a.actor ? <MemberLink {...a.actor} /> : "Someone"} {summary(a)} <Link className="link" href={href(a.on)}>{a.on.title}</Link>
                  <span className="hint block">{formatDay(a.created_at)}</span>
                </li>
              ))}</ul>
            </Section>
          ) : null}
          <Section title={followed.length ? "New in what you follow" : "Community activity"} action={<Link className="link" href="/explore">Explore</Link>}>
            {community.length ? <LeafList>{community.map((c) => <Leaf key={c.id} item={c} />)}</LeafList> : <Empty>Nothing public yet. Yours could be first.</Empty>}
          </Section>
        </div>
      </div>
    </>
  );
}

async function followedWork(me: string, topics: { kind: string; value: string }[]) {
  const quoted = (kind: string) => topics.filter((t) => t.kind === kind).map((t) => `"${t.value.replace(/["\\]/g, "\\$&")}"`).join(",");
  const [fields, tags] = [quoted("field"), quoted("tag")];
  if (!fields && !tags) return [];
  const any = [fields && `fields.ov.{${fields}}`, tags && `tags.ov.{${tags}}`].filter(Boolean).join(",");
  const { data } = await (await memberDb()).from("contributions").select(work).eq("visibility", "public").not("published_at", "is", null)
    .is("hidden_at", null).neq("creator_id", me).or(any).order("published_at", { ascending: false }).limit(5);
  return (data ?? []).map((c) => ({ ...c, author: c.creator, excerpt: (c.question || c.body).slice(0, 200) }));
}

const summary = (a: { kind: string; data: unknown }): ReactNode => {
  const data = a.data as Record<string, string>;
  switch (a.kind) {
    case "version": return `posted version ${data.version} of`;
    case "joined": return "joined";
    case "left": return "left";
    case "task_done": return <>finished &ldquo;{data.title}&rdquo; in</>;
    case "milestone_done": return <>reached &ldquo;{data.title}&rdquo; in</>;
    case "entry": return `added ${data.kind === "update" ? "an update" : `a ${data.kind}`} to`;
    case "published": return "published";
    default: return "changed";
  }
};

function FirstSteps() {
  const steps = [
    ["Complete your profile", "Interests help others find you. No publications needed.", "/settings", "Add interests"],
    ["Share a first idea or question", "One line is enough. It stays private until you publish.", "/create/idea", "Create idea"],
    ["Find people and work", "Search by field, institution or topic.", "/explore", "Explore"],
  ];
  return (
    <ol className="mb-10 border-t">
      {steps.map(([title, text, to, label], i) => (
        <li key={to} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b py-5">
          <span className="title w-6 text-2xl text-maroon">{i + 1}</span>
          <div className="min-w-56 flex-1"><h2 className="title text-[1.375rem]">{title}</h2><p>{text}</p></div>
          <Link href={to} className={i === 0 ? "btn btn-solid" : "btn"}>{label}</Link>
        </li>
      ))}
    </ol>
  );
}
