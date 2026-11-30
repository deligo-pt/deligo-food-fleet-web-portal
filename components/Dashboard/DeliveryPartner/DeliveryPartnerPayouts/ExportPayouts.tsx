"use client";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/hooks/use-translation";
import { getAllDeliveryPartnerPayouts } from "@/services/dashboard/deliveryPartner/deliveryPartner";
import { useStore } from "@/store/store";
import { downloadPayouts, type TExportFormat } from "@/utils/payoutExport";
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2, Sheet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const FORMATS = [
    { type: "pdf", label: "PDF", icon: FileText },
    { type: "csv", label: "CSV", icon: Sheet },
    { type: "xlsx", label: "Excel", icon: FileSpreadsheet },
] as const;

/** Exports every page of the list, with the search and sort now applied. */
export default function ExportPayouts({ disabled }: { disabled?: boolean }) {
    const { t } = useTranslation();
    const lang = useStore((state) => state.lang);
    const searchParams = useSearchParams();
    const [busy, setBusy] = useState(false);

    const handleExport = async (type: TExportFormat) => {
        setBusy(true);
        const toastId = toast.loading(t("payout_export_preparing"));
        try {
            const result = await getAllDeliveryPartnerPayouts(searchParams.toString());
            if (!result.success) {
                toast.error(result.message || t("payout_export_failed"), { id: toastId });
            } else if (result.data.length === 0) {
                toast.error(t("no_payouts_found"), { id: toastId });
            } else {
                await downloadPayouts(result.data, type, t, lang);
                toast.success(t("payout_export_done").replace("{count}", String(result.data.length)), { id: toastId });
            }
        } catch (error) {
            console.error("Payout export failed:", error);
            toast.error(t("payout_export_failed"), { id: toastId });
        } finally {
            setBusy(false);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    disabled={disabled || busy}
                    className="w-full sm:w-auto bg-[#DC3173] hover:bg-[#DC3173]/90 text-white"
                >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    {t("export")}
                    <ChevronDown className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
                {FORMATS.map(({ type, label, icon: Icon }) => (
                    <DropdownMenuItem key={type} onClick={() => handleExport(type)}>
                        <Icon className="h-4 w-4 text-[#DC3173]" />
                        {label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
