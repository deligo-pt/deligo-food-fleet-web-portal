/* eslint-disable @typescript-eslint/no-explicit-any */
import { TRiderSettlement } from "@/types/payout.type";
import { format } from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type TFn = (key: string) => string;

/** "DELIVERED" → its translation; a status the panel doesn't know stays as it is. */
const statusLabel = (prefix: string, status: string | undefined, t: TFn) => {
    if (!status) return "—";
    const key = `${prefix}${status.toLowerCase()}`;
    const text = t(key);
    return text === key ? status : text;
};

/** The rider's payout statement, in the panel's language. */
export const generatePayoutPDF = (payment: TRiderSettlement, t: TFn, lang: "en" | "pt") => {
    // € after the number: jsPDF measures it too narrow, so before it the two touch.
    const euro = (value: number) =>
        `${(Number(value) || 0).toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })} €`;

    const doc = new jsPDF("p", "mm", "a4");

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 15;

    const partner = payment.deliveryPartnerId;
    const manager = payment.fleetManagerId;

    const partnerName = `${partner?.name?.firstName || ""} ${partner?.name?.lastName || ""}`.trim() || "—";
    const managerName = `${manager?.name?.firstName || ""} ${manager?.name?.lastName || ""}`.trim() || "—";
    const totalAmount = payment.totalAmount ?? 0;
    const settlementId = payment._id?.slice(-8).toUpperCase() || "—";

    // ── Header ──────────────────────────────────────────────
    const headerTop = 15;
    const logoSize = 18;

    try {
        doc.addImage(
            "/deligoLogo.png",
            "PNG",
            marginX,
            headerTop,
            logoSize,
            logoSize
        );
    } catch {
        // logo optional
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(220, 49, 115);
    doc.text("DeliGo", marginX, headerTop + logoSize + 5);

    const textX = marginX + logoSize + 6;
    let currentY = headerTop + 5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text("PIXELMIRACLE, LDA", textX, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);

    currentY += 5;
    doc.text("Avenida do Brasil, nº 43, 6º D", textX, currentY);
    currentY += 4;
    doc.text("1700-062 Lisboa, Portugal", textX, currentY);
    currentY += 4;
    doc.text("NIF: 518758176", textX, currentY);
    currentY += 4;
    doc.text("Email: contact@deligo.pt", textX, currentY);
    currentY += 4;
    doc.setTextColor(220, 49, 115);
    doc.text("www.deligo.pt", textX, currentY);
    doc.setTextColor(0);

    // Right title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(
        t("statement_title"),
        pageWidth - marginX,
        headerTop + 5,
        { align: "right" }
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
        `${t("statement_generated")}: ${format(new Date(), "yyyy-MM-dd")}`,
        pageWidth - marginX,
        headerTop + 11,
        { align: "right" }
    );

    // Divider
    const dividerY = Math.max(headerTop + logoSize, currentY) + 13;
    doc.setDrawColor(220, 49, 115);
    doc.line(marginX, dividerY, pageWidth - marginX, dividerY);

    // ── Settlement summary ──────────────────────────────────
    let y = dividerY + 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(t("statement_summary"), marginX, y);

    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    doc.text(`${t("statement_rider")}: ${partnerName}`, marginX, y);
    y += 5;
    doc.text(`${t("statement_rider_id")}: ${partner?.userId || "—"}`, marginX, y);
    y += 5;
    if (partner?.email) {
        doc.text(`${t("statement_email")}: ${partner.email}`, marginX, y);
        y += 5;
    }
    if (partner?.contactNumber) {
        doc.text(`${t("statement_contact")}: ${partner.contactNumber}`, marginX, y);
        y += 5;
    }
    doc.text(`${t("statement_id")}: ${settlementId}`, marginX, y);
    y += 5;
    doc.text(`${t("statement_initiated_by")}: ${managerName} (${manager?.userId || "—"})`, marginX, y);
    y += 5;
    doc.text(`${t("statement_total")}: ${euro(totalAmount)}`, marginX, y);
    y += 5;
    doc.text(
        `${t("statement_status")}: ${statusLabel("payout_export_status_", payment.status, t)}`,
        marginX,
        y
    );

    if (payment.paymentDate) {
        y += 5;
        doc.text(`${t("statement_payment_date")}: ${format(new Date(payment.paymentDate), "yyyy-MM-dd")}`, marginX, y);
    }

    // ── Orders breakdown table ──────────────────────────────
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(t("statement_breakdown"), marginX, y);
    y += 4;

    const breakdownRows =
        payment.breakdown?.map((item) => [
            item.orderId || "—",
            euro(item.grossEarnings),
            euro(item.fleetFee),
            euro(item.riderSlice),
        ]) || [];

    // Fallback: if no breakdown, show orderIds only
    if (breakdownRows.length === 0 && payment.orderIds?.length) {
        payment.orderIds.forEach((o) => {
            breakdownRows.push([
                o.orderId || o._id || "—",
                "—",
                "—",
                "—",
            ]);
        });
    }

    autoTable(doc, {
        startY: y,
        head: [[t("statement_order_no"), t("statement_gross"), t("statement_fleet_fee"), t("statement_rider_share")]],
        body:
            breakdownRows.length > 0
                ? breakdownRows
                : [["—", "—", "—", "—"]],
        styles: {
            fontSize: 9,
            cellPadding: 3,
        },
        headStyles: {
            fillColor: [220, 49, 115],
            textColor: [255, 255, 255],
            fontStyle: "bold",
        },
        alternateRowStyles: {
            fillColor: [245, 245, 245],
        },
        margin: { left: marginX, right: marginX, bottom: 32 },
    });

    // ── Included orders (status + date) ─────────────────────
    let afterBreakdownY = (doc as any).lastAutoTable.finalY + 10;

    if (payment.orderIds?.length) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(t("statement_orders"), marginX, afterBreakdownY);
        afterBreakdownY += 4;

        autoTable(doc, {
            startY: afterBreakdownY,
            head: [[t("statement_order_no"), t("statement_status"), t("statement_date")]],
            body: payment.orderIds.map((o) => [
                o.orderId || "—",
                statusLabel("statement_order_", o.orderStatus, t),
                o.createdAt ? format(new Date(o.createdAt), "yyyy-MM-dd") : "—",
            ]),
            styles: {
                fontSize: 9,
                cellPadding: 3,
            },
            headStyles: {
                fillColor: [220, 49, 115],
                textColor: [255, 255, 255],
                fontStyle: "bold",
            },
            alternateRowStyles: {
                fillColor: [245, 245, 245],
            },
            margin: { left: marginX, right: marginX, bottom: 32 },
        });

        afterBreakdownY = (doc as any).lastAutoTable.finalY + 12;
    }

    // Long tables: the amount and the note must not run into each other.
    if (afterBreakdownY > 262) {
        doc.addPage();
        afterBreakdownY = 25;
    }

    // ── Final amount ────────────────────────────────────────
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(
        `${payment.status === "PAID" ? t("statement_amount_paid") : t("statement_amount_due")}: ${euro(totalAmount)}`,
        pageWidth - marginX,
        afterBreakdownY,
        { align: "right" }
    );

    // ── Footer note ─────────────────────────────────────────
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text(
        t("statement_note"),
        pageWidth / 2,
        270,
        { align: "center" }
    );
    doc.setTextColor(0);

    // Page numbers
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(t("statement_page").replace("{page}", String(i)).replace("{pages}", String(pageCount)), pageWidth / 2, 290, {
            align: "center",
        });
    }

    // Filename
    const safeName = partnerName.replace(/\s+/g, "_") || "rider";
    doc.save(
        `${format(new Date(), "yyyy-MM-dd_HH-mm-ss")}_${partner?.userId || "DP"}_${safeName}_${totalAmount}€.pdf`
    );
};