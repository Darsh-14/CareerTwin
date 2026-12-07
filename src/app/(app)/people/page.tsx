import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { PeopleTable } from "./PeopleTable";

export const metadata: Metadata = { title: "Founders ranked for you" };

export default function Page() {
  return (
    <>
      <PageHeader
        eyebrow="Step 2 · Find people"
        title="Founders ranked for you"
        subtitle="Founders of Indian startups I'd want to work at, ranked by shared background and how well each startup fits you. Click a founder to see why."
      />
      <PeopleTable />
    </>
  );
}
