import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, contribution, join, member, ok, removeMembers, visitor, type Member } from "./helpers";

let creator: Member, collaborator: Member, moderator: Member, stranger: Member;
let open: string, shared: string, draft: string, comment: string;

type Row = { id: string; contribution_id: string; comment_id: string | null; title: string | null; excerpt: string | null; author_name: string | null; status: string };
const queue = async (status = "open") => ok(await moderator.db.rpc("moderation_queue", { p_status: status })).data as Row[];
const act = (who: Member, id: string, action: string) => who.db.rpc("moderate_report", { p_report: id, p_action: action });
const canOpen = async (db: Member["db"], id: string) =>
  (await db.from("contributions").select("id").eq("id", id)).data!.length === 1;

beforeAll(async () => {
  [creator, collaborator, moderator, stranger] = await Promise.all([
    member("Sample Creator"), member("Sample Collaborator"), member("Sample Moderator"), member("Sample Stranger"),
  ]);
  ok(await admin.from("profiles").update({ is_moderator: true }).eq("id", moderator.id));
  open = await contribution(creator, { title: "Open work" }, "public");
  shared = await contribution(creator, { title: "Shared secret" }, "collaborators");
  draft = await contribution(creator, { title: "Draft secret", visibility: "public" });
  await join(creator, shared, collaborator);
  comment = ok(await stranger.db.from("comments")
    .insert({ contribution_id: open, author_id: stranger.id, body: "Rude comment" }).select("id").single()).data!.id;
});
afterAll(removeMembers);

describe("moderator status", () => {
  it("cannot be set or read by a member through any route", async () => {
    expect((await stranger.db.from("profiles").update({ is_moderator: true }).eq("id", stranger.id)).error).toBeTruthy();
    expect((await stranger.db.from("profiles").update({ is_moderator: true, name: "x" }).eq("id", stranger.id)).error).toBeTruthy();
    expect((await stranger.db.from("profiles").upsert({ id: stranger.id, handle: "x-y-z", name: "x", is_moderator: true })).error).toBeTruthy();
    expect((await stranger.db.from("profiles").select("is_moderator")).error).toBeTruthy();
    ok(await stranger.db.auth.updateUser({ data: { is_moderator: true } }));
    expect(ok(await stranger.db.rpc("viewer_context")).data.is_moderator).toBe(false);
    const { data } = await admin.auth.admin.createUser({
      email: `mod-${Date.now()}@example.com`, password: "sample-password", email_confirm: true, user_metadata: { name: "Sample", is_moderator: true },
    });
    expect((await admin.from("profiles").select("is_moderator").eq("id", data.user!.id).single()).data!.is_moderator).toBe(false);
    await admin.auth.admin.deleteUser(data.user!.id);
  });

  it("does not open drafts or non-public work", async () => {
    expect(await canOpen(moderator.db, shared)).toBe(false);
    expect(await canOpen(moderator.db, draft)).toBe(false);
    expect((await moderator.db.from("contribution_versions").select("version").eq("contribution_id", shared)).data).toEqual([]);
    expect((await moderator.db.from("contributions").update({ title: "x" }).eq("id", open).select("id")).data).toEqual([]);
  });
});

describe("reports", () => {
  it("only moderators see the queue", async () => {
    for (const db of [visitor, stranger.db, creator.db]) {
      expect((await db.rpc("moderation_queue")).error).toBeTruthy();
      expect((await db.from("reports").select("id")).error).toBeTruthy();
    }
    expect((await moderator.db.from("reports").select("id")).error).toBeTruthy();
  });

  it("members report what they can read; repeats collapse", async () => {
    const report = (db: Member["db"], id: string, on: string | null = null) =>
      db.rpc("report_content", { p_contribution: id, p_comment: on, p_reason: "abuse", p_details: "" });
    expect((await report(visitor, open)).error).toBeTruthy();
    expect((await report(stranger.db, shared)).error).toBeTruthy();
    ok(await report(stranger.db, open));
    ok(await report(stranger.db, open));
    ok(await report(creator.db, open, comment));
    ok(await report(collaborator.db, shared));
    const mine = (await queue()).filter((r) => [open, shared].includes(r.contribution_id));
    expect(mine).toHaveLength(3);
  });

  it("a report on non-public work does not reveal it", async () => {
    const row = (await queue()).find((r) => r.contribution_id === shared)!;
    expect(row).toMatchObject({ title: null, excerpt: null, author_name: null });
  });

  it("hide and unhide work for contributions and comments", async () => {
    const rows = await queue();
    const work = rows.find((r) => r.contribution_id === open && !r.comment_id)!;
    const remark = rows.find((r) => r.comment_id === comment)!;
    expect((await act(stranger, work.id, "hide")).error).toBeTruthy();

    ok(await act(moderator, remark.id, "hide"));
    const seesComment = async (db: Member["db"]) => (await db.from("comments").select("id").eq("id", comment)).data!.length === 1;
    expect([await seesComment(visitor), await seesComment(creator.db), await seesComment(stranger.db)]).toEqual([false, false, true]);
    ok(await act(moderator, remark.id, "unhide"));
    expect(await seesComment(visitor)).toBe(true);

    ok(await act(moderator, work.id, "hide"));
    expect(await canOpen(visitor, open)).toBe(false);
    expect(await canOpen(stranger.db, open)).toBe(false);
    expect(await canOpen(creator.db, open)).toBe(true);
    expect(await canOpen(moderator.db, open)).toBe(true);
    expect((await creator.db.from("contributions").update({ hidden_at: null }).eq("id", open)).error).toBeTruthy();
    ok(await act(moderator, work.id, "unhide"));
    expect(await canOpen(visitor, open)).toBe(true);
  });

  it("resolve and dismiss close the report", async () => {
    const [first] = (await queue()).filter((r) => r.contribution_id === open);
    ok(await act(moderator, first.id, "resolved"));
    expect((await queue()).some((r) => r.id === first.id)).toBe(false);
    expect((await queue("closed")).find((r) => r.id === first.id)!.status).toBe("resolved");
  });
});
