-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  MCPS — Learning Hub course drafts (10 November 2026)                ║
-- ║                                                                      ║
-- ║  Six course DRAFTS for Coach Tina to review in the Consultant        ║
-- ║  console (Courses), each with five lessons, teaching text and a      ║
-- ║  check-in question. Drafts are not shown to customers until they     ║
-- ║  are published from the console.                                     ║
-- ║                                                                      ║
-- ║  Run in Supabase → SQL Editor → New query → paste → Run.             ║
-- ║  One transaction. Safe to run twice: anything already there is       ║
-- ║  left alone. Deletes nothing.                                        ║
-- ╚══════════════════════════════════════════════════════════════════════╝

begin;

-- ─── Leading Teams Across Generations (synchronous) ──────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('leading-teams-across-generations', 'Leading Teams Across Generations',
   'Lead a team where Gen Z, millennials and Gen X work side by side, without leading to a stereotype.',
   'Leadership', 'free', 'Intermediate', '1h 30m', 5, null,
   'Coach Tina Sioson', 'from-maroon-800 via-maroon-700 to-gold-500', '["See what each person needs from work, not what their generation is said to want","Run simple agile habits that keep a mixed team aligned","Coach early-career team members toward ownership"]'::jsonb,
   false, 'Coach Tina Sioson', 'sync', now() - interval '5 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-leading-teams-across-generations-1', 'leading-teams-across-generations', 'What Each Generation Brings to Work', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-1-1', 'les-leading-teams-across-generations-1', 'Start with the person, not the label', 'description',
  'Generational labels describe trends across millions of people. They help you notice patterns, and they mislead you when you use them to judge one person.

In this lesson we look at what shaped the expectations of the people on your team: the technology they started their careers with, the economy they entered, and the kind of boss they first had. Those experiences show up in how people ask for feedback, structure and flexibility.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-1-2', 'les-leading-teams-across-generations-1', 'Reflection', 'description',
  'List the members of your team. Beside each name, write one thing you know they need from work to do their best, and one thing you have assumed about them because of their age. Keep the list. You will come back to it in Lesson 4.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-leading-teams-across-generations-2', 'leading-teams-across-generations', 'Agile Leadership Habits for Mixed Teams', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-2-1', 'les-leading-teams-across-generations-2', 'Short cycles, visible work', 'description',
  'Agile habits suit mixed-age teams because they replace assumptions with routines everyone can see: a short check-in, work that is visible on a shared board, and a regular look back at what helped and what got in the way.

The leader''s job is to protect those routines and to make it safe to say "I''m stuck."', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-2-2', 'les-leading-teams-across-generations-2', 'Try this week', 'description',
  'Hold a 15-minute check-in three times this week. Each person answers three questions: What did I finish? What am I working on next? What is in my way? Write down every blocker and clear at least one before the next check-in.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-leading-teams-across-generations-3', 'leading-teams-across-generations', 'Setting Shared Norms', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-3-1', 'les-leading-teams-across-generations-3', 'Write down the unwritten rules', 'description',
  'Most friction in mixed teams comes from rules nobody agreed on: how fast to reply to a message, when working from home is fine, whether cameras stay on, how decisions get made. Agree on these together and write them down. A rule the team wrote is one the team will keep.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-3-2', 'les-leading-teams-across-generations-3', 'Team charter', 'description',
  'As a team, agree on five lines:
1. How we communicate, and how fast we reply.
2. How we make decisions.
3. How we give each other feedback.
4. How we handle disagreement.
5. What we do when someone misses a commitment.
Review the charter after one month.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-leading-teams-across-generations-4', 'leading-teams-across-generations', 'Coaching Early-Career Team Members', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-4-1', 'les-leading-teams-across-generations-4', 'From instruction to ownership', 'description',
  'Early-career team members often want frequent feedback and a clear view of how their work connects to the bigger picture. Give them both, then step back. Ask before you tell: "What do you think the next step is?" Each time they answer well, hand them a little more of the decision.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-4-2', 'les-leading-teams-across-generations-4', 'Revisit your list', 'description',
  'Go back to the list from Lesson 1. Cross out every assumption you could not confirm by talking to the person. For each team member, write down one conversation you will have with them in the next two weeks.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-leading-teams-across-generations-5', 'leading-teams-across-generations', 'Session Check-in', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-leading-teams-across-generations-5-1', 'les-leading-teams-across-generations-5', 'Check your understanding', 'multiplechoice',
  'A new 23-year-old team member asks for feedback after almost every task. What is the best first response?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-leading-teams-across-generations-5-1-1', 'sec-leading-teams-across-generations-5-1', 'Tell them they need to be more independent', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-leading-teams-across-generations-5-1-2', 'sec-leading-teams-across-generations-5-1', 'Agree on a regular time for feedback and what it will cover', true, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-leading-teams-across-generations-5-1-3', 'sec-leading-teams-across-generations-5-1', 'Pair them with a senior colleague so you are not interrupted', false, 3)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-leading-teams-across-generations-5-1-4', 'sec-leading-teams-across-generations-5-1', 'Hold all feedback until their performance review', false, 4)
