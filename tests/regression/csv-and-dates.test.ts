import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsvContent, sanitizeCsvCell } from '@/lib/csv-export';
import { parseDaysAway } from '@/lib/due-aggregator';
import { formatDateKeyHeading, getOffsetLocalIsoDate, toLocalIsoDate } from '@/lib/date-utils';

describe('CSV Export Safety & Local Date Normalization Suite', () => {
  it('preserves hash signs (#), quotes, commas, INR, and Telugu script without truncation (DEF-06)', () => {
    const headers = ['Title', 'Note', 'Category', 'Amount'];
    const rows = [
      ['Invoice #9802 — Cloud', 'Line "A", #Coffee\nNext line', 'తెలుగు నోట్ ₹1,250', 1250.5],
    ];
    const csv = buildCsvContent(headers, rows);

    assert.equal(csv.startsWith('\uFEFF'), true);
    assert.equal(csv.includes('Invoice #9802 — Cloud'), true);
    assert.equal(csv.includes('"Line ""A"", #Coffee\nNext line"'), true);
    assert.equal(csv.includes('తెలుగు నోట్ ₹1,250'), true);
    assert.equal(csv.endsWith(',1250.5'), true);
  });

  it('neutralizes spreadsheet formula injection in untrusted text while keeping numeric values untouched', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), `"'=SUM(A1:A5)"`);
    assert.equal(sanitizeCsvCell('+cmd|"/C calc"!A0'), `"'${'+cmd|""/C calc""!A0'}"`);
    assert.equal(sanitizeCsvCell('-2+3'), `"'${'-2+3'}"`);
    assert.equal(sanitizeCsvCell('@HYPERLINK("http://evil")'), `"'@HYPERLINK(""http://evil"")"`);
    assert.equal(sanitizeCsvCell(-125.5), '-125.5');
    assert.equal(sanitizeCsvCell(3000), '3000');
  });

  it('parses relative yesterday/ago/overdue strings negatively rather than clamping to 0 (DEF-12)', () => {
    const fixedNow = new Date(2026, 11, 12, 12, 0, 0);
    assert.equal(parseDaysAway('Today', fixedNow), 0);
    assert.equal(parseDaysAway('Tomorrow', fixedNow), 1);
    assert.equal(parseDaysAway('Yesterday', fixedNow), -1);
    assert.equal(parseDaysAway('2 days ago', fixedNow), -2);
    assert.equal(parseDaysAway('Overdue bill', fixedNow), -1);
    assert.equal(parseDaysAway('2026-12-15', fixedNow), 3);
    assert.equal(parseDaysAway('2026-12-10', fixedNow), -2);
    assert.equal(parseDaysAway(undefined, '2026-12-13', fixedNow), 1);
  });

  it('formats local ISO dates cleanly without UTC backward shift', () => {
    const lateNightLocal = new Date(2026, 11, 12, 0, 15, 0); // 00:15 AM local -> previous day in UTC if IST
    assert.equal(toLocalIsoDate(lateNightLocal), '2026-12-12');
    assert.equal(getOffsetLocalIsoDate(-1, lateNightLocal), '2026-12-11');
    const heading = formatDateKeyHeading(toLocalIsoDate());
    assert.equal(heading.label.startsWith('Today, '), true);
  });
});
