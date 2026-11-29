import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVE_BOOKING_FILTER,
  ACTIVE_BOOKING_FILTER_ALIASED,
  buildArchiveBookingSql,
} from "../src/modules/bookings/bookingQueryFragments.js";

test("filter booking aktif tidak menghilangkan baris yang baru diarsipkan", () => {
  assert.equal(ACTIVE_BOOKING_FILTER, "deleted_at IS NULL");
  assert.equal(ACTIVE_BOOKING_FILTER_ALIASED("bk"), "bk.deleted_at IS NULL");
});

test("arsip booking memakai UPDATE dan bukan DELETE", () => {
  const sql = buildArchiveBookingSql();
  assert.match(sql, /^UPDATE bookings SET deleted_at = NOW\(\)/);
  assert.match(sql, /WHERE id = \? AND deleted_at IS NULL$/);
  assert.doesNotMatch(sql, /DELETE/);
});

test("filter scope admin tetap digabungkan setelah filter arsip", () => {
  const sql = buildArchiveBookingSql(" AND bengkel_id = ?");
  assert.equal(
    sql,
    "UPDATE bookings SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL AND bengkel_id = ?",
  );
});
