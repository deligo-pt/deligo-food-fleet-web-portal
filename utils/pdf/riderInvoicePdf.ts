import type { TRiderInvoice } from "@/services/dashboard/deliveryPartner/riderInvoice";
import type { TRiderSettlement, TRiderSettlementBreakdown } from "@/types/payout.type";
import { jsPDF } from "jspdf";

// The invoice of a payout from a fleet to its rider. Same page, boxes, colours
// and table as the admin panel's payout invoice (utils/pdf/payoutInvoicePdf.ts
// there), plus a box for the fleet, which is the one paying. All in points.

export type InvoiceLang = "en" | "pt";

const PT: Record<string, string> = {
  "Rider Payout Invoice": "Fatura de Pagamento ao Estafeta",
  Invoice: "Fatura",
  "PAYOUT DETAILS": "DETALHES DO PAGAMENTO",
  BENEFICIARY: "BENEFICIÁRIO",
  "PAID BY": "PAGO POR",
  "Payment Date": "Data de Pagamento",
  "Payment Method": "Método de Pagamento",
  "Bank Reference": "Referência Bancária",
  Orders: "Pedidos",
  "Bank Transfer": "Transferência Bancária",
  "Mobile Banking": "Mobile Banking",
  Other: "Outro",
  "Rider ID": "ID do Estafeta",
  "Account Holder": "Titular da Conta",
  Bank: "Banco",
  Address: "Morada",
  "Fleet Manager": "Gestor de Frota",
  Contact: "Contacto",
  "ORDER ID": "ID PEDIDO",
  "ORDER DATE": "DATA",
  "GROSS EARNINGS": "GANHOS BRUTOS",
  "FLEET FEE (-)": "TAXA FROTA (-)",
  "VAT (INCL.)": "IVA (INCL.)",
  "NET PAYOUT": "VALOR LÍQUIDO",
  "Gross earnings": "Ganhos brutos",
  "VAT included in gross earnings": "IVA incluído nos ganhos brutos",
  "Fleet fee (-)": "Taxa da frota (-)",
  "Bank Transferred": "Valor Transferido",
  "Amount Paid": "Valor Pago",
  "Note: the orders above do not add up to the amount paid. The amount paid is the correct one.":
    "Nota: a soma dos pedidos acima não corresponde ao valor pago. Prevalece o valor pago.",
};

const METHODS: Record<string, string> = {
  BANK_TRANSFER: "Bank Transfer",
  MOBILE_BANKING: "Mobile Banking",
  OTHER: "Other",
};

const PINK = "#dc3173";
const DARK_PINK = "#9d174d";
const LINE = "#fbcfe8";
const SOFT = "#fdf2f6";
const INK = "#1f2937";
const GREY = "#6b7280";

const PAGE_WIDTH = 595.92;
const PAGE_HEIGHT = 841.92;
const LEFT = 24;
const RIGHT = 572.25;
const HAIR = 0.75;
const LEFT_BOX: [number, number] = [24.37, 292.12];
const RIGHT_BOX: [number, number] = [304.87, 571.87];
const PADDING = 12;
const LINE_HEIGHT = 14.5;
const HEAD_HEIGHT = 22.5;
const ROW_HEIGHT = 21;
const TOTALS_HEIGHT = 112.5;
const NOTE_HEIGHT = 33.75;
/** Where each column of the orders table ends (the first two: starts). */
const COLUMN = { id: 30.75, date: 142, gross: 291, fee: 387, tax: 469, net: 564.8 };

const cents = (value?: number) => Math.round((Number(value) || 0) * 100);
const day = (value?: string) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : "-";
};
const nameOf = (name?: { firstName?: string; lastName?: string }) =>
  [name?.firstName, name?.lastName].filter(Boolean).join(" ").trim();

/** "INV-" and the payout ID the panel shows. */
export const riderInvoiceNumber = (payout: Pick<TRiderSettlement, "_id">) =>
  `INV-${payout._id.slice(-8).toUpperCase()}`;

