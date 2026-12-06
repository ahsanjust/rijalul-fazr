export type ClassValue = string | false | null | undefined;

/** Joins truthy class names. Local on purpose so Part 2 has no new dependency. */
export function cx(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
