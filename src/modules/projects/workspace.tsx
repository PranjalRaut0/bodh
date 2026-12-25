import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Modal } from "@/components/ui/modal";
import { Empty, MemberLink, Meter, Section } from "@/components/ui/pieces";
import { fileSize, formatDay, formatTime, plural } from "@/lib/format";
import { Linked } from "@/modules/contributions/parts";
import { getViewerState, type Work } from "@/modules/contributions/queries";
import {
  addEntry, addMilestone, addTask, moveTask, removeEntry, removeFile, removeMilestone, removeTask,
  renameMilestone, setMilestone, updateEntry, updateTask,
} from "./actions";
import { getProjectWork, isPublic } from "./queries";
import { UploadForm } from "./upload-form";

const tops = { todo: "border-t-input", doing: "border-t-marigold", done: "border-t-leaf" };
const columns = { todo: "To do", doing: "Doing", done: "Done" } as const;

/** "Edit" under an item, in a dialog so the list behind it keeps its place. */
function Editor({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <Modal plain className="action" trigger="Edit" aria-label={label} title={title}>
      <div className="grid gap-3">{children}</div>
    </Modal>
  );
}

function Delete({ action, confirm, label, verb = "Delete", children = "Delete" }: {
  action: Parameters<typeof ActionForm>[0]["action"]; confirm: string; label: string; verb?: string; children?: ReactNode;
}) {
  return (
    <ActionForm action={action} confirm={confirm} confirmLabel={verb}>
      <button className="action" aria-label={label}>{children}</button>
    </ActionForm>
  );
}

type Person = { id: string; name: string };

const AssigneeSelect = ({ people, value = "" }: { people: Person[]; value?: string }) => (
  <select className="input" name="assignee" defaultValue={value}>
    <option value="">Nobody yet</option>
    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
);

