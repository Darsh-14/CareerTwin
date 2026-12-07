import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { DraftsWorkspace } from "./DraftsWorkspace";

export const metadata: Metadata = { title: "Review & send" };

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Step 3 · Review & send"
        title="Review & send"
        subtitle="Short emails built only from what you and each founder share. Edit freely. In test mode, sends go to your own inbox, never to founders."
      />
      {/* useSearchParams (?f=founder) is request data, so the workspace streams in behind a fallback. */}
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-2xl bg-zinc-100" />}>
        <DraftsWorkspace />
      </Suspense>
    </>
  );
}
