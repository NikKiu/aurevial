"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useTheme } from "next-themes";
import { useEffect, type ReactNode } from "react";

function ThemeChromeSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const dark = resolvedTheme === "dark";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", dark ? "#060913" : "#F6F5F1");
      meta.removeAttribute("media");
    });
  }, [resolvedTheme]);
  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <ThemeChromeSync />
      {children}
    </NextThemesProvider>
  );
}
