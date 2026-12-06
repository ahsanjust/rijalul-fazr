import type { Gender } from "@/types/amal";

export interface ProfileLockState {
  nameLocked: boolean;
  emailLocked: boolean;
  genderLocked: boolean;
}

export interface EvaluateProfileUpdateInput {
  currentName: string;
  currentEmail: string;
  currentGender: Gender;
  hasExistingProfile: boolean;
  locks: ProfileLockState;
  payload: Record<string, unknown>;
}

export type EvaluateProfileUpdateResult =
  | {
      ok: false;
      status: number;
      error: string;
    }
  | {
      ok: true;
      fullName: string;
      email: string;
      gender: Gender;
      goalDays: number;
      isChangingName: boolean;
      isChangingEmail: boolean;
      isChangingGender: boolean;
      nextLocks: ProfileLockState;
    };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Extracts lock flags from Supabase user metadata (preferring tamper-proof
 * app_metadata while staying backwards-compatible with user_metadata).
 */
export function readProfileLocks(
  appMetadata?: Record<string, unknown> | null,
  userMetadata?: Record<string, unknown> | null
): ProfileLockState {
  return {
    nameLocked: Boolean(appMetadata?.name_locked || userMetadata?.name_locked),
    emailLocked: Boolean(appMetadata?.email_locked || userMetadata?.email_locked),
    genderLocked: Boolean(
      appMetadata?.gender_locked || userMetadata?.gender_locked
    ),
  };
}

/**
 * Validates a profile update payload and strictly enforces the one-time-only
 * edit policy for name, email, and gender after initial login/registration.
 */
export function evaluateProfileUpdate(
  input: EvaluateProfileUpdateInput
): EvaluateProfileUpdateResult {
  const {
    currentName,
    currentEmail,
    currentGender,
    hasExistingProfile,
    locks,
    payload,
  } = input;

  if (typeof payload.full_name !== "string") {
    return { ok: false, status: 400, error: "নাম অবশ্যই টেক্সট হতে হবে।" };
  }
  const fullName = payload.full_name.trim();
  if (!fullName) {
    return { ok: false, status: 400, error: "নাম খালি রাখা যাবে না।" };
  }
  if (fullName.length > 80) {
    return {
      ok: false,
      status: 400,
      error: "নাম ৮০ অক্ষরের মধ্যে হতে হবে।",
    };
  }

  const normalizedCurrentEmail = currentEmail.trim().toLowerCase();
  let email = normalizedCurrentEmail;
  if (payload.email !== undefined) {
    if (typeof payload.email !== "string") {
      return {
        ok: false,
        status: 400,
        error: "ইমেইল অ্যাড্রেস সঠিক নয়।",
      };
    }
    const trimmedEmail = payload.email.trim().toLowerCase();
    if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
      return {
        ok: false,
        status: 400,
        error: "অনুগ্রহ করে একটি সঠিক ইমেইল অ্যাড্রেস লিখুন।",
      };
    }
    email = trimmedEmail;
  }

  if (payload.gender !== "male" && payload.gender !== "female") {
    return {
      ok: false,
      status: 400,
      error: "লিঙ্গ পুরুষ অথবা মহিলা হতে হবে।",
    };
  }
  const gender: Gender = payload.gender === "female" ? "female" : "male";

  const goalDays = payload.fajr_goal_days;
  if (
    typeof goalDays !== "number" ||
    !Number.isInteger(goalDays) ||
    goalDays < 1 ||
    goalDays > 365
  ) {
    return {
      ok: false,
      status: 400,
      error: "ফজর লক্ষ্য ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।",
    };
  }

  const isChangingName =
    hasExistingProfile && fullName !== currentName.trim();
  const isChangingEmail =
    Boolean(normalizedCurrentEmail) && email !== normalizedCurrentEmail;
  const isChangingGender =
    hasExistingProfile && gender !== currentGender;

  if (locks.nameLocked && isChangingName) {
    return {
      ok: false,
      status: 403,
      error:
        "নাম সর্বোচ্চ একবারই পরিবর্তন করা যায়। দ্বিতীয়বার পরিবর্তন করা যাবে না; প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    };
  }

  if (locks.emailLocked && isChangingEmail) {
    return {
      ok: false,
      status: 403,
      error:
        "ইমেইল অ্যাড্রেস সর্বোচ্চ একবারই পরিবর্তন করা যায়। দ্বিতীয়বার পরিবর্তন করা যাবে না; প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    };
  }

  if (locks.genderLocked && isChangingGender) {
    return {
      ok: false,
      status: 403,
      error:
        "লিঙ্গ সর্বোচ্চ একবারই পরিবর্তন করা যায়। দ্বিতীয়বার পরিবর্তন করা যাবে না; প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    };
  }

  return {
    ok: true,
    fullName,
    email,
    gender,
    goalDays,
    isChangingName,
    isChangingEmail,
    isChangingGender,
    nextLocks: {
      nameLocked: locks.nameLocked || isChangingName,
      emailLocked: locks.emailLocked || isChangingEmail,
      genderLocked: locks.genderLocked || isChangingGender,
    },
  };
}
