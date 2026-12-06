import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";

async function FounderId({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageHeader title="Founder profile" subtitle={id} />;
}

export default function FounderPage({ params }: PageProps<"/people/[id]">) {
  return (
    <>
      <Suspense fallback={<div className="h-10 w-48 animate-pulse rounded bg-zinc-200" />}>
        <FounderId params={params} />
      </Suspense>
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-400">
        Coming in step 4.
      </div>
    </>
  );
}
