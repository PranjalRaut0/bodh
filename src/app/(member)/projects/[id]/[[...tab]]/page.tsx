import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Empty, LeafSkeleton, MemberLink, Section, Tabs, VisibilityMark } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { statuses } from "@/config/site";
import { uuid } from "@/lib/forms";
import { formatDay } from "@/lib/format";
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
    <main id="main" className="wrap py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Project {...props} /></Suspense>
    </main>
  );
}

async function Project({ params }: Props) {
  const { id, tab: [tab = "overview"] = [] } = await params;
  const work = uuid.test(id) ? await getWork(id) : null;
  if (!work || !Object.hasOwn(tabs, tab)) notFound();
  if (work.type !== "project") redirect(`/c/${id}`);
  return (
    <>
      <p className="mb-3 flex flex-wrap items-center gap-2">
        <span className="mark text-navy">Research project</span>
        <VisibilityMark value={work.visibility} draft={!work.published_at} />
        {work.published_at ? <span className="mark text-brown">{statuses[work.status]}</span> : null}
      </p>
      <h1 className="text-[2rem] [overflow-wrap:anywhere] md:text-[2.75rem]">{work.title}</h1>
      {work.hidden_at ? <p className="error mt-3">A moderator has hidden this. Only its creator and moderators can see it.</p> : null}
      <div className="mt-4 flex min-h-11 flex-wrap items-start gap-3"><Suspense fallback={null}><Toolbar work={work} /></Suspense></div>
      <div className="mt-6"><Tabs label="Project" base={`/projects/${id}`} tabs={tabs} current={tab} /></div>
      <div className="mt-7"><Panel tab={tab} work={work} /></div>
    </>
  );
}

async function Toolbar({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  return (
    <>
      <AskToJoin work={work} />
      {state?.can_edit ? <Link className="btn" href={`/c/${work.id}/edit`}>Edit project</Link> : null}
      {state?.is_creator && !work.published_at ? <ShareForm id={work.id} current={work.visibility} /> : null}
      {work.published_at ? <Toggle action={setSaved.bind(null, work.id)} pressed={state?.saved ?? false} on="Saved" off="Save" className="btn btn-quiet" /> : null}
    </>
  );
}

function Panel({ tab, work }: { tab: string; work: Work }) {
  switch (tab) {
    case "tasks": return (
      <>
        <Suspense fallback={<LeafSkeleton />}><TaskBoard work={work} /></Suspense>
        <div className="mt-10"><Suspense fallback={null}><Alongside work={work} /></Suspense></div>
        <div className="mt-10 max-w-3xl"><Suspense fallback={null}><ContributionRecord work={work} /></Suspense></div>
      </>
    );
    case "documents": return (
      <div className="max-w-3xl">
        <Section title="Files"><Suspense fallback={<LeafSkeleton rows={1} />}><ProjectFiles work={work} /></Suspense></Section>
        <Section title="Linked documents">
          <Suspense fallback={<LeafSkeleton rows={2} />}><Entries work={work} kind="document" empty="No documents yet. Link a draft from Docs, Overleaf or GitHub." /></Suspense>
        </Section>
      </div>
    );
    case "references": return <div className="max-w-3xl"><Suspense fallback={<LeafSkeleton rows={2} />}><Entries work={work} kind="reference" empty="No references yet." /></Suspense></div>;
    case "results": return (
      <div className="max-w-3xl">
        <Suspense fallback={<LeafSkeleton rows={2} />}><Entries work={work} kind="result" empty="No results yet. Early and negative ones count." /></Suspense>
        <p className="hint mt-6">Data files and figures go under <Link className="link" href={`/projects/${work.id}/documents`}>Documents</Link>.</p>
      </div>
    );
    case "discussion": return <div className="-mt-10 max-w-3xl"><Discussion work={work} /></div>;
    case "activity": return (
      <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_18rem]">
        <Section title="Activity">
          {work.activity.length ? <Activity work={work} limit={30} /> : <Empty>Activity is recorded as the team works.</Empty>}
        </Section>
        <Section title="Version history"><Versions work={work} /></Section>
      </div>
    );
  }
  const origin = work.project?.origin;
  return (
    <div className="grid gap-x-14 gap-y-10 md:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <Section title="Objective">
          {work.project?.objective ? <p className="title max-w-[34em] text-[1.4375rem] leading-snug [overflow-wrap:anywhere]">{work.project.objective}</p>
            : <p>No objective written yet.</p>}
        </Section>
        {work.seeking ? <p className="mt-7 border-l-4 border-double border-maroon pl-4"><span className="font-semibold text-maroon">Looking for:</span> {work.seeking}</p> : null}
        {work.body ? <p className="prose-body mt-7"><Linked text={work.body} /></p> : null}
        <Section title="Progress updates">
          <Suspense fallback={<LeafSkeleton rows={1} />}><Entries work={work} kind="update" empty="No updates yet." /></Suspense>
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
