import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, Main, MemberLink, PageTitle, RowsSkeleton } from "@/components/ui/pieces";
import { reportReasons } from "@/config/site";
import { formatTime } from "@/lib/format";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { moderate } from "@/modules/moderation/actions";

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

export default function Moderation({ searchParams }: PageProps<"/moderation">) {
  return (
    <Main>
      <PageTitle>Reports</PageTitle>
      <Suspense fallback={<RowsSkeleton />}><Queue searchParams={searchParams} /></Suspense>
    </Main>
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
        <ul className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
          {data.map((r) => (
            <li key={r.id} className="panel p-5 md:p-6">
              <p className="flex flex-wrap items-center gap-2">
                <Badge variant="alert">{reportReasons[r.reason as keyof typeof reportReasons]}</Badge>
                <Badge>{r.comment_id ? "Comment" : "Contribution"}</Badge>
                {r.is_hidden ? <Badge>Hidden</Badge> : null}
                {closed ? <Badge>{r.status === "resolved" ? "Resolved" : "Dismissed"}</Badge> : null}
              </p>
              {r.is_public ? (
                <>
                  <p className="heading mt-2 text-[1.25rem] [overflow-wrap:anywhere]"><Link className="link" href={`/c/${r.contribution_id}${r.comment_id ? `#comment-${r.comment_id}` : ""}`}>{r.title}</Link></p>
                  {r.excerpt ? <blockquote className="mt-2 bg-muted px-4 py-3 [overflow-wrap:anywhere]">{r.excerpt}</blockquote> : null}
                  <p className="hint mt-1">By <MemberLink handle={r.author_handle} name={r.author_name} /></p>
                </>
              ) : <p className="mt-2">This work is not public, so its content is not shown here.</p>}
              <p className="mt-3">{r.details ? <>Reporter&apos;s note: {r.details}</> : "The reporter left no note."}</p>
              <p className="hint">Reported {r.reporter_handle ? <>by <MemberLink handle={r.reporter_handle} name={r.reporter_name} /> </> : null}on {formatTime(r.created_at)}</p>
              <form action={moderate.bind(null, r.id)} className="mt-3 flex flex-wrap gap-2">
                <Button name="action" value={r.is_hidden ? "unhide" : "hide"} variant="outline" size="sm">{r.is_hidden ? "Unhide" : "Hide from everyone"}</Button>
                {closed ? null : (
                  <>
                    <Button name="action" value="resolved" size="sm">Mark resolved</Button>
                    <Button name="action" value="dismissed" variant="outline" size="sm">Dismiss</Button>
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
