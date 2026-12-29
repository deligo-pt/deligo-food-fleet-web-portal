import type { TOrder } from "@/types/order-deliveries";

/**
 * Where the rider's money for one order is (29 Dec 2026):
 * WAITING (DeliGo has not paid the fleet) → READY (the fleet can start the
 * payout) → IN_PAYOUT (started, not settled) → PAID. NONE: not delivered.
 */
export type RiderPayoutState = "NONE" | "WAITING" | "READY" | "IN_PAYOUT" | "PAID";

/** `inPayout`: the `_id`s of the orders in payouts that are not settled yet. */
export const riderPayoutState = (order: TOrder, inPayout: string[]): RiderPayoutState => {
  if (order.payoutMetadata?.rider?.isSettled) return "PAID";
  if (order.orderStatus !== "DELIVERED") return "NONE";
  if (inPayout.includes(order._id)) return "IN_PAYOUT";
  return order.payoutMetadata?.fleet?.isSettled ? "READY" : "WAITING";
};

/** What the rider earns: the delivery charge with VAT, less the fleet's fee. */
export const riderEarning = (order: TOrder): number =>
  Math.round(((order.delivery?.totalDeliveryCharge ?? 0) - (order.payoutSummary?.fleet?.fee ?? 0)) * 100) / 100;
