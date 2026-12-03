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
      <div className="min-h-screen bg-canvas px-4 py-8">
        <div className="mx-auto max-w-[1120px] space-y-4">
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
      <main id="main-content" className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <div className="app-ambient" aria-hidden="true" />
        <div className="surface relative z-[1] w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-bg text-warning">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-text">
            অ্যাডমিন অনুমতি প্রয়োজন
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            এই পাতাটি শুধুমাত্র <strong>JUST IKSS</strong> রিজালুল-ফজর
            অ্যাডমিনদের জন্য সংরক্ষিত। আপনার অ্যাকাউন্ট (
            <span className="font-mono text-text">{user.email}</span>)
            বর্তমানে সাধারণ সদস্য হিসেবে আছে।
          </p>

          <div className="mt-4 rounded-xl border border-border bg-surface-2 p-3.5 text-left text-sm leading-relaxed text-muted">
            অ্যাডমিন অনুমতির প্রয়োজন হলে <strong className="text-text">JUST IKSS</strong>-এর দায়িত্বশীল অ্যাডমিনের সাথে যোগাযোগ করুন।
          </div>

          <Link
            href="/dashboard"
            className="button button-primary mt-5 w-full"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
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
        <div className="min-h-screen bg-canvas px-4 py-10">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="surface h-32 animate-pulse" />
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="surface h-28 animate-pulse"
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
