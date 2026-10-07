import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { Accounts, type Account } from "@/lib/db/store";
import { formatManila } from "@/lib/time/manila";
import { Reveal } from "@/components/ui/Reveal";
import { AccountsBoard, type AccountRow } from "@/components/admin/AccountsBoard";

export const metadata: Metadata = { title: "Manage user accounts" };
export const dynamic = "force-dynamic";

const ROLE_WORD: Record<Account["role"], string> = {
  client: "Customer",
  admin: "Admin",
  employee: "Employee",
  accountant: "Accountant",
};

const day = (iso: string | null) =>
  iso && iso > "2000" ? formatManila(iso, { month: "short", day: "numeric", year: "numeric" }) : "—";

/** What the Edit form starts from. Older accounts only have one full name. */
function nameParts(a: Account): { firstName: string; lastName: string } {
  if (a.first_name || a.last_name) return { firstName: a.first_name ?? "", lastName: a.last_name ?? "" };
  const words = a.name.trim().split(/\s+/);
  return words.length > 1
    ? { firstName: words.slice(0, -1).join(" "), lastName: words[words.length - 1] }
    : { firstName: words[0] ?? "", lastName: "" };
}

function toRow(a: Account): AccountRow {
  return {
    id: a.id,
    name: a.name,
    email: a.email,
    company: a.organization,
    country: a.country,
    role: ROLE_WORD[a.role],
    roleId: a.role,
    ...nameParts(a),
    status: a.status,
    joined: day(a.created_at),
    lastSignIn: a.last_sign_in_at ? day(a.last_sign_in_at) : null,
    deactivated: a.deactivated_at ? day(a.deactivated_at) : null,
    deleted: a.deleted_at ? day(a.deleted_at) : null,
  };
}

/**
 * Manage User Accounts — opened from the admin's profile menu (the
 * client's list of 7 October 2026). Customers and staff are listed apart:
 *
 *   Customers         every active customer account
 *   Staff             every worker account; the admin can deactivate one
 *                     (and switch it back on), never their own
 *
 * The admin can also add an account and edit one (the request of
 * 8 October 2026): name, email, role, country, company, and a temporary
 * password the person changes in their own Manage profile.
 *   Deleted accounts  customers who deleted their own account — the bell
 *                     tells the admin when one does
 */
export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const [user, accounts] = await Promise.all([getCurrentUser(), Accounts.list()]);

  const customers = accounts.filter((a) => a.role === "client" && a.status !== "deleted").map(toRow);
  const staff = accounts.filter((a) => a.role !== "client" && a.status !== "deleted").map(toRow);
  const deleted = accounts
    .filter((a) => a.status === "deleted")
    .sort((x, y) => (y.deleted_at ?? "").localeCompare(x.deleted_at ?? ""))
    .map(toRow);

  const tab = searchParams.tab === "staff" || searchParams.tab === "deleted" ? searchParams.tab : "customers";

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">who can sign in,</p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">Manage user accounts.</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            Customer accounts and staff accounts, listed apart. Add or edit an account, or deactivate a
            staff account to stop it signing in; a customer who deletes their account moves to Deleted
            accounts.
          </p>
        </header>
      </Reveal>

      <AccountsBoard
        initialTab={tab}
        customers={customers}
        staff={staff}
        deleted={deleted}
        selfId={user?.id ?? ""}
      />
    </>
  );
}
