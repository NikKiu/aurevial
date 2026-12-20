import type { Metadata } from "next";

import { MarketReportView } from "@/components/market/MarketReportView";

export const metadata: Metadata = {
  title: "Markt-Report",
  description:
    "Tages-Marktreport mit DAX, S&P 500, NASDAQ, Top Movern und automatisiertem News-Sentiment.",
};

export default function MarketReportPage() {
  return <MarketReportView />;
}
