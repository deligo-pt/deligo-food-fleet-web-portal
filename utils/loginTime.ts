/** Date and time in Portugal, whatever the device's own time zone. */
export const formatLoginTime = (iso: string | Date | null | undefined, lang: "en" | "pt") => {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return undefined;
  const timeZone = "Europe/Lisbon";
  const day = date.toLocaleDateString(lang === "pt" ? "pt-PT" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone });
  return { day, time, full: `${day}, ${time}` };
};
