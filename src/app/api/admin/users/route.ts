import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceAdminClient,
  verifyAdminSession,
} from "@/lib/supabase/admin";
import type { UserRole } from "@/types/amal";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase কনফিগার করা হয়নি।" },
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
  const nextRole: UserRole | null =
    payload.role === "admin" || payload.role === "member" ? payload.role : null;

  if (!UUID_REGEX.test(targetUserId) || !nextRole) {
    return NextResponse.json(
      { error: "সদস্যের আইডি বা রোল সঠিক নয়।" },
      { status: 400 }
    );
  }

  if (targetUserId === user.id && nextRole !== "admin") {
    return NextResponse.json(
      { error: "নিরাপত্তার স্বার্থে নিজের অ্যাডমিন অনুমতি সরানো যাবে না।" },
      { status: 400 }
    );
  }

  const serviceDb = createServiceAdminClient();
  if (!serviceDb) {
    return NextResponse.json(
      { error: "সার্ভিস রোল কী কনফিগার করা নেই।" },
      { status: 503 }
    );
  }

  const { data, error } = await serviceDb
    .from("profiles")
    .update({ role: nextRole, updated_at: new Date().toISOString() })
    .eq("id", targetUserId)
    .select("id, role")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}
