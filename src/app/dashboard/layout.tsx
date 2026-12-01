import { Suspense } from "react";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BottomNav, DesktopTopNav, MobileHeader } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";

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
        <div className="mx-auto max-w-5xl px-4 pt-4">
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
    <div className="min-h-screen bg-canvas pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-10">
      <DesktopTopNav />
      <MobileHeader />
      <main id="main-content" className="mx-auto w-full max-w-lg md:max-w-3xl lg:max-w-6xl">
        <Suspense
          fallback={
            <div className="space-y-4 px-4 pt-6" aria-label="লোড হচ্ছে">
              <div className="h-28 animate-pulse rounded-lg bg-surface-muted" />
              <div className="surface h-64 animate-pulse" />
            </div>
          }
        >
          <DashboardAuthGate>{children}</DashboardAuthGate>
        </Suspense>
      </main>
      <BottomNav />
    </div>
  );
}
