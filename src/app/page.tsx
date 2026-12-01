import { Suspense } from "react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Flame,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sunrise,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { toBanglaNumber } from "@/lib/scoring";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import { getCampaignSettingsServer } from "@/lib/campaignServer";

async function CampaignDaysLabel() {
  const { campaignDays } = await getCampaignSettingsServer();
  return <>{toBanglaNumber(campaignDays)}</>;
}

const FEATURES = [
  {
    icon: Sunrise,
    title: "৫ ওয়াক্ত নামাজের সহজ হিসাব",
    description:
      "ফজর থেকে এশা—প্রতিটি ওয়াক্তের ফরজ, সুন্নত, জামাত ও ওয়াক্তের লাইভ সময়সূচি এক জায়গায়।",
  },
  {
    icon: CalendarDays,
    title: "৩০ দিনের ফজর চ্যালেঞ্জ ও ধারা",
    description:
      "ফজর ক্যাম্পেইন স্ট্রিক, মাসিক ক্যালেন্ডার হিটম্যাপ ও দৈনিক স্কোর গ্রাফ দেখুন এক নজরে।",
  },
  {
    icon: ShieldCheck,
    title: "সম্পূর্ণ ব্যক্তিগত ও নিরাপদ",
    description:
      "আপনার সব নামাজ ও আমলের হিসাব আপনার অ্যাকাউন্টে নিরাপদে সংরক্ষিত থাকে যেকোনো ডিভাইস থেকে।",
  },
];

const GALLERY_ITEMS = [
  {
    src: "/images/ikss/central-mosque-blue-hour.png",
    alt: "যবিপ্রবি কেন্দ্রীয় মসজিদ",
    badge: "কেন্দ্রীয় মসজিদ · ফজরের প্রহর",
    title: "ভোরের শান্ত আকাশ ও যবিপ্রবি কেন্দ্রীয় মসজিদ",
    subtitle: "ফজরের জামাতের মাধ্যমে দিনের প্রথম ও শ্রেষ্ঠ সূচনা।",
    spanClass: "md:col-span-7",
    aspectClass: "aspect-[4/3]",
  },
  {
    src: "/images/ikss/quran-circle.jpg",
    alt: "কেন্দ্রীয় মসজিদে কুরআন ও তা’লিমের আসর",
    badge: "কুরআন ও তা’লিম",
    title: "নীরব অধ্যয়ন ও কুরআনের আসর",
    subtitle: "মসজিদের আঙিনায় শিক্ষার্থীদের নিয়মিত ইলম ও আমলের চর্চা।",
    spanClass: "md:col-span-5",
    aspectClass: "aspect-[4/3] md:aspect-auto md:h-full",
  },
  {
    src: "/images/ikss/mosque-halaqa.jpg",
    alt: "মসজিদে শিক্ষার্থীদের হালাকা",
    badge: "ভ্রাতৃত্ব ও হালাকা",
    title: "একসাথে বসা, শেখা ও পরস্পরকে উৎসাহ দেওয়া",
    subtitle: "দ্বীনের পথে অবিচল থাকতে নেক সোহবত ও সম্মিলিত প্রচেষ্টা।",
    spanClass: "md:col-span-6",
    aspectClass: "aspect-[16/10]",
  },
  {
    src: "/images/ikss/just-campus.jpg",
    alt: "সবুজ-শ্যামল যশোর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় ক্যাম্পাস",
    badge: "যবিপ্রবি ক্যাম্পাস",
    title: "সবুজ-শ্যামল যবিপ্রবি প্রাঙ্গণ",
    subtitle: "JUST Islamic Knowledge Seekers' Society (JUST IKSS)-এর উদ্যোগে।",
    spanClass: "md:col-span-6",
    aspectClass: "aspect-[16/10]",
  },
];

