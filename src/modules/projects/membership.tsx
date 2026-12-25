import Link from "next/link";
import { ActionForm } from "@/components/ui/action-form";
import { MemberLink, Section } from "@/components/ui/pieces";
import { roles } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";
import { getViewerState, type Work } from "@/modules/contributions/queries";
import { MemberPicker } from "@/modules/members/member-picker";
import {
  answerInvitation, answerRequest, askToJoin, invite, removeMember, revokeInvitation, setMemberFlags, setRole, withdrawRequest,
} from "./actions";

export function AnswerButtons({ yes, no }: { yes: string; no: string }) {
  return (
    <>
      <button className="btn btn-solid btn-small" name="answer" value="accept">{yes}</button>
      <button className="btn btn-small" name="answer" value="decline">{no}</button>
    </>
  );
}

const RoleOptions = ({ lead = false }: { lead?: boolean }) =>
  Object.entries(roles).filter(([key]) => lead || key !== "lead").map(([key, label]) => <option key={key} value={key}>{label}</option>);

/** For anyone who is not on the team: ask, or see that you have asked. */
export async function AskToJoin({ work }: { work: Work }) {
  const viewer = await getViewer();
  if (!viewer) {
    return <Link className="btn btn-solid" href={`/sign-in?next=${work.type === "project" ? "/projects" : "/c"}/${work.id}`}>Ask to join</Link>;
  }
  const state = await getViewerState(work.id);
  if (!state || state.is_collaborator || state.is_creator || !work.published_at) return null;
  const invitations = must(await (await memberDb()).rpc("my_invitations"));
  const invitation = invitations?.find((i) => i.contribution_id === work.id);
  if (invitation) {
    return (
      <ActionForm action={answerInvitation.bind(null, invitation.id)} className="flex w-full flex-wrap items-center gap-2 border bg-paper p-4 [&>p]:w-full">
        <span className="mr-2">
          <MemberLink handle={invitation.inviter_handle} name={invitation.inviter_name} /> invited you
          {work.type === "project" ? ` as ${roles[invitation.role].toLowerCase()}` : " to collaborate"}
        </span>
        <AnswerButtons yes="Accept" no="Decline" />
      </ActionForm>
    );
  }
  if (state.requested) {
    return (
      <ActionForm action={withdrawRequest.bind(null, work.id)} className="flex flex-wrap items-center gap-3">
        <span className="font-[550] text-olive">Request sent</span>
        <button className="btn btn-quiet">Withdraw</button>
      </ActionForm>
    );
  }
  return (
    <details className="open:w-full">
      <summary className="btn btn-solid">Ask to join</summary>
      <ActionForm action={askToJoin.bind(null, work.id)} className="mt-3 grid max-w-lg gap-3 border bg-paper p-4">
        <label>
          <span className="label">A short note to the lead</span>
          <textarea className="input" name="message" maxLength={1000} placeholder="What you would like to help with" />
        </label>
        <button className="btn btn-solid justify-self-start">Send request</button>
      </ActionForm>
    </details>
  );
}

