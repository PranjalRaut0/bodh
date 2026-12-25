import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { Loom } from "@/components/loom";
import { SplitText } from "@/components/react-bits/split-text";
import { buttonVariants } from "@/components/ui/button";
import { Empty, GridSkeleton, WorkCard, WorkGrid } from "@/components/ui/pieces";
import { Weave } from "@/components/weave";
import type { ContributionType } from "@/config/site";
import { href, langOf } from "@/lib/format";
import { getFeed } from "@/modules/discovery/queries";

const path: [string, string, ContributionType][] = [
  ["Idea", "Ask in one line. Hear what others know.", "idea"],
  ["Proposal", "Write down the question, method and plan.", "proposal"],
  ["Project", "Gather a team. Keep tasks, sources and results together.", "project"],
  ["Publication", "Take it wherever you like. Bodh keeps the record of who did what.", "resource"],
];

export default function Homepage() {
  return (
    <main id="main">
      <section className="on-night bg-night text-white">
        <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Loom />
          <div className="flex flex-col justify-center px-5 py-10 md:order-first md:py-8 md:pr-10 md:pl-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))]">
            <h1 className="display text-[clamp(2.5rem,5.4vw,5.25rem)] text-wrap"><SplitText text="Knowledge grows when shared." /></h1>
            <p className="mt-6 max-w-[38ch] text-lg text-night-text">A research network for ideas, unfinished work and the people who can help with them.</p>
            <p className="mt-8 flex flex-wrap gap-3">
              <Link href="/explore" className={buttonVariants({ variant: "marigold", size: "lg" })}>Explore research</Link>
              <Link href="/sign-up" className={buttonVariants({ variant: "night", size: "lg" })}>Join Bodh</Link>
            </p>
            <p className="mt-4 text-[0.9375rem] text-night-text">No account needed to read.</p>
          </div>
        </div>
      </section>

      {/* Public but short-lived, so it stays out of the shell that is prefetched ahead of a click. */}
      <Suspense fallback={<div className="wrap pt-16 md:pt-24"><GridSkeleton cards={5} /></div>}><Feed /></Suspense>

      <section id="about" className="wrap pt-20 md:pt-28">
        <div className="grid gap-x-16 gap-y-10 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="md:sticky md:top-28 md:self-start">
            <h2 className="display text-[clamp(2rem,4.4vw,3.75rem)]">Research starts long before the paper.</h2>
            <p className="mt-6 max-w-[46ch] text-lg">
              Bodh is an independent network, rooted in Nepal, for the part of research that usually stays in notebooks. Post in any language.
            </p>
            <p className="mt-4 max-w-[46ch] text-lg">Comments here are community feedback, not peer review.</p>
            <p className="hint mt-4 max-w-[46ch]">Every step is optional. Stop at an idea if that is all it needs.</p>
          </div>
          <ol className="stack grid gap-5">
            {path.map(([name, text, type], i) => (
              <li key={name} style={{ "--i": i } as CSSProperties} className={`thread-${type} bg-[var(--g)] text-[var(--on)]`}>
                <div className="grid min-h-64 grid-cols-[minmax(0,1fr)_5.5rem] md:min-h-80 md:grid-cols-[minmax(0,1fr)_12rem]">
                  <div className="flex flex-col p-5 md:px-7">
                    <h3 className="display text-[1.75rem] md:text-[2.25rem]">{name}</h3>
                    <p className="mt-auto max-w-[26ch] pt-8 text-lg font-medium md:text-xl">{text}</p>
                  </div>
                  <Weave seed={`step-${name}`} type={type} cell={8} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}

async function Feed() {
  const { recent, questions } = await getFeed();
  return (
    <>
      <section className="wrap pt-16 md:pt-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="display text-[clamp(2rem,4.4vw,3.75rem)]">Recent research activity</h2>
          <Link className={buttonVariants({ variant: "outline" })} href="/explore">See all <ArrowRight /></Link>
        </div>
        {recent.length ? (
          <WorkGrid>
            {recent.map((c, i) => (
              <WorkCard key={c.id} wide={i === 0} item={{ ...c, seeking: "", author: { name: c.author_name, handle: c.author_handle }, comments: Number(c.comment_count) }} />
            ))}
          </WorkGrid>
        ) : <Empty action={<Link className={buttonVariants()} href="/sign-up">Join Bodh</Link>}>Nothing has been published yet.</Empty>}
      </section>

      <section className="mt-20 bg-marigold text-night md:mt-28">
        <div className="wrap py-14 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="display max-w-[11.8em] text-[clamp(2rem,4.4vw,3.75rem)]">Open questions looking for people</h2>
            {questions.length ? <Link className="font-bold" href="/explore?status=open&seeking=1">See all</Link> : null}
          </div>
          {questions.length ? (
            <ul className="mt-10 border-t-2 border-night">
              {questions.map((c) => (
                <li key={c.id} className="border-b-2 border-night">
                  <Link href={href(c)} className="group grid items-center gap-x-10 gap-y-2 py-5 no-underline transition-colors duration-150 hover:bg-night hover:text-white md:-mx-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_2rem] md:px-5">
                    <span lang={langOf(c.title)} className="heading text-[1.375rem] [overflow-wrap:anywhere] md:text-[1.75rem]">{c.title}</span>
                    <span className="font-medium [overflow-wrap:anywhere]"><span className="font-bold">Looking for:</span> {c.seeking}</span>
                    <ArrowRight aria-hidden="true" className="size-7 max-md:hidden" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-8 text-lg">No open calls right now.</p>}
        </div>
      </section>
    </>
  );
}
