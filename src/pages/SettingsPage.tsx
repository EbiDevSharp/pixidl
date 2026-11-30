import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ChevronDown, ChevronRight, Download, Folder, Plus, RefreshCw, Trash2, Upload, XCircle } from "lucide-react";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { useSettings } from "../stores/settings";
import { useQueues } from "../stores/queues";
import { useUi } from "../stores/ui";
import { useToolSetup } from "../stores/toolSetup";
import { api } from "../services/api";
import { Switch } from "../components/Switch";
import { Modal } from "../components/Modal";
import { applyLanguage, AVAILABLE_LANGUAGES as LANGUAGES } from "../i18n";
import { limitToMBps, parseLimitMBps } from "../lib/format";
import type { BrowserIntegrationStatus, Category, CommandError, EngineStatus, Settings } from "../types";

type SectionKey = "general" | "downloads" | "connection" | "proxy" | "scheduler" | "appearance" | "notifications" | "browser" | "engines" | "categories" | "backup";
const SECTIONS: SectionKey[] = ["general", "downloads", "connection", "proxy", "scheduler", "appearance", "notifications", "browser", "engines", "categories", "backup"];
const DEFAULT_INCLUDE_EXTS = ["3gp", "7z", "aac", "avi", "bin", "bz2", "exe", "gz", "img", "iso", "m4a", "m4v", "mkv", "mov", "mp3", "mp4", "mpeg", "mpg", "msi", "ogg", "pdf", "rar", "tar", "wav", "wma", "wmv", "zip", "epub", "tgz"];
const DEFAULT_EXCLUDE_SITES = ["*.update.microsoft.com", "*download.windowsupdate.com"];
const PREVENT_KEY_OPTIONS = ["Alt", "Shift", "Ctrl", "Del"] as const;
const FORCE_KEY_OPTIONS = ["Alt", "Shift", "Ctrl", "Ins"] as const;
const UI_SCALES = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 140, 150] as const;
const ACCENTS = ["#2563EB", "#4F46E5", "#7C3AED", "#0891B2", "#0D9488", "#16A34A", "#DB2777", "#E11D48", "#EA580C", "#D97706"];
const COLOR_SCHEMES: Settings["colorScheme"][] = ["default", "ocean", "emerald", "sunset", "rose", "midnight", "nord"];

function Row({ title, desc, children, stack }: { title: string; desc?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={`setting ${stack ? "stack" : ""}`}>
      <div className="text">
        <div className="title">{title}</div>
        {desc && <div className="desc">{desc}</div>}
      </div>
      <div className="control">{children}</div>
    </div>
  );
}

/** Text/number input that commits on blur or Enter. */
function CommitInput({ value, onCommit, label, type = "text", width = 200, placeholder, inputMode }: { value: string; onCommit: (v: string) => void; label: string; type?: string; width?: number; placeholder?: string; inputMode?: "decimal" | "numeric" }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      className="input"
      style={{ width }}
      type={type}
      aria-label={label}
      value={v}
      placeholder={placeholder}
      inputMode={inputMode}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onCommit(v)}
      onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
    />
  );
}

