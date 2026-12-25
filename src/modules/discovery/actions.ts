"use server";

import { refresh } from "next/cache";
import { actor } from "@/modules/auth/viewer";

export async function setFollow(kind: "field" | "tag" | "member", value: string, on: boolean) {
  const { db, id } = await actor();
  if (on) await db.from("follows").insert({ member_id: id, kind, value });
  else await db.from("follows").delete().eq("member_id", id).eq("kind", kind).eq("value", value);
  refresh();
}
