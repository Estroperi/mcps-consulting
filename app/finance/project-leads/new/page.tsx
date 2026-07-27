import type { Metadata } from "next";
import { NewLeadForm } from "@/components/leads/NewLeadForm";

export const metadata: Metadata = { title: "Finance · New Project Lead" };

export default function NewFinanceProjectLeadPage() {
  return <NewLeadForm basePath="/finance/project-leads" />;
}
