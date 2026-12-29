/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { serverFetch } from "@/lib/serverFetch";
import {
  IPartnersAnalyticsResponse,
  TDeliveryPartner,
} from "@/types/delivery-partner.type";
import type { TRiderSettlement } from "@/components/Dashboard/DeliveryPartner/DeliveryPartnerPayouts/getRiderSettlementColumns";
import { catchAsync } from "@/utils/catchAsync";
import {
  getAllEntityData,
  getSingleEntityData,
} from "@/utils/getAllEntityData";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";

export const getDeliveryPartners = async (queryString?: string) => {
  return getAllEntityData<TDeliveryPartner>("/delivery-partners", queryString);
};

export const getPartnerPerformanceAnalytics = async (queryString?: string) => {
  return getSingleEntityData<IPartnersAnalyticsResponse>(
    `/analytics/partner-performance-analytics${queryString ? `?${queryString}` : ""}`,
  );
};

export const getDeliveryPartnerDetails = async (id?: string) => {
  return getSingleEntityData<TDeliveryPartner>(`/delivery-partners/${id}`, "delivery-partners");
};

export const createDeliveryPartner = async (payload: any) => {
  const data = {
    ...payload,
    role: "DELIVERY_PARTNER",
  };

  const result = await catchAsync(async () => {
    return await serverFetch.post("/auth/register/onboard", {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
  });

  if (result.success) {
    revalidateTag("delivery-partners", {});
    revalidatePath("/agent/delivery-partners");
  }

  return result;
};

export const updatePartnerInformation = async (id: string, payload: any) => {
  const result = await catchAsync(async () => {
    return await serverFetch.patch(`/delivery-partners/${id}`, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  });

  if (result.success) {
    revalidateTag("delivery-partners", {});
    revalidatePath("/agent/delivery-partners");
  };

  return result;
};

export const submitForApproval = async (id: string) => {
  const result = await catchAsync(async () => {
    return await serverFetch.patch(`/auth/${id}/submitForApproval`);
  });

  if (result.success) {
    revalidatePath("/agent/delivery-partners");
    revalidatePath(`/agent/delivery-partners/${id}`)
    revalidateTag("delivery-partners", {});
  }

  return result;
};

/**
 * Payout related server actions
 */
export const initiateRiderPayout = async (data: Partial<any>) => {
  const result = await catchAsync(async () => {
    return await serverFetch.post(`/payouts/fleet/initiate-rider-settlement`, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
  });

  if (result.success) {
    revalidateTag("orders", {});
    updateTag("orders");
    revalidatePath("/agent/delivery-partner-payouts");
  };

  return result;
};


export const initiatePartnerSettlement = async (targetUserId: string) => {
  const result = await catchAsync(async () => {
    return await serverFetch.post("/payouts/initiate-settlement", {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ targetUserId }),
    });
  });


  if (result.success) {
    revalidateTag("payouts", {});
    revalidateTag("delivery-partners", {});
    revalidatePath("/agent/delivery-partner-payouts");
  }

  return result;
};

export const getDeliveryPartnerPayouts = async (queryString: string) => {
  const result = await catchAsync(async () => {
    return await serverFetch.get(`/payouts/fleet/rider-settlements${queryString ? `?${queryString}` : ""}`, {
      next: {
        tags: ["payouts"],
      },
    });
  });

  return result;
};

/**
 * Every payout, for the export: the page's search and sort, all pages. It
 * fails rather than return part of the list.
 */
export const getAllDeliveryPartnerPayouts = async (
  queryString: string,
): Promise<{ success: boolean; data: TRiderSettlement[]; message?: string }> => {
  const params = new URLSearchParams(queryString);
  params.set("limit", "100");
  const rows = new Map<string, TRiderSettlement>();
  let total = 0;

  for (let page = 1, pages = 1; page <= pages; page++) {
    params.set("page", String(page));
    const result = await getDeliveryPartnerPayouts(params.toString());
    if (!result.success) return { success: false, data: [], message: result.message };

    (result.data as TRiderSettlement[]).forEach((row) => rows.set(row._id, row));
    pages = result.meta?.totalPage ?? 1;
    total = result.meta?.total ?? rows.size;
  }

  // The list changed between two pages, so some payouts were missed.
  if (rows.size < total) return { success: false, data: [] };

  return { success: true, data: [...rows.values()] };
};

export const settlePartnerPayout = async (payoutId: string, payload: {
  paymentMethod: 'BANK_TRANSFER' | 'MOBILE_BANKING' | 'OTHER',
  referenceId?: string,
  payoutProof?: string,
  remarks?: string
}) => {
  const result = await catchAsync(async () => {
    return await serverFetch.post(`/payouts/fleet/confirm-rider-settlement/${payoutId}`, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  });

  if (result.success) {
    revalidateTag("payouts", {});
    revalidatePath("/agent/delivery-partner-payouts");
  }

  return result;
};

export const cancelPartnerPayout = async (payoutId: string) => {
  const result = await catchAsync(async () => {
    return await serverFetch.patch(`/payouts/fleet/cancel-rider-settlement/${payoutId}`);
  });

  if (result.success) {
    revalidateTag("payouts", {});
    revalidatePath("/agent/delivery-partner-payouts");
  }

  return result;
};

export const getSinglePayout = async (payoutId: string) => {
  return getSingleEntityData(
    `/payouts/fleet/rider-settlements/${payoutId}`,
  );
};


export const uploadSingleImage = async (image: File) => {
  const formData = new FormData();

  formData.append("files", image);

  const result = await catchAsync(async () => {
    return await serverFetch.post(`/uploads`, {
      body: formData,
    });
  });

  return result;
};