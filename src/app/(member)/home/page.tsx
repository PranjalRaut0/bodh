import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { badgeVariants } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Empty, Main, MemberLink, PageTitle, Rows, RowsSkeleton, Section, WorkCard, WorkGrid } from "@/components/ui/pieces";
import { Weave } from "@/components/weave";
import { statuses, visibilities, type Status, type Visibility } from "@/config/site";
import { formatDay, href, plural } from "@/lib/format";
import { requireViewer } from "@/modules/auth/viewer";
import { loadDashboard } from "@/modules/discovery/dashboard";
import { Invitations } from "@/modules/projects/invitations";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  return (
    <Main>
      <Suspense fallback={<RowsSkeleton />}><Dashboard /></Suspense>
    </Main>
  );
}

async function Dashboard() {
  const viewer = await requireViewer();
  const { mine, drafts, newcomer, saves, topics, people, news, talk, community, fromFollows } = await loadDashboard(viewer.id);
  const updates = news.filter((a) => a.actor!.handle !== viewer.handle).slice(0, 5);
  const following = topics.length + people.length > 0;

  return (
    <>
      <PageTitle>{newcomer ? "Welcome to Bodh" : <span className="[overflow-wrap:anywhere]">Welcome back, {viewer.name}</span>}</PageTitle>
      {/* One column on phones: invitations, work, then saved and follows. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-10 min-[64rem]:grid-cols-[minmax(0,1fr)_18rem] min-[64rem]:grid-rows-[auto_1fr] min-[64rem]:gap-x-12 min-[64rem]:gap-y-0">
        <div className="peer min-w-0 empty:hidden min-[64rem]:col-start-2 min-[64rem]:row-start-1">
          <Suspense fallback={null}><Invitations /></Suspense>
        </div>
        <div className={`min-w-0 min-[64rem]:col-start-1 min-[64rem]:row-span-2 min-[64rem]:row-start-1 peer-[:not(:empty)]:[&_[data-none]]:hidden ${newcomer && !saves.length && !following ? "min-[64rem]:peer-empty:col-end-3" : ""}`}>
          {newcomer ? (
            <>
              <FirstSteps />
              <p data-none className="hint mt-4">No projects or invitations yet.</p>
            </>
          ) : (
            <Section title="Your projects" action={<Link className="link" href="/projects">All</Link>}>
              {mine.length ? (
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{mine.map((p) => (
                  <li key={p.id} className="group thread-project on-night relative flex min-w-0 flex-col bg-cobalt text-white">
                    <Weave seed={p.id} type="project" cell={6} className="h-20" />
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <Link className="heading text-[1.3125rem] no-underline after:absolute after:inset-0 [overflow-wrap:anywhere] group-hover:underline" href={`/projects/${p.id}`}>{p.title}</Link>
                      <p className="mt-auto font-medium">
                        {p.tasks.length ? <Link className="relative z-1" href={`/projects/${p.id}/tasks`}>{plural(p.tasks.length, "open task")} for you</Link> : p.published_at ? "No open tasks for you" : "Draft"}
                        {p.tasks[0]?.due_on ? `, next due ${formatDay(p.tasks[0].due_on)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}</ul>
              ) : <Empty action={<Link className={buttonVariants({ size: "sm" })} href="/create/project">Start a project</Link>}>No projects yet. Any idea of yours can become one.</Empty>}
            </Section>
          )}
          {drafts.length ? (
            <Section title="Unfinished drafts" action={<Link className="link" href="/research/drafts">All drafts</Link>}>
              <Rows>{drafts.map((d) => (
                <li key={d.id} className="py-2.5"><Link className="heading text-[1.1875rem] [overflow-wrap:anywhere] no-underline hover:underline" href={href(d)}>{d.title}</Link></li>
              ))}</Rows>
            </Section>
          ) : null}
          {talk.length ? (
            <Section title="Discussions">
              <Rows>{talk.map((k) => (
                <li key={k.id} className="py-4">
                  <p className="line-clamp-2 text-[1.0625rem] [overflow-wrap:anywhere]">{k.body}</p>
                  <p className="hint"><MemberLink {...k.author} /> on <Link className="link [overflow-wrap:anywhere]" href={`${href(k.on)}${k.on.type === "project" ? "/discussion" : ""}#comment-${k.id}`}>{k.on.title}</Link></p>
                </li>
              ))}</Rows>
            </Section>
          ) : null}
          {updates.length ? (
            <Section title="Research updates">
              <Rows>{updates.map((a) => (
                <li key={a.id} className="py-3 [overflow-wrap:anywhere]">
                  <MemberLink {...a.actor!} /> {sentence(a)} <Link className="link" href={href(a.on)}>{a.on.title}</Link>
                  <span className="hint block">{formatDay(a.created_at)}</span>
                </li>
              ))}</Rows>
            </Section>
          ) : null}
          <Section title={fromFollows ? "New in what you follow" : "Community activity"} action={<Link className="link" href="/explore">Explore</Link>}>
            {community.length ? <WorkGrid className="sm:grid-cols-2">{community.map((c) => <WorkCard key={c.id} item={c} />)}</WorkGrid> : <Empty>Nothing public yet. Yours could be first.</Empty>}
          </Section>
        </div>
        <aside className="min-w-0 min-[64rem]:col-start-2 min-[64rem]:row-start-2 min-[64rem]:peer-[:not(:empty)]:mt-9">
          {newcomer && !saves.length ? null : (
            <Section title="Saved" action={<Link className="link" href="/research/reading">All</Link>}>
              {saves.length ? (
                <Rows>{saves.map((c) => (
                  <li key={c.id} className="py-2.5"><Link className="[overflow-wrap:anywhere] no-underline hover:underline" href={href(c)}>{c.title}</Link></li>
                ))}</Rows>
              ) : <p className="hint">Save anything you want to read later.</p>}
            </Section>
          )}
          {newcomer && !following ? null : (
            <Section title="Followed interests">
              {topics.length ? (
                <ul className="flex flex-wrap gap-2">{topics.map((t) => (
                  <li key={t.kind + t.value}><Link className={badgeVariants({ variant: "outline" })} href={`/explore?${t.kind}=${encodeURIComponent(t.value)}`}>{t.value}</Link></li>
                ))}</ul>
              ) : null}
              {people.length ? (
                <ul className={topics.length ? "mt-3 grid gap-1" : "grid gap-1"} aria-label="People you follow">
                  {people.map((p) => <li key={p.handle}><MemberLink {...p} /></li>)}
                </ul>
              ) : null}
              {following ? null : <p className="hint">Open a field or tag in <Link className="link" href="/explore">Explore</Link> and follow it.</p>}
            </Section>
          )}
        </aside>
      </div>
    </>
  );
}

/** What someone did, worded to sit between their name and the title of the work. */
function sentence(a: { kind: string; data: unknown }): ReactNode {
  const data = a.data as Record<string, string>;
  switch (a.kind) {
    case "published": return "published";
    case "version": return `posted version ${data.version} of`;
    case "visibility": return `made ${visibilities[data.to as Visibility]?.label.toLowerCase() ?? "a change to who can see"}`;
    case "status": return `marked as ${statuses[data.to as Status]?.toLowerCase() ?? "changed"}`;
    case "joined": return "joined";
    case "left": return "left";
    case "role": return "changed a role on";
    case "task_done": return <>finished &ldquo;{data.title}&rdquo; in</>;
    case "milestone_done": return <>reached &ldquo;{data.title}&rdquo; in</>;
    case "entry": return `added ${data.kind === "update" ? "an update" : `a ${data.kind}`} to`;
    default: return "changed";
  }
}

function FirstSteps() {
  const steps = [
    ["Complete your profile", "Interests help others find you. No publications needed.", "/settings", "Add interests"],
    ["Share a first idea or question", "One line is enough. It stays private until you publish.", "/create/idea", "Create idea"],
    ["Find people and work", "Search by field, institution or topic.", "/explore", "Explore"],
  ];
  return (
    <ol className="grid gap-4 sm:grid-cols-3">
      {steps.map(([title, text, to, label], i) => (
        <li key={to} className={`thread-${(["proposal", "idea", "resource"] as const)[i]} group panel flex flex-col`}>
          <Weave seed={`step-${to}`} type={(["proposal", "idea", "resource"] as const)[i]} cell={7} className="h-16 sm:h-28" />
          <div className="flex flex-1 flex-col items-start gap-2 p-5">
            <h2 className="heading text-[1.3125rem]">{i + 1}. {title}</h2><p>{text}</p>
            <Link href={to} className={buttonVariants({ variant: i === 0 ? "default" : "outline", className: "mt-auto" })}>{label}</Link>
          </div>
        </li>
      ))}
    </ol>
  );
}