function StatusIcon({ ok }: { ok: boolean }) {
  return ok ? <CheckCircle2 className="success-text" style={{ width: 16 }} aria-hidden="true" /> : <XCircle className="danger-text" style={{ width: 16 }} aria-hidden="true" />;
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { settings, update, problems, categories, loadCategories } = useSettings();
  const [section, setSection] = useState<SectionKey>("general");
  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);

  if (!settings) return null;
  const set = (patch: Partial<Settings>) => void update(patch);
  const int = (s: string, fallback: number) => {
    const n = Number.parseInt(s, 10);
    return Number.isFinite(n) ? n : fallback;
  };

  return (
    <section className="page" aria-labelledby="settings-title">
      <div className="page-head" style={{ paddingBottom: 16, borderBottom: "1px solid var(--border)" }}>
        <h1 className="page-title" id="settings-title">{t("settings.title")}</h1>
      </div>
      {problems.length > 0 && (
        <div className="banner warn" role="status">
          <span>{t("toast.settingsProblem")}: {problems.join(" · ")}</span>
        </div>
      )}
      <div className="settings">
        <nav className="settings-nav" aria-label={t("settings.title")}>
          {SECTIONS.map((s) => (
            <button key={s} className="nav-item sub" aria-current={section === s} onClick={() => setSection(s)}>
              {t(`settings.${s}`)}
            </button>
          ))}
        </nav>
        <div className="settings-body">
          <div className="section">
            <h2>{t(`settings.${section}`)}</h2>

            {section === "general" && (
              <>
                <Row title={t("settings.language")}>
                  <select
                    className="select"
                    style={{ width: 200 }}
                    aria-label={t("settings.language")}
                    value={settings.language}
                    onChange={(e) => {
                      applyLanguage(e.target.value);
                      set({ language: e.target.value });
                    }}
                  >
                    {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                  </select>
                </Row>
                <Row title={t("settings.calendar")} desc={t("settings.calendarDesc")}>
                  <select
                    className="select"
                    style={{ width: 220 }}
                    aria-label={t("settings.calendar")}
                    value={settings.calendarSystem ?? "auto"}
                    onChange={(e) => set({ calendarSystem: e.target.value as Settings["calendarSystem"] })}
                  >
                    <option value="auto">{t("settings.calendarAuto")}</option>
                    <option value="jalali">{t("settings.calendarJalali")}</option>
                    <option value="gregorian">{t("settings.calendarGregorian")}</option>
                  </select>
                </Row>
                <Row title={t("settings.launchAtStartup")}>
                  <Switch label={t("settings.launchAtStartup")} checked={settings.launchAtStartup} onChange={(v) => set({ launchAtStartup: v })} />
                </Row>
                <Row title={t("settings.startMinimized")}>
                  <Switch label={t("settings.startMinimized")} checked={settings.startMinimized} onChange={(v) => set({ startMinimized: v })} />
                </Row>
                <Row title={t("settings.minimizeToTray")}>
                  <Switch label={t("settings.minimizeToTray")} checked={settings.minimizeToTray} onChange={(v) => set({ minimizeToTray: v })} />
                </Row>
                <Row title={t("settings.closeBehavior")}>
                  <select className="select" style={{ width: "auto", minWidth: 300, maxWidth: 420 }} aria-label={t("settings.closeBehavior")} value={settings.closeBehavior} onChange={(e) => set({ closeBehavior: e.target.value as Settings["closeBehavior"] })}>
                    <option value="minimize_to_tray">{t("settings.closeMinimize")}</option>
                    <option value="exit">{t("settings.closeExit")}</option>
                  </select>
                </Row>
                <Row title={t("settings.clipboard")} desc={t("settings.clipboardHint")}>
                  <Switch label={t("settings.clipboard")} checked={settings.clipboardMonitoring} onChange={(v) => set({ clipboardMonitoring: v })} />
                </Row>
              </>
            )}

            {section === "downloads" && (
              <>
                <Row title={t("settings.defaultFolder")} stack>
                  <div className="row" style={{ width: "100%" }}>
                    <input className="input" readOnly value={settings.defaultDownloadDir} aria-label={t("settings.defaultFolder")} />
                    <button
                      className="btn"
                      onClick={async () => {
                        const p = await openDialog({ directory: true, defaultPath: settings.defaultDownloadDir }).catch(() => null);
                        if (typeof p === "string") set({ defaultDownloadDir: p });
                      }}
                    >
                      <Folder aria-hidden="true" />
                      {t("actions.browse")}
                    </button>
                  </div>
                </Row>
                <Row title={t("settings.extraFolders")} stack>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
                    {settings.extraDownloadDirs.map((d) => (
                      <div className="row" key={d}>
                        <input className="input" readOnly value={d} aria-label={d} />
                        <button className="icon-btn" aria-label={`${t("actions.remove")}: ${d}`} onClick={() => set({ extraDownloadDirs: settings.extraDownloadDirs.filter((x) => x !== d) })}>
                          <Trash2 />
                        </button>
                      </div>
                    ))}
                    <div>
                      <button
                        className="btn sm"
                        onClick={async () => {
                          const p = await openDialog({ directory: true }).catch(() => null);
                          if (typeof p === "string" && !settings.extraDownloadDirs.includes(p)) set({ extraDownloadDirs: [...settings.extraDownloadDirs, p] });
                        }}
                      >
                        <Plus aria-hidden="true" />
                        {t("settings.addFolder")}
                      </button>
                    </div>
                  </div>
                </Row>
                <Row title={t("settings.maxConcurrent")}>
                  <CommitInput type="number" width={100} label={t("settings.maxConcurrent")} value={String(settings.maxConcurrentDownloads)} onCommit={(v) => set({ maxConcurrentDownloads: int(v, 3) })} />
                </Row>
                <Row title={t("settings.connectionsPer")} desc={t("settings.connectionsPerDesc")}>
                  <CommitInput type="number" width={100} label={t("settings.connectionsPer")} value={String(settings.connectionsPerDownload)} onCommit={(v) => set({ connectionsPerDownload: int(v, 8) })} />
                </Row>
                <Row title={t("settings.askDestination")}>
                  <Switch label={t("settings.askDestination")} checked={settings.askForDestination} onChange={(v) => set({ askForDestination: v })} />
                </Row>
                <Row title={t("settings.duplicate")}>
                  <select className="select" style={{ width: 260 }} aria-label={t("settings.duplicate")} value={settings.duplicatePolicy} onChange={(e) => set({ duplicatePolicy: e.target.value as Settings["duplicatePolicy"] })}>
                    <option value="rename">{t("settings.duplicateRename")}</option>
                    <option value="overwrite">{t("settings.duplicateOverwrite")}</option>
                  </select>
                </Row>
                <Row title={t("settings.autoResume")}>
                  <Switch label={t("settings.autoResume")} checked={settings.autoResumeOnStartup} onChange={(v) => set({ autoResumeOnStartup: v })} />
                </Row>
                <Row title={t("settings.categorySubfolders")}>
                  <Switch label={t("settings.categorySubfolders")} checked={settings.categorySubfolders} onChange={(v) => set({ categorySubfolders: v })} />
                </Row>
                <Row
                  title={t("settings.specialKeys")}
                  desc={t("settings.specialKeysSummary", {
                    prevent: settings.preventDownloadKeysEnabled && settings.preventDownloadKeys.length ? settings.preventDownloadKeys.join("+") : t("details.no"),
                    force: settings.forceDownloadKeysEnabled && settings.forceDownloadKeys.length ? settings.forceDownloadKeys.join("+") : t("details.no"),
                  })}
                >
                  <button type="button" className="btn sm" onClick={() => setKeysModalOpen(true)}>
                    {t("settings.configure")}
                  </button>
                </Row>
                <Row
                  title={t("settings.captureRules")}
                  desc={t("settings.captureRulesSummary", {
                    exts: settings.captureIncludeExtensions.length + settings.captureExcludeExtensions.length,
                    sites: settings.captureForceSites.length + settings.captureExcludeSites.length,
                  })}
                >
                  <button type="button" className="btn sm" onClick={() => setRulesModalOpen(true)}>
                    {t("settings.configure")}
                  </button>
                </Row>
              </>
            )}

            {section === "connection" && (
              <>
                <Row title={t("settings.globalLimit")} desc={t("settings.limitNote")}>
                  <CommitInput inputMode="decimal" width={140} label={t("settings.globalLimit")} placeholder={t("settings.unlimited")} value={limitToMBps(settings.globalSpeedLimitBps)} onCommit={(v) => set({ globalSpeedLimitBps: parseLimitMBps(v) })} />
                </Row>
                <Row title={t("settings.uploadLimit")}>
                  <CommitInput inputMode="decimal" width={140} label={t("settings.uploadLimit")} placeholder={t("settings.unlimited")} value={limitToMBps(settings.globalUploadLimitBps)} onCommit={(v) => set({ globalUploadLimitBps: parseLimitMBps(v) })} />
                </Row>
                <Row title={t("settings.proxy")} desc={t("settings.proxyMovedHint")}>
                  <button type="button" className="btn sm" onClick={() => setSection("proxy")}>
                    {t("settings.proxy")}
                  </button>
                </Row>
                <Row title={t("settings.timeout")}>
                  <CommitInput type="number" width={100} label={t("settings.timeout")} value={String(settings.connectTimeoutSecs)} onCommit={(v) => set({ connectTimeoutSecs: int(v, 20) })} />
                </Row>
                <Row title={t("settings.readTimeout")}>
                  <CommitInput type="number" width={100} label={t("settings.readTimeout")} value={String(settings.readTimeoutSecs)} onCommit={(v) => set({ readTimeoutSecs: int(v, 60) })} />
                </Row>
                <Row title={t("settings.retries")}>
                  <CommitInput type="number" width={100} label={t("settings.retries")} value={String(settings.retryCount)} onCommit={(v) => set({ retryCount: int(v, 3) })} />
                </Row>
                <Row title={t("settings.retryDelay")}>
                  <CommitInput type="number" width={100} label={t("settings.retryDelay")} value={String(settings.retryDelaySecs)} onCommit={(v) => set({ retryDelaySecs: int(v, 3) })} />
                </Row>
              </>
            )}

            {section === "proxy" && <ProxySection settings={settings} set={set} />}

            {section === "scheduler" && (
              <>
                <Row title={t("settings.scheduleEnabled")}>
                  <Switch label={t("settings.scheduleEnabled")} checked={settings.schedule.enabled} onChange={(v) => set({ schedule: { ...settings.schedule, enabled: v } })} />
                </Row>
                <Row title={t("settings.scheduleStart")}>
                  <input type="time" className="input" style={{ width: 140 }} aria-label={t("settings.scheduleStart")} value={settings.schedule.startTime} onChange={(e) => e.target.value && set({ schedule: { ...settings.schedule, startTime: e.target.value } })} />
                </Row>
                <Row title={t("settings.scheduleStop")}>
                  <input type="time" className="input" style={{ width: 140 }} aria-label={t("settings.scheduleStop")} value={settings.schedule.stopTime} onChange={(e) => e.target.value && set({ schedule: { ...settings.schedule, stopTime: e.target.value } })} />
                </Row>
                <Row title={t("settings.scheduleDays")} stack>
                  <div className="days" role="group" aria-label={t("settings.scheduleDays")}>
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                      const on = settings.schedule.days.includes(d);
                      return (
                        <button
                          key={d}
                          className="day"
                          aria-pressed={on}
                          onClick={() => set({ schedule: { ...settings.schedule, days: on ? settings.schedule.days.filter((x) => x !== d) : [...settings.schedule.days, d].sort() } })}
                        >
                          {t(`days.${d}`)}
                        </button>
                      );
                    })}
                  </div>
                </Row>
                <Row title={t("settings.afterQueue")} desc={t("settings.afterHint")}>
                  <select className="select" style={{ width: 180 }} aria-label={t("settings.afterQueue")} value={settings.schedule.afterQueue} onChange={(e) => set({ schedule: { ...settings.schedule, afterQueue: e.target.value as Settings["schedule"]["afterQueue"] } })}>
                    <option value="nothing">{t("settings.afterNothing")}</option>
                    <option value="sleep">{t("settings.afterSleep")}</option>
                    <option value="shutdown">{t("settings.afterShutdown")}</option>
                  </select>
                </Row>
              </>
            )}

            {section === "appearance" && (
              <>
                <Row title={t("settings.theme")}>
                  <select className="select" style={{ width: 180 }} aria-label={t("settings.theme")} value={settings.theme} onChange={(e) => set({ theme: e.target.value as Settings["theme"] })}>
                    <option value="system">{t("settings.themeSystem")}</option>
                    <option value="light">{t("settings.themeLight")}</option>
                    <option value="dark">{t("settings.themeDark")}</option>
                  </select>
                </Row>
                <Row title={t("settings.colorScheme")} desc={t("settings.colorSchemeDesc")}>
                  <select
                    className="select"
                    style={{ width: 200 }}
                    aria-label={t("settings.colorScheme")}
                    value={settings.colorScheme ?? "default"}
                    onChange={(e) => set({ colorScheme: e.target.value as Settings["colorScheme"] })}
                  >
                    {COLOR_SCHEMES.map((cs) => (
                      <option key={cs} value={cs}>
                        {t(`settings.scheme_${cs}`)}
                      </option>
                    ))}
                  </select>
                </Row>
                <Row title={t("settings.accent")}>
                  <div className="swatches" role="group" aria-label={t("settings.accent")}>
                    {ACCENTS.map((c) => (
                      <button key={c} className="swatch" style={{ background: c }} aria-label={c} aria-pressed={settings.accentColor.toUpperCase() === c} onClick={() => set({ accentColor: c })} />
                    ))}
                    <input
                      type="color"
                      className="swatch-picker"
                      aria-label={t("settings.customAccent")}
                      title={t("settings.customAccent")}
                      value={/^#[0-9a-fA-F]{6}$/.test(settings.accentColor) ? settings.accentColor : "#2563EB"}
                      onChange={(e) => set({ accentColor: e.target.value.toUpperCase() })}
                    />
                  </div>
                </Row>
                <Row title={t("settings.navMode")} desc={t("settings.navModeDesc")}>
                  <select
                    className="select"
                    style={{ width: 220 }}
                    aria-label={t("settings.navMode")}
                    value={settings.navMode ?? "full"}
                    onChange={(e) => set({ navMode: e.target.value as Settings["navMode"] })}
                  >
                    <option value="full">{t("settings.navFull")}</option>
                    <option value="compact">{t("settings.navCompact")}</option>
                    <option value="rail">{t("settings.navRail")}</option>
                    <option value="top">{t("settings.navTop")}</option>
                  </select>
                </Row>
                <Row title={t("settings.navAutoCollapse")} desc={t("settings.navAutoCollapseDesc")}>
                  <Switch
                    label={t("settings.navAutoCollapse")}
                    checked={settings.navAutoCollapse ?? true}
                    onChange={(v) => set({ navAutoCollapse: v })}
                  />
                </Row>
                <Row title={t("settings.speedUnit")} desc={t("settings.speedUnitDesc")}>
                  <select className="select" style={{ width: 240 }} aria-label={t("settings.speedUnit")} value={settings.speedUnit} onChange={(e) => set({ speedUnit: e.target.value as Settings["speedUnit"] })}>
                    <option value="bytes_binary">{t("settings.speedUnitBytesBinary")}</option>
                    <option value="bytes_decimal">{t("settings.speedUnitBytesDecimal")}</option>
                    <option value="bytes_iec">{t("settings.speedUnitBytesIec")}</option>
                    <option value="bits_decimal">{t("settings.speedUnitBitsDecimal")}</option>
                    <option value="bits_binary">{t("settings.speedUnitBitsBinary")}</option>
                    <option value="kb_fixed">{t("settings.speedUnitKbFixed")}</option>
                    <option value="mb_fixed">{t("settings.speedUnitMbFixed")}</option>
                    <option value="kbit_fixed">{t("settings.speedUnitKbitFixed")}</option>
                    <option value="mbit_fixed">{t("settings.speedUnitMbitFixed")}</option>
                  </select>
                </Row>
                <Row title={t("settings.uiScale")} desc={t("settings.uiScaleDesc")}>
                  <select
                    className="select"
                    style={{ width: 160 }}
                    aria-label={t("settings.uiScale")}
                    value={String(settings.uiScale ?? 100)}
                    onChange={(e) => set({ uiScale: Number(e.target.value) })}
                  >
                    {UI_SCALES.map((sc) => (
                      <option key={sc} value={String(sc)}>
                        {sc === 100 ? `${sc}% (${t("settings.uiScaleDefault")})` : `${sc}%`}
                      </option>
                    ))}
                  </select>
                </Row>
              </>
            )}

            {section === "notifications" && (
              <>
                <Row title={t("settings.notifyCompleted")}>
                  <Switch label={t("settings.notifyCompleted")} checked={settings.notifyCompleted} onChange={(v) => set({ notifyCompleted: v })} />
                </Row>
                <Row title={t("settings.notifyFailed")}>
                  <Switch label={t("settings.notifyFailed")} checked={settings.notifyFailed} onChange={(v) => set({ notifyFailed: v })} />
                </Row>
                <Row title={t("settings.notifyQueue")}>
                  <Switch label={t("settings.notifyQueue")} checked={settings.notifyQueueFinished} onChange={(v) => set({ notifyQueueFinished: v })} />
                </Row>
                <Row title={t("settings.notifyClickAction")} desc={t("settings.notifyClickActionDesc")}>
                  <select
                    className="select"
                    style={{ width: 220 }}
                    aria-label={t("settings.notifyClickAction")}
                    value={settings.notificationClickAction}
                    onChange={(e) => set({ notificationClickAction: e.target.value as Settings["notificationClickAction"] })}
                  >
                    <option value="open_folder">{t("settings.notifyActionOpenFolder")}</option>
                    <option value="open_file">{t("settings.notifyActionOpenFile")}</option>
                    <option value="show_app">{t("settings.notifyActionShowApp")}</option>
                    <option value="nothing">{t("settings.notifyActionNothing")}</option>
                  </select>
                </Row>
              </>
            )}

            {section === "browser" && <BrowserSection settings={settings} set={set} />}
            {section === "engines" && <EnginesSection settings={settings} set={set} />}
            {section === "categories" && <CategoriesSection categories={categories} reload={loadCategories} />}
            {section === "backup" && <BackupSection />}
          </div>
        </div>
      </div>
      {keysModalOpen && <SpecialKeysModal settings={settings} set={set} onClose={() => setKeysModalOpen(false)} />}
      {rulesModalOpen && <CaptureRulesModal settings={settings} set={set} onClose={() => setRulesModalOpen(false)} />}
    </section>
  );
}

