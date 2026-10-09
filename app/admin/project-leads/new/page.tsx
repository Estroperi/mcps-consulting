import { NewLeadForm, type CustomerOption } from "@/components/leads/NewLeadForm";
import { Accounts } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default async function NewProjectLeadPage() {
  // Every registered customer, for the searchable customer list. Staff
  // and closed accounts aren't anyone's client.
  const customers: CustomerOption[] = (await Accounts.list())
    .filter((a) => a.role === "client" && a.status === "active")
    .map((a) => ({
      id: a.id,
      name: a.name || a.email,
      email: a.email,
      organization: a.organization,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return <NewLeadForm basePath="/admin/project-leads" customers={customers} />;
}
