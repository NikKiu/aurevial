import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { AmbientBackdrop } from "@/components/layout/AmbientBackdrop";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { WatchlistProvider } from "@/components/watchlist/WatchlistProvider";
import { NewsPreferencesProvider } from "@/components/news/NewsPreferencesProvider";
import { DataPreloader } from "@/components/layout/DataPreloader";
import "./globals.css";

const SITE_URL = "https://full-stack-stocks-and-news.vercel.app";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700"],
});

const interCyrillic = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600", "700"],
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

const themeBootstrap = `(()=>{try{const stored=localStorage.getItem('theme');const systemMode=!stored||stored==='system';const systemDark=matchMedia('(prefers-color-scheme: dark)').matches;const isDark=stored==='dark'||(systemMode&&systemDark);const root=document.documentElement;root.classList.toggle('dark',isDark);root.classList.toggle('light',!isDark);root.style.colorScheme=isDark?'dark':'light';document.querySelectorAll('meta[name="theme-color"]').forEach((meta)=>{meta.setAttribute('content',isDark?'#060913':'#F6F5F1');meta.removeAttribute('media')})}catch{}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${interCyrillic.variable} ${jetbrainsMono.variable}`}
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
                      <header className="sticky top-0 z-40 h-16 border-b border-line bg-canvas/85" />
                    }
                  >
                    <Navbar />
                  </Suspense>
                  <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                    {children}
                  </main>
                  <Footer />
                </NewsPreferencesProvider>
              </WatchlistProvider>
            </AuthProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
