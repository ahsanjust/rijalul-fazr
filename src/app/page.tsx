import { Suspense } from "react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Eye,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sunrise,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { toBanglaNumber } from "@/lib/scoring";
import { DEFAULT_CAMPAIGN_DAYS, DEFAULT_CAMPAIGN_TITLE } from "@/lib/campaign";
import { getCampaignSettingsServer } from "@/lib/campaignServer";

const GALLERY_ITEMS = [
  {
    src: "/images/ikss/central-mosque-blue-hour.png",
    alt: "ভোরের আলোয় যবিপ্রবি কেন্দ্রীয় মসজিদ",
    tag: "ফজরের জামাত",
    title: "কেন্দ্রীয় মসজিদে ভোরের উপস্থিতি",
    description: "দিনের প্রথম ওয়াক্তে একসাথে দাঁড়ানো ও প্রশান্তির সূচনা।",
  },
  {
    src: "/images/ikss/quran-circle.jpg",
    alt: "কেন্দ্রীয় মসজিদে কুরআন পাঠের আসর",
    tag: "কুরআন ও তা’লিম",
    title: "নীরব অধ্যয়ন ও কুরআনের আসর",
    description: "নিয়মিত পাঠ, আলোচনা ও পরস্পরের কাছ থেকে শেখা।",
  },
  {
    src: "/images/ikss/mosque-halaqa.jpg",
    alt: "মসজিদে শিক্ষার্থীদের হালাকা",
    tag: "হালাকা ও ভ্রাতৃত্ব",
    title: "শেখা ও ভালো আমলে সম্মিলিত সঙ্গ",
    description: "দ্বীনের পথে অবিচল থাকতে নেক সোহবত ও ভ্রাতৃত্ব।",
  },
  {
    src: "/images/ikss/just-campus.jpg",
    alt: "যশোর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় ক্যাম্পাস",
    tag: "যবিপ্রবি ক্যাম্পাস",
    title: "যবিপ্রবির নিজস্ব উদ্যোগ",
    description: "JUST Islamic Knowledge Seekers' Society-এর শিক্ষার্থীদের জন্য।",
  },
];

