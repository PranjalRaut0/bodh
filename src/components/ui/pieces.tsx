import { MessageSquare, UsersRound } from "lucide-react";
import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { Weave } from "@/components/weave";
import { types, visibilities, type ContributionType, type Visibility } from "@/config/site";
import { formatDay, href, initial, langOf, plural } from "@/lib/format";
import { Badge } from "./badge";

export function Tabs({ label, base, tabs, current }: {
  label: string; base: string; tabs: Record<string, string>; current: string;
}) {
  return (
    <nav aria-label={label} className="tabs">
      {Object.entries(tabs).map(([key, name], i) => (
        <Link key={key} href={i === 0 ? base : `${base}/${key}`} aria-current={key === current ? "page" : undefined} scroll={false}>
          {name}
        </Link>
      ))}
    </nav>
  );
}

export function Section({ title, children, action, id }: { title: string; children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <section id={id} className="mt-10 first:mt-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="heading text-[1.3125rem]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Nothing here yet: an unwoven patch with a line of thread, and what to do about it. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-input border-dashed bg-card/60">
      <span aria-hidden="true" className="selvedge block w-20" />
      <div className="px-5 py-6 sm:px-6">
        <p className="max-w-[56ch] font-medium">{children}</p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}

const threads = ["idea", "proposal", "resource", "project"] as const;

/** A member's initial on their own thread colour. */
export function Seal({ name, size = "size-10 text-lg" }: { name: string; size?: string }) {
  const thread = threads[[...name].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % 4];
  return (
    <span aria-hidden="true" className={`thread-${thread} inline-grid shrink-0 place-items-center overflow-hidden bg-[var(--g)] leading-none font-bold text-[var(--on)] ${size}`}>
      {initial(name)}
    </span>
  );
}

export const MemberLink = ({ handle, name }: { handle: string; name: string }) => (
  <Link href={`/members/${handle}`} className="link-quiet relative z-1 text-foreground [overflow-wrap:anywhere]">{name}</Link>
);

export function VisibilityMark({ value, draft }: { value: Visibility; draft?: boolean }) {
  return <Badge variant={value === "public" && !draft ? "muted" : "outline"}>{draft ? "Draft: only you" : value === "private" ? "Private: only you" : visibilities[value].label}</Badge>;
}

export const TypeMark = ({ type }: { type: ContributionType }) => <Badge variant="thread" className={`thread-${type}`}>{types[type].label}</Badge>;

/** A cover that travels between a card and the page it opens. Use at most once per work on a page. */
export const Cover = ({ id, type, cell, className }: { id: string; type: ContributionType; cell?: number; className?: string }) => (
  <ViewTransition name={`cover-${id}`} share="cover" default="none"><div className={className}><Weave seed={id} type={type} cell={cell} className="size-full" /></div></ViewTransition>
);

export type WorkItem = {
  id: string; type: ContributionType; title: string; excerpt?: string; seeking?: string; fields?: string[];
  published_at?: string | null; author?: { name: string; handle: string } | null; comments?: number;
};

const Meta = ({ item }: { item: WorkItem }) => (
  <p className="hint flex flex-wrap gap-x-3 gap-y-0.5">
    {item.author ? <MemberLink {...item.author} /> : null}
    {item.published_at ? <span>{formatDay(item.published_at)}</span> : null}
    {item.comments ? <span className="inline-flex items-center gap-1.5"><MessageSquare aria-hidden="true" className="size-3.5" />{plural(item.comments, "comment")}</span> : null}
    {item.fields?.length ? <span>{item.fields.join(", ")}</span> : null}
  </p>
);

const Seeking = ({ children }: { children: string }) => (
  <p className="flex items-start gap-2 font-semibold text-rani [overflow-wrap:anywhere]">
    <UsersRound aria-hidden="true" className="mt-1 size-4 shrink-0" /><span>Looking for: {children}</span>
  </p>
);

/** Titles can run to 200 characters. Long ones step down so the page still starts near the top. */
export const titleSize = (title: string, usual: string) => (title.length > 80 ? "text-[1.625rem] md:text-[2.25rem]" : usual);

/** What this work needs from a reader, on its own page. */
export const Call = ({ children, className = "" }: { children: string; className?: string }) => (
  <p className={`flex items-start gap-3 bg-marigold p-4 text-night [overflow-wrap:anywhere] ${className}`}>
    <UsersRound aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><span><span className="font-bold">Looking for:</span> {children}</span>
  </p>
);

/** A piece of work as a gallery card. The whole card opens it; links inside stay their own targets. */
export function WorkCard({ item, children, wide = false }: { item: WorkItem; children?: ReactNode; wide?: boolean }) {
  return (
    <li className={`group panel relative flex min-w-0 flex-col transition-[border-color] duration-150 hover:border-foreground ${wide ? "md:col-span-2 md:flex-row" : ""}`}>
      <Cover id={item.id} type={item.type} cell={wide ? 9 : 7} className={wide ? "h-40 shrink-0 md:h-auto md:min-h-72 md:w-1/2" : "h-36 shrink-0"} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 p-5">
        <TypeMark type={item.type} />
        <h3 lang={langOf(item.title)} className={`heading ${wide ? "text-[1.5rem] md:text-[2rem]" : "text-[1.3125rem]"}`}>
          <Link href={href(item)} className="no-underline line-clamp-4 after:absolute after:inset-0 group-hover:underline group-hover:decoration-2" title={item.title.length > 80 ? item.title : undefined}>{item.title}</Link>
        </h3>
        {item.excerpt ? <p className="line-clamp-3 [overflow-wrap:anywhere]">{item.excerpt}</p> : null}
        {item.seeking ? <Seeking>{item.seeking}</Seeking> : null}
        {children}
        <div className="mt-auto pt-1"><Meta item={item} /></div>
      </div>
    </li>
  );
}

export const WorkGrid = ({ children, className = "sm:grid-cols-2 min-[70rem]:grid-cols-3" }: { children: ReactNode; className?: string }) => (
  <ul className={`grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 ${className}`}>{children}</ul>
);

/** The same work as a line in a list, for places where you manage things rather than browse them. */
export function WorkRow({ item, children }: { item: WorkItem; children?: ReactNode }) {
  return (
    <li className="group flex gap-4 py-5 md:gap-6">
      <Cover id={item.id} type={item.type} cell={4} className="size-14 shrink-0 md:size-24" />
      <div className="min-w-0 flex-1">
        <p className="hint mb-0.5 font-semibold">{types[item.type].label}</p>
        <h3 lang={langOf(item.title)} className="heading text-[1.25rem]"><Link href={href(item)} className="no-underline hover:underline">{item.title}</Link></h3>
        {item.excerpt ? <p className="mt-1.5 line-clamp-2 max-w-[68ch] [overflow-wrap:anywhere]">{item.excerpt}</p> : null}
        {item.seeking ? <div className="mt-1.5"><Seeking>{item.seeking}</Seeking></div> : null}
        {item.author || item.published_at || item.comments || item.fields?.length ? <div className="mt-2"><Meta item={item} /></div> : null}
        {children}
      </div>
    </li>
  );
}

export const Rows = ({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) => (
  <ul aria-label={label} className={`rows ${className}`}>{children}</ul>
);

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="border-t">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-4 border-b py-5 md:gap-6">
          <div className="skeleton size-14 shrink-0 md:size-24" />
          <div className="grid flex-1 content-start gap-3 pt-1"><div className="skeleton h-6 w-3/5" /><div className="skeleton h-4 w-4/5" /><div className="skeleton h-4 w-2/5" /></div>
        </div>
      ))}
    </div>
  );
}

