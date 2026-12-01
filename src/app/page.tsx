import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ShieldCheck,
  Sunrise,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isEmailInAdminList } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { toBanglaNumber } from "@/lib/scoring";

const FEATURES = [
  {
    icon: Sunrise,
    title: "৫ ওয়াক্ত নামাজের সহজ হিসাব",
    description:
      "ফজর থেকে এশা—প্রতিটি ওয়াক্তের ফরজ, সুন্নত ও জামাত এক ট্যাপে রেকর্ড করুন।",
  },
  {
    icon: CalendarDays,
    title: "ফজর ক্যাম্পেইন ও মাসিক অগ্রগতি",
    description:
      "ক্যালেন্ডার হিটম্যাপ, ফজরের স্ট্রিক আর জামাতের পরিসংখ্যান দেখুন এক নজরে।",
  },
  {
    icon: ShieldCheck,
    title: "আপনার অ্যাকাউন্টে নিরাপদ সংরক্ষণ",
    description:
      "সব হিসাব আপনার Supabase অ্যাকাউন্টে সেভ থাকে—যেকোনো ডিভাইস থেকে লগইন করে দেখুন।",
  },
];

async function HomeCta() {
  let signedIn = false;
  let isAdmin = false;

  if (isSupabaseConfigured()) {
    try {
      const cookieStore = await cookies();
      const hasAuthCookie = cookieStore
        .getAll()
        .some(
          (c) => c.name.startsWith("sb-") && c.name.includes("auth-token")
        );

      if (hasAuthCookie) {
        const supabase = await createClient();
        if (supabase) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          signedIn = Boolean(user);
          if (user) {
            if (isEmailInAdminList(user.email)) {
              isAdmin = true;
            } else {
              const { data: profile } = await supabase
                .from("profiles")
                .select("role")
                .eq("id", user.id)
                .maybeSingle();
              isAdmin = profile?.role === "admin";
            }
          }
        }
      }
    } catch {
      signedIn = false;
      isAdmin = false;
    }
  }

  const ctaHref = !signedIn ? "/login" : isAdmin ? "/admin" : "/dashboard";

  return (
    <div className="mt-6 md:mx-auto md:max-w-md">
      <Link
        href={ctaHref}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0e5b3a] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b492e]"
      >
        <span>
          {isAdmin ? "অ্যাডমিন প্যানেলে প্রবেশ করুন" : "বিসমিল্লাহ, শুরু করি"}
        </span>
        <ArrowRight className="h-4 w-4" />
      </Link>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-[#667068]">
        {isAdmin
          ? "আপনি অ্যাডমিন হিসেবে লগইন করা আছেন—সব সদস্যের পরিসংখ্যান দেখুন।"
          : signedIn
            ? "আপনি লগইন করা আছেন—আজকের নামাজের হিসাব দেখে নিন।"
            : "অ্যাকাউন্ট খুললে আপনার সব হিসাব নিরাপদে সংরক্ষিত থাকবে।"}
      </p>
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f5f3ec]">
      {/* Hero */}
      <div className="islamic-pattern-bg rounded-b-[2.5rem] px-4 pt-10 pb-14 text-white shadow-sm sm:px-5 sm:pt-12 sm:pb-16">
        <div className="mx-auto max-w-md text-center md:max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-emerald-50">
            <Sunrise className="h-3.5 w-3.5" />
            JUST IKSS · একটি দাওয়াহ ও আমল কার্যক্রম
          </span>
          <h1 className="mt-4 text-[28px] font-bold leading-tight sm:text-4xl">
            রিজালুল-ফজর
          </h1>
          <p className="mt-1 text-xs font-semibold tracking-wider text-emerald-100/90">
            Rijalul-Fazr · JUST Islamic Knowledge Seekers&apos; Society
          </p>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-emerald-50/90">
            JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)-এর
            রিজালুল-ফজর কার্যক্রমের অংশ হিসেবে প্রতিদিনের {toBanglaNumber(5)}{" "}
            ওয়াক্ত নামাজ, সুন্নত ও জামাতের হিসাব রাখার সহজ সঙ্গী।
          </p>
        </div>
      </div>

      <main className="mx-auto -mt-9 w-full max-w-md px-4 pb-14 md:max-w-3xl lg:max-w-4xl">
        <div className="space-y-3 md:grid md:grid-cols-3 md:gap-4 md:space-y-0">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <section key={title} className="mb-card flex items-start gap-3.5 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e7f3ec] text-[#0e5b3a]">
                <Icon className="h-5 w-5" strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-snug text-[#1a241d]">
                  {title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#667068]">
                  {description}
                </p>
              </div>
            </section>
          ))}
        </div>

        <Suspense
          fallback={
            <div className="mt-6 md:mx-auto md:max-w-md">
              <Link
                href="/login"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0e5b3a] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b492e]"
              >
                <span>বিসমিল্লাহ, শুরু করি</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          }
        >
          <HomeCta />
        </Suspense>

        <footer className="mt-10 space-y-1 text-center text-[11px] text-[#667068]">
          <p className="font-medium text-[#1a241d]">
            রিজালুল-ফজর (Rijalul-Fazr) · JUST Islamic Knowledge Seekers&apos; Society
          </p>
          <p>
            <a
              href="https://www.facebook.com/JUST.IKSS"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0e5b3a] underline-offset-2 hover:underline"
            >
              JUST IKSS অফিসিয়াল ফেসবুক পেজ →
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
}