on conflict do nothing;

-- ─── Bridging Through Feedback (synchronous) ─────────────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('bridging-through-feedback', 'Bridging Through Feedback',
   'Give feedback people can use, and ask for the feedback you need.',
   'Communication', 'free', 'Beginner', '1h 15m', 5, null,
   'Coach Tina Sioson', 'from-maroon-900 via-maroon-800 to-gold-600', '["Keep feedback specific with Situation–Behavior–Impact","Ask for feedback in a way that gets honest answers","Give feedback to your manager and peers without straining the relationship"]'::jsonb,
   false, 'Coach Tina Sioson', 'sync', now() - interval '10 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-bridging-through-feedback-1', 'bridging-through-feedback', 'Why Feedback Stalls', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-1-1', 'les-bridging-through-feedback-1', 'Two reasons feedback goes unsaid', 'description',
  'Feedback stalls for two reasons: the person giving it is afraid of the reaction, and the person receiving it hears a judgement instead of information. Both have the same fix. Describe what happened and what it caused, instead of what kind of person someone is.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-1-2', 'les-bridging-through-feedback-1', 'Reflection', 'description',
  'Think of the last piece of feedback you held back. What were you afraid would happen if you said it? Write it down. We will rewrite it in the next lesson.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-bridging-through-feedback-2', 'bridging-through-feedback', 'The Situation–Behavior–Impact Model', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-2-1', 'les-bridging-through-feedback-2', 'Keep it to what a camera would see', 'description',
  'SBI keeps feedback to facts.
Situation: when and where it happened.
Behavior: what the person did or said, the way a camera would have recorded it.
Impact: what it caused for you, the team or the client.
Then stop, and ask for their view.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-2-2', 'les-bridging-through-feedback-2', 'Example', 'description',
  'Situation: In yesterday''s client call.
Behavior: You shared the project figures before the client asked, with the risks clearly marked.
Impact: The client trusted our numbers and approved the next phase on the spot.
Thank you. Please keep doing that.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-bridging-through-feedback-3', 'bridging-through-feedback', 'Asking for Feedback', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-3-1', 'les-bridging-through-feedback-3', 'Make it easy to answer', 'description',
  'Most people will not volunteer feedback to their boss or the colleague beside them. Make it easy: ask for one specific thing, ask soon after the moment, and thank the person whatever they say. "What is one thing I could have done better in that meeting?" gets an answer. "Any feedback?" rarely does.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-3-2', 'les-bridging-through-feedback-3', 'Try this week', 'description',
  'Ask three people for one specific piece of feedback each. Write down what they said and one thing you will do about it.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-bridging-through-feedback-4', 'bridging-through-feedback', 'Feedback Up and Across', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-4-1', 'les-bridging-through-feedback-4', 'Start from the goal you share', 'description',
  'Feedback to a manager or a peer works best when it starts from a goal you both want. Name the goal, describe the situation and the behavior, and make a request rather than a demand: "So we can hit the deadline, could we agree on decisions by Wednesday?"', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-4-2', 'les-bridging-through-feedback-4', 'Practice', 'description',
  'Rewrite the feedback you held back in Lesson 1 using SBI and a shared goal. Read it aloud once before you deliver it.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-bridging-through-feedback-5', 'bridging-through-feedback', 'Session Check-in', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-bridging-through-feedback-5-1', 'les-bridging-through-feedback-5', 'Check your understanding', 'multiplechoice',
  'Which statement describes Behavior in the SBI model?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-bridging-through-feedback-5-1-1', 'sec-bridging-through-feedback-5-1', 'You were unprofessional in the meeting', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-bridging-through-feedback-5-1-2', 'sec-bridging-through-feedback-5-1', 'You arrived 20 minutes after the meeting started', true, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-bridging-through-feedback-5-1-3', 'sec-bridging-through-feedback-5-1', 'You don''t care about the team', false, 3)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-bridging-through-feedback-5-1-4', 'sec-bridging-through-feedback-5-1', 'Everyone was annoyed with you', false, 4)
