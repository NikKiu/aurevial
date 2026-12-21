import type { Metadata } from "next";

import { DatenschutzView } from "@/components/legal/DatenschutzView";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Information on data processing at Aurevial (hosting, Supabase Auth/watchlist, localStorage, market data APIs).",
};

export default function DatenschutzPage() {
  return <DatenschutzView />;
}
