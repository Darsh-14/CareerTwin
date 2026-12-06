import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Pipeline" subtitle="Who you contacted and what happened next." />
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-400">
        Coming in step 6.
      </div>
    </>
  );
}
