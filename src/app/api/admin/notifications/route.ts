import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceAdminClient,
  verifyAdminSession,
} from "@/lib/supabase/admin";
import { isMissingTableError } from "@/lib/campaign";
import type { AdminNotificationRecord, NotificationKind } from "@/types/amal";

const VALID_KINDS = new Set<NotificationKind>([
  "info",
  "campaign",
  "reminder",
  "urgent",
]);

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonError("Supabase কনফিগার করা নেই।", 500);
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) return jsonError("লগইন করা প্রয়োজন।", 401);
  if (!isAdmin) return jsonError("শুধুমাত্র অ্যাডমিন প্রবেশ করতে পারবেন।", 403);

  const adminClient = createServiceAdminClient();
  if (!adminClient) return jsonError("সার্ভিস রোল কী কনফিগার করা নেই।", 500);

  const { data: rows, error } = await adminClient
    .from("notifications")
    .select("id, recipient_id, title, message, kind, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ notifications: [], tableReady: false });
    }
    return jsonError(error.message, 500);
  }

  const recipientIds = Array.from(
    new Set(
      (rows ?? [])
        .map((r) => r.recipient_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const nameById = new Map<string, string>();
  if (recipientIds.length > 0) {
    const { data: profiles } = await adminClient
      .from("profiles")
      .select("id, full_name")
      .in("id", recipientIds);

    for (const p of profiles ?? []) {
      nameById.set(String(p.id), p.full_name?.trim() || "সদস্য");
    }
  }

  const notifications: AdminNotificationRecord[] = (rows ?? []).map((row) => {
    const recipientId = row.recipient_id ? String(row.recipient_id) : null;
    return {
      id: String(row.id),
      recipientId,
      recipientName: recipientId
        ? nameById.get(recipientId) ?? "নির্দিষ্ট সদস্য"
        : "সকল সদস্য",
      title: String(row.title ?? ""),
      message: String(row.message ?? ""),
      kind: VALID_KINDS.has(row.kind as NotificationKind)
        ? (row.kind as NotificationKind)
        : "info",
      createdAt: String(row.created_at),
    };
  });

  return NextResponse.json({ notifications, tableReady: true });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("Supabase কনফিগার করা নেই।", 500);
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) return jsonError("লগইন করা প্রয়োজন।", 401);
  if (!isAdmin) return jsonError("শুধুমাত্র অ্যাডমিন পাঠাতে পারবেন।", 403);

  const adminClient = createServiceAdminClient();
  if (!adminClient) return jsonError("সার্ভিস রোল কী কনফিগার করা নেই।", 500);

  const body = (await request.json().catch(() => null)) as {
    recipientId?: unknown;
    title?: unknown;
    message?: unknown;
    kind?: unknown;
  } | null;

  if (!body) return jsonError("অকার্যকর অনুরোধ।", 400);

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!title || title.length > 120) {
    return jsonError("শিরোনাম ১ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।", 400);
  }
  if (!message || message.length > 1000) {
    return jsonError("বার্তা ১ থেকে ১০০০ অক্ষরের মধ্যে হতে হবে।", 400);
  }

  const kind: NotificationKind =
    typeof body.kind === "string" && VALID_KINDS.has(body.kind as NotificationKind)
      ? (body.kind as NotificationKind)
      : "info";

  let recipientId: string | null = null;
  if (typeof body.recipientId === "string" && body.recipientId.trim()) {
    const trimmed = body.recipientId.trim();
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmed
      )
    ) {
      return jsonError("সঠিক সদস্য নির্বাচন করুন।", 400);
    }
    recipientId = trimmed;
  }

  const { data: inserted, error } = await adminClient
    .from("notifications")
    .insert({
      recipient_id: recipientId,
      title,
      message,
      kind,
      created_by: user.id,
    })
    .select("id, recipient_id, title, message, kind, created_at")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return jsonError(
        "Supabase ডাটাবেজে notifications টেবিল এখনো তৈরি করা হয়নি। অনুগ্রহ করে supabase/schema.sql রান করুন।",
        503
      );
    }
    return jsonError(error.message, 500);
  }

  let recipientName = "সকল সদস্য";
  if (recipientId) {
    const { data: profile } = await adminClient
      .from("profiles")
      .select("full_name")
      .eq("id", recipientId)
      .maybeSingle();
    recipientName = profile?.full_name?.trim() || "নির্দিষ্ট সদস্য";
  }

  const record: AdminNotificationRecord = {
    id: String(inserted.id),
    recipientId,
    recipientName,
    title: String(inserted.title),
    message: String(inserted.message),
    kind: inserted.kind as NotificationKind,
    createdAt: String(inserted.created_at),
  };

  return NextResponse.json({ notification: record }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("Supabase কনফিগার করা নেই।", 500);
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) return jsonError("লগইন করা প্রয়োজন।", 401);
  if (!isAdmin) return jsonError("শুধুমাত্র অ্যাডমিন মুছতে পারবেন।", 403);

  const adminClient = createServiceAdminClient();
  if (!adminClient) return jsonError("সার্ভিস রোল কী কনফিগার করা নেই।", 500);

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (
    !id ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return jsonError("সঠিক নোটিফিকেশন আইডি প্রয়োজন।", 400);
  }

  const { error } = await adminClient.from("notifications").delete().eq("id", id);
  if (error) {
    if (isMissingTableError(error)) {
      return jsonError("notifications টেবিল পাওয়া যায়নি।", 503);
    }
    return jsonError(error.message, 500);
  }

  return NextResponse.json({ ok: true });
}
