import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { PipelineBoard } from "./PipelineBoard";

export const metadata: Metadata = { title: "Pipeline" };

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Step 4 · Track"
        title="Pipeline"
        subtitle="Who you contacted and what happened next. Follow-ups come due on day 7, 14 and 21 and stop once someone replies."
      />
      <PipelineBoard />
    </>
  );
}
