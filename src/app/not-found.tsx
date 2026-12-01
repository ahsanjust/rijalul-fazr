import Link from "next/link";
import { ArrowRight, Home, Search } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f3ec] px-4 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-card p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#e7f3ec] text-[#0e5b3a]">
            <Search className="h-8 w-8" strokeWidth={1.8} />
          </div>

          <p className="mt-5 text-xs font-bold tracking-widest text-[#0e5b3a]">
            {toBanglaNumber(404)}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#1a241d]">
            পৃষ্ঠাটি পাওয়া যায়নি
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#667068]">
            আপনি যে পৃষ্ঠাটি খুঁজছেন সেটি সরানো হয়েছে অথবা ঠিকানাটি ভুল। নিচের
            বোতাম থেকে আবার শুরু করুন।
          </p>

          <div className="mt-6 space-y-2.5">
            <Link
              href="/dashboard"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0e5b3a] py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0b492e] active:scale-[0.98]"
            >
              <span>ড্যাশবোর্ডে যান</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#e8e3d7] bg-white py-3 text-sm font-semibold text-[#1a241d] transition-colors hover:bg-[#faf8f3] active:scale-[0.98]"
            >
              <Home className="h-4 w-4" />
              মূল পাতায় ফিরুন
            </Link>
          </div>
        </div>

        <p className="mt-5 text-[11px] text-[#667068]">
          রিজালুল-ফজর (Rijalul-Fazr) · JUST IKSS
        </p>
      </div>
    </main>
  );
}
