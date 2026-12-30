import { NextResponse } from "next/server";
import { isLightColor, normalizeHex } from "@/lib/colors";
import { generateWalletHeroPng } from "@/lib/wallet-hero-png";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const rawStamps = Number.parseInt(searchParams.get("stamps") ?? "0", 10);
  const rawTotal = Number.parseInt(searchParams.get("total") ?? "4", 10);
  const stamps = Number.isFinite(rawStamps) ? Math.max(0, rawStamps) : 0;
  const total = Number.isFinite(rawTotal)
    ? Math.max(1, Math.min(20, rawTotal))
    : 4;

  const rawBg = searchParams.get("bg") ?? "#14213D";
  const bgHex = normalizeHex(rawBg, "#14213D");
  const defaultAccent = isLightColor(bgHex) ? "#0F766E" : "#A3E635";
  const rawAccent = searchParams.get("accent") ?? defaultAccent;
  const accentHex = normalizeHex(rawAccent, defaultAccent);
  const rewardLabel = searchParams.get("reward") ?? "";

  const png = await generateWalletHeroPng({
    stamps,
    total,
    bgHex,
    accentHex,
    rewardLabel,
  });

  const bodyBuffer = new Uint8Array(png.length);
  bodyBuffer.set(png);

  return new NextResponse(bodyBuffer.buffer, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
