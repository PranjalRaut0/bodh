import { buttonVariants } from "@/components/ui/button";
import { Weave } from "@/components/weave";
import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="wrap py-10 md:py-16">
      <Weave seed="missing" type="project" cell={8} className="mb-8 h-28 max-w-3xl md:h-40" />
      <h1 className="display text-[2.25rem] md:text-[3.5rem]">This page is not here</h1>
      <p className="mt-4 text-lg max-w-[52ch]">It may have been removed, or it is private and you are not on its list of collaborators.</p>
      <p className="mt-6 flex gap-3"><Link className={buttonVariants()} href="/explore">Explore</Link><Link className={buttonVariants({ variant: "outline", className: "visitor-only" })} href="/sign-in">Sign in</Link></p>
    </main>
  );
}
