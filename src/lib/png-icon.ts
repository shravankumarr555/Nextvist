import { getContrastTextColor, normalizeHex } from "@/lib/colors";

const FONT_5X7: Record<string, string[]> = {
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
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 0xff];
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i += 1) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(crcInput), false);
  return out;
}

async function deflateZlib(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== "undefined") {
    const cs = new CompressionStream("deflate");
    const writer = cs.writable.getWriter();
    const copy = new Uint8Array(raw.length);
    copy.set(raw);
    void writer.write(copy);
    void writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  // Fallback: uncompressed zlib stored blocks
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  const maxBlock = 65535;
  for (let offset = 0; offset < raw.length; offset += maxBlock) {
    const end = Math.min(offset + maxBlock, raw.length);
    const slice = raw.subarray(offset, end);
    const isFinal = end === raw.length;
    const header = new Uint8Array(5);
    header[0] = isFinal ? 0x01 : 0x00;
    const len = slice.length;
    header[1] = len & 0xff;
    header[2] = (len >>> 8) & 0xff;
    const nlen = len ^ 0xffff;
    header[3] = nlen & 0xff;
    header[4] = (nlen >>> 8) & 0xff;
    blocks.push(header, slice);
  }

  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < raw.length; i += 1) {
    s1 = (s1 + raw[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = new Uint8Array(4);
  const adlerView = new DataView(adler.buffer);
  adlerView.setUint32(0, ((s2 << 16) | s1) >>> 0, false);
  blocks.push(adler);

  const total = blocks.reduce((acc, b) => acc + b.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const b of blocks) {
    out.set(b, pos);
    pos += b.length;
  }
  return out;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, "#18181B").slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function getShopMonogram(shopName: string): string {
  const words = (shopName || "NV").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[0][0]?.toUpperCase() ?? "N";
    const second = words[1][0]?.toUpperCase() ?? "V";
    return `${first}${second}`;
  }
  const single = (words[0] ?? "NV").toUpperCase();
  return single.slice(0, 2) || "NV";
}

function isPixelInGlyph(
  text: string,
  px: number,
  py: number,
  size: number,
  scale: number
): boolean {
  const chars = text
    .toUpperCase()
    .split("")
    .filter((ch) => Boolean(FONT_5X7[ch]))
    .slice(0, 2);

  if (chars.length === 0) return false;

  const glyphCols = 5;
  const glyphRows = 7;
  const gapCols = chars.length > 1 ? 2 : 0;
  const totalCols = chars.length * glyphCols + (chars.length - 1) * gapCols;
  const totalW = totalCols * scale;
  const totalH = glyphRows * scale;

  const startX = Math.floor((size - totalW) / 2);
  const startY = Math.floor((size - totalH) / 2);

  const relX = px - startX;
  const relY = py - startY;
  if (relX < 0 || relY < 0 || relX >= totalW || relY >= totalH) {
    return false;
  }

  const col = Math.floor(relX / scale);
  const row = Math.floor(relY / scale);

  if (chars.length === 1) {
    return FONT_5X7[chars[0]][row]?.[col] === "1";
  }

  if (col < glyphCols) {
    return FONT_5X7[chars[0]][row]?.[col] === "1";
  }
  if (col >= glyphCols + gapCols) {
    return FONT_5X7[chars[1]][row]?.[col - glyphCols - gapCols] === "1";
  }
  return false;
}

export async function encodeRgbaScanlinesPng(
  raw: Uint8Array,
  width: number,
  height: number
): Promise<Uint8Array> {
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = await deflateZlib(raw);
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makePngChunk("IHDR", ihdr);
  const idatChunk = makePngChunk("IDAT", compressed);
  const iendChunk = makePngChunk("IEND", new Uint8Array(0));

  const total =
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length;
  const png = new Uint8Array(total);
  let pos = 0;
  for (const part of [signature, ihdrChunk, idatChunk, iendChunk]) {
    png.set(part, pos);
    pos += part.length;
  }
  return png;
}

export async function generateMonogramPng(
  text: string,
  bgHex: string,
  size = 192
): Promise<Uint8Array> {
  const normalizedBg = normalizeHex(bgHex, "#18181B");
  const fgHex = getContrastTextColor(normalizedBg);
  const [br, bg, bb] = parseHexRgb(normalizedBg);
  const [fr, fg, fb] = parseHexRgb(fgHex);

  const cleanText =
    text
      .toUpperCase()
      .replace(/[^A-Z0-9&+-]/g, "")
      .slice(0, 2) || "NV";

  const scale = cleanText.length === 1 ? 12 : 10;
  const raw = new Uint8Array((size * 4 + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0;
    for (let x = 0; x < size; x += 1) {
      const p = rowOffset + 1 + x * 4;
      const inLetter = isPixelInGlyph(cleanText, x, y, size, scale);
      if (inLetter) {
        raw[p] = fr;
        raw[p + 1] = fg;
        raw[p + 2] = fb;
        raw[p + 3] = 255;
      } else {
        raw[p] = br;
        raw[p + 1] = bg;
        raw[p + 2] = bb;
        raw[p + 3] = 255;
      }
    }
  }

  return encodeRgbaScanlinesPng(raw, size, size);
}
