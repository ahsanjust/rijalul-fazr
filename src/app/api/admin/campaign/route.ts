import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceAdminClient,
  verifyAdminSession,
} from "@/lib/supabase/admin";
import {
  DEFAULT_CAMPAIGN_TITLE,
  isMissingTableError,
} from "@/lib/campaign";
import { getCampaignSettingsServer } from "@/lib/campaignServer";
import { isValidCalendarDate } from "@/lib/scoring";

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

  const settings = await getCampaignSettingsServer();
  return NextResponse.json(settings);
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("Supabase কনফিগার করা নেই।", 500);
  }

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) return jsonError("লগইন করা প্রয়োজন।", 401);
  if (!isAdmin) return jsonError("শুধুমাত্র অ্যাডমিন পরিবর্তন করতে পারবেন।", 403);

  const adminClient = createServiceAdminClient();
  if (!adminClient) {
    return jsonError("সার্ভিস রোল কী কনফিগার করা নেই।", 500);
  }

  const body = (await request.json().catch(() => null)) as {
    campaignDays?: unknown;
    campaignTitle?: unknown;
    announcementText?: unknown;
    startDate?: unknown;
    syncAllProfiles?: unknown;
  } | null;

  if (!body) return jsonError("অকার্যকর অনুরোধ।", 400);

  const days = Number(body.campaignDays);
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    return jsonError("ক্যাম্পেইন সময়কাল ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।", 400);
  }

  const title =
    typeof body.campaignTitle === "string" && body.campaignTitle.trim()
      ? body.campaignTitle.trim().slice(0, 120)
      : DEFAULT_CAMPAIGN_TITLE;

  const announcementText =
    typeof body.announcementText === "string"
      ? body.announcementText.trim().slice(0, 400)
      : "";

  let startDate: string | null = null;
  if (typeof body.startDate === "string" && body.startDate.trim()) {
    const trimmedDate = body.startDate.trim();
    if (!isValidCalendarDate(trimmedDate)) {
      return jsonError("শুরুর তারিখ সঠিক ফরম্যাটে (YYYY-MM-DD) দিন।", 400);
    }
    startDate = trimmedDate;
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await adminClient
    .from("campaign_settings")
    .upsert(
      {
        id: 1,
        campaign_days: days,
        campaign_title: title,
        announcement_text: announcementText,
        start_date: startDate,
        updated_by: user.id,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    )
    .select(
      "campaign_days, campaign_title, announcement_text, start_date, updated_at"
    )
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return jsonError(
        "Supabase ডাটাবেজে campaign_settings টেবিল এখনো তৈরি করা হয়নি। অনুগ্রহ করে supabase/schema.sql রান করুন।",
        503
      );
    }
    return jsonError(error.message, 500);
  }

  const shouldSyncProfiles = body.syncAllProfiles !== false;
  if (shouldSyncProfiles) {
    // Keep member profiles aligned with the official admin-announced campaign duration.
    const { error: syncError } = await adminClient
      .from("profiles")
      .update({ fajr_goal_days: days, updated_at: nowIso })
      .neq("fajr_goal_days", days);
    if (syncError) {
      return jsonError(syncError.message, 500);
    }
  }

  return NextResponse.json({
    campaignDays: Number(data.campaign_days),
    campaignTitle: data.campaign_title,
    announcementText: data.announcement_text ?? "",
    startDate: data.start_date ?? null,
    updatedAt: data.updated_at ?? nowIso,
    tableReady: true,
  });
}
