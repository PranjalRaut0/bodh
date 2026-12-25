import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Empty, MemberLink, Section } from "@/components/ui/pieces";
import { fileSize, formatDay, formatTime } from "@/lib/format";
import { Linked } from "@/modules/contributions/parts";
import { getViewerState, type Work } from "@/modules/contributions/queries";
import {
  addEntry, addMilestone, addTask, moveTask, removeEntry, removeFile, removeMilestone, removeTask,
  renameMilestone, setMilestone, updateEntry, updateTask,
} from "./actions";
import { getProjectWork, isPublic } from "./queries";
import { UploadForm } from "./upload-form";

const columns = { todo: "To do", doing: "Doing", done: "Done" } as const;

/** "Edit" under an item. Closed, it costs one line; open, it takes the full width. */
function Editor({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="open:w-full">
      <summary className="link-quiet inline-block py-1 text-[0.9375rem]" aria-label={label}>Edit</summary>
      <div className="mt-2 grid gap-2 text-ink">{children}</div>
    </details>
  );
}

function Delete({ action, confirm, label, children = "Delete" }: {
  action: Parameters<typeof ActionForm>[0]["action"]; confirm: string; label: string; children?: ReactNode;
}) {
  return (
    <ActionForm action={action} confirm={confirm}>
      <button className="link-quiet py-1 text-[0.9375rem]" aria-label={label}>{children}</button>
    </ActionForm>
  );
}

type Person = { id: string; name: string };

const AssigneeSelect = ({ people, value = "" }: { people: Person[]; value?: string }) => (
  <select className="input h-11 py-0!" name="assignee" defaultValue={value}>
    <option value="">Nobody yet</option>
    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
);

