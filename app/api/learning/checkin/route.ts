import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { ProjectLeads, SessionCheckins } from "@/lib/db/store";
import { courseAccessFor } from "@/lib/learning/access";

/**
 * POST /api/learning/checkin — an attendee typing the code the admin
 * showed at a session (client, 10 October 2026). A right code opens the
 * course used that day and records their attendance for the session.
 *
 * The code has to belong to a held session of a project this person is
 * on; when a course is named, the session has to be for that course (or
 * for all of the project's courses).
 */
const Body = z.object({
  code: z.string().trim().min(4).max(20),
  /** The course they were trying to open, when there was one. */
  courseId: z.string().min(1).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Please log in." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Type the code you were given." }, { status: 400 });
  }
  const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const courseId = parsed.data.courseId;

  const access = await courseAccessFor(user.email);
  if (courseId && !access.courseIds.has(courseId)) {
    return NextResponse.json({ ok: false, error: "That course isn't shared with you." }, { status: 403 });
  }

  const mine = new Set(access.projects.map((p) => p.id));
  const leads = (await ProjectLeads.list()).filter((l) => mine.has(l.id));
  const hits = leads.flatMap((l) =>
    l.meetings
      .filter((m) => m.attendance === "present" && m.accessCode === code)
      .map((m) => ({ lead: l, meeting: m })),
  );
  if (hits.length === 0) {
    return NextResponse.json(
      { ok: false, error: "That code doesn't match a session of your project. Check it and try again." },
      { status: 400 },
    );
  }

  // When they opened a particular course, the code has to be for it.
  const hit = courseId
    ? hits.find((h) => h.meeting.courseId === courseId || !h.meeting.courseId)
    : hits[0];
  if (!hit) {
    return NextResponse.json(
      { ok: false, error: "That code is for a different course." },
      { status: 400 },
    );
  }

  const result = await SessionCheckins.add({
    leadId: hit.lead.id,
    meetingId: hit.meeting.id,
    courseId: hit.meeting.courseId ?? null,
    userId: user.id,
    email: user.email,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: "Course codes start working once migration 030 has run." },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: true,
    // The course to go to: the one they asked for, or the session's own.
    courseId: courseId ?? hit.meeting.courseId ?? null,
    alreadyCheckedIn: !result.created,
  });
}
