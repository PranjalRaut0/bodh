import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Empty, Main, PageTitle, Rows, RowsSkeleton, Section, VisibilityMark, WorkRow } from "@/components/ui/pieces";
import { roles } from "@/config/site";
import { plural } from "@/lib/format";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { Invitations } from "@/modules/projects/invitations";

export const metadata: Metadata = { title: "Projects" };

export default function Projects() {
  return (
    <Main>
      <PageTitle aside={<Link href="/create/project" className={buttonVariants({ variant: "outline" })}>New project</Link>}>Your projects</PageTitle>
      <Suspense fallback={<RowsSkeleton />}><Invitations /></Suspense>
      <Suspense fallback={<RowsSkeleton rows={3} />}><Mine /></Suspense>
      <p className="mt-8"><Link className="link" href="/explore?type=project">Browse public projects</Link></p>
    </Main>
  );
}

async function Mine() {
  const viewer = await requireViewer();
  const db = await memberDb();
  const [rows, requestRows] = await Promise.all([
    db.from("project_members")
      .select("role, project:contributions!inner(id, type, title, visibility, published_at, seeking, fields, updated_at, project:projects!projects_contribution_id_fkey(objective, tasks(status, assignee_id)))")
      .eq("member_id", viewer.id).order("created_at", { ascending: false }),
    // Row level security returns other people's requests only for work this member leads.
    db.from("join_requests").select("contribution_id").eq("status", "pending").neq("member_id", viewer.id),
  ]);
  const data = must(rows);
  const waiting = Map.groupBy(must(requestRows) ?? [], (r) => r.contribution_id);
  if (!data?.length) {
    return <Empty action={<Link href="/create/project" className={buttonVariants()}>Start a project</Link>}>You are not on a project yet. Start one, grow one from an idea, or ask to join someone else&apos;s.</Empty>;
  }
  return (
    <Section title="On your desk">
      <Rows>
        {data.map(({ role, project: p }) => {
          const open = (p.project?.tasks ?? []).filter((t) => t.assignee_id === viewer.id && t.status !== "done").length;
          const asking = waiting.get(p.id)?.length;
          return (
            <WorkRow key={p.id} item={{ ...p, excerpt: p.project?.objective }}>
              <p className="mt-2 flex flex-wrap items-center gap-3">
                <span>{roles[role]}</span><VisibilityMark value={p.visibility} draft={!p.published_at} />
                {open ? <Link className="link" href={`/projects/${p.id}/tasks`}>{plural(open, "open task")} for you</Link> : null}
                {asking ? <Link className="link" href={`/projects/${p.id}#requests`}>{plural(asking, "join request")} to answer</Link> : null}
              </p>
            </WorkRow>
          );
        })}
      </Rows>
    </Section>
  );
}
