import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { verifyAdminSession } from "@/lib/supabase/admin";
import { SetupBanner } from "@/components/SetupBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

async function AdminGate() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rf-page rf-today-scope min-h-screen bg-[var(--paper)] px-4 py-8 text-[var(--ink)]">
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
      <main
        id="main-content"
        className="rf-page rf-today-scope relative flex min-h-screen flex-col items-center justify-center bg-[var(--paper)] px-4 py-12 text-[var(--ink)]"
      >
        <div className="absolute top-4 right-4">
          <ThemeToggle variant="nav" />
        </div>
        <div className="pg-card relative z-[1] w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-tint)] text-[var(--kaza)]">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="rf-display mt-4 text-xl font-semibold text-[var(--ink)]">
            অ্যাডমিন অনুমতি প্রয়োজন
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            এই পাতাটি শুধুমাত্র <strong className="text-[var(--ink)]">JUST IKSS</strong> রিজালুল-ফজর
            অ্যাডমিনদের জন্য সংরক্ষিত। আপনার অ্যাকাউন্ট (
            <span className="font-mono text-[var(--ink)]">{user.email}</span>)
            বর্তমানে সাধারণ সদস্য হিসেবে আছে।
          </p>

          <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface-quiet)] p-3.5 text-left text-sm leading-relaxed text-[var(--ink-muted)]">
            অ্যাডমিন অনুমতির প্রয়োজন হলে <strong className="text-[var(--ink)]">JUST IKSS</strong>-এর দায়িত্বশীল অ্যাডমিনের সাথে যোগাযোগ করুন।
          </div>

          <Link
            href="/dashboard"
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-4 py-2.5 text-sm font-bold text-[var(--on-brand)] shadow-[var(--shadow-brand)] transition-opacity hover:opacity-95"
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
        <div className="rf-page rf-today-scope min-h-screen bg-[var(--paper)] px-4 py-10">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="pg-card h-32 animate-pulse" />
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="pg-card h-28 animate-pulse"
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
