import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getGoogleMapsServerKey } from "@/lib/google-places";

export interface PlaceAutocompletePrediction {
  placeId: string;
  name: string;
  secondaryText: string;
  description: string;
}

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
    const input = searchParams.get("input")?.trim() ?? "";

    if (input.length < 2) {
      return NextResponse.json({ configured: true, predictions: [] });
    }

    const apiKey = getGoogleMapsServerKey();
    if (!apiKey) {
      return NextResponse.json({
        configured: false,
        predictions: [],
        error: "GOOGLE_MAPS_API_KEY is not configured on the server.",
      });
    }

    // 1. Try classic Google Places Autocomplete API
    const legacyUrl = new URL(
      "https://maps.googleapis.com/maps/api/place/autocomplete/json"
    );
    legacyUrl.searchParams.set("input", input);
    legacyUrl.searchParams.set("language", "en");
    legacyUrl.searchParams.set("key", apiKey);

    const legacyRes = await fetch(legacyUrl.toString(), { cache: "no-store" });
    const legacyData = (await legacyRes.json()) as {
      status?: string;
      error_message?: string;
      predictions?: Array<{
        place_id?: string;
        description?: string;
        structured_formatting?: {
          main_text?: string;
          secondary_text?: string;
        };
      }>;
    };

    if (legacyData.status === "OK" || legacyData.status === "ZERO_RESULTS") {
      const predictions: PlaceAutocompletePrediction[] = (
        legacyData.predictions ?? []
      )
        .filter((p) => Boolean(p.place_id))
        .map((p) => ({
          placeId: p.place_id!,
          name:
            p.structured_formatting?.main_text ||
            p.description ||
            "Unnamed Place",
          secondaryText: p.structured_formatting?.secondary_text || "",
          description: p.description || "",
        }));

      return NextResponse.json({ configured: true, predictions });
    }

    // 2. Fallback to Google Places API (New) if project has Places API (New) enabled
    const newRes = await fetch(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
        },
        body: JSON.stringify({
          input,
          languageCode: "en",
        }),
        cache: "no-store",
      }
    );

    if (newRes.ok) {
      const newData = (await newRes.json()) as {
        suggestions?: Array<{
          placePrediction?: {
            placeId?: string;
            text?: { text?: string };
            structuredFormat?: {
              mainText?: { text?: string };
              secondaryText?: { text?: string };
            };
          };
        }>;
      };

      const predictions: PlaceAutocompletePrediction[] = (
        newData.suggestions ?? []
      )
        .map((s) => s.placePrediction)
        .filter((p): p is NonNullable<typeof p> => Boolean(p?.placeId))
        .map((p) => ({
          placeId: p.placeId!,
          name:
            p.structuredFormat?.mainText?.text ||
            p.text?.text ||
            "Unnamed Place",
          secondaryText: p.structuredFormat?.secondaryText?.text || "",
          description: p.text?.text || "",
        }));

      return NextResponse.json({ configured: true, predictions });
    }

    const newErrText = await newRes.text().catch(() => "");
    return NextResponse.json(
      {
        configured: true,
        predictions: [],
        error:
          legacyData.error_message ||
          newErrText ||
          `Google Places search failed (${legacyData.status ?? newRes.status}).`,
      },
      { status: 502 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        predictions: [],
        error: err instanceof Error ? err.message : "Places lookup failed.",
      },
      { status: 500 }
    );
  }
}
