import assert from "node:assert/strict";
import test from "node:test";
import { evaluateProfileUpdate, readProfileLocks } from "@/lib/profileLocks";

test("readProfileLocks reads flags from app_metadata and user_metadata", () => {
  assert.deepEqual(readProfileLocks(undefined, undefined), {
    nameLocked: false,
    emailLocked: false,
    genderLocked: false,
  });

  assert.deepEqual(
    readProfileLocks({ name_locked: true }, { gender_locked: true }),
    {
      nameLocked: true,
      emailLocked: false,
      genderLocked: true,
    }
  );
});

test("allows one-time change for name, email, and gender and locks only changed fields", () => {
  const firstNameChange = evaluateProfileUpdate({
    currentName: "আহসান",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: { nameLocked: false, emailLocked: false, genderLocked: false },
    payload: {
      full_name: "আহসান হাবিব",
      email: "ahsan@example.com",
      gender: "male",
      fajr_goal_days: 30,
    },
  });

  assert.equal(firstNameChange.ok, true);
  if (!firstNameChange.ok) return;
  assert.equal(firstNameChange.isChangingName, true);
  assert.equal(firstNameChange.isChangingEmail, false);
  assert.equal(firstNameChange.isChangingGender, false);
  assert.deepEqual(firstNameChange.nextLocks, {
    nameLocked: true,
    emailLocked: false,
    genderLocked: false,
  });

  // Changing email & gender later is still permitted once each
  const firstEmailAndGender = evaluateProfileUpdate({
    currentName: "আহসান হাবিব",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: firstNameChange.nextLocks,
    payload: {
      full_name: "আহসান হাবিব",
      email: "NEW@Example.com",
      gender: "female",
      fajr_goal_days: 30,
    },
  });

  assert.equal(firstEmailAndGender.ok, true);
  if (!firstEmailAndGender.ok) return;
  assert.equal(firstEmailAndGender.email, "new@example.com");
  assert.deepEqual(firstEmailAndGender.nextLocks, {
    nameLocked: true,
    emailLocked: true,
    genderLocked: true,
  });
});

test("strictly rejects second-time changes to name, email, or gender with 403", () => {
  const nameRetry = evaluateProfileUpdate({
    currentName: "আহসান হাবিব",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: { nameLocked: true, emailLocked: false, genderLocked: false },
    payload: {
      full_name: "অন্য নাম",
      email: "ahsan@example.com",
      gender: "male",
      fajr_goal_days: 30,
    },
  });
  assert.equal(nameRetry.ok, false);
  if (!nameRetry.ok) {
    assert.equal(nameRetry.status, 403);
  }

  const emailRetry = evaluateProfileUpdate({
    currentName: "আহসান হাবিব",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: { nameLocked: false, emailLocked: true, genderLocked: false },
    payload: {
      full_name: "আহসান হাবিব",
      email: "another@example.com",
      gender: "male",
      fajr_goal_days: 30,
    },
  });
  assert.equal(emailRetry.ok, false);
  if (!emailRetry.ok) {
    assert.equal(emailRetry.status, 403);
  }

  const genderRetry = evaluateProfileUpdate({
    currentName: "আহসান হাবিব",
    currentEmail: "ahsan@example.com",
    currentGender: "female",
    hasExistingProfile: true,
    locks: { nameLocked: false, emailLocked: false, genderLocked: true },
    payload: {
      full_name: "আহসান হাবিব",
      email: "ahsan@example.com",
      gender: "male",
      fajr_goal_days: 30,
    },
  });
  assert.equal(genderRetry.ok, false);
  if (!genderRetry.ok) {
    assert.equal(genderRetry.status, 403);
  }
});

test("rejects invalid email and allows saving unchanged locked fields", () => {
  const invalidEmail = evaluateProfileUpdate({
    currentName: "আহসান",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: { nameLocked: false, emailLocked: false, genderLocked: false },
    payload: {
      full_name: "আহসান",
      email: "not-an-email",
      gender: "male",
      fajr_goal_days: 30,
    },
  });
  assert.equal(invalidEmail.ok, false);
  if (!invalidEmail.ok) {
    assert.equal(invalidEmail.status, 400);
  }

  const unchangedLocked = evaluateProfileUpdate({
    currentName: "আহসান",
    currentEmail: "ahsan@example.com",
    currentGender: "male",
    hasExistingProfile: true,
    locks: { nameLocked: true, emailLocked: true, genderLocked: true },
    payload: {
      full_name: "আহসান",
      email: "AHSAN@EXAMPLE.COM",
      gender: "male",
      fajr_goal_days: 40,
    },
  });
  assert.equal(unchangedLocked.ok, true);
  if (unchangedLocked.ok) {
    assert.equal(unchangedLocked.goalDays, 40);
  }
});
