/**
 * Decides when a bounded number field (age, height, weight, calorie target, ...) is "done"
 * being typed into, so the caller can auto-advance focus to the next field (or blur to close
 * the on-screen keyboard, on the last field of a sequence).
 *
 * These fields don't have a fixed digit length the way a card CVV does, so "done" is inferred
 * from the field's own `max`: once the value has reached max, or one more digit would push it
 * past max, no further digit could still be valid — so it's safe to treat the field as
 * complete without waiting for blur/Enter.
 */
export function isNumberFieldComplete(value: number, max: number): boolean {
  if (!Number.isFinite(value) || !Number.isFinite(max)) return false;
  return value >= max || value * 10 > max;
}
