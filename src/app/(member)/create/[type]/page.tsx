import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormSkeleton, Main, PageTitle } from "@/components/ui/pieces";
import { Weave } from "@/components/weave";
import { isType, types } from "@/config/site";
import { ContributionForm } from "@/modules/contributions/contribution-form";

export const metadata: Metadata = { title: "New contribution" };
export const generateStaticParams = () => Object.keys(types).map((type) => ({ type }));

export default function New({ params }: PageProps<"/create/[type]">) {
  return (
    <Suspense fallback={<Main narrow><FormSkeleton /></Main>}>
      {params.then(({ type }) => {
        if (!isType(type)) notFound();
        return (
          <Main side={<Weave seed={`create-${type}`} type={type} cell={9} className="h-full" />}>
            <PageTitle note="Private until you publish it.">New {types[type].label.toLowerCase()}</PageTitle>
            <ContributionForm type={type} />
          </Main>
        );
      })}
    </Suspense>
  );
}
