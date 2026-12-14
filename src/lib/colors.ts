export const BRAND_COLOR_PRESETS = [
  { name: "Espresso", hex: "#18181B" },
  { name: "Matcha", hex: "#14532D" },
  { name: "Cobalt", hex: "#1E3A8A" },
  { name: "Terracotta", hex: "#9A3412" },
  { name: "Berry", hex: "#831843" },
  { name: "Slate", hex: "#334155" },
  { name: "Cream", hex: "#F5F0E6" },
  { name: "Sky", hex: "#E0F2FE" },
] as const;

export function normalizeHex(hex: string, fallback = "#18181B"): string {
  const cleaned = hex.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return fallback;
}

/**
 * Computes high-contrast foreground color (#FFFFFF or #111827) from a hex background.
 */
export function getContrastTextColor(
  hex: string,
  mode: "auto" | "light" | "dark" = "auto"
): string {
  if (mode === "light") return "#FFFFFF";
  if (mode === "dark") return "#111827";

  const normalized = normalizeHex(hex);
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  return luminance > 0.42 ? "#111827" : "#FFFFFF";
}

export function isLightColor(hex: string, mode: "auto" | "light" | "dark" = "auto"): boolean {
  return getContrastTextColor(hex, mode) === "#111827";
}

/**
 * Generates a short human-readable 6-char member code from a pass UUID (e.g. "Q7K2ZD").
 */
export function getMemberCode(passId: string): string {
  const stripped = passId.replace(/-/g, "").toUpperCase();
  if (stripped.length >= 6) {
    return stripped.slice(-6);
  }
  return stripped.padStart(6, "0");
}
