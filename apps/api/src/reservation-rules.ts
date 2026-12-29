const hour = 3_600_000;

export function reservationDurationMs(value: string | undefined) {
  if (value === undefined) return 7 * 24 * hour;
  if (!/^[1-9]\d{0,2}$/.test(value) || Number(value) > 30 * 24) {
    throw new Error("RESERVATION_HOURS trebuie să fie un număr întreg între 1 și 720.");
  }
  return Number(value) * hour;
}

export function reservationStatus(status: "ACTIVE" | "CANCELLED" | "DELIVERED", expiresAt: Date, now = new Date()) {
  return status === "ACTIVE" && expiresAt <= now ? "EXPIRED" : status;
}
