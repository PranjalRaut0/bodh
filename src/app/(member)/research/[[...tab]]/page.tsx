import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Empty, Leaf, LeafList, LeafSkeleton, PageTitle, Tabs, VisibilityMark } from "@/components/ui/pieces";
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
    <main id="main" className="wrap py-8 md:py-12">
      <PageTitle aside={<Link href="/create" className="btn">Create</Link>}>My research <span className="text-[1.25rem] text-brown">only you see this page</span></PageTitle>
      <Suspense fallback={<LeafSkeleton />}><Workspace params={params} /></Suspense>
    </main>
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
      : <Empty action={<Link href="/create/idea" className="btn btn-solid">Write an idea</Link>}>{tab === "drafts" ? "No drafts." : "No ideas yet. One line is enough to start."}</Empty>;
  }
  return (
    <LeafList>
      {data.map((c) => (
        <Leaf key={c.id} item={{ id: c.id, type: c.type, title: c.title, excerpt: (c.question || c.body).slice(0, 200) }}>
          <p className="mt-2 flex flex-wrap items-center gap-3"><VisibilityMark value={c.visibility} draft={!c.published_at} /><span className="hint">Edited {formatDay(c.updated_at)}</span></p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <Link href={`/c/${c.id}/edit`} className="btn btn-small">Edit</Link>
            {!c.published_at || c.visibility === "private" ? <ShareForm id={c.id} current={c.visibility} /> : null}
          </div>
        </Leaf>
      ))}
    </LeafList>
  );
}

async function Reading() {
  const viewer = await requireViewer();
  const data = must(await (await memberDb()).from("saves")
    .select("contribution:contributions!inner(id, type, title, question, body, fields, published_at, creator:profiles!contributions_creator_id_fkey(handle, name))")
    .eq("member_id", viewer.id).order("created_at", { ascending: false }).limit(100));
  return data?.length ? (
    <LeafList>{data.map(({ contribution: c }) => <Leaf key={c.id} item={{ ...c, excerpt: (c.question || c.body).slice(0, 200), author: c.creator }} />)}</LeafList>
  ) : <Empty action={<Link href="/explore" className="btn">Explore</Link>}>Anything you save while reading appears here.</Empty>;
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
      <ActionForm action={saveNote.bind(null, kind, null)} reset className="grid gap-3">
        {inputs()}
        <button className="btn btn-solid justify-self-start">{kind === "note" ? "Add note" : "Add reference"}</button>
      </ActionForm>
      <ul className="mt-8 border-t">
        {data?.map((n) => (
          <li key={n.id} className="border-b py-4">
            <h2 className="title text-[1.25rem] [overflow-wrap:anywhere]">{n.url ? <a className="link" href={n.url} rel="nofollow noopener" target="_blank">{n.title}</a> : n.title}</h2>
            {n.body ? <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{n.body}</p> : null}
            <p className="hint mt-1">Edited {formatDay(n.updated_at)}</p>
            <div className="mt-2 flex flex-wrap items-start gap-2">
              <details className="open:w-full">
                <summary className="btn btn-quiet btn-small">Edit</summary>
                <ActionForm action={saveNote.bind(null, kind, n.id)} className="mt-3 grid gap-3">{inputs(n)}<button className="btn btn-small justify-self-start">Save</button></ActionForm>
              </details>
              {kind === "note" ? <form action={noteToIdea.bind(null, n.id)}><button className="btn btn-quiet btn-small">Turn into an idea</button></form> : null}
              <form action={deleteNote.bind(null, n.id)}><button className="btn btn-quiet btn-small" aria-label={`Delete ${n.title}`}>Delete</button></form>
            </div>
          </li>
        ))}
      </ul>
      {data?.length ? null : <Empty>{kind === "note" ? "Notes stay private. Turn one into an idea when it is ready." : "Keep papers and links here. Only you see them."}</Empty>}
    </div>
  );
}
