import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contribution, join, member, ok, removeMembers, visitor, type Member } from "./helpers";

let creator: Member, collaborator: Member, stranger: Member;
let open: string, shared: string, hiddenDraft: string, privateWork: string;
const word = `zq${randomUUID().slice(0, 8)}`;

const search = async (db: Member["db"], args: Record<string, unknown>) =>
  (ok(await db.rpc("explore", args)).data as { id: string }[]).map((r) => r.id);

beforeAll(async () => {
  [creator, collaborator, stranger] = await Promise.all([
    member("Sample Creator"), member("Sample Collaborator"), member("Sample Stranger"),
  ]);
  open = await contribution(creator, {
    title: `नेपालका ग्रामीण विद्यालयमा धुलोको मापन ${word}`, body: "Measuring particles in clinics", fields: ["Health"], tags: ["धुलो"],
  }, "public");
  shared = await contribution(creator, { title: `Shared ${word}` }, "collaborators");
  privateWork = await contribution(creator, { title: `Private ${word}` }, "public");
  hiddenDraft = await contribution(creator, { title: `Draft ${word}`, visibility: "public" });
  await join(creator, shared, collaborator);
  ok(await creator.db.from("contributions").update({ visibility: "private" }).eq("id", privateWork));
  ok(await creator.db.from("affiliations").insert({ member_id: creator.id, organisation: `College ${word}` }));
});
afterAll(removeMembers);

describe("search", () => {
  it("never returns work the viewer cannot open", async () => {
    expect(await search(visitor, { p_q: word })).toEqual([open]);
    expect(await search(stranger.db, { p_q: word })).toEqual([open]);
    expect((await search(collaborator.db, { p_q: word })).sort()).toEqual([open, shared].sort());
    const own = await search(creator.db, { p_q: word });
    expect(own).not.toContain(hiddenDraft);
    expect(own).not.toContain(privateWork);
  });

  it.each([
    "नेपाल", "नेपालको", "विद्यालय", "विद्यालयहरूमा", "ग्रामीण विद्यालय", "धुलो", "clinic", "measure", "MEASURING particles",
  ])("finds %s", async (q) => {
    expect(await search(visitor, { p_q: `${q} ${word}` })).toContain(open);
  });

  it("does not match part of a Devanagari word by accident", async () => {
    expect(await search(visitor, { p_q: `पाल ${word}` })).toEqual([]);
    expect(await search(visitor, { p_q: `नेपाल कविता ${word}` })).toEqual([]);
  });

  it("survives punctuation and operators", async () => {
    for (const q of ["'", "a & | ! b", ":*", "\\", "।", "(((", "%_"]) await search(visitor, { p_q: q });
  });

  it("filters", async () => {
    const q = { p_q: word };
    expect(await search(visitor, { ...q, p_type: "idea", p_field: "Health", p_tag: "धुलो", p_status: "open", p_institution: `college ${word}` })).toEqual([open]);
    expect(await search(visitor, { ...q, p_type: "project" })).toEqual([]);
    expect(await search(visitor, { ...q, p_field: "Software" })).toEqual([]);
    expect(await search(visitor, { ...q, p_since: new Date(Date.now() + 1e6).toISOString() })).toEqual([]);
    expect(await search(visitor, { p_q: "", p_institution: `college ${word}` })).toEqual([open]);
  });

  it("a hidden affiliation cannot be found by filtering", async () => {
    ok(await creator.db.from("profiles").update({ hidden_fields: ["affiliations", "skills"], skills: [word] }).eq("id", creator.id));
    expect(await search(visitor, { p_institution: `college ${word}` })).toEqual([]);
    expect(ok(await visitor.rpc("search_members", { p_q: "", p_institution: word })).data).toEqual([]);
    expect(ok(await visitor.rpc("search_members", { p_q: word })).data).toEqual([]);
  });
});

it("followed topics produce one alert a day, for public work only", async () => {
  const tag = `tag-${word}`;
  ok(await stranger.db.from("follows").insert({ member_id: stranger.id, kind: "tag", value: tag }));
  await contribution(creator, { tags: [tag] }, "collaborators");
  const alerts = async () => (ok(await stranger.db.rpc("my_notifications")).data as { kind: string; data: { items: string[] } }[])
    .filter((n) => n.kind === "topic");
  expect(await alerts()).toEqual([]);
  await contribution(creator, { tags: [tag] }, "public");
  await contribution(creator, { tags: [tag] }, "public");
  expect(await alerts()).toHaveLength(1);
  expect((await alerts())[0].data.items).toHaveLength(2);
  expect((await collaborator.db.from("follows").select("value")).data).toEqual([]);
});