on conflict do nothing;

-- ─── Coaching with Curiosity (asynchronous) ───────────────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('coaching-with-curiosity', 'Coaching with Curiosity',
   'Swap the quick answer for a good question, and your team starts thinking for itself.',
   'Coaching', 'free', 'Intermediate', '2h', 5, null,
   'Coach Tina Sioson', 'from-maroon-700 via-maroon-800 to-ink-700', '["Tell coaching apart from advising","Ask open questions that move a conversation forward","Run a ten-minute coaching conversation with the GROW model"]'::jsonb,
   false, 'Coach Tina Sioson', 'async', now() - interval '15 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-coaching-with-curiosity-1', 'coaching-with-curiosity', 'Coaching Is Not Telling', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-1-1', 'les-coaching-with-curiosity-1', 'The cost of the quick answer', 'description',
  'When someone brings you a problem, the fastest response is to solve it. Do that every time and your team learns to bring you every problem. Coaching means helping the person find their own answer. It is slower the first few times and much faster after that, because the answers start coming without you.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-1-2', 'les-coaching-with-curiosity-1', 'Notice your default', 'description',
  'For one working day, count how often you give an answer when someone brings you a problem, and how often you ask a question first.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-coaching-with-curiosity-2', 'coaching-with-curiosity', 'Questions That Open Thinking', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-2-1', 'les-coaching-with-curiosity-2', 'Open, one at a time, then wait', 'description',
  'Open questions start with what, how or tell me. Avoid why at first; it can sound like blame. Ask one question at a time, then wait. The silence after a good question is where the thinking happens.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-2-2', 'les-coaching-with-curiosity-2', 'Question bank', 'description',
  'What have you tried so far?
What would a good result look like?
What is getting in the way?
What else could you do?
What would you advise a colleague in your place?
What is the first small step?', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-coaching-with-curiosity-3', 'coaching-with-curiosity', 'Listening at Three Levels', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-3-1', 'les-coaching-with-curiosity-3', 'Where your attention goes', 'description',
  'Level 1 listening is about you: you hear the words and plan what you will say next.
Level 2 is about them: you follow their words, tone and pauses.
Level 3 takes in the whole situation: what is not being said, and what changes when a topic comes up.
Coaching happens at levels 2 and 3.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-3-2', 'les-coaching-with-curiosity-3', 'Practice', 'description',
  'In your next conversation, say back in one sentence what you heard before you respond. Notice whether the other person corrects you, and what that tells you.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-coaching-with-curiosity-4', 'coaching-with-curiosity', 'A Coaching Conversation with GROW', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-4-1', 'les-coaching-with-curiosity-4', 'Four steps', 'description',
  'GROW gives a short conversation a shape.
Goal: What do you want from this conversation?
Reality: What is happening now?
Options: What could you do?
Will: What will you do, and by when?
A useful coaching conversation can take ten minutes.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-4-2', 'les-coaching-with-curiosity-4', 'Try it', 'description',
  'Pick one team member who brings you a problem this week. Use only GROW questions until they name their own next step. Write down what they decided and when you will follow up.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-coaching-with-curiosity-5', 'coaching-with-curiosity', 'Check Your Understanding', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-coaching-with-curiosity-5-1', 'les-coaching-with-curiosity-5', 'Check your understanding', 'multiplechoice',
  'A team member says, "I don''t know how to handle this client." Which response is coaching?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-coaching-with-curiosity-5-1-1', 'sec-coaching-with-curiosity-5-1', 'Let me call the client for you', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-coaching-with-curiosity-5-1-2', 'sec-coaching-with-curiosity-5-1', 'What outcome do you want from your next conversation with them?', true, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-coaching-with-curiosity-5-1-3', 'sec-coaching-with-curiosity-5-1', 'Here is exactly what I would say', false, 3)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-coaching-with-curiosity-5-1-4', 'sec-coaching-with-curiosity-5-1', 'Why didn''t you tell me sooner?', false, 4)
