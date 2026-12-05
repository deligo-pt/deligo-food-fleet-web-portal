import AllDeliveries from "@/components/Dashboard/Order&Deliveries/AllDeliveries";
import { getAllDeliveries } from "@/services/dashboard/order&deliveries/deliveries";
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
 */
export const AllDeliveriesPage = async ({ searchParams }: IProps) => {
  const { orderStatus, page: _page, limit: _limit, ...rest } = await searchParams;
  void _page;
  void _limit;
  const chosen = STATUSES.includes(orderStatus as (typeof STATUSES)[number])
    ? (orderStatus as (typeof STATUSES)[number])
    : "DELIVERED";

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

  return (
    <div>
      <AllDeliveries orders={orders} status={chosen} failed={failed} />
    </div>
  );
};


export default AllDeliveriesPage;
