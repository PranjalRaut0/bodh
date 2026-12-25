import { Search as SearchIcon, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, GridSkeleton, Main, PageTitle, RowsSkeleton, Seal, WorkCard, WorkGrid } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { accountTypes, fields, isType, statuses, types } from "@/config/site";
import { plural } from "@/lib/format";
import { memberDb } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";
import { setFollow } from "@/modules/discovery/actions";
import { pageSize, parseSearch, periods, rows, search, toQuery, type Search } from "@/modules/discovery/queries";

export const metadata: Metadata = { title: "Explore", description: "Search public ideas, proposals, resources, projects and people on Bodh." };

const kinds = { "": "All", ...Object.fromEntries(Object.entries(types).map(([k, t]) => [k, t.plural])), people: "People" };

export default function Explore({ searchParams }: PageProps<"/explore">) {
  return (
    <Main>
      <PageTitle>Explore</PageTitle>
      <Suspense fallback={<View s={parseSearch({})} loading />}>
        {searchParams.then((raw) => { const s = parseSearch(raw); return <View key={toQuery(s)} s={s} />; })}
      </Suspense>
    </Main>
  );
}

function View({ s, loading = false }: { s: Search; loading?: boolean }) {
  // People can only be narrowed by institution; the other filters describe work.
  const everyone = s.type === "people";
  const active = (everyone ? [s.institution] : [s.field, s.institution, s.status, s.since, s.tag, s.seeking]).filter(Boolean).length;
  const select = (name: "field" | "status" | "since", label: string, options: [string, string][]) => (
    <label><span className="label">{label}</span>
      <select className="input" name={name} defaultValue={s[name]}>
        <option value="">Any</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  return (
    <Form action="/explore">
      {s.type ? <input type="hidden" name="type" value={s.type} /> : null}
      <div className="flex">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search</span>
          <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input className="input min-h-14! border-foreground! pl-12! text-lg! focus-visible:border-ring!" type="search" name="q" defaultValue={s.q}
            placeholder="Search research, ideas, people" />
        </label>
        <Button size="lg" className="min-h-14 max-sm:px-5">Search</Button>
      </div>
      <nav aria-label="Type" className="mt-4 flex flex-wrap gap-2">
        {Object.entries(kinds).map(([key, label]) => (
          <Link key={key} href={toQuery(s, { type: key })} aria-current={s.type === key ? "page" : undefined}
            className="inline-flex min-h-10 items-center gap-2 border border-input bg-card px-3.5 font-semibold no-underline transition-colors duration-150 hover:border-foreground hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">
            {isType(key) ? <span aria-hidden="true" className={`thread-${key} size-3 bg-[var(--g)] outline outline-white`} /> : null}{label}
          </Link>
        ))}
      </nav>
      <details className="filters mt-4 md:mt-6 md:border-y md:py-5">
        <summary className={buttonVariants({ variant: "outline" })}><SlidersHorizontal />Filters{active ? ` (${active})` : ""}</summary>
        <div className="mt-4 grid items-end gap-4 md:mt-0 md:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
          {everyone ? null : select("field", "Field", fields.map((f) => [f, f]))}
          <label><span className="label">Institution</span><input className="input" name="institution" defaultValue={s.institution} placeholder="As members wrote it" /></label>
          {everyone ? null : (
            <>
              {select("status", "Status", Object.entries(statuses))}
              {select("since", "Published", Object.entries(periods).map(([k, [label]]) => [k, label]))}
              <label><span className="label">Tag</span><input className="input" name="tag" defaultValue={s.tag} /></label>
              {s.q ? (
                <label><span className="label">Sort by</span>
                  <select className="input" name="sort" defaultValue={s.sort}>
                    <option value="">Best match</option>
                    <option value="new">Newest</option>
                  </select>
                </label>
              ) : null}
              <label className="chip min-h-[2.875rem]!"><input type="checkbox" name="seeking" value="1" defaultChecked={s.seeking === "1"} />Looking for people</label>
            </>
          )}
          <div className="flex gap-2">
            <Button variant="outline" className="min-h-[2.875rem]">Apply</Button>
            {active ? <Link className={buttonVariants({ variant: "ghost", className: "min-h-[2.875rem]" })} href={toQuery({ ...parseSearch({}), q: s.q, type: s.type })}>Clear</Link> : null}
          </div>
        </div>
      </details>
      <div className="mt-6 md:mt-8">
        {loading ? <GridSkeleton /> : (
          <>
            <Suspense fallback={null}><FollowTopic s={s} /></Suspense>
            <Suspense fallback={everyone ? <RowsSkeleton /> : <GridSkeleton />}><Results s={s} /></Suspense>
          </>
        )}
      </div>
    </Form>
  );
}

/** Follow buttons for the topic being filtered by. */
async function FollowTopic({ s }: { s: Search }) {
  const topics = ([["field", s.field], ["tag", s.tag]] as const).filter(([, value]) => value);
  if (!topics.length || s.type === "people" || !(await getViewer())) return null;
  const data = rows(await (await memberDb()).from("follows").select("kind, value").in("value", topics.map(([, value]) => value)));
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {topics.map(([kind, value]) => (
        <Toggle key={kind} action={setFollow.bind(null, kind, value)} pressed={data.some((f) => f.kind === kind && f.value === value)}
          on={`Following ${value}`} off={`Follow ${value}`} />
      ))}
    </div>
  );
}

