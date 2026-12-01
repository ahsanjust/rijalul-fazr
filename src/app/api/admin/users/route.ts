import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceAdminClient,
  verifyAdminSession,
} from "@/lib/supabase/admin";
import type { Gender, UserRole } from "@/types/amal";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "সেবাটি এই মুহূর্তে চালু নেই।" },
      { status: 503 }
    );
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "অনুরোধের তথ্য সঠিক নয়।" },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "অনুরোধের তথ্য সঠিক নয়।" },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;
  const targetUserId =
    typeof payload.userId === "string" ? payload.userId.trim() : "";

  if (!UUID_REGEX.test(targetUserId)) {
    return NextResponse.json(
      { error: "সদস্যের আইডি সঠিক নয়।" },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.role !== undefined) {
    const nextRole: UserRole | null =
      payload.role === "admin" || payload.role === "member"
        ? payload.role
        : null;
    if (!nextRole) {
      return NextResponse.json({ error: "রোল সঠিক নয়।" }, { status: 400 });
    }
    if (targetUserId === user.id && nextRole !== "admin") {
      return NextResponse.json(
        { error: "নিরাপত্তার স্বার্থে নিজের অ্যাডমিন অনুমতি সরানো যাবে না।" },
        { status: 400 }
      );
    }
    updates.role = nextRole;
  }

  if (typeof payload.full_name === "string") {
    const trimmed = payload.full_name.trim().slice(0, 80);
    if (!trimmed) {
      return NextResponse.json(
        { error: "নাম খালি রাখা যাবে না।" },
        { status: 400 }
      );
    }
    updates.full_name = trimmed;
  }

  if (payload.gender !== undefined) {
    const g: Gender | null =
      payload.gender === "male" || payload.gender === "female"
        ? payload.gender
        : null;
    if (!g) {
      return NextResponse.json({ error: "লিঙ্গ সঠিক নয়।" }, { status: 400 });
    }
    updates.gender = g;
  }

  if (payload.fajr_goal_days !== undefined) {
    const goal = Number(payload.fajr_goal_days);
    if (!Number.isFinite(goal) || goal < 1 || goal > 365) {
      return NextResponse.json(
        { error: "লক্ষ্য ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।" },
        { status: 400 }
      );
    }
    updates.fajr_goal_days = Math.floor(goal);
  }

  const serviceDb = createServiceAdminClient();
  if (!serviceDb) {
    return NextResponse.json(
      { error: "প্রশাসনিক সেবা সাময়িকভাবে চালু নেই।" },
      { status: 503 }
    );
  }

  const { data, error } = await serviceDb
    .from("profiles")
    .update(updates)
    .eq("id", targetUserId)
    .select("id, full_name, gender, role, fajr_goal_days")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "সেবাটি এই মুহূর্তে চালু নেই।" },
      { status: 503 }
    );
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let targetUserId =
    request.nextUrl.searchParams.get("userId")?.trim() ?? "";

  if (!targetUserId) {
    try {
      const body = (await request.json()) as { userId?: string };
      targetUserId = typeof body?.userId === "string" ? body.userId.trim() : "";
    } catch {
      targetUserId = "";
    }
  }

  if (!UUID_REGEX.test(targetUserId)) {
    return NextResponse.json(
      { error: "সদস্যের আইডি সঠিক নয়।" },
      { status: 400 }
    );
  }

  if (targetUserId === user.id) {
    return NextResponse.json(
      { error: "নিজের অ্যাডমিন অ্যাকাউন্ট মুছে ফেলা যাবে না।" },
      { status: 400 }
    );
  }

  const serviceDb = createServiceAdminClient();
  if (!serviceDb) {
    return NextResponse.json(
      { error: "প্রশাসনিক সেবা সাময়িকভাবে চালু নেই।" },
      { status: 503 }
    );
  }

  const { error } = await serviceDb.auth.admin.deleteUser(targetUserId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deletedUserId: targetUserId });
}
