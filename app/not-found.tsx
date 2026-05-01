import Link from "next/link";
import { IconArrowRight, IconChat } from "@/components/icons/Icon";

export default function NotFound() {
  return (
    <section className="relative isolate min-h-[70vh] overflow-hidden grain-overlay">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-maroon-700/15 blur-3xl"
      />
      <div className="container-x flex min-h-[70vh] flex-col items-start justify-center">
        <p className="font-display text-display-xl gradient-text">404</p>
        <h1 className="mt-3 font-display text-display-md text-balance text-ink-900">
          We can't find that page.
        </h1>
        <p className="mt-4 max-w-xl text-ink-400">
          The link may have moved, or never existed. Try the home page, browse the Learning Hub,
          or ask Clairéa in the chat at the bottom right.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn-primary">
            Back to home <IconArrowRight />
          </Link>
          <Link href="/learning-hub" className="btn-ghost">
            <IconChat /> Browse courses
          </Link>
        </div>
      </div>
    </section>
  );
}
