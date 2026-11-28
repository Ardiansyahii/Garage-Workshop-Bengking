-- Adds per-schedule slot capacity and the index used by booking slot checks.
-- Safe to run more than once: MySQL does not support ADD COLUMN IF NOT EXISTS,
-- so each change is guarded with an information_schema lookup.

SET @has_slot_capacity := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'schedules'
    AND column_name = 'slot_capacity'
);
SET @sql := IF(
  @has_slot_capacity = 0,
  'ALTER TABLE schedules ADD COLUMN slot_capacity INT NOT NULL DEFAULT 3',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_slot_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'bookings'
    AND index_name = 'idx_bookings_slot'
);
SET @sql := IF(
  @has_slot_index = 0,
  'CREATE INDEX idx_bookings_slot ON bookings (bengkel_id, booking_date, booking_time, status)',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
