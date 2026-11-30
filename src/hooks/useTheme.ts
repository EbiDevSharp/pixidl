import { useEffect } from "react";
import type { Settings } from "../types";
import { setActiveCalendar } from "../lib/format";

/** Applies theme (light/dark/system) and accent color from settings. */
export function useTheme(settings: Settings | null) {
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.style.setProperty("--accent", settings.accentColor);
    root.dataset.scheme = settings.colorScheme || "default";
    setActiveCalendar(settings.calendarSystem);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && !!media?.matches);
      root.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    media?.addEventListener?.("change", apply);
    return () => media?.removeEventListener?.("change", apply);
  }, [settings?.theme, settings?.colorScheme, settings?.accentColor, settings?.calendarSystem]);
}
