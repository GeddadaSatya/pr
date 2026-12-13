export type QuickAddParseResult =
  | {
      ok: true;
      title: string;
      amount: number;
      category: string | null;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Parses natural-language Quick Add expense strings without inventing fallback amounts
 * or silently stripping minus signs from negative numeric values.
 */
export function parseQuickAddExpense(
  rawInput: string,
  selectedCategory: string | null
): QuickAddParseResult {
  const text = rawInput.trim();
  if (!text) {
    return { ok: false, error: 'Please enter expense details first.' };
  }

  // Reject explicit negative amounts rather than stripping '-' into a positive charge
  if (/(?:^|\s)-\s*(?:₹|rs\.?|inr)?\s*[0-9]+/i.test(text) || /(?:₹|rs\.?|inr)\s*-\s*[0-9]+/i.test(text)) {
    return { ok: false, error: 'Negative amounts are not allowed in Quick Add Expense.' };
  }

  const amountMatch = text.match(/(?:₹|rs\.?|inr)?\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)/i);
  const amountStr = amountMatch ? amountMatch[1].replace(/,/g, '') : '';
  const amount = amountStr ? parseFloat(amountStr) : 0;

  if (!amountStr || !Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      error: 'Please enter a valid positive amount (e.g. ₹250 Coffee).',
    };
  }

  let category = selectedCategory;
  const lower = text.toLowerCase();
  if (!category) {
    if (lower.includes('#dining')) category = 'Dining';
    else if (lower.includes('#travel')) category = 'Travel';
    else if (lower.includes('#hardware')) category = 'Hardware';
    else if (lower.includes('#wellness')) category = 'Wellness';
  }

  const rawTitle = text
    .replace(/(?:₹|rs\.?|inr)?\s*[0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?/gi, '')
    .replace(/\bvia\s+[a-z]+\b/gi, '')
    .replace(/#[a-z]+/gi, '')
    .replace(/^[,\s.\-—]+|[,\s.\-—]+$/g, '')
    .replace(/^(?:for|at)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const title = rawTitle || 'Quick Journal Expense';
  const formattedTitle = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    ok: true,
    title: formattedTitle,
    amount,
    category,
  };
}
