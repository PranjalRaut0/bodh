import { ActionForm } from "@/components/ui/action-form";
import { Empty, MemberLink } from "@/components/ui/pieces";
import { formatDay } from "@/lib/format";
import { getViewerState, type Work } from "@/modules/contributions/queries";
import { Linked } from "@/modules/contributions/parts";
import { addEntry, addMilestone, addTask, moveTask, removeEntry, setMilestone } from "./actions";
import { getProjectWork, isPublic } from "./queries";

const columns = { todo: "To do", doing: "Doing", done: "Done" } as const;

export async function TaskBoard({ work }: { work: Work }) {
  const [{ tasks }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  const edits = state?.can_work;
  return (
    <>
      <div className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:border-y">
        {Object.entries(columns).map(([status, label]) => {
          const list = tasks.filter((t) => t.status === status);
          return (
            <section key={status} aria-label={label} className="md:px-5 md:py-5 md:first:pl-0 md:last:pr-0">
              <h2 className="section-title mb-3">{label} <span className="font-normal text-brown">{list.length}</span></h2>
              <ul className="grid gap-3">
                {list.map((t) => (
                  <li key={t.id} className="border bg-paper p-3.5">
                    <p className="font-[550] [overflow-wrap:anywhere]">{t.title}</p>
                    <p className="hint flex flex-wrap gap-x-3">
                      {t.assignee ? <MemberLink {...t.assignee} /> : <span>Unassigned</span>}
                      {t.due_on ? <span>Due {formatDay(t.due_on)}</span> : null}
                    </p>
                    {edits ? (
                      <form action={moveTask.bind(null, work.id, t.id)} className="mt-2.5 flex flex-wrap gap-2">
                        {Object.entries(columns).filter(([to]) => to !== status).map(([to, name]) => (
                          <button key={to} name="to" value={to} className="btn btn-quiet btn-small" aria-label={`Move "${t.title}" to ${name}`}>{name}</button>
                        ))}
                        <button name="to" value="delete" className="link-quiet ml-auto px-1 text-[0.9375rem]" aria-label={`Delete "${t.title}"`}>Delete</button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
              {list.length ? null : <p className="hint">Nothing here.</p>}
            </section>
          );
        })}
      </div>
      {edits ? (
        <ActionForm action={addTask.bind(null, work.id)} reset className="mt-6 grid items-end gap-3 md:grid-cols-[2fr_1fr_auto_auto]">
          <label><span className="label">New task</span><input className="input" name="title" maxLength={200} required /></label>
          <label><span className="label">Assign to</span>
            <select className="input" name="assignee">
              <option value="">Nobody yet</option>
              {work.team.map((m) => <option key={m.member_id} value={m.member_id}>{m.member.name}</option>)}
            </select>
          </label>
          <label><span className="label">Due</span><input className="input" type="date" name="due_on" /></label>
          <button className="btn btn-solid">Add task</button>
        </ActionForm>
      ) : null}
    </>
  );
}

export async function Milestones({ work }: { work: Work }) {
  const [{ milestones }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  return (
    <>
      {milestones.length ? (
        <ol className="border-t">
          {milestones.map((m, i) => (
            <li key={m.id} className="flex items-center gap-4 border-b py-2.5">
              <span className="w-5 text-brown tabular-nums">{i + 1}</span>
              <span className="flex-1 [overflow-wrap:anywhere]">{m.title}</span>
              {m.done ? <span className="mark text-olive">Reached</span> : null}
              {state?.can_work ? (
                <form action={setMilestone.bind(null, work.id, m.id, !m.done)}>
                  <button className="btn btn-quiet btn-small" aria-label={`${m.done ? "Reopen" : "Mark reached"}: ${m.title}`}>{m.done ? "Reopen" : "Mark reached"}</button>
                </form>
              ) : null}
            </li>
          ))}
        </ol>
      ) : <p>No milestones yet.</p>}
      {state?.can_work ? (
        <ActionForm action={addMilestone.bind(null, work.id)} reset className="mt-4 flex flex-wrap items-end gap-3">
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

export async function Entries({ work, kind, empty }: { work: Work; kind: keyof typeof labels; empty: string }) {
  const [{ entries }, state] = await Promise.all([getProjectWork(work.id, isPublic(work)), getViewerState(work.id)]);
  const list = entries.filter((e) => e.kind === kind);
  const form = labels[kind];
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
                  <form action={removeEntry.bind(null, work.id, e.id)}><button className="link-quiet" aria-label={`Remove ${e.title}`}>Remove</button></form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{empty}</Empty>}
      {state?.can_work ? (
        <ActionForm action={addEntry.bind(null, work.id, kind)} reset className="mt-5 grid gap-3">
          <div className={form.url ? "grid gap-3 md:grid-cols-2" : ""}>
            <label><span className="label">{form.title}</span><input className="input" name="title" maxLength={300} required /></label>
            {form.url ? <label><span className="label">Link</span><input className="input" name="url" inputMode="url" /></label> : null}
          </div>
          {form.body ? <label><span className="label">Details</span><textarea className="input" name="body" rows={2} maxLength={20000} /></label> : null}
          <button className="btn justify-self-start">{form.add}</button>
        </ActionForm>
      ) : null}
    </>
  );
}
