"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";

const OPTIONS = [
  { key: "system", label: "System", Icon: Monitor },
  { key: "light", label: "Hell", Icon: Sun },
  { key: "dark", label: "Dunkel", Icon: Moon },
] as const;

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { syncThemePreference } = useAuth();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div
        className="inline-flex h-8 w-[92px] items-center rounded-lg border border-line bg-surface p-0.5"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="inline-flex items-center rounded-lg border border-line bg-surface p-0.5"
      role="group"
      aria-label="Farbschema wählen"
    >
      {OPTIONS.map(({ key, label, Icon }) => {
        const active = theme === key;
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
            aria-label={`Design: ${label}`}
            aria-pressed={active}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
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
