import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "./Modal";
import { Switch } from "./Switch";
import { api } from "../services/api";
import { useUi, type QueueDialogRequest } from "../stores/ui";
import { MAIN_QUEUE_ID, queueName, useQueues } from "../stores/queues";
import { limitToMBps, parseLimitMBps } from "../lib/format";
import type { CommandError, ScheduleSettings } from "../types";

const DEFAULT_SCHEDULE: ScheduleSettings = {
  enabled: false,
  startTime: "23:00",
  stopTime: "07:00",
  days: [0, 1, 2, 3, 4, 5, 6],
  afterQueue: "nothing",
};

/** Creates a queue, or edits its name, concurrency, speed limit and schedule. */
export function QueueDialog() {
  const req = useUi((s) => s.queueDialog);
  if (!req) return null;
  // Keyed so every opening starts from fresh field values.
  return <QueueDialogBody key={req.mode === "edit" ? `${req.id}:${req.focus}` : "create"} req={req} />;
}

function QueueDialogBody({ req }: { req: QueueDialogRequest }) {
  const { t } = useTranslation();
  const close = () => useUi.getState().openQueueDialog(null);
  const toastError = useUi((s) => s.toastError);
  const queues = useQueues((s) => s.queues);
  const existing = req.mode === "edit" ? queues.find((q) => q.id === req.id) : undefined;
  const isMain = existing?.id === MAIN_QUEUE_ID;
  const [name, setName] = useState(existing ? queueName(existing, t) : "");
  const [max, setMax] = useState(String(existing?.maxConcurrent ?? 2));
  const [speedLimit, setSpeedLimit] = useState(limitToMBps(existing?.speedLimitBps ?? null));
  const [schedule, setSchedule] = useState<ScheduleSettings>(existing?.schedule ?? DEFAULT_SCHEDULE);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const maxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Runs after the Modal focused its first field.
    if (req.mode === "edit" && req.focus === "max") maxRef.current?.select();
  }, [req]);

  const trimmed = name.trim();
  const taken = queues.some((q) => q.id !== existing?.id && queueName(q, t).toLocaleLowerCase() === trimmed.toLocaleLowerCase());
  const nameError = !trimmed && !isMain ? t("queues.nameRequired") : taken ? t("queues.nameTaken") : null;
  const maxValue = Math.min(20, Math.max(1, Math.round(Number(max) || 1)));
  const limitBps = parseLimitMBps(speedLimit);

  const submit = async () => {
    setTouched(true);
    if (nameError || busy) return;
    setBusy(true);
    try {
      if (!existing) {
        const created = await api.createQueue(trimmed, maxValue);
        if (created?.id) {
          if (limitBps !== null) await api.setQueueSpeedLimit(created.id, limitBps);
          if (schedule.enabled) await api.setQueueSchedule(created.id, schedule);
        }
      } else {
        const targetId = existing.id;
        // The main queue keeps its translated default name unless really renamed.
        const newName = isMain && (trimmed === t("queues.main") || !trimmed) ? "" : trimmed;
        if (newName !== existing.name) await api.renameQueue(targetId, newName);
        if (maxValue !== existing.maxConcurrent) await api.setQueueMaxConcurrent(targetId, maxValue);
        if (limitBps !== (existing.speedLimitBps ?? null)) await api.setQueueSpeedLimit(targetId, limitBps);
        if (JSON.stringify(schedule) !== JSON.stringify(existing.schedule)) await api.setQueueSchedule(targetId, schedule);
      }
      close();
    } catch (e) {
      toastError(t("toast.error"), e as CommandError);
    } finally {
      setBusy(false);
    }
  };

  if (req.mode === "edit" && !existing) return null;

  return (
    <Modal
      title={existing ? t("queues.editTitle") : t("queues.newTitle")}
      onClose={close}
      labelId="queue-dialog-title"
      footer={
        <>
          <button className="btn" onClick={close}>{t("actions.back")}</button>
          <button className="btn primary" type="submit" form="queue-form" disabled={busy || (touched && !!nameError)}>
            {existing ? t("actions.save") : t("queues.create")}
          </button>
        </>
      }
    >
      <form
        id="queue-form"
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="field">
          <label htmlFor="queue-name">{t("queues.name")}</label>
          <input
            id="queue-name"
            className={`input ${touched && nameError ? "invalid" : ""}`}
            value={name}
            maxLength={64}
            placeholder={t("queues.namePlaceholder")}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={touched && !!nameError}
            aria-describedby={touched && nameError ? "queue-name-error" : undefined}
          />
          {touched && nameError && <span id="queue-name-error" className="hint danger-text">{nameError}</span>}
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="queue-max">{t("queues.maxConcurrent")}</label>
            <input
              id="queue-max"
              ref={maxRef}
              className="input"
              type="number"
              min={1}
              max={20}
              value={max}
              onChange={(e) => setMax(e.target.value)}
              aria-describedby="queue-max-hint"
            />
            <span id="queue-max-hint" className="hint">{t("queues.maxConcurrentHint")}</span>
          </div>
          <div className="field">
            <label htmlFor="queue-speed">{t("queues.speedLimit")}</label>
            <input
              id="queue-speed"
              className="input"
              inputMode="decimal"
              placeholder={t("settings.unlimited")}
              value={speedLimit}
              onChange={(e) => setSpeedLimit(e.target.value)}
            />
            <span className="hint">{t("queues.speedLimitHint")}</span>
          </div>
        </div>

        <div className="queue-section-sep" />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="field-label" style={{ color: "var(--text)" }}>{t("queues.schedule")}</span>
            <span className="hint">{t("settings.scheduleEnabled")}</span>
          </div>
          <Switch label={t("queues.schedule")} checked={schedule.enabled} onChange={(v) => setSchedule({ ...schedule, enabled: v })} />
        </div>
        {schedule.enabled && (
          <>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="queue-sched-start">{t("settings.scheduleStart")}</label>
                <input
                  id="queue-sched-start"
                  type="time"
                  className="input"
                  value={schedule.startTime}
                  onChange={(e) => e.target.value && setSchedule({ ...schedule, startTime: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="queue-sched-stop">{t("settings.scheduleStop")}</label>
                <input
                  id="queue-sched-stop"
                  type="time"
                  className="input"
                  value={schedule.stopTime}
                  onChange={(e) => e.target.value && setSchedule({ ...schedule, stopTime: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <span className="field-label">{t("settings.scheduleDays")}</span>
              <div className="days" role="group" aria-label={t("settings.scheduleDays")}>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                  const on = schedule.days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      className="day"
                      aria-pressed={on}
                      onClick={() => setSchedule({ ...schedule, days: on ? schedule.days.filter((x) => x !== d) : [...schedule.days, d].sort() })}
                    >
                      {t(`days.${d}`)}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}