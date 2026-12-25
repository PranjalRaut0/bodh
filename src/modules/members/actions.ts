"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { accountTypes, personalFields, profileLinks } from "@/config/site";
import { all, commas, friendly, link, text, type ActionState } from "@/lib/forms";
import { actor } from "@/modules/auth/viewer";

export async function saveProfile(_: ActionState, data: FormData): Promise<ActionState> {
  const { db, id } = await actor();
  const links: Record<string, string> = {};
  for (const [key, label] of Object.entries(profileLinks)) {
    const raw = text(data, `link_${key}`);
    if (!raw) continue;
    const url = link(raw);
    if (!url) return { error: `The ${label} link does not look like a web address.` };
    links[key] = url;
  }
  const name = text(data, "name");
  if (!name || name.length > 80) return { error: "Enter your name, up to 80 characters." };
  const [interests, skills] = [commas(data, "interests"), commas(data, "skills")];
  if (interests.length > 20 || skills.length > 20) return { error: "List up to 20 interests and 20 skills." };
  const type = text(data, "account_type");
  if (!Object.hasOwn(accountTypes, type)) return { error: "Choose an account type." };
  const handle = text(data, "handle").toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(handle)) {
    return { error: "Handles use 3 to 30 letters, numbers or hyphens." };
  }
  const shown = all(data, "show");
  const { data: before } = await db.from("profiles").select("handle").eq("id", id).single();
  const { error } = await db.from("profiles").update({
    name, handle, account_type: type as keyof typeof accountTypes,
    current_work: text(data, "current_work"), bio: text(data, "bio"),
    interests, skills, links,
    hidden_fields: Object.keys(personalFields).filter((f) => !shown.includes(f)),
  }).eq("id", id);
  if (error) return { error: error.code === "23505" ? "That handle is taken." : friendly(error) };
  if (before) updateTag(`member:${before.handle}`);
  updateTag(`member:${handle}`);
  updateTag("feed");
  redirect(`/members/${handle}`);
}

export async function addAffiliation(_: ActionState, data: FormData): Promise<ActionState> {
  const { db, id } = await actor();
  const organisation = text(data, "organisation");
  if (!organisation) return { error: "Enter the organisation's name." };
  const { error } = await db.from("affiliations").insert({ member_id: id, organisation, role: text(data, "role") });
  if (error) return { error: friendly(error) };
  updateTag(`member:${text(data, "handle")}`);
  refresh();
  return { ok: true };
}

export async function removeAffiliation(affiliation: string, handle: string): Promise<ActionState> {
  const { db } = await actor();
  const { error } = await db.from("affiliations").delete().eq("id", affiliation);
  if (error) return { error: friendly(error) };
  updateTag(`member:${handle}`);
  refresh();
  return { ok: true };
}
