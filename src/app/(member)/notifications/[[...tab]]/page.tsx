import { AtSign, EyeOff, FolderKanban, ListChecks, MessageSquare, Rss, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, Main, PageTitle, RowsSkeleton, Tabs } from "@/components/ui/pieces";
import { roles, type Role } from "@/config/site";
import { formatTime, href, plural } from "@/lib/format";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { rows } from "@/modules/discovery/queries";
import { markAllRead } from "@/modules/notifications/actions";
import { NotificationLink } from "@/modules/notifications/notification-link";
import { Invitations } from "@/modules/projects/invitations";

export const metadata: Metadata = { title: "Notifications" };
const tabs = { all: "All", invitations: "Invitations", mentions: "Mentions" };

type Props = PageProps<"/notifications/[[...tab]]">;

export default function Notifications(props: Props) {
  return (
    <Main>
      <PageTitle aside={<Suspense fallback={null}><MarkAll /></Suspense>}>Notifications</PageTitle>
      <Suspense fallback={<RowsSkeleton />}><Tab {...props} /></Suspense>
    </Main>
  );
}

async function MarkAll() {
  return (await requireViewer()).unread
    ? <form action={markAllRead}><Button variant="outline" size="sm">Mark all as read</Button></form> : null;
}

/** The tabs show at once; what is under them streams in. */
async function Tab({ params, searchParams }: Props) {
  const { tab: [tab = "all"] = [] } = await params;
  if (!Object.hasOwn(tabs, tab)) notFound();
  return (
    <>
      <Tabs label="Notifications" base="/notifications" tabs={tabs} current={tab} />
      {tab === "mentions" ? null : (
        <div className="mt-6 empty:hidden"><Suspense fallback={null}><Invitations /></Suspense></div>
      )}
      <Suspense fallback={<RowsSkeleton />}><List tab={tab} searchParams={searchParams} /></Suspense>
    </>
  );
}

type Row = { kind: string; data: unknown; actor_name: string; title: string; type: "idea" | "proposal" | "resource" | "project" | null; contribution_id: string; comment_id: string };

function describe(n: Row): { text: string; to: string; next?: string } {
  const who = n.actor_name ?? "Someone";
  const data = n.data as Record<string, string> & { items?: string[] };
  const page = n.type ? href({ id: n.contribution_id, type: n.type }) : "/explore";
  const project = n.type === "project";
  const remark = `${page}${project ? "/discussion" : ""}#comment-${n.comment_id}`;
  switch (n.kind) {
    case "comment": return { text: `${who} commented on ${n.title}`, to: remark };
    case "reply": return { text: `${who} replied to you in ${n.title}`, to: remark };
    case "mention": return { text: `${who} mentioned you in ${n.title}`, to: remark };
    case "invitation": return { text: `${who} invited you to ${project ? "join" : "work on"} ${n.title}`, to: "/notifications/invitations", next: "Accept or decline" };
    case "invitation_accepted": return { text: `${who} accepted your invitation to ${n.title}`, to: page };
    case "invitation_declined": return { text: `${who} declined your invitation to ${n.title}`, to: page };
    case "join_request": return { text: `${who} asked to join ${n.title}`, to: `${page}#requests`, next: "Approve or decline" };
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

const icon = (kind: string) => {
  switch (kind) {
    case "comment": case "reply": return <MessageSquare />;
    case "mention": return <AtSign />;
    case "task": return <ListChecks />;
    case "topic": case "followed_member": return <Rss />;
    case "hidden": return <EyeOff />;
    case "promoted": return <FolderKanban />;
    default: return <UsersRound />;
  }
};

const empty = {
  all: "Nothing yet. Comments, invitations and followed topics appear here.",
  invitations: "No invitations or join requests.",
  mentions: "Nobody has mentioned you yet.",
};

async function List({ tab, searchParams }: { tab: string; searchParams: Props["searchParams"] }) {
  await requireViewer();
  const older = (await searchParams).older === "1";
  const data = rows(await (await memberDb()).rpc("my_notifications", { p_filter: tab, p_limit: older ? 100 : 50 }));
  if (!data.length) return <div className="mt-6"><Empty>{empty[tab as keyof typeof empty]}</Empty></div>;
  return (
    <>
      <ul className="rows mt-5">
        {data.map((n) => {
          const { text, to, next } = describe(n);
          const unread = !n.read_at;
          return (
            <li key={n.id} className="">
              <NotificationLink notification={n.id} unread={unread} href={to} prefetch={false} className={`flex gap-4 px-4 py-4 no-underline transition-colors duration-150 hover:bg-card ${unread ? "bg-card" : ""}`}>
                <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center [&_svg]:size-5 ${unread ? "bg-rani text-white" : "bg-muted text-muted-foreground"}`}>{icon(n.kind)}</span>
                <span className="min-w-0">
                  <span className={`[overflow-wrap:anywhere] ${unread ? "font-semibold" : ""}`}>{text}{unread ? <span className="sr-only"> (unread)</span> : null}</span>
                  {unread && next ? <span className="block font-semibold text-rani">{next}</span> : null}
                  <span className="hint block">{formatTime(n.created_at)}</span>
                </span>
              </NotificationLink>
            </li>
          );
        })}
      </ul>
      {!older && data.length === 50 ? (
        <p className="mt-5"><Link className={buttonVariants({ variant: "outline", size: "sm" })} href="?older=1" scroll={false}>Show older</Link></p>
      ) : null}
    </>
  );
}
