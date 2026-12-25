import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Modal } from "@/components/ui/modal";
import { MemberLink, Seal, Section } from "@/components/ui/pieces";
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
      <Button size="sm" name="answer" value="accept">{yes}</Button>
      <Button variant="outline" size="sm" name="answer" value="decline">{no}</Button>
    </>
  );
}

const RoleOptions = ({ lead = false }: { lead?: boolean }) =>
  Object.entries(roles).filter(([key]) => lead || key !== "lead").map(([key, label]) => <option key={key} value={key}>{label}</option>);

/** For anyone who is not on the team: ask, or see that you have asked. */
export async function AskToJoin({ work }: { work: Work }) {
  const viewer = await getViewer();
  if (!viewer) {
    return <Link className={buttonVariants()} href={`/sign-in?next=${work.type === "project" ? "/projects" : "/c"}/${work.id}`}>Ask to join</Link>;
  }
  const state = await getViewerState(work.id);
  if (!state || state.is_collaborator || state.is_creator || !work.published_at) return null;
  const invitations = must(await (await memberDb()).rpc("my_invitations"));
  const invitation = invitations?.find((i) => i.contribution_id === work.id);
  if (invitation) {
    return (
      <ActionForm action={answerInvitation.bind(null, invitation.id)} className="flex w-full flex-wrap items-center gap-3 bg-marigold p-4 text-night [&>p]:w-full">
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
        <span className="font-semibold text-leaf">Request sent</span>
        <Button variant="outline">Withdraw</Button>
      </ActionForm>
    );
  }
  return (
    <Modal variant="default" trigger="Ask to join" title="Ask to join" description={`The lead of "${work.title}" reads your note and decides.`}>
      <ActionForm action={askToJoin.bind(null, work.id)} className="grid gap-4">
        <label>
          <span className="label">A short note to the lead</span>
          <textarea className="input" name="message" maxLength={1000} placeholder="What you would like to help with" />
        </label>
        <Button className="justify-self-start">Send request</Button>
      </ActionForm>
    </Modal>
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
          <ul className="rows">
            {requests.map((r) => (
              <li key={r.id} className="py-3">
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
              <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                <span><MemberLink {...i.member} /> <span className="hint">{project ? roles[i.role] : "waiting"}</span></span>
                <ActionForm action={revokeInvitation.bind(null, i.id)}>
                  <Button variant="outline" size="sm" aria-label={`Withdraw invitation to ${i.member.name}`}>Withdraw</Button>
                </ActionForm>
              </li>
            ))}
          </ul>
        ) : null}
        <ActionForm key={invitations.length} action={invite.bind(null, work.id)} className="grid gap-3">
          <MemberPicker withRoles={project} label="Invite someone" />
          <Button variant="outline" size="sm" className="justify-self-start">Send invitation</Button>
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
    <ul className="rows">
      {people.map((m) => (
        <li key={m.member_id} className="py-3">
          <div className="flex items-center gap-3">
            <Seal name={m.member.name} />
            <span className="grid min-w-0 leading-snug"><MemberLink {...m.member} /><span className="hint">{m.label}</span></span>
          </div>
          <div className="flex flex-wrap items-start gap-x-5 pl-13 empty:hidden">
            {state?.can_manage && m.role ? (
              <Modal plain className="action" aria-label={`Change role of ${m.member.name}`} trigger="Change role" title={`Role of ${m.member.name}`}>
                <ActionForm action={setRole.bind(null, work.id, m.member_id)} className="grid gap-4">
                  <select name="role" className="input" defaultValue={m.role} aria-label={`Role of ${m.member.name}`}><RoleOptions lead /></select>
                  <Button className="justify-self-start">Set role</Button>
                </ActionForm>
              </Modal>
            ) : null}
            {(state?.can_manage || viewer?.id === m.member_id) && !(work.type !== "project" && m.member_id === work.creator_id) ? (
              <ActionForm action={removeMember.bind(null, work.id, m.member_id)} confirmLabel={viewer?.id === m.member_id ? "Leave" : "Remove"}
                confirm={viewer?.id === m.member_id ? "Leave this work? You will lose access to anything that is not public." : `Remove ${m.member.name}? Recorded authorship and credit stay.`}>
                {viewer?.id === m.member_id ? <input type="hidden" name="leaving" value={work.type} /> : null}
                <button className="action">{viewer?.id === m.member_id ? "Leave" : "Remove"}</button>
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
        <ul className="rows">
          {recorded.map((m) => (
            <li key={m.member_id} className="flex flex-wrap items-baseline gap-x-3 py-2.5">
              <MemberLink {...m.member} />
              {m.is_author ? <Badge>Author</Badge> : null}
              {m.credit ? <span className="[overflow-wrap:anywhere]">{m.credit}</span> : null}
            </li>
          ))}
        </ul>
      ) : <p>Nobody has recorded what they contributed yet.</p>}
      <p className="hint mt-2">The owner is not automatically an author.</p>
      {editable.length && state ? (
        <div className="mt-4">
          <Modal size="sm" trigger="Edit record" title="Contribution record" description="Say what each person did. Authorship is separate from access and role.">
            <ul className="grid gap-6">
              {editable.map((m) => (
                <li key={m.member_id}>
                  <ActionForm action={setMemberFlags.bind(null, work.id, m.member_id)} className="grid gap-3">
                    <label><span className="label">{m.member.name}</span>
                      <input className="input" name="credit" defaultValue={m.credit} maxLength={200} placeholder="Design, data, literature" /></label>
                    <div className="flex flex-wrap gap-2">
                      {state.can_manage ? (
                        <>
                          <input type="hidden" name="flags" value="1" />
                          <label className="chip"><input type="checkbox" name="is_author" defaultChecked={m.is_author} />Author</label>
                          {work.type !== "project" && m.member_id !== work.creator_id ? (
                            <><input type="hidden" name="edit_flag" value="1" />
                              <label className="chip"><input type="checkbox" name="can_edit" defaultChecked={m.can_edit} />Can edit</label></>
                          ) : null}
                        </>
                      ) : null}
                      <Button variant="outline" className="ml-auto">Save</Button>
                    </div>
                  </ActionForm>
                </li>
              ))}
            </ul>
          </Modal>
        </div>
      ) : null}
    </Section>
  );
}
