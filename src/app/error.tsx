"use client";

import { Button } from "@/components/ui/button";
import { Weave } from "@/components/weave";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="wrap py-10 md:py-16">
      <Weave seed="frayed" type="resource" cell={8} className="mb-8 h-28 max-w-3xl md:h-40" />
      <h1 className="display text-[2.25rem] md:text-[3.5rem]">That did not load</h1>
      <p className="mt-4 text-lg">Your work is safe. The connection to the server failed.</p>
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </main>
  );
}
