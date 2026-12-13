import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBorrowerCombinedDue,
  groupPeerReceivablesByFriend,
  calculatePartialCarryForward,
} from '@/lib/due-aggregator';
import type { BorrowerLoan, PeerReceivableItem } from '@/lib/types';

function makeBorrower(overrides: Partial<BorrowerLoan> = {}): BorrowerLoan {
  return {
    id: 'qa-bor-1',
    name: 'QA-WC-Aarav',
    initials: 'QA',
    contactOrNote: 'Promissory Loan',
    principalAmount: 10000,
    paymentMode: 'UPI',
    paymentModeIcon: 'account_balance',
    dateGiven: 'Today',
    interestRate: 2,
    interestRatePeriod: '/ month',
    payoutFrequency: 'Simple Monthly',
    tenureMonths: 10,
    termLabel: '10-Month Term',
    nextDueDate: '2027-01-12',
    nextDueAmount: 1200,
    dueCountdownText: '30 Days Remaining',
    dueCountdownType: 'normal',
    receivedAmount: 0,
    totalReceivable: 12000,
    progressPercent: 0,
    status: 'active',
    statusLabel: 'Active & Paying',
    ...overrides,
  };
}

describe('Financial Engine & Due Aggregator Regression Suite', () => {
  it('computes combined overdue + current + carry-forward without double plus signs (DEF-11)', () => {
    const borrower = makeBorrower({
      overdueAmount: 1200,
      overdueCount: 1,
      carryForwardAmount: 500,
      nextDueAmount: 1200,
      totalReceivable: 12000,
      receivedAmount: 700,
    });

    const combined = computeBorrowerCombinedDue(borrower);
    assert.equal(combined.currentDueAmount, 1700);
    assert.equal(combined.combinedDueNow, 2900);
    assert.equal(combined.totalDuesCount, 2);
    assert.equal(combined.isCombined, true);
    assert.equal(combined.breakdownLabel.includes('+ +'), false);
    assert.match(combined.breakdownLabel, /carried forward/);

    const paidBorrower = makeBorrower({
      status: 'paid',
      overdueAmount: 1000,
      receivedAmount: 12000,
      totalReceivable: 12000,
      outstandingBalance: 0,
    });
    const paidCombined = computeBorrowerCombinedDue(paidBorrower);
    assert.equal(paidCombined.combinedDueNow, 0);
    assert.equal(paidCombined.totalDuesCount, 0);
  });

  it('preserves 0% interest zero-yield calculations accurately (DEF-10)', () => {
    const principal = 10000;
    const rate = 0;
    const tenure = 10;
    const monthlyInterest = principal * (rate / 100);
    const totalExpected = Math.round(principal + monthlyInterest * tenure);
    const nextDue = Math.round(totalExpected / tenure);

    assert.equal(monthlyInterest, 0);
    assert.equal(totalExpected, 10000);
    assert.equal(nextDue, 1000);

    const borrower = makeBorrower({
      principalAmount: principal,
      interestRate: 0,
      tenureMonths: tenure,
      nextDueAmount: nextDue,
      totalReceivable: totalExpected,
    });
    const combined = computeBorrowerCombinedDue(borrower);
    assert.equal(combined.combinedDueNow, 1000);
  });

  it('calculates partial carry-forward and extra credit caps safely', () => {
    const half = calculatePartialCarryForward(2000, 1000, 10000);
    assert.equal(half.paidAmount, 1000);
    assert.equal(half.remainingCarryForward, 1000);
    assert.equal(half.extraCredit, 0);
    assert.equal(half.isFullSettlement, false);

    const overCap = calculatePartialCarryForward(2000, 99999, 5000);
    assert.equal(overCap.paidAmount, 5000);
    assert.equal(overCap.extraCredit, 3000);
    assert.equal(overCap.isFullSettlement, true);
  });

  it('groups pending peer receivables oldest-first and excludes already received records', () => {
    const items: PeerReceivableItem[] = [
      {
        id: 'p1',
        friendName: 'Rahul Sharma',
        amount: 1200,
        dateGiven: 'Today',
        paymentMethod: 'UPI',
        status: 'pending',
      },
      {
        id: 'p2',
        friendName: '  rahul sharma ',
        amount: 2000,
        dateGiven: '2 days ago',
        paymentMethod: 'UPI',
        status: 'pending',
      },
      {
        id: 'p3',
        friendName: 'Rahul Sharma',
        amount: 5000,
        dateGiven: 'Yesterday',
        paymentMethod: 'UPI',
        status: 'received',
      },
    ];

    const grouped = groupPeerReceivablesByFriend(items);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].duesCount, 2);
    assert.equal(grouped[0].combinedAmount, 3200);
    assert.equal(grouped[0].oldestItem.id, 'p2');
    assert.equal(grouped[0].oldestAmount, 2000);
  });
});
