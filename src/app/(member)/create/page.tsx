import type { Metadata } from "next";
import Link from "next/link";
import { Main, PageTitle } from "@/components/ui/pieces";
import { Weave } from "@/components/weave";
import { types, type ContributionType } from "@/config/site";

export const metadata: Metadata = { title: "Create" };

export default function Create() {
  return (
    <Main>
      <PageTitle note="Everything starts as a private draft until you publish it.">What would you like to create?</PageTitle>
      <ul className="grid gap-4 sm:grid-cols-2 md:gap-5">
        {(Object.entries(types) as [ContributionType, (typeof types)[ContributionType]][]).map(([key, { label, hint }]) => (
          <li key={key}>
            <Link href={`/create/${key}`} className={`group thread-${key} grid h-full grid-cols-[6rem_minmax(0,1fr)] bg-[var(--g)] text-[var(--on)] no-underline sm:grid-cols-1`}>
              <Weave seed={`create-${key}`} type={key} cell={8} className="min-h-28 sm:h-44" />
              <span className="grid content-center gap-1 p-5 md:p-6">
                <span className="display text-[1.5rem] underline-offset-4 group-hover:underline md:text-[2rem]">{label}</span>
                <span className="font-medium">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Main>
  );
}