export function generateRiderInvoicePdf(
  { payout, rider, fleet, orders }: TRiderInvoice,
  lang: InvoiceLang = "en",
): jsPDF {
  const tr = (text: string) => (lang === "pt" ? (PT[text] ?? text) : text);
  const money = (value: number) => {
    const euros = (value / 100).toFixed(2);
    return `${lang === "pt" ? euros.replace(".", ",") : euros} €`;
  };
  /** "4% · ", before the amount it gives. */
  const percent = (rate?: number) =>
    rate === undefined ? "" : `${lang === "pt" ? String(rate).replace(".", ",") : rate}% · `;
  const doc = new jsPDF({ unit: "pt", format: [PAGE_WIDTH, PAGE_HEIGHT], compress: true });
  const invoiceNo = riderInvoiceNumber(payout);
  doc.setProperties({ title: invoiceNo });

  const font = (size: number, color: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  // jsPDF measures with kerning but draws without it, so its getTextWidth is a bit short.
  const widthOf = (text: string) =>
    (doc.getCharWidthsArray(text, { doKerning: false }) as number[]).reduce((a, b) => a + b, 0) *
    doc.getFontSize();
  const right = (text: string, edge: number, y: number) =>
    doc.text(text, edge - widthOf(text), y);
  /** A value that could be too long for its box gets a smaller font. */
  const value = (text: string, x: number, y: number, edge: number) => {
    const size = doc.getFontSize();
    const width = widthOf(text);
    if (width > edge - x) doc.setFontSize((size * (edge - x)) / width);
    doc.text(text, x, y);
    doc.setFontSize(size);
  };
  const fill = (color: string, x1: number, y1: number, x2: number, y2: number) => {
    doc.setFillColor(color);
    doc.rect(x1, y1, x2 - x1, y2 - y1, "F");
  };
  const clipped = (path: () => void, draw: () => void) => {
    doc.saveGraphicsState();
    path();
    doc.clip();
    doc.discardPath();
    draw();
    doc.restoreGraphicsState();
  };
  const box = ([x1, x2]: [number, number], top: number, height: number, title: string) => {
    doc.setLineWidth(HAIR);
    doc.setDrawColor(LINE);
    doc.setFillColor("#ffffff");
    doc.roundedRect(x1, top, x2 - x1, height, 5.63, 5.63, "FD");
    fill(LINE, x1 + PADDING, top + 23.6, x2 - PADDING, top + 24.35);
    font(8.25, DARK_PINK, true);
    doc.text(tr(title), x1 + PADDING, top + 16.9);
  };
  /** "Label: value" lines, one under the other. */
  const lines = (rows: [string, string | undefined][], x: number, top: number, edge: number) =>
    rows.forEach(([label, content], index) => {
      const y = top + index * LINE_HEIGHT;
      const shown = `${tr(label)}: `;
      font(9, GREY);
      doc.text(shown, x, y);
      const start = x + widthOf(shown);
      font(9, INK, true);
      value(content?.trim() || "-", start, y, edge);
    });

  // ---- Top bar: a gradient from #dc3173 to #be185d ----
  const steps = 60;
  for (let i = 0; i < steps; i++) {
    const mix = (from: number, to: number) => Math.round(from + ((to - from) * i) / (steps - 1));
    doc.setFillColor(mix(0xdc, 0xbe), mix(0x31, 0x18), mix(0x73, 0x5d));
    const x = (PAGE_WIDTH * i) / steps;
    doc.rect(x, 0, PAGE_WIDTH - x, 4.5, "F");
  }

  // ---- Heading ----
  const paymentDate = day(payout.paymentDate);
  const bankReference = payout.bankReferenceId || "-";
  font(18, PINK, true);
  doc.text("DeliGo", LEFT, 39.75);
  font(8.25, DARK_PINK);
  doc.text(tr("Rider Payout Invoice"), LEFT, 53.25);
  font(10.5, DARK_PINK, true);
  right(invoiceNo, RIGHT, 34.5);
  const invoiceNoWidth = widthOf(invoiceNo);
  font(9, GREY);
  right(`${tr("Invoice")} `, RIGHT - invoiceNoWidth, 34.5);
  right(`${tr("Payment Date")}: ${paymentDate}`, RIGHT, 51);
  right(`${tr("Bank Reference")}: ${bankReference}`, RIGHT, 66);

  // ---- Payout details and beneficiary ----
  const method = payout.paymentMethod;
  // An order of an old payout can come without its amounts.
  const rows: (Pick<TRiderSettlementBreakdown, "orderId"> &
    Partial<TRiderSettlementBreakdown>)[] = payout.breakdown?.length
    ? payout.breakdown
    : (payout.orderIds ?? []).map((order) => ({ orderId: order.orderId }));
  const boxTop = 89.63;
  const boxHeight = 124;
  box(LEFT_BOX, boxTop, boxHeight, "PAYOUT DETAILS");
  lines(
    [
      ["Invoice", invoiceNo],
      ["Payment Date", paymentDate],
      ["Payment Method", method ? tr(METHODS[method] ?? method) : undefined],
      ["Bank Reference", bankReference],
      ["Orders", String(rows.length)],
    ],
    LEFT_BOX[0] + PADDING,
    boxTop + 41.6,
    LEFT_BOX[1] - PADDING,
  );

  const bank = rider.bankDetails;
  box(RIGHT_BOX, boxTop, boxHeight, "BENEFICIARY");
  font(10.5, INK, true);
  value(
    nameOf(payout.deliveryPartnerId?.name) || "-",
    RIGHT_BOX[0] + PADDING,
    boxTop + 41.6,
    RIGHT_BOX[1] - PADDING,
  );
  lines(
    [
      ["Rider ID", payout.deliveryPartnerId?.userId],
      ["NIF", rider.personalInfo?.NIF],
      ["Account Holder", bank?.accountHolderName],
      ["Bank", bank?.bankName],
      ["IBAN", bank?.iban],
    ],
    RIGHT_BOX[0] + PADDING,
    boxTop + 57,
    RIGHT_BOX[1] - PADDING,
  );

  // ---- The fleet ----
  const fleetTop = boxTop + boxHeight + 12.75;
  const fleetHeight = 95;
  const manager = payout.fleetManagerId;
  const managerName = nameOf(manager?.name);
  const place = fleet.businessLocation;
  const address = [
    place?.street,
    [place?.postalCode, place?.city].filter(Boolean).join(" "),
    place?.country,
  ]
    .filter(Boolean)
    .join(", ");
  box([LEFT_BOX[0], RIGHT_BOX[1]], fleetTop, fleetHeight, "PAID BY");
  font(10.5, INK, true);
  value(
    fleet.businessDetails?.businessName || managerName || "-",
    LEFT_BOX[0] + PADDING,
    fleetTop + 41.6,
    RIGHT_BOX[1] - PADDING,
  );
  lines(
    [
      ["NIF", fleet.businessDetails?.NIF],
      ["Fleet Manager", [managerName, manager?.userId && `(${manager.userId})`].filter(Boolean).join(" ")],
    ],
    LEFT_BOX[0] + PADDING,
    fleetTop + 57,
    LEFT_BOX[1] - PADDING,
  );
  lines(
    [["Contact", [manager?.contactNumber, manager?.email].filter(Boolean).join(" · ")]],
    RIGHT_BOX[0] + PADDING,
    fleetTop + 57,
    RIGHT_BOX[1] - PADDING,
  );
  lines(
    [["Address", address]],
    LEFT_BOX[0] + PADDING,
    fleetTop + 57 + 2 * LINE_HEIGHT,
    RIGHT_BOX[1] - PADDING,
  );

  // ---- Orders table ----
  const tableHead = (top: number) => {
    // Rounded at the top only.
    clipped(
      () => doc.rect(LEFT, top, RIGHT - LEFT, HEAD_HEIGHT, null),
      () => {
        doc.setFillColor(SOFT);
        doc.roundedRect(LEFT + 0.25, top + 0.3, RIGHT - LEFT - 0.5, HEAD_HEIGHT + 12, 6, 6, "F");
      },
    );
    fill(LINE, LEFT, top + 21.75, RIGHT, top + 22.5);
    const y = top + 13.5;
    font(7.5, DARK_PINK, true);
    doc.text(tr("ORDER ID"), COLUMN.id, y);
    doc.text(tr("ORDER DATE"), COLUMN.date, y);
    right(tr("GROSS EARNINGS"), COLUMN.gross, y);
    right(tr("FLEET FEE (-)"), COLUMN.fee, y);
    right(tr("VAT (INCL.)"), COLUMN.tax, y);
    right(tr("NET PAYOUT"), COLUMN.net, y);
    return top + HEAD_HEIGHT;
  };

  const dates = new Map((payout.orderIds ?? []).map((order) => [order.orderId, order.createdAt]));
  let y = tableHead(fleetTop + fleetHeight + 18);
  rows.forEach((row) => {
    if (y + ROW_HEIGHT > PAGE_HEIGHT - LEFT) {
      doc.addPage();
      y = tableHead(LEFT);
    }
    const line = y + ROW_HEIGHT - HAIR;
    fill(LINE, LEFT, line, RIGHT, line + HAIR);

    const base = y + 12.75;
    const amount = (euros?: number, rate?: number) =>
      euros === undefined ? "-" : `${percent(rate)}${money(cents(euros))}`;
    const order = orders[row.orderId];
    font(8.25, INK);
    value(row.orderId || "-", COLUMN.id, base, COLUMN.date - 6);
    doc.text(day(dates.get(row.orderId)), COLUMN.date, base);
    right(amount(row.grossEarnings), COLUMN.gross, base);
    right(amount(row.fleetFee, order?.fleetFeeRate), COLUMN.fee, base);
    right(amount(order?.vat, order?.vatRate), COLUMN.tax, base);
    font(8.25, INK, true);
    right(amount(row.riderSlice), COLUMN.net, base);
    y += ROW_HEIGHT;
  });

  // ---- Totals ----
  const items = payout.breakdown ?? [];
  const sum = (pick: (item: (typeof items)[number]) => number | undefined) =>
    items.reduce((total, item) => total + cents(pick(item)), 0);
  const total = cents(payout.totalAmount);
  const matches = items.length > 0 && sum((item) => item.riderSlice) === total;
  // A total with one order's VAT missing would be wrong, so then it is "-".
  const allTaxes = items.length > 0 && items.every((item) => orders[item.orderId]?.vat !== undefined);

  /** The rate, when it is the same for every order. */
  const commonRate = (key: "vatRate" | "fleetFeeRate") => {
    const rates = new Set(items.map((item) => orders[item.orderId]?.[key]));
    return rates.size === 1 ? [...rates][0] : undefined;
  };

  let top = y + 18;
  if (top + TOTALS_HEIGHT + (matches ? 0 : NOTE_HEIGHT) > PAGE_HEIGHT - LEFT) {
    doc.addPage();
    top = LEFT;
  }
  const boxLeft = 317.25;
  const boxWidth = RIGHT - boxLeft;
  doc.setFillColor(LINE);
  doc.roundedRect(boxLeft, top, boxWidth, TOTALS_HEIGHT, 6, 6, "F");
  clipped(
    () => doc.rect(boxLeft, top, boxWidth, 4, null),
    () => {
      doc.setFillColor(PINK);
      doc.roundedRect(boxLeft, top, boxWidth, TOTALS_HEIGHT, 6, 6, "F");
    },
  );
  doc.setFillColor(SOFT);
  doc.roundedRect(boxLeft + HAIR, top + 2.25, boxWidth - 1.5, TOTALS_HEIGHT - 3, 5.25, 4.5, "F");
  fill(LINE, 331.5, top + 71.25, 558, top + 72);
  (
    [
      ["Gross earnings", items.length ? money(sum((item) => item.grossEarnings)) : "-"],
      [
        "VAT included in gross earnings",
        allTaxes ? percent(commonRate("vatRate")) + money(sum((item) => orders[item.orderId]?.vat)) : "-",
      ],
      [
        "Fleet fee (-)",
        items.length
          ? percent(commonRate("fleetFeeRate")) + money(sum((item) => item.fleetFee))
          : "-",
      ],
    ] as const
  ).forEach(([label, content], index) => {
    const base = top + 24.75 + index * 18;
    font(9, index === 1 ? GREY : INK);
    doc.text(tr(label), 331.5, base);
    right(content, 557.1, base);
  });
  font(15, PINK, true);
  doc.text(tr(method === "BANK_TRANSFER" ? "Bank Transferred" : "Amount Paid"), 331.5, top + 93.75);
  right(money(total), 556.75, top + 93.75);

  if (!matches) {
    const noteTop = top + TOTALS_HEIGHT + 10.87;
    doc.setLineWidth(HAIR);
    doc.setDrawColor(LINE);
    doc.setFillColor(SOFT);
    doc.roundedRect(24.37, noteTop, 547.5, 22.5, 4.13, 4.13, "FD");
    font(8.25, DARK_PINK);
    doc.text(
      tr("Note: the orders above do not add up to the amount paid. The amount paid is the correct one."),
      33.75,
      noteTop + 13.88,
    );
  }
  return doc;
}
