import { getContrastTextColor, isLightColor, normalizeHex } from "@/lib/colors";
import { encodeRgbaScanlinesPng } from "@/lib/png-icon";

const HERO_WIDTH = 1032;
const HERO_HEIGHT = 336;
const HERO_STRIDE = HERO_WIDTH * 4 + 1;

type Rgb = [number, number, number];

const HERO_FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function parseHexRgb(hex: string, fallback = "#14213D"): Rgb {
  const clean = normalizeHex(hex, fallback).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function blendPixel(
  raw: Uint8Array,
  x: number,
  y: number,
  color: Rgb,
  alpha: number
) {
  if (x < 0 || x >= HERO_WIDTH || y < 0 || y >= HERO_HEIGHT || alpha <= 0.002) {
    return;
  }
  const a = alpha >= 1 ? 1 : alpha;
  const p = y * HERO_STRIDE + 1 + x * 4;
  const inv = 1 - a;
  raw[p] = clampByte(raw[p] * inv + color[0] * a);
  raw[p + 1] = clampByte(raw[p + 1] * inv + color[1] * a);
  raw[p + 2] = clampByte(raw[p + 2] * inv + color[2] * a);
  raw[p + 3] = 255;
}

function sdRoundedBox(
  px: number,
  py: number,
  halfW: number,
  halfH: number,
  radius: number
): number {
  const qx = Math.abs(px) - (halfW - radius);
  const qy = Math.abs(py) - (halfH - radius);
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - radius;
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(wx, wy);
  const t = clamp01((wx * vx + wy * vy) / lenSq);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function drawRoundedTray(
  raw: Uint8Array,
  left: number,
  top: number,
  right: number,
  bottom: number,
  radius: number,
  fillColor: Rgb,
  fillAlpha: number,
  borderColor: Rgb,
  borderAlpha: number
) {
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const halfW = (right - left) / 2;
  const halfH = (bottom - top) / 2;

  const yMin = Math.max(0, Math.floor(top - 2));
  const yMax = Math.min(HERO_HEIGHT - 1, Math.ceil(bottom + 2));
  const xMin = Math.max(0, Math.floor(left - 2));
  const xMax = Math.min(HERO_WIDTH - 1, Math.ceil(right + 2));

  for (let y = yMin; y <= yMax; y += 1) {
    for (let x = xMin; x <= xMax; x += 1) {
      const sd = sdRoundedBox(x - cx, y - cy, halfW, halfH, radius);
      if (sd <= 1.2) {
        const fillCov = clamp01(0.5 - sd);
        if (fillCov > 0) {
          blendPixel(raw, x, y, fillColor, fillCov * fillAlpha);
        }
        const borderCov = clamp01(1.1 - Math.abs(sd));
        if (borderCov > 0) {
          blendPixel(raw, x, y, borderColor, borderCov * borderAlpha);
        }
      }
    }
  }
}

function drawText5x7(
  raw: Uint8Array,
  text: string,
  startX: number,
  startY: number,
  scale: number,
  color: Rgb,
  alpha = 1
): number {
  const chars = text
    .toUpperCase()
    .split("")
    .map((ch) => (HERO_FONT_5X7[ch] ? ch : " "));

  const charAdvance = 6 * scale;
  for (let i = 0; i < chars.length; i += 1) {
    const bitmap = HERO_FONT_5X7[chars[i]];
    const gx = Math.round(startX + i * charAdvance);
    for (let row = 0; row < 7; row += 1) {
      const rowBits = bitmap[row];
      for (let col = 0; col < 5; col += 1) {
        if (rowBits[col] !== "1") continue;
        const px0 = gx + col * scale;
        const py0 = Math.round(startY + row * scale);
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            blendPixel(raw, px0 + dx, py0 + dy, color, alpha);
          }
        }
      }
    }
  }

  return chars.length * charAdvance;
}

function measureText5x7(text: string, scale: number): number {
  if (!text) return 0;
  return text.length * 6 * scale - scale;
}

