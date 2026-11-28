"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { initialsOf } from "@/lib/accounts";
import { IconSearch, IconPlus } from "@/components/icons/Icon";
import { AccountDialog, type RoleId } from "@/components/admin/AccountDialog";
import { cn } from "@/lib/utils";

export type AccountRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  country: string | null;
  /** "Customer", "Consultant", "Accountant". */
  role: string;
  roleId: RoleId;
  /** What the Edit form starts from. */
  firstName: string;
  lastName: string;
  status: "active" | "deactivated" | "blocked" | "deleted";
  joined: string;
  lastSignIn: string | null;
  deactivated: string | null;
  deleted: string | null;
};

type Tab = "customers" | "staff" | "deleted";

/**
 * The three lists of Manage User Accounts and a search across them. Since
 * the client's list of 10 October 2026: Add account makes an accountant;
 * a staff row has Edit only, and Deactivate / Activate lives at the foot
 * of that form (it read Block / Unblock until 11 October 2026). The staff
 * list shows every account with its status — Active or Deactivated.
 * Customers aren't edited, but since the team's paper of 13 October 2026
 * the consultant can force-block one, and unblock them, from the row.
 */
export function AccountsBoard({
  initialTab,
  customers,
  staff,
  deleted,
  selfId,
}: {
  initialTab: Tab;
  customers: AccountRow[];
  staff: AccountRow[];
  deleted: AccountRow[];
  selfId: string;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/admin/accounts";
  const [tab, setTab] = React.useState<Tab>(initialTab);
  const [query, setQuery] = React.useState("");
  const [dialog, setDialog] = React.useState<{ mode: "add" } | { mode: "edit"; row: AccountRow } | null>(null);
  const [blocking, setBlocking] = React.useState<AccountRow | null>(null);
  const closeDialog = React.useCallback(() => setDialog(null), []);
  const refresh = React.useCallback(() => router.refresh(), [router]);
  const edit = (row: AccountRow) => setDialog({ mode: "edit", row });

  const lists: Record<Tab, AccountRow[]> = { customers, staff, deleted };
  const q = query.trim().toLowerCase();
  const rows = lists[tab].filter(
    (r) =>
      !q ||
      [r.name, r.email, r.company ?? "", r.country ?? "", r.role].some((v) => v.toLowerCase().includes(q)),
  );

  function choose(next: Tab) {
    setTab(next);
    // Kept in the address, so the bell's link and a reload open the same list.
    router.replace(next === "customers" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "customers", label: "Customers", count: customers.length },
    { id: "staff", label: "Staff", count: staff.length },
    { id: "deleted", label: "Deleted accounts", count: deleted.length },
  ];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Account lists" className="flex gap-1.5 overflow-x-auto rounded-3xl border border-cocoa-700/10 bg-bone-50 p-1.5 shadow-soft">
          {tabs.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => choose(t.id)}
                className={cn(
                  "relative isolate inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium transition-colors",
                  active ? "text-cream-50" : "text-ink-900 hover:bg-bone-100 hover:text-maroon-800",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="accounts-tab"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-r from-maroon-800 to-maroon-700"
                  />
                ) : null}
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[0.7rem] font-bold tabular-nums",
                    active ? "bg-cream-50/20 text-cream-50" : "bg-bone-100 text-ink-400",
                  )}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <label className="relative block min-w-0 flex-1 sm:w-72 sm:flex-none">
          <span className="sr-only">Search accounts</span>
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, company"
            className="w-full rounded-full border border-cocoa-700/15 bg-white py-2.5 pl-10 pr-4 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setDialog({ mode: "add" });
            // A new account is an accountant, so it lands on Staff.
            if (tab !== "staff") choose("staff");
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-maroon-700"
        >
          <IconPlus className="h-4 w-4" /> Add account
        </button>
        </div>
      </div>

      <AccountDialog
        open={dialog !== null}
        mode={dialog?.mode ?? "add"}
        account={dialog?.mode === "edit" ? dialog.row : null}
        isSelf={dialog?.mode === "edit" && dialog.row.id === selfId}
        onClose={closeDialog}
        onSaved={refresh}
      />

      <div role="tabpanel" className="overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 shadow-soft">
        <HeaderRow tab={tab} />
        {rows.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-ink-400">
            {q
              ? "No account matches that search."
              : tab === "deleted"
                ? "No customer has deleted their account."
                : tab === "staff"
                  ? "No staff accounts."
                  : "No customer accounts yet."}
          </p>
        ) : (
          <ul className="divide-y divide-cocoa-700/8">
            {rows.map((r) => (
              <li key={r.id}>
                {tab === "staff" ? (
                  <StaffRow row={r} self={r.id === selfId} onEdit={() => edit(r)} />
                ) : (
                  <PersonRow row={r} tab={tab} onBlock={() => setBlocking(r)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <AnimatePresence>
        {blocking ? (
          <ConfirmBlock
            key={blocking.id}
            row={blocking}
            onCancel={() => setBlocking(null)}
            onDone={() => {
              setBlocking(null);
              refresh();
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const GRID: Record<Tab, string> = {
  customers: "sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.7fr)_6.5rem_6.5rem_6rem_5.5rem]",
  deleted: "sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_7rem_7rem]",
  staff: "sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_7.5rem_6rem]",
};

function HeaderRow({ tab }: { tab: Tab }) {
  const cols =
    tab === "staff"
      ? ["Name", "Company", "Role", "Status", ""]
      : tab === "deleted"
        ? ["Name", "Company", "Country", "Joined", "Deleted"]
        : ["Name", "Company", "Country", "Joined", "Last sign-in", "Status", ""];
  return (
    <div
      className={cn(
        "hidden gap-4 border-b border-cocoa-700/10 bg-bone-100/60 px-5 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400 sm:grid",
        GRID[tab],
      )}
    >
      {cols.map((c, i) => (
        <span key={i} className={i === cols.length - 1 && tab !== "deleted" ? "text-right" : undefined}>
          {c}
        </span>
      ))}
    </div>
  );
}

function Who({ row, faded }: { row: AccountRow; faded?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-xs",
          faded ? "bg-bone-100 text-ink-400" : "bg-maroon-100 text-maroon-800",
        )}
      >
        {initialsOf(row.name)}
      </span>
      <div className="min-w-0">
        <p className={cn("truncate text-sm font-medium", faded ? "text-ink-400" : "text-ink-900")}>{row.name}</p>
        <p className="truncate text-xs text-ink-400">{row.email}</p>
      </div>
    </div>
  );
}

function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${name}`}
      className="rounded-full border border-cocoa-700/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-900 transition hover:border-maroon-700/40 hover:text-maroon-800"
    >
      Edit
    </button>
  );
}

/**
 * A customer, live or deleted. A live one has Block / Unblock (the team's
 * paper, 13 October 2026); a deleted one is read-only. On a phone the
 * columns become labelled lines.
 */
function PersonRow({ row, tab, onBlock }: { row: AccountRow; tab: Tab; onBlock: () => void }) {
  const last = tab === "deleted" ? row.deleted ?? "—" : row.lastSignIn ?? "—";
  const blocked = row.status === "blocked";
  return (
    <div className="px-5 py-4">
      <div className={cn("grid gap-2 sm:items-center sm:gap-4", GRID[tab])}>
        <Who row={row} faded={tab === "deleted" || blocked} />
        <Cell label="Company">{row.company ?? "—"}</Cell>
        <Cell label="Country">{row.country ?? "—"}</Cell>
        <Cell label="Joined">{row.joined}</Cell>
        <Cell label={tab === "deleted" ? "Deleted" : "Last sign-in"}>
          {tab === "deleted" ? <span className="font-medium text-maroon-800">{last}</span> : last}
        </Cell>
        {tab === "customers" ? (
          <>
            <Cell label="Status">
              <StatusPill on={!blocked} off="Blocked" />
            </Cell>
            <div className="flex sm:justify-end">
              <button
                type="button"
                onClick={onBlock}
                aria-label={`${blocked ? "Unblock" : "Block"} ${row.name}`}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                  blocked
                    ? "border-emerald-700/30 bg-white text-emerald-800 hover:border-emerald-700/60"
                    : "border-cocoa-700/20 bg-white text-ink-900 hover:border-maroon-700/40 hover:text-maroon-800",
                )}
              >
                {blocked ? "Unblock" : "Block"}
              </button>
            </div>
          </>
        ) : null}
      </div>
      {blocked && row.deactivated ? <p className="mt-1 text-xs text-ink-400">Blocked {row.deactivated}</p> : null}
    </div>
  );
}

function StatusPill({ on, off }: { on: boolean; off: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        on ? "bg-emerald-50 text-emerald-800" : "bg-cocoa-900 text-cream-50",
      )}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", on ? "bg-emerald-600" : "bg-cream-50")} />
      {on ? "Active" : off}
    </span>
  );
}

/**
 * "Block this customer?" — the consultant confirms before a customer is
 * shut out, and again before they are let back in.
 */
function ConfirmBlock({ row, onCancel, onDone }: { row: AccountRow; onCancel: () => void; onDone: () => void }) {
  const blocked = row.status === "blocked";
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${encodeURIComponent(row.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocked: !blocked }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "That didn't work. Try again.");
        setBusy(false);
        return;
      }
      onDone();
    } catch {
      setError("Network error.");
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-cocoa-900/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label={blocked ? "Unblock customer" : "Block customer"}
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        className="w-full max-w-sm rounded-2xl bg-cream-50 p-5 shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h3 className="font-display text-lg text-ink-900">
          {blocked ? "Unblock this customer?" : "Block this customer?"}
        </h3>
        <p className="mt-1.5 text-sm text-ink-700">
          {blocked ? (
            <>
              <span className="font-semibold">{row.name}</span> ({row.email}) can sign in again with the same email
              and password.
            </>
          ) : (
            <>
              <span className="font-semibold">{row.name}</span> ({row.email}) won&apos;t be able to sign in until you
              unblock the account. Their bookings, projects and courses stay as they are.
            </>
          )}
        </p>
        {error ? <p className="mt-2 text-sm font-medium text-maroon-800">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="rounded-full bg-maroon-800 px-4 py-2 text-sm font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-50"
          >
            {busy ? "Saving…" : blocked ? "Unblock" : "Block"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="flex min-w-0 gap-2 text-sm text-ink-900 sm:block">
      <span className="w-24 shrink-0 text-xs text-ink-400 sm:hidden">{label}</span>
      <span className="min-w-0 truncate">{children}</span>
    </p>
  );
}

/** A staff account: Edit opens the form, where Deactivate / Activate lives. */
function StaffRow({
  row,
  self,
  onEdit,
}: {
  row: AccountRow;
  self: boolean;
  onEdit: () => void;
}) {
  const active = row.status === "active";
  return (
    <div className="px-5 py-4">
      <div className={cn("grid gap-2 sm:items-center sm:gap-4", GRID.staff)}>
        <Who row={row} faded={!active} />
        <Cell label="Company">{row.company ?? "—"}</Cell>
        <Cell label="Role">{row.role}</Cell>
        <Cell label="Status">
          <StatusPill on={active} off="Deactivated" />
        </Cell>
        {/* "You" before Edit, so every row's Edit lines up on the right
            (client, 11 October 2026). */}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {self ? <span className="text-xs text-ink-400">You</span> : null}
          <EditButton name={row.name} onClick={onEdit} />
        </div>
      </div>
      {!active && row.deactivated ? (
        <p className="mt-1 text-xs text-ink-400">Deactivated {row.deactivated}</p>
      ) : null}
    </div>
  );
}
