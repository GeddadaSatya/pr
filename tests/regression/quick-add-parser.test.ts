import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAddExpense } from '@/lib/quick-add-parser';
import { maskSensitiveAmounts } from '@/lib/privacy-mask';

describe('Quick Add Expense Parser Regression Suite (DEF-36)', () => {
  it('rejects missing or zero amounts without silently defaulting to 420', () => {
    const noAmount = parseQuickAddExpense('coffee only', 'Dining');
    assert.equal(noAmount.ok, false);
    if (!noAmount.ok) {
      assert.match(noAmount.error, /valid positive amount/i);
    }

    const zeroAmount = parseQuickAddExpense('₹0 tea', 'Dining');
    assert.equal(zeroAmount.ok, false);
  });

  it('rejects explicit negative amounts instead of stripping the minus sign', () => {
    const negPlain = parseQuickAddExpense('-500 refund', 'Dining');
    assert.equal(negPlain.ok, false);
    if (!negPlain.ok) {
      assert.match(negPlain.error, /negative/i);
    }

    const negCurrency = parseQuickAddExpense('₹-250 reversal', 'Dining');
    assert.equal(negCurrency.ok, false);
  });

  it('parses comma decimals and Unicode/Telugu titles accurately', () => {
    const commaDec = parseQuickAddExpense('₹1,250.75 lunch comma test', 'Dining');
    assert.equal(commaDec.ok, true);
    if (commaDec.ok) {
      assert.equal(commaDec.amount, 1250.75);
      assert.equal(commaDec.title, 'Lunch comma test');
      assert.equal(commaDec.category, 'Dining');
    }

    const telugu = parseQuickAddExpense('ఖర్చు ₹250 tea', 'Dining');
    assert.equal(telugu.ok, true);
    if (telugu.ok) {
      assert.equal(telugu.amount, 250);
      assert.equal(telugu.title, 'ఖర్చు tea');
    }
  });

  it('masks rupee figures in notification copy only when privacyMode is enabled (DEF-31)', () => {
    const msg = 'Pending payable of ₹3,200.00 for Sterling & Cross (Rs. 150.50 fee)';
    assert.equal(maskSensitiveAmounts(msg, false), msg);
    const masked = maskSensitiveAmounts(msg, true);
    assert.equal(masked.includes('3,200'), false);
    assert.equal(masked.includes('150.50'), false);
    assert.match(masked, /₹••••••/);
  });
});
