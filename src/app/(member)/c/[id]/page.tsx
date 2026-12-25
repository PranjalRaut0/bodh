import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Call, Cover, Main, MemberLink, PageSkeleton, Section, titleSize, TypeMark, VisibilityMark } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { resourceKinds, statuses } from "@/config/site";
import { uuid } from "@/lib/forms";
import { formatDay, langOf } from "@/lib/format";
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
    <Main>
      <Suspense fallback={<PageSkeleton />}><Contribution {...props} /></Suspense>
    </Main>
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
    <>
      <Cover id={work.id} type={work.type} cell={8} className="h-32 md:h-52" />
      <header className="mt-6 md:mt-8">
        <p className="flex flex-wrap items-center gap-2">
          <TypeMark type={work.type} />
          <VisibilityMark value={work.visibility} draft={!work.published_at} />
          {work.published_at ? <Badge>{statuses[work.status]}</Badge> : null}
        </p>
        <h1 lang={langOf(work.title)} className={`display mt-4 max-w-[19em] ${titleSize(work.title, "text-[2.125rem] md:text-[3.5rem]")}`}>{work.title}</h1>
        <p className="mt-4 [overflow-wrap:anywhere]">
          <MemberLink {...work.creator} />
          {work.creator.affiliations[0] ? `, ${work.creator.affiliations[0].organisation} (unverified)` : ""}
          <span className="hint ml-4 whitespace-nowrap">{work.published_at ? formatDay(work.published_at) : `Edited ${formatDay(work.updated_at)}`}</span>
        </p>
        {work.hidden_at ? <p className="error mt-4">A moderator has hidden this. Only you and moderators can see it.</p> : null}
        <div className="mt-6 flex min-h-11 flex-wrap items-start gap-3"><Suspense fallback={null}><Toolbar work={work} /></Suspense></div>
      </header>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 md:mt-10 min-[64rem]:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <article className="panel p-5 md:p-10">
            {work.question ? (
              <section>
                <h2 className="hint font-semibold">Research question</h2>
                <p lang={langOf(work.question)} className="heading mt-2 text-[1.5rem] [overflow-wrap:anywhere] md:text-[1.875rem]">{work.question}</p>
              </section>
            ) : null}
            {work.seeking ? <Call className={work.question ? "mt-7" : ""}>{work.seeking}</Call> : null}
            {work.body ? <p className={`prose-body ${work.question || work.seeking ? "mt-7" : ""}`}><Linked text={work.body} /></p> : null}
            {parts.map(([label, value]) => (
              <section key={label} className="mt-9"><h2 className="heading text-[1.3125rem]">{label}</h2><p className="prose-body mt-2"><Linked text={value} /></p></section>
            ))}
            {work.type === "resource" ? (
              <dl className="mt-8 grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-2 border-y py-5">
                <dt className="font-semibold">Kind</dt><dd>{resourceKinds[details.resource_kind as keyof typeof resourceKinds] ?? "Other"}</dd>
                {details.link ? <><dt className="font-semibold">Link</dt><dd><Linked text={details.link} /></dd></> : null}
                <dt className="font-semibold">License</dt><dd className="[overflow-wrap:anywhere]">{details.license || "Not stated"}</dd>
              </dl>
            ) : null}
            {work.attachments.length || work.refs.length ? (
              <section className="mt-9">
                <h2 className="heading mb-3 text-[1.3125rem]">Attachments and references</h2>
                {work.attachments.length ? <Files work={work} /> : null}
                {work.refs.length ? (
                  <ol className="mt-3 list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-muted-foreground">
                    {work.refs.map((r, i) => <li key={i} className="[overflow-wrap:anywhere]"><Linked text={r} /></li>)}
                  </ol>
                ) : null}
              </section>
            ) : null}
            {work.published_at ? <div className="mt-9 border-t pt-6"><Reactions work={work} /></div> : null}
          </article>
          <Discussion work={work} />
        </div>

        <aside className="min-w-0">
          {work.grown ? (
            <Section title="Now a project">
              <Link className="link [overflow-wrap:anywhere]" href={`/projects/${work.grown.contribution.id}`}>{work.grown.contribution.title}</Link>
            </Section>
          ) : null}
          <Section title="Contributors"><Suspense fallback={null}><Team work={work} /></Suspense></Section>
          <Suspense fallback={null}><ManageMembers work={work} /></Suspense>
          <Section title="Fields and tags"><Topics work={work} /></Section>
          <Section title="Version history"><Versions work={work} /></Section>
          {work.activity.length ? <Section title="Activity"><Activity work={work} /></Section> : null}
          <div className="mt-10"><Suspense fallback={null}><ContributionRecord work={work} /></Suspense></div>
          <div className="mt-8"><ReportButton contribution={work.id} /></div>
        </aside>
      </div>
    </>
  );
}

async function Toolbar({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  return (
    <>
      <AskToJoin work={work} />
      {state?.can_edit ? <Link className={buttonVariants({ variant: "outline" })} href={`/c/${work.id}/edit`}>{work.published_at ? "Edit" : "Keep editing"}</Link> : null}
      {state?.is_creator && (!work.published_at || work.visibility === "private") ? <ShareForm id={work.id} current={work.visibility} /> : null}
      {state?.is_creator && !work.grown ? (
        <ActionForm action={promoteToProject.bind(null, work.id)}><Button variant="outline">Start a project</Button></ActionForm>
      ) : null}
      {work.published_at ? <Toggle action={setSaved.bind(null, work.id)} pressed={state?.saved ?? false} on="Saved" off="Save" size="default" icon={<Bookmark />} /> : null}
    </>
  );
}
