"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";

const OPTIONS = [
  { key: "system", Icon: Monitor },
  { key: "light", Icon: Sun },
  { key: "dark", Icon: Moon },
] as const;

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { syncThemePreference } = useAuth();
  const { t } = useTranslation();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div
        className="inline-flex h-8 w-[88px] items-center rounded-lg border border-line bg-surface p-px"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="inline-flex h-8 items-center rounded-lg border border-line bg-surface p-px"
      role="group"
      aria-label={t.theme.groupAria}
    >
      {OPTIONS.map(({ key, Icon }) => {
        const active = theme === key;
        const label = t.theme[key];
        return (
          <button
            key={key}
            id={`theme-${key}`}
            type="button"
            onClick={() => {
              setTheme(key);
              void syncThemePreference(key);
            }}
            title={label}
            aria-label={`${t.theme.designPrefix}: ${label}`}
            aria-pressed={active}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-surface ${
              active
                ? "bg-elevated text-brand shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
