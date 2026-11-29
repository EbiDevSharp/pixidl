-- pixidl — per-queue speed limit and schedule settings.

ALTER TABLE queues ADD COLUMN speed_limit_bps INTEGER;
ALTER TABLE queues ADD COLUMN schedule_json TEXT;
