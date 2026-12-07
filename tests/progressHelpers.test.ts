/**
 * Run with the Node test runner (Node ≥ 22.6):
 *   node --experimental-strip-types --test tests/progressHelpers.test.ts
 * (Node ≥ 23.6 needs no flag. With tsx: `node --import tsx --test tests/*.test.ts`.)
 * The `.ts` import suffix is allowed under Next's `noEmit` + `allowImportingTsExtensions`.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  MILESTONES,
  addDays,
  collectQazaExcused,
  getBeadGridPosition,
  getFajrBeadState,
  getHeatmapLevel,
  getInsights,
  getMalaBeads,
  getMalaLayout,
  getMalaWindow,
  getNextMilestone,
  getUnseenMilestone,
  getVisibleInsights,
  moveBeadFocus,
  summarizeMala,
  type BeadContext,
  type InsightDay,
  type InsightStats,
} from "@/lib/progressHelpers";

const TODAY = "2026-12-06";
const ctx: BeadContext = { todayStr: TODAY, joinDate: "2026-01-01", phase: "dhuhr" };

/* ───────────────────────────── getFajrBeadState ───────────────────────────── */

describe("getFajrBeadState", () => {
  const past = "2026-12-03";

  it("none: a past day with no log, or with Fajr still pending", () => {
    assert.equal(getFajrBeadState({ date: past }, ctx), "none");
    assert.equal(getFajrBeadState({ date: past, status: "pending" }, ctx), "none");
  });

  it("fard: on-time solo, on-time without sunnah, and late", () => {
    assert.equal(getFajrBeadState({ date: past, status: "ontime" }, ctx), "fard");
    assert.equal(
      getFajrBeadState({ date: past, status: "ontime", sunnah: true, jamat: false }, ctx),
      "fard"
    );
    assert.equal(
      getFajrBeadState({ date: past, status: "late", sunnah: true, jamat: true }, ctx),
      "fard"
    );
  });

  it("full: on-time + jamat (with or without sunnah)", () => {
    assert.equal(
      getFajrBeadState({ date: past, status: "ontime", sunnah: true, jamat: true }, ctx),
      "full"
    );
    assert.equal(
      getFajrBeadState({ date: past, status: "ontime", sunnah: false, jamat: true }, ctx),
      "full"
    );
  });

  it("full for women needs no jamat, but still needs sunnah", () => {
    const f: BeadContext = { ...ctx, gender: "female" };
    assert.equal(
      getFajrBeadState({ date: past, status: "ontime", sunnah: true, jamat: false }, f),
      "full"
    );
    assert.equal(getFajrBeadState({ date: past, status: "ontime" }, f), "fard");
  });

  it("qaza and excused win over sunnah/jamat flags", () => {
    assert.equal(
      getFajrBeadState({ date: past, status: "qaza", sunnah: true, jamat: true }, ctx),
      "qaza"
    );
    assert.equal(
      getFajrBeadState({ date: past, status: "excused", sunnah: true }, ctx),
      "excused"
    );
  });

  it("today-open: today, unlogged, during the fajr or duha phase only", () => {
    assert.equal(getFajrBeadState({ date: TODAY }, { ...ctx, phase: "fajr" }), "today-open");
    assert.equal(getFajrBeadState({ date: TODAY }, { ...ctx, phase: "duha" }), "today-open");
    assert.equal(getFajrBeadState({ date: TODAY }, { ...ctx, phase: "dhuhr" }), "none");
    assert.equal(getFajrBeadState({ date: TODAY }, { ...ctx, phase: "isha" }), "none");
    assert.equal(getFajrBeadState({ date: TODAY }, { ...ctx, phase: null }), "none");
  });

  it("today, once logged, shows the logged state even in the fajr phase", () => {
    assert.equal(
      getFajrBeadState({ date: TODAY, status: "ontime" }, { ...ctx, phase: "fajr" }),
      "fard"
    );
  });

  it("future: after today, and before the join date when nothing is logged", () => {
    assert.equal(getFajrBeadState({ date: addDays(TODAY, 1) }, ctx), "future");
    assert.equal(
      getFajrBeadState({ date: addDays(TODAY, 3), status: "ontime" }, ctx),
      "future"
    );
    const joined: BeadContext = { ...ctx, joinDate: "2026-12-01" };
    assert.equal(getFajrBeadState({ date: "2026-11-30" }, joined), "future");
    assert.equal(getFajrBeadState({ date: "2026-12-01" }, joined), "none");
  });

  it("a logged Fajr before the join date still shows its real state", () => {
    const joined: BeadContext = { ...ctx, joinDate: "2026-12-01" };
    assert.equal(getFajrBeadState({ date: "2026-11-30", status: "ontime" }, joined), "fard");
  });
});

