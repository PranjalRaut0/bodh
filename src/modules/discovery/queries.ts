import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fields, isType, statuses, type Status } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { memberDb, publicDb, type Db } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";

export const pageSize = 20;
export const periods = { week: ["Past week", 7], month: ["Past month", 30], year: ["Past year", 365] } as const;

type Raw = Record<string, string | string[] | undefined>;
export type Search = {
  q: string; type: string; field: string; institution: string; status: string; since: string; tag: string;
  seeking: string; sort: string; page: number;
};

/** Reads filters from the address, dropping anything unknown. */
export function parseSearch(raw: Raw): Search {
  const one = (key: string, max = 100) => { const v = raw[key]; return typeof v === "string" ? v.trim().slice(0, max) : ""; };
  const known = (value: string, list: readonly string[]) => (list.includes(value) ? value : "");
  const type = one("type");
  return {
    q: one("q", 200), type: type === "people" || isType(type) ? type : "",
    field: known(one("field"), fields), institution: one("institution"), status: known(one("status"), Object.keys(statuses)),
    since: known(one("since"), Object.keys(periods)), tag: one("tag", 60).replace(/^#/, "").toLowerCase(),
    seeking: known(one("seeking"), ["1"]), sort: known(one("sort"), ["new"]),
    page: Math.min(Math.max(Number(one("page")) || 1, 1), 50),
  };
}

export const toQuery = (s: Search, change: Partial<Search> = {}) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...s, page: 1, ...change })) if (value && !(key === "page" && value === 1)) query.set(key, String(value));
  const text = query.toString();
  return text ? `/explore?${text}` : "/explore";
};

/** A list query's rows. Failures throw, so an error is never shown or cached as "nothing found". */
export const rows = <T,>(result: { data: T[] | null; error: { message: string } | null }): T[] => must(result) ?? [];

const work = async (db: Db, s: Search) =>
  rows(await db.rpc("explore", {
    p_q: s.q, p_field: s.field, p_institution: s.institution, p_tag: s.tag,
    p_type: isType(s.type) ? s.type : undefined, p_status: (s.status as Status) || undefined,
    p_since: s.since ? new Date(Date.now() - periods[s.since as keyof typeof periods][1] * 864e5).toISOString() : undefined,
    p_seeking: s.seeking === "1", p_sort: s.sort === "new" ? "newest" : "relevance",
    p_limit: pageSize, p_offset: (s.page - 1) * pageSize,
  }));
const people = async (db: Db, s: Search, limit = pageSize) =>
  rows(await db.rpc("search_members", { p_q: s.q, p_institution: s.institution, p_limit: limit, p_offset: (s.page - 1) * limit }));

async function run(db: Db, s: Search) {
  if (s.type === "people") return { work: [], people: await people(db, s) };
  // People appear beside the work when words were typed and no work-only filter is on.
  const alsoPeople = s.q && !s.type && !s.field && !s.status && !s.since && !s.tag && !s.seeking && s.page === 1;
  const [found, members] = await Promise.all([work(db, s), alsoPeople ? people(db, s, 4) : []]);
  return { work: found, people: members };
}

async function runPublic(s: Search) {
  "use cache";
  cacheLife("public");
  cacheTag("feed");
  return run(publicDb(), s);
}

/** Visitors share cached results. A member's results can include work shared with them, so those are never cached. */
export async function search(s: Search) {
  return (await getViewer()) ? run(await memberDb(), s) : runPublic(s);
}

/** Public work for the homepage. */
export async function getFeed() {
  "use cache";
  cacheLife("public");
  cacheTag("feed");
  const db = publicDb();
  const [recent, questions] = await Promise.all([
    db.rpc("explore", { p_limit: 5 }),
    db.rpc("explore", { p_seeking: true, p_status: "open", p_limit: 4 }),
  ]);
  return { recent: rows(recent), questions: rows(questions) };
}
