export type CooldownUnit = "minutes" | "hours" | "days" | "months";

export interface CooldownConfig {
  value: number;
  unit: CooldownUnit;
}

export interface CooldownCheckResult {
  active: boolean;
  lastStampedAt: number | null;
  nextAllowedAt: number | null;
  remainingMs: number;
  humanDuration: string;
  availableAtLabel: string;
  kioskMessage: string;
  ownerWarning: string;
}

export const COOLDOWN_UNITS: ReadonlyArray<{
  value: CooldownUnit;
  label: string;
}> = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
  { value: "months", label: "Months" },
];

export const COOLDOWN_PRESETS: ReadonlyArray<{
  label: string;
  value: number;
  unit: CooldownUnit;
}> = [
  { label: "30 mins", value: 30, unit: "minutes" },
  { label: "24 hours", value: 24, unit: "hours" },
  { label: "7 days", value: 7, unit: "days" },
  { label: "1 month", value: 1, unit: "months" },
  { label: "Off (0)", value: 0, unit: "minutes" },
];

export function normalizeCooldownUnit(
  raw: unknown,
  fallback: CooldownUnit = "minutes"
): CooldownUnit {
  if (
    raw === "minutes" ||
    raw === "hours" ||
    raw === "days" ||
    raw === "months"
  ) {
    return raw;
  }
  return fallback;
}

export function normalizeCooldownValue(raw: unknown, fallback = 30): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(3650, Math.floor(num)));
}

export function computeNextAllowedAt(
  lastTimestampMs: number,
  value: number,
  unit: CooldownUnit
): number {
  if (!lastTimestampMs || value <= 0) return 0;

  switch (unit) {
    case "minutes":
      return lastTimestampMs + value * 60 * 1000;
    case "hours":
      return lastTimestampMs + value * 60 * 60 * 1000;
    case "days":
      return lastTimestampMs + value * 24 * 60 * 60 * 1000;
    case "months": {
      const target = new Date(lastTimestampMs);
      target.setMonth(target.getMonth() + value);
      return target.getTime();
    }
  }
}

export function formatRemainingDuration(remainingMs: number): string {
  if (remainingMs <= 0) return "now";

  const totalSeconds = Math.ceil(remainingMs / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds} ${totalSeconds === 1 ? "second" : "seconds"}`;
  }

  const totalMinutes = Math.ceil(remainingMs / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} ${totalMinutes === 1 ? "minute" : "minutes"}`;
  }

  const totalHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  if (totalHours < 48) {
    return `${totalHours} ${totalHours === 1 ? "hour" : "hours"}`;
  }

  const totalDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  if (totalDays < 60) {
    return `${totalDays} ${totalDays === 1 ? "day" : "days"}`;
  }

  const approxMonths = Math.round(totalDays / 30);
  return `${approxMonths} ${approxMonths === 1 ? "month" : "months"}`;
}

export function formatAvailableAt(timestampMs: number): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toLocaleString();
  }
}

export function evaluateCooldown(
  lastStampedAt: number | undefined,
  value: number,
  unit: CooldownUnit,
  nowMs = Date.now()
): CooldownCheckResult {
  if (!lastStampedAt || value <= 0) {
    return {
      active: false,
      lastStampedAt: lastStampedAt ?? null,
      nextAllowedAt: null,
      remainingMs: 0,
      humanDuration: "",
      availableAtLabel: "",
      kioskMessage: "",
      ownerWarning: "",
    };
  }

  const nextAllowedAt = computeNextAllowedAt(lastStampedAt, value, unit);
  const remainingMs = nextAllowedAt - nowMs;

  if (remainingMs <= 0) {
    return {
      active: false,
      lastStampedAt,
      nextAllowedAt,
      remainingMs: 0,
      humanDuration: "",
      availableAtLabel: "",
      kioskMessage: "",
      ownerWarning: "",
    };
  }

  const humanDuration = formatRemainingDuration(remainingMs);
  const availableAtLabel = formatAvailableAt(nextAllowedAt);

  return {
    active: true,
    lastStampedAt,
    nextAllowedAt,
    remainingMs,
    humanDuration,
    availableAtLabel,
    kioskMessage: `You can collect your next stamp in ${humanDuration} (next stamp available on ${availableAtLabel}).`,
    ownerWarning: `Cooldown active: Next automatic stamp allowed in ${humanDuration} (${availableAtLabel}).`,
  };
}

export function formatCooldownSummary(value: number, unit: CooldownUnit): string {
  if (value <= 0) return "Disabled (unlimited scans)";
  const singular = unit.slice(0, -1);
  return `${value} ${value === 1 ? singular : unit}`;
}
