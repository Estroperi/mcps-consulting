import { NextResponse } from "next/server";
import { Bookings } from "@/lib/db/store";

/**
 * GET /api/schedule/availability?date=YYYY-MM-DD
 * Returns the list of "HH:MM" slots already booked on that local day.
 * The client uses this to gray out taken times in the picker.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const dateStr = url.searchParams.get("date");
  if (!dateStr) {
    return NextResponse.json({ ok: false, error: "date is required" }, { status: 400 });
  }

  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  const taken = await Bookings.takenSlotsOn(date);
  return NextResponse.json({ ok: true, taken });
}