on conflict do nothing;

-- ─── Navigating Change with ADKAR (synchronous) ──────────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('navigating-change-with-adkar', 'Navigating Change with ADKAR',
   'Take your people through a change one building block at a time.',
   'Change & Culture', 'free', 'Intermediate', '1h 45m', 5, null,
   'Coach Tina Sioson', 'from-maroon-900 via-maroon-800 to-maroon-700', '["Understand why people resist change","Use the five ADKAR building blocks to find where someone is stuck","Plan how to reinforce a change so it lasts"]'::jsonb,
   false, 'Coach Tina Sioson', 'sync', now() - interval '20 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-navigating-change-with-adkar-1', 'navigating-change-with-adkar', 'Why People Resist Change', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-1-1', 'les-navigating-change-with-adkar-1', 'Resistance has reasons', 'description',
  'People rarely resist a change because it is new. They resist because they don''t see why it is happening, don''t see what is in it for them, or are afraid they won''t be good at the new way. Each of those needs a different response, which is why one announcement email almost never works.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-1-2', 'les-navigating-change-with-adkar-1', 'Reflection', 'description',
  'Think of a change at work that did not stick. Which of the three reasons above was behind it?', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-navigating-change-with-adkar-2', 'navigating-change-with-adkar', 'The Five Building Blocks', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-2-1', 'les-navigating-change-with-adkar-2', 'ADKAR', 'description',
  'ADKAR, developed by Prosci, describes five things a person needs, in order, for a change to succeed:
Awareness of why the change is needed.
Desire to take part in it.
Knowledge of how to change.
Ability to use the new skills and behaviours.
Reinforcement so the change lasts.
Someone stuck at one block will not move past it, however much you invest in the next.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-2-2', 'les-navigating-change-with-adkar-2', 'Find the first gap', 'description',
  'Choose one person on your team and one change you are leading. Rate them from 1 to 5 on each of the five blocks. The first block that scores 3 or lower is where to start.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-navigating-change-with-adkar-3', 'navigating-change-with-adkar', 'Leading Your Team Through Transition', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-3-1', 'les-navigating-change-with-adkar-3', 'Your role at each block', 'description',
  'For Awareness, explain the reason for the change and the risk of staying as you are. For Desire, listen to concerns and show what is in it for each person. For Knowledge and Ability, arrange training, practice and time to learn. Many leaders go straight to training, and it is the most common reason a change stalls.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-3-2', 'les-navigating-change-with-adkar-3', 'Plan it', 'description',
  'For the person you rated in Lesson 2, write one action you will take for their first gap, and the date you will take it.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-navigating-change-with-adkar-4', 'navigating-change-with-adkar', 'Making the Change Stick', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-4-1', 'les-navigating-change-with-adkar-4', 'Reinforcement is the forgotten block', 'description',
  'Recognise early wins in public, check whether the new way is actually being used, and retire the old way once it is safe to. If people are quietly going back to the old process, look for what is still rewarding it.', 1)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-navigating-change-with-adkar-5', 'navigating-change-with-adkar', 'Session Check-in', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-navigating-change-with-adkar-5-1', 'les-navigating-change-with-adkar-5', 'Check your understanding', 'multiplechoice',
  'Your team learned the new system well and used it for a month, but has slowly gone back to the old spreadsheets. Which building block is most likely missing?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-navigating-change-with-adkar-5-1-1', 'sec-navigating-change-with-adkar-5-1', 'Awareness', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-navigating-change-with-adkar-5-1-2', 'sec-navigating-change-with-adkar-5-1', 'Knowledge', false, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-navigating-change-with-adkar-5-1-3', 'sec-navigating-change-with-adkar-5-1', 'Reinforcement', true, 3)
