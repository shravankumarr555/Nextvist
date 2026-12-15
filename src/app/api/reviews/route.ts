import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import type { PrivateReviewFeedback } from "@/lib/merchant-data";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      programId?: string;
      rating?: number;
      feedback?: string;
      customerName?: string;
      customerPhone?: string;
    };

    const programId = body.programId?.trim() ?? "";
    const rating = Number(body.rating ?? 0);
    const feedback = body.feedback?.trim() ?? "";
    const customerName = body.customerName?.trim() || "Customer";
    const customerPhone = body.customerPhone?.trim() || "";

    if (!programId || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Program ID and rating (1-5) are required." },
        { status: 400 }
      );
    }

    if (rating <= 3 && !feedback) {
      return NextResponse.json(
        { error: "Please add a short note so the shop can make it right." },
        { status: 400 }
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json({
        ok: true,
        storedRemotely: false,
        id: randomUUID(),
      });
    }

    const admin = createAdminClient();
    const { data: program, error: progErr } = await admin
      .from("loyalty_programs")
      .select("id, merchant_id")
      .eq("id", programId)
      .maybeSingle();

    if (progErr || !program) {
      return NextResponse.json(
        { error: "Loyalty program not found." },
        { status: 404 }
      );
    }

    const { data: userRes, error: userErr } =
      await admin.auth.admin.getUserById(program.merchant_id);

    if (userErr || !userRes?.user) {
      return NextResponse.json(
        { error: "Merchant account not found." },
        { status: 404 }
      );
    }

    const existingUm = (userRes.user.user_metadata ?? {}) as Record<
      string,
      unknown
    >;
    const prevReviews = Array.isArray(existingUm.private_reviews)
      ? (existingUm.private_reviews as PrivateReviewFeedback[])
      : [];

    const entry: PrivateReviewFeedback = {
      id: randomUUID(),
      rating,
      feedback,
      customerName,
      customerPhone,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    const nextReviews = [entry, ...prevReviews].slice(0, 50);

    const { error: updateErr } = await admin.auth.admin.updateUserById(
      program.merchant_id,
      {
        user_metadata: {
          ...existingUm,
          private_reviews: nextReviews,
        },
      }
    );

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      storedRemotely: true,
      review: entry,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
