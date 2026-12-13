import type { BorrowerLoan, PeerReceivableItem } from './types';

/**
 * Parse a date string (ISO YYYY-MM-DD, "Dec 06, 2026", "Today", "Tomorrow",
 * "In 3 Days", "Overdue 2d", etc.) into integer days relative to local today.
 * Negative = past/overdue, 0 = today, positive = future days away.
 */
export function parseDaysAway(
  dateStr?: string,
  fallbackOrNow?: string | Date,
  maybeNow?: Date
): number | null {
  const now = fallbackOrNow instanceof Date ? fallbackOrNow : maybeNow || new Date();
  const resolved = dateStr || (typeof fallbackOrNow === 'string' ? fallbackOrNow : undefined);
  if (!resolved) return null;
  const lower = resolved.toLowerCase().trim();
  if (lower.includes('today')) {
    return 0;
  }
  if (lower.includes('yesterday')) {
    return -1;
  }
  const daysAgoMatch = lower.match(/(\d+)\s*d(?:ay|ays)?\s+ago/);
  if (daysAgoMatch) {
    return -Number(daysAgoMatch[1]);
  }
  if (lower.includes('ago') || lower.includes('overdue')) {
    return -1;
  }
  if (lower.includes('tomorrow')) return 1;

  const inDaysMatch = lower.match(/(?:in|due in)\s+(\d+)\s*d(?:ay|ays)?|\+(\d+)\s*d/);
  if (inDaysMatch) {
    return Number(inDaysMatch[1] || inDaysMatch[2]);
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const isoMatch = resolved.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const target = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    ).getTime();
    return Math.round((target - startOfToday) / 86400000);
  }

  if (!/\d/.test(resolved)) return null;
  const hasYear = /\d{4}/.test(resolved);
  const hasMonthDay = /[a-zA-Z]{3,}\s+\d{1,2}|\d{1,2}\s+[a-zA-Z]{3,}/.test(resolved);
  if (!hasYear && !hasMonthDay) return null;

  const parsed = new Date(hasYear ? resolved : `${resolved}, ${now.getFullYear()}`);
  if (Number.isNaN(parsed.getTime())) return null;
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  ).getTime();
  return Math.round((startOfTarget - startOfToday) / 86400000);
}

export interface BorrowerCombinedDue {
  baseInstallmentAmount: number;
  overdueAmount: number;
  overdueCount: number;
  carryForwardAmount: number;
  currentDueAmount: number;
  combinedDueNow: number;
  oldestDueAmount: number;
  totalDuesCount: number;
  isCombined: boolean;
  breakdownLabel: string;
}

/**
 * Computes combined due for a borrower when an earlier installment/due was missed
 * (overdue arrears) and the next due or a partial carry-forward is active.
 */
export function computeBorrowerCombinedDue(b: BorrowerLoan): BorrowerCombinedDue {
  const maxOutstanding =
    b.outstandingBalance !== undefined
      ? Math.max(0, b.outstandingBalance)
      : Math.max(0, b.totalReceivable - b.receivedAmount);

  if (b.status === 'paid' || maxOutstanding === 0) {
    return {
      baseInstallmentAmount: 0,
      overdueAmount: 0,
      overdueCount: 0,
      carryForwardAmount: 0,
      currentDueAmount: 0,
      combinedDueNow: 0,
      oldestDueAmount: 0,
      totalDuesCount: 0,
      isCombined: false,
      breakdownLabel: 'Fully Settled',
    };
  }

  const baseInstallmentAmount =
    b.nextDueAmount ||
    Math.round((b.principalAmount * (b.interestRate / 100)) / (b.tenureMonths || 12)) ||
    maxOutstanding ||
    b.principalAmount;

  const carryForwardAmount = b.carryForwardAmount || 0; // + = arrears added, - = extra payment credit deducted
  const explicitOverdueCount = b.overdueCount || 0;
  const explicitOverdueAmount = b.overdueAmount || 0;

  const overdueAmount =
    explicitOverdueAmount > 0
      ? explicitOverdueAmount
      : explicitOverdueCount > 0
      ? explicitOverdueCount * baseInstallmentAmount
      : 0;

  const overdueCount =
    explicitOverdueCount > 0 ? explicitOverdueCount : overdueAmount > 0 ? 1 : 0;

  const currentDueAmount = Math.max(
    0,
    Math.min(maxOutstanding, baseInstallmentAmount + carryForwardAmount)
  );
  const combinedDueNow = Math.max(
    0,
    Math.min(
      maxOutstanding || currentDueAmount + overdueAmount,
      overdueAmount + currentDueAmount
    )
  );

  const totalDuesCount = overdueCount + (currentDueAmount > 0 ? 1 : 0);
  const isCombined = totalDuesCount > 1 || carryForwardAmount !== 0;
  const oldestDueAmount = overdueAmount > 0 ? Math.min(overdueAmount, baseInstallmentAmount) : currentDueAmount;

  const parts: string[] = [];
  if (overdueAmount > 0) parts.push(`₹${overdueAmount.toLocaleString('en-IN')} overdue`);
  if (baseInstallmentAmount > 0) parts.push(`₹${baseInstallmentAmount.toLocaleString('en-IN')} current`);
  if (carryForwardAmount > 0) parts.push(`₹${carryForwardAmount.toLocaleString('en-IN')} carried forward`);
  let breakdownLabel = parts.join(' + ');
  if (carryForwardAmount < 0) {
    const creditStr = `₹${Math.abs(carryForwardAmount).toLocaleString('en-IN')} extra credit`;
    breakdownLabel = breakdownLabel ? `${breakdownLabel} - ${creditStr}` : `-${creditStr}`;
  }

  return {
    baseInstallmentAmount,
    overdueAmount,
    overdueCount,
    carryForwardAmount,
    currentDueAmount,
    combinedDueNow,
    oldestDueAmount,
    totalDuesCount,
    isCombined,
    breakdownLabel,
  };
}

