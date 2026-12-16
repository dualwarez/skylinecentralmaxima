import type { Tables } from "@/integrations/supabase/types";
import { IMG } from "@/deck/data";

export type Unit = Tables<"crm_units">;
export type BookingEvent = Tables<"crm_booking_events">;

/** Database status values. "booked" is shown to staff as "Sold". */
export type UnitStatus = "available" | "blocked" | "booked";

export const STATUS_LABELS: Record<UnitStatus, string> = {
  available: "Available",
  blocked: "Blocked",
  booked: "Sold",
};

export const UNIT_TYPES = ["1 RK", "1 BHK", "2 BHK"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];
export const NO_TYPE = "unset";

/** Floor plan images that already exist in the project's assets. */
export const LAYOUTS: Record<string, { label: string; image: string }> = {
  plan1bhk1: { label: "1 BHK · Plan A", image: IMG.plan1bhk1 },
  plan1bhk2: { label: "1 BHK · Plan B", image: IMG.plan1bhk2 },
  plan2bhk1: { label: "2 BHK · Plan A", image: IMG.plan2bhk1 },
  plan2bhk2: { label: "2 BHK · Plan B", image: IMG.plan2bhk2 },
};

export const EVENT_LABELS: Record<string, string> = {
  booked: "Sold",
  blocked: "Blocked",
  unblocked: "Unblocked",
  released: "Sale undone",
};

export function unitStatus(unit: Pick<Unit, "status">): UnitStatus {
  return unit.status === "booked" || unit.status === "blocked" ? unit.status : "available";
}

export function formatWhen(value: string) {
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatArea(value: number | null) {
  return value == null ? null : `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })} sq ft`;
}

export function floorLabel(floor: number) {
  return floor === 0 ? "Ground floor" : `Floor ${floor}`;
}

/** Flat position on a floor, e.g. unit 1705 → "05". */
export function flatPosition(unit: Pick<Unit, "unit_number" | "floor">) {
  const digits = unit.unit_number.replace(/\D/g, "");
  const floorPrefix = String(unit.floor);
  const rest = digits.startsWith(floorPrefix) ? digits.slice(floorPrefix.length) : digits.slice(-2);
  return rest.padStart(2, "0");
}

export function todayIso() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function isBlockExpired(unit: Pick<Unit, "status" | "block_until">) {
  return unit.status === "blocked" && !!unit.block_until && unit.block_until < todayIso();
}

export type StatusCounts = Record<UnitStatus, number>;

export function countStatuses(units: Unit[]): StatusCounts {
  const counts: StatusCounts = { available: 0, blocked: 0, booked: 0 };
  for (const unit of units) counts[unitStatus(unit)] += 1;
  return counts;
}

export type FloorGroup = { floor: number; units: Unit[]; counts: StatusCounts };
export type TowerGroup = { tower: string; floors: FloorGroup[]; counts: StatusCounts };

export function groupByTowerAndFloor(units: Unit[]): TowerGroup[] {
  const towers = new Map<string, Map<number, Unit[]>>();
  for (const unit of units) {
    const floors = towers.get(unit.tower) ?? new Map<number, Unit[]>();
    floors.set(unit.floor, [...(floors.get(unit.floor) ?? []), unit]);
    towers.set(unit.tower, floors);
  }
  return [...towers.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([tower, floorMap]) => {
      const floors = [...floorMap.entries()]
        .sort(([a], [b]) => a - b)
        .map(([floor, floorUnits]) => ({
          floor,
          units: [...floorUnits].sort((a, b) => a.unit_number.localeCompare(b.unit_number, undefined, { numeric: true })),
          counts: countStatuses(floorUnits),
        }));
      return { tower, floors, counts: countStatuses(floors.flatMap(floor => floor.units)) };
    });
}

export function actorName(event: BookingEvent, currentUserId: string | undefined) {
  if (event.actor_id && event.actor_id === currentUserId) return "You";
  return event.actor_username ?? "A team member";
}

export type UnitRoom = { name: string; size: string };

/** Room list stored on a unit, as printed on the developer's floor plan. */
export function unitRooms(unit: Pick<Unit, "rooms">): UnitRoom[] {
  if (!Array.isArray(unit.rooms)) return [];
  return unit.rooms.flatMap(room => {
    if (!room || typeof room !== "object" || Array.isArray(room)) return [];
    const { name, size } = room as Record<string, unknown>;
    return typeof name === "string" && typeof size === "string" ? [{ name, size }] : [];
  });
}
