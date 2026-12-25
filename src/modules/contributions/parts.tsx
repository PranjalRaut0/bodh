import Link from "next/link";
import { ActionForm } from "@/components/ui/action-form";
import { MemberLink } from "@/components/ui/pieces";
import { roles, statuses, visibilities, type Role, type Status, type Visibility } from "@/config/site";
import { fileSize, formatDay } from "@/lib/format";
import { shareContribution } from "./actions";
import type { Work } from "./queries";

function sentence(a: Work["activity"][number], work: Work) {
  const data = a.data as Record<string, string>;
  switch (a.kind) {
    case "published": return "published this";
    case "version": return `posted version ${data.version}`;
    case "visibility": return `changed who can see this to ${visibilities[data.to as Visibility].label.toLowerCase()}`;
    case "status": return `marked this ${statuses[data.to as Status].toLowerCase()}`;
    case "joined": return "joined";
    case "left": return "left";
    case "role": {
      const name = work.team.find((m) => m.member_id === data.member)?.member.name ?? "a member";
      return `set ${name}'s role to ${roles[data.role as Role].toLowerCase()}`;
    }
    case "task_done": return `finished "${data.title}"`;
    case "milestone_done": return `reached "${data.title}"`;
    case "entry": return `added ${data.kind === "update" ? "an update" : `a ${data.kind}`}: ${data.title}`;
    default: return a.kind;
  }
}

export function Activity({ work, limit = 5 }: { work: Work; limit?: number }) {
  return (
    <ul className="border-t">
      {work.activity.slice(0, limit).map((a) => (
        <li key={a.id} className="border-b py-2.5 [overflow-wrap:anywhere]">
          {a.actor ? <MemberLink {...a.actor} /> : "A former member"} {sentence(a, work)}
          <span className="hint block">{formatDay(a.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Versions({ work }: { work: Work }) {
  if (!work.versions.length) return <p className="hint">Versions are kept from the first time you publish.</p>;
  return (
    <ul className="border-t">
      {work.versions.map((v, i) => (
        <li key={v.version} className="flex justify-between gap-3 border-b py-2.5">
          {i === 0 ? <span className="font-semibold">Version {v.version}, current</span>
            : <Link className="link" href={`/c/${work.id}/versions/${v.version}`}>Version {v.version}</Link>}
          <span className="hint">{formatDay(v.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Files({ work }: { work: Work }) {
  return (
    <ul className="border-t">
      {work.attachments.map((f) => (
        <li key={f.id} className="flex items-baseline justify-between gap-4 border-b py-2.5">
          <a className="link [overflow-wrap:anywhere]" href={`/files/${f.id}`}>{f.filename}</a>
          <span className="hint shrink-0">{fileSize(f.size)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Plain text with web addresses turned into links. */
export function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s]+)/).map((part, i) =>
    i % 2 ? <a key={i} className="link [overflow-wrap:anywhere]" href={part} rel="nofollow noopener" target="_blank">{part}</a> : part);
}

export function Topics({ work }: { work: Work }) {
  if (!work.fields.length && !work.tags.length) return <p className="hint">None yet.</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {work.fields.map((f) => <li key={f}><Link className="mark text-olive no-underline hover:underline" href={`/explore?field=${encodeURIComponent(f)}`}>{f}</Link></li>)}
      {work.tags.map((t) => <li key={t}><Link className="mark text-brown no-underline hover:underline" href={`/explore?tag=${encodeURIComponent(t)}`}>{t}</Link></li>)}
    </ul>
  );
}

export function ShareForm({ id, current = "private" }: { id: string; current?: Visibility }) {
  return (
    <details className="open:w-full">
      <summary className="btn btn-small">Promote to shared</summary>
      <ActionForm action={shareContribution.bind(null, id)} className="mt-3 flex flex-wrap items-center gap-2 border bg-paper p-4">
        <fieldset className="contents">
          <legend className="label">Who can see it?</legend>
          {(["collaborators", "public"] as const).map((v) => (
            <label key={v} className="chip"><input type="radio" name="visibility" value={v} defaultChecked={current === v || v === "public"} />{visibilities[v].label}</label>
          ))}
        </fieldset>
        <button className="btn btn-solid btn-small">Publish</button>
      </ActionForm>
    </details>
  );
}
