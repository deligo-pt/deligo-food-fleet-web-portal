/**
 * Export of the Delivery Partner Payouts list as PDF, CSV or Excel
 * (30 Nov 2026). The three files share one set of rows, built here, so they
 * always agree. `jspdf` and `xlsx` load only when a file is asked for.
 */
import type { TRiderSettlement } from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerPayouts/getRiderSettlementColumns";
import { format } from "date-fns";

export type TExportFormat = "pdf" | "csv" | "xlsx";

type TLang = "en" | "pt";
type TFn = (key: string) => string;
type TCell = string | number | Date | null;
type TKind = "text" | "int" | "money" | "date";

interface IColumn {
  key: string;
  kind: TKind;
  /** Column width in Excel, in characters. */
  width: number;
  value: (row: TRiderSettlement) => TCell;
}

const sum = (values: (number | undefined)[]) =>
  Math.round(values.reduce<number>((total, value) => total + (Number(value) || 0), 0) * 100) / 100;

const toDate = (value?: string) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

const partnerOf = (row: TRiderSettlement) => row.deliveryPartnerId || row.userId;
const partnerName = (row: TRiderSettlement) =>
  [partnerOf(row)?.name?.firstName, partnerOf(row)?.name?.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
// The same id and amount as the table on the page.
const payoutId = (row: TRiderSettlement) => row.payoutId || row._id?.slice(-8).toUpperCase() || "";
const amountOf = (row: TRiderSettlement) => Number(row.totalAmount ?? row.amount) || 0;

/** "PAID" → its translation; a value the panel doesn't know stays as it is. */
const label = (prefix: string, value: string | undefined, t: TFn) => {
  if (!value) return "";
  const key = `${prefix}${value.toLowerCase()}`;
  const text = t(key);
  return text === key ? value : text;
};
const statusOf = (row: TRiderSettlement, t: TFn) => label("payout_export_status_", row.status || "PENDING", t);

const getColumns = (t: TFn): IColumn[] => [
  { key: "delivery_partner", kind: "text", width: 26, value: partnerName },
  { key: "payout_export_partner_id", kind: "text", width: 14, value: (r) => partnerOf(r)?.userId ?? "" },
  { key: "payout_id", kind: "text", width: 14, value: payoutId },
  { key: "orders", kind: "int", width: 9, value: (r) => r.orderIds?.length ?? r.breakdown?.length ?? 0 },
  {
    key: "payout_export_order_numbers",
    kind: "text",
    width: 30,
    value: (r) => (r.breakdown ?? []).map((item) => item.orderId).filter(Boolean).join(", "),
  },
  // Blank rather than 0 when the payout has no breakdown to add up.
  { key: "payout_export_gross", kind: "money", width: 15, value: (r) => (r.breakdown?.length ? sum(r.breakdown.map((b) => b.grossEarnings)) : null) },
  { key: "fleet_fee", kind: "money", width: 13, value: (r) => (r.breakdown?.length ? sum(r.breakdown.map((b) => b.fleetFee)) : null) },
  { key: "amount", kind: "money", width: 13, value: amountOf },
  { key: "status", kind: "text", width: 13, value: (r) => statusOf(r, t) },
  { key: "created_at", kind: "date", width: 18, value: (r) => toDate(r.createdAt) },
  { key: "payment_method", kind: "text", width: 18, value: (r) => label("payout_export_method_", r.paymentMethod, t) },
  { key: "payment_date", kind: "date", width: 18, value: (r) => toDate(r.paymentDate) },
];

/** Count and amount per status: one grand total would mix paid and unpaid. */
const getSummary = (rows: TRiderSettlement[], t: TFn) => {
  const groups = new Map<string, TRiderSettlement[]>();
  rows.forEach((row) => {
    const status = statusOf(row, t);
    groups.set(status, [...(groups.get(status) ?? []), row]);
  });
  return [...groups].map(([status, list]) => ({ status, count: list.length, amount: sum(list.map(amountOf)) }));
};

const money = (value: number, lang: TLang) =>
  value.toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// € after the number: jsPDF measures it too narrow, so before it the two touch.
const asText = (cell: TCell, kind: TKind, lang: TLang): string => {
  if (cell === null || cell === "") return "";
  if (cell instanceof Date) return format(cell, "dd/MM/yyyy HH:mm");
  if (kind === "money") return `${money(Number(cell), lang)} €`;
  return String(cell);
};

/**
 * Semicolons and decimal commas in Portuguese, commas and decimal points in
 * English: what Excel expects in each language. A text starting like a formula
 * gets a leading quote, so opening the file can't run it.
 */
export function payoutsToCsv(rows: TRiderSettlement[], t: TFn, lang: TLang): string {
  const separator = lang === "pt" ? ";" : ",";
  const quote = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const safe = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
  const columns = getColumns(t);

  const lines = rows.map((row) =>
    columns
      .map(({ kind, value }) => {
        const cell = value(row);
        if (kind === "money" && cell !== null) {
          const amount = Number(cell).toFixed(2);
          return quote(lang === "pt" ? amount.replace(".", ",") : amount);
        }
        const text = asText(cell, kind, lang);
        return quote(kind === "text" ? safe(text) : text);
      })
      .join(separator),
  );
  const header = columns.map(({ key, kind }) => quote(kind === "money" ? `${t(key)} (EUR)` : t(key)));
  return [header.join(separator), ...lines].join("\r\n");
}

async function payoutsToXlsx(rows: TRiderSettlement[], t: TFn): Promise<Blob> {
  const XLSX = await import("xlsx");
  const columns = getColumns(t);
  const formats: Record<TKind, string | undefined> = {
    text: undefined,
    int: "0",
    money: '"€"#,##0.00',
    date: "dd/mm/yyyy hh:mm",
  };

  const sheet = XLSX.utils.aoa_to_sheet(
    [columns.map(({ key }) => t(key)), ...rows.map((row) => columns.map(({ value }) => value(row)))],
    { cellDates: true },
  );
  columns.forEach(({ kind }, c) => {
    const z = formats[kind];
    if (!z) return;
    rows.forEach((_, r) => {
      const cell = sheet[XLSX.utils.encode_cell({ r: r + 1, c })];
      if (cell) cell.z = z;
    });
  });
  sheet["!cols"] = columns.map(({ width }) => ({ wch: width }));
  sheet["!autofilter"] = {
    ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: columns.length - 1 } }),
  };

  const summary = getSummary(rows, t);
  const summarySheet = XLSX.utils.aoa_to_sheet([
    [t("status"), t("payout_export_payouts"), t("amount")],
    ...summary.map((item) => [item.status, item.count, item.amount]),
  ]);
  summary.forEach((_, r) => {
    const cell = summarySheet[XLSX.utils.encode_cell({ r: r + 1, c: 2 })];
    if (cell) cell.z = formats.money;
  });
  summarySheet["!cols"] = [{ wch: 18 }, { wch: 14 }, { wch: 16 }];

  const book = XLSX.utils.book_new();
  // Excel allows 31 characters in a sheet name.
  XLSX.utils.book_append_sheet(book, sheet, t("payout_export_payouts").slice(0, 31));
  XLSX.utils.book_append_sheet(book, summarySheet, t("payout_export_summary").slice(0, 31));
  const data = XLSX.write(book, { bookType: "xlsx", type: "array", compression: true });
  return new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

