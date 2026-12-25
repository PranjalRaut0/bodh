"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { friendly, link, text, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

export async function saveNote(kind: "note" | "reference", note: string | null, _: ActionState, data: FormData): Promise<ActionState> {
  const { db, id } = await actor();
  const title = text(data, "title");
  if (!title) return { error: "Add a title." };
  const raw = text(data, "url");
  const url = link(raw);
  if (raw && !url) return { error: "The link does not look like a web address." };
  const values = { title, body: text(data, "body"), url };
  const { error } = note
    ? await db.from("notes").update(values).eq("id", note)
    : await db.from("notes").insert({ ...values, owner_id: id, kind });
  if (error) return { error: friendly(error) };
  refresh();
  return { ok: true, message: note ? "Saved." : undefined };
}

export async function deleteNote(note: string) {
  const { db } = await actor();
  await db.from("notes").delete().eq("id", note);
  refresh();
}

/** Starts an idea from a private note. The idea begins as a draft and the note stays. */
export async function noteToIdea(note: string) {
  const { db, id } = await actor();
  const { data } = await db.from("notes").select("title, body, url").eq("id", note).maybeSingle();
  if (!data) return;
  const { data: idea } = await db.from("contributions")
    .insert({ type: "idea", creator_id: id, title: data.title, body: data.body, refs: data.url ? [data.url] : [] })
    .select("id").single();
  if (idea) redirect(`/c/${idea.id}/edit`);
}
