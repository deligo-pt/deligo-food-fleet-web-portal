import "server-only";

import { getFleetManagerInfo } from "@/services/getFleetManagerInfo/getFleetManagerInfo";
import type { TDeliveryPartner } from "@/types/delivery-partner.type";
import type { TFleetManager } from "@/types/fleet-manager.type";
import type { TRiderSettlement } from "@/types/payout.type";
import { getDeliveryPartnerOrders } from "../order&deliveries/partnerOrders";
import { getDeliveryPartnerDetails, getSinglePayout } from "./deliveryPartner";

const ORDERS_PER_PAGE = 100;
/** A rider with a long history: stop looking for old orders after this. */
const MAX_ORDER_PAGES = 10;

const cents = (value?: number) => Math.round((Number(value) || 0) * 100);

/** What the payout doesn't say about an order. Rates are percentages. */
export type TInvoiceOrder = {
  /** The VAT inside the order's gross earnings, in euros. */
  vat?: number;
  vatRate?: number;
  /** Taken on the earnings before VAT. */
  fleetFeeRate?: number;
};

export type TRiderInvoice = {
  payout: TRiderSettlement;
  /** Empty when the rider or the fleet could not be read: shown as "-". */
  rider: Partial<TDeliveryPartner>;
  fleet: Partial<TFleetManager>;
  /** By orderId. */
  orders: Record<string, TInvoiceOrder>;
};

/**
 * The VAT and the rates of each order. The payout doesn't carry them, and a
 * fleet manager can only list orders (there is no single-order request for
 * this role), so the rider's orders are read page by page until all are found.
 *
 * The VAT is read from `delivery`: for a fleet manager the API leaves
 * `payoutSummary.rider` out. Both were equal on all 56 delivered orders,
 * free delivery included (27 Dec 2026).
 * TODO(backend): drop this once `breakdown[]` carries the VAT and the rates.
 */
const getInvoiceOrders = async (payout: TRiderSettlement) => {
  const orders: Record<string, TInvoiceOrder> = {};
  const missing = new Map((payout.breakdown ?? []).map((item) => [item.orderId, item]));

  for (let page = 1; missing.size > 0 && page <= MAX_ORDER_PAGES; page++) {
    const result = await getDeliveryPartnerOrders(payout.deliveryPartnerId?._id, {
      page: String(page),
      limit: String(ORDERS_PER_PAGE),
    });
    if (!result.success) break;

    result.data.forEach((order) => {
      const item = missing.get(order.orderId);
      if (!item) return;
      const { delivery, payoutSummary } = order;
      const fleet = payoutSummary?.fleet;
      orders[order.orderId] = {
        // Only when they belong to these very amounts.
        ...(cents(delivery?.totalDeliveryCharge) === cents(item.grossEarnings) && {
          vat: delivery.vatAmount,
          vatRate: delivery.vatRate,
        }),
        ...(cents(fleet?.fee) === cents(item.fleetFee) && { fleetFeeRate: fleet?.rate }),
      };
      missing.delete(order.orderId);
    });

    if (page >= (result.meta?.totalPage ?? 1)) break;
  }
  return orders;
};

/** Everything on a rider payout's invoice. Null until the payout is paid. */
export const getRiderInvoice = async (id: string): Promise<TRiderInvoice | null> => {
  const payout = (await getSinglePayout(id)) as TRiderSettlement;
  if (!payout?._id || payout.status !== "PAID") return null;

  const [rider, fleet, orders] = await Promise.all([
    getDeliveryPartnerDetails(payout.deliveryPartnerId?.userId),
    getFleetManagerInfo(),
    getInvoiceOrders(payout),
  ]);

  return {
    payout,
    rider: rider ?? {},
    fleet: fleet?.data?.existingFleetManager ?? {},
    orders,
  };
};
