import type { Metadata } from "next";

import { WatchlistView } from "@/components/watchlist/WatchlistView";

export const metadata: Metadata = {
  title: "Watchlist",
  description:
    "Deine persönliche Aktien-Watchlist mit Live-Kursen, Marktstatus, Währung und automatisiertem Score — synchronisiert via Supabase oder lokal im Browser.",
};

export default function WatchlistPage() {
  return <WatchlistView />;
}
