import Link from "next/link";
import { Suspense } from "react";
import { Empty, Leaf, LeafList, LeafSkeleton, Section } from "@/components/ui/pieces";
import { href } from "@/lib/format";
import { getFeed } from "@/modules/discovery/queries";

const path = [
  ["Idea", "Ask in one line. Hear what others know."],
  ["Proposal", "Write down the question, method and plan."],
  ["Project", "Gather a team. Keep tasks, sources and results together."],
  ["Publication", "Take it wherever you like. Bodh keeps the record of who did what."],
];

export default function Homepage() {
  return (
    <main id="main">
      <section className="bg-navy text-ivory">
        <div className="wrap flex">
          <span aria-hidden="true" className="ruling w-1 shrink-0 border-x border-straw" />
          <div className="min-w-0 flex-1 px-5 py-14 md:px-14 md:py-24">
            <p lang="sa" className="motto title text-[clamp(2.1rem,7.6vw,5.25rem)] leading-[1.4]! text-straw">विद्याधनं सर्वधनप्रधानम्</p>
            <h1 className="mt-5 text-[clamp(1.75rem,3.6vw,2.75rem)]">Knowledge grows when shared.</h1>
            <p className="mt-3 max-w-[46ch] text-[1.1875rem]">A research network for ideas, unfinished work and the people who can help with them.</p>
            <p className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
              <Link href="/explore" className="btn border-straw! bg-straw! text-navy!">Explore research</Link>
              <Link href="/sign-up" className="btn border-straw! text-ivory! hover:bg-navy-lift!">Join Bodh</Link>
            </p>
            <p className="mt-3 text-straw">No account needed to read.</p>
          </div>
          <span aria-hidden="true" className="ruling w-1 shrink-0 border-x border-straw" />
        </div>
      </section>

      {/* Public but short-lived, so it stays out of the shell that is prefetched ahead of a click. */}
      <Suspense fallback={<div className="wrap pt-12 md:pt-16"><LeafSkeleton rows={4} /></div>}><Feed /></Suspense>

      <section id="about" className="wrap pt-16">
        <h2 className="title max-w-[24ch] text-[2rem]">Research starts long before the paper.</h2>
        <p className="mt-3 max-w-[62ch]">
          Bodh is an independent network, rooted in Nepal, for the part of research that usually stays in notebooks. Post in any language.
          Comments here are community feedback, not peer review.
        </p>
        <ol className="mt-8 grid border-y md:grid-cols-4 md:divide-x">
          {path.map(([name, text]) => (
            <li key={name} className="border-b py-5 last:border-b-0 md:border-b-0 md:px-6 md:first:pl-0">
              <h3 className="title text-[1.375rem]">{name}</h3><p className="mt-1">{text}</p>
            </li>
          ))}
        </ol>
        <p className="hint mt-3">Every step is optional. Stop at an idea if that is all it needs.</p>
      </section>
    </main>
  );
}

async function Feed() {
  const { recent, questions } = await getFeed();
  return (
    <div className="wrap grid gap-x-14 gap-y-12 pt-12 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:pt-16">
      <Section title="Recent research activity" action={<Link className="link" href="/explore">See all</Link>}>
        {recent.length ? (
          <LeafList>
            {recent.map((c) => (
              <Leaf key={c.id} item={{ ...c, seeking: "", author: { name: c.author_name, handle: c.author_handle }, comments: Number(c.comment_count) }} />
            ))}
          </LeafList>
        ) : <Empty action={<Link className="btn" href="/sign-up">Join Bodh</Link>}>Nothing has been published yet.</Empty>}
      </Section>
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="section-title">Open questions looking for people</h2>
          {questions.length ? <Link className="link" href="/explore?status=open&seeking=1">See all</Link> : null}
        </div>
        {questions.length ? (
          <ul className="border-t">
            {questions.map((c) => (
              <li key={c.id} className="border-b py-4">
                <Link className="title text-[1.25rem] [overflow-wrap:anywhere] no-underline hover:underline" href={href(c)}>{c.title}</Link>
                <p className="mt-1 text-maroon [overflow-wrap:anywhere]">Looking for: {c.seeking}</p>
              </li>
            ))}
          </ul>
        ) : <Empty>No open calls right now.</Empty>}
      </section>
    </div>
  );
}
