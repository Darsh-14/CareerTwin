import { PageHeader } from "@/components/PageHeader";
import { PipelineBoard } from "./PipelineBoard";

export default function Page() {
  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Who you contacted and what happened next. Follow-ups come due on day 7, 14 and 21 and stop once someone replies."
      />
      <PipelineBoard />
    </>
  );
}
