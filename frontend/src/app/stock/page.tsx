import type { Metadata } from "next";

import { StockSearchView } from "@/components/stock/StockSearchView";

export const metadata: Metadata = {
  title: "Ticker Search",
  description:
    "Search US and European equity symbols for price charts, analyst targets, news sentiment, and score breakdowns.",
};

export default function StockSearchPage() {
  return <StockSearchView />;
}
