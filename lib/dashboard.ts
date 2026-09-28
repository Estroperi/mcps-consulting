import "server-only";
import {
  Bookings,
  Invoices,
  Payments,
  type Booking,
  type Invoice,
  type Payment,
} from "@/lib/db/store";
import type { CurrentUser } from "@/lib/auth";
import { hasLapsed } from "@/lib/schedule/preferred";
import {
  invoiceBalance,
  paymentsByInvoice,
  receiptNumbers,
} from "@/lib/finance";

/**
 * Everything "track your progress" is built from, loaded once.
 *
 * The overview, the appointment calendar and the billing page all read
 * the same three lists, so they can't disagree with each other — the
 * count on a tab and the rows on the page it links to come from one
 * fetch, not three.
 */
export type CustomerContext = {
  bookings: Booking[];
  invoices: Invoice[];
  payments: Payment[];
  /** Requests still waiting on a decision. */
  pendingAppointments: number;
  /** Invoices carrying a balance. */
  openInvoices: number;
  /** Money still owed across every invoice. */
  outstanding: number;
  /**
   * Receipt number per payment id. Derived from the *whole* ledger, not
   * just this customer's slice — otherwise the number on the customer's
   * copy wouldn't match the one finance issued for the same payment.
   */
  receiptNos: Map<string, string>;
};

export async function getCustomerContext(
  user: Pick<CurrentUser, "id" | "email">,
): Promise<CustomerContext> {
  const [bookings, invoices, payments, allPayments] = await Promise.all([
    Bookings.listForCustomer(user.id, user.email),
    Invoices.listForCustomer(user.email),
    Payments.listForCustomer(user.id, user.email),
    Payments.listAll(),
  ]);

  const ledger = paymentsByInvoice(payments);
  let openInvoices = 0;
  let outstanding = 0;

  for (const inv of invoices) {
    if (inv.status === "void") continue;
    const bal = invoiceBalance(inv, ledger.get(inv.id) ?? []);
    if (bal.balance > 0) {
      openInvoices++;
      outstanding += bal.balance;
    }
  }

  return {
    bookings,
    invoices,
    payments,
    // An expired request — its date went by unanswered — isn't waiting on anyone.
    pendingAppointments: bookings.filter((b) => b.status === "pending" && !hasLapsed(b)).length,
    openInvoices,
    outstanding,
    receiptNos: receiptNumbers(allPayments),
  };
}

/** Future-dated requests that haven't been declined or called off. */
export function upcomingBookings(bookings: Booking[]): Booking[] {
  const now = Date.now();
  return bookings
    .filter((b) => new Date(b.scheduled_at).getTime() >= now)
    .filter((b) => b.status !== "cancelled" && b.status !== "rejected")
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    );
}

/** Everything already in the past, plus anything closed out early. */
export function pastBookings(bookings: Booking[]): Booking[] {
  const now = Date.now();
  return bookings
    .filter(
      (b) =>
        new Date(b.scheduled_at).getTime() < now ||
        b.status === "completed" ||
        b.status === "cancelled" ||
        b.status === "rejected",
    )
    .sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    );
}
