"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Lightbulb } from "lucide-react";
import { bn } from "@/lib/i18n/progressBn";
import {
  getInsights,
  getVisibleInsights,
  type Insight,
  type InsightStats,
} from "@/lib/progressHelpers";
import { HorizonIllustration } from "./HorizonIllustration";

export interface InsightCardProps {
  stats: InsightStats;
}

function renderInsightAction(insight: Insight) {
  if (!insight.action) return null;
  if (insight.action.type === "today") {
    return (
      <Link href="/dashboard" className="pg-chip-action mt-3">
        {bn.insights.actionToday}
      </Link>
    );
  }
  const waqt = insight.action.waqt;
  return (
    <Link
      href={`/dashboard/me?section=settings&waqt=${waqt}#reminders`}
      className="pg-chip-action mt-3"
    >
      {bn.insights.actionReminders(waqt)}
    </Link>
  );
}

export function InsightCard({ stats }: InsightCardProps) {
  const [expanded, setExpanded] = useState(false);

  const { primary, extras } = useMemo(() => {
    const all = getInsights(stats);
    return getVisibleInsights(all);
  }, [stats]);

  if (!primary) return null;

  const isStart = primary.id === "start";

  return (
    <section
      aria-label={bn.insights.lampLabel}
      className="pg-card px-5 py-4"
    >
      <div className="flex items-start gap-3.5">
        {isStart ? (
          <HorizonIllustration className="mt-0.5 shrink-0" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--brand-tint)] text-[var(--brand)]"
          >
            <Lightbulb className="size-5" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="m-0 text-[13px] font-semibold text-[var(--ink-muted)]">
            {bn.insights.lampLabel}
          </p>
          <p className="rf-display m-0 mt-1 text-[18px] leading-[28px] font-semibold text-[var(--ink)]">
            {bn.insights.text(primary.id, {
              count: primary.count,
              waqt: primary.waqt,
            })}
          </p>

          {renderInsightAction(primary)}

          {extras.length > 0 ? (
            <div className="mt-2">
              {expanded ? (
                <ul className="pg-insight-more m-0 mt-2 flex list-none flex-col gap-2 border-t border-[var(--line)] pt-2.5 p-0">
                  {extras.map((item) => (
                    <li
                      key={item.id}
                      className="text-[15px] leading-6 text-[var(--ink)]"
                    >
                      {bn.insights.text(item.id, {
                        count: item.count,
                        waqt: item.waqt,
                      })}
                      {renderInsightAction(item)}
                    </li>
                  ))}
                </ul>
              ) : null}

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="pg-text-btn -ml-2 mt-1"
              >
                <span>{expanded ? bn.insights.collapse : bn.insights.expand}</span>
                <ChevronDown
                  className={`size-4 transition-transform ${
                    expanded ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
