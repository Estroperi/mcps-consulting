import { PaymentChannels } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * A payment method's QR code as an image, for the pay sheet and the
 * finance page. Signed-in accounts only: the code is shown to customers
 * paying an invoice, never on a public page.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });

  const channel = await PaymentChannels.byId(params.id);
  const m = channel?.qr.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!channel || !m) return new Response("No QR code", { status: 404 });

  return new Response(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      // The URL carries ?v=<updated_at>, so a replaced code gets a new URL.
      "Cache-Control": "private, max-age=86400",
      "Content-Disposition": `inline; filename="${channel.label.replace(/[^A-Za-z0-9 _-]/g, "")}-QR.${m[1].split("/")[1]}"`,
    },
  });
}
