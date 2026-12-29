import { serverFetch } from "@/lib/serverFetch";
import type { TOrderEarning, TOrderEarnings } from "@/types/order-earnings.type";
import { catchAsync } from "@/utils/catchAsync";

/** The API refuses more. */
const PAGE_SIZE = 100;

/**
 * What the fleet and the rider earn on every order, all pages. The API has no
 * status filter or search, so the caller matches it to its orders by `orderId`.
 * Null when any page fails: part of the list would show wrong totals.
 */
export const getOrderEarnings = async (): Promise<TOrderEarnings | null> => {
  const load = (page: number) =>
    catchAsync(() =>
      serverFetch.get(`/payouts/order-earnings?limit=${PAGE_SIZE}&page=${page}`, { cache: "no-store" }),
    );

  const first = await load(1);
  if (!first.success || !first.data?.summary || !Array.isArray(first.data.orders)) return null;

  const orders: TOrderEarning[] = [...first.data.orders];
  const pages = Number(first.meta?.totalPage) || 1;
  for (let page = 2; page <= pages; page++) {
    const result = await load(page);
    if (!result.success || !Array.isArray(result.data?.orders)) return null;
    orders.push(...result.data.orders);
  }
  return { summary: first.data.summary, orders };
};
