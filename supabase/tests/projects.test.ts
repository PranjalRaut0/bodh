import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { contribution, join, member, ok, removeMembers, visitor, type Member } from "./helpers";

let lead: Member, colleague: Member, contributor: Member, mentor: Member, stranger: Member;
let project: string;

beforeAll(async () => {
  [lead, colleague, contributor, mentor, stranger] = await Promise.all(
    ["Lead", "Colleague", "Contributor", "Mentor", "Stranger"].map((n) => member(`Sample ${n}`)));
  project = await contribution(lead, { type: "project", title: "Sample project" }, "collaborators");
  await join(lead, project, colleague, "co_researcher");
  await join(lead, project, contributor, "contributor");
  await join(lead, project, mentor, "mentor");
});
afterAll(removeMembers);

const task = (who: Member, values = {}) =>
  who.db.from("tasks").insert({ project_id: project, title: "Sample task", ...values }).select("id").single();

describe("roles", () => {
  it("decide who edits the project and who works in it", async () => {
    const edits = async (who: Member) =>
      (await who.db.from("contributions").update({ body: who.handle }).eq("id", project).select("id")).data!.length;
    expect([await edits(lead), await edits(colleague), await edits(contributor), await edits(mentor), await edits(stranger)])
      .toEqual([1, 1, 0, 0, 0]);
    for (const who of [lead, colleague, contributor]) expect((await task(who)).error).toBeNull();
    for (const who of [mentor, stranger]) expect((await task(who)).error).toBeTruthy();
    const comment = (who: Member) => who.db.from("comments").insert({ contribution_id: project, author_id: who.id, body: "x" });
    expect((await comment(mentor)).error).toBeNull();
    expect((await comment(stranger)).error).toBeTruthy();
  });

  it("only the lead manages members", async () => {
    for (const who of [colleague, contributor, mentor, stranger]) {
      expect((await who.db.rpc("invite_member", { p_id: project, p_handle: stranger.handle })).error).toBeTruthy();
      expect((await who.db.rpc("set_project_role", { p_id: project, p_member: who.id, p_role: "lead" })).error).toBeTruthy();
      expect((await who.db.rpc("remove_member", { p_id: project, p_member: lead.id })).error).toBeTruthy();
      const direct = await who.db.from("project_members").insert({ project_id: project, member_id: stranger.id, role: "lead" });
      expect(direct.error).toBeTruthy();
    }
  });

  it("the last lead stays", async () => {
    expect((await lead.db.rpc("set_project_role", { p_id: project, p_member: lead.id, p_role: "mentor" })).error).toBeTruthy();
    expect((await lead.db.rpc("remove_member", { p_id: project, p_member: lead.id })).error).toBeTruthy();
  });

  it("tasks go to members only, and outsiders see none", async () => {
    expect((await task(lead, { assignee_id: stranger.id })).error).toBeTruthy();
    expect((await task(lead, { assignee_id: contributor.id })).error).toBeNull();
    for (const table of ["tasks", "milestones", "project_entries", "projects", "project_members"]) {
      const key = table === "projects" ? "contribution_id" : "project_id";
      expect((await stranger.db.from(table).select(key).eq(key, project)).data, table).toEqual([]);
      expect((await visitor.from(table).select(key).eq(key, project)).data, table).toEqual([]);
    }
  });

  it("removal ends access and keeps recorded authorship", async () => {
    ok(await lead.db.from("contribution_members").update({ is_author: true, credit: "Hardware" })
      .eq("contribution_id", project).eq("member_id", contributor.id));
    ok(await lead.db.rpc("remove_member", { p_id: project, p_member: contributor.id }));
    expect((await contributor.db.from("contributions").select("id").eq("id", project)).data).toEqual([]);
    const { data } = await lead.db.from("contribution_members").select("is_author, credit, has_access")
      .eq("contribution_id", project).eq("member_id", contributor.id).single();
    expect(data).toEqual({ is_author: true, credit: "Hardware", has_access: false });
  });

  it("owning a project does not make anyone an author", async () => {
    const { data } = await lead.db.from("contribution_members").select("is_author")
      .eq("contribution_id", project).eq("member_id", lead.id).single();
    expect(data!.is_author).toBe(false);
  });
});

