/**
 * Exhibitions are rooms with dates. Dates are whole days in UTC ("2027-01-03"), both
 * included, exactly as the database compares them (room_is_walkable in the migrations).
 */

export type RoomDates = { opensOn: string | null; closesOn: string | null };

/** Where a room is in its life: not open yet, on show, or closed. */
export type RoomMoment = "coming" | "now" | "past";

/** Today, as the database counts days. */
export const todayUtc = () => new Date().toISOString().slice(0, 10);

export function roomMoment({ opensOn, closesOn }: RoomDates, today = todayUtc()): RoomMoment {
  if (opensOn && opensOn > today) return "coming";
  if (closesOn && closesOn < today) return "past";
  return "now";
}

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const format = (day: string, year: boolean) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(noon(day));

/** "3 January 2027"; the year is left out when it's this one. */
export const dayName = (day: string, today = todayUtc()) => format(day, day.slice(0, 4) !== today.slice(0, 4));

/** A room's dates in a few words ("3 January – 28 February", "Until 28 February", "Closed 3 January"), or null without dates. */
export function datesLine({ opensOn, closesOn }: RoomDates, today = todayUtc()): string | null {
  const thisYear = today.slice(0, 4);
  if (opensOn && closesOn) {
    if (opensOn === closesOn) return dayName(opensOn, today);
    const sameYear = opensOn.slice(0, 4) === closesOn.slice(0, 4);
    return `${format(opensOn, !sameYear)} – ${format(closesOn, closesOn.slice(0, 4) !== thisYear)}`;
  }
  if (closesOn) return `${closesOn < today ? "Closed" : "Until"} ${dayName(closesOn, today)}`;
  if (opensOn) return opensOn > today ? `From ${dayName(opensOn, today)}` : `Since ${dayName(opensOn, today)}`;
  return null;
}

/** Whole days from today to a day (0: today). */
export const daysUntil = (day: string, today = todayUtc()) =>
  Math.round((noon(day).getTime() - noon(today).getTime()) / 86_400_000);

/** Where a room is in its life, for the Studio: "Opens 3 January", "Past exhibition". Null when it's simply on show. */
export function showLine(room: RoomDates & { keepAfter: boolean }, today = todayUtc()): string | null {
  const moment = roomMoment(room, today);
  if (moment === "coming") return `Opens ${dayName(room.opensOn!, today)}`;
  if (moment === "past") return room.keepAfter ? "Past exhibition" : `Closed ${dayName(room.closesOn!, today)}`;
  return room.closesOn ? `On show until ${dayName(room.closesOn, today)}` : null;
}