function drawStampCircle(
  raw: Uint8Array,
  cx: number,
  cy: number,
  r: number,
  opts: {
    earned: boolean;
    isFinal: boolean;
    accentRgb: Rgb;
    checkInkRgb: Rgb;
    fgRgb: Rgb;
    bgRgb: Rgb;
  }
) {
  const glowPad = opts.earned ? 16 : 4;
  const xMin = Math.max(0, Math.floor(cx - r - glowPad));
  const xMax = Math.min(HERO_WIDTH - 1, Math.ceil(cx + r + glowPad));
  const yMin = Math.max(0, Math.floor(cy - r - glowPad));
  const yMax = Math.min(HERO_HEIGHT - 1, Math.ceil(cy + r + glowPad));

  if (opts.earned) {
    const checkThickness = Math.max(2.6, r * 0.125);
    const ax = cx - r * 0.34;
    const ay = cy + r * 0.03;
    const bx = cx - r * 0.08;
    const by = cy + r * 0.28;
    const ex = cx + r * 0.36;
    const ey = cy - r * 0.24;

    for (let y = yMin; y <= yMax; y += 1) {
      const dy = y - cy;
      for (let x = xMin; x <= xMax; x += 1) {
        const dx = x - cx;
        const dist = Math.hypot(dx, dy);

        // Outer soft glow
        if (dist > r - 0.5 && dist <= r + 15) {
          const t = clamp01(1 - (dist - r) / 15);
          blendPixel(raw, x, y, opts.accentRgb, t * t * 0.42);
        }

        // Solid glowing stamp circle
        const fillCov = clamp01(r + 0.6 - dist);
        if (fillCov > 0) {
          blendPixel(raw, x, y, opts.accentRgb, fillCov);
        }

        // Anti-aliased checkmark inside earned circle
        if (dist < r * 0.72) {
          const d1 = distToSegment(x, y, ax, ay, bx, by);
          const d2 = distToSegment(x, y, bx, by, ex, ey);
          const d = Math.min(d1, d2);
          const checkCov = clamp01(checkThickness + 0.6 - d);
          if (checkCov > 0) {
            blendPixel(raw, x, y, opts.checkInkRgb, checkCov);
          }
        }
      }
    }
    return;
  }

  // Remaining / unearned circle: subtle inner well + crisp dashed ring
  const dashCount = r >= 30 ? 12 : 10;
  const ringMid = r - 1.5;
  const ringHalfWidth = 1.65;

  for (let y = yMin; y <= yMax; y += 1) {
    const dy = y - cy;
    for (let x = xMin; x <= xMax; x += 1) {
      const dx = x - cx;
      const dist = Math.hypot(dx, dy);

      // Subtle translucent inner fill
      const innerCov = clamp01(r - 1.2 - dist);
      if (innerCov > 0) {
        blendPixel(raw, x, y, opts.fgRgb, innerCov * 0.08);
      }

      // Dashed outline circle
      const radialCov = clamp01(ringHalfWidth + 0.6 - Math.abs(dist - ringMid));
      if (radialCov > 0) {
        const angle = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
        const phase = (angle * dashCount) % 1;
        // Soften dash start/end edges slightly
        const dashCov =
          phase < 0.56
            ? clamp01(Math.min(phase * 14, (0.56 - phase) * 14))
            : 0;
        if (dashCov > 0) {
          blendPixel(
            raw,
            x,
            y,
            opts.isFinal ? opts.accentRgb : opts.fgRgb,
            radialCov * dashCov * (opts.isFinal ? 0.85 : 0.48)
          );
        }
      }
    }
  }

  // Draw crisp gift icon on final reward circle
  if (opts.isFinal) {
    const s = r * 0.42;
    const iconColor = opts.accentRgb;
    const ribbonCutColor = opts.bgRgb;
    const gMinX = Math.max(0, Math.floor(cx - s * 1.1));
    const gMaxX = Math.min(HERO_WIDTH - 1, Math.ceil(cx + s * 1.1));
    const gMinY = Math.max(0, Math.floor(cy - s * 1.0));
    const gMaxY = Math.min(HERO_HEIGHT - 1, Math.ceil(cy + s * 1.0));

    for (let y = gMinY; y <= gMaxY; y += 1) {
      const ny = (y - cy) / s;
      for (let x = gMinX; x <= gMaxX; x += 1) {
        const nx = (x - cx) / s;

        // Box base & lid SDF
        const boxSd = sdRoundedBox(nx, ny - 0.34, 0.66, 0.44, 0.12);
        const lidSd = sdRoundedBox(nx, ny + 0.22, 0.8, 0.14, 0.08);
        // Bow loops at top
        const bowLeftDist = Math.abs(Math.hypot(nx + 0.25, ny + 0.53) - 0.18) - 0.075;
        const bowRightDist = Math.abs(Math.hypot(nx - 0.25, ny + 0.53) - 0.18) - 0.075;
        const iconSd = Math.min(boxSd, lidSd, bowLeftDist, bowRightDist);

        const iconCov = clamp01(0.08 - iconSd) * 1.0;
        const cov = iconSd <= 0 ? 1 : clamp01(1 - iconSd * s * 0.85);
        if (cov > 0 || iconCov > 0) {
          const finalCov = Math.max(cov, iconCov);
          blendPixel(raw, x, y, iconColor, finalCov * 0.95);

          // Vertical & horizontal ribbon cutout on box + lid
          const inRibbonV = Math.abs(nx) < 0.11 && ny >= -0.35 && ny <= 0.77;
          const inRibbonH = Math.abs(ny - 0.32) < 0.09 && Math.abs(nx) <= 0.64;
          if (inRibbonV || inRibbonH) {
            blendPixel(raw, x, y, ribbonCutColor, finalCov * 0.75);
          }
        }
      }
    }
  }
}

export interface WalletHeroRenderOptions {
  stamps: number;
  total: number;
  bgHex?: string;
  accentHex?: string;
  rewardLabel?: string;
}

