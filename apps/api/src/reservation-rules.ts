const hour = 3_600_000;

export function reservationDurationMs(value: string | undefined) {
  if (value === undefined) return 7 * 24 * hour;
  if (!/^[1-9]\d{0,2}$/.test(value) || Number(value) > 30 * 24) {
    throw new Error("RESERVATION_HOURS trebuie să fie un număr întreg între 1 și 720.");
  }
  return Number(value) * hour;
}

export function reservationStatus(status: "ACTIVE" | "CANCELLED" | "DELIVERED", expiresAt: Date, now = new Date(), partial = false) {
  return status === "ACTIVE" && expiresAt <= now ? partial ? "IN_REVIEW" : "EXPIRED" : status;
}

export function partialHandover(row: { ownerConfirmedAt: Date | null; borrowerConfirmedAt: Date | null }) {
  return Boolean(row.ownerConfirmedAt) !== Boolean(row.borrowerConfirmedAt);
}

export function holdingReservations(now: Date) {
  return { status: "ACTIVE" as const, OR: [
    { expiresAt: { gt: now } }, { ownerConfirmedAt: { not: null } }, { borrowerConfirmedAt: { not: null } },
  ] };
}
