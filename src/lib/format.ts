// Formatting helpers. All values come from the backend; nothing is estimated here
// except the percentage, which is computed from real byte counts.

const UNITS = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(bytes: number | null | undefined, locale = "en"): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "—";
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : v >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)} ${UNITS[i]}`;
}

import type { CalendarSystem, SpeedUnit } from "../types";
import { formatJalaliDateTime, resolveCalendar } from "./jalali";

let activeCalendar: CalendarSystem = "auto";
export function setActiveCalendar(calendar: CalendarSystem | undefined) {
  activeCalendar = calendar ?? "auto";
}

export type LimitUnit = "kb" | "mb" | "kib" | "mib" | "kbit" | "mbit";

export const LIMIT_UNITS: { id: LimitUnit; label: string; toBps: number }[] = [
  { id: "kb", label: "KB/s", toBps: 1024 },
  { id: "mb", label: "MB/s", toBps: 1024 * 1024 },
  { id: "kib", label: "KiB/s", toBps: 1024 },
  { id: "mib", label: "MiB/s", toBps: 1024 * 1024 },
  { id: "kbit", label: "Kbps", toBps: 1000 / 8 },
  { id: "mbit", label: "Mbps", toBps: (1000 * 1000) / 8 },
];

export function defaultLimitUnitFor(unit: SpeedUnit = "bytes_binary"): LimitUnit {
  switch (unit) {
    case "bytes_iec":
      return "mib";
    case "bits_decimal":
    case "bits_binary":
    case "mbit_fixed":
      return "mbit";
    case "kbit_fixed":
      return "kbit";
    case "kb_fixed":
      return "kb";
    default:
      return "mb";
  }
}

const SPEED_UNITS: Record<SpeedUnit, { base: number; mult: number; labels: string[]; fixedIndex?: number }> = {
  bytes_binary: { base: 1024, mult: 1, labels: ["B/s", "KB/s", "MB/s", "GB/s", "TB/s"] },
  bytes_decimal: { base: 1000, mult: 1, labels: ["B/s", "KB/s", "MB/s", "GB/s", "TB/s"] },
  bytes_iec: { base: 1024, mult: 1, labels: ["B/s", "KiB/s", "MiB/s", "GiB/s", "TiB/s"] },
  bits_decimal: { base: 1000, mult: 8, labels: ["bps", "Kbps", "Mbps", "Gbps", "Tbps"] },
  bits_binary: { base: 1024, mult: 8, labels: ["bps", "Kibps", "Mibps", "Gibps", "Tibps"] },
  kb_fixed: { base: 1024, mult: 1, labels: ["B/s", "KB/s"], fixedIndex: 1 },
  mb_fixed: { base: 1024, mult: 1, labels: ["B/s", "KB/s", "MB/s"], fixedIndex: 2 },
  kbit_fixed: { base: 1000, mult: 8, labels: ["bps", "Kbps"], fixedIndex: 1 },
  mbit_fixed: { base: 1000, mult: 8, labels: ["bps", "Kbps", "Mbps"], fixedIndex: 2 },
};

export function formatSpeed(bps: number | null | undefined, locale = "en", unit: SpeedUnit = "bytes_binary"): string {
  const cfg = SPEED_UNITS[unit] ?? SPEED_UNITS.bytes_binary;
  if (cfg.fixedIndex !== undefined) {
    const label = cfg.labels[cfg.fixedIndex];
    if (!bps || bps <= 0) return `0 ${label}`;
    const v = (bps * cfg.mult) / cfg.base ** cfg.fixedIndex;
    const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2;
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)} ${label}`;
  }
  if (!bps || bps <= 0) return `0 ${cfg.labels[0]}`;
  let v = bps * cfg.mult;
  let i = 0;
  while (v >= cfg.base && i < cfg.labels.length - 1) {
    v /= cfg.base;
    i++;
  }
  const digits = i === 0 ? 0 : v >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)} ${cfg.labels[i]}`;
}

/** 134 → "2m 14s", 3700 → "1h 1m", 45 → "45s". */
export function formatEta(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return null;
  const s = Math.round(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec.toString().padStart(2, "0")}s`;
  return `${sec}s`;
}

export function percent(downloaded: number, total: number | null | undefined): number | null {
  if (!total || total <= 0) return null;
  return Math.max(0, Math.min(100, (downloaded / total) * 100));
}

export function formatPercent(p: number | null): string {
  if (p === null) return "";
  return `${Math.floor(p)}%`;
}

export function formatDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}` : `${m}:${sec.toString().padStart(2, "0")}`;
}

/** "12s ago", "5m ago", "3h ago", otherwise a short date. */
export function formatRelative(iso: string | null | undefined, now = Date.now(), locale = "en", calendar?: CalendarSystem): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const diff = Math.max(0, Math.round((now - t) / 1000));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  if (diff < 60) return rtf.format(-diff, "second");
  if (diff < 3600) return rtf.format(-Math.floor(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), "hour");
  return formatDate(iso, locale, calendar);
}

export function formatDate(
  iso: string | null | undefined,
  locale = "en",
  calendar?: CalendarSystem,
  style: "medium" | "short" = "medium",
): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (resolveCalendar(calendar ?? activeCalendar, locale) === "jalali") {
    return formatJalaliDateTime(d, locale, style);
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: style, timeStyle: "short" }).format(d);
}

/** Parses "10", "1.5" (MB/s) into bytes/s; empty → null (unlimited). */
export function parseLimitMBps(input: string): number | null {
  const v = Number.parseFloat(input.replace(",", "."));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.round(v * 1024 * 1024);
}

export function limitToMBps(bps: number | null | undefined): string {
  if (!bps) return "";
  return String(Math.round((bps / 1024 / 1024) * 100) / 100);
}

export function hostOf(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol === "magnet:") return "magnet";
    return u.host;
  } catch {
    return "";
  }
}
