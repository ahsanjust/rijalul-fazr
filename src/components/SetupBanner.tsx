import Link from "next/link";
import { AlertCircle } from "lucide-react";

export function SetupBanner() {
  return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            Supabase ডাটাবেজ এখনো সংযুক্ত করা হয়নি
          </p>
          <p className="text-xs leading-relaxed text-amber-900/90">
            প্রতি ইউজারের নামাজের হিসাব ডাটাবেজে সেভ করতে{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
              .env.local
            </code>{" "}
            ফাইলে{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            এবং{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            বসান এবং{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
              supabase/schema.sql
            </code>{" "}
            রান করুন।
          </p>
          <Link
            href="/"
            className="inline-block text-xs font-semibold text-[#0e5b3a] underline"
          >
            হোমপেজে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
