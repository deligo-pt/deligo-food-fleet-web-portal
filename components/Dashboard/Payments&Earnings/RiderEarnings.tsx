"use client";

import DashboardPageHeader from "@/components/common/DashboardPageHeader/DashboardPageHeader";
import FleetEarningsCard from "@/components/common/FleetEarningsCard/FleetEarningsCard";
import { useTranslation } from "@/hooks/use-translation";
import { TFleetEarningsOverview } from "@/types/fleet-earnings.type";
import type { TOrderEarning, TOrderEarnings } from "@/types/order-earnings.type";
import { formatPrice } from "@/utils/formatPrice";
import { motion } from "framer-motion";
import { ArrowDownToLine, CircleCheck, Clock, SearchCheck, Users } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

interface IProps {
    /** Undefined when it could not be loaded. */
    overview?: TFleetEarningsOverview;
    /** Null when it could not be loaded. */
    earnings: TOrderEarnings | null;
}

type RiderRow = {
    key: string;
    rider: TOrderEarning["rider"];
    orders: number;
    charges: number;
    fleet: number;
    earned: number;
    ready: number;
    waiting: number;
};

const AMOUNTS = ["charges", "fleet", "earned", "ready", "waiting"] as const;

const money = (amount: number) => `€${formatPrice(Math.round(amount * 100) / 100)}`;

/** One row per rider: who can be paid now first, then A→Z. */
const byRider = (orders: TOrderEarning[]): RiderRow[] => {
    const rows = new Map<string, RiderRow>();
    for (const { rider, amounts, riderSettlement } of orders) {
        const key = rider?._id ?? "none";
        const row = rows.get(key) ?? { key, rider, orders: 0, charges: 0, fleet: 0, earned: 0, ready: 0, waiting: 0 };
        row.orders += 1;
        row.charges += amounts.deliveryPool;
        row.fleet += amounts.fleetFee;
        row.earned += amounts.riderSlice;
        if (riderSettlement.status === "READY_TO_SETTLE") row.ready += amounts.riderSlice;
        if (riderSettlement.status === "AWAITING_FLEET_PAYOUT") row.waiting += amounts.riderSlice;
        rows.set(key, row);
    }
    return [...rows.values()].sort(
        (a, b) => b.ready - a.ready || (a.rider?.name ?? "").localeCompare(b.rider?.name ?? ""),
    );
};

const RiderEarnings = ({ overview, earnings }: IProps) => {
    const { t } = useTranslation();
    const summary = earnings?.summary;
    const riders = useMemo(() => byRider(earnings?.orders ?? []), [earnings]);
    const total = (key: "orders" | (typeof AMOUNTS)[number]) => riders.reduce((sum, row) => sum + row[key], 0);

    const cards: { title: string; amount?: number; Icon: React.ElementType; color: string; bgColor: string }[] = [
        { title: "total_rider_payable", amount: overview?.totalRiderPayable, Icon: Users, color: "text-indigo-600", bgColor: "bg-indigo-100" },
        { title: "ad_sum_ready", amount: summary?.readyToSettle, Icon: ArrowDownToLine, color: "text-blue-600", bgColor: "bg-blue-100" },
        { title: "re_waiting", amount: summary?.awaitingFleetPayout, Icon: Clock, color: "text-amber-600", bgColor: "bg-amber-100" },
        { title: "ad_under_review", amount: summary?.underReview, Icon: SearchCheck, color: "text-violet-600", bgColor: "bg-violet-100" },
        { title: "total_settled_to_riders", amount: overview?.totalSettledToRiders, Icon: CircleCheck, color: "text-teal-600", bgColor: "bg-teal-100" },
    ];

    return (
        <div>
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                <DashboardPageHeader title={t("rider_earnings")} desc={t("re_desc")} />
            </motion.div>

            {(!overview || !earnings) && (
                <p role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {t("eo_load_failed")}
                </p>
            )}

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mt-10 mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-5"
                data-testid="re-cards"
            >
                {cards.map(({ title, amount, ...card }) => (
                    <FleetEarningsCard
                        key={title}
                        {...card}
                        title={t(title)}
                        value={amount === undefined ? "—" : money(amount)}
                    />
                ))}
            </motion.div>

            {earnings && (
                <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm" data-testid="re-riders">
                    <h2 className="px-5 py-4 font-semibold text-gray-900">{t("re_by_rider")}</h2>
                    {riders.length === 0 ? (
                        <p className="px-5 pb-6 text-center italic text-gray-500">{t("no_earnings_to_show")}</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-225 text-sm">
                                <thead>
                                    <tr className="border-t border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400">
                                        <th className="px-5 py-2.5 font-medium">{t("re_rider")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("orders")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("re_charges")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("ad_fleet_earning")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("ad_rider_earning")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("ad_settle_ready")}</th>
                                        <th className="px-5 py-2.5 text-right font-medium">{t("ad_settle_waiting")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {riders.map(({ key, rider, orders, ...row }) => {
                                        const inFleet = rider && !rider.isDeleted && rider.isCurrentMember;
                                        return (
                                            <tr key={key} className="border-t border-gray-100 hover:bg-gray-50/60">
                                                <td className="px-5 py-3">
                                                    {inFleet ? (
                                                        <Link
                                                            href={`/agent/delivery-partners/${rider.userId}`}
                                                            className="font-medium text-gray-900 hover:text-[#DC3173] hover:underline"
                                                        >
                                                            {rider.name || rider.userId}
                                                        </Link>
                                                    ) : (
                                                        <span className="font-medium text-gray-900">
                                                            {rider ? rider.name || rider.userId : t("ad_no_rider")}
                                                        </span>
                                                    )}
                                                    {rider && (
                                                        <div className="text-xs text-gray-400">
                                                            #{rider.userId}
                                                            {!inFleet && ` · ${t("re_left_fleet")}`}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3 text-right tabular-nums">{orders}</td>
                                                <td className="px-5 py-3 text-right tabular-nums">{money(row.charges)}</td>
                                                <td className="px-5 py-3 text-right tabular-nums">{money(row.fleet)}</td>
                                                <td className="px-5 py-3 text-right font-semibold tabular-nums text-[#DC3173]">{money(row.earned)}</td>
                                                <td className={`px-5 py-3 text-right tabular-nums ${row.ready > 0 ? "font-semibold text-blue-700" : "text-gray-400"}`}>
                                                    {money(row.ready)}
                                                </td>
                                                <td className={`px-5 py-3 text-right tabular-nums ${row.waiting > 0 ? "text-amber-700" : "text-gray-400"}`}>
                                                    {money(row.waiting)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t border-gray-200 bg-gray-50 font-semibold text-gray-900">
                                        <td className="px-5 py-3">{t("ad_grand_total")}</td>
                                        <td className="px-5 py-3 text-right tabular-nums">{total("orders")}</td>
                                        {AMOUNTS.map((key) => (
                                            <td key={key} className="px-5 py-3 text-right tabular-nums">{money(total(key))}</td>
                                        ))}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
};

export default RiderEarnings;
