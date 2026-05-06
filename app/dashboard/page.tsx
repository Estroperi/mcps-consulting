import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/db/store";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import {
  IconCalendar,
  IconBookOpen,
  IconArrowRight,
  IconSparkle,
} from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  // If Supabase isn't configured, this page becomes a friendly preview.
  if (!isSupabaseConfigured()) {
    return <DemoDashboard />;
  }

  const sb = getServerSupabase();
  const { data } = (await sb?.auth.getUser()) ?? { data: null };
  const user = data?.user;
  if (!user) redirect("/login?next=/dashboard");

  return (
    <>
      <PageHero
        eyebrow="Your dashboard"
        title={
          <>
            <span className="font-script text-5xl text-maroon-700 block mb-2 -rotate-2">
              welcome back,
            </span>
            <span className="accent-ital gradient-text">
              {(user.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? "friend"}
            </span>.
          </>
        }
        description="Your bookings, enrolled courses, and saved articles, all in one place."
      />
      <section className="container-x grid gap-5 pb-24 lg:grid-cols-3">
        <Card href="/schedule" Icon={IconCalendar} title="Book a session" body="Add another consult or coaching session." />
        <Card href="/learning-hub" Icon={IconBookOpen} title="Continue learning" body="Pick up where you left off in the Learning Hub." />
        <Card href="/newsletter" Icon={IconSparkle} title="Read the latest" body="New field note dropped Friday." />
      </section>
    </>
  );
}

function DemoDashboard() {
  return (
    <>
      <PageHero
        eyebrow="Dashboard preview"
        title={
          <>
            The client portal lives <span className="italic font-light gradient-text">here</span>.
          </>
        }
        description="Once Supabase is wired (it takes ~10 minutes — see README), signed-in clients see their bookings, enrollments, and saved posts on this page."
      />
      <section className="container-x grid gap-5 pb-24 lg:grid-cols-3">
        <Card href="/schedule" Icon={IconCalendar} title="Bookings" body="Discovery calls, coaching sessions, consulting." />
        <Card href="/learning-hub" Icon={IconBookOpen} title="Enrollments" body="Track masterclass progress and resume lessons." />
        <Card href="/newsletter" Icon={IconSparkle} title="Saved articles" body="Bookmark essays for later — coming next." />
      </section>
    </>
  );
}

function Card({
  href,
  Icon,
  title,
  body,
}: {
  href: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  body: string;
}) {
  return (
    <Reveal>
      <Link href={href} className="group block h-full">
        <article className="card card-hover flex h-full flex-col p-7">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-maroon-50 text-maroon-800">
            <Icon className="h-6 w-6" />
          </div>
          <h3 className="mt-5 font-display text-xl text-ink-900">{title}</h3>
          <p className="mt-2 flex-1 text-sm text-ink-400">{body}</p>
          <span className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-maroon-800">
            <span className="underline-grow">Open</span>
            <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </article>
      </Link>
    </Reveal>
  );
}