export async function generateWalletHeroPng(
  opts: WalletHeroRenderOptions
): Promise<Uint8Array> {
  const total = Math.max(1, Math.min(20, Math.round(opts.total || 4)));
  const stamps = Math.max(0, Math.min(99, Math.round(opts.stamps || 0)));
  const bgHex = normalizeHex(opts.bgHex ?? "#14213D", "#14213D");
  const isLight = isLightColor(bgHex);
  const fgHex = getContrastTextColor(bgHex);
  const defaultAccent = isLight ? "#0F766E" : "#A3E635";
  const accentHex = normalizeHex(opts.accentHex || defaultAccent, defaultAccent);
  const checkInkHex = getContrastTextColor(accentHex);

  const bgRgb = parseHexRgb(bgHex, "#14213D");
  const fgRgb = parseHexRgb(fgHex, "#FFFFFF");
  const accentRgb = parseHexRgb(accentHex, defaultAccent);
  const checkInkRgb = parseHexRgb(checkInkHex, "#111827");

  const raw = new Uint8Array(HERO_STRIDE * HERO_HEIGHT);

  // 1. Render smooth gradient background + subtle corner ambient highlight
  const glowCx = HERO_WIDTH * 0.88;
  const glowCy = HERO_HEIGHT * 0.15;
  for (let y = 0; y < HERO_HEIGHT; y += 1) {
    const rowOffset = y * HERO_STRIDE;
    raw[rowOffset] = 0;
    const ny = y / HERO_HEIGHT;
    for (let x = 0; x < HERO_WIDTH; x += 1) {
      const nx = x / HERO_WIDTH;
      const gradShift = isLight
        ? 4 - ny * 10 - nx * 4
        : 12 - ny * 22 - nx * 8;

      let r = clampByte(bgRgb[0] + gradShift);
      let g = clampByte(bgRgb[1] + gradShift);
      let b = clampByte(bgRgb[2] + gradShift);

      const glowDist = Math.hypot(x - glowCx, y - glowCy);
      if (glowDist < 280) {
        const gt = (1 - glowDist / 280) ** 2 * 0.16;
        r = clampByte(r * (1 - gt) + accentRgb[0] * gt);
        g = clampByte(g * (1 - gt) + accentRgb[1] * gt);
        b = clampByte(b * (1 - gt) + accentRgb[2] * gt);
      }

      const p = rowOffset + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = 255;
    }
  }

  // 2. Render frosted inner card tray
  drawRoundedTray(
    raw,
    40,
    26,
    HERO_WIDTH - 40,
    HERO_HEIGHT - 26,
    28,
    isLight ? [255, 255, 255] : [255, 255, 255],
    isLight ? 0.55 : 0.09,
    fgRgb,
    isLight ? 0.14 : 0.22
  );

  // 3. Render top status & reward label
  const unlocked = stamps >= total;
  const statusText = unlocked
    ? `REWARD UNLOCKED (${stamps}/${total})`
    : `${stamps} / ${total} STAMPS`;
  drawText5x7(raw, statusText, 76, 54, 3, fgRgb, 0.94);

  const rewardClean = (opts.rewardLabel ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9 /:!&+\-.%,'()]/g, "")
    .slice(0, 24);
  if (rewardClean) {
    const rewardTextWidth = measureText5x7(rewardClean, 3);
    const rewardColor = isLight ? accentRgb : accentRgb;
    drawText5x7(
      raw,
      rewardClean,
      HERO_WIDTH - 76 - rewardTextWidth,
      54,
      3,
      rewardColor,
      0.95
    );
  }

  // 4. Render visual stamp circles row (1 row up to 10 stamps, 2 rows for 11-20)
  const twoRows = total > 10;
  const colsRow1 = twoRows ? Math.ceil(total / 2) : total;
  const colsRow2 = twoRows ? total - colsRow1 : 0;

  const radius =
    total <= 4
      ? 48
      : total <= 6
      ? 42
      : total <= 8
      ? 36
      : total <= 10
      ? 31
      : 24;

  const usableWidth = HERO_WIDTH - 180;
  const drawRow = (startIdx: number, count: number, rowCy: number) => {
    const maxStep = radius * 2 + 30;
    const step =
      count > 1 ? Math.min(maxStep, usableWidth / count) : radius * 2;
    const totalRowSpan = (count - 1) * step;
    const startCx = HERO_WIDTH / 2 - totalRowSpan / 2;

    for (let c = 0; c < count; c += 1) {
      const idx = startIdx + c;
      const cx = startCx + c * step;
      drawStampCircle(raw, cx, rowCy, radius, {
        earned: idx < stamps,
        isFinal: idx === total - 1,
        accentRgb,
        checkInkRgb,
        fgRgb,
        bgRgb,
      });
    }
  };

  if (twoRows) {
    drawRow(0, colsRow1, 146);
    drawRow(colsRow1, colsRow2, 236);
  } else {
    drawRow(0, total, 194);
  }

  return encodeRgbaScanlinesPng(raw, HERO_WIDTH, HERO_HEIGHT);
}
