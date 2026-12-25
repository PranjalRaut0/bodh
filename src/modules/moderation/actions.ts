"use server";

import { refresh, updateTag } from "next/cache";
import { friendly, text, uuid, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

export async function report(contribution: string, comment: string | null, _: ActionState, data: FormData): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.rpc("report_content", {
    p_contribution: contribution, p_comment: comment as string, p_reason: text(data, "reason"), p_details: text(data, "details"),
  });
  return error ? { error: friendly(error) } : { ok: true, message: "Thank you. A moderator will look at it." };
}

export async function moderate(id: string, data: FormData) {
  if (!uuid.test(id)) return;
  const { db } = await actor();
  const { data: contribution, error } = await db.rpc("moderate_report", { p_report: id, p_action: text(data, "action") });
  if (error) throw new Error(friendly(error));
  updateTag(`work:${contribution}`);
  updateTag("feed");
  refresh();
}
