"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  fields as knownFields, isType, resourceKinds, roles, statuses, upload, visibilities, type Role, type Status, type Visibility,
} from "@/config/site";
import { all, commas, friendly, lines, link, text, uuid, type ActionState } from "@/lib/forms";
import { href } from "@/lib/format";
import { actor } from "@/modules/auth/viewer";

type Saved = { error: string } | { id: string; href: string; warning?: string };

/** Creates a draft, or updates an existing contribution when the form carries its id. */
export async function saveContribution(data: FormData): Promise<Saved> {
  const { db, id: me } = await actor();
  const type = text(data, "type");
  const title = text(data, "title");
  const visibility = text(data, "visibility");
  if (!isType(type)) return { error: "Unknown type." };
  if (!title) return { error: "Give it a title. One line is enough." };
  if (!Object.hasOwn(visibilities, visibility)) return { error: "Choose who can see it." };

  const details: Record<string, string> = {};
  for (const key of ["objectives", "method", "plan", "license"]) {
    const value = text(data, key);
    if (value) details[key] = value;
  }
  if (type === "resource") {
    const kind = text(data, "resource_kind");
    if (Object.hasOwn(resourceKinds, kind)) details.resource_kind = kind;
    const raw = text(data, "link");
    if (raw) {
      details.link = link(raw);
      if (!details.link) return { error: "The link does not look like a web address." };
    }
  }
  const status = text(data, "status");
  const values = {
    title, body: text(data, "body"), question: text(data, "question"), details, refs: lines(data, "refs"),
    fields: all(data, "fields").filter((f) => knownFields.includes(f)),
    tags: commas(data, "tags").map((t) => t.replace(/^#/, "").toLowerCase()).slice(0, 12),
    seeking: text(data, "seeking"),
    ...(Object.hasOwn(statuses, status) ? { status: status as Status } : {}),
  };

  const existing = text(data, "id");
  let id = existing;
  if (existing) {
    // Editors may change the text; only the lead's form carries a visibility change.
    const change = text(data, "can_manage") ? { ...values, visibility: visibility as Visibility } : values;
    const { data: rows, error } = await db.from("contributions").update(change).eq("id", existing).select("id");
    if (error) return { error: friendly(error) };
    if (!rows.length) return { error: "You can no longer edit this." };
  } else {
    const { data: row, error } = await db.from("contributions")
      .insert({ ...values, type, creator_id: me, visibility: visibility as Visibility }).select("id").single();
    if (error) return { error: friendly(error) };
    id = row.id;
  }

  if (type === "project") {
    const { error } = await db.from("projects").update({ objective: text(data, "objective") }).eq("contribution_id", id);
    if (error) return { error: friendly(error) };
  }

  const missed: string[] = [];
  for (const entry of all(data, "invite")) {
    const [handle, role] = entry.split(":");
    const { error } = await db.rpc("invite_member", {
      p_id: id, p_handle: handle, p_role: Object.hasOwn(roles, role) && role !== "lead" ? (role as Role) : "contributor",
    });
    if (error) missed.push(`@${handle}`);
  }
  updateTag(`work:${id}`);
  updateTag("feed");
  return { id, href: href({ id, type }), warning: missed.length ? `Could not invite ${missed.join(", ")}.` : undefined };
}

export async function publishContribution(id: string, visibility: string): Promise<ActionState> {
  if (visibility !== "public" && visibility !== "collaborators") {
    return { error: "To publish, choose Collaborators or Public. Private work stays a draft." };
  }
  const { db } = await actor();
  const { error } = await db.rpc("publish_contribution", { p_id: id, p_visibility: visibility });
  if (error) return { error: friendly(error) };
  updateTag(`work:${id}`);
  updateTag("feed");
  return { ok: true };
}

/** "Promote to shared": publishes a draft, or opens up work that was private. */
export async function shareContribution(id: string, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const visibility = text(data, "visibility");
  const { data: row } = await db.from("contributions").select("type, published_at").eq("id", id).maybeSingle();
  if (!row) return { error: "Not found." };
  if (row.published_at) {
    if (!Object.hasOwn(visibilities, visibility)) return { error: "Choose who can see it." };
    const { error } = await db.from("contributions").update({ visibility: visibility as Visibility }).eq("id", id);
    if (error) return { error: friendly(error) };
    updateTag(`work:${id}`);
    updateTag("feed");
  } else {
    const result = await publishContribution(id, visibility);
    if (result?.error) return result;
  }
  redirect(href({ id, type: row.type }));
}

export async function deleteDraft(id: string) {
  const { db } = await actor();
  const { data: files } = await db.from("attachments").select("storage_path").eq("contribution_id", id);
  const { data: rows } = await db.from("contributions").select("id").eq("id", id).is("published_at", null);
  if (rows?.length) {
    if (files?.length) await db.storage.from("attachments").remove(files.map((f) => f.storage_path));
    await db.from("contributions").delete().eq("id", id);
  }
  redirect("/research/drafts");
}

export async function promoteToProject(id: string): Promise<ActionState> {
  const { db } = await actor();
  const { data, error } = await db.rpc("promote_to_project", { p_id: id });
  if (error) return { error: friendly(error) };
  updateTag(`work:${id}`);
  updateTag("feed");
  redirect(`/projects/${data}`);
}

export async function setSaved(id: string, saved: boolean) {
  const { db, id: me } = await actor();
  if (saved) await db.from("saves").insert({ member_id: me, contribution_id: id });
  else await db.from("saves").delete().eq("member_id", me).eq("contribution_id", id);
  refresh();
}

/** Files go straight from the browser to storage, which checks access, size and type itself. */
export async function startUpload(id: string, name: string, size: number, type: string) {
  if (!uuid.test(id)) return { error: "Unknown contribution." };
  if (size > upload.maxBytes) return { error: `${name} is larger than 10 MB.` };
  if (!upload.types.includes(type)) return { error: `${name} is not a PDF, image, CSV, text or zip file.` };
  const { db } = await actor();
  const safe = name.normalize("NFKD").replace(/[^\w.-]+/g, "-").slice(-80) || "file";
  const path = `${id}/${randomUUID()}/${safe}`;
  const { data, error } = await db.storage.from("attachments").createSignedUploadUrl(path);
  return error ? { error: `${name} could not be uploaded.` } : { url: data.signedUrl, path };
}

export async function finishUpload(id: string, path: string, name: string): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("register_attachment", { p_path: path, p_filename: name });
  if (error) return { error: friendly(error) };
  updateTag(`work:${id}`);
  return { ok: true };
}

export async function removeAttachment(id: string, attachment: string) {
  const { db } = await actor();
  const { data: file } = await db.from("attachments").select("storage_path").eq("id", attachment).maybeSingle();
  if (file) {
    // The object first: storage only finds it while the row that grants access exists.
    const { error } = await db.storage.from("attachments").remove([file.storage_path]);
    if (error) throw new Error(error.message);
    await db.from("attachments").delete().eq("id", attachment);
  }
  updateTag(`work:${id}`);
  refresh();
}
