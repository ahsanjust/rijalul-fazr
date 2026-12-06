import { Suspense } from "react";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BottomNav, DesktopTopNav, MobileHeader } from "@/components/BottomNav";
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
    <div className="relative min-h-dvh bg-canvas pb-[calc(64px+env(safe-area-inset-bottom)+12px)] lg:pb-16">
      <div className="scroll-progress" aria-hidden="true" />
      <div className="app-ambient" aria-hidden="true" />
      <div className="relative z-[1]">
        <DesktopTopNav />
        <MobileHeader />
        <main id="main-content" className="mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-[1360px]">
          <ReminderScheduler />
          <TwaUpdateBanner />
          <Suspense
            fallback={
              <div className="space-y-4 px-4 pt-8 sm:px-8" aria-label="লোড হচ্ছে">
                <div className="h-32 animate-pulse rounded-xl bg-surface" />
                <div className="h-64 animate-pulse border-t border-border" />
              </div>
            }
          >
            <DashboardAuthGate>{children}</DashboardAuthGate>
          </Suspense>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
