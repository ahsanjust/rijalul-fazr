"use client";

import { useId, useMemo } from "react";
import type { PrayerName, PrayerStatus } from "@/types/amal";
import type { DayTimeline } from "@/lib/prayerPhase";
import { ARC, NODE_ORDER, layoutDayArc } from "@/lib/dayArcLayout";
import type { WaqtLogState } from "@/lib/todayPoints";
import { bn } from "@/lib/i18n/todayBn";

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");

export interface DayArcProps {
  /** From getDayTimeline(schedule). Memoise it so the layout is not rebuilt every second. */
  timeline: DayTimeline;
  /** 0..1 along Fajr to next Fajr. null hides the marker and treats every waqt as past (sealed days). */
  nowFraction: number | null;
  /** The waqt that is current right now, or null (duha / sealed). */
  currentPrayer: PrayerName | null;
  celestial: "sun" | "moon";
  logStates: Record<PrayerName, WaqtLogState>;
  /** Only used to tint a kaza waqt with --kaza. */
  statuses?: Partial<Record<PrayerName, PrayerStatus>>;
  completedCount: number;
  /** Tapping a node scrolls to its row. It never logs. */
  onSelectWaqt?: (prayer: PrayerName) => void;
  className?: string;
}

type NodeKind = "full" | "partial" | "current" | "missed" | "future";

function NodeGlyph({
  kind,
  kaza,
  pulse,
  x,
  y,
}: {
  kind: NodeKind;
  kaza: boolean;
  pulse: boolean;
  x: number;
  y: number;
}) {
  const r = ARC.nodeRadius;
  const inner = r - 1;
  return (
    <g transform={`translate(${x} ${y})`} opacity={kind === "future" ? 0.4 : 1}>
      {pulse ? (
        <circle
          className="rf-pulse-ring"
          r={r}
          fill="none"
          strokeWidth={2}
          style={{ stroke: "var(--brand)" }}
        />
      ) : null}
      <circle r={r} style={{ fill: "var(--surface)" }} />
      {kind === "full" ? (
        <>
          <circle r={r} style={{ fill: kaza ? "var(--kaza)" : "var(--brand)" }} />
          <path
            d="M-4.5 0.5l3.2 3.2 6-6.6"
            fill="none"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: "var(--on-brand)" }}
          />
        </>
      ) : null}
      {kind === "partial" ? (
        <>
          <path
            d={`M0 ${-inner}A${inner} ${inner} 0 0 0 0 ${inner}Z`}
            style={{ fill: kaza ? "var(--kaza)" : "var(--brand)" }}
          />
          <circle
            r={inner}
            fill="none"
            strokeWidth={2}
            style={{ stroke: kaza ? "var(--kaza)" : "var(--brand)" }}
          />
        </>
      ) : null}
      {kind === "current" ? (
        <>
          <circle r={inner} fill="none" strokeWidth={2.5} style={{ stroke: "var(--brand)" }} />
          <circle r={3.5} style={{ fill: "var(--brand)" }} />
        </>
      ) : null}
      {kind === "missed" ? (
        <circle
          r={inner}
          fill="none"
          strokeWidth={1.75}
          strokeDasharray="3 3"
          style={{ stroke: "var(--ink-muted)" }}
        />
      ) : null}
      {kind === "future" ? (
        <circle r={inner} fill="none" strokeWidth={1.5} style={{ stroke: "var(--ink-muted)" }} />
      ) : null}
    </g>
  );
}

const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  return {
    x1: Math.cos(a) * 10.5,
    y1: Math.sin(a) * 10.5,
    x2: Math.cos(a) * 13.5,
    y2: Math.sin(a) * 13.5,
  };
});

function Marker({
  celestial,
  x,
  y,
  maskId,
}: {
  celestial: "sun" | "moon";
  x: number;
  y: number;
  maskId: string;
}) {
  return (
    <g className="rf-marker" style={{ transform: `translate(${x}px, ${y}px)` }}>
      {celestial === "sun" ? (
        <>
          <circle r={14} style={{ fill: "var(--sun)" }} opacity={0.22} />
          {RAYS.map((ray, i) => (
            <line
              key={i}
              {...ray}
              strokeWidth={1.6}
              strokeLinecap="round"
              style={{ stroke: "var(--sun-edge)" }}
            />
          ))}
          <circle r={7} strokeWidth={1.5} style={{ fill: "var(--sun)", stroke: "var(--sun-edge)" }} />
        </>
      ) : (
        <>
          <defs>
            <mask id={maskId}>
              <rect x={-14} y={-14} width={28} height={28} fill="white" />
              <circle cx={4.4} cy={-2.8} r={6.6} fill="black" />
            </mask>
          </defs>
          <circle r={14} style={{ fill: "var(--moon)" }} opacity={0.2} />
          <circle
            r={8.5}
            mask={`url(#${maskId})`}
            transform="rotate(-18)"
            style={{ fill: "var(--moon)" }}
          />
        </>
      )}
    </g>
  );
}

