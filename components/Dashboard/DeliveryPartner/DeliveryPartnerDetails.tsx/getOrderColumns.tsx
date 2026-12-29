import { formatPrice } from "@/utils/formatPrice";
import { format } from "date-fns";
import {
    CalendarIcon,
    CheckCircleIcon,
    CheckLine,
    EuroIcon,
    HashIcon,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { TOrder } from "@/types/order-deliveries";
import { riderEarning, riderPayoutState, type RiderPayoutState } from "@/utils/riderPayout";
import { Column } from "@/components/common/ReusableTable/ReusableTable";

type TFunction = (key: string) => string;

interface GetOrderColumnsParams {
    t: TFunction;
    /** Orders in payouts that are not settled yet. */
    inPayout: string[];
    selectedIds: string[];
    /** False: nothing can be ticked. */
    canPay: boolean;
    onToggleSelect: (order: TOrder) => void;
}

const PAYOUT_STATE: Record<RiderPayoutState, [string, string] | null> = {
    NONE: null,
    WAITING: ["ad_settle_waiting", "bg-gray-100 text-gray-600"],
    READY: ["ad_settle_ready", "bg-blue-50 text-blue-700"],
    IN_PAYOUT: ["rp_to_settle", "bg-amber-50 text-amber-700"],
    PAID: ["ad_payout_paid", "bg-green-50 text-green-700"],
};

export function getOrderColumns({
    t,
    inPayout,
    selectedIds,
    canPay,
    onToggleSelect,
}: GetOrderColumnsParams): Column<TOrder>[] {
    const columns: Column<TOrder>[] = [];

    // Only an order the fleet can pay now has a tick box.
    columns.push({
        header: <div className="w-6" />,
        className: "w-10",
        accessor: (order) =>
            canPay && riderPayoutState(order, inPayout) === "READY" ? (
                <Checkbox
                    checked={selectedIds.includes(order._id)}
                    onCheckedChange={() => onToggleSelect(order)}
                    aria-label={`${t("select")} ${order.orderId}`}
                    className="border-foreground/60 data-[state=checked]:bg-[#DC3173] data-[state=checked]:border-[#DC3173]"
                />
            ) : null,
    });

    columns.push(
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <HashIcon className="w-4" />
                    {t("order_id")}
                </div>
            ),
            accessor: "orderId",
        },
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <CalendarIcon className="w-4" />
                    {t("date")}
                </div>
            ),
            accessor: (order) => format(order.createdAt, "do MMM yyyy"),
        },
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <CheckCircleIcon className="w-4" />
                    {t("order_status")}
                </div>
            ),
            accessor: (order) =>
                order.orderStatus
                    ?.split("_")
                    ?.map(
                        (word) => word.charAt(0) + word.slice(1)?.toLowerCase()
                    )
                    ?.join(" "),
        },
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <CheckLine className="w-4" />
                    {t("refund_status")}
                </div>
            ),
            accessor: (order) =>
                order.refundStatus
                    ?.split("_")
                    ?.map(
                        (word) => word.charAt(0) + word.slice(1)?.toLowerCase()
                    )
                    ?.join(" "),
        },
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <EuroIcon className="w-4" />
                    {t("ad_rider_earning")}
                </div>
            ),
            accessor: (order) =>
                `€${formatPrice(riderEarning(order))}`,
        },
        {
            header: (
                <div className="text-[#DC3173] flex gap-2 items-center">
                    <EuroIcon className="w-4" />
                    {t("rp_rider_payout")}
                </div>
            ),
            accessor: (order) => {
                const state = PAYOUT_STATE[riderPayoutState(order, inPayout)];
                return state ? (
                    <span className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${state[1]}`}>{t(state[0])}</span>
                ) : "—";
            },
        }
    );

    return columns;
}