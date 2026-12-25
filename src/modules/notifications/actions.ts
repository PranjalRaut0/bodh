"use server";

import { refresh } from "next/cache";
import { actor } from "@/modules/auth/viewer";

export async function markAllRead() {
  const { db, id } = await actor();
  await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("member_id", id).is("read_at", null);
  refresh();
}
