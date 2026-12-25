import { afterAll, beforeAll, expect, it } from "vitest";
import { admin, contribution, join, member, ok, removeMembers, visitor, type Member } from "./helpers";

let creator: Member, collaborator: Member, stranger: Member;
let open: string, shared: string, draft: string;

const say = (who: Member, id: string, body = "A comment", parent?: string) =>
  who.db.from("comments").insert({ contribution_id: id, author_id: who.id, body, parent_id: parent ?? null })
    .select("id").single();
const alerts = async (who: Member, filter = "all") =>
  ok(await who.db.rpc("my_notifications", { p_filter: filter })).data as { kind: string; title: string | null }[];

beforeAll(async () => {
  [creator, collaborator, stranger] = await Promise.all([
    member("Sample Creator"), member("Sample Collaborator"), member("Sample Stranger"),
  ]);
  open = await contribution(creator, {}, "public");
  shared = await contribution(creator, { title: "Shared work" }, "collaborators");
  draft = await contribution(creator);
  await join(creator, shared, collaborator);
});
afterAll(removeMembers);

it("who can comment", async () => {
  const anonymous = await visitor.from("comments").insert({ contribution_id: open, author_id: stranger.id, body: "x" });
  expect(anonymous.error).toBeTruthy();
  expect((await say(stranger, open)).error).toBeNull();
  expect((await say(stranger, shared)).error).toBeTruthy();
  expect((await say(collaborator, shared)).error).toBeNull();
  expect((await say(creator, shared)).error).toBeNull();
  expect((await say(creator, draft)).error).toBeTruthy();
  const forged = await stranger.db.from("comments").insert({ contribution_id: open, author_id: creator.id, body: "x" });
  expect(forged.error).toBeTruthy();
});

it("comments and reactions are readable only with the parent", async () => {
  ok(await collaborator.db.from("reactions").insert({ contribution_id: shared, member_id: collaborator.id, kind: "support" }));
  for (const table of ["comments", "reactions"]) {
    expect((await visitor.from(table).select("id").eq("contribution_id", shared)).data, table).toEqual([]);
    expect((await stranger.db.from(table).select("id").eq("contribution_id", shared)).data, table).toEqual([]);
    expect((await collaborator.db.from(table).select("id").eq("contribution_id", shared)).data!.length).toBeGreaterThan(0);
  }
  const blocked = await stranger.db.from("reactions").insert({ contribution_id: shared, member_id: stranger.id, kind: "support" });
  expect(blocked.error).toBeTruthy();
  expect((await stranger.db.from("saves").insert({ contribution_id: shared, member_id: stranger.id })).error).toBeTruthy();
});

it("replies stay in their own discussion", async () => {
  const parent = ok(await say(creator, shared)).data!.id;
  expect((await say(creator, open, "x", parent)).error).toBeTruthy();
});

it("mentions, replies and comments notify once each, never past the access rules", async () => {
  await admin.from("notifications").delete().in("member_id", [creator.id, collaborator.id, stranger.id]);
  const first = ok(await say(stranger, open, `Hello @${creator.handle}, see @${collaborator.handle}.`)).data!.id;
  expect((await alerts(creator)).map((n) => n.kind)).toEqual(["mention"]);
  expect((await alerts(collaborator, "mentions")).map((n) => n.kind)).toEqual(["mention"]);
  ok(await say(creator, open, "Thanks", first));
  expect((await alerts(stranger)).map((n) => n.kind)).toEqual(["reply"]);
  ok(await say(creator, shared, `@${stranger.handle} should not hear about this`));
  expect(await alerts(stranger)).toHaveLength(1);
});

it("notifications disappear when the work is no longer readable", async () => {
  ok(await creator.db.from("contributions").update({ visibility: "private" }).eq("id", open));
  expect(await alerts(stranger)).toEqual([]);
  expect((await stranger.db.from("notifications").select("id")).data).toEqual([]);
  expect(ok(await stranger.db.rpc("viewer_context")).data.unread).toBe(0);
  ok(await creator.db.from("contributions").update({ visibility: "public" }).eq("id", open));
  expect(await alerts(stranger)).toHaveLength(1);
});

it("only the author deletes a comment, and the text is gone", async () => {
  const id = ok(await say(stranger, open, "Delete me")).data!.id;
  expect((await creator.db.rpc("delete_comment", { p_id: id })).error).toBeTruthy();
  ok(await stranger.db.rpc("delete_comment", { p_id: id }));
  expect((await visitor.from("comments").select("body").eq("id", id).single()).data!.body).toBe("");
});
