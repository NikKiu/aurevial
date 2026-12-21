import type { Metadata } from "next";

import { MarketReportView } from "@/components/market/MarketReportView";

export const metadata: Metadata = {
  title: "Market Report",
  description:
    "Daily market report featuring DAX, S&P 500, NASDAQ, top movers, and automated news sentiment.",
};

export default function MarketReportPage() {
  return <MarketReportView />;
}
