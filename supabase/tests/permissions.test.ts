import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  admin, apiKey, apiUrl, contribution, join, member, ok, removeMembers, visitor, type Member,
} from "./helpers";

let creator: Member, collaborator: Member, stranger: Member;
let draft: string, privateWork: string, shared: string, open: string;

const reads = async (db: Member["db"], id: string) =>
  ((await db.from("contributions").select("id").eq("id", id)).data ?? []).length === 1;

beforeAll(async () => {
  [creator, collaborator, stranger] = await Promise.all([
    member("Sample Creator"), member("Sample Collaborator"), member("Sample Stranger"),
  ]);
  open = await contribution(creator, { title: "Open work" }, "public");
  shared = await contribution(creator, { title: "Shared work" }, "collaborators");
  privateWork = await contribution(creator, { title: "Private work" }, "collaborators");
  draft = await contribution(creator, { title: "Draft marked public", visibility: "public" });
  for (const id of [open, shared, privateWork]) await join(creator, id, collaborator);
  ok(await creator.db.from("contributions").update({ visibility: "private" }).eq("id", privateWork));
});
afterAll(removeMembers);

describe("reading", () => {
  it.each([
    ["visitor", () => visitor, { open: true, shared: false, privateWork: false, draft: false }],
    ["member", () => stranger.db, { open: true, shared: false, privateWork: false, draft: false }],
    ["collaborator", () => collaborator.db, { open: true, shared: true, privateWork: false, draft: false }],
    ["creator", () => creator.db, { open: true, shared: true, privateWork: true, draft: true }],
  ] as const)("%s", async (_, db, expected) => {
    expect({
      open: await reads(db(), open), shared: await reads(db(), shared),
      privateWork: await reads(db(), privateWork), draft: await reads(db(), draft),
    }).toEqual(expected);
  });

  it("holds for plain HTTP calls to the API", async () => {
    const get = async (path: string, token = apiKey) =>
      (await fetch(`${apiUrl}/rest/v1/${path}`, { headers: { apikey: apiKey, Authorization: `Bearer ${token}` } })).json();
    expect(await get(`contributions?id=in.(${draft},${shared},${privateWork})&select=*`, stranger.token)).toEqual([]);
    expect(await get(`contributions?id=eq.${shared}&select=id`, collaborator.token)).toEqual([{ id: shared }]);
  });

  it("child rows inherit the parent's access", async () => {
    const tables = ["contribution_versions", "activity", "contribution_members"];
    for (const table of tables) {
      const count = async (db: Member["db"], id: string) =>
        (await db.from(table).select("contribution_id").eq("contribution_id", id)).data!.length;
      expect(await count(visitor, open), table).toBeGreaterThan(0);
      expect(await count(visitor, shared), table).toBe(0);
      expect(await count(stranger.db, shared), table).toBe(0);
      expect(await count(collaborator.db, shared), table).toBeGreaterThan(0);
      expect(await count(collaborator.db, privateWork), table).toBe(0);
    }
  });
});