/* ───────────────────────────── getMalaWindow ───────────────────────────── */

describe("getMalaWindow", () => {
  const campaign = (startDate: string | null, campaignDays = 40) => ({
    campaignTitle: "ফজর ক্যাম্পেইন",
    campaignDays,
    startDate,
  });

  it("rolling: no campaign gives the last 30 days ending today", () => {
    const w = getMalaWindow({ todayStr: TODAY });
    assert.equal(w.mode, "rolling");
    assert.equal(w.dates.length, 30);
    assert.equal(w.dates[0], "2026-11-07");
    assert.equal(w.dates[29], TODAY);
    assert.equal(w.campaign, null);
    assert.ok(w.days.every((d) => !d.isFuture));
  });

  it("rolling: invalid, empty or not-yet-started campaigns fall back", () => {
    assert.equal(getMalaWindow({ todayStr: TODAY, campaign: campaign(null) }).mode, "rolling");
    assert.equal(
      getMalaWindow({ todayStr: TODAY, campaign: campaign("not-a-date") }).mode,
      "rolling"
    );
    assert.equal(
      getMalaWindow({ todayStr: TODAY, campaign: campaign("2026-12-01", 0) }).mode,
      "rolling"
    );
    assert.equal(
      getMalaWindow({ todayStr: TODAY, campaign: campaign("2026-12-10", 14) }).mode,
      "rolling"
    );
  });

  it("active campaign: its days, with future beads after today and the day number", () => {
    const w = getMalaWindow({ todayStr: TODAY, campaign: campaign("2026-11-25", 14) });
    assert.equal(w.mode, "campaign");
    assert.equal(w.dates.length, 14);
    assert.equal(w.dates[0], "2026-11-25");
    assert.equal(w.dates[13], "2026-12-08");
    assert.equal(w.campaign?.dayNumber, 12);
    assert.equal(w.campaign?.totalDays, 14);
    assert.equal(w.campaign?.daysSinceEnd, 0);
    assert.deepEqual(
      w.days.filter((d) => d.isFuture).map((d) => d.date),
      ["2026-12-07", "2026-12-08"]
    );
  });

  it("active campaign: first and last day are both inside the window", () => {
    assert.equal(
      getMalaWindow({ todayStr: "2026-11-25", campaign: campaign("2026-11-25", 14) }).campaign
        ?.dayNumber,
      1
    );
    const last = getMalaWindow({ todayStr: "2026-12-08", campaign: campaign("2026-11-25", 14) });
    assert.equal(last.mode, "campaign");
    assert.equal(last.campaign?.dayNumber, 14);
  });

  it("campaigns longer than 40 days cap at 40 beads and keep today inside", () => {
    const early = getMalaWindow({ todayStr: "2026-11-10", campaign: campaign("2026-11-01", 60) });
    assert.equal(early.dates.length, 40);
    assert.equal(early.dates[0], "2026-11-01");
    assert.equal(early.campaign?.dayNumber, 10);

    const late = getMalaWindow({ todayStr: "2026-12-20", campaign: campaign("2026-11-01", 60) });
    assert.equal(late.dates.length, 40);
    assert.equal(late.dates[39], "2026-12-20");
    assert.ok(late.dates.includes("2026-12-20"));
  });

  it("ended campaign: stays for 7 days after the end date, then returns to rolling", () => {
    // 14-day campaign 2026-11-20 … 2026-12-03
    const c = campaign("2026-11-20", 14);
    const day1 = getMalaWindow({ todayStr: "2026-12-04", campaign: c });
    assert.equal(day1.mode, "campaign-ended");
    assert.equal(day1.campaign?.daysSinceEnd, 1);
    assert.equal(day1.campaign?.dayNumber, 14);
    assert.equal(day1.dates.length, 14);

    const day7 = getMalaWindow({ todayStr: "2026-12-10", campaign: c });
    assert.equal(day7.mode, "campaign-ended");
    assert.equal(day7.campaign?.daysSinceEnd, 7);

    const day8 = getMalaWindow({ todayStr: "2026-12-11", campaign: c });
    assert.equal(day8.mode, "rolling");
    assert.equal(day8.dates.length, 30);
    assert.equal(day8.campaign, null);
  });

  it("flags days before the join date (never counted as missed)", () => {
    const w = getMalaWindow({ todayStr: TODAY, joinDate: "2026-12-01" });
    const before = w.days.filter((d) => d.isBeforeJoin).map((d) => d.date);
    assert.equal(before.length, 24);
    assert.equal(before[before.length - 1], "2026-11-30");
    assert.equal(w.days[29].isBeforeJoin, false);

    const beads = getMalaBeads(w, new Map(), { todayStr: TODAY, joinDate: "2026-12-01", phase: "fajr" });
    assert.ok(beads.slice(0, 24).every((b) => b.state === "future"));
    assert.equal(beads[24].state, "none"); // Dec 1, member's first day, nothing logged
    assert.equal(beads[29].state, "today-open");
  });
});

