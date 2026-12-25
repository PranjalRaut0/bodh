import Link from "next/link";
import type { ReactNode } from "react";
import { types, visibilities, type ContributionType, type Visibility } from "@/config/site";
import { formatDay, href, initial, plural } from "@/lib/format";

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
    <section id={id} className="mt-9 first:mt-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="section-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-l-4 border-double border-brown py-2 pl-4">
      <p>{children}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Seal({ name, size = "size-10 text-lg" }: { name: string; size?: string }) {
  return (
    <span aria-hidden="true" className={`title inline-grid shrink-0 place-items-center rounded-[2px] bg-navy leading-none text-straw ${size}`}>
      {initial(name)}
    </span>
  );
}

export const MemberLink = ({ handle, name }: { handle: string; name: string }) => (
  <Link href={`/members/${handle}`} className="link-quiet font-[550] [overflow-wrap:anywhere]">{name}</Link>
);

export function VisibilityMark({ value, draft }: { value: Visibility; draft?: boolean }) {
  return (
    <span className={`mark ${value === "public" && !draft ? "text-olive" : "text-brown"}`}>
      {draft ? "Draft: only you" : value === "private" ? "Private: only you" : visibilities[value].label}
    </span>
  );
}

export type LeafItem = {
  id: string; type: ContributionType; title: string; excerpt?: string; seeking?: string; fields?: string[];
  published_at?: string | null; author?: { name: string; handle: string } | null; comments?: number;
};

export function Leaf({ item, children }: { item: LeafItem; children?: ReactNode }) {
  return (
    <li className="leaf">
      <div className="leaf-margin"><span>{types[item.type].label}</span></div>
      <div className="leaf-body">
        <p className="leaf-inline text-[0.9375rem] font-semibold text-olive">{types[item.type].label}</p>
        <h3 className="title text-[1.375rem] [overflow-wrap:anywhere]">
          <Link href={href(item)} className="no-underline hover:underline">{item.title}</Link>
        </h3>
        {item.excerpt ? <p className="mt-1 line-clamp-2 max-w-[62ch] [overflow-wrap:anywhere]">{item.excerpt}</p> : null}
        {item.seeking ? <p className="mt-1 font-[550] text-maroon">Looking for: {item.seeking}</p> : null}
        <p className="hint mt-1.5 flex flex-wrap gap-x-3">
          {item.author ? <MemberLink {...item.author} /> : null}
          {item.published_at ? <span>{formatDay(item.published_at)}</span> : null}
          {item.comments ? <span>{plural(item.comments, "comment")}</span> : null}
          {item.fields?.length ? <span>{item.fields.join(", ")}</span> : null}
        </p>
        {children}
      </div>
    </li>
  );
}

export const LeafList = ({ children }: { children: ReactNode }) => <ul className="border-t">{children}</ul>;

export function LeafSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="border-t">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="leaf">
          <div className="leaf-margin" />
          <div className="leaf-body grid gap-2.5">
            <div className="skeleton h-6 w-3/5" /><div className="skeleton h-4 w-4/5" /><div className="skeleton h-4 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-[2rem] md:text-[2.5rem]">{children}</h1>
      {aside}
    </div>
  );
}
