import type { Metadata } from "next";

import { WatchlistView } from "@/components/watchlist/WatchlistView";

export const metadata: Metadata = {
  title: "Watchlist",
  description:
    "Your personal stock watchlist with live quotes, market status, currency, and automated scoring synced across devices.",
};

export default function WatchlistPage() {
  return <WatchlistView />;
}