describe("getMalaBeads / summarizeMala", () => {
  it("builds one bead per window day with points and counts Fajr days", () => {
    const w = getMalaWindow({ todayStr: TODAY, rollingDays: 5 });
    const rows = new Map([
      ["2026-12-02", { date: "2026-12-02", status: "ontime" as const, sunnah: true, jamat: true, points: 20 }],
      ["2026-12-03", { date: "2026-12-03", status: "qaza" as const, points: 5 }],
      ["2026-12-04", { date: "2026-12-04", status: "excused" as const, points: 15 }],
      ["2026-12-05", { date: "2026-12-05", status: "late" as const, points: 7 }],
    ]);
    const beads = getMalaBeads(w, rows, { todayStr: TODAY, joinDate: null, phase: "duha" });
    assert.deepEqual(
      beads.map((b) => b.state),
      ["full", "qaza", "excused", "fard", "today-open"]
    );
    assert.deepEqual(
      beads.map((b) => b.points),
      [20, 5, 15, 7, null]
    );
    assert.equal(summarizeMala(beads).fajrDays, 2);
  });
});

describe("mala layout and keyboard movement", () => {
  it("serpentine: row 1 left→right, row 2 right→left, newest bead ends bottom-right", () => {
    assert.deepEqual(getBeadGridPosition(0), { row: 0, col: 0 });
    assert.deepEqual(getBeadGridPosition(9), { row: 0, col: 9 });
    assert.deepEqual(getBeadGridPosition(10), { row: 1, col: 9 });
    assert.deepEqual(getBeadGridPosition(19), { row: 1, col: 0 });
    assert.deepEqual(getBeadGridPosition(29), { row: 2, col: 9 });
  });

  it("30 beads = 3 rows, 40 beads = 4 rows, geometry is 10 per row", () => {
    const l30 = getMalaLayout(30);
    assert.equal(l30.rows, 3);
    assert.equal(l30.width, 318);
    assert.equal(l30.height, 24 + 2 * 40);
    assert.equal(l30.beads[0].x, 15);
    assert.equal(l30.beads[29].x, 15 + 9 * 32);
    assert.equal(getMalaLayout(40).rows, 4);
    assert.ok(l30.threadPath.startsWith("M15 12"));
  });

  it("arrow keys move visually; up/down stay in the same column", () => {
    assert.equal(moveBeadFocus(3, "ArrowRight", 30), 4);
    assert.equal(moveBeadFocus(12, "ArrowRight", 30), 11); // row 2 runs right→left
    assert.equal(moveBeadFocus(9, "ArrowRight", 30), 9); // at the edge
    assert.equal(moveBeadFocus(4, "ArrowDown", 30), 15); // col 4: row 2 index = 10 + (9-4)
    assert.equal(moveBeadFocus(15, "ArrowUp", 30), 4);
    assert.equal(moveBeadFocus(0, "ArrowUp", 30), 0);
    assert.equal(moveBeadFocus(25, "ArrowDown", 30), 25); // no row 4
    assert.equal(moveBeadFocus(7, "Home", 30), 0);
    assert.equal(moveBeadFocus(7, "End", 30), 29);
  });
});

