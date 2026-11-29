const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const BOOKING_STATUS_TRANSITIONS = {
  Menunggu: ["Diproses", "Batal"],
  Diproses: ["Selesai", "Batal"],
  Selesai: [],
  Batal: [],
};

export const canTransitionBookingStatus = (currentStatus, nextStatus) =>
  BOOKING_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus) ?? false;

export const normalizeBookingReason = (reason) => {
  if (typeof reason !== "string") return null;
  const normalized = reason.trim();
  return normalized && normalized.length <= 500 ? normalized : null;
};

export const getDayName = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return null;
  }

  return DAY_NAMES[parsed.getUTCDay()];
};

export const getTimeInMinutes = (time) => {
  if (typeof time !== "string") return null;

  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const getHourlySlots = (openTime, closeTime) => {
  const openMinutes = getTimeInMinutes(openTime);
  const closeMinutes = getTimeInMinutes(closeTime);
  if (openMinutes === null || closeMinutes === null || closeMinutes <= openMinutes) {
    return [];
  }

  const slots = [];
  for (let minutes = openMinutes; minutes + 60 <= closeMinutes; minutes += 60) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const remainder = String(minutes % 60).padStart(2, "0");
    slots.push(`${hours}:${remainder}`);
  }
  return slots;
};

export const isBookableDate = (date, today = new Date()) => {
  if (!getDayName(date)) return false;
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return date >= todayString;
};

export const isBookableDateTime = (date, time, now = new Date()) => {
  const requestedMinutes = getTimeInMinutes(time);
  if (requestedMinutes === null || !isBookableDate(date, now)) return false;

  const todayString = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  return date !== todayString || requestedMinutes > now.getHours() * 60 + now.getMinutes();
};
