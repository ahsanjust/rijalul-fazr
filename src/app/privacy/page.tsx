import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "গোপনীয়তা নীতি (Privacy Policy) | রিজালুল-ফজর · JUST IKSS",
  description:
    "রিজালুল-ফজর দৈনিক আমল ট্র্যাকারের তথ্য ব্যবহার ও গোপনীয়তা নীতিমালা।",
};

export default function PrivacyPage() {
  return (
    <div className="rf-page rf-today-scope min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--paper)]/90 px-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 py-3">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3"
            aria-label="মূল পাতায় ফিরে যান"
          >
            <Image
              src="/images/ikss/ikss-logo.jpg"
              alt="JUST IKSS"
              width={38}
              height={38}
              priority
              className="rounded-xl border border-[var(--line-strong)] object-cover"
            />
            <span>
              <span className="block font-display text-base font-bold leading-tight text-[var(--ink)]">
                রিজালুল-ফজর
              </span>
              <span className="block text-[12px] text-[var(--ink-muted)]">
                JUST IKSS
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle variant="nav" />
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-1.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>মূল পাতা</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <div className="pg-card p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-tint)] text-[var(--brand)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[12px] font-bold tracking-[0.06em] text-[var(--brand)]">
                PRIVACY POLICY · গোপনীয়তা নীতিমালা
              </p>
              <h1 className="rf-display mt-1 text-2xl font-bold text-[var(--ink)] sm:text-3xl">
                রিজালুল-ফজর · তথ্য ও গোপনীয়তা নীতি
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-6 text-sm leading-7 text-[var(--ink-muted)] sm:text-[15px]">
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] p-4 sm:p-5">
              <h2 className="rf-display text-lg font-bold text-[var(--ink)]">
                ১. আমরা কী তথ্য সংগ্রহ করি?
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-[var(--ink)]">অ্যাকাউন্ট পরিচিতি:</strong>{" "}
                  লগইনের জন্য আপনার নাম ও ইমেইল (Google Sign-In ব্যবহার করলে কেবল
                  আপনার মৌলিক প্রোফাইল নাম ও ইমেইল নেওয়া হয়)।
                </li>
                <li>
                  <strong className="text-[var(--ink)]">ইবাদত ও আমল হিসাব:</strong>{" "}
                  আপনার নিজ হাতে সংরক্ষিত দৈনিক ৫ ওয়াক্ত নামাজ, অতিরিক্ত আমল ও
                  ঐচ্ছিক ব্যক্তিগত নোট।
                </li>
                <li>
                  কোনো বিজ্ঞাপন ট্র্যাকার, লোকেশন ট্র্যাকিং বা তৃতীয় পক্ষের কাছে
                  তথ্য বিক্রি করা হয় না।
                </li>
              </ul>
            </section>

            <section>
              <h2 className="rf-display text-lg font-bold text-[var(--ink)]">
                ২. আপনার হিসাব কারা দেখতে পারেন?
              </h2>
              <p className="mt-2">
                আপনার দৈনিক নোট ও ব্যক্তিগত কাস্টম আমল শুধু আপনার অ্যাকাউন্টেই
                সীমাবদ্ধ। মাসিক লিডারবোর্ডে কেবল আপনার নিজের নাম আপনার স্ক্রিনে
                দৃশ্যমান থাকে; অন্য সব অংশগ্রহণকারীর নাম গোপন রাখা হয়। JUST
                IKSS-এর অনুমোদিত সমন্বয়ক অ্যাডমিন টিম শুধুমাত্র সার্বিক
                সহযোগিতা ও ক্যাম্পেইন সমন্বয়ের জন্য অংশগ্রহণমূলক অগ্রগতি দেখতে
                পারেন।
              </p>
            </section>

            <section>
              <h2 className="rf-display text-lg font-bold text-[var(--ink)]">
                ৩. তথ্য সংরক্ষণ ও মুছে ফেলা
              </h2>
              <p className="mt-2">
                সব তথ্য এনক্রিপ্টেড HTTPS সংযোগের মাধ্যমে নিরাপদ Supabase
                ডাটাবেজে সংরক্ষিত থাকে। অফলাইন ব্যবহারের জন্য ডিভাইসে থাকা
                অস্থায়ী ক্যাশ সাইন-আউট করার সাথে সাথেই মুছে ফেলা হয়। অ্যাকাউন্ট বা
                তথ্য মুছে ফেলার জন্য{" "}
                <a
                  href="https://www.facebook.com/JUST.IKSS"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--brand)] underline underline-offset-4"
                >
                  JUST IKSS
                </a>{" "}
                সমন্বয়কদের সাথে যোগাযোগ করতে পারেন।
              </p>
            </section>

            <section className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] p-4 sm:p-5">
              <Lock className="mt-1 h-4 w-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
              <div className="text-[13px] leading-6">
                <p className="font-semibold text-[var(--ink)]">
                  English Summary (For Google OAuth Verification)
                </p>
                <p className="mt-1">
                  Rijalul-Fazr (JUST IKSS) only requests basic Google profile
                  information (`email`, `profile`, `openid`) solely to
                  authenticate members and persist their self-logged daily
                  prayer and habit tracker records. We never sell, rent, or
                  share personal data with advertisers or third parties.
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
