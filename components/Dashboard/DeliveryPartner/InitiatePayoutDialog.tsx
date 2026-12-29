"use client";

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { initiateRiderPayout } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import { formatPrice } from "@/utils/formatPrice";
import { useState } from "react";
import { toast } from "sonner";

export type TOrderToPay = { _id: string; orderId: string; amount: number };

interface IProps {
    /** Null: closed. */
    payout: { riderId: string; riderName: string; orders: TOrderToPay[] } | null;
    onClose: () => void;
    onDone: () => void;
}

const money = (amount: number) => `€${formatPrice(Math.round(amount * 100) / 100)}`;

/** Shows who gets how much for which orders before the payout is created. */
export default function InitiatePayoutDialog({ payout, onClose, onDone }: IProps) {
    const { t } = useTranslation();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const submit = async () => {
        if (!payout) return;
        setIsSubmitting(true);
        const toastId = toast.loading(t("rp_creating"));
        try {
            const result = await initiateRiderPayout({
                deliveryPartnerId: payout.riderId,
                orderIds: payout.orders.map((order) => order._id),
            });
            if (!result.success) {
                toast.error(result.message || t("rp_failed"), { id: toastId });
                return;
            }
            toast.success(t("rp_created"), { id: toastId });
            onDone();
        } catch {
            toast.error(t("rp_failed"), { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AlertDialog open={!!payout} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
            <AlertDialogContent className="max-h-[calc(100dvh-1rem)] overflow-y-auto">
                <AlertDialogHeader>
                    <AlertDialogTitle>{t("rp_confirm_title")}</AlertDialogTitle>
                    <AlertDialogDescription>{t("rp_confirm_desc")}</AlertDialogDescription>
                </AlertDialogHeader>
                {payout && (
                    <div className="rounded-xl border border-gray-200 text-sm" data-testid="rp-summary">
                        <div className="flex justify-between gap-4 px-4 py-3">
                            <span className="text-gray-500">{t("delivery_partner")}</span>
                            <span className="font-semibold text-gray-900">{payout.riderName}</span>
                        </div>
                        <ul className="max-h-48 overflow-y-auto border-t border-gray-100 px-4 py-2">
                            {payout.orders.map((order) => (
                                <li key={order._id} className="flex justify-between gap-4 py-1">
                                    <span className="font-mono text-xs text-gray-600">{order.orderId}</span>
                                    <span className="tabular-nums">{money(order.amount)}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="flex justify-between gap-4 border-t border-gray-200 bg-gray-50 px-4 py-3 font-semibold">
                            <span>{t("rp_rider_gets")}</span>
                            <span className="tabular-nums text-[#DC3173]">
                                {money(payout.orders.reduce((sum, order) => sum + order.amount, 0))}
                            </span>
                        </div>
                    </div>
                )}
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isSubmitting}>{t("cancel")}</AlertDialogCancel>
                    <Button onClick={submit} disabled={isSubmitting} className="bg-[#DC3173] text-white hover:bg-[#DC3173]/90">
                        {isSubmitting ? t("processing") : t("initiate_payout")}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
