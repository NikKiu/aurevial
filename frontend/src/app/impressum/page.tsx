import type { Metadata } from "next";

import { ImpressumView } from "@/components/legal/ImpressumView";

export const metadata: Metadata = {
  title: "Legal Notice",
  description: "Notice regarding the private, non-commercial Aurevial project.",
};

export default function ImpressumPage() {
  return <ImpressumView />;
}
