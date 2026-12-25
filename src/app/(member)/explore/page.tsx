import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Empty, Leaf, LeafList, LeafSkeleton, MemberLink, Seal } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { accountTypes, fields, statuses, types } from "@/config/site";
import { plural } from "@/lib/format";
import { memberDb } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";
import { setFollow } from "@/modules/discovery/actions";
import { pageSize, parseSearch, periods, rows, search, toQuery, type Search } from "@/modules/discovery/queries";

export const metadata: Metadata = { title: "Explore", description: "Search public ideas, proposals, resources, projects and people on Bodh." };

const kinds = { "": "All", ...Object.fromEntries(Object.entries(types).map(([k, t]) => [k, t.plural])), people: "People" };

export default function Explore({ searchParams }: PageProps<"/explore">) {
  return (
    <main id="main" className="wrap py-8 md:py-12">
      <h1 className="mb-5 text-[2rem] md:text-[2.5rem]">Explore</h1>
      <Suspense fallback={<View s={parseSearch({})} loading />}>
        {searchParams.then((raw) => { const s = parseSearch(raw); return <View key={toQuery(s)} s={s} />; })}
      </Suspense>
    </main>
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
      <div className="flex gap-2">
        <input className="input min-h-12! flex-1 text-[1.0625rem]!" type="search" name="q" defaultValue={s.q} aria-label="Search"
          placeholder="Search research, ideas, people, projects" />
        <button className="btn btn-solid">Search</button>
      </div>
      <nav aria-label="Type" className="tabs mt-4 flex-wrap gap-y-0!">
        {Object.entries(kinds).map(([key, label]) => (
          <Link key={key} href={toQuery(s, { type: key })} aria-current={s.type === key ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <div className="mt-6 grid gap-x-12 gap-y-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <details className="filters">
          <summary className="btn btn-quiet">Filters{active ? ` (${active})` : ""}</summary>
          <div className="mt-4 grid gap-4 md:mt-0">
            {everyone ? null : select("field", "Field", fields.map((f) => [f, f]))}
            <label><span className="label">Institution</span><input className="input" name="institution" defaultValue={s.institution} placeholder="As members wrote it" /></label>
            {everyone ? null : (
              <>
                {select("status", "Status", Object.entries(statuses))}
                {select("since", "Published", Object.entries(periods).map(([k, [label]]) => [k, label]))}
                <label><span className="label">Tag</span><input className="input" name="tag" defaultValue={s.tag} /></label>
                <label className="chip justify-self-start"><input type="checkbox" name="seeking" value="1" defaultChecked={s.seeking === "1"} />Looking for people</label>
                {s.q ? (
                  <label><span className="label">Sort by</span>
                    <select className="input" name="sort" defaultValue={s.sort}>
                      <option value="">Best match</option>
                      <option value="new">Newest</option>
                    </select>
                  </label>
                ) : null}
              </>
            )}
            <div className="flex gap-2"><button className="btn">Apply</button>{active ? <Link className="btn btn-quiet" href={toQuery({ ...parseSearch({}), q: s.q, type: s.type })}>Clear</Link> : null}</div>
          </div>
        </details>
        <div className="min-w-0">
          {loading ? <LeafSkeleton rows={6} /> : (
            <>
              <Suspense fallback={null}><FollowTopic s={s} /></Suspense>
              <Suspense fallback={<LeafSkeleton rows={6} />}><Results s={s} /></Suspense>
            </>
          )}
        </div>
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
    return <Empty action={<Link className="btn" href="/explore">Show everything</Link>}>Nothing matches. Try fewer words, or remove a filter.</Empty>;
  }
  return (
    <>
      {people.length ? (
        <ul className={`border-t ${work.length && morePeople <= people.length ? "mb-8" : ""}`} aria-label="People">
          {people.map((p) => (
            <li key={p.handle} className="flex items-center gap-4 border-b py-3.5">
              <Seal name={p.name} />
              <div className="min-w-0">
                <p><MemberLink handle={p.handle} name={p.name} /> <span className="hint">{accountTypes[p.account_type]}</span></p>
                <p className="[overflow-wrap:anywhere]">{p.current_work || p.interests.join(", ")}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {morePeople > people.length ? (
        <p className="mt-3 mb-8"><Link className="link" href={toQuery(s, { type: "people" })}>All {morePeople} people</Link></p>
      ) : null}
      {work.length ? (
        <LeafList>
          {work.map((c) => (
            <Leaf key={c.id} item={{ ...c, author: { name: c.author_name, handle: c.author_handle }, comments: Number(c.comment_count) }}>
              {c.visibility === "collaborators" || c.tags.length ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {c.visibility === "collaborators" ? <span className="mark text-brown">Collaborators</span> : null}
                  {c.tags.map((tag) => (
                    <Link key={tag} className="link-quiet text-[0.9375rem] [overflow-wrap:anywhere]" href={toQuery(s, { tag })} aria-label={`Filter by tag ${tag}`}>#{tag}</Link>
                  ))}
                </p>
              ) : null}
            </Leaf>
          ))}
        </LeafList>
      ) : null}
      <div className="mt-5 flex items-center justify-between gap-4">
        <p className="hint" role="status">{total ? plural(total, "result") : ""}</p>
        <div className="flex gap-2">
          {s.page > 1 ? <Link className="btn btn-small" href={toQuery(s, { page: s.page - 1 })}>Previous</Link> : null}
          {total > s.page * pageSize ? <Link className="btn btn-small" href={toQuery(s, { page: s.page + 1 })}>Next</Link> : null}
        </div>
      </div>
    </>
  );
}
