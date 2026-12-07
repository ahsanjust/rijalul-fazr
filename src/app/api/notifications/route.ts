import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isMissingTableError } from "@/lib/campaign";
import type { AppNotification, NotificationKind } from "@/types/amal";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      notifications: [],
      unreadCount: 0,
      tableReady: false,
    });
  }

  const supabase = await createClient();
  if (!supabase) return jsonError("Supabase ক্লায়েন্ট তৈরি হয়নি।", 500);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return jsonError("লগইন করা প্রয়োজন।", 401);
  }

  const [notifRes, readsRes] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, recipient_id, title, message, kind, created_at")
      .or(`recipient_id.is.null,recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("notification_reads")
      .select("notification_id")
      .eq("user_id", user.id),
  ]);

  if (notifRes.error) {
    if (isMissingTableError(notifRes.error)) {
      return NextResponse.json({
        notifications: [],
        unreadCount: 0,
        tableReady: false,
      });
    }
    return jsonError(notifRes.error.message, 500);
  }

  if (readsRes.error && !isMissingTableError(readsRes.error)) {
    return jsonError(readsRes.error.message, 500);
  }

  const readIds = new Set(
    (readsRes.data ?? []).map((row) => String(row.notification_id))
  );

  const notifications: AppNotification[] = (notifRes.data ?? []).map((row) => ({
    id: String(row.id),
    recipientId: row.recipient_id ? String(row.recipient_id) : null,
    title: String(row.title ?? ""),
    message: String(row.message ?? ""),
    kind: (row.kind as NotificationKind) || "info",
    createdAt: String(row.created_at),
    isRead: readIds.has(String(row.id)),
  }));

  const unreadCount = notifications.reduce(
    (acc, item) => (item.isRead ? acc : acc + 1),
    0
  );

  return NextResponse.json({
    notifications,
    unreadCount,
    tableReady: true,
  });
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true });
  }

  const supabase = await createClient();
  if (!supabase) return jsonError("Supabase ক্লায়েন্ট তৈরি হয়নি।", 500);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return jsonError("লগইন করা প্রয়োজন।", 401);
  }

  const body = (await request.json().catch(() => null)) as {
    notificationId?: unknown;
    markAll?: unknown;
  } | null;
  if (!body) return jsonError("অকার্যকর অনুরোধ।", 400);

  let targetIds: string[] = [];

  if (body.markAll === true) {
    const { data: visible, error: fetchError } = await supabase
      .from("notifications")
      .select("id")
      .or(`recipient_id.is.null,recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(50);

    if (fetchError) {
      if (isMissingTableError(fetchError)) return NextResponse.json({ ok: true });
      return jsonError(fetchError.message, 500);
    }
    targetIds = (visible ?? []).map((r) => String(r.id));
  } else if (typeof body.notificationId === "string" && body.notificationId.trim()) {
    const trimmed = body.notificationId.trim();
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmed
      )
    ) {
      return jsonError("সঠিক নোটিফিকেশন আইডি দিন।", 400);
    }
    targetIds = [trimmed];
  } else {
    return jsonError("নোটিফিকেশন আইডি পাওয়া যায়নি।", 400);
  }

  if (targetIds.length === 0) {
    return NextResponse.json({ ok: true });
  }

  const rows = targetIds.map((notificationId) => ({
    notification_id: notificationId,
    user_id: user.id,
  }));

  const { error: upsertError } = await supabase
    .from("notification_reads")
    .upsert(rows, { onConflict: "notification_id,user_id" });

  if (upsertError && !isMissingTableError(upsertError)) {
    return jsonError(upsertError.message, 500);
  }

  return NextResponse.json({ ok: true });
}