async function resolveHomeDestination() {
  if (!isSupabaseConfigured()) return { signedIn: false, isAdmin: false };
  try {
    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some(
        (cookie) =>
          cookie.name.startsWith("sb-") && cookie.name.includes("auth-token")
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

function Brand() {
  return (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-3"
      aria-label="রিজালুল-ফজর মূল পাতা"
    >
      <Image
        src="/images/ikss/ikss-logo.jpg"
        alt="JUST IKSS"
        width={40}
        height={40}
        priority
        className="rounded-xl border border-[color:var(--line-strong)] object-cover"
      />
      <span>
        <span className="block font-display text-base font-bold leading-tight text-[color:var(--ink)]">
          রিজালুল-ফজর
        </span>
        <span className="block text-[12px] text-[color:var(--ink-muted)] sm:text-[13px]">
          JUST IKSS
          <span className="hidden sm:inline"> · দৈনিক আমল ও মুহাসাবা</span>
        </span>
      </span>
    </Link>
  );
}

/**
 * Compact non-interactive preview of the Today Sky Clock + DayArc experience.
 */
function TodaySkyPreviewCard() {
  const previewWaqts = [
    { key: "fajr", label: "ফজর", done: true, active: false },
    { key: "dhuhr", label: "যোহর", done: true, active: false },
    { key: "asr", label: "আসর", done: false, active: true },
    { key: "maghrib", label: "মাগরিব", done: false, active: false },
    { key: "isha", label: "এশা", done: false, active: false },
  ];

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#0e3f2d] via-[#17553e] to-[#236b50] p-4 text-white shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 text-[12px] text-white/80">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
          <span className="h-2 w-2 rounded-full bg-[#6fe3b5]" />
          এখন আসর
        </span>
        <span className="tabular-nums text-[#f2d08a]">
          {toBanglaNumber(30)}/{toBanglaNumber(45)} পয়েন্ট
        </span>
      </div>

      {/* Mini DayArc preview */}
      <div className="mt-2.5 flex items-center justify-between gap-1.5">
        {previewWaqts.map((w, idx) => (
          <div key={w.key} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full items-center">
              <div
                className={`h-0.5 flex-1 rounded-full ${
                  idx === 0
                    ? "bg-transparent"
                    : w.done || w.active
                      ? "bg-[#6fe3b5]"
                      : "bg-white/20"
                }`}
              />
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  w.done
                    ? "bg-[#6fe3b5] text-[#082c1f]"
                    : w.active
                      ? "border-2 border-[#f2d08a] bg-[#f2d08a]/25 text-white"
                      : "border border-white/30 bg-white/10 text-white/60"
                }`}
              >
                {w.done ? "✓" : toBanglaNumber(idx + 1)}
              </span>
              <div
                className={`h-0.5 flex-1 rounded-full ${
                  idx === previewWaqts.length - 1
                    ? "bg-transparent"
                    : w.done
                      ? "bg-[#6fe3b5]"
                      : "bg-white/20"
                }`}
              />
            </div>
            <span
              className={`text-[11px] ${
                w.active ? "font-semibold text-[#f2d08a]" : "text-white/80"
              }`}
            >
              {w.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

async function HomeContent() {
  const [campaignSettings, { signedIn, isAdmin }] = await Promise.all([
    getCampaignSettingsServer().catch(() => ({
      campaignDays: DEFAULT_CAMPAIGN_DAYS,
      campaignTitle: DEFAULT_CAMPAIGN_TITLE,
      announcementText: "",
      startDate: null,
      updatedAt: null,
      tableReady: false,
    })),
    resolveHomeDestination(),
  ]);

  const campaignDays = campaignSettings.campaignDays || DEFAULT_CAMPAIGN_DAYS;
  const campaignTitle =
    campaignSettings.campaignTitle || DEFAULT_CAMPAIGN_TITLE;
  const hasCampaignHighlight = Boolean(
    campaignSettings.startDate || campaignSettings.announcementText
  );

  const href = !signedIn ? "/login" : isAdmin ? "/admin" : "/dashboard";
  const cta = !signedIn
    ? "বিসমিল্লাহ, শুরু করুন"
    : isAdmin
      ? "অ্যাডমিন প্যানেল"
      : "আজকের আমল";

  return (
    <div className="rf-page rf-today-scope min-h-dvh bg-[var(--paper)] text-[color:var(--ink)]">
      {/* Sticky Top Header with ThemeToggle */}
      <header className="sticky top-0 z-30 border-b border-[color:var(--line)] bg-[var(--paper)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Brand />
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle variant="nav" />
            <Link
              href={href}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[color:var(--on-brand)] shadow-[var(--shadow-brand)] transition-opacity hover:opacity-95"
            >
              <span>{signedIn ? cta : "প্রবেশ করুন"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Optional Active Campaign Strip (shown prominently when admin sets dates or notice) */}
        {hasCampaignHighlight && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[color:var(--line)] bg-[var(--brand-tint)] px-4 py-2.5 text-sm">
            <div className="flex items-center gap-2 text-[color:var(--brand)]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-semibold">
                {campaignTitle} ({toBanglaNumber(campaignDays)} দিন)
              </span>
              {campaignSettings.announcementText ? (
                <span className="hidden text-[color:var(--ink-muted)] sm:inline">
                  — {campaignSettings.announcementText}
                </span>
              ) : null}
            </div>
            <Link
              href={href}
              className="text-xs font-bold text-[color:var(--brand)] underline-offset-4 hover:underline"
            >
              ড্যাশবোর্ডে দেখুন →
            </Link>
          </div>
        )}

        {/* Split Hero: Permanent Daily Tracker + Live Today Sky Preview */}
        <section className="grid items-center gap-8 py-8 md:grid-cols-12 md:gap-10 md:py-14">
          <div className="md:col-span-6">
            <p className="inline-flex items-center gap-2 text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
              <span className="h-0.5 w-6 rounded-full bg-[var(--brand)]" aria-hidden="true" />
              JUST IKSS · স্থায়ী দৈনিক আমল ট্র্যাকার
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-[1.2] text-[color:var(--ink)] sm:text-[42px]">
              ফজর থেকে এশা—প্রতিদিনের আমল ও মুহাসাবার সহজ হিসাব।
            </h1>
            <p className="mt-4 max-w-xl text-base leading-8 text-[color:var(--ink-muted)] sm:text-[17px]">
              যশোর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়ের শিক্ষার্থীদের জন্য তৈরি
              দৈনিক ইবাদতের সাথী। পাঁচ ওয়াক্ত নামাজ, জামাত, সুন্নত, কুরআন ও জিকির
              মাত্র কয়েক ট্যাপেই গুছিয়ে রাখুন—বছরের প্রতিটি দিন।
            </p>

            {/* 45-Point Balance Pills */}
            <div className="mt-5 flex flex-wrap gap-2 text-[13px] font-semibold">
              <span className="rounded-xl border border-[color:var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[color:var(--ink)]">
                ফজর: {toBanglaNumber(20)} পয়েন্ট
              </span>
              <span className="rounded-xl border border-[color:var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[color:var(--ink)]">
                যোহর–এশা: {toBanglaNumber(20)} পয়েন্ট
              </span>
              <span className="rounded-xl border border-[color:var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[color:var(--ink)]">
                কুরআন, হাদীস ও নফল: {toBanglaNumber(5)} পয়েন্ট
              </span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={href}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--brand)] px-6 py-3 text-base font-bold text-[color:var(--on-brand)] shadow-[var(--shadow-brand)] transition-opacity hover:opacity-95"
              >
                <span>{cta}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-12 items-center rounded-2xl border border-[color:var(--line-strong)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-[color:var(--ink)] transition-colors hover:border-[var(--brand)]"
              >
                একটি দিন কেমন কাটে
              </a>
            </div>

            <p className="mt-4 text-[13px] text-[color:var(--ink-muted)]">
              {signedIn
                ? "আপনার সংরক্ষিত হিসাবে ফিরে যান—অফলাইনেও আমল লেখা যায়।"
                : "মহিলা ও পুরুষ সবার জন্য আলাদা নির্ভুল হিসাব · সম্পূর্ণ বিজ্ঞাপনমুক্ত।"}
            </p>
          </div>

          <div className="md:col-span-6">
            <div className="space-y-3 rounded-[24px] border border-[color:var(--line)] bg-[var(--surface)] p-3 shadow-[var(--shadow-card)] sm:p-4">
              <div className="overflow-hidden rounded-2xl border border-[color:var(--line)]">
                <Image
                  src="/images/ikss/central-mosque-blue-hour.png"
                  alt="ভোরের আলোয় যবিপ্রবি কেন্দ্রীয় মসজিদ"
                  width={1448}
                  height={1086}
                  priority
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <TodaySkyPreviewCard />
              <p className="px-1 text-[13px] text-[color:var(--ink-muted)]">
                যশোরের লাইভ ওয়াক্তের সময়সূচি অনুযায়ী দিনভর আকাশের রঙ ও পরবর্তী ওয়াক্তের হিসাব।
              </p>
            </div>
          </div>
        </section>

        {/* Section: A Day in Rijalul-Fazr */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-[color:var(--line)] py-10 md:py-14"
        >
          <div className="max-w-2xl">
            <p className="text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
              একটি দিন
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-[32px]">
              ৫ ওয়াক্ত, {toBanglaNumber(45)} পয়েন্ট, একটি শান্ত অভ্যাস।
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-[color:var(--ink-muted)]">
              তাড়াহুড়ো নয়—দিন শেষে বা প্রতি ওয়াক্তের পর নিজের আমলটুকু আন্তরিকতার সাথে চিহ্নিত করে রাখুন।
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Sunrise,
                step: "১. ভোর থেকে সূচনা",
                title: "ওয়াক্তের সময় ও লাইভ আকাশ",
                text: "যশোরের নির্ভুল ওয়াক্ত সূচি অনুযায়ী এখন কোন নামাজের সময় চলছে তা উপরে দেখাবে; এক ট্যাপে জামাত বা সময়মতো আদায় নোট করুন।",
              },
              {
                icon: BookOpen,
                step: "২. প্রতিদিনের আমল ও পাঠ",
                title: "কুরআন, হাদীস, দোয়া ও ব্যক্তিগত আমল",
                text: "সকাল-সন্ধ্যার মাসনুন জিকির এবং সূরা ইয়াসিন, ওয়াকিয়া ও মুলকের সম্পূর্ণ বাংলা-আরবি পাঠ অ্যাপের ভেতরেই। নিজের কাস্টম আমলও যোগ করা যায়।",
              },
              {
                icon: CalendarCheck2,
                step: "৩. মাসিক মুহাসাবা",
                title: "৩০ দিনের মালা, হিটম্যাপ ও পিডিএফ",
                text: "মাসের কোন ওয়াক্তে ঘাটতি থাকছে, কয়টি কাজা হলো এবং ফজরের ধারাবাহিকতা কত দূর—সব পরিষ্কার চার্টে দেখে নিন।",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-[20px] border border-[color:var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--brand-tint)] px-3 py-1 text-[12px] font-bold text-[color:var(--brand)]">
                      {item.step}
                    </span>
                    <Icon
                      className="h-5 w-5 text-[color:var(--brand)]"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-[color:var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--ink-muted)]">
                    {item.text}
                  </p>
                </article>
              );
            })}
          </div>

          {/* 45-Point Rationale + Reflection Photo */}
          <div className="mt-8 grid items-center gap-6 rounded-[24px] border border-[color:var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] md:grid-cols-12 md:p-8">
            <div className="md:col-span-7">
              <p className="text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
                আমলের কাঠামো ও সহায়তা
              </p>
              <h3 className="mt-1 font-display text-xl font-bold sm:text-2xl">
                ফজরকে ভিত্তি ধরে সাজানো {toBanglaNumber(45)} পয়েন্টের সহজ হিসাব
              </h3>
              <p className="mt-3 text-base leading-8 text-[color:var(--ink-muted)]">
                ফজর সর্বোচ্চ {toBanglaNumber(20)} পয়েন্ট, যোহর থেকে এশা প্রতিটি{" "}
                {toBanglaNumber(5)} পয়েন্ট এবং কুরআন, হাদীস ও নফল {toBanglaNumber(5)}{" "}
                পয়েন্ট। জামাত ছাড়াও বোনদের জন্য ফরজ+সুন্নতেই পূর্ণ পয়েন্ট এবং ওজর ও
                কাজার আলাদা সম্মানজনক হিসাব রয়েছে।
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--line)] bg-[var(--surface-quiet)] px-3 py-2 text-[color:var(--ink)]">
                  <BookOpen
                    className="h-4 w-4 text-[color:var(--brand)]"
                    aria-hidden="true"
                  />
                  সূরা ইয়াসিন, ওয়াকিয়া ও মুলক পাঠ
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--line)] bg-[var(--surface-quiet)] px-3 py-2 text-[color:var(--ink)]">
                  <MapPin
                    className="h-4 w-4 text-[color:var(--brand)]"
                    aria-hidden="true"
                  />
                  যশোর লাইভ ওয়াক্ত সময়সূচি
                </span>
              </div>
            </div>

            <div className="md:col-span-5">
              <figure className="mx-auto max-w-[260px] overflow-hidden rounded-2xl border border-[color:var(--line)] bg-[#0a3f28]">
                <Image
                  src="/images/ikss/salah-reflection.jpg"
                  alt="নবী (সাঃ) যখন কোনো কঠিন সমস্যার সম্মুখীন হতেন, তখন তিনি সালাত আদায় করতেন"
                  width={928}
                  height={1152}
                  loading="eager"
                  sizes="260px"
                  className="aspect-[928/1152] w-full object-cover"
                />
              </figure>
            </div>
          </div>
        </section>

        {/* Honest Privacy & Access Section */}
        <section className="border-t border-[color:var(--line)] py-10 md:py-12">
          <div className="max-w-2xl">
            <p className="text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
              গোপনীয়তা ও স্বচ্ছতা
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-[30px]">
              আপনার আমলের হিসাব কারা দেখতে পারেন?
            </h2>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Lock,
                title: "শুধুমাত্র আপনি",
                text: "আপনার প্রতিদিনের নামাজ, ব্যক্তিগত নোট ও নিজস্ব কাস্টম আমলের বিস্তারিত শুধু আপনার অ্যাকাউন্টেই থাকে।",
              },
              {
                icon: Eye,
                title: "সবার সামনে নাম গোপন",
                text: "মাসিক র‍্যাংকিং বা অনুপ্রেরণামূলক তালিকায় কেবল আপনার নিজের নাম স্পষ্ট থাকে; অন্যদের পরিচয় প্রকাশ করা হয় না।",
              },
              {
                icon: Users,
                title: "JUST IKSS অ্যাডমিন টিম",
                text: "দায়িত্বশীল অ্যাডমিন টিম কেবল প্রয়োজনীয় খোঁজখবর ও ক্যাম্পেইন সমন্বয়ের জন্য সামগ্রিক অগ্রগতি দেখতে পারেন।",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex gap-3.5 rounded-[20px] border border-[color:var(--line)] bg-[var(--surface)] p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[color:var(--brand)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[color:var(--ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[color:var(--ink-muted)]">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Clean 2x2 Campus Gallery (eager-loaded so mobile screenshots/devices show all photos immediately) */}
        <section
          id="campus-gallery"
          className="border-t border-[color:var(--line)] py-10 md:py-12"
        >
          <div className="max-w-2xl">
            <p className="text-[12px] font-bold tracking-[0.06em] text-[color:var(--brand)]">
              JUST IKSS
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-[32px]">
              যবিপ্রবি প্রাঙ্গণে আমাদের ঈমানী ভ্রাতৃত্ব
            </h2>
            <p className="mt-2.5 text-base text-[color:var(--ink-muted)]">
              মসজিদ, পাঠচক্র ও শিক্ষার্থীদের ভ্রাতৃত্বের বাস্তব মুহূর্তগুলো।
            </p>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2">
            {GALLERY_ITEMS.map((item) => (
              <figure
                key={item.src}
                className="overflow-hidden rounded-[20px] border border-[color:var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]"
              >
                <div className="overflow-hidden border-b border-[color:var(--line)]">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    width={720}
                    height={480}
                    loading="eager"
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="aspect-[3/2] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                  />
                </div>
                <figcaption className="p-4 sm:p-5">
                  <p className="text-xs font-bold text-[color:var(--brand)]">
                    {item.tag}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[color:var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-[color:var(--ink-muted)]">
                    {item.description}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Closing Keepsake CTA Card */}
        <section className="mb-12 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0e3f2d] via-[#17553e] to-[#236b50] p-6 text-white shadow-lg sm:p-9">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#f2d08a]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                স্থায়ী দৈনিক হিসাব · {toBanglaNumber(campaignDays)} দিনের বিশেষ{" "}
                {campaignTitle}
              </p>
              <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                আজ থেকেই নিজের আমলের শান্ত হিসাব শুরু করুন
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-base">
                ছোট কিন্তু নিয়মিত আমলই আল্লাহর কাছে সবচেয়ে প্রিয়। প্রতিদিন মাত্র
                কয়েক সেকেন্ড সময় দিয়ে নিজের নামাজ ও জিকিরের ধারাবাহিকতা গড়ে তুলুন।
              </p>
            </div>
            <Link
              href={href}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-[#f6f2ea] px-6 py-3 text-base font-bold text-[#0e3f2d] shadow-md transition-transform hover:-translate-y-0.5 hover:opacity-95"
            >
              <span>{cta}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[color:var(--line)] bg-[var(--surface-quiet)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-[color:var(--ink-muted)] sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/privacy"
              className="font-semibold text-[color:var(--brand)] underline-offset-4 hover:underline"
            >
              গোপনীয়তা নীতি (Privacy Policy)
            </Link>
            <a
              href="https://www.facebook.com/JUST.IKSS"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[color:var(--brand)] underline-offset-4 hover:underline"
            >
              JUST IKSS ফেসবুক পেজ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main
          id="main-content"
          className="mx-auto max-w-6xl px-4 py-12 text-[color:var(--ink-muted)]"
        >
          লোড হচ্ছে...
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
