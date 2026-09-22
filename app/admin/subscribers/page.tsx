import { redirect } from "next/navigation";

/**
 * Subscribers moved onto the Newsletter page — they are the newsletter's
 * audience, and the client asked for Subscribers in the console to be
 * replaced by Newsletter. Kept as a redirect so old links still land.
 */
export default function AdminSubscribersPage() {
  redirect("/admin/newsletter#subscribers");
}