describe("editing", () => {
  const edit = async (db: Member["db"], id: string, values: Record<string, unknown>) =>
    db.from("contributions").update(values).eq("id", id).select("id");

  it("visitors and unrelated members cannot edit", async () => {
    expect((await edit(visitor, open, { title: "x" })).error).toBeTruthy();
    expect((await edit(stranger.db, open, { title: "x" })).data).toEqual([]);
  });

  it("collaborators edit only when the creator allows it", async () => {
    expect((await edit(collaborator.db, shared, { body: "x" })).data).toEqual([]);
    ok(await creator.db.from("contribution_members").update({ can_edit: true })
      .eq("contribution_id", shared).eq("member_id", collaborator.id));
    expect((await edit(collaborator.db, shared, { body: "edited" })).data).toHaveLength(1);
    expect((await edit(collaborator.db, shared, { visibility: "public" })).error).toBeTruthy();
  });

  it("collaborators cannot raise their own flags, only describe their work", async () => {
    const mine = () => collaborator.db.from("contribution_members");
    const at = (q: ReturnType<typeof mine>, v: Record<string, unknown>) =>
      q.update(v).eq("contribution_id", open).eq("member_id", collaborator.id).select("member_id");
    expect((await at(mine(), { can_edit: true })).error).toBeTruthy();
    expect((await at(mine(), { is_author: true })).error).toBeTruthy();
    expect((await at(mine(), { credit: "Literature" })).data).toHaveLength(1);
  });

  it("publication, moderation and ownership columns are not writable", async () => {
    for (const values of [
      { published_at: null }, { hidden_at: null }, { creator_id: stranger.id }, { type: "project" },
    ]) expect((await edit(creator.db, open, values)).error).toBeTruthy();
    const forged = await stranger.db.from("contributions").insert({ type: "idea", title: "x", creator_id: creator.id });
    expect(forged.error).toBeTruthy();
    const early = await stranger.db.from("contributions")
      .insert({ type: "idea", title: "x", creator_id: stranger.id, published_at: new Date().toISOString() });
    expect(early.error).toBeTruthy();
  });

  it("only the creator publishes a draft, and never as private", async () => {
    const publish = (db: Member["db"], v: string) => db.rpc("publish_contribution", { p_id: draft, p_visibility: v });
    expect((await publish(visitor, "public")).error).toBeTruthy();
    expect((await publish(stranger.db, "public")).error).toBeTruthy();
    expect((await publish(creator.db, "private")).error).toBeTruthy();
  });

  it("draft text never reaches the version history", async () => {
    const id = await contribution(creator, { body: "secret first thought" });
    ok(await creator.db.from("contributions").update({ body: "ready" }).eq("id", id));
    ok(await creator.db.rpc("publish_contribution", { p_id: id, p_visibility: "public" }));
    ok(await creator.db.from("contributions").update({ body: "ready, revised" }).eq("id", id));
    const { data } = await visitor.from("contribution_versions").select("version, body").eq("contribution_id", id).order("version");
    expect(data).toEqual([{ version: 1, body: "ready" }, { version: 2, body: "ready, revised" }]);
  });

  it("changing visibility keeps every collaborator", async () => {
    const members = async () => (await admin.from("contribution_members").select("member_id, has_access")
      .eq("contribution_id", privateWork).order("member_id")).data;
    const before = await members();
    ok(await creator.db.from("contributions").update({ visibility: "collaborators" }).eq("id", privateWork));
    expect(await reads(collaborator.db, privateWork)).toBe(true);
    ok(await creator.db.from("contributions").update({ visibility: "private" }).eq("id", privateWork));
    expect(await members()).toEqual(before);
  });

  it("rejects script links", async () => {
    const bad = await creator.db.from("contributions")
      .insert({ type: "resource", title: "x", creator_id: creator.id, details: { link: "javascript:alert(1)" } });
    expect(bad.error).toBeTruthy();
  });
});

