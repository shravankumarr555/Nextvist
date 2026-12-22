import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  buildGoogleReviewWriteUrl,
  getGoogleMapsServerKey,
} from "@/lib/google-places";

export async function GET(request: Request) {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSafeClient();
      const {
        data: { user },
      } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const { searchParams } = new URL(request.url);
    const placeId = searchParams.get("placeId")?.trim() ?? "";

    if (!placeId) {
      return NextResponse.json(
        { error: "placeId is required." },
        { status: 400 }
      );
    }

    const apiKey = getGoogleMapsServerKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GOOGLE_MAPS_API_KEY is not configured on the server." },
        { status: 500 }
      );
    }

    // 1. Try classic Google Place Details API
    const legacyUrl = new URL(
      "https://maps.googleapis.com/maps/api/place/details/json"
    );
    legacyUrl.searchParams.set("place_id", placeId);
    legacyUrl.searchParams.set("fields", "place_id,name,formatted_address");
    legacyUrl.searchParams.set("key", apiKey);

    const legacyRes = await fetch(legacyUrl.toString(), { cache: "no-store" });
    const legacyData = (await legacyRes.json()) as {
      status?: string;
      error_message?: string;
      result?: {
        place_id?: string;
        name?: string;
        formatted_address?: string;
      };
    };

    if (legacyData.status === "OK" && legacyData.result) {
      const resolvedId = legacyData.result.place_id || placeId;
      return NextResponse.json({
        placeId: resolvedId,
        name: legacyData.result.name || "",
        formattedAddress: legacyData.result.formatted_address || "",
        googleReviewUrl: buildGoogleReviewWriteUrl(resolvedId),
      });
    }

    // 2. Fallback to Google Places API (New)
    const newRes = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "id,displayName,formattedAddress",
        },
        cache: "no-store",
      }
    );

    if (newRes.ok) {
      const newData = (await newRes.json()) as {
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
      };
      const resolvedId = newData.id || placeId;
      return NextResponse.json({
        placeId: resolvedId,
        name: newData.displayName?.text || "",
        formattedAddress: newData.formattedAddress || "",
        googleReviewUrl: buildGoogleReviewWriteUrl(resolvedId),
      });
    }

    const newErrText = await newRes.text().catch(() => "");
    return NextResponse.json(
      {
        error:
          legacyData.error_message ||
          newErrText ||
          "Could not load Google Place details.",
      },
      { status: 502 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Place details failed." },
      { status: 500 }
    );
  }
}
