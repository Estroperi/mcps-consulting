import type { Metadata } from "next";
import { ContactRequests } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { InquiriesList } from "@/components/admin/InquiriesList";

export const metadata: Metadata = { title: "Consultant · Inquiries" };
export const dynamic = "force-dynamic";

export default async function AdminContactsPage() {
  const list = await ContactRequests.list();

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Contact <span className="accent-ital gradient-text">inquiries</span>.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {list.length} message{list.length === 1 ? "" : "s"}
          </p>
        </header>
      </Reveal>

      <InquiriesList inquiries={list} />
    </>
  );
}
