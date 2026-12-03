/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Distance, time and fee for the Orders & Deliveries cards (3 Dec 2026).
 *
 * The cards used to read `distance`, `estimatedDeliveryTime`,
 * `remainingDeliveryTime`, `completedDeliveryTime` and `totalFee`, which the
 * orders API (GET /orders) never sends, so every card showed "0 KM · 0 min · €0".
 * The real values live in the order's `delivery` block and `statusHistory`.
 */

const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

// "27 min", or "4 h 20 min" from an hour up.
const minutes = (m: number | null) => {
    if (m === null) return "—";
    const total = Math.max(0, Math.round(m));
    if (total < 60) return `${total} min`;
    const rest = total % 60;
    return rest ? `${Math.floor(total / 60)} h ${rest} min` : `${total / 60} h`;
};

/** "0.91 KM", from `delivery.distance` (km). */
export const deliveryDistance = (order: any): string => {
    const km = num(order?.delivery?.distance);
    return km === null ? "—" : `${km.toFixed(2).replace(/\.?0+$/, "")} KM`;
};

/** Delivery charge the customer paid, VAT included (`delivery.totalDeliveryCharge`). */
export const deliveryFee = (order: any): string =>
    (num(order?.delivery?.totalDeliveryCharge) ?? num(order?.delivery?.charge) ?? 0).toFixed(2);

/** Before pickup: the whole estimate given at checkout (`delivery.estimatedTotalMinutes`). */
export const deliveryEstimatedTime = (order: any): string =>
    minutes(num(order?.delivery?.estimatedTotalMinutes));

/** After pickup: the rider's trip estimate (`delivery.estimatedTime`). */
export const deliveryTripTime = (order: any): string =>
    minutes(num(order?.delivery?.estimatedTime) ?? num(order?.delivery?.estimatedTotalMinutes));

/** Delivered: real time from order placed to delivered, from `statusHistory`. */
export const deliveryCompletedTime = (order: any): string => {
    const history: any[] = Array.isArray(order?.statusHistory) ? order.statusHistory : [];
    const at = (status: string) => {
        const hit = history.find((h) => h?.status === status)?.timestamp;
        const ms = hit ? new Date(hit).getTime() : NaN;
        return Number.isNaN(ms) ? null : ms;
    };
    const start = at("PENDING") ?? (order?.createdAt ? new Date(order.createdAt).getTime() : null);
    const end = at("DELIVERED") ?? (order?.deliveryOtp?.verifiedAt ? new Date(order.deliveryOtp.verifiedAt).getTime() : null);
    if (start === null || end === null || Number.isNaN(start) || Number.isNaN(end) || end < start) return "—";
    return minutes((end - start) / 60000);
};
