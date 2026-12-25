import type { ReactNode } from "react";
import { Weave } from "@/components/weave";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="grid md:min-h-[calc(100dvh-5rem)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="wrap flex max-w-xl! flex-col justify-center py-10 md:py-16">
        <h1 className="display mb-8 text-[2.5rem] md:text-[3.25rem]">{title}</h1>
        {children}
      </div>
      <div className="relative hidden md:block">
        <Weave seed="bodh" type="proposal" cell={14} className="absolute! inset-0" />
        <div className="absolute inset-x-0 bottom-0 bg-night p-10 text-white">
          <p lang="sa" className="display text-[clamp(1.5rem,2.9vw,2.75rem)] text-marigold">विद्याधनं सर्वधन&shy;प्रधानम्</p>
          <p className="mt-2 text-night-text">Knowledge is the greatest wealth: it grows when it is shared.</p>
        </div>
      </div>
    </main>
  );
}

export async function NextField({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next } = await searchParams;
  return typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null;
}
