"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import type { TReadyToPay, TRiderToPay } from "@/services/dashboard/deliveryPartner/readyToPay";
import { formatPrice } from "@/utils/formatPrice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import InitiatePayoutDialog from "../InitiatePayoutDialog";

const money = (amount: number) => `€${formatPrice(Math.round(amount * 100) / 100)}`;

/** The riders the fleet can pay now: the step before a payout is in the list below. */
export default function ReadyToPay({ ready }: { ready: TReadyToPay | null }) {
    const { t } = useTranslation();
    const router = useRouter();
    const [chosen, setChosen] = useState<TRiderToPay | null>(null);
    const count = (n: number) => `${n} ${n === 1 ? t("ad_order_one") : t("ad_orders")}`;

    return (
        <section className="mb-6 rounded-2xl bg-white p-4 shadow-md md:p-6" data-testid="ready-to-pay">
            <h2 className="text-lg font-semibold text-gray-900">{t("rp_title")}</h2>
            <p className="mt-1 text-sm text-gray-500">{t("rp_desc")}</p>

            {!ready ? (
                <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {t("rp_load_failed")}
                </p>
            ) : ready.riders.length === 0 ? (
                <p className="mt-4 rounded-xl bg-gray-50 px-4 py-5 text-center text-sm text-gray-500">{t("rp_empty")}</p>
            ) : (
                <ul className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-200">
                    {ready.riders.map((rider) => (
                        <li key={rider._id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
                            <div className="flex min-w-48 flex-1 items-center gap-3">
                                <Avatar>
                                    <AvatarImage src={rider.photo} alt="" />
                                    <AvatarFallback>{rider.name.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <div className="text-sm font-semibold">{rider.name}</div>
                                    <div className="text-xs text-gray-400">{rider.userId}</div>
                                </div>
                            </div>
                            <Link
                                href={`/agent/delivery-partners/${rider.userId}?payout=ready#orders`}
                                className="text-sm text-gray-600 underline underline-offset-2 hover:text-[#DC3173]"
                            >
                                {count(rider.orders.length)}
                            </Link>
                            <div className="min-w-20 text-right text-lg font-bold tabular-nums">{money(rider.total)}</div>
                            <Button onClick={() => setChosen(rider)} className="bg-[#DC3173] text-white hover:bg-[#DC3173]/90">
                                {t("initiate_payout")}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            {!!ready?.waiting.orders && (
                <p className="mt-3 text-sm text-gray-500" data-testid="rp-waiting">
                    {t("ad_settle_waiting")}: <strong className="text-gray-700">{money(ready.waiting.total)}</strong> ·{" "}
                    {count(ready.waiting.orders)}. {t("rp_waiting_hint")}
                </p>
            )}

            <InitiatePayoutDialog
                payout={chosen && { riderId: chosen._id, riderName: chosen.name, orders: chosen.orders }}
                onClose={() => setChosen(null)}
                onDone={() => {
                    setChosen(null);
                    router.refresh();
                }}
            />
        </section>
    );
}