async function Results({ s }: { s: Search }) {
  const { work, people } = await search(s);
  const total = Number((s.type === "people" ? people : work)[0]?.total ?? 0);
  const morePeople = !s.type ? Number(people[0]?.total ?? 0) : 0;
  if (!work.length && !people.length) {
    return <Empty action={<Link className={buttonVariants({ variant: "outline" })} href="/explore">Show everything</Link>}>Nothing matches. Try fewer words, or remove a filter.</Empty>;
  }
  return (
    <>
      <p className="hint mb-4 font-semibold" role="status">{total ? plural(total, "result") : ""}</p>
      {people.length ? (
        <ul className={`grid gap-3 sm:grid-cols-2 min-[70rem]:grid-cols-3 ${work.length && morePeople <= people.length ? "mb-8" : ""}`} aria-label="People">
          {people.map((p) => (
            <li key={p.handle} className="panel group relative flex min-w-0 items-center gap-4 p-4 transition-[border-color] duration-150 hover:border-foreground">
              <Seal name={p.name} size="size-14 text-2xl" />
              <div className="min-w-0">
                <p><Link href={`/members/${p.handle}`} className="font-bold no-underline [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:underline">{p.name}</Link> <span className="hint">{accountTypes[p.account_type]}</span></p>
                <p className="line-clamp-2 [overflow-wrap:anywhere]">{p.current_work || p.interests.join(", ")}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {morePeople > people.length ? (
        <p className="mt-4 mb-8"><Link className="link" href={toQuery(s, { type: "people" })}>All {morePeople} people</Link></p>
      ) : null}
      {work.length ? (
        <WorkGrid>
          {work.map((c) => (
            <WorkCard key={c.id} item={{ ...c, author: { name: c.author_name, handle: c.author_handle }, comments: Number(c.comment_count) }}>
              {c.visibility === "collaborators" || c.tags.length ? (
                <p className="relative z-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {c.visibility === "collaborators" ? <Badge>Collaborators</Badge> : null}
                  {c.tags.map((tag) => (
                    <Link key={tag} className="hint font-semibold no-underline [overflow-wrap:anywhere] hover:text-foreground hover:underline" href={toQuery(s, { tag })} aria-label={`Filter by tag ${tag}`}>#{tag}</Link>
                  ))}
                </p>
              ) : null}
            </WorkCard>
          ))}
        </WorkGrid>
      ) : null}
      {s.page > 1 || total > s.page * pageSize ? (
        <nav aria-label="Pages" className="mt-8 flex justify-end gap-2">
          {s.page > 1 ? <Link className={buttonVariants({ variant: "outline" })} href={toQuery(s, { page: s.page - 1 })}>Previous</Link> : null}
          {total > s.page * pageSize ? <Link className={buttonVariants({ variant: "outline" })} href={toQuery(s, { page: s.page + 1 })}>Next</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
