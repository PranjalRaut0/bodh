import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui/pieces";
import { types } from "@/config/site";

export const metadata: Metadata = { title: "Create" };

export default function Create() {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <PageTitle>What would you like to create?</PageTitle>
      <ul className="border-t">
        {Object.entries(types).map(([key, { label, hint }]) => (
          <li key={key} className="border-b">
            <Link href={`/create/${key}`} className="group grid gap-x-6 border-l-4 border-double border-brown py-5 pl-5 no-underline transition-colors hover:bg-paper sm:grid-cols-[14rem_1fr] sm:items-baseline">
              <span className="title text-[1.5rem] group-hover:underline">{label}</span><span>{hint}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="hint mt-4">Everything starts as a private draft until you publish it.</p>
    </main>
  );
}