export function GridSkeleton({ cards = 6, className }: { cards?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading">
      <WorkGrid className={className}>
        {Array.from({ length: cards }, (_, i) => (
          <li key={i} className="panel"><div className="skeleton h-36" /><div className="grid gap-3 p-5"><div className="skeleton h-6 w-24" /><div className="skeleton h-6 w-4/5" /><div className="skeleton h-4" /><div className="skeleton h-4 w-2/5" /></div></li>
        ))}
      </WorkGrid>
    </div>
  );
}

export const FormSkeleton = () => (
  <div role="status" aria-label="Loading" className="grid gap-6">
    <div className="skeleton h-12 w-3/5" />
    {[12, 24, 40, 24].map((h, i) => <div key={i} className="grid gap-2"><div className="skeleton h-5 w-28" /><div className="skeleton" style={{ height: `${h / 4}rem` }} /></div>)}
  </div>
);

/** The space a contribution or project page takes while it loads. */
export const PageSkeleton = () => (
  <div role="status" aria-label="Loading">
    <div className="skeleton h-32 md:h-48" />
    <div className="mt-6 grid gap-4"><div className="skeleton h-7 w-40" /><div className="skeleton h-12 w-4/5" /><div className="skeleton h-5 w-1/3" /></div>
  </div>
);

export function PageTitle({ children, aside, note }: { children: ReactNode; aside?: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-9">
      <div className="min-w-0">
        <h1 className="display text-[2.25rem] md:text-[3.25rem]">{children}</h1>
        {note ? <p className="hint mt-2">{note}</p> : null}
      </div>
      {aside}
    </div>
  );
}

/** How far along something is, one stitch per step. The words beside it carry the same numbers. */
export function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  const stitches = Math.min(total, 24);
  const filled = Math.round((done / Math.max(total, 1)) * stitches);
  return (
    <div role="img" aria-label={label} className="flex h-3 max-w-80 gap-0.5">
      {Array.from({ length: stitches }, (_, i) => <span key={i} className={`flex-1 ${i < filled ? "bg-cobalt" : "bg-border"}`} />)}
    </div>
  );
}

/** Every page's frame. `side` hangs a length of cloth beside a form on wide screens. */
export function Main({ children, narrow = false, side }: { children: ReactNode; narrow?: boolean; side?: ReactNode }) {
  return (
    <main id="main" className="wrap pt-8 pb-6 md:pt-12">
      {narrow || side ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-14 min-[80rem]:grid-cols-[minmax(0,48rem)_minmax(0,1fr)]">
          <div className="max-w-3xl min-w-0">{children}</div>
          {side ? <div className="sticky top-12 hidden h-[calc(100dvh-6rem)] min-[80rem]:block">{side}</div> : null}
        </div>
      ) : children}
    </main>
  );
}
