import { LEGAL_DOCS, LEGAL_UPDATED, legalContext } from "@/lib/copy/legal";
import { legalPdf } from "@/lib/copy/legal/pdf";

// The long-form legal documents as PDFs to download and keep, built from the
// same text as /terms/full, /terms/report and /refunds.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const doc = LEGAL_DOCS.find((d) => d.file === file);
  if (!doc) return new Response("Not found", { status: 404 });
  const bytes = await legalPdf(doc.title, doc.text(legalContext()), LEGAL_UPDATED);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${doc.file}"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
