import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageTitle } from "@/components/ui/pieces";
import { isType, types } from "@/config/site";
import { ContributionForm } from "@/modules/contributions/contribution-form";

export const metadata: Metadata = { title: "New contribution" };
export const generateStaticParams = () => Object.keys(types).map((type) => ({ type }));

export default function New({ params }: PageProps<"/create/[type]">) {
  return (
    <main id="main" className="wrap max-w-3xl! py-8 md:py-12">
      <Suspense>
        {params.then(({ type }) => {
          if (!isType(type)) notFound();
          return (
            <>
              <PageTitle>New {types[type].label.toLowerCase()}</PageTitle>
              <ContributionForm type={type} />
            </>
          );
        })}
      </Suspense>
    </main>
  );
}
