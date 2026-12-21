import type { Metadata } from "next";

import { LoginView } from "@/components/auth/LoginView";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in with Supabase Auth to sync your personal watchlist, news preferences, and theme across devices.",
};

export default function LoginPage() {
  return <LoginView />;
}
