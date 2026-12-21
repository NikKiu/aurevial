import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { IBM_Plex_Mono, Inter } from "next/font/google";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { AmbientBackdrop } from "@/components/layout/AmbientBackdrop";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { Footer } from "@/components/layout/Footer";
import { MainShell } from "@/components/layout/MainShell";
import { Navbar } from "@/components/layout/Navbar";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { WatchlistProvider } from "@/components/watchlist/WatchlistProvider";
import { NewsPreferencesProvider } from "@/components/news/NewsPreferencesProvider";
import { DataPreloader } from "@/components/layout/DataPreloader";
import "./globals.css";

const SITE_URL = "https://full-stack-stocks-and-news.vercel.app";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Aurevial",
  title: {
    default: "Aurevial — Aktien-, Markt- & News-Analyse",
    template: "%s | Aurevial",
  },
  description:
    "Aurevial verbindet globale Marktdaten, mehrsprachige Finanznews und transparentes 0–100-Scoring in einer klaren, persönlichen Marktübersicht.",
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: SITE_URL,
    siteName: "Aurevial",
    title: "Aurevial — Aktien-, Markt- & News-Analyse",
    description:
      "Live-Indizes, kuratierte Finanznachrichten, transparente 0–100-Scores, Watchlist und Analysten-Kursziele.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aurevial — Aktien-, Markt- & News-Analyse",
    description:
      "Live-Indizes, kuratierte Finanznachrichten, transparente 0–100-Scores und persönliche Watchlist.",
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F5F1" },
    { media: "(prefers-color-scheme: dark)", color: "#060913" },
  ],
};

// Only touch <html> (suppressHydrationWarning) pre-hydration; ThemeChromeSync updates <meta name="theme-color"> safely post-hydration.
const themeBootstrap = `(()=>{try{const stored=localStorage.getItem('theme');const systemMode=!stored||stored==='system';const systemDark=matchMedia('(prefers-color-scheme: dark)').matches;const isDark=stored==='dark'||(systemMode&&systemDark);const root=document.documentElement;root.classList.toggle('dark',isDark);root.classList.toggle('light',!isDark);root.style.colorScheme=isDark?'dark':'light'}catch{}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={`${inter.variable} ${ibmPlexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="flex min-h-screen flex-col bg-canvas text-ink antialiased">
        <AmbientBackdrop />
        <ThemeProvider>
          <LocaleProvider>
            <AuthProvider>
              <WatchlistProvider>
                <NewsPreferencesProvider>
                  <DataPreloader />
                  <Suspense
                    fallback={
                      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-line bg-canvas/85" />
                    }
                  >
                    <Navbar />
                  </Suspense>
                  <Suspense fallback={<main className="w-full flex-1">{children}</main>}>
                    <MainShell>{children}</MainShell>
                  </Suspense>
                  <Suspense fallback={null}>
                    <Footer />
                  </Suspense>
                </NewsPreferencesProvider>
              </WatchlistProvider>
            </AuthProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
