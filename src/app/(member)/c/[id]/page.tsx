import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { LeafSkeleton, MemberLink, Section, VisibilityMark } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { resourceKinds, statuses, types } from "@/config/site";
import { uuid } from "@/lib/forms";
import { formatDay } from "@/lib/format";
import { Discussion, Reactions } from "@/modules/comments/discussion";
import { promoteToProject, setSaved } from "@/modules/contributions/actions";
import { Activity, Files, Linked, ShareForm, Topics, Versions } from "@/modules/contributions/parts";
import { getRecentPublicIds, getViewerState, getWork, type Work } from "@/modules/contributions/queries";
import { ReportButton } from "@/modules/moderation/report-button";
import { AskToJoin, ContributionRecord, ManageMembers, Team } from "@/modules/projects/membership";

type Props = PageProps<"/c/[id]">;

// Recent public work is ready before the first visit; the rest is kept after it.
export async function generateStaticParams() {
  const ids = await getRecentPublicIds();
  return (ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]).map((id) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const work = uuid.test(id) ? await getWork(id) : null;
  return work ? { title: work.title, description: (work.question || work.body).slice(0, 160) } : { title: "Not found" };
}

export default function Page(props: Props) {
  return (
    <main id="main" className="wrap py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Contribution {...props} /></Suspense>
    </main>
  );
}

async function Contribution({ params }: Props) {
  const { id } = await params;
  const work = uuid.test(id) ? await getWork(id) : null;
  if (!work) notFound();
  if (work.type === "project") redirect(`/projects/${id}`);
  const { details } = work;
  const parts = [["Objectives", details.objectives], ["Method", details.method], ["Plan", details.plan]].filter(([, v]) => v);
  return (
    <div className="grid gap-x-14 gap-y-10 md:grid-cols-[minmax(0,1fr)_18rem]">
      <article className="min-w-0">
        <p className="mb-3 flex flex-wrap items-center gap-2">
          <span className="mark text-navy">{types[work.type].label}</span>
          <VisibilityMark value={work.visibility} draft={!work.published_at} />
          {work.published_at ? <span className="mark text-brown">{statuses[work.status]}</span> : null}
        </p>
        <h1 className="text-[2rem] [overflow-wrap:anywhere] md:text-[2.75rem]">{work.title}</h1>
        <p className="hint mt-3">
          <MemberLink {...work.creator} />
          {work.creator.affiliations[0] ? `, ${work.creator.affiliations[0].organisation} (unverified)` : ""}
          <span className="mx-2" aria-hidden="true">/</span>
          {work.published_at ? formatDay(work.published_at) : `Edited ${formatDay(work.updated_at)}`}
        </p>
        {work.hidden_at ? <p className="error mt-4">A moderator has hidden this. Only you and moderators can see it.</p> : null}
        <div className="mt-5 flex min-h-11 flex-wrap items-start gap-3"><Suspense fallback={null}><Toolbar work={work} /></Suspense></div>
        {work.seeking ? <p className="mt-5 border-l-4 border-double border-maroon pl-4"><span className="font-semibold text-maroon">Looking for:</span> {work.seeking}</p> : null}

        {work.question ? (
          <section className="mt-8">
            <h2 className="section-title">Research question</h2>
            <p className="title mt-2 max-w-[34em] text-[1.4375rem] leading-snug [overflow-wrap:anywhere]">{work.question}</p>
          </section>
        ) : null}
        {work.body ? <p className="prose-body mt-7"><Linked text={work.body} /></p> : null}
        {parts.map(([label, value]) => (
          <section key={label} className="mt-7"><h2 className="section-title">{label}</h2><p className="prose-body mt-2"><Linked text={value} /></p></section>
        ))}
        {work.type === "resource" ? (
          <dl className="mt-7 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y py-4">
            <dt className="font-semibold">Kind</dt><dd>{resourceKinds[details.resource_kind as keyof typeof resourceKinds] ?? "Other"}</dd>
            {details.link ? <><dt className="font-semibold">Link</dt><dd><Linked text={details.link} /></dd></> : null}
            <dt className="font-semibold">License</dt><dd>{details.license || "Not stated"}</dd>
          </dl>
        ) : null}
        {work.attachments.length || work.refs.length ? (
          <section className="mt-9">
            <h2 className="section-title mb-3">Attachments and references</h2>
            {work.attachments.length ? <Files work={work} /> : null}
            {work.refs.length ? (
              <ol className="mt-3 list-decimal space-y-1.5 pl-6 marker:text-brown">
                {work.refs.map((r, i) => <li key={i} className="[overflow-wrap:anywhere]"><Linked text={r} /></li>)}
              </ol>
            ) : null}
          </section>
        ) : null}
        {work.published_at ? <div className="mt-8"><Reactions work={work} /></div> : null}
        <Discussion work={work} />
      </article>

      <aside className="min-w-0">
        {work.grown ? (
          <Section title="Now a project">
            <Link className="link" href={`/projects/${work.grown.contribution.id}`}>{work.grown.contribution.title}</Link>
          </Section>
        ) : null}
        <Section title="Contributors"><Suspense fallback={null}><Team work={work} /></Suspense></Section>
        <Suspense fallback={null}><ManageMembers work={work} /></Suspense>
        <Section title="Fields and tags"><Topics work={work} /></Section>
        <Section title="Version history"><Versions work={work} /></Section>
        {work.activity.length ? <Section title="Activity"><Activity work={work} /></Section> : null}
        <div className="mt-9"><Suspense fallback={null}><ContributionRecord work={work} /></Suspense></div>
        <div className="mt-8"><ReportButton contribution={work.id} /></div>
      </aside>
    </div>
  );
}

async function Toolbar({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  return (
    <>
      <AskToJoin work={work} />
      {state?.can_edit ? <Link className="btn" href={`/c/${work.id}/edit`}>{work.published_at ? "Edit" : "Keep editing"}</Link> : null}
      {state?.is_creator && (!work.published_at || work.visibility === "private") ? <ShareForm id={work.id} current={work.visibility} /> : null}
      {state?.is_creator && !work.grown ? (
        <ActionForm action={promoteToProject.bind(null, work.id)}><button className="btn">Start a project</button></ActionForm>
      ) : null}
      {work.published_at ? <Toggle action={setSaved.bind(null, work.id)} pressed={state?.saved ?? false} on="Saved" off="Save" className="btn btn-quiet" /> : null}
    </>
  );
}
