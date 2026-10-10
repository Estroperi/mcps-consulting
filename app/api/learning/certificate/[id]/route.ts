import { getCurrentUser } from "@/lib/auth";
import { certificateFilename, certificateFor, certificatePdf } from "@/lib/learning/certificate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/learning/certificate/[id] — the e-certificate for a finished
 * course, as a PDF to save (client, 11 October 2026: "may option na
 * download then pdf siya massave"). Only for the customer who earned it.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });
  if (user.role !== "client") return new Response("Not found.", { status: 404 });

  const cert = await certificateFor(user, params.id);
  if (!cert) return new Response("Finish every lesson of the course to get its certificate.", { status: 404 });

  const pdf = await certificatePdf(cert);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${certificateFilename(cert)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
