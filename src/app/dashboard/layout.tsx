import { Suspense } from "react";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DashboardFrame } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";
import { TwaUpdateBanner } from "@/components/TwaUpdateBanner";
import { ReminderScheduler } from "@/components/ReminderScheduler";

async function DashboardAdminGate() {
  const configured = isSupabaseConfigured();
  if (!configured) return null;

  const { user, isAdmin } = await verifyAdminSession();
  if (!user) redirect("/login");
  if (isAdmin) redirect("/admin");

  return null;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();

  return (
    <DashboardFrame>
      <ReminderScheduler />
      <TwaUpdateBanner />
      <Suspense fallback={null}>
        <DashboardAdminGate />
      </Suspense>
      {!configured && (
        <div className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-8">
          <SetupBanner />
        </div>
      )}
      {children}
    </DashboardFrame>
  );
}
