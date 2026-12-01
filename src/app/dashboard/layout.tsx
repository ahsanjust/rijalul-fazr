import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BottomNav } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

    if (!user) {
      redirect("/login");
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f3ec] pb-24">
      <div className="mx-auto w-full max-w-lg">
        {!configured && (
          <div className="px-4 pt-4">
            <SetupBanner />
          </div>
        )}
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
