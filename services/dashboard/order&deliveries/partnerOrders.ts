import type { TMeta } from "@/types";
import type { TOrder } from "@/types/order-deliveries";
import { getAllOrders } from "./deliveries";

const MAX_LIMIT = 100;

/**
 * One page of a single rider's orders, filtered and paged by the API
 * (`GET /orders?deliveryPartnerId=`, the rider's `_id`, measured 1 Dec 2026).
 *
 * Payouts start from this list, so a page holding another rider's order (the
 * API ignored the filter until 30 Nov) fails rather than being shown.
 */
export const getDeliveryPartnerOrders = async (
  partnerId: string | undefined,
  query: { page?: string; limit?: string },
): Promise<{ success: boolean; data: TOrder[]; meta: TMeta }> => {
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(query.limit)) || 10));
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const none = { data: [], meta: { page: 1, limit, total: 0, totalPage: 0 } };
  if (!partnerId) return { success: false, ...none };

  const load = (pageNumber: number) =>
    getAllOrders(
      new URLSearchParams({
        deliveryPartnerId: partnerId,
        limit: String(limit),
        page: String(pageNumber),
      }).toString(),
    );

  let result = await load(page);
  // Past the end (an old link, or a larger page size): show the last page.
  const lastPage = result.meta?.totalPage ?? 0;
  if (result.success && lastPage > 0 && page > lastPage) result = await load(lastPage);
  if (!result.success || !Array.isArray(result.data)) return { success: false, ...none };

  const orders = result.data as TOrder[];
  if (orders.some((order) => order.deliveryPartnerId?._id !== partnerId)) {
    return { success: false, ...none };
  }

  return { success: true, data: orders, meta: result.meta ?? none.meta };
};
