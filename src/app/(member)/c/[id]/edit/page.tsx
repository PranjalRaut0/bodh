import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeafSkeleton, PageTitle, Section } from "@/components/ui/pieces";
import { types } from "@/config/site";
import { uuid } from "@/lib/forms";
import { fileSize, href } from "@/lib/format";
import { deleteDraft, removeAttachment } from "@/modules/contributions/actions";
import { ContributionForm } from "@/modules/contributions/contribution-form";
import { getOwnWork, getViewerState } from "@/modules/contributions/queries";

export const metadata: Metadata = { title: "Edit" };

export default function Edit(props: PageProps<"/c/[id]/edit">) {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Editor {...props} /></Suspense>
    </main>
  );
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
          <ul className="border-t">
            {work.attachments.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-4 border-b py-3">
                <span className="[overflow-wrap:anywhere]">{f.filename} <span className="hint">{fileSize(f.size)}</span></span>
                <form action={removeAttachment.bind(null, id, f.id)}>
                  <button className="btn btn-quiet btn-small" aria-label={`Remove ${f.filename}`}>Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {!published && state.is_creator ? (
        <Section title="Delete this draft">
          <details>
            <summary className="btn btn-quiet">Delete draft</summary>
            <form action={deleteDraft.bind(null, id)} className="mt-3 flex flex-wrap items-center gap-3">
              <span>This cannot be undone.</span><button className="btn border-maroon! text-maroon!">Yes, delete it</button>
            </form>
          </details>
        </Section>
      ) : null}
    </>
  );
}
