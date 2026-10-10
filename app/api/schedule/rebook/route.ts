import { NextResponse } from "next/server";
import { Bookings } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { hasLapsed, notesWithoutPreferred } from "@/lib/schedule/preferred";
import { splitTopic, topicList } from "@/lib/schedule/topics";

export const dynamic = "force-dynamic";

/**
 * The details of a request that didn't go ahead, for booking it again.
 *
 * The client asked (9 October 2026) that a customer whose request was
 * rejected can book again without retyping anything: the rejection links
 * to the calendar, the form comes back filled in, and only a new date and
 * times are left to pick. Only the customer's own request is handed back,
 * and only one that was rejected or expired — anything else is still live
 * and has nothing to rebook.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Please log in." }, { status: 401 });
  }

  const id = new URL(req.url).searchParams.get("id") ?? "";
  const booking = id ? await Bookings.byId(id) : null;
  const mine =
    booking &&
    (booking.user_id === user.id ||
      booking.email.toLowerCase() === user.email.toLowerCase());
  if (!booking || !mine) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const lapsed = hasLapsed(booking);
  if (booking.status !== "rejected" && !lapsed) {
    return NextResponse.json({ ok: false, error: "not_rebookable" }, { status: 409 });
  }

  const { topic, rest } = splitTopic(notesWithoutPreferred(booking.notes));
  const cut = booking.name.trim().lastIndexOf(" ");
  return NextResponse.json({
    ok: true,
    rebook: {
      id: booking.id,
      first_name: cut === -1 ? booking.name.trim() : booking.name.trim().slice(0, cut),
      last_name: cut === -1 ? "" : booking.name.trim().slice(cut + 1),
      org: booking.organization ?? "",
      topic,
      // Every topic picked last time, and the notes — only the date and
      // times are picked again (client, 11 October 2026).
      topics: topicList(topic),
      notes: rest,
      was: booking.scheduled_at,
      status: lapsed ? "expired" : "rejected",
      reason: booking.status === "rejected" ? booking.rejection_reason ?? null : null,
    },
  });
}
