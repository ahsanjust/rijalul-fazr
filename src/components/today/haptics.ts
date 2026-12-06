/**
 * Spec section 8: chip toggle vibrates 10ms, quick log 20ms.
 * Android only. iOS Safari has no Vibration API and desktop (no coarse
 * pointer) is skipped, so this is a safe no-op everywhere else.
 */
export function haptic(ms: 10 | 20): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  navigator.vibrate(ms);
}
