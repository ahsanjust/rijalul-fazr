"use client";

import {
  FormEvent,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { Check, Plus, Settings2, X } from "lucide-react";
import { SmoothCollapse } from "@/components/ui";
import {
  addCustomAmal,
  CustomAmalCheckMap,
  CustomAmalItem,
  readCustomAmalChecks,
  readCustomAmals,
  subscribeCustomAmals,
  toggleCustomAmalCheck,
} from "@/lib/customAmals";
import { toBanglaNumber } from "@/lib/scoring";

interface CustomAmalCardProps {
  userId: string;
  dateStr: string;
  readOnly?: boolean;
}

const EMPTY_LIST: CustomAmalItem[] = [];
const EMPTY_CHECKS: CustomAmalCheckMap = {};
const MAX_CUSTOM_AMALS = 15;

export const CustomAmalCard = memo(function CustomAmalCard({
  userId,
  dateStr,
  readOnly = false,
}: CustomAmalCardProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!composerOpen) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [composerOpen]);

  const getItemsSnapshot = useCallback(() => readCustomAmals(userId), [userId]);
  const getChecksSnapshot = useCallback(
    () => readCustomAmalChecks(userId, dateStr),
    [userId, dateStr]
  );

  const items = useSyncExternalStore(
    subscribeCustomAmals,
    getItemsSnapshot,
    () => EMPTY_LIST
  );
  const checks = useSyncExternalStore(
    subscribeCustomAmals,
    getChecksSnapshot,
    () => EMPTY_CHECKS
  );

  const doneCount = items.filter((item) => Boolean(checks[item.id])).length;
  const reachedLimit = items.length >= MAX_CUSTOM_AMALS;

  function handleAddSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = draftTitle.trim();
    if (!cleaned) {
      setFormError("আমলের নাম লিখুন।");
      return;
    }
    if (reachedLimit) {
      setFormError(`সর্বোচ্চ ${toBanglaNumber(MAX_CUSTOM_AMALS)}টি আমল যোগ করা যায়।`);
      return;
    }
    const ok = addCustomAmal(userId, cleaned);
    if (!ok) {
      setFormError("এই আমলটি ইতোমধ্যে তালিকায় আছে।");
      return;
    }
    setDraftTitle("");
    setFormError(null);
    setComposerOpen(false);
  }

  return (
    <section className="hairline-chapter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>ব্যক্তিগত নফল লক্ষ্য</span>
          </p>
          <h2 className="section-title">আমার আমল</h2>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {items.length > 0 && (
            <span className="text-[13px] font-medium tabular-nums text-text-3">
              {toBanglaNumber(doneCount)} / {toBanglaNumber(items.length)}
            </span>
          )}
          {!reachedLimit && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setComposerOpen((prev) => !prev);
              }}
              aria-expanded={composerOpen}
              aria-controls="custom-amal-composer"
              className="action-pill"
            >
              {composerOpen ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  বন্ধ
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  যোগ করুন
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <SmoothCollapse open={composerOpen} id="custom-amal-composer">
        <div className="pt-4">
          <form
            onSubmit={handleAddSubmit}
            className="milestone-callout"
          >
            <div className="flex gap-2">
              <label htmlFor="custom-amal-new" className="sr-only">
                নতুন আমলের নাম
              </label>
              <input
                ref={inputRef}
                id="custom-amal-new"
                type="text"
                value={draftTitle}
                onChange={(e) => {
                  setDraftTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                maxLength={60}
                placeholder="যেমন: ১০০ বার দরূদ শরীফ, ইস্তিগফার"
                className="rf-input min-w-0 flex-1 px-3 py-2 text-sm"
              />
              <button type="submit" className="button button-primary shrink-0 px-4 text-sm">
                যোগ
              </button>
            </div>
            {formError && (
              <p role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
                {formError}
              </p>
            )}
          </form>
        </div>
      </SmoothCollapse>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          উপরে{" "}
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="font-semibold text-accent underline"
          >
            + যোগ করুন
          </button>{" "}
          চেপে সরাসরি আপনার পছন্দের আমল (যেমন: দরূদ শরীফ, ইস্তিগফার, সদকা) যোগ
          করুন অথবা{" "}
          <Link
            href="/dashboard/me#custom-amals"
            className="font-semibold text-accent underline"
          >
            আমি ট্যাবে
          </Link>{" "}
          পরিচালনা করুন।
        </p>
      ) : (
        <div className="mt-4">
          {items.map((item) => {
            const checked = Boolean(checks[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                disabled={readOnly}
                onClick={() => {
                  if (readOnly) return;
                  toggleCustomAmalCheck(userId, dateStr, item.id);
                }}
                aria-pressed={checked}
                data-expanded={checked ? "true" : "false"}
                className={`hairline-item flex w-full items-center gap-4 px-4 py-3 text-left ${
                  readOnly ? "cursor-not-allowed opacity-75" : ""
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                    checked
                      ? "border-accent bg-accent text-accent-ink"
                      : "border-border-strong bg-transparent text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-[15px] font-medium ${
                    checked ? "text-text-3 line-through" : "text-text"
                  }`}
                >
                  {item.titleBn}
                </span>
                <span
                  className={`text-[12px] uppercase tracking-wider ${
                    checked ? "text-accent" : "text-text-3"
                  }`}
                >
                  {checked ? "সম্পন্ন" : "বাকি"}
                </span>
              </button>
            );
          })}

          <div className="flex justify-end pt-3">
            <Link
              href="/dashboard/me#custom-amals"
              className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-accent"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              তালিকা পরিচালনা
            </Link>
          </div>
        </div>
      )}
    </section>
  );
});