describe("joining", () => {
  it("a request reaches the lead, who alone approves it", async () => {
    const id = await contribution(lead, { type: "project", title: "Open project" }, "public");
    expect((await visitor.rpc("request_join", { p_id: id })).error).toBeTruthy();
    expect((await stranger.db.rpc("request_join", { p_id: project })).error).toBeTruthy();
    ok(await stranger.db.rpc("request_join", { p_id: id, p_message: "Hello" }));
    ok(await stranger.db.rpc("request_join", { p_id: id }));
    const pending = ok(await lead.db.from("join_requests").select("id").eq("contribution_id", id)).data!;
    expect(pending).toHaveLength(1);
    expect((await colleague.db.from("join_requests").select("id").eq("contribution_id", id)).data).toEqual([]);
    const answer = (who: Member) => who.db.rpc("respond_join_request", { p_request: pending[0].id, p_accept: true });
    expect((await answer(stranger)).error).toBeTruthy();
    expect((await answer(colleague)).error).toBeTruthy();
    ok(await answer(lead));
    const role = await stranger.db.from("project_members").select("role").eq("project_id", id).eq("member_id", stranger.id).single();
    expect(role.data!.role).toBe("contributor");
    const alerts = ok(await stranger.db.rpc("my_notifications", { p_filter: "invitations" })).data;
    expect(alerts[0].kind).toBe("request_accepted");
  });

  it("an invitation to a draft stays silent until it is shared", async () => {
    const id = await contribution(lead, { title: "Unannounced" });
    ok(await lead.db.rpc("invite_member", { p_id: id, p_handle: mentor.handle }));
    const invitations = async () => ok(await mentor.db.rpc("my_invitations")).data;
    expect(await invitations()).toEqual([]);
    expect((await mentor.db.from("invitations").select("id").eq("contribution_id", id)).data).toEqual([]);
    ok(await lead.db.rpc("publish_contribution", { p_id: id, p_visibility: "collaborators" }));
    expect((await invitations())[0].title).toBe("Unannounced");
    expect((await mentor.db.from("contributions").select("id").eq("id", id)).data).toEqual([]);
    ok(await mentor.db.rpc("respond_invitation", { p_invitation: (await invitations())[0].id, p_accept: true }));
    expect((await mentor.db.from("contributions").select("id").eq("id", id)).data).toHaveLength(1);
  });
});

describe("promotion", () => {
  it("links back, carries the work over and happens once", async () => {
    const idea = await contribution(lead, {
      title: "Dust in classrooms", question: "How much?", tags: ["dust"], refs: ["Sample paper https://example.com/p"],
    }, "public");
    await join(lead, idea, colleague);
    expect((await colleague.db.rpc("promote_to_project", { p_id: idea })).error).toBeTruthy();
    const id = ok(await lead.db.rpc("promote_to_project", { p_id: idea })).data;
    expect(ok(await lead.db.rpc("promote_to_project", { p_id: idea })).data).toBe(id);
    const row = ok(await visitor.from("projects")
      .select("objective, origin_contribution_id, contributions!projects_contribution_id_fkey(title, tags)")
      .eq("contribution_id", id).single()).data;
    expect(row).toEqual({
      objective: "How much?", origin_contribution_id: idea, contributions: { title: "Dust in classrooms", tags: ["dust"] },
    });
    const refs = ok(await visitor.from("project_entries").select("url").eq("project_id", id)).data;
    expect(refs).toEqual([{ url: "https://example.com/p" }]);
    const team = ok(await visitor.from("project_members").select("member_id, role").eq("project_id", id)).data!;
    expect(team).toHaveLength(2);
    expect(team.find((m) => m.member_id === colleague.id)!.role).toBe("contributor");
    expect((await visitor.from("contributions").select("id").eq("id", idea)).data).toHaveLength(1);
  });
});
