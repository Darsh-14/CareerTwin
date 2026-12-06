import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Add your background" subtitle="Upload your CV and answer a few questions. We extract the facts we'll use." />
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-400">
        Coming in step 2.
      </div>
    </>
  );
}
