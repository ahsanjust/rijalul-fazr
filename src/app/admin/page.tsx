import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { SetupBanner } from "@/components/SetupBanner";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

async function AdminGate() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen bg-[#f5f3ec] px-4 py-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <SetupBanner />
          <AdminDashboardView />
        </div>
      </div>
    );
  }

  const { user, isAdmin } = await verifyAdminSession();

  if (!user) {
    redirect("/login?next=/admin");
  }

  if (!isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f3ec] px-4 py-12">
        <div className="mb-card w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#1a241d]">
            অ্যাডমিন অনুমতি প্রয়োজন
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#667068]">
            এই পাতাটি শুধুমাত্র <strong>JUST IKSS</strong> রিজালুল-ফজর
            অ্যাডমিনদের জন্য সংরক্ষিত। আপনার অ্যাকাউন্ট (
            <span className="font-mono text-[#1a241d]">{user.email}</span>)
            বর্তমানে সাধারণ সদস্য হিসেবে আছে।
          </p>

          <div className="mt-4 rounded-xl border border-[#ebe6da] bg-[#faf8f3] p-3 text-left text-[11px] text-[#667068]">
            <p className="font-semibold text-[#1a241d]">
              অ্যাডমিন অ্যাক্সেস দিতে (Supabase SQL Editor-এ চালান):
            </p>
            <code className="mt-1.5 block overflow-x-auto rounded bg-white p-2 font-mono text-[10px] text-[#0e5b3a]">
              update public.profiles set role = &apos;admin&apos; where id =
              &apos;{user.id}&apos;;
            </code>
          </div>

          <Link
            href="/dashboard"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0e5b3a] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0b492e]"
          >
            <ArrowLeft className="h-4 w-4" />
            ড্যাশবোর্ডে ফিরে যান
          </Link>
        </div>
      </main>
    );
  }

  return <AdminDashboardView />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f5f3ec] px-4 py-10">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="mb-card h-32 animate-pulse bg-white/70" />
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="mb-card h-28 animate-pulse bg-white/70"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
