import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { MemberLink, Seal } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { reactions, type Reaction } from "@/config/site";
import { formatTime } from "@/lib/format";
import { getViewer } from "@/modules/auth/viewer";
import { getViewerState, type Work, type WorkComment } from "@/modules/contributions/queries";
import { ReportButton } from "@/modules/moderation/report-button";
import { addComment, deleteComment, setReaction } from "./actions";

type ReactionProps = { work: Work; comment?: string | null; kinds?: Reaction[] };

function ReactionBar({ work, comment = null, kinds = Object.keys(reactions) as Reaction[], mine }: ReactionProps & { mine: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map((kind) => (
        <Toggle key={kind} action={setReaction.bind(null, work.id, comment, kind)} pressed={mine.includes(`${comment ?? ""}:${kind}`)}
          on={reactions[kind]} off={reactions[kind]} count={work.counts[comment ?? ""]?.[kind] ?? 0} />
      ))}
    </div>
  );
}

async function OwnReactionBar(props: ReactionProps) {
  return <ReactionBar {...props} mine={(await getViewerState(props.work.id))?.reactions ?? []} />;
}

/** The totals are in the shared page; which reactions are yours streams in. */
export const Reactions = (props: ReactionProps) => (
  <Suspense fallback={<ReactionBar {...props} mine={[]} />}><OwnReactionBar {...props} /></Suspense>
);

/** Turns @handle into a profile link. Everything else stays plain text. */
function Body({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(/(?<![a-z0-9@.])@([a-z0-9][a-z0-9-]{1,28}[a-z0-9])/gi)) {
    parts.push(text.slice(last, match.index), (
      <Link key={match.index} href={`/members/${match[1].toLowerCase()}`} className="link" prefetch={false}>{match[0]}</Link>
    ));
    last = match.index + match[0].length;
  }
  return <p className="mt-1 font-serif text-[1.0625rem] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{parts}{text.slice(last)}</p>;
}

function CommentForm({ work, parent = null }: { work: string; parent?: string | null }) {
  return (
    <ActionForm action={addComment.bind(null, work, parent)} reset className="grid gap-3">
      <label>
        <span className="label">{parent ? "Your reply" : "Add feedback"}</span>
        <textarea className="input" name="body" maxLength={5000} required placeholder="Use @handle to mention someone" />
      </label>
      <button className="btn btn-solid justify-self-start">{parent ? "Reply" : "Post comment"}</button>
    </ActionForm>
  );
}

async function OwnControls({ comment, work }: { comment: WorkComment; work: string }) {
  if ((await getViewer())?.id !== comment.author_id) return <ReportButton contribution={work} comment={comment.id} />;
  return (
    <form action={deleteComment.bind(null, comment.id, work)}>
      <button className="link-quiet py-1 text-[0.9375rem]">Delete</button>
    </form>
  );
}

export function Discussion({ work }: { work: Work }) {
  const ids = new Set(work.comments.map((c) => c.id));
  const children = Map.groupBy(work.comments, (c) => (c.parent_id && ids.has(c.parent_id) ? c.parent_id : ""));

  const thread = (parent: string, depth: number): ReactNode => (children.get(parent) ?? []).map((c) => {
    const replies = children.has(c.id);
    if (c.deleted_at && !replies) return null;
    return (
      <li key={c.id} id={`comment-${c.id}`} className={depth ? "mt-5" : "border-b py-5"}>
        {c.deleted_at ? <p className="hint">Deleted by its author.</p> : (
          <div className="flex gap-3">
            <Seal name={c.author.name} size="size-9 text-base" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-3">
                <MemberLink {...c.author} />
                {c.author_id === work.creator_id ? <span className="mark text-olive">Creator</span> : null}
                <span className="hint">{formatTime(c.created_at)}</span>
              </p>
              {c.parent_id && !ids.has(c.parent_id) ? <p className="hint">In reply to a comment that was removed</p> : null}
              {c.hidden_at ? <p className="error">Hidden by a moderator. Others cannot see it.</p> : null}
              <Body text={c.body} />
              <div className="mt-2 flex flex-wrap items-start gap-x-5 gap-y-2">
                <Reactions work={work} comment={c.id} kinds={["insightful"]} />
                <details className="member-only open:w-full">
                  <summary className="link-quiet inline-block py-1 text-[0.9375rem]">Reply</summary>
                  <div className="mt-2"><CommentForm work={work.id} parent={c.id} /></div>
                </details>
                <Suspense fallback={null}><OwnControls comment={c} work={work.id} /></Suspense>
              </div>
            </div>
          </div>
        )}
        {replies ? <ul className={depth < 3 ? "ml-4 border-l pl-4 md:ml-[1.1rem] md:pl-7" : ""}>{thread(c.id, depth + 1)}</ul> : null}
      </li>
    );
  });

  const here = work.type === "project" ? `/projects/${work.id}/discussion` : `/c/${work.id}`;
  return (
    <section id="discussion" className="mt-10">
      <h2 className="section-title">Discussion</h2>
      <p className="hint mb-3">Community feedback, not peer review</p>
      {work.comments.length ? <ul className="border-t">{thread("", 0)}</ul> : null}
      {work.published_at ? (
        <div className="mt-6">
          <div className="visitor-only border bg-paper p-5">
            <p className="font-semibold">Sign in to join the discussion</p>
            <p className="mt-3 flex flex-wrap gap-3">
              <Link className="btn btn-solid" href={`/sign-in?next=${here}`}>Sign in</Link>
              <Link className="btn" href={`/sign-up?next=${here}`}>Create account</Link>
            </p>
            <p className="hint mt-3">Reading stays open to everyone.</p>
          </div>
          <div className="member-only"><CommentForm work={work.id} /></div>
        </div>
      ) : <p className="border-l-4 border-double border-brown py-2 pl-4">No comments while this is a draft. Publish it to ask for feedback.</p>}
    </section>
  );
}
