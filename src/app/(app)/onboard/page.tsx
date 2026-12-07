import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { OnboardFlow } from "./OnboardFlow";

export const metadata: Metadata = { title: "Add your background" };

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Step 1 · Background" title="Add your background" subtitle="Upload your CV and answer a few questions. You'll see every fact CareerTwin extracts, and you can edit them." />
      {/* ?sample=1 is request data, so the flow streams in behind a fallback. */}
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-xl bg-zinc-200/50" />}>
        <OnboardFlow />
      </Suspense>
    </>
  );
}
