import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { OnboardFlow } from "./OnboardFlow";

export const metadata: Metadata = { title: "Add your background" };

export default function Page() {
  return (
    <>
      <PageHeader title="Add your background" subtitle="Upload your CV and answer a few questions. You'll see every fact CareerTwin extracts, and you can edit them." />
      <OnboardFlow />
    </>
  );
}
