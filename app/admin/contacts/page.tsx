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
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            who&rsquo;s reaching out,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Contact <span className="accent-ital gradient-text">inquiries</span>.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {list.length} message{list.length === 1 ? "" : "s"} from the contact
            form. Click an inquiry to expand the sender&rsquo;s details, then
            reply through Gmail in one click.
          </p>
        </header>
      </Reveal>

      <InquiriesList inquiries={list} />
    </>
  );
}
