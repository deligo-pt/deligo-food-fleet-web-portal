"use server";

import { serverFetch } from "@/lib/serverFetch";
import type { ILogin, ILoginPage } from "@/types/login-history.type";
import { catchAsync } from "@/utils/catchAsync";

const load = async (query: string) => {
  const result = await catchAsync(() => serverFetch.get(`/login-histories?sortBy=-loginAt&${query}`, { cache: "no-store" }));
  return result.success && Array.isArray(result.data)
    ? { data: result.data as ILogin[], total: Number(result.meta?.total ?? 0) }
    : null;
};

/** The signed-in manager's own logins, newest first: the API picks the user from the token. */
export const getMyLogins = async (page: number, limit: number): Promise<ILoginPage> => {
  const safePage = Math.max(1, Math.floor(Number(page)) || 1);
  const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit)) || 5));
  const result = await load(`page=${safePage}&limit=${safeLimit}`);
  if (!result) return { success: false, logins: [], total: 0 };
  return {
    success: true,
    total: result.total,
    // Only what the page shows goes to the browser, not the session ID.
    logins: result.data.map(({ _id, loginAt, status, failureReason, ipAddress, browser, os, userAgent }) =>
      ({ _id, loginAt, status, failureReason, ipAddress, browser, os, userAgent })),
  };
};

export const getMyLastLogin = async (): Promise<{ success: boolean; at?: string }> => {
  const result = await load("status=SUCCESS&limit=1");
  return result ? { success: true, at: result.data[0]?.loginAt } : { success: false };
};
