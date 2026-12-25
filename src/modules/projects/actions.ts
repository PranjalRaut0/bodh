"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { roles, type Role } from "@/config/site";
import { friendly, link, text, uuid, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

const asRole = (value: string): Role => (Object.hasOwn(roles, value) ? (value as Role) : "contributor");
const done = (id: string): ActionState => {
  updateTag(`work:${id}`);
  refresh();
  return { ok: true };
};

export async function askToJoin(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("request_join", { p_id: id, p_message: text(data, "message") });
  if (error) return { error: friendly(error) };
  refresh();
  return { ok: true, message: "Request sent. You will be notified when the lead answers." };
}

export async function withdrawRequest(id: string) {
  const { db } = await actor();
  await db.rpc("withdraw_join_request", { p_id: id });
  refresh();
}

export async function answerRequest(request: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { data: id, error } = await db.rpc("respond_join_request", {
    p_request: request, p_accept: text(data, "answer") === "accept", p_role: asRole(text(data, "role")),
  });
  return error ? { error: friendly(error) } : done(id);
}

export async function answerInvitation(invitation: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { data: id, error } = await db.rpc("respond_invitation", {
    p_invitation: invitation, p_accept: text(data, "answer") === "accept",
  });
  return error ? { error: friendly(error) } : done(id);
}

export async function invite(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const handles = data.getAll("invite").map(String);
  if (!handles.length) return { error: "Choose someone to invite first." };
  for (const entry of handles) {
    const [handle, role] = entry.split(":");
    const { error } = await db.rpc("invite_member", { p_id: id, p_handle: handle, p_role: asRole(role) });
    if (error) return { error: `@${handle}: ${friendly(error)}` };
  }
  refresh();
  return { ok: true, message: "Invitation sent." };
}

export async function revokeInvitation(invitation: string) {
  const { db } = await actor();
  await db.rpc("revoke_invitation", { p_invitation: invitation });
  refresh();
}

export async function setRole(id: string, member: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("set_project_role", { p_id: id, p_member: member, p_role: asRole(text(data, "role")) });
  return error ? { error: friendly(error) } : done(id);
}

export async function removeMember(id: string, member: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("remove_member", { p_id: id, p_member: member });
  if (error) return { error: friendly(error) };
  if (text(data, "leaving")) {
    updateTag(`work:${id}`);
    redirect("/projects");
  }
  return done(id);
}

export async function setMemberFlags(id: string, member: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const change: { credit: string; is_author?: boolean; can_edit?: boolean } = { credit: text(data, "credit") };
  // Present only on the lead's form; the database refuses them from anyone else.
  if (data.has("flags")) {
    change.is_author = data.has("is_author");
    if (data.has("edit_flag")) change.can_edit = data.has("can_edit");
  }
  const { data: rows, error } = await db.from("contribution_members").update(change)
    .eq("contribution_id", id).eq("member_id", member).select("member_id");
  if (error || !rows.length) return { error: error ? friendly(error) : "Not allowed." };
  updateTag(`work:${id}`);
  return { ok: true, message: "Saved." };
}

export async function addTask(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Name the task." };
  const assignee = text(data, "assignee");
  const { error } = await db.from("tasks").insert({
    project_id: id, title, assignee_id: uuid.test(assignee) ? assignee : null, due_on: text(data, "due_on") || null,
  });
  return error ? { error: friendly(error) } : done(id);
}

export async function moveTask(id: string, task: string, data: FormData) {
  const { db } = await actor();
  const to = text(data, "to");
  if (to === "delete") await db.from("tasks").delete().eq("id", task);
  else await db.from("tasks").update({ status: to }).eq("id", task);
  done(id);
}

export async function addMilestone(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Name the milestone." };
  const { error } = await db.from("milestones").insert({ project_id: id, title });
  return error ? { error: friendly(error) } : done(id);
}

export async function setMilestone(id: string, milestone: string, complete: boolean) {
  const { db } = await actor();
  await db.from("milestones").update({ done: complete }).eq("id", milestone);
  done(id);
}

export async function addEntry(id: string, kind: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Add a title." };
  const raw = text(data, "url");
  const url = link(raw);
  if (raw && !url) return { error: "The link does not look like a web address." };
  const { error } = await db.from("project_entries").insert({ project_id: id, kind, title, body: text(data, "body"), url });
  return error ? { error: friendly(error) } : done(id);
}

export async function removeEntry(id: string, entry: string) {
  const { db } = await actor();
  await db.from("project_entries").delete().eq("id", entry);
  done(id);
}
