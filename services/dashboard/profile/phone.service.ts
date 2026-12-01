"use server";

import { serverFetch } from "@/lib/serverFetch";
import { catchAsync } from "@/utils/catchAsync";

const patch = (endPoint: string, body: object) =>
  catchAsync(() =>
    serverFetch.patch(endPoint, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

/** Sends an SMS code. The server holds the number until the code comes back. */
export const sendPhoneOtpReq = async (contactNumber: string) => patch("/profile/send-otp", { contactNumber });

/** Saves the held number as verified. */
export const confirmPhoneChangeReq = async (otp: string) =>
  patch("/profile/update-email-or-contact-number", { otp, type: "mobile" });
