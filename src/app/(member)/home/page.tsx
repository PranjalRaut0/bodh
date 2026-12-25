import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Empty, Leaf, LeafList, LeafSkeleton, MemberLink, PageTitle, Section } from "@/components/ui/pieces";
import { statuses, visibilities, type Status, type Visibility } from "@/config/site";
import { formatDay, href, plural } from "@/lib/format";
import { requireViewer } from "@/modules/auth/viewer";
import { loadDashboard } from "@/modules/discovery/dashboard";
import { Invitations } from "@/modules/projects/invitations";

export const metadata: Metadata = { title: "Home" };

export default function Home() {
  return (
    <main id="main" className="wrap py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Dashboard /></Suspense>
    </main>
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-10 md:grid-cols-[minmax(0,1fr)_18rem] md:grid-rows-[auto_1fr] md:gap-x-14 md:gap-y-0">
        <div className="peer min-w-0 empty:hidden md:col-start-2 md:row-start-1">
          <Suspense fallback={null}><Invitations /></Suspense>
        </div>
        <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1 peer-[:not(:empty)]:[&_[data-none]]:hidden">
          {newcomer ? (
            <>
              <FirstSteps />
              <p data-none className="hint mt-4">No projects or invitations yet.</p>
            </>
          ) : (
            <Section title="Your projects" action={<Link className="link" href="/projects">All</Link>}>
              {mine.length ? (
                <Rows>{mine.map((p) => (
                  <li key={p.id} className="border-b py-3.5">
                    <Link className="title text-[1.375rem] [overflow-wrap:anywhere] no-underline hover:underline" href={`/projects/${p.id}`}>{p.title}</Link>
                    <p className="hint">
                      {p.tasks.length ? <Link className="link" href={`/projects/${p.id}/tasks`}>{plural(p.tasks.length, "open task")} for you</Link> : p.published_at ? "No open tasks for you" : "Draft"}
                      {p.tasks[0]?.due_on ? `, next due ${formatDay(p.tasks[0].due_on)}` : ""}
                    </p>
                  </li>
                ))}</Rows>
              ) : <Empty action={<Link className="btn btn-small" href="/create/project">Start a project</Link>}>No projects yet. Any idea of yours can become one.</Empty>}
            </Section>
          )}
          {drafts.length ? (
            <Section title="Unfinished drafts" action={<Link className="link" href="/research/drafts">All drafts</Link>}>
              <Rows>{drafts.map((d) => (
                <li key={d.id} className="border-b py-2.5"><Link className="title text-[1.1875rem] [overflow-wrap:anywhere] no-underline hover:underline" href={href(d)}>{d.title}</Link></li>
              ))}</Rows>
            </Section>
          ) : null}
          {talk.length ? (
            <Section title="Discussions">
              <Rows>{talk.map((k) => (
                <li key={k.id} className="border-b py-3.5">
                  <p className="line-clamp-2 font-serif text-[1.0625rem] [overflow-wrap:anywhere]">{k.body}</p>
                  <p className="hint"><MemberLink {...k.author} /> on <Link className="link [overflow-wrap:anywhere]" href={`${href(k.on)}${k.on.type === "project" ? "/discussion" : ""}#comment-${k.id}`}>{k.on.title}</Link></p>
                </li>
              ))}</Rows>
            </Section>
          ) : null}
          {updates.length ? (
            <Section title="Research updates">
              <Rows>{updates.map((a) => (
                <li key={a.id} className="border-b py-3 [overflow-wrap:anywhere]">
                  <MemberLink {...a.actor!} /> {sentence(a)} <Link className="link" href={href(a.on)}>{a.on.title}</Link>
                  <span className="hint block">{formatDay(a.created_at)}</span>
                </li>
              ))}</Rows>
            </Section>
          ) : null}
          <Section title={fromFollows ? "New in what you follow" : "Community activity"} action={<Link className="link" href="/explore">Explore</Link>}>
            {community.length ? <LeafList>{community.map((c) => <Leaf key={c.id} item={c} />)}</LeafList> : <Empty>Nothing public yet. Yours could be first.</Empty>}
          </Section>
        </div>
        <aside className="min-w-0 md:col-start-2 md:row-start-2 md:peer-[:not(:empty)]:mt-9">
          {newcomer && !saves.length ? null : (
            <Section title="Saved" action={<Link className="link" href="/research/reading">All</Link>}>
              {saves.length ? (
                <Rows>{saves.map((c) => (
                  <li key={c.id} className="border-b py-2.5"><Link className="[overflow-wrap:anywhere] no-underline hover:underline" href={href(c)}>{c.title}</Link></li>
                ))}</Rows>
              ) : <p className="hint">Save anything you want to read later.</p>}
            </Section>
          )}
          {newcomer && !following ? null : (
            <Section title="Followed interests">
              {topics.length ? (
                <ul className="flex flex-wrap gap-2">{topics.map((t) => (
                  <li key={t.kind + t.value}><Link className="mark text-olive no-underline [overflow-wrap:anywhere] hover:underline" href={`/explore?${t.kind}=${encodeURIComponent(t.value)}`}>{t.value}</Link></li>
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

const Rows = ({ children }: { children: ReactNode }) => <ul className="border-t">{children}</ul>;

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
    <ol className="border-t">
      {steps.map(([title, text, to, label], i) => (
        <li key={to} className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 border-b py-5 md:grid-cols-[1.5rem_minmax(0,1fr)_auto] md:gap-x-6">
          <span className="title self-start text-2xl text-maroon" aria-hidden="true">{i + 1}</span>
          <div><h2 className="title text-[1.375rem]">{title}</h2><p>{text}</p></div>
          <Link href={to} className={`col-start-2 justify-self-start md:col-start-3 ${i === 0 ? "btn btn-solid" : "btn"}`}>{label}</Link>
        </li>
      ))}
    </ol>
  );
}
