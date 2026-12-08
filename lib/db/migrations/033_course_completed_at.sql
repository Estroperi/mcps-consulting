-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║ 033 · When a course was finished                                     ║
-- ║                                                                      ║
-- ║ Sya, 8 December 2026: the e-certificate shows the date AND time the  ║
-- ║ course was completed. enrollments only kept when it was started.     ║
-- ║                                                                      ║
-- ║  • completed_at is set when the last lesson is ticked done, and      ║
-- ║    cleared if a lesson is unticked again.                            ║
-- ║  • Courses already finished before this ran get the time it ran      ║
-- ║    (the real finishing time was never recorded).                     ║
-- ║                                                                      ║
-- ║ Safe to run more than once. Changes no other value.                  ║
-- ╚══════════════════════════════════════════════════════════════════════╝

alter table public.enrollments
  add column if not exists completed_at timestamptz;

update public.enrollments
   set completed_at = now()
 where progress >= 100
   and completed_at is null;