/** Join requests and invitations. Renders nothing unless the viewer leads this work. */
export async function ManageMembers({ work }: { work: Work }) {
  const state = await getViewerState(work.id);
  if (!state?.can_manage) return null;
  const db = await memberDb();
  const [requestRows, invitationRows] = await Promise.all([
    db.from("join_requests").select("id, message, member:profiles(handle, name)").eq("contribution_id", work.id).eq("status", "pending").order("created_at"),
    db.from("invitations").select("id, role, member:profiles!invitations_member_id_fkey(handle, name)").eq("contribution_id", work.id).eq("status", "pending").order("created_at"),
  ]);
  const requests = must(requestRows) ?? [];
  const invitations = must(invitationRows) ?? [];
  const project = work.type === "project";
  const shared = work.published_at && !work.hidden_at && work.visibility !== "private";
  return (
    <>
      {requests.length ? (
        <Section title="Join requests" id="requests">
          <ul className="border-t">
            {requests.map((r) => (
              <li key={r.id} className="border-b py-3">
                <MemberLink {...r.member} />
                {r.message ? <p className="mt-1 [overflow-wrap:anywhere]">{r.message}</p> : null}
                <ActionForm action={answerRequest.bind(null, r.id)} className="mt-2 flex flex-wrap items-center gap-2">
                  {project ? <select name="role" className="input w-auto!" defaultValue="contributor" aria-label={`Role for ${r.member.name}`}><RoleOptions /></select> : null}
                  <AnswerButtons yes="Approve" no="Decline" />
                </ActionForm>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section title="Invitations">
        {invitations.length ? (
          <ul className="mb-3 border-t">
            {invitations.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 border-b py-2">
                <span><MemberLink {...i.member} /> <span className="hint">{project ? roles[i.role] : "waiting"}</span></span>
                <ActionForm action={revokeInvitation.bind(null, i.id)}>
                  <button className="btn btn-quiet btn-small" aria-label={`Withdraw invitation to ${i.member.name}`}>Withdraw</button>
                </ActionForm>
              </li>
            ))}
          </ul>
        ) : null}
        <ActionForm key={invitations.length} action={invite.bind(null, work.id)} className="grid gap-3">
          <MemberPicker withRoles={project} label="Invite someone" />
          <button className="btn btn-small justify-self-start">Send invitation</button>
        </ActionForm>
        {shared ? null : <p className="hint mt-2">Invitations reach people once this is shared.</p>}
      </Section>
    </>
  );
}

const rank = { lead: 0, co_researcher: 1, contributor: 2, mentor: 3 };

/** Who has access and in what role. Leads can change both. */
export async function Team({ work }: { work: Work }) {
  const [state, viewer] = await Promise.all([getViewerState(work.id), getViewer()]);
  const people = work.type === "project"
    ? work.team.toSorted((a, b) => rank[a.role] - rank[b.role]).map((m) => ({ ...m, label: roles[m.role] as string }))
    : work.members.filter((m) => m.has_access).map((m) => ({ ...m, role: null, label: m.member_id === work.creator_id ? "Creator" : m.can_edit ? "Can edit" : "Collaborator" }));
  return (
    <ul className="border-t">
      {people.map((m) => (
        <li key={m.member_id} className="border-b py-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <MemberLink {...m.member} /><span className="hint">{m.label}</span>
          </div>
          <div className="flex flex-wrap items-start gap-x-5">
            {state?.can_manage && m.role ? (
              <details className="open:w-full">
                <summary className="link-quiet inline-block py-1 text-[0.9375rem]" aria-label={`Change role of ${m.member.name}`}>Change</summary>
                <ActionForm action={setRole.bind(null, work.id, m.member_id)} className="mt-1 flex flex-wrap items-center gap-2">
                  <select name="role" className="input w-auto!" defaultValue={m.role} aria-label={`Role of ${m.member.name}`}><RoleOptions lead /></select>
                  <button className="btn btn-small">Set role</button>
                </ActionForm>
              </details>
            ) : null}
            {(state?.can_manage || viewer?.id === m.member_id) && !(work.type !== "project" && m.member_id === work.creator_id) ? (
              <ActionForm action={removeMember.bind(null, work.id, m.member_id)}
                confirm={viewer?.id === m.member_id ? "Leave this work? You will lose access to anything that is not public." : `Remove ${m.member.name}? Recorded authorship and credit stay.`}>
                {viewer?.id === m.member_id ? <input type="hidden" name="leaving" value={work.type} /> : null}
                <button className="link-quiet py-1 text-[0.9375rem]">{viewer?.id === m.member_id ? "Leave" : "Remove"}</button>
              </ActionForm>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Authorship and credit, kept apart from ownership and role. */
export async function ContributionRecord({ work }: { work: Work }) {
  const [state, viewer] = await Promise.all([getViewerState(work.id), getViewer()]);
  const recorded = work.members.filter((m) => m.is_author || m.credit);
  // People who have left keep what was recorded, but no longer get a form to change it.
  const onTeam = work.type === "project"
    ? work.team.some((m) => m.member_id === viewer?.id)
    : work.members.some((m) => m.member_id === viewer?.id && m.has_access);
  const editable = state?.can_manage ? work.members : onTeam ? work.members.filter((m) => m.member_id === viewer?.id) : [];
  return (
    <Section title="Contribution record" id="record">
      {recorded.length ? (
        <ul className="border-t">
          {recorded.map((m) => (
            <li key={m.member_id} className="flex flex-wrap items-baseline gap-x-3 border-b py-2.5">
              <MemberLink {...m.member} />
              {m.is_author ? <span className="mark text-olive">Author</span> : null}
              {m.credit ? <span className="[overflow-wrap:anywhere]">{m.credit}</span> : null}
            </li>
          ))}
        </ul>
      ) : <p>Nobody has recorded what they contributed yet.</p>}
      <p className="hint mt-2">The owner is not automatically an author.</p>
      {editable.length && state ? (
        <details className="mt-2">
          <summary className="btn btn-small">Edit record</summary>
          <ul className="mt-3 border-t">
            {editable.map((m) => (
              <li key={m.member_id} className="border-b py-3">
                <ActionForm action={setMemberFlags.bind(null, work.id, m.member_id)} className="flex flex-wrap items-center gap-3">
                  <label className="min-w-52 flex-1"><span className="label">{m.member.name}</span>
                    <input className="input" name="credit" defaultValue={m.credit} maxLength={200} placeholder="Design, data, literature" /></label>
                  {state.can_manage ? (
                    <span className="flex gap-2 self-end">
                      <input type="hidden" name="flags" value="1" />
                      <label className="chip"><input type="checkbox" name="is_author" defaultChecked={m.is_author} />Author</label>
                      {work.type !== "project" && m.member_id !== work.creator_id ? (
                        <><input type="hidden" name="edit_flag" value="1" />
                          <label className="chip"><input type="checkbox" name="can_edit" defaultChecked={m.can_edit} />Can edit</label></>
                      ) : null}
                    </span>
                  ) : null}
                  <button className="btn btn-small self-end">Save</button>
                </ActionForm>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Section>
  );
}
