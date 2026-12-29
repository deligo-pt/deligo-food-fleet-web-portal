"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { CalendarClock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import ReusableTable from "@/components/common/ReusableTable/ReusableTable";
import PaginationComponent from "@/components/Filtering/PaginationComponent";
import SearchFilter from "@/components/Filtering/SearchFilter";
import { getOrderColumns } from "./getOrderColumns";
import { TOrder } from "@/types/order-deliveries";
import { useTranslation } from "@/hooks/use-translation";
import DeliveryPartnerSection from "./DeliveryPartnerSection";
import InitiatePayoutDialog, { type TOrderToPay } from "../InitiatePayoutDialog";
import { formatPrice } from "@/utils/formatPrice";
import { riderEarning, riderPayoutState } from "@/utils/riderPayout";
import { TMeta } from "@/types";

interface Props {
    orderResult: {
        success?: boolean;
        data: TOrder[];
        meta: TMeta;
    };
    /** Orders in payouts that are not settled yet; null when unknown. */
    inPayout: string[] | null;
    deliveryPartnerId: string;
    riderName: string;
}

export default function DeliveryPartnerOrdersSection({
    orderResult,
    inPayout,
    deliveryPartnerId,
    riderName,
}: Props) {
    const { t } = useTranslation();
    const router = useRouter();
    const searchParams = useSearchParams();
    const onlyReady = searchParams.get("payout") === "ready";

    // Changing page or filter: the table shows its loader meanwhile.
    const pageTransition = useTransition();

    // Kept while changing page, so orders of several pages can be paid together.
    const [selected, setSelected] = useState<TOrderToPay[]>([]);
    const [isConfirming, setIsConfirming] = useState(false);

    // From the payouts page (#orders): the section opens with an animation, so go there after it.
    const section = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (window.location.hash !== "#orders") return;
        const timer = setTimeout(() => section.current?.scrollIntoView({ block: "start" }), 400);
        return () => clearTimeout(timer);
    }, []);

    const orders = orderResult?.data ?? [];
    const readyOrders = inPayout
        ? orders.filter((order) => riderPayoutState(order, inPayout) === "READY")
        : [];
    const total = selected.reduce((sum, order) => sum + order.amount, 0);

    const toPay = (order: TOrder): TOrderToPay => ({
        _id: order._id,
        orderId: order.orderId,
        amount: riderEarning(order),
    });

    const toggleSelect = (order: TOrder) =>
        setSelected((prev) =>
            prev.some((one) => one._id === order._id)
                ? prev.filter((one) => one._id !== order._id)
                : [...prev, toPay(order)]
        );

    const selectAllReady = () =>
        setSelected((prev) => [
            ...prev,
            ...readyOrders.filter((order) => !prev.some((one) => one._id === order._id)).map(toPay),
        ]);

    const chooseFilter = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "ready") params.set("payout", "ready");
        else params.delete("payout");
        params.delete("page");
        pageTransition[1](() => router.push(`?${params.toString()}`, { scroll: false }));
    };

    const columns = getOrderColumns({
        t,
        inPayout: inPayout ?? [],
        selectedIds: selected.map((order) => order._id),
        canPay: inPayout !== null,
        onToggleSelect: toggleSelect,
    });

    return (
        <DeliveryPartnerSection
            title={t("rp_orders_and_payout")}
            icon={<CalendarClock />}
            defaultOpen={onlyReady || searchParams.has("searchTerm") || searchParams.has("page")}
        >
            <div ref={section} className="scroll-mt-32" data-testid="rider-orders">
                <div className="my-2 flex flex-wrap items-center gap-3">
                    <SearchFilter placeholder={t("rp_search_order")} keepScroll />
                    <div className="w-52">
                        <Select value={onlyReady ? "ready" : "all"} onValueChange={chooseFilter} disabled={pageTransition[0]}>
                            <SelectTrigger className="w-full" aria-label={t("rp_rider_payout")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("all_orders")}</SelectItem>
                                <SelectItem value="ready">{t("ad_settle_ready")}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
                        {selected.length > 0 ? (
                            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                                {t("deselect")}
                            </Button>
                        ) : (
                            readyOrders.length > 0 && (
                                <Button variant="ghost" size="sm" onClick={selectAllReady}>
                                    {t("rp_select_ready")} ({readyOrders.length})
                                </Button>
                            )
                        )}
                        <Button
                            disabled={selected.length === 0}
                            onClick={() => setIsConfirming(true)}
                            className="bg-[#DC3173] text-white hover:bg-[#DC3173]/90"
                        >
                            {t("initiate_payout")}
                            {selected.length > 0 && ` (${selected.length}) · €${formatPrice(Math.round(total * 100) / 100)}`}
                        </Button>
                    </div>
                </div>
                <p className={`mb-3 text-xs ${inPayout ? "text-gray-500" : "text-amber-700"}`}>
                    {t(inPayout ? "rp_orders_hint" : "rp_load_failed")}
                </p>
                <section>
                    <ReusableTable
                        data={orders}
                        meta={orderResult?.meta}
                        columns={columns}
                        getRowKey={(row) => row._id as string}
                        isRefreshing={pageTransition[0]}
                        emptyMessage={t(
                            orderResult?.success === false ? "orders_load_failed" : onlyReady ? "rp_none_ready" : "no_orders_found"
                        )}
                    />

                    {!!orderResult?.meta?.totalPage && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="px-4 md:px-6"
                        >
                            <PaginationComponent
                                totalPages={orderResult.meta.totalPage as number}
                                keepScroll
                                transition={pageTransition}
                            />
                        </motion.div>
                    )}
                </section>
            </div>

            <InitiatePayoutDialog
                payout={isConfirming ? { riderId: deliveryPartnerId, riderName, orders: selected } : null}
                onClose={() => setIsConfirming(false)}
                onDone={() => {
                    setIsConfirming(false);
                    setSelected([]);
                    // The new payout is there, ready to settle.
                    router.push("/agent/delivery-partner-payouts");
                }}
            />
        </DeliveryPartnerSection>
    );
}
