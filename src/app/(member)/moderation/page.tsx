import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Empty, LeafSkeleton, MemberLink, PageTitle } from "@/components/ui/pieces";
import { reportReasons } from "@/config/site";
import { formatTime } from "@/lib/format";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { moderate } from "@/modules/moderation/actions";

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

export default function Moderation({ searchParams }: PageProps<"/moderation">) {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <PageTitle>Reports</PageTitle>
      <Suspense fallback={<LeafSkeleton />}><Queue searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function Queue({ searchParams }: Pick<PageProps<"/moderation">, "searchParams">) {
  const closed = (await searchParams).show === "closed";
  if (!(await requireViewer()).is_moderator) notFound();
  const data = must(await (await memberDb()).rpc("moderation_queue", { p_status: closed ? "closed" : "open" }));
  return (
    <>
      <nav aria-label="Reports" className="tabs">
        <Link href="/moderation" aria-current={closed ? undefined : "page"}>Open</Link>
        <Link href="/moderation?show=closed" aria-current={closed ? "page" : undefined}>Closed</Link>
      </nav>
      {data?.length ? (
        <ul>
          {data.map((r) => (
            <li key={r.id} className="border-b py-5">
              <p className="flex flex-wrap items-center gap-2">
                <span className="mark text-maroon">{reportReasons[r.reason as keyof typeof reportReasons]}</span>
                <span className="mark text-brown">{r.comment_id ? "Comment" : "Contribution"}</span>
                {r.is_hidden ? <span className="mark text-navy">Hidden</span> : null}
                {closed ? <span className="mark text-olive">{r.status === "resolved" ? "Resolved" : "Dismissed"}</span> : null}
              </p>
              {r.is_public ? (
                <>
                  <p className="title mt-2 text-[1.25rem] [overflow-wrap:anywhere]"><Link className="link" href={`/c/${r.contribution_id}${r.comment_id ? `#comment-${r.comment_id}` : ""}`}>{r.title}</Link></p>
                  {r.excerpt ? <blockquote className="mt-2 border-l-4 border-double border-brown pl-4 font-serif [overflow-wrap:anywhere]">{r.excerpt}</blockquote> : null}
                  <p className="hint mt-1">By <MemberLink handle={r.author_handle} name={r.author_name} /></p>
                </>
              ) : <p className="mt-2">This work is not public, so its content is not shown here.</p>}
              <p className="mt-3">{r.details ? <>Reporter&apos;s note: {r.details}</> : "The reporter left no note."}</p>
              <p className="hint">Reported {r.reporter_handle ? <>by <MemberLink handle={r.reporter_handle} name={r.reporter_name} /> </> : null}on {formatTime(r.created_at)}</p>
              <form action={moderate.bind(null, r.id)} className="mt-3 flex flex-wrap gap-2">
                <button name="action" value={r.is_hidden ? "unhide" : "hide"} className="btn btn-small">{r.is_hidden ? "Unhide" : "Hide from everyone"}</button>
                {closed ? null : (
                  <>
                    <button name="action" value="resolved" className="btn btn-solid btn-small">Mark resolved</button>
                    <button name="action" value="dismissed" className="btn btn-quiet btn-small">Dismiss</button>
                  </>
                )}
              </form>
            </li>
          ))}
        </ul>
      ) : <div className="mt-6"><Empty>{closed ? "No closed reports." : "No open reports."}</Empty></div>}
    </>
  );
}
