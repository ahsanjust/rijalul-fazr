import { Suspense } from "react";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BottomNav, DesktopTopNav } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";

async function DashboardAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();

  if (configured) {
    const { user, isAdmin } = await verifyAdminSession();

    if (!user) {
      redirect("/login");
    }

    // Pure Admin accounts manage the system from /admin and do not use member salah tracking.
    if (isAdmin) {
      redirect("/admin");
    }
  }

  return (
    <>
      {!configured && (
        <div className="px-4 pt-4">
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
    <div className="min-h-screen bg-[#f5f3ec] pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-28 lg:pb-12">
      <DesktopTopNav />
      <div className="mx-auto w-full max-w-lg md:max-w-3xl lg:max-w-5xl">
        <Suspense
          fallback={
            <div className="space-y-4 px-4 pt-6">
              <div className="h-40 animate-pulse rounded-3xl bg-[#0e5b3a]/15" />
              <div className="mb-card h-64 animate-pulse bg-white/70" />
            </div>
          }
        >
          <DashboardAuthGate>{children}</DashboardAuthGate>
        </Suspense>
      </div>
      <BottomNav />
    </div>
  );
}
