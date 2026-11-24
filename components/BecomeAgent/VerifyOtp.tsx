"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { emptyOtp, OTP_GRID_CLASS, OTP_INPUT_CLASS, OTP_LENGTH } from "@/consts/otp.const";
import { useTranslation } from "@/hooks/use-translation";
import { resendOtpReq, verifyOtpReq } from "@/services/auth/auth";
import { setCookie } from "@/utils/cookies";
import { getAndSaveFcmToken } from "@/utils/fcmToken";
import { getDeviceInfo } from "@/utils/getDeviceInfo";
import {
  getExpiryTime,
  removeLocalOtpExpiry,
  setLocalOtpExpiry,
} from "@/utils/localOtpExpiry";
import { motion } from "framer-motion";
import { Clock, RefreshCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export default function VerifyOtp({ email }: { email: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [timer, setTimer] = useState(getExpiryTime() || 0);
  const [otp, setOtp] = useState(emptyOtp);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const canResend = timer <= 0;

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((t) => t - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  // Handle OTP input change
  const handleChange = (value: string, index: number) => {
    if (/^\d*$/.test(value)) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);
      if (value && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const finalOtp = otp.join("");
    if (finalOtp.length !== OTP_LENGTH) {
      toast.error(t("otpInvalidCode"));
      setIsSubmitting(false);
      return;
    }

    const toastId = toast.loading("Verifying OTP...");

    const deviceDetails = await getDeviceInfo();
    const payload = {
      email,
      role: "FLEET_MANAGER",
      otp: finalOtp,
      deviceDetails,
    };

    const result = await verifyOtpReq(payload);

    if (!result?.success) {
      toast.error(result.message || "OTP verification failed", { id: toastId });
      removeLocalOtpExpiry();
      setIsSubmitting(false);
      return;
    }

    setCookie("accessToken", result?.data.accessToken, 7);
    setCookie("refreshToken", result?.data.refreshToken, 365);

    toast.success(result.message || "OTP verified successfully!", {
      id: toastId,
    });

    // get and save fcm token
    setTimeout(() => {
      getAndSaveFcmToken(result.data.accessToken);
    }, 1000);

    router.push("/become-agent/personal-details");
    setIsSubmitting(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    // Keep digits only, so "123 456" or "Code: 123456" also pastes.
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "");

    if (pastedData) {
      const codeDigits = pastedData.slice(0, OTP_LENGTH).split("");

      const newOtp = [...otp];
      for (let i = 0; i < OTP_LENGTH; i++) {
        newOtp[i] = codeDigits[i] || "";
      }
      setOtp(newOtp);

      const targetIndex = Math.min(codeDigits.length, OTP_LENGTH - 1);
      inputRefs.current[targetIndex]?.focus();
    }
  };

  const resendOtp = async () => {
    const toastId = toast.loading("Resending OTP...");
    setIsSubmitting(true);

    const result = await resendOtpReq({ email, role: "FLEET_MANAGER", });

    if (result.success) {
      setTimer(300);
      toast.success(result.message || "OTP resent successfully!", {
        id: toastId,
      });

      setLocalOtpExpiry();

      return;
    }

    toast.error(result.message || "OTP resend failed", { id: toastId });
    setIsSubmitting(false);
  };

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="flex justify-center items-center min-h-screen bg-linear-to-br from-gray-100 to-gray-200 px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <Card className="p-6 shadow-xl border border-pink-100">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold text-[#DC3173]">
              {t("verifyOTP")}
            </CardTitle>
            <p className="text-gray-500 text-sm mt-1">{t("otpEnterCode")}</p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* OTP Inputs */}
              <div className={OTP_GRID_CLASS}>
                {otp.map((digit, index) => (
                  <div
                    key={index}
                    className="relative group transition-transform duration-300 hover:scale-105"
                  >
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      aria-label={`${t("verifyOTP")} ${index + 1}/${OTP_LENGTH}`}
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleChange(e.target.value, index)}
                      onKeyDown={(e) => handleKeyDown(e, index)}
                      onPaste={handlePaste}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      className={OTP_INPUT_CLASS}
                    />

                    {/* Glowing animated ring when focused */}
                    <span className="absolute inset-0 rounded-xl pointer-events-none group-focus-within:shadow-[0_0_12px_#DC3173aa] transition-all duration-300"></span>
                  </div>
                ))}
              </div>

              {/* Timer & Resend Section */}
              <div className="flex justify-between items-center text-sm text-gray-600">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4 text-[#DC3173]" />
                  {canResend ? (
                    <span className="text-gray-500">{t("expired")}</span>
                  ) : (
                    <span>
                      {formatTime(timer)} {t("remaining")}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={resendOtp}
                  disabled={!canResend}
                  className={`flex items-center gap-1 font-medium ${canResend
                    ? "text-[#DC3173] hover:text-[#a72b5c]"
                    : "text-gray-400 cursor-not-allowed"
                    } transition-colors`}
                >
                  <RefreshCcw className="w-4 h-4" />
                  {t("resendOTP")}
                </button>
              </div>

              {/* Verify Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#DC3173] hover:bg-[#a72b5c] transition-all duration-300 text-white text-lg font-medium py-2 rounded-lg shadow-md hover:shadow-lg"
              >
                {isSubmitting ? "Verifying..." : t("verify")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
