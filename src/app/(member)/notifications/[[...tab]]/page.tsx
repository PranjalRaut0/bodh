import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Empty, LeafSkeleton, PageTitle, Tabs } from "@/components/ui/pieces";
import { roles, type Role } from "@/config/site";
import { formatTime, href, plural } from "@/lib/format";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { markAllRead } from "@/modules/notifications/actions";

export const metadata: Metadata = { title: "Notifications" };
const tabs = { all: "All", invitations: "Invitations", mentions: "Mentions" };

export default function Notifications({ params }: PageProps<"/notifications/[[...tab]]">) {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <PageTitle aside={<form action={markAllRead}><button className="btn btn-quiet btn-small">Mark all as read</button></form>}>Notifications</PageTitle>
      <Suspense fallback={<LeafSkeleton />}><List params={params} /></Suspense>
    </main>
  );
}

type Row = { kind: string; data: unknown; actor_name: string; title: string; type: "idea" | "proposal" | "resource" | "project" | null; contribution_id: string; comment_id: string };

function describe(n: Row): { text: string; to: string } {
  const who = n.actor_name ?? "Someone";
  const data = n.data as Record<string, string> & { items?: string[] };
  const page = n.type ? href({ id: n.contribution_id, type: n.type }) : "/explore";
  const project = n.type === "project";
  const remark = `${page}${project ? "/discussion" : ""}#comment-${n.comment_id}`;
  switch (n.kind) {
    case "comment": return { text: `${who} commented on ${n.title}`, to: remark };
    case "reply": return { text: `${who} replied to you in ${n.title}`, to: remark };
    case "mention": return { text: `${who} mentioned you in ${n.title}`, to: remark };
    case "invitation": return { text: `${who} invited you to ${project ? "join" : "work on"} ${n.title}`, to: "/projects" };
    case "invitation_accepted": return { text: `${who} accepted your invitation to ${n.title}`, to: page };
    case "invitation_declined": return { text: `${who} declined your invitation to ${n.title}`, to: page };
    case "join_request": return { text: `${who} asked to join ${n.title}`, to: `${page}#requests` };
    case "request_accepted": return { text: `Your request to join ${n.title} was accepted`, to: page };
    case "request_declined": return { text: `Your request to join ${n.title} was declined`, to: page };
    case "role": return { text: `You are now ${roles[data.role as Role]?.toLowerCase()} on ${n.title}`, to: page };
    case "task": return { text: `${who} gave you a task in ${n.title}: ${data.title}`, to: `${page}/tasks` };
    case "promoted": return { text: `${n.title} is now a project, and you are on the team`, to: page };
    case "followed_member": return { text: `${who} published ${n.title}`, to: page };
    case "topic": return { text: `${plural(data.items?.length ?? 1, "new contribution")} in ${data.value}`, to: `/explore?${data.kind}=${encodeURIComponent(data.value)}` };
    case "hidden": return { text: `A moderator has hidden ${n.title}`, to: page };
    default: return { text: "Something changed", to: page };
  }
}

async function List({ params }: Pick<PageProps<"/notifications/[[...tab]]">, "params">) {
  const { tab: [tab = "all"] = [] } = await params;
  if (!Object.hasOwn(tabs, tab)) notFound();
  await requireViewer();
  const { data } = await (await memberDb()).rpc("my_notifications", { p_filter: tab });
  return (
    <>
      <Tabs label="Notifications" base="/notifications" tabs={tabs} current={tab} />
      {data?.length ? (
        <ul>
          {data.map((n) => {
            const { text, to } = describe(n);
            return (
              <li key={n.id} className="border-b">
                <Link href={to} className="flex gap-3 py-4 no-underline hover:bg-paper">
                  <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "" : "bg-maroon"}`} />
                  <span className="min-w-0">
                    <span className={`[overflow-wrap:anywhere] ${n.read_at ? "" : "font-semibold"}`}>{text}{n.read_at ? null : <span className="sr-only"> (unread)</span>}</span>
                    <span className="hint block">{formatTime(n.created_at)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <div className="mt-6"><Empty>{tab === "mentions" ? "Nobody has mentioned you yet." : tab === "invitations" ? "No invitations or join requests." : "Nothing yet. Comments, invitations and followed topics appear here."}</Empty></div>}
    </>
  );
}
