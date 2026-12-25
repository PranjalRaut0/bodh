import type { ReactNode } from "react";

export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="wrap grid gap-10 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-16 md:py-16">
      <div className="hidden border-x-4 border-double border-straw bg-navy p-10 text-ivory md:grid md:content-between">
        <p lang="sa" className="title text-[2.5rem] leading-[1.45]">विद्याधनं सर्वधन&shy;प्रधानम्</p>
        <p className="mt-10 max-w-[34ch] text-straw">Knowledge is the greatest wealth: it grows when it is shared.</p>
      </div>
      <div className="max-w-md">
        <h1 className="mb-6 text-[2rem]">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export async function NextField({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next } = await searchParams;
  return typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null;
}
