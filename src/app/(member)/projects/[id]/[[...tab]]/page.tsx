import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Call, Cover, Empty, Main, MemberLink, PageSkeleton, RowsSkeleton, Section, Tabs, titleSize, TypeMark, VisibilityMark } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { statuses } from "@/config/site";
import { uuid } from "@/lib/forms";
import { formatDay, langOf } from "@/lib/format";
import { Discussion } from "@/modules/comments/discussion";
import { setSaved } from "@/modules/contributions/actions";
import { Activity, Linked, ShareForm, Topics, Versions } from "@/modules/contributions/parts";
import { getViewerState, getWork, type Work } from "@/modules/contributions/queries";
import { ReportButton } from "@/modules/moderation/report-button";
import { AskToJoin, ContributionRecord, ManageMembers, Team } from "@/modules/projects/membership";
import { Alongside, Entries, Milestones, ProjectFiles, TaskBoard } from "@/modules/projects/workspace";

const tabs = {
  overview: "Overview", tasks: "Tasks", documents: "Documents", references: "References",
  results: "Results", discussion: "Discussion", activity: "Activity",
};
type Props = PageProps<"/projects/[id]/[[...tab]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const work = uuid.test(id) ? await getWork(id) : null;
  return { title: work?.title ?? "Not found" };
}

export default function Page(props: Props) {
  return (
    <Main>
      <Suspense fallback={<PageSkeleton />}><Project {...props} /></Suspense>
    </Main>
  );
}

async function Project({ params }: Props) {
  const { id, tab: [tab = "overview"] = [] } = await params;
  const work = uuid.test(id) ? await getWork(id) : null;
  if (!work || !Object.hasOwn(tabs, tab)) notFound();
  if (work.type !== "project") redirect(`/c/${id}`);
  return (
    <>
      <Cover id={work.id} type="project" cell={8} className={tab === "overview" ? "h-32 md:h-52" : "h-14 md:h-20"} />
      <p className="mt-6 flex flex-wrap items-center gap-2 md:mt-8">
        <TypeMark type="project" />
        <VisibilityMark value={work.visibility} draft={!work.published_at} />
        {work.published_at ? <Badge>{statuses[work.status]}</Badge> : null}
      </p>
      <h1 lang={langOf(work.title)} className={`display mt-4 max-w-[19em] ${titleSize(work.title, tab === "overview" ? "text-[2.125rem] md:text-[3.5rem]" : "text-[2.125rem] md:text-[2.5rem]")}`}>{work.title}</h1>
      {work.hidden_at ? <p className="error mt-3">A moderator has hidden this. Only its creator and moderators can see it.</p> : null}
      <div className="mt-5 flex min-h-11 flex-wrap items-start gap-3"><Suspense fallback={null}><Toolbar work={work} /></Suspense></div>
      <div className="mt-8"><Tabs label="Project" base={`/projects/${id}`} tabs={tabs} current={tab} /></div>
      <div className="mt-8"><Panel tab={tab} work={work} /></div>
    </>
  );
}

async function Toolbar({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  return (
    <>
      <AskToJoin work={work} />
      {state?.can_edit ? <Link className={buttonVariants({ variant: "outline" })} href={`/c/${work.id}/edit`}>Edit project</Link> : null}
      {state?.is_creator && !work.published_at ? <ShareForm id={work.id} current={work.visibility} /> : null}
      {work.published_at ? <Toggle action={setSaved.bind(null, work.id)} pressed={state?.saved ?? false} on="Saved" off="Save" size="default" icon={<Bookmark />} /> : null}
    </>
  );
}

function Panel({ tab, work }: { tab: string; work: Work }) {
  switch (tab) {
    case "tasks": return (
      <>
        <Suspense fallback={<RowsSkeleton />}><TaskBoard work={work} /></Suspense>
        <div className="mt-10"><Suspense fallback={null}><Alongside work={work} /></Suspense></div>
        <div className="mt-10 max-w-3xl"><Suspense fallback={null}><ContributionRecord work={work} /></Suspense></div>
      </>
    );
    case "documents": return (
      <div className="max-w-3xl">
        <Section title="Files"><Suspense fallback={<RowsSkeleton rows={1} />}><ProjectFiles work={work} /></Suspense></Section>
        <Section title="Linked documents">
          <Suspense fallback={<RowsSkeleton rows={2} />}><Entries work={work} kind="document" empty="No documents yet. Link a draft from Docs, Overleaf or GitHub." /></Suspense>
        </Section>
      </div>
    );
    case "references": return <div className="max-w-3xl"><Suspense fallback={<RowsSkeleton rows={2} />}><Entries work={work} kind="reference" empty="No references yet." /></Suspense></div>;
    case "results": return (
      <div className="max-w-3xl">
        <Suspense fallback={<RowsSkeleton rows={2} />}><Entries work={work} kind="result" empty="No results yet. Early and negative ones count." /></Suspense>
        <p className="hint mt-6">Data files and figures go under <Link className="link" href={`/projects/${work.id}/documents`}>Documents</Link>.</p>
      </div>
    );
    case "discussion": return <div className="max-w-3xl [&>section]:mt-0"><Discussion work={work} /></div>;
    case "activity": return (
      <div className="grid gap-10 min-[64rem]:grid-cols-[minmax(0,1fr)_19rem]">
        <Section title="Activity">
          {work.activity.length ? <Activity work={work} limit={30} /> : <Empty>Activity is recorded as the team works.</Empty>}
        </Section>
        <Section title="Version history"><Versions work={work} /></Section>
      </div>
    );
  }
  const origin = work.project?.origin;
  return (
    <div className="grid gap-x-14 gap-y-10 grid-cols-[minmax(0,1fr)] min-[64rem]:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <Section title="Objective">
          {work.project?.objective ? <p className="heading max-w-[30em] text-[1.5rem] md:text-[1.75rem] [overflow-wrap:anywhere]">{work.project.objective}</p>
            : <p>No objective written yet.</p>}
        </Section>
        {work.seeking ? <Call className="mt-7">{work.seeking}</Call> : null}
        {work.body ? <p className="prose-body mt-7"><Linked text={work.body} /></p> : null}
        <Section title="Progress updates">
          <Suspense fallback={<RowsSkeleton rows={1} />}><Entries work={work} kind="update" empty="No updates yet." /></Suspense>
        </Section>
        <Section title="Milestones"><Suspense fallback={null}><Milestones work={work} /></Suspense></Section>
      </div>
      <aside className="min-w-0">
        <Section title="Team">
          <Suspense fallback={null}><Team work={work} /></Suspense>
          <p className="hint mt-2">
            The owner is not automatically an author. <Link className="link" href={`/projects/${work.id}/tasks#record`}>See the contribution record</Link>
          </p>
        </Section>
        <Suspense fallback={null}><ManageMembers work={work} /></Suspense>
        {origin ? <Section title="Grown from"><Link className="link" href={`/c/${origin.id}`}>{origin.title}</Link></Section> : null}
        <Section title="Fields and tags"><Topics work={work} /></Section>
        <p className="hint mt-8">Created by <MemberLink {...work.creator} /> on {formatDay(work.created_at)}</p>
        <div className="mt-2"><ReportButton contribution={work.id} /></div>
      </aside>
    </div>
  );
}
