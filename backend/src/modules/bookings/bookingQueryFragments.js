const ACTIVE_BOOKING_FILTER = "deleted_at IS NULL";

const ACTIVE_BOOKING_FILTER_ALIASED = (alias) => `${alias}.deleted_at IS NULL`;

const buildArchiveBookingSql = (branchFilter = "") =>
  `UPDATE bookings SET deleted_at = NOW() WHERE id = ? AND ${ACTIVE_BOOKING_FILTER}${branchFilter}`;

export {
  ACTIVE_BOOKING_FILTER,
  ACTIVE_BOOKING_FILTER_ALIASED,
  buildArchiveBookingSql,
};
