import { redirect } from "next/navigation";

/**
 * Finance can no longer open an engagement.
 *
 * Kept as a redirect rather than deleted: the link was in the console
 * until recently and is probably bookmarked. A 404 would read as the
 * page being broken, when the truth is that the capability moved.
 */
export default function FinanceNewProjectLeadPage() {
  redirect("/finance/project-leads");
}