async function resolveHomeDestination(): Promise<{
  signedIn: boolean;
  isAdmin: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { signedIn: false, isAdmin: false };
  }

  try {
    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some(
        (c) => c.name.startsWith("sb-") && c.name.includes("auth-token")
      );
    if (!hasAuthCookie) return { signedIn: false, isAdmin: false };

    const supabase = await createClient();
    if (!supabase) return { signedIn: false, isAdmin: false };

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { signedIn: false, isAdmin: false };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    return { signedIn: true, isAdmin: profile?.role === "admin" };
  } catch {
    return { signedIn: false, isAdmin: false };
  }
}

async function HomeNavButton() {
  const { signedIn, isAdmin } = await resolveHomeDestination();
  const href = !signedIn ? "/login" : isAdmin ? "/admin" : "/dashboard";
  const label = !signedIn
    ? "লগইন করুন"
    : isAdmin
      ? "অ্যাডমিন প্যানেল"
      : "আমার ড্যাশবোর্ড";

  return (
    <Link
      href={href}
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
    >
      <span>{label}</span>
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

async function HomeCta({ compact = false }: { compact?: boolean }) {
  const { signedIn, isAdmin } = await resolveHomeDestination();
  const ctaHref = !signedIn ? "/login" : isAdmin ? "/admin" : "/dashboard";

  return (
    <div className={compact ? "mt-5" : "mt-6"}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={ctaHref}
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#c59b27] px-6 py-3 text-sm font-bold text-[#142319] shadow-md transition-all hover:bg-[#d6ad36] active:scale-[0.98] sm:flex-initial"
        >
          <span>
            {isAdmin
              ? "অ্যাডমিন প্যানেলে প্রবেশ করুন"
              : signedIn
                ? "আজকের আমল শুরু করুন"
                : "বিসমিল্লাহ, শুরু করি"}
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>

        {!compact && (
          <a
            href="#campus-gallery"
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
          >
            <span>ক্যাম্পেইন ও গ্যালারি</span>
            <ChevronDown className="h-4 w-4" />
          </a>
        )}
      </div>
      {!compact && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-emerald-100/85">
          {isAdmin
            ? "আপনি অ্যাডমিন হিসেবে লগইন করা আছেন—সব সদস্যের পরিসংখ্যান দেখুন।"
            : signedIn
              ? "আপনি লগইন করা আছেন—আজকের নামাজের হিসাব দেখে নিন।"
              : "Google অথবা ইমেইল দিয়ে কয়েক সেকেন্ডেই আপনার ব্যক্তিগত অ্যাকাউন্ট খুলুন।"}
        </p>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f5f3ec]">
      {/* Atmospheric Mosque Hero */}
      <section className="relative overflow-hidden rounded-b-[2.25rem] bg-[#0c4b30] text-white shadow-md sm:rounded-b-[3rem]">
        {/* Background JUST Central Mosque photo balanced with directional emerald scrim */}
        <Image
          src="/images/ikss/central-mosque-blue-hour.png"
          alt="যবিপ্রবি কেন্দ্রীয় মসজিদ"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_52%] opacity-80 lg:object-[center_45%] lg:opacity-75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#072f1c]/82 via-[#0b462b]/45 to-[#083822]/75 lg:bg-gradient-to-r lg:from-[#072e1c]/86 lg:via-[#0b462c]/58 lg:to-[#083822]/45"
        />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-4 pb-16 sm:px-6 sm:pt-5 sm:pb-20">
          {/* Top Brand Bar */}
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/25 bg-white p-0.5 shadow-sm">
                <Image
                  src="/images/ikss/ikss-logo.jpg"
                  alt="JUST IKSS লোগো"
                  fill
                  sizes="40px"
                  className="rounded-lg object-cover"
                />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold text-white">রিজালুল-ফজর</p>
                <p className="text-[11px] font-medium text-emerald-100/85">
                  JUST IKSS · Est. 2024
                </p>
              </div>
            </div>

            <Suspense
              fallback={
                <Link
                  href="/login"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  <span>লগইন করুন</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              <HomeNavButton />
            </Suspense>
          </header>

          {/* Hero Split Content */}
          <div className="mt-8 grid items-center gap-8 lg:mt-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/30 bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-[#f2d06b]" />
                JUST Islamic Knowledge Seekers&apos; Society
              </span>

              <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl lg:text-[42px]">
                ফজরের আলোয় শুরু হোক
                <span className="block text-[#f2d06b]">
                  ৫ ওয়াক্তে পরিশুদ্ধ জীবন
                </span>
              </h1>

              <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-emerald-50/90 sm:text-[15px]">
                যবিপ্রবির শিক্ষার্থীদের আত্মিক উন্নয়ন ও আমলের ধারাবাহিকতা ধরে
                রাখতে{" "}
                <Suspense fallback={toBanglaNumber(DEFAULT_CAMPAIGN_DAYS)}>
                  <CampaignDaysLabel />
                </Suspense>{" "}
                দিনের <strong className="text-white">রিজালুল-ফজর</strong>{" "}
                ক্যাম্পেইন। প্রতিদিনের {toBanglaNumber(5)} ওয়াক্ত নামাজ, সুন্নত,
                জামাত, কুরআন তিলাওয়াত ও সকাল-সন্ধ্যার জিকির হিসাব রাখুন সহজেই।
              </p>

              {/* 45-Point Snapshot Pills */}
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-emerald-50">
                  ফজর: {toBanglaNumber(20)} পয়েন্ট
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-emerald-50">
                  যোহর–এশা: {toBanglaNumber(20)} পয়েন্ট
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-emerald-50">
                  কুরআন, হাদীস ও নফল: {toBanglaNumber(5)} পয়েন্ট
                </span>
              </div>

              <Suspense
                fallback={
                  <div className="mt-6">
                    <Link
                      href="/login"
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#c59b27] px-6 py-3 text-sm font-bold text-[#142319] shadow-md"
                    >
                      <span>বিসমিল্লাহ, শুরু করি</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                }
              >
                <HomeCta />
              </Suspense>
            </div>

            {/* Right Framed Devotional Card (desktop hero; shown below hero on mobile) */}
            <div className="mx-auto hidden w-full max-w-[330px] lg:col-span-5 lg:block lg:max-w-[360px]">
              <div className="relative overflow-hidden rounded-3xl border border-white/25 bg-[#0a3f28] shadow-[0_24px_60px_rgba(0,0,0,0.4)]">
                <div className="relative aspect-[928/1152] w-full">
                  <Image
                    src="/images/ikss/salah-reflection.jpg"
                    alt="নবী (সাঃ) যখন কোনো কঠিন সমস্যার সম্মুখীন হতেন, তখন তিনি সালাত আদায় করতেন"
                    fill
                    priority
                    sizes="(max-width: 1024px) 330px, 360px"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6">
        {/* Core Features Floating Strip */}
        <div className="-mt-9 relative z-20 grid gap-3 md:grid-cols-3 md:gap-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <section
              key={title}
              className="mb-card flex items-start gap-3.5 p-4 sm:p-5"
            >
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

        {/* 45-Point & Campaign Motivation Strip */}
        <section className="mb-card mt-8 p-5 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-[#c59b27]">
                <Flame className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[#1a241d] sm:text-lg">
                  প্রতিদিন {toBanglaNumber(45)} পয়েন্টের সহজ মুহাসাবা
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[#667068]">
                  ফজর নামাজকে দিনের মূল ভিত্তি ধরে বাকি ৪ ওয়াক্ত, কুরআন তিলাওয়াত,
                  হাদীস পাঠ ও সকাল-সন্ধ্যার মাসনূন জিকির—সব একসাথে সাজানো।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2 text-[#1a241d]">
                <BookOpen className="h-3.5 w-3.5 text-[#0e5b3a]" />
                সূরা ইয়াসিন, ওয়াকিয়া ও মুলক পাঠক
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2 text-[#1a241d]">
                <MapPin className="h-3.5 w-3.5 text-[#0e5b3a]" />
                যশোর লাইভ ওয়াক্ত সময়সূচি
              </span>
            </div>
          </div>
        </section>

        {/* Mobile Devotional Hadith Card (placed outside hero so mosque background stays visible) */}
        <section className="mt-8 lg:hidden">
          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-3xl border border-[#e8e3d7] bg-[#0a3f28] shadow-[0_18px_45px_rgba(14,91,58,0.18)]">
            <div className="relative aspect-[928/1152] w-full">
              <Image
                src="/images/ikss/salah-reflection.jpg"
                alt="নবী (সাঃ) যখন কোনো কঠিন সমস্যার সম্মুখীন হতেন, তখন তিনি সালাত আদায় করতেন"
                fill
                sizes="(max-width: 1024px) 340px, 360px"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        {/* Curated JUST IKSS Campus & Mosque Gallery */}
        <section id="campus-gallery" className="mt-10 scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <p className="text-xs font-semibold text-[#0e5b3a]">
                JUST IKSS গ্যালারি
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#1a241d] sm:text-2xl">
                যবিপ্রবি প্রাঙ্গণে আমাদের ঈমানী ভ্রাতৃত্ব
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#667068]">
              কেন্দ্রীয় মসজিদে ফজর, তা’লিম ও হালাকার বাস্তব মুহূর্তগুলো থেকেই আমাদের
              এই ডিজিটাল সঙ্গীর অনুপ্রেরণা।
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
            {GALLERY_ITEMS.map((item) => (
              <figure
                key={item.src}
                className={`group relative overflow-hidden rounded-3xl border border-[#ebe6da] bg-[#0e5b3a] shadow-sm ${item.spanClass}`}
              >
                <div className={`relative w-full ${item.aspectClass}`}>
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                  />
                </div>
                <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                  <span className="inline-flex items-center rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-100 backdrop-blur-sm">
                    {item.badge}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold leading-snug sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-50/85">
                    {item.subtitle}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="islamic-pattern-bg mt-10 rounded-3xl p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="text-xs font-semibold text-amber-200">
                <Suspense fallback={toBanglaNumber(DEFAULT_CAMPAIGN_DAYS)}>
                  <CampaignDaysLabel />
                </Suspense>{" "}
                দিনের রিজালুল-ফজর চ্যালেঞ্জ
              </p>
              <h2 className="mt-1 text-xl font-bold sm:text-2xl">
                আজ থেকেই নিজের আমলের হিসাব রাখা শুরু করুন
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/90 sm:text-sm">
                ছোট কিন্তু নিয়মিত আমলই আল্লাহর কাছে সবচেয়ে প্রিয়। প্রতিদিন মাত্র
                কয়েক সেকেন্ড সময় দিয়ে নিজের নামাজ ও জিকিরের ধারাবাহিকতা গড়ে তুলুন।
              </p>
            </div>
            <div className="w-full shrink-0 md:w-auto">
              <Suspense fallback={null}>
                <HomeCta compact />
              </Suspense>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-10 flex flex-col items-center gap-2 text-center text-[11px] text-[#667068]">
          <div className="flex items-center gap-2">
            <div className="relative h-6 w-6 overflow-hidden rounded-md border border-[#e8e3d7] bg-white">
              <Image
                src="/images/ikss/ikss-logo.jpg"
                alt="JUST IKSS"
                fill
                sizes="24px"
                className="object-cover"
              />
            </div>
            <p className="font-semibold text-[#1a241d]">
              রিজালুল-ফজর (Rijalul-Fazr) · JUST Islamic Knowledge Seekers&apos;
              Society
            </p>
          </div>
          <a
            href="https://www.facebook.com/JUST.IKSS"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0e5b3a] underline-offset-2 hover:underline"
          >
            JUST IKSS অফিসিয়াল ফেসবুক পেজ →
          </a>
        </footer>
      </main>
    </div>
  );
}
