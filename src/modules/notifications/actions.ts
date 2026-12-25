"use server";

import { refresh } from "next/cache";
import { actor } from "@/modules/auth/viewer";

const read = async (only?: number) => {
  const { db, id } = await actor();
  const unread = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("member_id", id).is("read_at", null);
  const { error } = await (only === undefined ? unread : unread.eq("id", only));
  if (error) throw new Error(error.message);
  refresh();
};

export async function markRead(notification: number) {
  if (Number.isSafeInteger(notification)) await read(notification);
}

export async function markAllRead() {
  await read();
}
