/**
 * Coerces a width input to a CSS length. Numbers, including unitless strings,
 * are pixels.
 */
export function coerceSideNavCssLength(
  value: string | number | null | undefined,
  fallback: string,
): string {
  const length = typeof value === 'string' ? value.trim() : value

  if (length === null || length === undefined || length === '') {
    return fallback
  }

  if (typeof length === 'number') {
    return Number.isFinite(length) ? `${length}px` : fallback
  }

  return Number.isFinite(Number(length)) ? `${length}px` : length
}
