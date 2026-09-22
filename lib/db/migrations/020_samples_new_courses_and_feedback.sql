-- 020 · Samples for the panel: two newly published courses, and feedback
--       on the field notes (DEMO DATA)
--
-- 1. Two courses published "just now" — one yesterday, one two days ago,
--    counted from when you run this — so the NEW sticker shows on the
--    admin's catalog and on the customer's Learning Hub. The sticker goes
--    by itself a week after each one's publish date; nothing needs to be
--    cleared. Each has three lessons, so its page isn't empty.
--
-- 2. Readers' comments on four of the field notes, so the admin's
--    Newsletter page shows feedback under the posts.
--
-- Safe to run again: the samples are replaced, and their publish dates
-- move forward with the run. To remove them all:
--
--   delete from public.courses where id like 'sample-%';
--   delete from public.newsletter_comments where id like 'cmt-sample-%';
--
-- (Lessons and sections go with their course — the foreign keys cascade.)

delete from public.courses where id like 'sample-%';
delete from public.newsletter_comments where id like 'cmt-sample-%';

-- ─── 1. Courses ──────────────────────────────────────────────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, published_at, created_by, created_at)
values
  ('sample-leading-through-change',
   'Leading Through Change',
   'A steady way to take a team through a reorg, a new boss, or a new strategy.',
   'Change & Culture', 'free', 'Beginner', '1h 40m', 3, null,
   'Coach Tina Sioson', 'from-maroon-800 via-maroon-700 to-cocoa-700', '[]'::jsonb,
   true, now() - interval '1 day', 'Coach Tina Sioson', now() - interval '3 days'),
  ('sample-coaching-conversation-toolkit',
   'The Coaching Conversation Toolkit',
   'Five conversations every manager has to be able to hold — and how to open each one.',
   'Coaching', 'premium', 'Intermediate', '2h 15m', 3, 1499,
   'Coach Tina Sioson', 'from-maroon-800 via-maroon-700 to-cocoa-700', '[]'::jsonb,
   true, now() - interval '2 days', 'Coach Tina Sioson', now() - interval '4 days');

insert into public.course_lessons (id, course_id, title, sequence) values
  ('sample-ltc-l1', 'sample-leading-through-change', 'What change does to a team', 1),
  ('sample-ltc-l2', 'sample-leading-through-change', 'Saying what you know, and what you don''t', 2),
  ('sample-ltc-l3', 'sample-leading-through-change', 'The first 30 days after the announcement', 3),
  ('sample-cct-l1', 'sample-coaching-conversation-toolkit', 'Opening a conversation that matters', 1),
  ('sample-cct-l2', 'sample-coaching-conversation-toolkit', 'Feedback without the sandwich', 2),
  ('sample-cct-l3', 'sample-coaching-conversation-toolkit', 'The career conversation', 3);

insert into public.course_sections (id, lesson_id, title, type, body, sequence) values
  ('sample-ltc-s1', 'sample-ltc-l1', 'Reading the room', 'description',
   'People stop asking questions long before they stop worrying. This lesson is about noticing the quiet.', 1),
  ('sample-ltc-s2', 'sample-ltc-l2', 'The honest update', 'description',
   'A short script for sharing news when you only have half of it.', 1),
  ('sample-ltc-s3', 'sample-ltc-l3', 'A 30-day plan', 'description',
   'Week by week: what to say, who to check in with, and what to stop doing.', 1),
  ('sample-cct-s1', 'sample-cct-l1', 'The first sentence', 'description',
   'How to start so the other person leans in instead of bracing.', 1),
  ('sample-cct-s2', 'sample-cct-l2', 'Situation, behaviour, impact, ask', 'description',
   'The four-part script, and how to practise it until it sounds like you.', 1),
  ('sample-cct-s3', 'sample-cct-l3', 'Where do you want to be?', 'description',
   'Questions that open a career conversation without promising a promotion.', 1);

-- ─── 2. Feedback on the field notes ──────────────────────────────────────
insert into public.newsletter_comments (id, post_slug, author_name, author_email, body, created_at) values
  ('cmt-sample-01', 'the-quiet-collapse-of-engagement', 'Maria Santos', 'maria.santos@example.com',
   'The part about polite withdrawal hit home. We saw it in our exit interviews first — this would have caught it months earlier.',
   now() - interval '5 days'),
  ('cmt-sample-02', 'the-quiet-collapse-of-engagement', 'Paolo Reyes', 'paolo.reyes@example.com',
   'Sharing this with our team leads before our next one-on-ones. Thank you, Coach!',
   now() - interval '4 days'),
  ('cmt-sample-03', 'the-quiet-collapse-of-engagement', 'Andrea Lim', 'andrea.lim@example.com',
   'Would love a follow-up on what to do once you notice it. The checklist at the end was a great start.',
   now() - interval '2 days'),
  ('cmt-sample-04', 'feedback-isnt-a-sandwich', 'Jerome Cruz', 'jerome.cruz@example.com',
   'Tried the four-part script in a review this week. Shorter, clearer, and nobody got defensive.',
   now() - interval '6 days'),
  ('cmt-sample-05', 'feedback-isnt-a-sandwich', 'Bea Villanueva', 'bea.villanueva@example.com',
   'I was taught the sandwich in my first management training. This makes so much more sense.',
   now() - interval '3 days'),
  ('cmt-sample-06', 'the-org-design-question-we-keep-asking', 'Carlo Mendoza', 'carlo.mendoza@example.com',
   'We asked this question before our restructuring and it saved us from moving boxes for the sake of it.',
   now() - interval '7 days'),
  ('cmt-sample-07', 'rest-isnt-a-reward', 'Joanna Dela Rosa', 'joanna.delarosa@example.com',
   'Needed this reminder this week. Printing the 90-minute rule for my desk.',
   now() - interval '1 day');
