import test from "node:test";
import assert from "node:assert/strict";
import {
  getDayName,
  getHourlySlots,
  getTimeInMinutes,
  isBookableDate,
  isBookableDateTime,
  canTransitionBookingStatus,
  normalizeBookingReason,
} from "../src/modules/bookings/bookingRules.js";
import { normalizeWhatsAppNumber } from "../src/shared/utils/fonnte.js";

test("getDayName validates ISO dates and maps Indonesian weekdays", () => {
  assert.equal(getDayName("2026-11-28"), "Sabtu");
  assert.equal(getDayName("2026-02-30"), null);
  assert.equal(getDayName("28-11-2026"), null);
});

test("getHourlySlots creates only complete one-hour slots", () => {
  assert.deepEqual(getHourlySlots("08:00:00", "11:00:00"), [
    "08:00",
    "09:00",
    "10:00",
  ]);
  assert.deepEqual(getHourlySlots("08:00", "09:30"), ["08:00"]);
  assert.deepEqual(getHourlySlots("17:00", "08:00"), []);
});

test("getTimeInMinutes rejects malformed times", () => {
  assert.equal(getTimeInMinutes("09:30"), 570);
  assert.equal(getTimeInMinutes("24:00"), null);
  assert.equal(getTimeInMinutes("9:30"), null);
});

test("isBookableDate rejects invalid and past dates", () => {
  assert.equal(isBookableDate("2026-11-28", new Date(2026, 10, 28)), true);
  assert.equal(isBookableDate("2026-11-27", new Date(2026, 10, 28)), false);
  assert.equal(isBookableDate("2026-02-30", new Date(2026, 1, 1)), false);
});

test("isBookableDateTime excludes past slots on the current date", () => {
  const now = new Date(2026, 10, 28, 10, 30);
  assert.equal(isBookableDateTime("2026-11-28", "10:00", now), false);
  assert.equal(isBookableDateTime("2026-11-28", "11:00", now), true);
  assert.equal(isBookableDateTime("2026-11-29", "08:00", now), true);
});

test("booking status transitions reject reopening terminal bookings", () => {
  assert.equal(canTransitionBookingStatus("Menunggu", "Diproses"), true);
  assert.equal(canTransitionBookingStatus("Diproses", "Selesai"), true);
  assert.equal(canTransitionBookingStatus("Selesai", "Menunggu"), false);
  assert.equal(canTransitionBookingStatus("Batal", "Diproses"), false);
});

test("booking reasons are trimmed, required, and limited to 500 characters", () => {
  assert.equal(normalizeBookingReason("  Jadwal berubah  "), "Jadwal berubah");
  assert.equal(normalizeBookingReason("a".repeat(500)), "a".repeat(500));
  assert.equal(normalizeBookingReason("a".repeat(501)), null);
  assert.equal(normalizeBookingReason("   "), null);
  assert.equal(normalizeBookingReason(undefined), null);
});

test("WhatsApp numbers normalize to the Indonesian country code", () => {
  assert.equal(normalizeWhatsAppNumber("0812-3456-7890"), "6281234567890");
  assert.equal(normalizeWhatsAppNumber("+62 812 3456 7890"), "6281234567890");
  assert.equal(normalizeWhatsAppNumber("81234567890"), "6281234567890");
  assert.equal(normalizeWhatsAppNumber("abc"), null);
  assert.equal(normalizeWhatsAppNumber("0812"), null);
  assert.equal(normalizeWhatsAppNumber("62812345678901234"), null);
});
