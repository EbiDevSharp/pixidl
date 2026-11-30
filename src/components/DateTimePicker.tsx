import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Calendar, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useSettings } from "../stores/settings";
import {
  JALALI_MONTHS_EN,
  JALALI_MONTHS_FA,
  JALALI_WEEKDAYS_EN,
  JALALI_WEEKDAYS_FA,
  formatJalaliDateTime,
  isJalaliLeapYear,
  jalaliMonthLength,
  jalaliWeekday,
  resolveCalendar,
  toGregorian,
  toJalali,
  toPersianDigits,
} from "../lib/jalali";

interface Props {
  id?: string;
  value: string; // "YYYY-MM-DDTHH:mm" or ""
  onChange: (value: string) => void;
  ariaLabel?: string;
  style?: CSSProperties;
}

function parseLocal(val: string): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DateTimePicker({ id, value, onChange, ariaLabel, style }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const calendarSetting = useSettings((s) => s.settings?.calendarSystem);
  const resolved = resolveCalendar(calendarSetting, lang);
  const isFa = lang.toLowerCase().startsWith("fa");

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseLocal(value), [value]);
  const initialRef = selectedDate ?? new Date();
  const initialJ = useMemo(
    () => toJalali(initialRef.getFullYear(), initialRef.getMonth() + 1, initialRef.getDate()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value, open],
  );

  const [viewY, setViewY] = useState(initialJ.jy);
  const [viewM, setViewM] = useState(initialJ.jm);
  const [hour, setHour] = useState(initialRef.getHours());
  const [minute, setMinute] = useState(initialRef.getMinutes());

  useEffect(() => {
    if (!open) return;
    const base = parseLocal(value) ?? new Date();
    const j = toJalali(base.getFullYear(), base.getMonth() + 1, base.getDate());
    setViewY(j.jy);
    setViewM(j.jm);
    setHour(base.getHours());
    setMinute(base.getMinutes());
  }, [open, value]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const popW = 292;
      const popH = popoverRef.current?.offsetHeight || 340;
      const pad = 8;
      const isRtl = document.documentElement.dir === "rtl";
      const rawLeft = isRtl ? r.right - popW : r.left;
      const left = Math.max(pad, Math.min(window.innerWidth - popW - pad, rawLeft));
      const spaceBelow = window.innerHeight - r.bottom - pad;
      const top = spaceBelow >= popH || r.top < popH ? Math.min(window.innerHeight - popH - pad, r.bottom + 6) : Math.max(pad, r.top - popH - 6);
      setPos({ top, left });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (resolved === "gregorian") {
    return (
      <input
        id={id}
        type="datetime-local"
        className="input"
        style={style}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  const months = isFa ? JALALI_MONTHS_FA : JALALI_MONTHS_EN;
  const weekdays = isFa ? JALALI_WEEKDAYS_FA : JALALI_WEEKDAYS_EN;
  const daysInMonth = jalaliMonthLength(viewY, viewM);
  const firstDow = jalaliWeekday(viewY, viewM, 1);
  const leap = isJalaliLeapYear(viewY);
  const today = new Date();
  const todayJ = toJalali(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const selJ = selectedDate ? toJalali(selectedDate.getFullYear(), selectedDate.getMonth() + 1, selectedDate.getDate()) : null;

  const commit = (jy: number, jm: number, jd: number, h = hour, m = minute) => {
    const { gy, gm, gd } = toGregorian(jy, jm, jd);
    const d = new Date(gy, gm - 1, gd, Math.max(0, Math.min(23, h)), Math.max(0, Math.min(59, m)), 0, 0);
    onChange(formatLocalInput(d));
  };

  const shiftMonth = (delta: number) => {
    let nm = viewM + delta;
    let ny = viewY;
    if (nm < 1) { nm = 12; ny -= 1; }
    if (nm > 12) { nm = 1; ny += 1; }
    setViewY(ny);
    setViewM(nm);
  };

  const num = (n: number | string) => (isFa ? toPersianDigits(String(n)) : String(n));
  const years = Array.from({ length: 21 }, (_, i) => todayJ.jy - 5 + i);

  return (
    <div className="jalali-picker" style={style}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="input jalali-trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Calendar aria-hidden="true" style={{ width: 15, height: 15, flex: "none", color: "var(--text-2)" }} />
        <span className={selectedDate ? "truncate" : "muted truncate"}>
          {selectedDate ? formatJalaliDateTime(selectedDate, lang, "short") : t("calendar.pickDateTime")}
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="jalali-popover"
            role="dialog"
            aria-label={ariaLabel ?? t("calendar.pickDateTime")}
            style={{ position: "fixed", top: pos.top, left: pos.left }}
          >
            <div className="jalali-head">
              <button type="button" className="icon-btn" onClick={() => shiftMonth(-1)} aria-label={t("calendar.prevMonth")}>
                <ChevronLeft />
              </button>
              <div className="jalali-ym">
                <select
                  className="select jalali-sel"
                  value={viewM}
                  aria-label={t("calendar.month")}
                  onChange={(e) => setViewM(Number(e.target.value))}
                >
                  {months.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
                <select
                  className="select jalali-sel"
                  value={viewY}
                  aria-label={t("calendar.year")}
                  onChange={(e) => setViewY(Number(e.target.value))}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>{num(y)}</option>
                  ))}
                </select>
                {leap && <span className="jalali-leap">{t("calendar.leapYear")}</span>}
              </div>
              <button type="button" className="icon-btn" onClick={() => shiftMonth(1)} aria-label={t("calendar.nextMonth")}>
                <ChevronRight />
              </button>
            </div>

            <div className="jalali-grid">
              {weekdays.map((w) => (
                <div key={w} className="jalali-dow">{w}</div>
              ))}
              {Array.from({ length: firstDow }, (_, i) => (
                <span key={`e-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const d = i + 1;
                const isToday = viewY === todayJ.jy && viewM === todayJ.jm && d === todayJ.jd;
                const isSel = !!selJ && viewY === selJ.jy && viewM === selJ.jm && d === selJ.jd;
                return (
                  <button
                    key={d}
                    type="button"
                    className={`jalali-day${isSel ? " selected" : ""}${isToday ? " today" : ""}`}
                    onClick={() => commit(viewY, viewM, d)}
                  >
                    {num(d)}
                  </button>
                );
              })}
            </div>

            <div className="jalali-time">
              <Clock aria-hidden="true" style={{ width: 14, height: 14, color: "var(--text-2)" }} />
              <input
                type="number"
                className="input jalali-tinput"
                min={0}
                max={23}
                aria-label={t("calendar.hour")}
                value={String(hour).padStart(2, "0")}
                onChange={(e) => {
                  const h = Math.max(0, Math.min(23, Number(e.target.value) || 0));
                  setHour(h);
                  const target = selJ ?? todayJ;
                  commit(target.jy, target.jm, target.jd, h, minute);
                }}
              />
              <span>:</span>
              <input
                type="number"
                className="input jalali-tinput"
                min={0}
                max={59}
                aria-label={t("calendar.minute")}
                value={String(minute).padStart(2, "0")}
                onChange={(e) => {
                  const m = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                  setMinute(m);
                  const target = selJ ?? todayJ;
                  commit(target.jy, target.jm, target.jd, hour, m);
                }}
              />
              <span className="spacer" />
              <button
                type="button"
                className="btn sm ghost"
                onClick={() => {
                  setViewY(todayJ.jy);
                  setViewM(todayJ.jm);
                  commit(todayJ.jy, todayJ.jm, todayJ.jd);
                }}
              >
                {t("calendar.today")}
              </button>
              <button type="button" className="btn sm primary" onClick={() => setOpen(false)}>
                {t("calendar.done")}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
