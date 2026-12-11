/**
 * Formats a result for display. Rounds to 15 significant digits, which hides
 * binary floating-point noise (0.1 + 0.2 -> 0.3) while keeping every digit a
 * double can represent reliably. The output can be fed back into `evaluate`.
 */
export function formatNumber(value) {
  if (!Number.isFinite(value)) throw new RangeError('Cannot format a non-finite number');
  const rounded = Number(value.toPrecision(15));
  if (rounded === 0) return '0'; // also normalizes -0
  return Math.abs(rounded) >= 1e16 ? rounded.toExponential() : String(rounded);
}

/** Converts an internal ASCII expression into its typographic form for the screen. */
export function toDisplay(expression) {
  return expression.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
}