export async function TaskBoard({ work }: { work: Work }) {
  const [{ tasks }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  const edits = state?.can_work;
  const done = tasks.filter((t) => t.status === "done").length;
  const team = work.team.map((m) => ({ id: m.member_id, name: m.member.name }));
  // Read after the request's cookies, so this is the day of the visit and not of the build.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
  return (
    <>
      {tasks.length ? (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="w-56"><Meter done={done} total={tasks.length} label={`${done} of ${plural(tasks.length, "task")} done`} /></div>
          <p className="font-semibold tabular-nums">{done} of {plural(tasks.length, "task")} done</p>
        </div>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-3">
        {Object.entries(columns).map(([status, label]) => {
          const list = tasks.filter((t) => t.status === status);
          return (
            <section key={status} aria-label={label} className={`min-w-0 border-t-[6px] bg-muted p-3 ${tops[status as keyof typeof columns]}`}>
              <h2 className="heading mb-3 flex justify-between px-1 pt-1 text-[1.1875rem]">{label} <span className="tabular-nums">{list.length}</span></h2>
              <ul className="grid gap-3">
                {list.map((t) => {
                  const overdue = t.due_on && t.due_on < today && status !== "done";
                  // Someone who finished a task and then left is not on the team any more.
                  const people = t.assignee_id && t.assignee && !team.some((p) => p.id === t.assignee_id)
                    ? [...team, { id: t.assignee_id, name: `${t.assignee.name} (left)` }] : team;
                  return (
                    <li key={t.id} className="panel p-4">
                      <p className="font-semibold [overflow-wrap:anywhere]">{t.title}</p>
                      <p className="hint flex flex-wrap gap-x-3">
                        {t.assignee ? <MemberLink {...t.assignee} /> : <span>Unassigned</span>}
                        {t.due_on ? <span className={overdue ? "font-bold text-destructive" : ""}>{overdue ? "Overdue: " : "Due "}{formatDay(t.due_on)}</span> : null}
                      </p>
                      {edits ? (
                        <>
                          <ActionForm action={moveTask.bind(null, work.id, t.id)} className="mt-2.5 flex flex-wrap gap-2 [&>p]:w-full">
                            {Object.entries(columns).filter(([to]) => to !== status).map(([to, name]) => (
                              <Button key={to} name="to" value={to} variant="outline" size="sm" aria-label={`Move "${t.title}" to ${name}`}>{name}</Button>
                            ))}
                          </ActionForm>
                          <div className="mt-1">
                            <Editor label={`Edit "${t.title}"`} title="Edit task">
                              <ActionForm action={updateTask.bind(null, work.id, t.id)} className="grid gap-2">
                                <label><span className="label">Task</span><input className="input" name="title" defaultValue={t.title} maxLength={200} required /></label>
                                <label><span className="label">Assigned to</span><AssigneeSelect people={people} value={t.assignee_id ?? ""} /></label>
                                <input type="hidden" name="was" value={t.assignee_id ?? ""} />
                                <label><span className="label">Due</span><input className="input" type="date" name="due_on" defaultValue={t.due_on ?? ""} /></label>
                                <Button variant="outline" size="sm" className="justify-self-start">Save task</Button>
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
              {list.length ? null : <p className="hint px-1 pb-2">Nothing here.</p>}
            </section>
          );
        })}
      </div>
      {edits ? (
        <ActionForm action={addTask.bind(null, work.id)} reset className="panel mt-5 grid items-end gap-4 p-5 min-[64rem]:grid-cols-[2fr_1fr_auto_auto] [&>p]:col-span-full">
          <label><span className="label">New task</span><input className="input" name="title" maxLength={200} required /></label>
          <label><span className="label">Assign to</span><AssigneeSelect people={team} /></label>
          <label><span className="label">Due</span><input className="input" type="date" name="due_on" /></label>
          <Button>Add task</Button>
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
            <ul className="rows">
              {documents.map((d) => (
                <li key={d.id} className="py-2.5 [overflow-wrap:anywhere]">
                  {d.url ? <a className="link" href={d.url} rel="nofollow noopener" target={d.at ? "_blank" : undefined}>{d.name}</a> : d.name}
                </li>
              ))}
            </ul>
          ) : <p className="hint">Nothing linked yet.</p>}
        </Section>
      </div>
      <div className="min-w-0">
        <Section title="Discussion" action={<Link className="link" href={`${base}/discussion`}>Open discussion</Link>}>
          <p className="mb-3"><Badge variant="muted">Community feedback, not peer review</Badge></p>
          {comments.length ? (
            <ul className="rows">
              {comments.map((c) => (
                <li key={c.id} className="py-2.5">
                  <p className="line-clamp-2 [overflow-wrap:anywhere]">{c.body}</p>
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
  const reached = milestones.filter((m) => m.done).length;
  return (
    <>
      {milestones.length ? (
        <>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="w-56"><Meter done={reached} total={milestones.length} label={`${reached} of ${plural(milestones.length, "milestone")} reached`} /></div>
          <p className="font-semibold tabular-nums">{reached} of {milestones.length} reached</p>
        </div>
        <ol className="rows">
          {milestones.map((m, i) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className="w-5 text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{m.title}</span>
              {m.done ? <Badge>Reached</Badge> : null}
              {state?.can_work ? (
                <>
                  <ActionForm action={setMilestone.bind(null, work.id, m.id, !m.done)}>
                    <Button variant="outline" size="sm" aria-label={`${m.done ? "Reopen" : "Mark reached"}: ${m.title}`}>{m.done ? "Reopen" : "Mark reached"}</Button>
                  </ActionForm>
                  <Editor label={`Edit milestone "${m.title}"`} title="Edit milestone">
                    <ActionForm action={renameMilestone.bind(null, work.id, m.id)} className="flex flex-wrap items-end gap-2 [&>p]:w-full">
                      <label className="min-w-52 flex-1"><span className="label">Milestone</span><input className="input" name="title" defaultValue={m.title} maxLength={160} required /></label>
                      <Button variant="outline" size="sm">Rename</Button>
                    </ActionForm>
                    <Delete action={removeMilestone.bind(null, work.id, m.id)} confirm={`Delete the milestone "${m.title}"?`} label={`Delete milestone "${m.title}"`}>Delete milestone</Delete>
                  </Editor>
                </>
              ) : null}
            </li>
          ))}
        </ol>
        </>
      ) : <Empty>No milestones yet.</Empty>}
      {state?.can_work ? (
        <ActionForm action={addMilestone.bind(null, work.id)} reset className="panel mt-5 flex flex-wrap items-end gap-3 p-5 [&>p]:w-full">
          <label className="min-w-52 flex-1"><span className="label">New milestone</span><input className="input" name="title" maxLength={160} required /></label>
          <Button variant="outline">Add milestone</Button>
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
        <ul className="rows">
          {list.map((e) => (
            <li key={e.id} className="py-3.5">
              <p className="font-semibold [overflow-wrap:anywhere]">
                {e.url ? <a className="link" href={e.url} rel="nofollow noopener" target="_blank">{e.title}</a> : e.title}
              </p>
              {e.body ? <p className="mt-1 max-w-[62ch] text-[1.0625rem] whitespace-pre-line [overflow-wrap:anywhere]"><Linked text={e.body} /></p> : null}
              <div className="hint mt-1 flex flex-wrap items-center gap-x-3">
                {e.author ? <MemberLink {...e.author} /> : null}<span>{formatDay(e.created_at)}</span>
                {state?.can_work ? (
                  <Editor label={`Edit "${e.title}"`} title={`Edit ${kind}`}>
                    <ActionForm action={updateEntry.bind(null, work.id, e.id)} className="grid gap-3">
                      <EntryFields kind={kind} value={e} />
                      <Button variant="outline" size="sm" className="justify-self-start">Save changes</Button>
                    </ActionForm>
                    <Delete action={removeEntry.bind(null, work.id, e.id)} confirm={`Remove "${e.title}"?`} label={`Remove "${e.title}"`} verb="Remove">Remove</Delete>
                  </Editor>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{empty}</Empty>}
      {state?.can_work ? (
        <ActionForm action={addEntry.bind(null, work.id, kind)} reset className="panel mt-5 grid gap-4 p-5">
          <EntryFields kind={kind} />
          <Button variant="outline" className="justify-self-start">{labels[kind].add}</Button>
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
        <ul className="rows">
          {work.attachments.map((f) => (
            <li key={f.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
              <a className="link min-w-0 [overflow-wrap:anywhere]" href={`/files/${f.id}`}>{f.filename}</a>
              <span className="hint flex items-baseline gap-3">
                {fileSize(f.size)}
                {state?.can_work ? (
                  <Delete action={removeFile.bind(null, work.id, f.id)} confirm={`Remove ${f.filename}?`} label={`Remove ${f.filename}`} verb="Remove">Remove</Delete>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : <Empty>No files yet.</Empty>}
      {state?.can_work ? <UploadForm id={work.id} /> : null}
    </>
  );
}
