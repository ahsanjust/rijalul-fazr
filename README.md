# রিজালুল-ফজর · Rijalul-Fazr (JUST IKSS)

প্রতিদিনের ৫ ওয়াক্ত নামাজ, সুন্নত, জামাত ও রিজালুল-ফজর ক্যাম্পেইনের ধারাবাহিকতা ট্র্যাক করার সহজ বাংলা অ্যাপ।
A Bangla-first 5-waqt prayer tracker built with Next.js, Tailwind CSS and Supabase.

---

## ১. ডাটাবেজ তৈরি করুন · Create the database

1. [supabase.com](https://supabase.com) এ নতুন প্রজেক্ট খুলুন।
2. **SQL Editor → New query** এ `supabase/schema.sql` ফাইলের পুরো কনটেন্ট পেস্ট করে **Run** করুন।
   এটি `profiles` ও `prayer_logs` টেবিল, RLS পলিসি এবং সাইনআপে অটো-প্রোফাইল ট্রিগার তৈরি করবে।
3. **Project Settings → API** থেকে **Project URL** এবং **anon public** key কপি করুন।

## ২. এনভায়রনমেন্ট ভ্যারিয়েবল · Environment variables

প্রজেক্ট রুটে `.env.local` তৈরি করে বসান (নমুনা: `.env.example`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> এই দুটি ভ্যারিয়েবল ছাড়াও অ্যাপ খুলবে, তবে ডাটা সেভ হবে না—পেজে সেটআপ ব্যানার দেখাবে।

তারপর লোকালি চালান:

```bash
npm install
npm run dev
```

[http://localhost:3000](http://localhost:3000) খুলে নতুন অ্যাকাউন্ট তৈরি করে নামাজের হিসাব রাখা শুরু করুন।

## ৩. Vercel-এ ডিপ্লয় · Deploy to Vercel

1. GitHub-এ রিপো পুশ করে [vercel.com/new](https://vercel.com/new) এ ইমপোর্ট করুন (Framework: **Next.js**, বিল্ড সেটিংস ডিফল্ট রাখুন)।
2. **Environment Variables** এ `NEXT_PUBLIC_SUPABASE_URL` ও `NEXT_PUBLIC_SUPABASE_ANON_KEY` যোগ করুন (Production, Preview, Development সবগুলোর জন্য)।
3. **Deploy** চাপুন। শেষে Supabase → **Authentication → URL Configuration** এ **Site URL** ও **Redirect URLs** এ আপনার Vercel ডোমেইন (যেমন `https://your-app.vercel.app/**`) যোগ করুন।

---

## প্রযুক্তি · Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4, Hind Siliguri (বাংলা ফন্ট)
- Supabase Auth (email/password) + Postgres Row Level Security

## স্ক্রিপ্ট · Scripts

| কমান্ড | কাজ |
| --- | --- |
| `npm run dev` | লোকাল ডেভ সার্ভার |
| `npm run build` | প্রোডাকশন বিল্ড |
| `npm run start` | প্রোডাকশন সার্ভার চালু |
| `npm run lint` | ESLint |

## ফোল্ডার · Project structure

```
src/app/             পেজ ও API রুট (/, /login, /dashboard/*)
src/components/      BottomNav, today, progress, me
src/lib/             Supabase ক্লায়েন্ট, স্কোরিং ও বাংলা সংখ্যা হেল্পার
src/types/amal.ts    শেয়ার্ড টাইপ ও নামাজের মেটাডেটা
supabase/schema.sql  ডাটাবেজ স্কিমা (Supabase-এ একবার রান করুন)
```
