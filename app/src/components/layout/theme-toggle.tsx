"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const THEME_EVENT = "guildtool-theme-change";

function subscribeMounted() {
  return () => {};
}

function subscribeTheme(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(THEME_EVENT, onStoreChange);
  };
}

function getThemeSnapshot(): "dark" | "light" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false
  );
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => "dark" as const
  );

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("guildtool-theme", next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const label = !mounted
    ? "Thème"
    : theme === "dark"
      ? "Thème clair"
      : "Thème sombre";

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      className={compact ? "px-2.5" : "w-full justify-center"}
    >
      {mounted && theme === "light" ? (
        <Moon className="h-3.5 w-3.5 text-indigo-600" />
      ) : (
        <Sun className="h-3.5 w-3.5 text-amber-400" />
      )}
      {!compact && <span>{label}</span>}
    </Button>
  );
}
