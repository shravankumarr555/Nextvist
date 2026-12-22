import { NextResponse } from "next/server";
import { createSafeClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  getLocationsForMerchant,
  resolveUserMerchantMembership,
} from "@/lib/multistore";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSafeClient();
    if (!supabase) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { locationId?: string | null };
    const locationId = body.locationId ? String(body.locationId).trim() : "";

    const membership = await resolveUserMerchantMembership(
      user.id,
      user.email ?? ""
    );
    const merchantId = membership?.merchantId ?? user.id;

    if (membership?.assignedLocationId && locationId !== membership.assignedLocationId) {
      return NextResponse.json(
        { error: "Your account is restricted to its assigned branch." },
        { status: 403 }
      );
    }

    if (locationId) {
      const locations = await getLocationsForMerchant(merchantId);
      if (!locations.some((l) => l.id === locationId)) {
        return NextResponse.json(
          { error: "Branch location not found." },
          { status: 404 }
        );
      }
    }

    const response = NextResponse.json({
      ok: true,
      activeLocationId: locationId || null,
    });
    if (locationId) {
      response.cookies.set("nextvisit_active_location", locationId, {
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
        sameSite: "lax",
      });
    } else {
      response.cookies.delete("nextvisit_active_location");
    }
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