on conflict do nothing;

-- ─── From Individual Contributor to People Manager (asynchronous) ─────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('from-individual-contributor-to-people-manager', 'From Individual Contributor to People Manager',
   'Your first months as a manager: from doing the work to getting it done through others.',
   'Leadership', 'free', 'Beginner', '1h 40m', 5, null,
   'Coach Tina Sioson', 'from-gold-500 via-maroon-700 to-maroon-900', '["Make the shift from doing the work to leading it","Delegate with clear outcomes and agreed check-ins","Run one-on-ones your team finds useful"]'::jsonb,
   false, 'Coach Tina Sioson', 'async', now() - interval '25 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-from-individual-contributor-to-people-manager-1', 'from-individual-contributor-to-people-manager', 'The Mindset Shift', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-1-1', 'les-from-individual-contributor-to-people-manager-1', 'Measured by your team now', 'description',
  'As an individual contributor you were measured by your own work. As a manager you are measured by your team''s. The habits that got you promoted, being the fastest, the expert, the one who fixes things, can get in the way if you keep relying on them. Your new job is to make others successful.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-1-2', 'les-from-individual-contributor-to-people-manager-1', 'Reflection', 'description',
  'Write down three tasks you still do yourself that someone on your team could learn. Next to each, write who could take it on.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-from-individual-contributor-to-people-manager-2', 'from-individual-contributor-to-people-manager', 'Delegating Well', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-2-1', 'les-from-individual-contributor-to-people-manager-2', 'Delegate outcomes, not steps', 'description',
  'Say what done looks like, by when, and how much freedom the person has: look into it and report back, decide and tell me, or decide and act. Agree on when you will check in, then keep to it. Checking in too often feels like distrust; too rarely feels like being left alone with it.', 1)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-from-individual-contributor-to-people-manager-3', 'from-individual-contributor-to-people-manager', 'One-on-Ones That Matter', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-3-1', 'les-from-individual-contributor-to-people-manager-3', 'Their meeting, not a status update', 'description',
  'Meet regularly, let the team member set most of the agenda, and keep three questions ready: What is going well? What is getting in your way? How can I help? Write down what you promised and bring it up next time.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-3-2', 'les-from-individual-contributor-to-people-manager-3', 'Try this week', 'description',
  'Book a 30-minute one-on-one with each team member. Send the three questions a day ahead.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-from-individual-contributor-to-people-manager-4', 'from-individual-contributor-to-people-manager', 'Leading Former Peers', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-4-1', 'les-from-individual-contributor-to-people-manager-4', 'Name the change', 'description',
  'Managing people who were your peers is one of the hardest parts of the move. Talk about it in your first one-on-one: name the change, say what will stay the same, and ask what they need from you. Be fair and consistent from the start; favouritism, real or perceived, is hard to undo.', 1)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-from-individual-contributor-to-people-manager-5', 'from-individual-contributor-to-people-manager', 'Check Your Understanding', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-from-individual-contributor-to-people-manager-5-1', 'les-from-individual-contributor-to-people-manager-5', 'Check your understanding', 'multiplechoice',
  'Which instruction delegates an outcome rather than steps?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-from-individual-contributor-to-people-manager-5-1-1', 'sec-from-individual-contributor-to-people-manager-5-1', 'Open the file, update cells B2 to B40, then email it to me', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-from-individual-contributor-to-people-manager-5-1-2', 'sec-from-individual-contributor-to-people-manager-5-1', 'Get the client report ready for Friday''s meeting. Choose the format, and tell me if you need anything', true, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-from-individual-contributor-to-people-manager-5-1-3', 'sec-from-individual-contributor-to-people-manager-5-1', 'Do it exactly the way I did it last month', false, 3)
on conflict do nothing;

