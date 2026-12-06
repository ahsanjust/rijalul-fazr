"use client";

import { FormEvent, memo, useState } from "react";
import { CheckCircle2, ChevronDown, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface PasswordManagerCardProps {
  autoExpand?: boolean;
}

export const PasswordManagerCard = memo(function PasswordManagerCard({
  autoExpand = false,
}: PasswordManagerCardProps) {
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isExpanded = manualExpanded ?? autoExpand;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setErrorMsg("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("দুটি পাসওয়ার্ড একরকম হয়নি। আবার মিলিয়ে লিখুন।");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("এই মুহূর্তে পাসওয়ার্ড সংরক্ষণ করা যাচ্ছে না।");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        throw new Error(error.message || "পাসওয়ার্ড সেট করা যায়নি।");
      }
      setPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        "পাসওয়ার্ড সংরক্ষিত হয়েছে। এখন Google অথবা ইমেইল-পাসওয়ার্ড—দুভাবেই লগইন করতে পারবেন।"
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "পাসওয়ার্ড সেট করতে সমস্যা হয়েছে।"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="password" className="surface rounded-2xl p-5 sm:p-6">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setManualExpanded(!isExpanded)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="section-title">পাসওয়ার্ড সেট বা পরিবর্তন করুন</h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
              Google বা ইমেইল দিয়ে লগইনের জন্য নিজের পাসওয়ার্ড সেট ও আপডেট করুন
            </p>
          </div>
        </div>

        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted transition-colors">
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              isExpanded ? "rotate-180 text-accent" : ""
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {isExpanded && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 border-t border-border/70 pt-4">
          <p className="text-[13px] leading-relaxed text-muted">
            Google দিয়ে লগইন করে থাকলে পরে ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করার
            জন্য এখানে নিজের পাসওয়ার্ড সেট করতে পারেন।
          </p>
          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-sm font-medium text-text"
            >
              নতুন পাসওয়ার্ড
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPass ? "text" : "password"}
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষর"
                className="rf-input py-2.5 pl-3.5 pr-11"
              />
              <button
                type="button"
                aria-label={showPass ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
                onClick={() => setShowPass((p) => !p)}
                className="absolute right-1.5 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                {showPass ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1.5 block text-sm font-medium text-text"
            >
              পাসওয়ার্ড পুনরায় লিখুন
            </label>
            <input
              id="confirm-password"
              type={showPass ? "text" : "password"}
              minLength={6}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="আবার লিখুন"
              className="rf-input px-3.5 py-2.5"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="notice notice-error">
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <div role="status" className="notice notice-success flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="button button-primary w-full"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? "সংরক্ষণ হচ্ছে..." : "পাসওয়ার্ড সংরক্ষণ করুন"}
          </button>
        </form>
      )}
    </section>
  );
});
