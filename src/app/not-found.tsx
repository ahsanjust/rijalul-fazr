import Link from "next/link";
import { ArrowRight, Home } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";

export default function NotFound() {
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-lg">
        <p className="eyebrow">{toBanglaNumber(404)}</p>
        <h1 className="page-title">পৃষ্ঠাটি পাওয়া যায়নি</h1>
        <p className="mt-4 text-base text-muted">
          ঠিকানাটি ঠিক আছে কি না দেখুন। মূল পাতা অথবা আজকের আমল থেকে আবার শুরু করতে পারেন।
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/dashboard" className="button button-primary">
            আজকের আমল<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/" className="button button-secondary">
            <Home className="h-4 w-4" aria-hidden="true" />মূল পাতায় ফিরে যান
          </Link>
        </div>
        <p className="mt-10 text-sm text-muted">রিজালুল-ফজর · JUST IKSS</p>
      </div>
    </main>
  );
}
