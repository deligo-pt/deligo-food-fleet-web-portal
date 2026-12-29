import AllDeliveries from "@/components/Dashboard/Order&Deliveries/AllDeliveries";
import { getAllDeliveries } from "@/services/dashboard/order&deliveries/deliveries";
import { getOrderEarnings } from "@/services/dashboard/order&deliveries/orderEarnings";
import { queryStringFormatter } from "@/utils/formatter";

interface IProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

/** The status filter's values; DELIVERED when none is chosen, ALL for every status. */
const STATUSES = ["DELIVERED", "ON_THE_WAY", "PENDING", "CANCELED", "ALL"] as const;
const PAGE_SIZE = 500;

/**
 * All Deliveries, grouped by rider with totals (5 Dec 2026). Every order of
 * the chosen status is read (500 a page, all pages), so the rider totals and
 * the grand total cover the whole fleet, not one page.
 *
 * What the fleet and the rider earn comes from a second API (29 Dec 2026).
 */
export const AllDeliveriesPage = async ({ searchParams }: IProps) => {
  const { orderStatus, page: _page, limit: _limit, lang: _lang, ...rest } = await searchParams;
  void _page;
  void _limit;
  // The panel's language, not a filter: the API would find no orders with it.
  void _lang;
  const chosen = STATUSES.includes(orderStatus as (typeof STATUSES)[number])
    ? (orderStatus as (typeof STATUSES)[number])
    : "DELIVERED";

  // Started before the orders, so the page waits for the slower one only.
  const earningsRequest = getOrderEarnings();
  // An ended session is handled at the await below; this keeps Node from calling it unhandled.
  earningsRequest.catch(() => {});

  const orders: unknown[] = [];
  let failed = false;
  for (let page = 1; ; page++) {
    const result = await getAllDeliveries(
      queryStringFormatter({
        ...rest,
        ...(chosen === "ALL" ? {} : { orderStatus: chosen }),
        limit: String(PAGE_SIZE),
        page: String(page),
      }),
    );
    if (!result?.success) {
      failed = page === 1;
      break;
    }
    orders.push(...(result.data ?? []));
    if (page >= (Number(result.meta?.totalPage) || 1)) break;
  }

  const earnings = await earningsRequest;

  return (
    <div>
      <AllDeliveries orders={orders} earnings={earnings} status={chosen} failed={failed} />
    </div>
  );
};


export default AllDeliveriesPage;
