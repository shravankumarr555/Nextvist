import { NextResponse } from "next/server";
import { generateMonogramPng } from "@/lib/png-icon";
import { normalizeHex } from "@/lib/colors";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawText = searchParams.get("text") ?? "NV";
  const rawBg = searchParams.get("bg") ?? "#18181B";

  const bg = normalizeHex(rawBg, "#18181B");
  const png = await generateMonogramPng(rawText, bg, 192);
  const bodyBuffer = new Uint8Array(png.length);
  bodyBuffer.set(png);

  return new NextResponse(bodyBuffer.buffer, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