describe("milestones", () => {
  it("next milestone and remaining days", () => {
    assert.deepEqual(getNextMilestone(0), { next: 3, remaining: 3 });
    assert.deepEqual(getNextMilestone(3), { next: 7, remaining: 4 });
    assert.deepEqual(getNextMilestone(39), { next: 40, remaining: 1 });
    assert.equal(getNextMilestone(40), null);
    assert.deepEqual([...MILESTONES], [3, 7, 14, 40]);
  });

  it("unseen milestone is the highest reached one not yet dismissed", () => {
    assert.equal(getUnseenMilestone(2, []), null);
    assert.equal(getUnseenMilestone(7, []), 7);
    assert.equal(getUnseenMilestone(7, [3]), 7);
    assert.equal(getUnseenMilestone(7, [3, 7]), null);
    assert.equal(getUnseenMilestone(15, [3, 7]), 14);
  });
});

/* ───────────────────────────── getHeatmapLevel ───────────────────────────── */

describe("getHeatmapLevel", () => {
  it("matches the 5-level ramp at every boundary", () => {
    const cases: Array<[number | null | undefined, number]> = [
      [null, 0],
      [undefined, 0],
      [0, 0],
      [1, 1],
      [11, 1],
      [12, 2],
      [22, 2],
      [23, 3],
      [33, 3],
      [34, 4],
      [45, 4],
    ];
    for (const [pts, level] of cases) assert.equal(getHeatmapLevel(pts), level, `pts=${pts}`);
  });

  it("is safe with bad input", () => {
    assert.equal(getHeatmapLevel(-4), 0);
    assert.equal(getHeatmapLevel(Number.NaN), 0);
    assert.equal(getHeatmapLevel(99), 4);
  });
});

/* ───────────────────────────── getInsights ───────────────────────────── */

type Statuses = InsightDay["statuses"];
const allDone: Statuses = {
  fajr: "ontime",
  dhuhr: "ontime",
  asr: "ontime",
  maghrib: "ontime",
  isha: "ontime",
};

function day(
  date: string,
  over: Partial<Omit<InsightDay, "statuses">> & { statuses?: Statuses } = {}
): InsightDay {
  return { date, logged: true, quran: false, ...over, statuses: over.statuses ?? { ...allDone } };
}

/** `n` consecutive logged days ending on `end`. */
function run(end: string, n: number, over: Parameters<typeof day>[1] = {}): InsightDay[] {
  return Array.from({ length: n }, (_, i) => day(addDays(end, -i), over));
}

function stats(over: Partial<InsightStats> = {}): InsightStats {
  return {
    todayStr: TODAY,
    streak: 0,
    days: [],
    jamatThisMonth: 0,
    jamatLastMonth: 0,
    loggedDaysLastMonth: 0,
    firstActivityDate: "2026-01-01",
    ...over,
  };
}

const ids = (s: InsightStats) => getInsights(s).map((i) => i.id);

