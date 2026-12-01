import { NextResponse } from "next/server";
import { getCampaignSettingsServer } from "@/lib/campaignServer";

export async function GET() {
  const settings = await getCampaignSettingsServer();
  return NextResponse.json(settings);
}
