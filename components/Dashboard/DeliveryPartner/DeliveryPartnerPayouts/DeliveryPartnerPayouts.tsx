"use client";

import DashboardPageHeader from "@/components/common/DashboardPageHeader/DashboardPageHeader";
import AllFilters from "@/components/Filtering/AllFilters";
import { useTranslation } from "@/hooks/use-translation";
import { useStore } from "@/store/store";
import { getSortOptions } from "@/utils/sortOptions";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { TMeta } from "@/types";
import { TDeliveryPartner } from "@/types/delivery-partner.type";
import ReusableTable from "@/components/common/ReusableTable/ReusableTable";
import {
    getRiderSettlementColumns,
    TRiderSettlement,
} from "./getRiderSettlementColumns";
import ExportPayouts from "./ExportPayouts";
import ReadyToPay from "./ReadyToPay";
import type { TReadyToPay } from "@/services/dashboard/deliveryPartner/readyToPay";
import { toast } from "sonner";

interface IProps {
    partners: TDeliveryPartner[];
    /** Null when it could not be loaded. */
    ready: TReadyToPay | null;
    payouts: { data: TRiderSettlement[]; meta?: TMeta };
}

const DeliveryPartnerPayouts = ({ payouts, ready }: IProps) => {
    const { t } = useTranslation();
    const lang = useStore((state) => state.lang);
    const router = useRouter();

    const sortOptions = getSortOptions(t);

    // Fetched rather than opened, so a failure shows here and not on a blank page.
    const downloadInvoice = async (row: TRiderSettlement) => {
        const toastId = toast.loading(t("invoice_preparing"));
        try {
            const res = await fetch(
                `/agent/delivery-partner-payouts/${encodeURIComponent(row._id)}/invoice?lang=${lang}`,
            );
            // An ended session answers with the login page.
            if (!res.ok || res.headers.get("content-type") !== "application/pdf") {
                throw new Error(`Invoice request failed (${res.status})`);
            }
            const url = URL.createObjectURL(await res.blob());
            const link = document.createElement("a");
            link.href = url;
            link.download = `INV-${row._id.slice(-8).toUpperCase()}.pdf`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            toast.success(t("invoice_done"), { id: toastId });
        } catch (error) {
            console.error("Invoice download failed:", error);
            toast.error(t("invoice_failed"), { id: toastId });
        }
    };

    const columns = getRiderSettlementColumns({
        t,
        onViewDetails: (row) => {
            const id = row.payoutId || row._id;
            router.push(`/agent/delivery-partner-payouts/${id}`);
        },
        onDownloadInvoice: downloadInvoice,
    });

    return (
        <>
            <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
            >
                <DashboardPageHeader
                    title={t("delivery_partner_payouts")}
                    desc={t("manage_all_delivery_partner_payouts_history")}
                />
            </motion.div>

            <ReadyToPay ready={ready} />

            <h2 className="mb-3 text-lg font-semibold text-gray-900">{t("rp_history")}</h2>
            <AllFilters
                sortOptions={sortOptions}
                actions={<ExportPayouts disabled={!payouts?.data?.length} />}
            />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white shadow-md rounded-2xl p-4 md:p-6 mb-2 overflow-x-auto"
            >
                <ReusableTable<TRiderSettlement>
                    data={payouts?.data || []}
                    meta={payouts?.meta}
                    columns={columns}
                    getRowKey={(row) => row._id}
                    emptyMessage={t("no_payouts_found")}
                    showSerial
                    getRowClassName={(row) => {
                        if (row.status === "PENDING") return "bg-amber-50/40";
                        if (row.status === "FAILED") return "bg-red-50/30";
                        return undefined;
                    }}
                />
            </motion.div>
        </>
    );
};

export default DeliveryPartnerPayouts;