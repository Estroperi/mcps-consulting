import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

// Who is signed in decides where this goes, so it is read per request.
export const dynamic = "force-dynamic";

/**
 * The Learning Hub moved into My profile (the client's list of 7 October
 * 2026): it left the site's top navigation, and a customer finds their
 * courses under My profile → Learning Hub. This address is kept so old
 * links and bookmarks still arrive there — through the sign-in when
 * nobody is signed in. A course's own page stays at /learning-hub/[id].
 */
export default async function LearningHubPage() {
  const user = await getCurrentUser();
  redirect(user ? "/dashboard/courses" : "/login?next=/dashboard/courses");
}
