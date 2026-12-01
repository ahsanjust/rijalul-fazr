import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Gender, UserProfile } from "@/types/amal";

const DEFAULT_FAJR_GOAL_DAYS = 40;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * GET /api/profile
 * Returns the signed-in user's profile row (creating a default one if missing).
 */
export async function GET() {
  const supabase = await createClient();
  if (!supabase) {
    return jsonError("সেবাটি সাময়িকভাবে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।", 503);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("প্রোফাইল দেখতে লগইন করা প্রয়োজন।", 401);
  }

  const { data: existing, error: fetchError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (fetchError) {
    return jsonError(fetchError.message, 500);
  }

  let profile = existing as UserProfile | null;

  if (!profile) {
    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
    const emailPrefix = user.email ? user.email.split("@")[0] : "";
    const gender: Gender = metadata.gender === "female" ? "female" : "male";

    const fallbackProfile = {
      id: user.id,
      full_name: metaName || emailPrefix || "নামাজি",
      gender,
      fajr_goal_days: DEFAULT_FAJR_GOAL_DAYS,
    };

    const { data: created, error: createError } = await supabase
      .from("profiles")
      .insert(fallbackProfile)
      .select("*")
      .single();

    if (createError) {
      // Another request may have created the row first; read it back.
      const { data: retried } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (!retried) {
        return jsonError(createError.message, 500);
      }
      profile = retried as UserProfile;
    } else {
      profile = created as UserProfile;
    }
  }

  return NextResponse.json({ profile, email: user.email ?? "" });
}

/**
 * PATCH /api/profile
 * Updates full_name, gender and fajr_goal_days for the signed-in user.
 */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return jsonError("সেবাটি সাময়িকভাবে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।", 503);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("প্রোফাইল সংরক্ষণ করতে লগইন করা প্রয়োজন।", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("অনুরোধের তথ্য সঠিক নয়।", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("অনুরোধের তথ্য সঠিক নয়।", 400);
  }

  const payload = body as Record<string, unknown>;

  if (typeof payload.full_name !== "string") {
    return jsonError("নাম অবশ্যই টেক্সট হতে হবে।", 400);
  }
  const fullName = payload.full_name.trim();
  if (!fullName) {
    return jsonError("নাম খালি রাখা যাবে না।", 400);
  }
  if (fullName.length > 80) {
    return jsonError("নাম ৮০ অক্ষরের মধ্যে হতে হবে।", 400);
  }

  if (payload.gender !== "male" && payload.gender !== "female") {
    return jsonError("লিঙ্গ পুরুষ অথবা মহিলা হতে হবে।", 400);
  }
  const gender: Gender = payload.gender === "female" ? "female" : "male";

  const goalDays = payload.fajr_goal_days;
  if (
    typeof goalDays !== "number" ||
    !Number.isInteger(goalDays) ||
    goalDays < 1 ||
    goalDays > 365
  ) {
    return jsonError("ফজর লক্ষ্য ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।", 400);
  }

  const updates = {
    full_name: fullName,
    gender,
    fajr_goal_days: goalDays,
    updated_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .maybeSingle();

  if (updateError) {
    return jsonError(updateError.message, 500);
  }

  let profile = updated as UserProfile | null;

  if (!profile) {
    // Profile row was missing; create it with the submitted values.
    const { data: created, error: createError } = await supabase
      .from("profiles")
      .insert({ id: user.id, ...updates })
      .select("*")
      .single();

    if (createError) {
      return jsonError(createError.message, 500);
    }
    profile = created as UserProfile;
  }

  return NextResponse.json({ profile });
}
