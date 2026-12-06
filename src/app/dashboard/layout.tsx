import { Suspense } from "react";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DashboardFrame } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";
import { TwaUpdateBanner } from "@/components/TwaUpdateBanner";
import { ReminderScheduler } from "@/components/ReminderScheduler";

async function DashboardAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();

  if (configured) {
    const { user, isAdmin } = await verifyAdminSession();

    if (!user) redirect("/login");
    if (isAdmin) redirect("/admin");
  }

  return (
    <>
      {!configured && (
        <div className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-8">
          <SetupBanner />
        </div>
      )}
      {children}
    </>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardFrame>
      <ReminderScheduler />
      <TwaUpdateBanner />
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl space-y-4 px-4 pt-8 sm:px-8" aria-label="লোড হচ্ছে">
            <div className="h-32 animate-pulse rounded-xl bg-surface" />
            <div className="h-64 animate-pulse border-t border-border" />
          </div>
        }
      >
        <DashboardAuthGate>{children}</DashboardAuthGate>
      </Suspense>
    </DashboardFrame>
  );
}