/**
 * The day as a sun path from Fajr to the next Fajr: a daylight hump over the
 * horizon, a shallow night dip below it, five waqt nodes on the curve and a
 * sun/crescent marker at "now". Pure props: no clock, no API.
 *
 * Accessibility: the SVG is role="img" with one summary label. The 48px hit
 * targets are aria-hidden, tabIndex -1 buttons (pointer convenience only); the
 * keyboard/screen-reader path to each waqt is the WaqtRow list below the card.
 */
export function DayArc({
  timeline,
  nowFraction,
  currentPrayer,
  celestial,
  logStates,
  statuses,
  completedCount,
  onSelectWaqt,
  className,
}: DayArcProps) {
  const uid = useId().replace(/:/g, "");
  const layout = useMemo(() => layoutDayArc(timeline), [timeline]);
  const { width, height, horizon } = ARC;

  const pastPath = useMemo(
    () => layout.pathBetween(0, nowFraction === null ? 1 : nowFraction),
    [layout, nowFraction]
  );
  const futurePath = useMemo(
    () => (nowFraction === null ? "" : layout.pathBetween(nowFraction, 1)),
    [layout, nowFraction]
  );

  const nowLabel = currentPrayer ? bn.waqt[currentPrayer] : bn.phaseTitle.duha;
  const ariaLabel =
    nowFraction === null
      ? bn.arc.labelSealed(completedCount)
      : bn.arc.label(completedCount, nowLabel);

  const resolved = NODE_ORDER.map((prayer) => {
    const pos = layout.nodes[prayer];
    const started = nowFraction === null || pos.f <= nowFraction;
    const isCurrent = nowFraction !== null && currentPrayer === prayer;
    const log = logStates[prayer];
    let kind: NodeKind;
    if (!started) kind = "future";
    else if (log === "full") kind = "full";
    else if (log === "partial") kind = "partial";
    else kind = isCurrent ? "current" : "missed";
    return { prayer, pos, kind, isCurrent, kaza: statuses?.[prayer] === "qaza" };
  });

  return (
    <div className={cx("w-full", className)}>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full overflow-visible"
          role="img"
          aria-label={ariaLabel}
          focusable="false"
        >
          <defs>
            <linearGradient id={`${uid}-day`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--sun)" }} stopOpacity={0.34} />
              <stop offset="1" style={{ stopColor: "var(--sun)" }} stopOpacity={0} />
            </linearGradient>
          </defs>

          {layout.daylightPath ? (
            <path d={layout.daylightPath} fill={`url(#${uid}-day)`} />
          ) : null}

          <line
            x1={ARC.padX - 8}
            x2={width - ARC.endPad}
            y1={horizon}
            y2={horizon}
            strokeWidth={1.25}
            strokeLinecap="round"
            strokeDasharray="1 5"
            opacity={0.6}
            style={{ stroke: "var(--ink-muted)" }}
          />
          <circle cx={layout.sunriseX} cy={horizon} r={2} opacity={0.7} style={{ fill: "var(--ink-muted)" }} />
          <circle cx={layout.sunsetX} cy={horizon} r={2} opacity={0.7} style={{ fill: "var(--ink-muted)" }} />

          {futurePath ? (
            <path
              d={futurePath}
              fill="none"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray="1 6"
              opacity={0.55}
              style={{ stroke: "var(--ink-muted)" }}
            />
          ) : null}
          {pastPath ? (
            <path
              d={pastPath}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ stroke: "var(--brand)" }}
            />
          ) : null}

          {resolved.map(({ prayer, pos, kind, isCurrent, kaza }) => (
            <NodeGlyph
              key={prayer}
              kind={kind}
              kaza={kaza}
              pulse={isCurrent}
              x={pos.x}
              y={pos.y}
            />
          ))}

          {nowFraction !== null ? (
            <Marker
              celestial={celestial}
              x={layout.xOf(nowFraction)}
              y={layout.yOf(nowFraction)}
              maskId={`${uid}-moon`}
            />
          ) : null}
        </svg>

        {/* 48px hit areas, aligned to the SVG by percentage. aria-hidden by design (see doc comment). */}
        {onSelectWaqt ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {resolved
              .filter((n) => n.kind !== "future")
              .map(({ prayer, pos }) => (
                <button
                  key={prayer}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onSelectWaqt(prayer)}
                  className="rf-node-hit pointer-events-auto absolute size-12 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(pos.x / width) * 100}%`,
                    top: `${(pos.y / height) * 100}%`,
                  }}
                />
              ))}
          </div>
        ) : null}
      </div>

      {/* Real 14px labels (not scaled with the SVG). */}
      <div aria-hidden="true" className="relative mt-1 h-[22px]">
        {resolved.map(({ prayer, pos, isCurrent }) => (
          <span
            key={prayer}
            className="absolute top-0 -translate-x-1/2 text-[14px] leading-[22px] whitespace-nowrap"
            style={{
              left: `${(pos.x / width) * 100}%`,
              color: isCurrent ? "var(--ink)" : "var(--ink-muted)",
              fontWeight: isCurrent ? 600 : 400,
            }}
          >
            {bn.waqt[prayer]}
          </span>
        ))}
      </div>
    </div>
  );
}
