import type { TRiderSettlement } from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerPayouts/getRiderSettlementColumns";
import { serverFetch } from "@/lib/serverFetch";
import type { TOrder } from "@/types/order-deliveries";
import { catchAsync } from "@/utils/catchAsync";
import { riderEarning, riderPayoutState } from "@/utils/riderPayout";

/** Every page of a list; null when any page fails, as part of it would mislead. */
const loadAll = async <T>(path: string, query: Record<string, string>, limit: number): Promise<T[] | null> => {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({ ...query, limit: String(limit), page: String(page) });
    const result = await catchAsync(() => serverFetch.get(`${path}?${params}`, { cache: "no-store" }));
    if (!result.success || !Array.isArray(result.data)) return null;
    rows.push(...result.data);
    if (page >= (Number(result.meta?.totalPage) || 1)) return rows;
  }
};

/** Orders in payouts that were started but not settled yet; null when unknown. */
export const getOrdersInPayout = async (): Promise<string[] | null> => {
  const payouts = await loadAll<TRiderSettlement>("/payouts/fleet/rider-settlements", { status: "PENDING" }, 100);
  return payouts && payouts.flatMap((payout) => payout.orderIds ?? []);
};

export type TRiderToPay = {
  _id: string;
  userId: string;
  name: string;
  photo?: string;
  orders: { _id: string; orderId: string; amount: number }[];
  total: number;
};

export type TReadyToPay = {
  riders: TRiderToPay[];
  /** Delivered, but DeliGo has not paid the fleet yet. */
  waiting: { orders: number; total: number };
};

/** Riders the fleet can pay now, the largest amount first; null when it could not be loaded. */
export const getReadyToPay = async (): Promise<TReadyToPay | null> => {
  const [orders, inPayout] = await Promise.all([
    loadAll<TOrder>("/orders", { orderStatus: "DELIVERED", "payoutMetadata.rider.isSettled": "false" }, 500),
    getOrdersInPayout(),
  ]);
  if (!orders || !inPayout) return null;

  const riders = new Map<string, TRiderToPay>();
  const waiting = { orders: 0, total: 0 };
  for (const order of orders) {
    const rider = order.deliveryPartnerId;
    const amount = riderEarning(order);
    const state = riderPayoutState(order, inPayout);
    if (state === "WAITING") {
      waiting.orders += 1;
      waiting.total += amount;
    }
    if (state !== "READY" || !rider) continue;
    const row = riders.get(rider._id) ?? {
      _id: rider._id,
      userId: rider.userId,
      name: `${rider.name?.firstName ?? ""} ${rider.name?.lastName ?? ""}`.trim() || rider.userId,
      photo: rider.profilePhoto,
      orders: [],
      total: 0,
    };
    row.orders.push({ _id: order._id, orderId: order.orderId, amount });
    row.total += amount;
    riders.set(rider._id, row);
  }
  return { riders: [...riders.values()].sort((a, b) => b.total - a.total), waiting };
};
