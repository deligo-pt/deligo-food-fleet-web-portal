// The invoice of a rider's paid payout as a PDF, in the design of the admin
// panel's payout invoice. `?view=1` opens it in the browser instead of
// downloading it; `?lang=pt` gives it in Portuguese.
//
// It lives under /agent so that proxy.ts renews an expired session first.
import { getRiderInvoice } from "@/services/dashboard/deliveryPartner/riderInvoice";
import { generateRiderInvoicePdf, riderInvoiceNumber } from "@/utils/pdf/riderInvoicePdf";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) {
    return NextResponse.json({ message: "Invalid payout id" }, { status: 400 });
  }

  const invoice = await getRiderInvoice(id);
  if (!invoice) {
    return NextResponse.json({ message: "Invoice not found" }, { status: 404 });
  }

  const disposition = req.nextUrl.searchParams.has("view") ? "inline" : "attachment";
  const lang = req.nextUrl.searchParams.get("lang") === "pt" ? "pt" : "en";
  return new NextResponse(generateRiderInvoicePdf(invoice, lang).output("arraybuffer"), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${riderInvoiceNumber(invoice.payout)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
