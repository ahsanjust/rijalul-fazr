import { Suspense } from "react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { toBanglaNumber } from "@/lib/scoring";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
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
      .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));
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
    <Link href="/" className="flex min-h-11 items-center gap-3" aria-label="রিজালুল-ফজর মূল পাতা">
      <Image
        src="/images/ikss/ikss-logo.jpg"
        alt="JUST IKSS"
        width={42}
        height={42}
        className="rounded-lg border border-border object-cover"
      />
      <span>
        <span className="block text-base font-semibold leading-tight">রিজালুল-ফজর</span>
        <span className="block text-sm text-muted">
          JUST Islamic Knowledge Seekers&apos; Society
        </span>
      </span>
    </Link>
  );
}

async function HomeContent() {
  const [{ campaignDays }, { signedIn, isAdmin }] = await Promise.all([
    getCampaignSettingsServer().catch(() => ({ campaignDays: DEFAULT_CAMPAIGN_DAYS })),
    resolveHomeDestination(),
  ]);
  const href = !signedIn ? "/login" : isAdmin ? "/admin" : "/dashboard";
  const cta = !signedIn ? "শুরু করুন" : isAdmin ? "অ্যাডমিন প্যানেল" : "আজকের আমল";

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Brand />
          <Link href={href} className="button button-secondary shrink-0">
            {signedIn ? cta : "লগইন"}
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Clean Editorial Split Hero + 45-Point Clarity */}
        <section className="grid items-center gap-8 py-10 md:grid-cols-12 md:gap-12 md:py-16">
          <div className="md:col-span-6">
            <p className="eyebrow">
              যবিপ্রবির শিক্ষার্থীদের {toBanglaNumber(campaignDays)} দিনের ফজর ক্যাম্পেইন
            </p>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-[44px]">
              ফজরের আলোয় শুরু হোক,
              <span className="block text-accent">৫ ওয়াক্তে পরিশুদ্ধ জীবন।</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-muted">
              {toBanglaNumber(campaignDays)} দিনের রিজালুল-ফজর ক্যাম্পেইনে পাঁচ ওয়াক্ত নামাজ,
              সুন্নত, জামাত, কুরআন ও জিকিরের হিসাব রাখুন। নিজের অগ্রগতি দেখুন, ধারাবাহিকতা ধরে রাখুন।
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-lg border border-border bg-surface px-3 py-1.5">
                ফজর: {toBanglaNumber(20)} পয়েন্ট
              </span>
              <span className="rounded-lg border border-border bg-surface px-3 py-1.5">
                যোহর–এশা: {toBanglaNumber(20)} পয়েন্ট
              </span>
              <span className="rounded-lg border border-border bg-surface px-3 py-1.5">
                কুরআন, হাদীস ও নফল: {toBanglaNumber(5)} পয়েন্ট
              </span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={href} className="button button-primary">
                {cta}
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <a href="#how-it-works" className="button button-quiet">
                কীভাবে কাজ করে
              </a>
            </div>
            <p className="mt-4 text-sm text-muted">
              {signedIn
                ? "আপনার সংরক্ষিত হিসাবে ফিরে যান।"
                : "ব্যক্তিগত অ্যাকাউন্টে আপনার হিসাব নিরাপদ থাকে।"}
            </p>
          </div>

          <figure className="md:col-span-6">
            <Image
              src="/images/ikss/central-mosque-blue-hour.png"
              alt="ভোরের আলোয় যবিপ্রবি কেন্দ্রীয় মসজিদ"
              width={1448}
              height={1086}
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="aspect-[4/3] w-full rounded-lg border border-border object-cover"
            />
            <figcaption className="mt-3 text-sm text-muted">
              যবিপ্রবি কেন্দ্রীয় মসজিদ। ক্যাম্পেইনের প্রিয় স্থান থেকে আমাদের শুরু।
            </figcaption>
          </figure>
        </section>

        {/* How It Works + Framed Hadith Reflection Card */}
        <section id="how-it-works" className="scroll-mt-8 border-t border-border py-10 md:py-12">
          <div className="max-w-2xl">
            <p className="eyebrow">প্রতিদিনের মুহাসাবা</p>
            <h2 className="text-2xl font-semibold sm:text-[32px]">
              ৫ ওয়াক্ত, ৪৫ পয়েন্ট, একটি সহজ অভ্যাস।
            </h2>
            <p className="mt-3 text-base text-muted">
              প্রতিদিনের আমল সহজেই চিহ্নিত করুন; পয়েন্ট ও নিয়মাবলি সবসময় আপনার হাতের নাগালেই থাকবে।
            </p>
          </div>

          <dl className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-3">
            {[
              {
                title: "নামাজের হিসাব",
                text: "ফজর থেকে এশা পর্যন্ত ফরজ, সুন্নত ও জামাত। যশোরের লাইভ ওয়াক্তের সময়সূচিসহ।",
              },
              {
                title: "আমলের ধারাবাহিকতা",
                text: "কুরআন, হাদীস, নফল ও সকাল-সন্ধ্যার জিকির। নিজের আমল যুক্ত করার সুযোগও আছে।",
              },
              {
                title: "ব্যক্তিগত অগ্রগতি",
                text: "প্রতিদিনের, মাসিক ও ক্যাম্পেইনের পূর্ণ হিসাব আপনার অ্যাকাউন্টে সংরক্ষিত থাকে।",
              },
            ].map((item, index) => (
              <div key={item.title} className="border-t-2 border-accent pt-4">
                <dt className="text-lg font-semibold">
                  {toBanglaNumber(index + 1)}. {item.title}
                </dt>
                <dd className="mt-2 text-base text-muted">{item.text}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-10 grid items-center gap-6 rounded-xl border border-border bg-surface p-6 md:grid-cols-12 md:p-8">
            <div className="md:col-span-7">
              <p className="eyebrow">আমলের অনুপ্রেরণা ও সহায়ক টুলস</p>
              <h3 className="text-xl font-semibold sm:text-2xl">
                ফজরকে ভিত্তি ধরে সাজানো {toBanglaNumber(45)} পয়েন্টের কাঠামো
              </h3>
              <p className="mt-3 text-base leading-8 text-muted">
                ফজর সর্বোচ্চ {toBanglaNumber(20)} পয়েন্ট, যোহর থেকে এশা প্রতিটি{" "}
                {toBanglaNumber(5)} পয়েন্ট এবং অন্যান্য আমল {toBanglaNumber(5)} পয়েন্ট। ছোট কিন্তু
                নিয়মিত আমলের হিসাবই এখানে গুরুত্বপূর্ণ।
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-2">
                  <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
                  সূরা ইয়াসিন, ওয়াকিয়া ও মুলক পাঠের ব্যবস্থা
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-2">
                  <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                  যশোর লাইভ ওয়াক্ত সময়সূচি
                </span>
              </div>
            </div>

            <div className="md:col-span-5">
              <figure className="mx-auto max-w-[270px] overflow-hidden rounded-lg border border-border bg-[#0a3f28]">
                <Image
                  src="/images/ikss/salah-reflection.jpg"
                  alt="নবী (সাঃ) যখন কোনো কঠিন সমস্যার সম্মুখীন হতেন, তখন তিনি সালাত আদায় করতেন"
                  width={928}
                  height={1152}
                  sizes="270px"
                  className="aspect-[928/1152] w-full object-cover"
                />
              </figure>
            </div>
          </div>
        </section>

        {/* Clean 2x2 Campus Gallery */}
        <section id="campus-gallery" className="border-t border-border py-10 md:py-12">
          <div className="max-w-2xl">
            <p className="eyebrow">JUST IKSS</p>
            <h2 className="text-2xl font-semibold sm:text-[32px]">
              যবিপ্রবি প্রাঙ্গণে আমাদের ঈমানী ভ্রাতৃত্ব
            </h2>
            <p className="mt-3 text-base text-muted">
              মসজিদ, পাঠচক্র ও শিক্ষার্থীদের ভ্রাতৃত্বের বাস্তব মুহূর্তগুলো।
            </p>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2">
            {GALLERY_ITEMS.map((item) => (
              <figure key={item.src}>
                <Image
                  src={item.src}
                  alt={item.alt}
                  width={720}
                  height={480}
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="aspect-[3/2] w-full rounded-lg border border-border object-cover"
                />
                <figcaption className="mt-3">
                  <p className="text-xs font-semibold text-accent">{item.tag}</p>
                  <h3 className="mt-0.5 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted">{item.description}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Evergreen Closing Campaign CTA Band */}
        <section className="mb-10 rounded-xl border border-[#1f6a4d] bg-[#104631] p-6 text-white sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="text-xs font-semibold text-[#f2d06b]">
                {toBanglaNumber(campaignDays)} দিনের রিজালুল-ফজর চ্যালেঞ্জ
              </p>
              <h2 className="mt-1 text-xl font-semibold !text-white sm:text-2xl">
                আজ থেকেই নিজের আমলের হিসাব রাখা শুরু করুন
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-50/90">
                ছোট কিন্তু নিয়মিত আমলই আল্লাহর কাছে সবচেয়ে প্রিয়। প্রতিদিন মাত্র কয়েক সেকেন্ড সময়
                দিয়ে নিজের নামাজ ও জিকিরের ধারাবাহিকতা গড়ে তুলুন।
              </p>
            </div>
            <Link
              href={href}
              className="button shrink-0 bg-[#f2d06b] font-semibold text-[#142319] hover:bg-[#e5c158]"
            >
              {cta}
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society</p>
          <a
            href="https://www.facebook.com/JUST.IKSS"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline-offset-4 hover:underline"
          >
            JUST IKSS ফেসবুক পেজ
          </a>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-12 text-muted">
          লোড হচ্ছে...
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
