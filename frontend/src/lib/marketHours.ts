import { DICTIONARIES, type AppLocale } from "@/locales";
import type { MarketStatus } from "./types";

const EU_SUFFIXES = [".DE", ".F", ".PA", ".AS", ".MI", ".MC", ".SW"];
const EU_INDICES = new Set(["^GDAXI", "^STOXX50E"]);
const EU_EXCHANGES = new Set(["GER", "XETRA", "FRA", "PAR", "AMS", "EBS"]);

export interface MarketStatusInfo {
  status: MarketStatus;
  label: string;
  venue: string;
  hoursHint: string;
}

export function getMarketStatusInfo({
  symbol,
  region,
  exchange,
  serverStatus,
  locale = "de",
}: {
  symbol: string;
  region?: string | null;
  exchange?: string | null;
  serverStatus?: MarketStatus | null;
  locale?: AppLocale;
}): MarketStatusInfo {
  const dict = DICTIONARIES[locale].marketStatus;
  const sym = (symbol || "").trim().toUpperCase();
  const reg = (region || "").trim().toUpperCase();
  const ex = (exchange || "").trim().toUpperCase();

  const isEu =
    reg === "DE" ||
    reg === "EU" ||
    EU_INDICES.has(sym) ||
    EU_SUFFIXES.some((suffix) => sym.endsWith(suffix)) ||
    EU_EXCHANGES.has(ex);

  const venue = isEu ? dict.venueEu : dict.venueUs;
  const hoursHint = isEu ? dict.hoursHintEu : dict.hoursHintUs;
  const timeZone = isEu ? "Europe/Berlin" : "America/New_York";

  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
    const hourRaw = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

    if (weekday === "Sat" || weekday === "Sun") {
      return { status: "closed", label: dict.closed, venue, hoursHint };
    }

    const totalMinutes = hour * 60 + minute;
    const isOpen = isEu
      ? totalMinutes >= 9 * 60 && totalMinutes < 17 * 60 + 30
      : totalMinutes >= 9 * 60 + 30 && totalMinutes < 16 * 60;

    return {
      status: isOpen ? "open" : "closed",
      label: isOpen ? dict.open : dict.closed,
      venue,
      hoursHint,
    };
  } catch {
    const fallback: MarketStatus = serverStatus === "open" ? "open" : "closed";
    return {
      status: fallback,
      label: fallback === "open" ? dict.open : dict.closed,
      venue,
      hoursHint,
    };
  }
}

export function formatCurrencyCode(currency: string | null | undefined): string {
  const cleaned = (currency || "USD").trim().toUpperCase();
  return cleaned || "USD";
}
