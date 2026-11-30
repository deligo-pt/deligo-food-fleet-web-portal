"use client";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getMyLastLogin, getMyLogins } from "@/services/dashboard/loginHistory/loginHistory";
import { useStore } from "@/store/store";
import type { TFleetManager } from "@/types/fleet-manager.type";
import type { ILogin, ILoginPage } from "@/types/login-history.type";
import { readDevice, readIp } from "@/utils/loginDevice";
import { formatLoginTime } from "@/utils/loginTime";
import { useInView } from "framer-motion";
import { CalendarIcon, ChevronLeft, ChevronRight, ClockIcon, FileCheckIcon, Loader2, LogInIcon, RotateCw, ShieldCheckIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ProfileInfoRow } from "./ProfileInfoRow";

const LIMIT = 5;
const DECIDED = ["APPROVED", "REJECTED", "BLOCKED"];
const REASONS = ["INVALID_CREDENTIALS", "INVALID_OTP", "ACCOUNT_LOCKED"];

export default function AccountActivity({ agent }: { agent: TFleetManager }) {
  const { t } = useTranslation();
  const lang = useStore((state) => state.lang);
  const ref = useRef<HTMLDivElement>(null);
  // Loaded only when the card is reached: the API allows 100 requests a minute.
  const inView = useInView(ref, { once: true, margin: "200px" });

  const [page, setPage] = useState(1);
  const [tries, setTries] = useState(0);
  const [lastLogin, setLastLogin] = useState<{ success: boolean; at?: string } | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; result: ILoginPage } | null>(null);

  useEffect(() => {
    if (!inView) return;
    let current = true;
    getMyLastLogin()
      .catch(() => ({ success: false }))
      .then((result) => { if (current) setLastLogin(result); });
    return () => { current = false; };
  }, [inView, tries]);

  const key = `${page}-${tries}`;
  useEffect(() => {
    if (!inView) return;
    let current = true;
    getMyLogins(page, LIMIT)
      .catch(() => ({ success: false, logins: [], total: 0 }))
      // An answer for a page that has been left is dropped.
      .then((result) => { if (current) setLoaded({ key, result }); });
    return () => { current = false; };
  }, [inView, page, key]);

  const loading = loaded?.key !== key;
  const result = loaded?.result;
  const failed = !loading && result?.success === false;
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / LIMIT));
  const time = (iso?: string | Date | null) => formatLoginTime(iso, lang)?.full;
  const lastLoginText = lastLogin === null ? t("login_loading")
    : lastLogin.success ? time(lastLogin.at) ?? t("login_not_recorded")
    : t("login_unavailable");

  return (
    <div ref={ref}>
      <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        <ProfileInfoRow label={t("account_created")} value={time(agent.createdAt)} icon={CalendarIcon} />
        <ProfileInfoRow label={t("login_submitted")} value={time(agent.submittedForApprovalAt)} icon={FileCheckIcon} />
        {DECIDED.includes(agent.status) && (
          <ProfileInfoRow label={t(`login_status_${agent.status.toLowerCase()}`)} value={time(agent.approvedOrRejectedOrBlockedAt)} icon={ShieldCheckIcon} />
        )}
        <ProfileInfoRow label={t("login_last")} value={lastLoginText} icon={ClockIcon} />
        <ProfileInfoRow
          label={t("two_factor_auth")}
          value={t(agent.twoFactorEnabled ? "login_2fa_on" : "login_2fa_off")}
          icon={ShieldCheckIcon}
        />
      </div>

      <div className="mt-5 border-t border-gray-100 pt-5">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="font-semibold text-gray-900">{t("login_history")}</h3>
          <span className="text-xs text-gray-500">{t("login_time_note")}</span>
        </div>

        {failed ? (
          <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            <p>{t("login_load_failed")}</p>
            <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => setTries((n) => n + 1)}>
              <RotateCw className="h-4 w-4" />{t("refresh")}
            </Button>
          </div>
        ) : (
          <div className="relative min-h-32" aria-busy={loading}>
            {loading && (
              <div role="status" className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-lg bg-white/70 text-sm text-gray-600">
                <Loader2 className="h-5 w-5 animate-spin text-[#DC3173]" />{t("login_loading")}
              </div>
            )}
            {result?.success && result.logins.length === 0 && !loading && (
              <p className="py-8 text-center text-sm text-gray-500">{t("login_none")}</p>
            )}
            <ul className="divide-y divide-gray-100">
              {result?.logins.map((login) => <LoginRow key={login._id} login={login} />)}
            </ul>
          </div>
        )}

        {!failed && !!result?.total && (
          <div className="mt-3 flex items-center justify-between gap-3 text-sm text-gray-600">
            <span aria-live="polite">
              {t("login_total").replace("{n}", String(result.total))} · {t("login_page").replace("{page}", String(page)).replace("{pages}", String(pages))}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="icon" disabled={loading || page <= 1} onClick={() => setPage(page - 1)} aria-label={t("login_previous")}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" disabled={loading || page >= pages} onClick={() => setPage(page + 1)} aria-label={t("login_next")}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LoginRow({ login }: { login: ILogin }) {
  const { t } = useTranslation();
  const lang = useStore((state) => state.lang);
  const at = formatLoginTime(login.loginAt, lang);
  const device = readDevice(login.userAgent);
  const known = (value?: string) => (value && value !== "Unknown" ? value : undefined);
  const parts = [device.browser ?? known(login.browser), device.system ?? known(login.os), device.model].filter(Boolean);
  const success = login.status === "SUCCESS";
  const reason = REASONS.includes(login.failureReason ?? "") ? login.failureReason!.toLowerCase() : "unknown";
  return (
    <li className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:gap-5">
      <time dateTime={login.loginAt} className="shrink-0 tabular-nums text-gray-500 sm:w-28">
        <span className="text-gray-900 sm:block">{at?.day ?? "—"}</span> {at?.time}
      </time>
      <div className="min-w-0 space-y-0.5 break-words">
        <p className="flex flex-wrap items-center gap-2 font-medium text-gray-900">
          <LogInIcon className="h-4 w-4 text-gray-400" />
          {t(success ? "login_ok" : "login_failed")}
          {!success && (
            <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-700">{t(`login_reason_${reason}`)}</span>
          )}
        </p>
        <p className="text-gray-700">{t("login_device")}: {parts.join(" · ") || t("login_not_recorded")}</p>
        <p className="text-gray-500">{t("ip_address")}: {readIp(login.ipAddress) ?? t("login_not_recorded")}</p>
      </div>
    </li>
  );
}
