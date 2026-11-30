import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, Check, ChevronUp, Gauge } from "lucide-react";
import { useDownloads } from "../stores/downloads";
import { useSettings } from "../stores/settings";
import { defaultLimitUnitFor, formatSpeed, LIMIT_UNITS, type LimitUnit } from "../lib/format";

const LIMITS = [null, 256 * 1024, 512 * 1024, 1024 ** 2, 2 * 1024 ** 2, 5 * 1024 ** 2, 10 * 1024 ** 2];

export function StatusBar() {
  const { t, i18n } = useTranslation();
  const byId = useDownloads((s) => s.byId);
  const { total, active, down, up } = useMemo(() => {
    const list = Object.values(byId);
    let active = 0, down = 0, up = 0;
    for (const d of list) {
      if (d.status === "downloading" || d.status === "preparing") {
        active++;
        down += d.speedBps;
        up += d.uploadBps;
      }
    }
    return { total: list.length, active, down, up };
  }, [byId]);
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const speedUnit = settings?.speedUnit ?? "bytes_binary";
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [customVal, setCustomVal] = useState("");
  const [customUnit, setCustomUnit] = useState<LimitUnit>(() => defaultLimitUnitFor(speedUnit));
  const [unitOpen, setUnitOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const limit = settings?.globalSpeedLimitBps ?? null;

  useEffect(() => {
    if (!menu) {
      setUnitOpen(false);
      return;
    }
    const preferred = defaultLimitUnitFor(speedUnit);
    setCustomUnit(preferred);
    if (limit) {
      const u = LIMIT_UNITS.find((x) => x.id === preferred) ?? LIMIT_UNITS[1];
      setCustomVal(String(Math.round((limit / u.toBps) * 100) / 100));
    } else {
      setCustomVal("");
    }
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (unitOpen) setUnitOpen(false);
        else setMenu(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu, limit, speedUnit, unitOpen]);

  const applyCustom = () => {
    const v = Number.parseFloat(customVal.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) {
      void update({ globalSpeedLimitBps: null });
    } else {
      const u = LIMIT_UNITS.find((x) => x.id === customUnit) ?? LIMIT_UNITS[1];
      void update({ globalSpeedLimitBps: Math.max(1, Math.round(v * u.toBps)) });
    }
    setMenu(null);
  };

  const posStyle = menu
    ? {
        left: Math.max(8, Math.min(menu.x, window.innerWidth - 294)),
        bottom: Math.max(40, window.innerHeight - menu.y),
      }
    : undefined;

  const activeUnitLabel = LIMIT_UNITS.find((x) => x.id === customUnit)?.label ?? "MB/s";

  return (
    <footer className="statusbar" aria-live="off">
      <span>{t("statusbar.downloads", { count: total })}</span>
      <span className="dot" />
      <span>{t("statusbar.active", { count: active })}</span>
      <span className="spacer" />
      <button
        className={`sb-limit ${limit ? "on" : ""}`}
        aria-haspopup="menu"
        aria-expanded={!!menu}
        title={t("statusbar.limit")}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMenu((cur) => (cur ? null : { x: r.left, y: r.top - 6 }));
        }}
      >
        <Gauge aria-hidden="true" />
        {limit ? formatSpeed(limit, i18n.language, speedUnit) : t("statusbar.noLimit")}
      </button>
      <span title={t("statusbar.down")}><ArrowDown aria-hidden="true" />{formatSpeed(down, i18n.language, speedUnit)}</span>
      <span title={t("statusbar.up")}><ArrowUp aria-hidden="true" />{formatSpeed(up, i18n.language, speedUnit)}</span>
      {menu && (
        <div ref={popRef} className="menu sb-popover" role="menu" aria-label={t("statusbar.limit")} style={posStyle}>
          <div className="menu-label">{t("statusbar.limit")}</div>
          {LIMITS.map((l) => (
            <button
              key={String(l)}
              type="button"
              role="menuitem"
              onClick={() => {
                void update({ globalSpeedLimitBps: l });
                setMenu(null);
              }}
            >
              {l === limit ? <Check /> : <span style={{ width: 16, display: "inline-block" }} />}
              <span>{l ? formatSpeed(l, i18n.language, speedUnit) : t("settings.unlimited")}</span>
            </button>
          ))}
          <hr />
          <div className="menu-label">{t("statusbar.customLimit")}</div>
          <form
            className="sb-custom"
            onSubmit={(e) => {
              e.preventDefault();
              applyCustom();
            }}
          >
            <input
              className="input"
              inputMode="decimal"
              placeholder={t("settings.unlimited")}
              aria-label={t("statusbar.customLimit")}
              value={customVal}
              onChange={(e) => setCustomVal(e.target.value)}
            />
            <div className="sb-unit-wrap">
              <button
                type="button"
                className="input sb-unit-btn"
                aria-label={t("statusbar.customUnit")}
                aria-expanded={unitOpen}
                onClick={() => setUnitOpen((o) => !o)}
              >
                <span>{activeUnitLabel}</span>
                <ChevronUp aria-hidden="true" style={{ width: 13, height: 13, opacity: 0.7 }} />
              </button>
              {unitOpen && (
                <div className="sb-unit-up" role="listbox" aria-label={t("statusbar.customUnit")}>
                  {LIMIT_UNITS.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      role="option"
                      aria-selected={customUnit === u.id}
                      className={`sb-unit-opt${customUnit === u.id ? " active" : ""}`}
                      onClick={() => {
                        setCustomUnit(u.id);
                        setUnitOpen(false);
                      }}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" className="btn sm primary">{t("actions.apply")}</button>
          </form>
        </div>
      )}
    </footer>
  );
}
