import type { TMeta } from "@/types";
import type { TOrder } from "@/types/order-deliveries";
import { getAllOrders } from "./deliveries";

const PAGE_SIZE = 100;

/**
 * One page of a single rider's orders (30 Nov 2026).
 *
 * `GET /orders` ignores `deliveryPartnerId` and returns the whole fleet's
 * orders, so for now they are all loaded, filtered and paged here. Once the
 * API filters, this still works, and can become one call with page and limit.
 * Fails rather than return part of the orders.
 */
export const getDeliveryPartnerOrders = async (
  partnerId: string | undefined,
  query: { page?: string; limit?: string },
): Promise<{ success: boolean; data: TOrder[]; meta: TMeta }> => {
  const limit = Math.max(1, Math.floor(Number(query.limit)) || 10);
  const none = { data: [], meta: { page: 1, limit, total: 0, totalPage: 0 } };
  if (!partnerId) return { success: false, ...none };

  const load = (page: number) =>
    getAllOrders(`deliveryPartnerId=${partnerId}&limit=${PAGE_SIZE}&page=${page}`);

  const first = await load(1);
  if (!first.success) return { success: false, ...none };
  const pages = Math.max(1, first.meta?.totalPage ?? 1);

  const results = [first];
  // A few at a time: a large fleet must not send every page at once.
  for (let page = 2; page <= pages; page += 4) {
    const batch = Array.from({ length: Math.min(4, pages - page + 1) }, (_, i) => load(page + i));
    results.push(...(await Promise.all(batch)));
  }
  if (results.some((result) => !result.success)) return { success: false, ...none };

  const all = new Map<string, TOrder>();
  results.forEach((result) => (result.data as TOrder[]).forEach((order) => all.set(order._id, order)));
  // The list changed between two pages, so some orders were missed.
  if (all.size < (first.meta?.total ?? 0)) return { success: false, ...none };

  const orders = [...all.values()].filter((order) => order.deliveryPartnerId?._id === partnerId);
  const totalPage = Math.ceil(orders.length / limit);
  const page = Math.min(Math.max(1, Math.floor(Number(query.page)) || 1), Math.max(1, totalPage));

  return {
    success: true,
    data: orders.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: orders.length, totalPage },
  };
};
