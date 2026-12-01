import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCampaignDayProgress,
  DEFAULT_CAMPAIGN_DAYS,
  isMissingTableError,
} from "../src/lib/campaign";

test("DEFAULT_CAMPAIGN_DAYS defaults to 30 days", () => {
  assert.equal(DEFAULT_CAMPAIGN_DAYS, 30);
});

test("calculateCampaignDayProgress computes active day, remaining days, and completion", () => {
  assert.equal(calculateCampaignDayProgress(null, 30, "2026-12-05"), null);

  const upcoming = calculateCampaignDayProgress("2026-12-10", 30, "2026-12-05");
  assert.deepEqual(upcoming, {
    dayNumber: 0,
    remainingDays: 30,
    isCompleted: false,
    notStarted: true,
  });

  const dayOne = calculateCampaignDayProgress("2026-12-01", 30, "2026-12-01");
  assert.deepEqual(dayOne, {
    dayNumber: 1,
    remainingDays: 29,
    isCompleted: false,
    notStarted: false,
  });

  const dayTen = calculateCampaignDayProgress("2026-12-01", 30, "2026-12-10");
  assert.deepEqual(dayTen, {
    dayNumber: 10,
    remainingDays: 20,
    isCompleted: false,
    notStarted: false,
  });

  const completed = calculateCampaignDayProgress("2026-11-01", 30, "2026-12-05");
  assert.deepEqual(completed, {
    dayNumber: 30,
    remainingDays: 0,
    isCompleted: true,
    notStarted: false,
  });
});

test("isMissingTableError identifies PostgREST and Postgres missing-table codes", () => {
  assert.equal(isMissingTableError({ code: "42P01" }), true);
  assert.equal(isMissingTableError({ code: "PGRST205" }), true);
  assert.equal(
    isMissingTableError({ message: "Could not find the table 'public.notifications'" }),
    true
  );
  assert.equal(isMissingTableError({ code: "23505", message: "duplicate key" }), false);
});
