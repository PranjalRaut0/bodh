import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeafSkeleton } from "@/components/ui/pieces";
import { uuid } from "@/lib/forms";
import { formatDay } from "@/lib/format";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Earlier version", robots: { index: false } };

export default function Page(props: PageProps<"/c/[id]/versions/[version]">) {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Version {...props} /></Suspense>
    </main>
  );
}

async function Version({ params }: PageProps<"/c/[id]/versions/[version]">) {
  const { id, version } = await params;
  if (!uuid.test(id) || !/^\d{1,6}$/.test(version)) notFound();
  const data = must(await (await memberDb()).from("contribution_versions").select("title, body, question, details, created_at")
    .eq("contribution_id", id).eq("version", Number(version)).maybeSingle());
  if (!data) notFound();
  const details = data.details as Record<string, string>;
  return (
    <article>
      <p className="mb-3">Version {version}, {formatDay(data.created_at)}. <Link className="link" href={`/c/${id}`}>See the current version</Link></p>
      <h1 className="text-[2rem] [overflow-wrap:anywhere]">{data.title}</h1>
      {data.question ? <p className="title mt-5 text-[1.375rem] [overflow-wrap:anywhere]">{data.question}</p> : null}
      <p className="prose-body mt-5">{data.body}</p>
      {[["Objectives", details.objectives], ["Method", details.method], ["Plan", details.plan]].map(([label, value]) => value ? (
        <section key={label} className="mt-6"><h2 className="section-title">{label}</h2><p className="prose-body mt-2">{value}</p></section>
      ) : null)}
    </article>
  );
}
