import Link from "next/link";
import { AlertCircle } from "lucide-react";

export function SetupBanner() {
  return (
    <details className="notice notice-warning mb-4" role="status">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        Supabase সংযোগ প্রয়োজন · সেটআপ নির্দেশনা
      </summary>
      <div className="mt-4 space-y-2">
        <p>অ্যাকাউন্টে নামাজের হিসাব সংরক্ষণ করতে ডাটাবেজ সংযোগ করুন।</p>
        <p>
          <code>.env.local</code> ফাইলে <code>NEXT_PUBLIC_SUPABASE_URL</code> এবং{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> বসান, তারপর{" "}
          <code>supabase/schema.sql</code> রান করুন।
        </p>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
          হোমপেজে ফিরে যান
        </Link>
      </div>
    </details>
  );
}