function ProxySection({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { t } = useTranslation();
  const toast = useUi((s) => s.toast);
  const [mode, setMode] = useState<Settings["proxyMode"]>(settings.proxyMode);
  const [host, setHost] = useState(settings.proxyHost);
  const [port, setPort] = useState(String(settings.proxyPort || 8080));
  const [proxyUser, setProxyUser] = useState(settings.proxyUsername ?? "");
  const [proxyPass, setProxyPass] = useState(settings.proxyPassword ?? "");
  const [useHttp, setUseHttp] = useState(settings.proxyUseHttp);
  const [useHttps, setUseHttps] = useState(settings.proxyUseHttps);
  const [socksEnabled, setSocksEnabled] = useState(settings.socksEnabled);
  const [socksVersion, setSocksVersion] = useState<Settings["socksVersion"]>(settings.socksVersion);
  const [socksHost, setSocksHost] = useState(settings.socksHost);
  const [socksPort, setSocksPort] = useState(String(settings.socksPort || 1080));
  const [socksUser, setSocksUser] = useState(settings.socksUsername ?? "");
  const [socksPass, setSocksPass] = useState(settings.socksPassword ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [httpOpen, setHttpOpen] = useState(false);
  const [socksOpen, setSocksOpen] = useState(false);

  useEffect(() => {
    setMode(settings.proxyMode);
    setHost(settings.proxyHost);
    setPort(String(settings.proxyPort || 8080));
    setProxyUser(settings.proxyUsername ?? "");
    setProxyPass(settings.proxyPassword ?? "");
    setUseHttp(settings.proxyUseHttp);
    setUseHttps(settings.proxyUseHttps);
    setSocksEnabled(settings.socksEnabled);
    setSocksVersion(settings.socksVersion);
    setSocksHost(settings.socksHost);
    setSocksPort(String(settings.socksPort || 1080));
    setSocksUser(settings.socksUsername ?? "");
    setSocksPass(settings.socksPassword ?? "");
  }, [settings]);

  const parsePort = (v: string, fallback: number) => {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) && n >= 1 && n <= 65535 ? n : fallback;
  };

  const selectMode = (next: Settings["proxyMode"]) => {
    setMode(next);
    setErr(null);
    if (next !== "manual") {
      set({ proxyMode: next });
    }
  };

  const saveManual = () => {
    const h = host.trim();
    const sh = socksHost.trim();
    const p = parsePort(port, 8080);
    const sp = parsePort(socksPort, 1080);
    if (socksEnabled && !sh) {
      setErr(t("settings.proxyHostRequired"));
      return;
    }
    if (!socksEnabled && !h) {
      setErr(t("settings.proxyHostRequired"));
      return;
    }
    setErr(null);
    const computedUrl = socksEnabled
      ? `${socksVersion === "socks4" ? "socks4" : "socks5h"}://${sh}:${sp}`
      : `http://${h}:${p}`;
    set({
      proxyMode: "manual",
      proxyUrl: computedUrl,
      proxyHost: h,
      proxyPort: p,
      proxyUsername: proxyUser.trim(),
      proxyPassword: proxyPass,
      proxyUseHttp: useHttp,
      proxyUseHttps: useHttps,
      socksEnabled,
      socksVersion,
      socksHost: sh,
      socksPort: sp,
      socksUsername: socksUser.trim(),
      socksPassword: socksPass,
    });
    toast({ tone: "success", title: t("settings.saved") });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p className="hint" style={{ margin: 0 }}>{t("settings.proxyHint")}</p>
      <div className="check-row" role="radiogroup" aria-label={t("settings.proxy")}>
        {(["none", "system", "manual"] as const).map((m) => (
          <label key={m} className="check-item">
            <input type="radio" name="proxy-mode" checked={mode === m} onChange={() => selectMode(m)} />
            <span>{t(m === "none" ? "settings.proxyNone" : m === "system" ? "settings.proxySystem" : "settings.proxyManual")}</span>
          </label>
        ))}
      </div>

      {mode === "manual" && (
        <>
          <div className="proxy-card proxy-accordion">
            <button
              type="button"
              className="proxy-acc-head"
              aria-expanded={httpOpen}
              onClick={() => setHttpOpen((o) => !o)}
            >
              {httpOpen ? <ChevronDown className="proxy-acc-icon" aria-hidden="true" /> : <ChevronRight className="proxy-acc-icon" aria-hidden="true" />}
              <span className="field-label" style={{ color: "var(--text)" }}>{t("settings.proxyHttpTitle")}</span>
              <span className="spacer" />
              {host.trim() && <span className="mono muted">{host.trim()}:{port || "8080"}</span>}
            </button>
            {httpOpen && (
              <div className="proxy-acc-body">
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="proxy-host">{t("settings.proxyAddress")}</label>
                    <input id="proxy-host" className="input" dir="ltr" placeholder="127.0.0.1" value={host} onChange={(e) => setHost(e.target.value)} spellCheck={false} />
                  </div>
                  <div className="field">
                    <label htmlFor="proxy-port">{t("settings.proxyPort")}</label>
                    <input id="proxy-port" className="input" dir="ltr" type="number" min={1} max={65535} value={port} onChange={(e) => setPort(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="proxy-user">{t("settings.proxyUsername")}</label>
                    <input id="proxy-user" className="input" dir="ltr" autoComplete="off" value={proxyUser} onChange={(e) => setProxyUser(e.target.value)} spellCheck={false} />
                  </div>
                  <div className="field">
                    <label htmlFor="proxy-pass">{t("settings.proxyPassword")}</label>
                    <input id="proxy-pass" className="input" dir="ltr" type="password" autoComplete="new-password" value={proxyPass} onChange={(e) => setProxyPass(e.target.value)} />
                  </div>
                </div>
                <div className="check-row">
                  <span className="hint">{t("settings.proxyProtocols")}:</span>
                  <label className="check-item">
                    <input type="checkbox" checked={useHttp} onChange={(e) => setUseHttp(e.target.checked)} />
                    <span>HTTP</span>
                  </label>
                  <label className="check-item">
                    <input type="checkbox" checked={useHttps} onChange={(e) => setUseHttps(e.target.checked)} />
                    <span>HTTPS</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="proxy-card proxy-accordion">
            <div className="proxy-acc-row">
              <button
                type="button"
                className="proxy-acc-head"
                aria-expanded={socksOpen}
                onClick={() => setSocksOpen((o) => !o)}
              >
                {socksOpen ? <ChevronDown className="proxy-acc-icon" aria-hidden="true" /> : <ChevronRight className="proxy-acc-icon" aria-hidden="true" />}
                <span className="field-label" style={{ color: "var(--text)" }}>{t("settings.socksTitle")}</span>
                <span className="spacer" />
                {socksEnabled && socksHost.trim() && (
                  <span className="mono muted">{socksVersion.toUpperCase()} · {socksHost.trim()}:{socksPort || "1080"}</span>
                )}
              </button>
              <Switch
                label={t("settings.socksTitle")}
                checked={socksEnabled}
                onChange={(v) => {
                  setSocksEnabled(v);
                  if (v) setSocksOpen(true);
                }}
              />
            </div>
            {socksOpen && (
              <div className="proxy-acc-body">
                <div className="check-row" role="radiogroup" aria-label={t("settings.socksVersion")}>
                  <label className="check-item">
                    <input type="radio" name="socks-ver" checked={socksVersion === "socks4"} onChange={() => setSocksVersion("socks4")} />
                    <span>SOCKS4</span>
                  </label>
                  <label className="check-item">
                    <input type="radio" name="socks-ver" checked={socksVersion === "socks5"} onChange={() => setSocksVersion("socks5")} />
                    <span>SOCKS5</span>
                  </label>
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="socks-host">{t("settings.proxyAddress")}</label>
                    <input id="socks-host" className="input" dir="ltr" placeholder="127.0.0.1" value={socksHost} onChange={(e) => setSocksHost(e.target.value)} spellCheck={false} />
                  </div>
                  <div className="field">
                    <label htmlFor="socks-port">{t("settings.proxyPort")}</label>
                    <input id="socks-port" className="input" dir="ltr" type="number" min={1} max={65535} value={socksPort} onChange={(e) => setSocksPort(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="socks-user">{t("settings.proxyUsername")}</label>
                    <input id="socks-user" className="input" dir="ltr" autoComplete="off" value={socksUser} onChange={(e) => setSocksUser(e.target.value)} spellCheck={false} />
                  </div>
                  <div className="field">
                    <label htmlFor="socks-pass">{t("settings.proxyPassword")}</label>
                    <input id="socks-pass" className="input" dir="ltr" type="password" autoComplete="new-password" value={socksPass} onChange={(e) => setSocksPass(e.target.value)} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {err && <span className="hint danger-text">{err}</span>}
          <div className="row">
            <button type="button" className="btn primary" onClick={saveManual}>
              {t("actions.save")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function SpecialKeysModal({ settings, set, onClose }: { settings: Settings; set: (p: Partial<Settings>) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [prevOn, setPrevOn] = useState(settings.preventDownloadKeysEnabled);
  const [prevKeys, setPrevKeys] = useState<string[]>(settings.preventDownloadKeys);
  const [forceOn, setForceOn] = useState(settings.forceDownloadKeysEnabled);
  const [forceKeys, setForceKeys] = useState<string[]>(settings.forceDownloadKeys);
  const [ignoreAssets, setIgnoreAssets] = useState(settings.forceIgnoreWebAssets);

  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const save = () => {
    set({
      preventDownloadKeysEnabled: prevOn,
      preventDownloadKeys: prevKeys,
      forceDownloadKeysEnabled: forceOn,
      forceDownloadKeys: forceKeys,
      forceIgnoreWebAssets: ignoreAssets,
    });
    onClose();
  };

  return (
    <Modal
      title={t("settings.specialKeys")}
      onClose={onClose}
      labelId="special-keys-title"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>{t("actions.cancel")}</button>
          <button type="button" className="btn primary" onClick={save}>{t("actions.save")}</button>
        </>
      }
    >
      <div className="proxy-card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="field-label" style={{ color: "var(--text)" }}>{t("settings.preventKeysLabel")}</span>
          <Switch label={t("settings.preventKeysLabel")} checked={prevOn} onChange={setPrevOn} />
        </div>
        <div className="check-row">
          {PREVENT_KEY_OPTIONS.map((k) => (
            <label key={k} className="check-item" style={{ opacity: prevOn ? 1 : 0.5 }}>
              <input type="checkbox" disabled={!prevOn} checked={prevKeys.includes(k)} onChange={() => setPrevKeys(toggle(prevKeys, k))} />
              <span>{k}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="proxy-card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="field-label" style={{ color: "var(--text)" }}>{t("settings.forceKeysLabel")}</span>
          <Switch label={t("settings.forceKeysLabel")} checked={forceOn} onChange={setForceOn} />
        </div>
        <div className="check-row">
          {FORCE_KEY_OPTIONS.map((k) => (
            <label key={k} className="check-item" style={{ opacity: forceOn ? 1 : 0.5 }}>
              <input type="checkbox" disabled={!forceOn} checked={forceKeys.includes(k)} onChange={() => setForceKeys(toggle(forceKeys, k))} />
              <span>{k}</span>
            </label>
          ))}
        </div>
        <label className="check-item" style={{ marginTop: 4 }}>
          <input type="checkbox" checked={ignoreAssets} onChange={(e) => setIgnoreAssets(e.target.checked)} />
          <span className="hint" style={{ color: "var(--text)" }}>{t("settings.forceIgnoreAssets")}</span>
        </label>
      </div>
    </Modal>
  );
}

function CaptureRulesModal({ settings, set, onClose }: { settings: Settings; set: (p: Partial<Settings>) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"types" | "sites">("types");
  const [incExt, setIncExt] = useState(settings.captureIncludeExtensions.join(" "));
  const [excExt, setExcExt] = useState(settings.captureExcludeExtensions.join(" "));
  const [forceSites, setForceSites] = useState(settings.captureForceSites.join(" "));
  const [excSites, setExcSites] = useState(settings.captureExcludeSites.join(" "));

  const splitList = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

  const save = () => {
    set({
      captureIncludeExtensions: splitList(incExt),
      captureExcludeExtensions: splitList(excExt),
      captureForceSites: splitList(forceSites),
      captureExcludeSites: splitList(excSites),
    });
    onClose();
  };

  return (
    <Modal
      title={t("settings.captureRules")}
      onClose={onClose}
      wide
      labelId="capture-rules-title"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>{t("actions.cancel")}</button>
          <button type="button" className="btn primary" onClick={save}>{t("actions.save")}</button>
        </>
      }
    >
      <div className="modal-tabs" role="tablist">
        <button type="button" role="tab" className="modal-tab" aria-selected={tab === "types"} onClick={() => setTab("types")}>
          {t("settings.rulesTabTypes")}
        </button>
        <button type="button" role="tab" className="modal-tab" aria-selected={tab === "sites"} onClick={() => setTab("sites")}>
          {t("settings.rulesTabSites")}
        </button>
      </div>

      {tab === "types" && (
        <>
          <div className="field">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <label htmlFor="inc-ext">{t("settings.includeExtsLabel")}</label>
              <button type="button" className="btn sm ghost" onClick={() => setIncExt(DEFAULT_INCLUDE_EXTS.join(" "))}>
                {t("settings.resetDefault")}
              </button>
            </div>
            <textarea id="inc-ext" className="textarea" dir="ltr" rows={3} placeholder="zip rar 7z mp4 mkv exe pdf …" value={incExt} onChange={(e) => setIncExt(e.target.value)} spellCheck={false} />
            <span className="hint">{t("settings.includeExtsHint")}</span>
          </div>
          <div className="field">
            <label htmlFor="exc-ext">{t("settings.excludeExtsLabel")}</label>
            <textarea id="exc-ext" className="textarea" dir="ltr" rows={2} placeholder="html css js svg png …" value={excExt} onChange={(e) => setExcExt(e.target.value)} spellCheck={false} />
            <span className="hint">{t("settings.excludeExtsHint")}</span>
          </div>
        </>
      )}

      {tab === "sites" && (
        <>
          <div className="field">
            <label htmlFor="force-sites">{t("settings.forceSitesLabel")}</label>
            <textarea id="force-sites" className="textarea" dir="ltr" rows={3} placeholder="soft98.ir *.github.com …" value={forceSites} onChange={(e) => setForceSites(e.target.value)} spellCheck={false} />
            <span className="hint">{t("settings.forceSitesHint")}</span>
          </div>
          <div className="field">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <label htmlFor="exc-sites">{t("settings.excludeSitesLabel")}</label>
              <button type="button" className="btn sm ghost" onClick={() => setExcSites(DEFAULT_EXCLUDE_SITES.join(" "))}>
                {t("settings.resetDefault")}
              </button>
            </div>
            <textarea id="exc-sites" className="textarea" dir="ltr" rows={3} placeholder="*.update.microsoft.com *download.windowsupdate.com …" value={excSites} onChange={(e) => setExcSites(e.target.value)} spellCheck={false} />
            <span className="hint">{t("settings.excludeSitesHint")}</span>
          </div>
        </>
      )}
    </Modal>
  );
}

function BrowserSection({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { t } = useTranslation();
  const toastError = useUi((s) => s.toastError);
  const toast = useUi((s) => s.toast);
  const [status, setStatus] = useState<BrowserIntegrationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => api.getBrowserIntegration().then(setStatus).catch(() => {});
  useEffect(() => {
    void refresh();
  }, [settings.browserIntegration]);
  return (
    <>
      <Row title={t("settings.browserEnabled")}>
        <Switch label={t("settings.browserEnabled")} checked={settings.browserIntegration} onChange={(v) => set({ browserIntegration: v })} />
      </Row>
      {status && (
        <>
          <Row title={t("settings.nativeHost")} desc={status.hostPath ?? undefined}>
            <span className="status-line"><StatusIcon ok={status.hostInstalled} />{status.hostInstalled ? t("settings.hostInstalled") : t("settings.hostMissing")}</span>
          </Row>
          <Row title={t("settings.bridge")} desc={t("settings.protocol", { version: status.protocolVersion })}>
            <span className="status-line"><StatusIcon ok={status.bridgeRunning} />{status.bridgeRunning ? t("settings.running") : t("settings.stopped")}</span>
          </Row>
          {status.browsers.map((b) => (
            <Row key={b.browser} title={b.label} desc={b.manifestPath ?? undefined}>
              <span className="status-line"><StatusIcon ok={b.registered} />{b.registered ? t("settings.registered") : t("settings.notRegistered")}</span>
            </Row>
          ))}
          <Row title={t("settings.extensionId")}>
            <span className="mono select-text">{status.referenceExtensionId}</span>
          </Row>
        </>
      )}
      <Row title={t("settings.extraIds")} desc={t("settings.extraIdsHint")} stack>
        <IdList value={settings.allowedExtensionIds} onCommit={(ids) => set({ allowedExtensionIds: ids })} label={t("settings.extraIds")} />
      </Row>
      <Row title={t("settings.firefoxIds")} stack>
        <IdList value={settings.allowedFirefoxIds} onCommit={(ids) => set({ allowedFirefoxIds: ids })} label={t("settings.firefoxIds")} />
      </Row>
      <div style={{ paddingTop: 14 }}>
        <button
          className="btn"
          disabled={busy || !status?.hostInstalled}
          onClick={async () => {
            setBusy(true);
            try {
              await api.reinstallBrowserIntegration();
              await refresh();
              toast({ tone: "success", title: t("settings.saved") });
            } catch (e) {
              toastError(t("toast.error"), e as CommandError);
            } finally {
              setBusy(false);
            }
          }}
        >
          <RefreshCw aria-hidden="true" />
          {t("settings.reinstall")}
        </button>
      </div>
    </>
  );
}

function IdList({ value, onCommit, label }: { value: string[]; onCommit: (v: string[]) => void; label: string }) {
  const [text, setText] = useState(value.join("\n"));
  useEffect(() => setText(value.join("\n")), [value]);
  return (
    <textarea
      className="textarea"
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const ids = text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
        if (ids.join("\n") !== value.join("\n")) onCommit(ids);
      }}
      spellCheck={false}
    />
  );
}

function EnginesSection({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { t } = useTranslation();
  const toastError = useUi((s) => s.toastError);
  const toast = useUi((s) => s.toast);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [busy, setBusy] = useState<"install" | "update" | "deno" | "ffmpeg" | null>(null);
  const settingUp = useToolSetup((x) => x.current);
  const isWindows = navigator.userAgent.includes("Windows");
  const refresh = () => api.getEngineStatus().then(setStatus).catch(() => {});
  useEffect(() => {
    void refresh();
  }, [settings.ytdlpPath, settings.ffmpegPath, settings.jsRuntimePath, settingUp === null]);

  const runTool = async (kind: "install" | "update" | "deno" | "ffmpeg") => {
    setBusy(kind);
    const title = kind === "deno" ? "Deno" : kind === "ffmpeg" ? "FFmpeg" : "yt-dlp";
    try {
      const out = kind === "install" ? await api.installYtdlp() : kind === "deno" ? await api.installDeno() : kind === "ffmpeg" ? await api.installFfmpeg() : await api.updateYtdlp();
      toast({ tone: "success", title, body: out.split("\n").slice(-2).join(" ") });
      await refresh();
    } catch (e) {
      toastError(title, e as CommandError);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="engine-card">
        <div className="status-line"><StatusIcon ok={true} /><strong>{t("settings.httpEngine")}</strong><span className="muted">HTTP · HTTPS · {t("add.resumable")}</span></div>
      </div>
      <div className="engine-card" style={{ marginTop: 10 }}>
        <div className="status-line">
          <StatusIcon ok={!!status?.ytdlp.available} />
          <strong>{t("settings.ytdlp")}</strong>
          <span className="muted">{status ? (status.ytdlp.available ? `${t("settings.version")} ${status.ytdlp.version}` : status.ytdlp.message) : "…"}</span>
        </div>
        {status?.ytdlp.path && <div className="hint mono">{status.ytdlp.path}</div>}
        <div className="row">
          <CommitInput width={360} label={t("settings.customPath")} placeholder={t("settings.customPath")} value={settings.ytdlpPath} onCommit={(v) => set({ ytdlpPath: v.trim() })} />
          {status?.ytdlp.available ? (
            <button className="btn sm" disabled={!!busy} onClick={() => runTool("update")}>{busy === "update" ? t("settings.updating") : t("settings.update")}</button>
          ) : (
            <button className="btn sm primary" disabled={!!busy} onClick={() => runTool("install")}>{busy === "install" ? t("settings.installing") : t("settings.install")}</button>
          )}
        </div>
        {!status?.ytdlp.available && <div className="hint">{t("settings.installHint")}</div>}
      </div>
      <div className="engine-card" style={{ marginTop: 10 }}>
        <div className="status-line">
          <StatusIcon ok={!!status?.jsRuntime.available} />
          <strong>{t("settings.jsRuntime")}</strong>
          <span className="muted">{status ? (status.jsRuntime.available ? status.jsRuntime.version : t("settings.unavailable")) : "…"}</span>
        </div>
        {status?.jsRuntime.path && <div className="hint mono">{status.jsRuntime.path}</div>}
        <div className="row">
          <CommitInput width={360} label={t("settings.customPath")} placeholder={t("settings.customPath")} value={settings.jsRuntimePath} onCommit={(v) => set({ jsRuntimePath: v.trim() })} />
          {!status?.jsRuntime.available && (
            <button className="btn sm primary" disabled={!!busy} onClick={() => runTool("deno")}>{busy === "deno" ? t("settings.installing") : t("settings.installDeno")}</button>
          )}
        </div>
        <div className="hint">{status?.jsRuntime.available ? t("settings.jsRuntimeOk") : t("settings.jsRuntimeHint")}</div>
      </div>
      <div className="engine-card" style={{ marginTop: 10 }}>
        <div className="status-line">
          <StatusIcon ok={!!status?.ffmpeg.available} />
          <strong>{t("settings.ffmpeg")}</strong>
          <span className="muted">{status ? (status.ffmpeg.available ? `${t("settings.version")} ${status.ffmpeg.version}` : t("settings.unavailable")) : "…"}</span>
        </div>
        {status?.ffmpeg.path && <div className="hint mono">{status.ffmpeg.path}</div>}
        <div className="row">
          <CommitInput width={360} label={t("settings.customPath")} placeholder={t("settings.customPath")} value={settings.ffmpegPath} onCommit={(v) => set({ ffmpegPath: v.trim() })} />
          {!status?.ffmpeg.available && isWindows && (
            <button className="btn sm primary" disabled={!!busy || !!settingUp} onClick={() => runTool("ffmpeg")}>{busy === "ffmpeg" ? t("settings.installing") : t("settings.installFfmpeg")}</button>
          )}
        </div>
        {!status?.ffmpeg.available && <div className="hint">{isWindows ? t("settings.ffmpegHintWindows") : t("settings.ffmpegHint")}</div>}
      </div>
      <Row title={t("settings.videoAutoSetup")} desc={t("settings.videoAutoSetupDesc")}>
        <Switch label={t("settings.videoAutoSetup")} checked={settings.videoAutoSetup} onChange={(v) => set({ videoAutoSetup: v })} />
      </Row>
      <Row title={t("settings.ytdlpAutoUpdate")} desc={t("settings.ytdlpAutoUpdateDesc")}>
        <Switch label={t("settings.ytdlpAutoUpdate")} checked={settings.ytdlpAutoUpdate} onChange={(v) => set({ ytdlpAutoUpdate: v })} />
      </Row>
      <Row title={t("settings.cookiesBrowser")} desc={t("settings.cookiesBrowserDesc")}>
        <select className="select" style={{ width: 200 }} aria-label={t("settings.cookiesBrowser")} value={settings.videoCookiesBrowser} onChange={(e) => set({ videoCookiesBrowser: e.target.value })}>
          <option value="">{t("settings.cookiesNone")}</option>
          {["firefox", "chrome", "edge", "brave", "chromium", "opera", "vivaldi"].map((b) => (
            <option key={b} value={b}>{b[0].toUpperCase() + b.slice(1)}</option>
          ))}
        </select>
      </Row>
      <div className="engine-card" style={{ marginTop: 10 }}>
        <div className="status-line">
          <StatusIcon ok={true} />
          <strong>{t("settings.torrentEngine")}</strong>
          <span className="muted">
            {status?.torrent.library}
            {status && (status.torrent.running ? ` · ${t("settings.listenPort")} ${status.torrent.listenPort ?? "—"} · ${t("settings.dht")} ${status.torrent.dhtEnabled ? "✓" : "—"}` : ` · ${t("settings.torrentNotStarted")}`)}
          </span>
        </div>
      </div>
      <Row title={t("settings.torrentPort")}>
        <CommitInput type="number" width={120} label={t("settings.torrentPort")} value={String(settings.torrentListenPort)} onCommit={(v) => set({ torrentListenPort: Math.max(0, Math.min(65535, Number.parseInt(v, 10) || 0)) })} />
      </Row>
      <Row title={t("settings.enableDht")}>
        <Switch label={t("settings.enableDht")} checked={settings.torrentEnableDht} onChange={(v) => set({ torrentEnableDht: v })} />
      </Row>
      <Row title={t("settings.seedAfter")}>
        <Switch label={t("settings.seedAfter")} checked={settings.torrentSeedAfterCompletion} onChange={(v) => set({ torrentSeedAfterCompletion: v })} />
      </Row>
      <div style={{ paddingTop: 14 }} className="row">
        <button className="btn" onClick={() => void refresh()}><RefreshCw aria-hidden="true" />{t("settings.refresh")}</button>
        <button className="btn" onClick={() => api.openLogsFolder()}>{t("settings.logs")}</button>
      </div>
    </>
  );
}

function CategoriesSection({ categories, reload }: { categories: Category[]; reload: () => Promise<void> }) {
  const { t } = useTranslation();
  const toastError = useUi((s) => s.toastError);
  const [name, setName] = useState("");
  const [exts, setExts] = useState("");
  const save = async (c: Category) => {
    try {
      await api.upsertCategory(c);
      await reload();
    } catch (e) {
      toastError(t("toast.error"), e as CommandError);
    }
  };
  return (
    <>
      <p className="hint" style={{ marginTop: 0 }}>{t("settings.categoriesHint")}</p>
      {categories.map((c) => (
        <div className="setting" key={c.name}>
          <div className="text" style={{ maxWidth: 160 }}>
            <div className="title">{c.name}</div>
            {c.builtin && <div className="desc">{t("settings.builtin")}</div>}
          </div>
          <CommitInput width={360} label={`${c.name} ${t("settings.categoryExtensions")}`} value={c.extensions} onCommit={(v) => save({ ...c, extensions: v })} />
          <button
            className="icon-btn"
            disabled={c.builtin}
            aria-label={`${t("actions.delete")}: ${c.name}`}
            onClick={() => api.deleteCategory(c.name).then(reload).catch((e) => toastError(t("toast.error"), e))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="setting">
        <input className="input" style={{ width: 160 }} placeholder={t("settings.categoryName")} aria-label={t("settings.categoryName")} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" placeholder={t("settings.categoryExtensions")} aria-label={t("settings.categoryExtensions")} value={exts} onChange={(e) => setExts(e.target.value)} />
        <button
          className="btn"
          disabled={!name.trim()}
          onClick={async () => {
            await save({ name: name.trim(), extensions: exts, subfolder: "", builtin: false, sortOrder: 100 + categories.length });
            setName("");
            setExts("");
          }}
        >
          <Plus aria-hidden="true" />
          {t("settings.addCategory")}
        </button>
      </div>
    </>
  );
}


function BackupSection() {
  const { t } = useTranslation();
  const loadSettings = useSettings((s) => s.load);
  const loadQueues = useQueues((s) => s.load);
  const { toast, toastError } = useUi();
  const [includeQueues, setIncludeQueues] = useState(true);
  const [includeSensitive, setIncludeSensitive] = useState(false);
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      const path = await saveDialog({
        defaultPath: "pixidl-settings-backup.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (typeof path !== "string" || !path) return;
      await api.exportSettingsBackup(path, includeQueues, includeSensitive);
      toast({ tone: "success", title: t("settings.backupExported") });
    } catch (e) {
      toastError(t("toast.error"), e as CommandError);
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    setBusy(true);
    try {
      const path = await openDialog({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (typeof path !== "string" || !path) return;
      const problems = await api.importSettingsBackup(path);
      await loadSettings();
      await loadQueues();
      const lang = useSettings.getState().settings?.language;
      if (lang) applyLanguage(lang);
      toast({
        tone: problems.length > 0 ? "info" : "success",
        title: t("settings.backupImported"),
        body: problems.length > 0 ? problems.join(" · ") : undefined,
      });
    } catch (e) {
      toastError(t("toast.error"), e as CommandError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p className="hint" style={{ margin: 0 }}>{t("settings.backupDesc")}</p>
      <Row title={t("settings.backupIncludeQueues")} desc={t("settings.backupIncludeQueuesDesc")}>
        <Switch label={t("settings.backupIncludeQueues")} checked={includeQueues} onChange={setIncludeQueues} />
      </Row>
      <Row title={t("settings.backupIncludeSensitive")} desc={t("settings.backupIncludeSensitiveDesc")}>
        <Switch label={t("settings.backupIncludeSensitive")} checked={includeSensitive} onChange={setIncludeSensitive} />
      </Row>
      <div className="row" style={{ gap: 10, marginTop: 6 }}>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void doExport()}>
          <Download aria-hidden="true" />
          {t("settings.backupExport")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => void doImport()}>
          <Upload aria-hidden="true" />
          {t("settings.backupImport")}
        </button>
      </div>
    </div>
  );
}
