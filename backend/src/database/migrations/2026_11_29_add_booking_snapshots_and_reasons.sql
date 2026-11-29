-- Add immutable booking price snapshots and persist customer change reasons.
-- Existing rows are marked as estimates because the historic agreed price
-- cannot be recovered from the current service catalog.

SET @has_price_snapshot := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND column_name = 'service_price_snapshot'
);
SET @sql := IF(
  @has_price_snapshot = 0,
  'ALTER TABLE bookings ADD COLUMN service_price_snapshot VARCHAR(50) NULL',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_price_source := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND column_name = 'service_price_snapshot_source'
);
SET @sql := IF(
  @has_price_source = 0,
  'ALTER TABLE bookings ADD COLUMN service_price_snapshot_source ENUM(''booking'', ''migration'') NULL',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_cancel_reason := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND column_name = 'cancellation_reason'
);
SET @sql := IF(
  @has_cancel_reason = 0,
  'ALTER TABLE bookings ADD COLUMN cancellation_reason VARCHAR(500) NULL',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reschedule_reason := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND column_name = 'latest_reschedule_reason'
);
SET @sql := IF(
  @has_reschedule_reason = 0,
  'ALTER TABLE bookings ADD COLUMN latest_reschedule_reason VARCHAR(500) NULL',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE bookings b
JOIN services s ON s.id = b.service_id
SET b.service_price_snapshot = s.price,
    b.service_price_snapshot_source = 'migration'
WHERE b.service_price_snapshot IS NULL;
