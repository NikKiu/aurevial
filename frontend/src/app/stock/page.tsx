import type { Metadata } from "next";

import { StockSearchView } from "@/components/stock/StockSearchView";

export const metadata: Metadata = {
  title: "Ticker-Suche",
  description:
    "Suche nach beliebigen US- und europäischen Aktien-Symbolen für Kurs-Charts, Analysten-Kursziele, News und Score-Details.",
};

export default function StockSearchPage() {
  return <StockSearchView />;
}
