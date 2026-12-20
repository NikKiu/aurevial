import type { Metadata } from "next";
import { Suspense } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "MarketPulse — Aktien- & Marktanalyse",
    template: "%s | MarketPulse",
  },
  description:
    "Responsives Full-Stack-Finanzdashboard mit Tages-Marktreport, transparenten Aktien-Scores, News-Sentiment und Analysten-Kurszielen.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className={`dark ${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-[#090c10] text-slate-100 antialiased">
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 h-16 border-b border-slate-800/80 bg-[#090c10]/85" />
          }
        >
          <Navbar />
        </Suspense>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