describe("getInsights", () => {
  it("1 · comeback: back today after ≥3 empty days that follow an earlier log", () => {
    const days = [day(TODAY), day("2026-11-30"), day("2026-11-29")];
    assert.deepEqual(ids(stats({ days })), ["comeback"]); // 3 logged days: not a "start"
    // Returning yesterday counts too
    assert.ok(ids(stats({ days: [day("2026-12-05"), day("2026-11-30")] })).includes("comeback"));
  });

  it("comeback needs a gap of 3, an earlier log, and a fresh run", () => {
    // gap of only 2 empty days
    assert.ok(!ids(stats({ days: [day(TODAY), day("2026-12-03")] })).includes("comeback"));
    // no earlier log at all (brand-new member)
    assert.ok(!ids(stats({ days: [day(TODAY)] })).includes("comeback"));
    // run started 3 days ago → ongoing, not a return
    assert.ok(!ids(stats({ days: [day(TODAY), day("2026-12-05"), day("2026-12-04"), day("2026-12-03")] })).includes("comeback"));
  });

  it("2 · streak: needs 3+ days, carries the count", () => {
    const days = run(TODAY, 5);
    const r = getInsights(stats({ streak: 5, days }));
    assert.equal(r[0].id, "streak");
    assert.equal(r[0].count, 5);
    assert.ok(!ids(stats({ streak: 2, days: run(TODAY, 8) })).includes("streak"));
  });

  it("3 · jamat-up: ≥2 more than last month and ≥5 logged days last month", () => {
    const base = { days: run(TODAY, 4) };
    assert.ok(ids(stats({ ...base, jamatThisMonth: 9, jamatLastMonth: 7, loggedDaysLastMonth: 5 })).includes("jamat-up"));
    assert.ok(!ids(stats({ ...base, jamatThisMonth: 8, jamatLastMonth: 7, loggedDaysLastMonth: 20 })).includes("jamat-up"));
    assert.ok(!ids(stats({ ...base, jamatThisMonth: 12, jamatLastMonth: 7, loggedDaysLastMonth: 4 })).includes("jamat-up"));
    const r = getInsights(stats({ ...base, jamatThisMonth: 12, jamatLastMonth: 7, loggedDaysLastMonth: 9 }));
    assert.equal(r.find((i) => i.id === "jamat-up")?.count, 5);
  });

  it("4 · weakest-waqt: unique max of ≥3 misses over ≥7 logged days, with a reminder action", () => {
    // 10 logged days; Asr missed on 4, Dhuhr on 2
    const days = [
      ...run("2026-12-05", 10),
    ].map((d, i) => (i < 4 ? { ...d, statuses: { ...d.statuses, asr: "pending" as const } } : i < 6 ? { ...d, statuses: { ...d.statuses, dhuhr: "pending" as const } } : d));
    const r = getInsights(stats({ days }));
    const w = r.find((i) => i.id === "weakest-waqt");
    assert.ok(w);
    assert.equal(w.waqt, "asr");
    assert.equal(w.count, 4);
    assert.deepEqual(w.action, { type: "reminders", waqt: "asr" });
  });

  it("weakest-waqt: a tie for the most misses produces nothing", () => {
    const days = run("2026-12-05", 10).map((d, i) =>
      i < 4
        ? { ...d, statuses: { ...d.statuses, asr: "pending" as const, isha: "pending" as const } }
        : d
    );
    assert.ok(!ids(stats({ days })).includes("weakest-waqt"));
  });

  it("weakest-waqt: needs 3+ misses and 7+ logged days; qaza/excused are not misses; today is skipped", () => {
    const two = run("2026-12-05", 10).map((d, i) =>
      i < 2 ? { ...d, statuses: { ...d.statuses, asr: "pending" as const } } : d
    );
    assert.ok(!ids(stats({ days: two })).includes("weakest-waqt"));

    const sixDays = run("2026-12-05", 6).map((d) => ({ ...d, statuses: { ...d.statuses, asr: "pending" as const } }));
    assert.ok(!ids(stats({ days: sixDays })).includes("weakest-waqt"));

    const qaza = run("2026-12-05", 10).map((d) => ({
      ...d,
      statuses: { ...d.statuses, asr: "qaza" as const, isha: "excused" as const },
    }));
    assert.ok(!ids(stats({ days: qaza })).includes("weakest-waqt"));

    const todayOnly = [
      ...run("2026-12-05", 9),
      { ...day(TODAY), statuses: { ...allDone, asr: "pending" as const, maghrib: "pending" as const, isha: "pending" as const } },
    ];
    assert.ok(!ids(stats({ days: todayOnly })).includes("weakest-waqt"));
  });

  it("first-7-days rule: no weakest-waqt until the member's 8th day", () => {
    const days = run("2026-12-05", 10).map((d) => ({ ...d, statuses: { ...d.statuses, asr: "pending" as const } }));
    // joined 2026-11-30 → today is day 7 → hidden
    assert.ok(!ids(stats({ days, firstActivityDate: "2026-11-30" })).includes("weakest-waqt"));
    // joined 2026-11-29 → today is day 8 → shown
    assert.ok(ids(stats({ days, firstActivityDate: "2026-11-29" })).includes("weakest-waqt"));
    // unknown join date → stay quiet
    assert.ok(!ids(stats({ days, firstActivityDate: null })).includes("weakest-waqt"));
  });

  it("5 · quran-week: Quran on 3+ of the last 7 days", () => {
    const quran = [day(TODAY, { quran: true }), day("2026-12-04", { quran: true }), day("2026-12-01", { quran: true }), day("2026-11-20", { quran: true })];
    const r = getInsights(stats({ days: quran }));
    assert.equal(r.find((i) => i.id === "quran-week")?.count, 3); // Nov 20 is outside the 7-day window
    const two = quran.slice(0, 2);
    assert.ok(!ids(stats({ days: two })).includes("quran-week"));
  });

  it("6 · steady: 7+ logged days in 30 and nothing above; never alongside a higher insight", () => {
    const spaced = [0, 2, 4, 6, 8, 10, 12].map((o) => day(addDays("2026-12-05", -o)));
    assert.deepEqual(ids(stats({ days: spaced })), ["steady"]);
    assert.ok(!ids(stats({ days: spaced, streak: 4 })).includes("steady"));
  });

  it("7 · start: fewer than 3 logged days in the last 30", () => {
    assert.deepEqual(ids(stats()), ["start"]);
    assert.deepEqual(ids(stats({ days: [day("2026-12-05"), day("2026-12-03")] })), ["start"]);
    const r = getInsights(stats());
    assert.deepEqual(r[0].action, { type: "today" });
    // 3 logged days: no longer a "start", and nothing else applies
    assert.deepEqual(ids(stats({ days: [day("2026-12-05"), day("2026-12-03"), day("2026-12-01")] })), []);
  });

  it("returns every true insight in the documented priority order", () => {
    const days = [
      ...run(TODAY, 3, { quran: true }), // today, 12-05, 12-04 → streak + quran
      day("2026-11-25"), day("2026-11-24"), day("2026-11-23"), day("2026-11-22"),
    ];
    // The run (Dec 4–6) began 2 days ago, so no comeback; steady is suppressed by the others.
    assert.deepEqual(
      ids(stats({ streak: 3, days, jamatThisMonth: 6, jamatLastMonth: 2, loggedDaysLastMonth: 10 })),
      ["streak", "jamat-up", "quran-week"]
    );
  });
});