-- ─── Personal Leadership (asynchronous) ───────────────────────────────
insert into public.courses
  (id, title, tagline, category, tier, level, duration, lessons, price,
   instructor, cover_gradient, highlights, published, created_by, delivery, created_at)
values
  ('personal-leadership', 'Personal Leadership',
   'Lead yourself first: know your values, use your strengths, and plan your growth.',
   'Career', 'free', 'Beginner', '1h 20m', 5, null,
   'Coach Tina Sioson', 'from-maroon-700 via-maroon-600 to-cream-300', '["Name the values that guide your decisions","Find and use your strengths at work","Write a 90-day development plan you will follow"]'::jsonb,
   false, 'Coach Tina Sioson', 'async', now() - interval '30 minutes')
on conflict do nothing;

insert into public.course_lessons (id, course_id, title, sequence)
values ('les-personal-leadership-1', 'personal-leadership', 'Leadership Begins with Self-Awareness', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-1-1', 'les-personal-leadership-1', 'Notice how you lead yourself', 'description',
  'Leadership begins with self-awareness, authenticity and courage. Before you lead others, notice how you lead yourself: how you react under pressure, what you put off, and what gives you energy. Self-awareness is not a test result. It is the habit of noticing, and of asking others what they see.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-1-2', 'les-personal-leadership-1', 'Reflection', 'description',
  'Recall the last time you were under real pressure at work. What did you do first? What would you do differently?', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-personal-leadership-2', 'personal-leadership', 'Knowing Your Values', 2)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-2-1', 'les-personal-leadership-2', 'What you protect when it gets hard', 'description',
  'Values are what you protect when things get difficult. Choose five that matter most to you, such as integrity, family, growth, service or excellence, and rank them. Then look at last month''s calendar. Does the way you spent your time match what you say matters?', 1)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-personal-leadership-3', 'personal-leadership', 'Working from Your Strengths', 3)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-3-1', 'les-personal-leadership-3', 'Build on what you do well', 'description',
  'You will grow more by building on what you already do well than by fixing every weakness. Look for tasks you do well, learn quickly, and finish with more energy than you started with.', 1)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-3-2', 'les-personal-leadership-3', 'Ask others', 'description',
  'Ask three colleagues: "What do you come to me for?" Write down their answers and look for the pattern.', 2)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-personal-leadership-4', 'personal-leadership', 'Your Personal Development Plan', 4)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-4-1', 'les-personal-leadership-4', 'A plan on one page', 'description',
  'Write one goal for the next 90 days, two actions you will take each month, one person who will hold you accountable, and the date you will review your progress. Share it with that person this week.', 1)
on conflict do nothing;
insert into public.course_lessons (id, course_id, title, sequence)
values ('les-personal-leadership-5', 'personal-leadership', 'Check Your Understanding', 5)
on conflict do nothing;
insert into public.course_sections (id, lesson_id, title, type, body, sequence)
values ('sec-personal-leadership-5-1', 'les-personal-leadership-5', 'Check your understanding', 'multiplechoice',
  'Which is the best sign of a personal strength?', 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-personal-leadership-5-1-1', 'sec-personal-leadership-5-1', 'A task you find dull but always finish on time', false, 1)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-personal-leadership-5-1-2', 'sec-personal-leadership-5-1', 'A task you do well, learn quickly, and that gives you energy', true, 2)
on conflict do nothing;
insert into public.section_options (id, section_id, text, is_correct, sequence)
values ('opt-personal-leadership-5-1-3', 'sec-personal-leadership-5-1', 'The task your manager gives you most often', false, 3)
on conflict do nothing;

commit;

-- Check: should list the six drafts, each with 5 lessons.
select c.title, c.delivery, c.published, count(l.id) as lessons
from public.courses c
left join public.course_lessons l on l.course_id = c.id
where c.id in ('leading-teams-across-generations', 'bridging-through-feedback', 'coaching-with-curiosity', 'navigating-change-with-adkar', 'from-individual-contributor-to-people-manager', 'personal-leadership')
group by c.id, c.title, c.delivery, c.published, c.created_at
order by c.created_at desc;