export async function TaskBoard({ work }: { work: Work }) {
  const [{ tasks }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  const edits = state?.can_work;
  const team = work.team.map((m) => ({ id: m.member_id, name: m.member.name }));
  // Read after the request's cookies, so this is the day of the visit and not of the build.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
  return (
    <>
      <div className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:border-y">
        {Object.entries(columns).map(([status, label]) => {
          const list = tasks.filter((t) => t.status === status);
          return (
            <section key={status} aria-label={label} className="min-w-0 md:px-5 md:py-5 md:first:pl-0 md:last:pr-0">
              <h2 className="section-title mb-3">{label} <span className="font-normal text-brown tabular-nums">{list.length}</span></h2>
              <ul className="grid gap-3">
                {list.map((t) => {
                  const overdue = t.due_on && t.due_on < today && status !== "done";
                  // Someone who finished a task and then left is not on the team any more.
                  const people = t.assignee_id && t.assignee && !team.some((p) => p.id === t.assignee_id)
                    ? [...team, { id: t.assignee_id, name: `${t.assignee.name} (left)` }] : team;
                  return (
                    <li key={t.id} className="border bg-paper p-3.5">
                      <p className="font-[550] [overflow-wrap:anywhere]">{t.title}</p>
                      <p className="hint flex flex-wrap gap-x-3">
                        {t.assignee ? <MemberLink {...t.assignee} /> : <span>Unassigned</span>}
                        {t.due_on ? <span className={overdue ? "font-semibold text-maroon" : ""}>{overdue ? "Overdue: " : "Due "}{formatDay(t.due_on)}</span> : null}
                      </p>
                      {edits ? (
                        <>
                          <ActionForm action={moveTask.bind(null, work.id, t.id)} className="mt-2.5 flex flex-wrap gap-2 [&>p]:w-full">
                            {Object.entries(columns).filter(([to]) => to !== status).map(([to, name]) => (
                              <button key={to} name="to" value={to} className="btn btn-quiet btn-small" aria-label={`Move "${t.title}" to ${name}`}>{name}</button>
                            ))}
                          </ActionForm>
                          <div className="mt-1">
                            <Editor label={`Edit "${t.title}"`}>
                              <ActionForm action={updateTask.bind(null, work.id, t.id)} className="grid gap-2">
                                <label><span className="label">Task</span><input className="input" name="title" defaultValue={t.title} maxLength={200} required /></label>
                                <label><span className="label">Assigned to</span><AssigneeSelect people={people} value={t.assignee_id ?? ""} /></label>
                                <input type="hidden" name="was" value={t.assignee_id ?? ""} />
                                <label><span className="label">Due</span><input className="input" type="date" name="due_on" defaultValue={t.due_on ?? ""} /></label>
                                <button className="btn btn-small justify-self-start">Save task</button>
                              </ActionForm>
                              <Delete action={removeTask.bind(null, work.id, t.id)} confirm={`Delete "${t.title}"?`} label={`Delete "${t.title}"`}>Delete task</Delete>
                            </Editor>
                          </div>
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {list.length ? null : <p className="hint">Nothing here.</p>}
            </section>
          );
        })}
      </div>
      {edits ? (
        <ActionForm action={addTask.bind(null, work.id)} reset className="mt-6 grid items-end gap-3 md:grid-cols-[2fr_1fr_auto_auto] [&>p]:col-span-full">
          <label><span className="label">New task</span><input className="input" name="title" maxLength={200} required /></label>
          <label><span className="label">Assign to</span><AssigneeSelect people={team} /></label>
          <label><span className="label">Due</span><input className="input" type="date" name="due_on" /></label>
          <button className="btn btn-solid">Add task</button>
        </ActionForm>
      ) : null}
    </>
  );
}

/** Under the board: the latest documents and talk, so the team sees both without leaving. */
export async function Alongside({ work }: { work: Work }) {
  const { entries } = await getProjectWork(work.id, isPublic(work));
  const documents = [
    ...work.attachments.map((f) => ({ id: f.id, name: f.filename, url: `/files/${f.id}`, at: null })),
    ...entries.filter((e) => e.kind === "document").map((e) => ({ id: e.id, name: e.title, url: e.url, at: e.created_at })),
  ].slice(0, 4);
  const comments = work.comments.filter((c) => !c.deleted_at && !c.hidden_at).slice(-3).reverse();
  const base = `/projects/${work.id}`;
  return (
    <div className="grid gap-x-14 gap-y-9 md:grid-cols-2">
      <div className="min-w-0">
        <Section title="Documents and drafts" action={<Link className="link" href={`${base}/documents`}>All documents</Link>}>
          {documents.length ? (
            <ul className="border-t">
              {documents.map((d) => (
                <li key={d.id} className="border-b py-2.5 [overflow-wrap:anywhere]">
                  {d.url ? <a className="link" href={d.url} rel="nofollow noopener" target={d.at ? "_blank" : undefined}>{d.name}</a> : d.name}
                </li>
              ))}
            </ul>
          ) : <p className="hint">Nothing linked yet.</p>}
        </Section>
      </div>
      <div className="min-w-0">
        <Section title="Discussion" action={<Link className="link" href={`${base}/discussion`}>Open discussion</Link>}>
          <p className="hint mb-2">Community feedback, not peer review</p>
          {comments.length ? (
            <ul className="border-t">
              {comments.map((c) => (
                <li key={c.id} className="border-b py-2.5">
                  <p className="line-clamp-2 font-serif [overflow-wrap:anywhere]">{c.body}</p>
                  <p className="hint flex flex-wrap gap-x-3">
                    <MemberLink {...c.author} /><span>{formatTime(c.created_at)}</span>
                    <Link className="link-quiet" href={`${base}/discussion#comment-${c.id}`} aria-label={`Reply to ${c.author.name}`}>Reply</Link>
                  </p>
                </li>
              ))}
            </ul>
          ) : <p className="hint">No comments yet.</p>}
        </Section>
      </div>
    </div>
  );
}

export async function Milestones({ work }: { work: Work }) {
  const [{ milestones }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  return (
    <>
      {milestones.length ? (
        <ol className="border-t">
          {milestones.map((m, i) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b py-2.5">
              <span className="w-5 text-brown tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{m.title}</span>
              {m.done ? <span className="mark text-olive">Reached</span> : null}
              {state?.can_work ? (
                <>
                  <ActionForm action={setMilestone.bind(null, work.id, m.id, !m.done)}>
                    <button className="btn btn-quiet btn-small" aria-label={`${m.done ? "Reopen" : "Mark reached"}: ${m.title}`}>{m.done ? "Reopen" : "Mark reached"}</button>
                  </ActionForm>
                  <Editor label={`Edit milestone "${m.title}"`}>
                    <ActionForm action={renameMilestone.bind(null, work.id, m.id)} className="flex flex-wrap items-end gap-2 [&>p]:w-full">
                      <label className="min-w-52 flex-1"><span className="label">Milestone</span><input className="input" name="title" defaultValue={m.title} maxLength={160} required /></label>
                      <button className="btn btn-small">Rename</button>
                    </ActionForm>
                    <Delete action={removeMilestone.bind(null, work.id, m.id)} confirm={`Delete the milestone "${m.title}"?`} label={`Delete milestone "${m.title}"`}>Delete milestone</Delete>
                  </Editor>
                </>
              ) : null}
            </li>
          ))}
        </ol>
      ) : <p>No milestones yet.</p>}
      {state?.can_work ? (
        <ActionForm action={addMilestone.bind(null, work.id)} reset className="mt-4 flex flex-wrap items-end gap-3 [&>p]:w-full">
          <label className="min-w-52 flex-1"><span className="label">New milestone</span><input className="input" name="title" maxLength={160} required /></label>
          <button className="btn">Add milestone</button>
        </ActionForm>
      ) : null}
    </>
  );
}

const labels = {
  document: { add: "Link a document", title: "Name", url: true, body: false },
  reference: { add: "Add a reference", title: "Reference", url: true, body: false },
  result: { add: "Add a result", title: "Summary", url: true, body: true },
  update: { add: "Post an update", title: "What happened", url: false, body: true },
} as const;
type Kind = keyof typeof labels;

function EntryFields({ kind, value }: { kind: Kind; value?: { title: string; body: string; url: string } }) {
  const form = labels[kind];
  // A promoted reference or an older entry may carry a field its kind does not normally ask for.
  const url = form.url || Boolean(value?.url);
  const body = form.body || Boolean(value?.body);
  return (
    <>
      <div className={url ? "grid gap-3 md:grid-cols-2" : ""}>
        <label><span className="label">{form.title}</span><input className="input" name="title" defaultValue={value?.title} maxLength={300} required /></label>
        {url ? <label><span className="label">Link</span><input className="input" name="url" inputMode="url" defaultValue={value?.url} /></label> : null}
      </div>
      {body ? <label><span className="label">Details</span><textarea className="input" name="body" rows={2} defaultValue={value?.body} maxLength={20000} /></label> : null}
    </>
  );
}

export async function Entries({ work, kind, empty }: { work: Work; kind: Kind; empty: string }) {
  const [{ entries }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  const list = entries.filter((e) => e.kind === kind);
  return (
    <>
      {list.length ? (
        <ul className="border-t">
          {list.map((e) => (
            <li key={e.id} className="border-b py-3.5">
              <p className="font-[550] [overflow-wrap:anywhere]">
                {e.url ? <a className="link" href={e.url} rel="nofollow noopener" target="_blank">{e.title}</a> : e.title}
              </p>
              {e.body ? <p className="mt-1 max-w-[62ch] font-serif text-[1.0625rem] whitespace-pre-line [overflow-wrap:anywhere]"><Linked text={e.body} /></p> : null}
              <div className="hint mt-1 flex flex-wrap items-center gap-x-3">
                {e.author ? <MemberLink {...e.author} /> : null}<span>{formatDay(e.created_at)}</span>
                {state?.can_work ? (
                  <Editor label={`Edit "${e.title}"`}>
                    <ActionForm action={updateEntry.bind(null, work.id, e.id)} className="grid gap-3">
                      <EntryFields kind={kind} value={e} />
                      <button className="btn btn-small justify-self-start">Save changes</button>
                    </ActionForm>
                    <Delete action={removeEntry.bind(null, work.id, e.id)} confirm={`Remove "${e.title}"?`} label={`Remove "${e.title}"`}>Remove</Delete>
                  </Editor>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{empty}</Empty>}
      {state?.can_work ? (
        <ActionForm action={addEntry.bind(null, work.id, kind)} reset className="mt-5 grid gap-3">
          <EntryFields kind={kind} />
          <button className="btn justify-self-start">{labels[kind].add}</button>
        </ActionForm>
      ) : null}
    </>
  );
}

/** Uploaded files, with upload and removal for the people who work on the project. */
export async function ProjectFiles({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  return (
    <>
      {work.attachments.length ? (
        <ul className="border-t">
          {work.attachments.map((f) => (
            <li key={f.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2.5">
              <a className="link min-w-0 [overflow-wrap:anywhere]" href={`/files/${f.id}`}>{f.filename}</a>
              <span className="hint flex items-baseline gap-3">
                {fileSize(f.size)}
                {state?.can_work ? (
                  <Delete action={removeFile.bind(null, work.id, f.id)} confirm={`Remove ${f.filename}?`} label={`Remove ${f.filename}`}>Remove</Delete>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : <p>No files yet.</p>}
      {state?.can_work ? <UploadForm id={work.id} /> : null}
    </>
  );
}