describe("getVisibleInsights", () => {
  it("shows the first insight and up to two extras, never `start` as an extra", () => {
    const list = [
      { id: "comeback" as const },
      { id: "streak" as const, count: 4 },
      { id: "quran-week" as const, count: 3 },
      { id: "start" as const },
    ];
    const v = getVisibleInsights(list);
    assert.equal(v.primary?.id, "comeback");
    assert.deepEqual(v.extras.map((i) => i.id), ["streak", "quran-week"]);
    assert.deepEqual(getVisibleInsights([{ id: "start" as const }]).extras, []);
    assert.equal(getVisibleInsights([]).primary, null);
  });
});

/* ───────────────────────────── collectQazaExcused ───────────────────────────── */

describe("collectQazaExcused", () => {
  it("lists real qaza and excused waqts, newest day first, Fajr → Isha within a day", () => {
    const base = { fajr: "ontime", dhuhr: "ontime", asr: "ontime", maghrib: "ontime", isha: "ontime" } as const;
    const r = collectQazaExcused({
      "2026-12-01": { statuses: { ...base, isha: "qaza", fajr: "excused" } },
      "2026-12-04": { statuses: { ...base, asr: "qaza" } },
      "2026-12-02": { statuses: { ...base } },
    });
    assert.deepEqual(r.entries, [
      { date: "2026-12-04", prayer: "asr", status: "qaza" },
      { date: "2026-12-01", prayer: "fajr", status: "excused" },
      { date: "2026-12-01", prayer: "isha", status: "qaza" },
    ]);
    assert.equal(r.qazaCount, 2);
    assert.equal(r.excusedCount, 1);
  });

  it("handles empty and missing input", () => {
    assert.deepEqual(collectQazaExcused(null), { entries: [], qazaCount: 0, excusedCount: 0 });
    assert.deepEqual(collectQazaExcused({}), { entries: [], qazaCount: 0, excusedCount: 0 });
  });
});
