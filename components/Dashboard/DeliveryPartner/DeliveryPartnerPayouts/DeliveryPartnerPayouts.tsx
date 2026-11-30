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
import { generatePayoutPDF } from "@/utils/pdf/generatePayoutPDF";
import { getSinglePayout } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import type { TRiderSettlement as TRiderSettlementDetails } from "@/types/payout.type";
import { toast } from "sonner";

interface IProps {
    partners: TDeliveryPartner[];
    payouts: { data: TRiderSettlement[]; meta?: TMeta };
}

const DeliveryPartnerPayouts = ({ payouts }: IProps) => {
    const { t } = useTranslation();
    const lang = useStore((state) => state.lang);
    const router = useRouter();

    const sortOptions = getSortOptions(t);

    // The list has the orders and the fleet manager only as ids, so the
    // statement is made from the payout's full details.
    const downloadStatement = async (row: TRiderSettlement) => {
        const toastId = toast.loading(t("statement_preparing"));
        try {
            const payout = (await getSinglePayout(row._id)) as Partial<TRiderSettlementDetails>;
            if (!payout?._id) throw new Error("Payout details not loaded");
            generatePayoutPDF(payout as TRiderSettlementDetails, t, lang);
            toast.success(t("statement_done"), { id: toastId });
        } catch (error) {
            console.error("Statement download failed:", error);
            toast.error(t("statement_failed"), { id: toastId });
        }
    };

    const columns = getRiderSettlementColumns({
        t,
        onViewDetails: (row) => {
            const id = row.payoutId || row._id;
            router.push(`/agent/delivery-partner-payouts/${id}`);
        },
        onDownloadStatement: downloadStatement,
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