const loadLogo = () =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = "/deligoLogo.png";
  });

async function payoutsToPdf(rows: TRiderSettlement[], t: TFn, lang: TLang): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadLogo(),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  if (logo) doc.addImage(logo, "PNG", margin, 10, 14, 14);
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(220, 49, 115);
  doc.text(t("delivery_partner_payouts"), margin + 18, 16);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90);
  doc.text("DeliGo · PIXELMIRACLE, LDA · NIF 518758176", margin + 18, 22);
  doc.text(`${t("payout_export_generated")}: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, pageWidth - margin, 16, { align: "right" });
  doc.text(`${t("payout_export_payouts")}: ${rows.length}`, pageWidth - margin, 22, { align: "right" });

  const columns = getColumns(t);
  const right = Object.fromEntries(
    columns.map(({ kind }, index) => [index, kind === "money" || kind === "int" ? { halign: "right" as const } : {}]),
  );
  autoTable(doc, {
    startY: 29,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [columns.map(({ key }) => t(key))],
    body: rows.map((row) => columns.map(({ kind, value }) => asText(value(row), kind, lang) || "-")),
    styles: { fontSize: 7.5, cellPadding: 2, overflow: "linebreak", valign: "middle" },
    headStyles: { fillColor: [220, 49, 115], textColor: 255 },
    alternateRowStyles: { fillColor: [253, 242, 247] },
    columnStyles: right,
    rowPageBreak: "avoid",
    didParseCell: (cell) => {
      const kind = columns[cell.column.index]?.kind;
      if (cell.section === "head" && (kind === "money" || kind === "int")) cell.cell.styles.halign = "right";
    },
  });

  const tableEnd = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  autoTable(doc, {
    startY: tableEnd + 8,
    margin: { left: pageWidth - margin - 100, right: margin, bottom: 14 },
    pageBreak: "avoid",
    head: [[t("status"), t("payout_export_payouts"), t("amount")]],
    body: getSummary(rows, t).map((item) => [item.status, String(item.count), `${money(item.amount, lang)} €`]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [220, 49, 115], textColor: 255 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right", fontStyle: "bold" } },
    didParseCell: (cell) => {
      if (cell.section === "head" && cell.column.index > 0) cell.cell.styles.halign = "right";
    },
  });

  const pages = doc.getNumberOfPages();
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(140);
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.text(`${page} / ${pages}`, pageWidth / 2, pageHeight - 6, { align: "center" });
  }
  return doc.output("blob");
}

export async function downloadPayouts(rows: TRiderSettlement[], type: TExportFormat, t: TFn, lang: TLang) {
  const blob =
    type === "pdf"
      ? await payoutsToPdf(rows, t, lang)
      : type === "xlsx"
        ? await payoutsToXlsx(rows, t)
        : // The BOM makes Excel read the accents as UTF-8.
          new Blob(["﻿", payoutsToCsv(rows, t, lang)], { type: "text/csv;charset=utf-8" });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `delivery-partner-payouts_${format(new Date(), "yyyy-MM-dd_HH-mm")}.${type}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
