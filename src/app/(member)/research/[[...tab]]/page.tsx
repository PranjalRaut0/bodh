import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Modal } from "@/components/ui/modal";
import { Empty, Main, PageTitle, Rows, RowsSkeleton, Tabs, VisibilityMark, WorkRow } from "@/components/ui/pieces";
import { formatDay } from "@/lib/format";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { ShareForm } from "@/modules/contributions/parts";
import { deleteNote, noteToIdea, saveNote } from "@/modules/workspace/actions";

export const metadata: Metadata = { title: "My research" };

const tabs = { ideas: "Ideas", drafts: "Drafts", reading: "Reading list", references: "References", notes: "Notes", published: "Published" };

export default function Research({ params }: PageProps<"/research/[[...tab]]">) {
  return (
    <Main>
      <PageTitle note="Only you see this page." aside={<Link href="/create" className={buttonVariants({ variant: "outline" })}>Create</Link>}>My research</PageTitle>
      <Suspense fallback={<RowsSkeleton />}><Workspace params={params} /></Suspense>
    </Main>
  );
}

async function Workspace({ params }: Pick<PageProps<"/research/[[...tab]]">, "params">) {
  const { tab: [tab = "ideas"] = [] } = await params;
  if (!Object.hasOwn(tabs, tab)) notFound();
  return (
    <>
      <Tabs label="My research" base="/research" tabs={tabs} current={tab} />
      <div className="mt-6">
        {tab === "reading" ? <Reading /> : tab === "notes" ? <Notes kind="note" /> : tab === "references" ? <Notes kind="reference" /> : <Work tab={tab} />}
      </div>
    </>
  );
}

async function Work({ tab }: { tab: string }) {
  const viewer = await requireViewer();
  let query = (await memberDb()).from("contributions")
    .select("id, type, title, question, body, visibility, published_at, updated_at").eq("creator_id", viewer.id);
  if (tab === "ideas") query = query.eq("type", "idea");
  if (tab === "drafts") query = query.is("published_at", null);
  if (tab === "published") query = query.not("published_at", "is", null);
  const data = must(await query.order("updated_at", { ascending: false }).limit(100));
  if (!data?.length) {
    return tab === "published" ? <Empty>Nothing published yet. Drafts are fine for as long as you need.</Empty>
      : <Empty action={<Link href="/create/idea" className={buttonVariants()}>Write an idea</Link>}>{tab === "drafts" ? "No drafts." : "No ideas yet. One line is enough to start."}</Empty>;
  }
  return (
    <Rows>
      {data.map((c) => (
        <WorkRow key={c.id} item={{ id: c.id, type: c.type, title: c.title, excerpt: (c.question || c.body).slice(0, 200) }}>
          <p className="mt-2 flex flex-wrap items-center gap-3"><VisibilityMark value={c.visibility} draft={!c.published_at} /><span className="hint">Edited {formatDay(c.updated_at)}</span></p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <Link href={`/c/${c.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</Link>
            {!c.published_at || c.visibility === "private" ? <ShareForm id={c.id} current={c.visibility} size="sm" /> : null}
          </div>
        </WorkRow>
      ))}
    </Rows>
  );
}

async function Reading() {
  const viewer = await requireViewer();
  const data = must(await (await memberDb()).from("saves")
    .select("contribution:contributions!inner(id, type, title, question, body, fields, published_at, creator:profiles!contributions_creator_id_fkey(handle, name))")
    .eq("member_id", viewer.id).order("created_at", { ascending: false }).limit(100));
  return data?.length ? (
    <Rows>{data.map(({ contribution: c }) => <WorkRow key={c.id} item={{ ...c, excerpt: (c.question || c.body).slice(0, 200), author: c.creator }} />)}</Rows>
  ) : <Empty action={<Link href="/explore" className={buttonVariants({ variant: "outline" })}>Explore</Link>}>Anything you save while reading appears here.</Empty>;
}

async function Notes({ kind }: { kind: "note" | "reference" }) {
  const viewer = await requireViewer();
  const data = must(await (await memberDb()).from("notes").select("id, title, body, url, updated_at")
    .eq("owner_id", viewer.id).eq("kind", kind).order("updated_at", { ascending: false }).limit(200));
  const inputs = (n?: { title: string; body: string; url: string }) => (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <label><span className="label">{kind === "note" ? "Title" : "Reference"}</span><input className="input" name="title" defaultValue={n?.title} maxLength={200} required /></label>
        <label><span className="label">Link</span><input className="input" name="url" inputMode="url" defaultValue={n?.url} /></label>
      </div>
      <label><span className="label">{kind === "note" ? "Note" : "Why it matters"}</span><textarea className="input" name="body" rows={3} defaultValue={n?.body} maxLength={20000} /></label>
    </>
  );
  return (
    <div className="max-w-3xl">
      <ActionForm action={saveNote.bind(null, kind, null)} reset className="panel grid gap-4 p-5 md:p-6">
        {inputs()}
        <Button className="justify-self-start">{kind === "note" ? "Add note" : "Add reference"}</Button>
      </ActionForm>
      <ul className="rows mt-8 empty:hidden">
        {data?.map((n) => (
          <li key={n.id} className="py-4">
            <h2 className="heading text-[1.25rem] [overflow-wrap:anywhere]">{n.url ? <a className="link" href={n.url} rel="nofollow noopener" target="_blank">{n.title}</a> : n.title}</h2>
            {n.body ? <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{n.body}</p> : null}
            <p className="hint mt-1">Edited {formatDay(n.updated_at)}</p>
            <div className="mt-2 flex flex-wrap items-start gap-2">
              <Modal size="sm" trigger="Edit" aria-label={`Edit ${n.title}`} title={kind === "note" ? "Edit note" : "Edit reference"}>
                <ActionForm action={saveNote.bind(null, kind, n.id)} className="grid gap-4">{inputs(n)}<Button className="justify-self-start">Save</Button></ActionForm>
              </Modal>
              {kind === "note" ? <form action={noteToIdea.bind(null, n.id)}><Button variant="outline" size="sm">Turn into an idea</Button></form> : null}
              <form action={deleteNote.bind(null, n.id)}><Button variant="outline" size="sm" aria-label={`Delete ${n.title}`}>Delete</Button></form>
            </div>
          </li>
        ))}
      </ul>
      {data?.length ? null : <div className="mt-8"><Empty>{kind === "note" ? "Notes stay private. Turn one into an idea when it is ready." : "Keep papers and links here. Only you see them."}</Empty></div>}
    </div>
  );
}