describe("accounts", () => {
  it("changing account type leaves contributions and rights alone", async () => {
    const before = (await creator.db.from("contributions").select("id")).data!.length;
    ok(await creator.db.from("profiles").update({ account_type: "mentor" }).eq("id", creator.id));
    expect((await creator.db.from("contributions").select("id")).data).toHaveLength(before);
    expect(await reads(creator.db, shared)).toBe(true);
    ok(await stranger.db.from("profiles").update({ account_type: "faculty" }).eq("id", stranger.id));
    expect(await reads(stranger.db, shared)).toBe(false);
  });

  it("hidden profile fields are not readable by any route", async () => {
    ok(await creator.db.from("profiles")
      .update({ bio: "Private bio", skills: ["React"], hidden_fields: ["bio", "affiliations"] }).eq("id", creator.id));
    ok(await creator.db.from("affiliations").insert({ member_id: creator.id, organisation: "Example College" }));
    const seen = (await visitor.rpc("member_profile", { p_handle: creator.handle })).data;
    expect(seen).not.toHaveProperty("bio");
    expect(seen).not.toHaveProperty("hidden_fields");
    expect(seen.skills).toEqual(["React"]);
    expect((await visitor.from("profiles").select("bio").eq("id", creator.id)).error).toBeTruthy();
    expect((await stranger.db.from("affiliations").select("id").eq("member_id", creator.id)).data).toEqual([]);
    expect((await creator.db.rpc("member_profile", { p_handle: creator.handle })).data.bio).toBe("Private bio");
  });

  it("members edit only their own profile, and affiliations stay unverified", async () => {
    expect((await stranger.db.from("profiles").update({ name: "x" }).eq("id", creator.id).select("id")).data).toEqual([]);
    const forged = await stranger.db.from("affiliations")
      .insert({ member_id: stranger.id, organisation: "Example College", status: "verified" });
    expect(forged.error).toBeTruthy();
    const link = await stranger.db.from("profiles").update({ links: { website: "javascript:alert(1)" } }).eq("id", stranger.id);
    expect(link.error).toBeTruthy();
  });

  it("notes are visible to their owner only", async () => {
    ok(await creator.db.from("notes").insert({ owner_id: creator.id, kind: "note", title: "Mine" }));
    expect((await creator.db.from("notes").select("id")).data).toHaveLength(1);
    expect((await stranger.db.from("notes").select("id")).data).toEqual([]);
    expect((await visitor.from("notes").select("id")).error).toBeTruthy();
  });
});

describe("files", () => {
  const upload = async (who: Member, id: string, type = "text/plain", body: Blob | string = "sample") => {
    const path = `${id}/${randomUUID()}/notes.txt`;
    const put = await who.db.storage.from("attachments").upload(path, new Blob([body], { type }), { contentType: type });
    return { path, error: put.error };
  };
  const urls = (path: string) => [
    `${apiUrl}/storage/v1/object/public/attachments/${path}`,
    `${apiUrl}/storage/v1/object/authenticated/attachments/${path}`,
    `${apiUrl}/storage/v1/object/attachments/${path}`,
  ];
  const opens = async (path: string, token?: string) => {
    const results = await Promise.all(urls(path).map((u) =>
      fetch(u, { headers: token ? { apikey: apiKey, Authorization: `Bearer ${token}` } : { apikey: apiKey } })));
    return results.some((r) => r.ok);
  };

  it("file URLs follow the contribution's access", async () => {
    const { path } = await upload(creator, shared);
    const { path: openPath } = await upload(creator, open);
    ok(await creator.db.rpc("register_attachment", { p_path: path, p_filename: "notes.txt" }));
    ok(await creator.db.rpc("register_attachment", { p_path: openPath, p_filename: "notes.txt" }));
    expect(await opens(path)).toBe(false);
    expect(await opens(path, stranger.token)).toBe(false);
    expect(await opens(path, collaborator.token)).toBe(true);
    expect(await opens(path, creator.token)).toBe(true);
    expect((await stranger.db.storage.from("attachments").createSignedUrl(path, 60)).error).toBeTruthy();
    expect((await visitor.storage.from("attachments").createSignedUrl(openPath, 60)).error).toBeNull();
    expect((await visitor.from("attachments").select("id").eq("contribution_id", shared)).data).toEqual([]);
    expect((await visitor.from("attachments").select("id").eq("contribution_id", open)).data).toHaveLength(1);
  });

  it("only editors upload, and only allowed types up to 10 MB", async () => {
    expect((await upload(stranger, open)).error).toBeTruthy();
    expect((await upload(collaborator, open)).error).toBeTruthy();
    expect((await upload(creator, open, "text/html", "<script></script>")).error).toBeTruthy();
    expect((await upload(creator, open, "text/plain", "x".repeat(10 * 1024 * 1024 + 1))).error).toBeTruthy();
    const { path } = await upload(creator, open);
    expect((await stranger.db.rpc("register_attachment", { p_path: path, p_filename: "x" })).error).toBeTruthy();
  });
});
