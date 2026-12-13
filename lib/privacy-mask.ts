/**
 * Masks rupee figures inside alert strings when Privacy Mode is locked so sensitive
 * financial totals do not leak via drawers or toast notifications.
 */
export function maskSensitiveAmounts(text: string, privacyMode: boolean): string {
  if (!privacyMode || !text) return text;
  return text.replace(/(?:₹|Rs\.?)\s*[0-9,]+(?:\.[0-9]+)?/gi, '₹••••••');
}
