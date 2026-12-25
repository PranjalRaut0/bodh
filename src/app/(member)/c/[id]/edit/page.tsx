import { Weave } from "@/components/weave";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Main, PageTitle, FormSkeleton, Section } from "@/components/ui/pieces";
import { Modal } from "@/components/ui/modal";
import { types } from "@/config/site";
import { uuid } from "@/lib/forms";
import { fileSize, href } from "@/lib/format";
import { deleteDraft, removeAttachment } from "@/modules/contributions/actions";
import { ContributionForm } from "@/modules/contributions/contribution-form";
import { getOwnWork, getViewerState } from "@/modules/contributions/queries";

export const metadata: Metadata = { title: "Edit" };

export default function Edit(props: PageProps<"/c/[id]/edit">) {
  return (
    <Main side={<Suspense fallback={null}><Cloth {...props} /></Suspense>}>
      <Suspense fallback={<FormSkeleton />}><Editor {...props} /></Suspense>
    </Main>
  );
}

/** The same cloth this work wears everywhere else. */
async function Cloth({ params }: PageProps<"/c/[id]/edit">) {
  const { id } = await params;
  const work = uuid.test(id) ? await getOwnWork(id) : null;
  return work ? <Weave seed={work.id} type={work.type} cell={9} className="h-full" /> : null;
}

async function Editor({ params }: PageProps<"/c/[id]/edit">) {
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const [work, state] = await Promise.all([getOwnWork(id), getViewerState(id)]);
  if (!work || !state?.can_edit) notFound();
  const published = Boolean(work.published_at);
  return (
    <>
      <PageTitle>Edit {types[work.type].label.toLowerCase()}</PageTitle>
      <ContributionForm type={work.type} value={{
        id, title: work.title, body: work.body, question: work.question, objective: work.project?.objective ?? "",
        details: work.details, refs: work.refs, fields: work.fields, tags: work.tags, seeking: work.seeking,
        status: work.status, visibility: work.visibility, published, canManage: state.can_manage, isCreator: state.is_creator, href: href(work),
      }} />
      {work.attachments.length ? (
        <Section title="Attached files">
          <ul className="rows">
            {work.attachments.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-4 py-3">
                <span className="[overflow-wrap:anywhere]">{f.filename} <span className="hint">{fileSize(f.size)}</span></span>
                <form action={removeAttachment.bind(null, id, f.id)}>
                  <Button variant="outline" size="sm" aria-label={`Remove ${f.filename}`}>Remove</Button>
                </form>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {!published && state.is_creator ? (
        <Section title="Delete this draft">
          <Modal trigger="Delete draft" title="Delete this draft?" description="This cannot be undone." variant="destructive">
            <form action={deleteDraft.bind(null, id)}><Button variant="destructive">Yes, delete it</Button></form>
          </Modal>
        </Section>
      ) : null}
    </>
  );
}
