import { ConsoleEvents } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/events/[slug]/cover — the pubmat of an event posted from the
 * console, as an image. It is stored as a data URL (see ConsoleEvents);
 * this turns it back into bytes so pages can use an ordinary <img> src.
 * Public on purpose: it's the poster everyone sees on /events.
 */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const cover = await ConsoleEvents.cover(params.slug).catch(() => null);
  const m = cover ? /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(cover) : null;
  if (!m) return new Response("Not found", { status: 404 });

  const bytes = Buffer.from(m[2]!, "base64");
  return new Response(bytes, {
    headers: {
      "content-type": m[1]!,
      "content-length": String(bytes.length),
      // Posters don't change once posted; an hour keeps a reposted slug fresh.
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
