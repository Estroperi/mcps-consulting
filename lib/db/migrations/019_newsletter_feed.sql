-- 019 · The newsletter as a feed
--
-- Two things the admin's new Newsletter page needs to be permanent:
--
-- 1. Comments on posts get a table. They used to be kept only in the app's
--    local store, which on a serverless host is memory — they vanished
--    whenever the server restarted, and two visitors could see different
--    ones. Until this runs, the app keeps using the local store, so
--    nothing breaks in the meantime; it just isn't durable.
--
-- 2. Subscribers get a name. Subscribing is now one click from a signed-in
--    account, so the name is known, and the admin's bell says who
--    subscribed instead of showing an email address. Before this runs,
--    subscriptions still save — without the name.
--
-- Posts themselves need nothing new: publishing writes into public.posts,
-- which the base schema already has.
--
-- Safe to run more than once.

create table if not exists public.newsletter_comments (
  id           text primary key,
  post_slug    text not null,
  author_name  text not null,
  author_email text,
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default now()
);

create index if not exists newsletter_comments_post_idx
  on public.newsletter_comments (post_slug, created_at);

-- Written and read by the server with the service key; nothing reaches
-- this table straight from a browser.
alter table public.newsletter_comments enable row level security;

alter table public.subscribers
  add column if not exists name text;
