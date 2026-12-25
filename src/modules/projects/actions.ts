"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { roles, type Role } from "@/config/site";
import { friendly, link, text, uuid, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

const asRole = (value: string): Role => (Object.hasOwn(roles, value) ? (value as Role) : "contributor");

const done = (id: string, message?: string): ActionState => {
  updateTag(`work:${id}`);
  refresh();
  return { ok: true, message };
};

/** Row level security drops rows it will not let you change without raising, so count them. */
const changed = (id: string, result: { data: unknown[] | null; error: { message: string; code?: string } | null }, message?: string): ActionState => {
  if (result.error) return { error: friendly(result.error) };
  if (!result.data?.length) return { error: "That is no longer there, or you can no longer change it." };
  return done(id, message);
};

// ------------------------------------------------------------------ membership

export async function askToJoin(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("request_join", { p_id: id, p_message: text(data, "message") });
  if (error) return { error: friendly(error) };
  refresh();
  return { ok: true, message: "Request sent. You will be notified when the lead answers." };
}

export async function withdrawRequest(id: string): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("withdraw_join_request", { p_id: id });
  if (error) return { error: friendly(error) };
  refresh();
  return { ok: true };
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
  const failed: string[] = [];
  for (const entry of handles) {
    const [handle, role] = entry.split(":");
    const { error } = await db.rpc("invite_member", { p_id: id, p_handle: handle, p_role: asRole(role) });
    if (error) failed.push(`@${handle}: ${friendly(error)}`);
  }
  // Refresh even after a failure, so the ones that went through are listed.
  refresh();
  return failed.length ? { error: failed.join(" ") } : { ok: true, message: "Invitation sent." };
}

export async function revokeInvitation(invitation: string): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("revoke_invitation", { p_invitation: invitation });
  if (error) return { error: friendly(error) };
  refresh();
  return { ok: true };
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
  const leaving = text(data, "leaving");
  if (leaving) {
    updateTag(`work:${id}`);
    redirect(leaving === "project" ? "/projects" : "/home");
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
  return changed(id, await db.from("contribution_members").update(change)
    .eq("contribution_id", id).eq("member_id", member).select("member_id"), "Saved.");
}

// ------------------------------------------------------------------ tasks

const taskColumns = ["todo", "doing", "done"];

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

export async function updateTask(id: string, task: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Name the task." };
  const change: { title: string; due_on: string | null; assignee_id?: string | null } = { title, due_on: text(data, "due_on") || null };
  // Sent only when it changed: the database checks membership again on every write of this column,
  // which would block edits to a finished task whose assignee has since left.
  const assignee = text(data, "assignee");
  if (assignee !== text(data, "was")) change.assignee_id = uuid.test(assignee) ? assignee : null;
  return changed(id, await db.from("tasks").update(change).eq("id", task).eq("project_id", id).select("id"), "Saved.");
}

export async function moveTask(id: string, task: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const to = text(data, "to");
  if (!taskColumns.includes(to)) return { error: "Choose a column." };
  return changed(id, await db.from("tasks").update({ status: to }).eq("id", task).eq("project_id", id).select("id"));
}

export async function removeTask(id: string, task: string): Promise<ActionState> {
  const { db } = await actor();
  return changed(id, await db.from("tasks").delete().eq("id", task).eq("project_id", id).select("id"));
}

// ------------------------------------------------------------------ milestones

export async function addMilestone(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Name the milestone." };
  const { error } = await db.from("milestones").insert({ project_id: id, title });
  return error ? { error: friendly(error) } : done(id);
}

export async function renameMilestone(id: string, milestone: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Name the milestone." };
  return changed(id, await db.from("milestones").update({ title }).eq("id", milestone).eq("project_id", id).select("id"), "Saved.");
}

export async function setMilestone(id: string, milestone: string, complete: boolean): Promise<ActionState> {
  const { db } = await actor();
  return changed(id, await db.from("milestones").update({ done: complete }).eq("id", milestone).eq("project_id", id).select("id"));
}

export async function removeMilestone(id: string, milestone: string): Promise<ActionState> {
  const { db } = await actor();
  return changed(id, await db.from("milestones").delete().eq("id", milestone).eq("project_id", id).select("id"));
}

// ------------------------------------------------------------------ documents, references, results, updates

/** Reads only the fields the form showed, so editing never blanks one it did not. */
function readEntry(data: FormData) {
  const title = text(data, "title");
  if (!title) return { error: "Add a title." };
  const values: { title: string; body?: string; url?: string } = { title };
  if (data.has("body")) values.body = text(data, "body");
  if (data.has("url")) {
    const raw = text(data, "url");
    values.url = link(raw);
    if (raw && !values.url) return { error: "The link does not look like a web address." };
  }
  return { values };
}

export async function addEntry(id: string, kind: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { values, error: problem } = readEntry(data);
  if (!values) return { error: problem };
  const { error } = await db.from("project_entries").insert({ ...values, project_id: id, kind });
  return error ? { error: friendly(error) } : done(id);
}

export async function updateEntry(id: string, entry: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { values, error: problem } = readEntry(data);
  if (!values) return { error: problem };
  return changed(id, await db.from("project_entries").update(values).eq("id", entry).eq("project_id", id).select("id"), "Saved.");
}

export async function removeEntry(id: string, entry: string): Promise<ActionState> {
  const { db } = await actor();
  return changed(id, await db.from("project_entries").delete().eq("id", entry).eq("project_id", id).select("id"));
}

// ------------------------------------------------------------------ files

export async function removeFile(id: string, file: string): Promise<ActionState> {
  const { db } = await actor();
  const { data: row } = await db.from("attachments").select("storage_path").eq("id", file).eq("contribution_id", id).maybeSingle();
  if (!row) return { error: "That file is no longer there." };
  // The object first: storage only lets you see (and so delete) it while its row exists.
  const { error } = await db.storage.from("attachments").remove([row.storage_path]);
  if (error) return { error: "The file could not be removed. Try again." };
  return changed(id, await db.from("attachments").delete().eq("id", file).select("id"));
}
