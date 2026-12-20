import type { Metadata } from "next";

import { LoginView } from "@/components/auth/LoginView";

export const metadata: Metadata = {
  title: "Anmelden",
  description:
    "Melde dich mit Supabase Auth an, um deine persönliche Watchlist und Design-Einstellungen geräteübergreifend zu synchronisieren.",
};

export default function LoginPage() {
  return <LoginView />;
}
