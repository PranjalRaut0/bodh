"use server";

import { refresh, updateTag } from "next/cache";
import type { Reaction } from "@/config/site";
import { friendly, text, uuid, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

export async function addComment(contribution: string, parent: string | null, _: ActionState, data: FormData): Promise<ActionState> {
  const body = text(data, "body");
  if (!body) return { error: "Write something first." };
  if (body.length > 5000) return { error: "Keep comments under 5,000 characters." };
  const { db, id } = await actor();
  const { error } = await db.from("comments").insert({ contribution_id: contribution, parent_id: parent, author_id: id, body });
  if (error) return { error: error.code === "42501" ? "Comments are not open here." : friendly(error) };
  updateTag(`work:${contribution}`);
  return { ok: true };
}

export async function deleteComment(comment: string, contribution: string) {
  const { db } = await actor();
  await db.rpc("delete_comment", { p_id: comment });
  updateTag(`work:${contribution}`);
}

export async function setReaction(contribution: string, comment: string | null, kind: Reaction, on: boolean) {
  if (!uuid.test(contribution)) return;
  const { db, id } = await actor();
  if (on) {
    await db.from("reactions").insert({ contribution_id: contribution, comment_id: comment, member_id: id, kind });
  } else {
    const mine = db.from("reactions").delete().eq("contribution_id", contribution).eq("member_id", id).eq("kind", kind);
    await (comment ? mine.eq("comment_id", comment) : mine.is("comment_id", null));
  }
  updateTag(`work:${contribution}`);
  refresh();
}