export interface GroupedPeerReceivable {
  friendKey: string;
  friendName: string;
  initials: string;
  items: PeerReceivableItem[];
  combinedAmount: number;
  oldestAmount: number;
  oldestItem: PeerReceivableItem;
  isCombined: boolean;
  duesCount: number;
  breakdownLabel: string;
}

/**
 * Groups pending peer receivables by normalized friend name so multiple unpaid/overdue
 * advances for the same friend appear combined while preserving individual item breakdown.
 */
export function groupPeerReceivablesByFriend(
  receivables: PeerReceivableItem[]
): GroupedPeerReceivable[] {
  const map = new Map<string, PeerReceivableItem[]>();
  for (const r of receivables) {
    if (r.status !== 'pending') continue;
    const key = r.friendName.trim().toLowerCase() || r.id;
    const list = map.get(key) || [];
    list.push(r);
    map.set(key, list);
  }

  const groups: GroupedPeerReceivable[] = [];
  for (const [friendKey, rawItems] of map.entries()) {
    // Oldest first so "Settle Oldest Due Only" targets the earliest advance
    const items = [...rawItems].sort((a, b) => {
      const da = parseDaysAway(a.dateGiven) ?? 0;
      const db = parseDaysAway(b.dateGiven) ?? 0;
      return da - db;
    });
    const combinedAmount = items.reduce((sum, it) => sum + it.amount, 0);
    const oldestItem = items[0];
    const initials = oldestItem.friendName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    groups.push({
      friendKey,
      friendName: oldestItem.friendName,
      initials,
      items,
      combinedAmount,
      oldestAmount: oldestItem.amount,
      oldestItem,
      isCombined: items.length > 1,
      duesCount: items.length,
      breakdownLabel:
        items.length > 1
          ? `${items.length} dues combined: ${items
              .map((it) => `₹${it.amount.toLocaleString('en-IN')} (${it.dateGiven || 'Pending'})`)
              .join(' + ')}`
          : oldestItem.note || `Given ${oldestItem.dateGiven} via ${oldestItem.paymentMethod}`,
    });
  }
  return groups;
}

export interface PartialPaymentResult {
  paidAmount: number;
  remainingCarryForward: number;
  extraCredit: number;
  isFullSettlement: boolean;
}

export function calculatePartialCarryForward(
  totalDue: number,
  paidAmount: number,
  maxOutstanding?: number
): PartialPaymentResult {
  const safeTotal = Math.max(0, totalDue);
  const upperCap = maxOutstanding !== undefined ? Math.max(safeTotal, maxOutstanding) : Number.MAX_SAFE_INTEGER;
  const safePaid = Math.max(0, Math.min(upperCap, Math.round(paidAmount)));
  const remainingCarryForward = safeTotal - safePaid; // + = added to next due, - = extra credit deducted from next due
  const extraCredit = Math.max(0, safePaid - safeTotal);
  return {
    paidAmount: safePaid,
    remainingCarryForward,
    extraCredit,
    isFullSettlement: remainingCarryForward <= 0,
  };
}
