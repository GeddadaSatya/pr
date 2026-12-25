'use client';

import React, { useMemo, useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import {
  computeBorrowerCombinedDue,
  groupPeerReceivablesByFriend,
  parseDaysAway,
} from '@/lib/due-aggregator';
import { CombinedSettleModal, CombinedSettleTarget } from './combined-settle-modal';

type HorizonFilter = 'today' | '48h' | 'week';

interface InstantViewSharedProps {
  isMobileSheet?: boolean;
  onCloseSheet?: () => void;
  onOpenDayLedger?: (dateKey: string) => void;
}

function InstantViewBody({
  isMobileSheet = false,
  onCloseSheet,
  onOpenDayLedger,
}: InstantViewSharedProps) {
  const {
    payables,
    borrowers,
    peerReceivables,
    expenses,
    assets,
    privacyMode,
    settlePayable,
    recordLoanRepayment,
    settlePeerReceivables,
    openModal,
    setActiveTab,
  } = useFinance();

  const [horizon, setHorizon] = useState<HorizonFilter>('week');
  const [radarOpen, setRadarOpen] = useState<boolean>(!isMobileSheet);
  const [settleTarget, setSettleTarget] = useState<CombinedSettleTarget | null>(null);

  const navigateAndClose = (tab: string) => {
    if (onCloseSheet) onCloseSheet();
    setActiveTab(tab);
  };

  // Pending payables (Money Going Out)
  const pendingPayables = useMemo(
    () => payables.filter((p) => p.status !== 'paid'),
    [payables]
  );

  // Active collections: borrowers + grouped pending peer receivables (Money Coming In)
  const collectionItems = useMemo(() => {
    const loanItems = borrowers
      .filter((b) => b.status !== 'paid')
      .map((b) => {
        const combined = computeBorrowerCombinedDue(b);
        const isUrgent =
          combined.isCombined ||
          b.status === 'grace' ||
          b.dueCountdownType === 'critical' ||
          b.statusLabel?.toLowerCase().includes('overdue') ||
          b.statusLabel?.toLowerCase().includes('grace');
        return {
          kind: 'loan' as const,
          id: b.id,
          ids: [b.id],
          name: b.name,
          initials: b.initials,
          badge: b.contractType || 'Interest Due',
          statusTag: isUrgent ? b.dueCountdownText || 'Critical <48h' : b.nextDueDate || 'Today',
          dueDateRaw: b.nextDueDate || b.dueCountdownText,
          isUrgent,
          amount: combined.combinedDueNow,
          oldestAmount: combined.oldestDueAmount,
          duesCount: combined.totalDuesCount,
          isCombined: combined.isCombined,
          breakdownLabel: combined.breakdownLabel,
          subtitle: combined.isCombined
            ? combined.breakdownLabel
            : `${b.payoutFrequency || 'Scheduled'} • Total ${
                privacyMode ? '••••••' : `₹${b.totalReceivable.toLocaleString('en-IN')}`
              }`,
          phone: b.phone,
          itemLines: undefined as Array<{ label: string; amount: number; date: string }> | undefined,
        };
      });

    const peerGroups = groupPeerReceivablesByFriend(peerReceivables);
    const peerItems = peerGroups.map((g) => ({
      kind: 'peer' as const,
      id: g.oldestItem.id,
      ids: g.items.map((it) => it.id),
      name: g.friendName,
      initials: g.initials,
      badge: g.isCombined ? `Friend Advance (${g.duesCount})` : 'Friend Advance',
      statusTag: g.oldestItem.dateGiven || 'Pending',
      dueDateRaw: g.oldestItem.dateGiven,
      isUrgent: true,
      amount: g.combinedAmount,
      oldestAmount: g.oldestAmount,
      duesCount: g.duesCount,
      isCombined: g.isCombined,
      breakdownLabel: g.breakdownLabel,
      subtitle: g.breakdownLabel,
      phone: undefined as string | undefined,
      itemLines: g.items.map((it) => ({
        label: it.note || `Via ${it.paymentMethod}`,
        amount: it.amount,
        date: it.dateGiven,
      })),
    }));

    return [...loanItems, ...peerItems];
  }, [borrowers, peerReceivables, privacyMode]);

  const toCollectTotal = useMemo(
    () => collectionItems.reduce((sum, item) => sum + item.amount, 0),
    [collectionItems]
  );

  const toPayTotal = useMemo(
    () => pendingPayables.reduce((sum, p) => sum + p.amount, 0),
    [pendingPayables]
  );

  const instantCashTotal = useMemo(() => {
    const instant = assets
      .filter((a) => a.liquidityTier === 'Instant')
      .reduce((sum, a) => sum + a.valuation, 0);
    return instant > 0
      ? instant
      : assets.reduce((sum, a) => sum + a.valuation, 0);
  }, [assets]);

  const coverageRatio =
    toPayTotal > 0 ? (instantCashTotal / toPayTotal).toFixed(1) : '∞';

  // Today's Cash Pulse from live expenses (local calendar date)
  const nowLocal = new Date();
  const todayKey = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
  const latestExpenses = useMemo(() => expenses.slice(0, 4), [expenses]);
  const todayOutflow = useMemo(() => {
    const todayRows = expenses.filter(
      (e) => e.dateKey === todayKey || e.dateTime?.toLowerCase().includes('today')
    );
    return todayRows.reduce((sum, e) => sum + e.amount, 0);
  }, [expenses, todayKey]);

  const dailyTarget = 4000;
  const targetPct = Math.min(100, Math.round((todayOutflow / dailyTarget) * 100));

  const formatMoney = (val: number) =>
    privacyMode
      ? '••••••'
      : `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  const maxDays = horizon === 'today' ? 1 : horizon === '48h' ? 3 : 7;

  const visiblePayables = useMemo(() => {
    return pendingPayables.filter((p) => {
      const days = parseDaysAway(p.fullDueDate || p.dueDate);
      if (days === null) return horizon === 'week';
      return days <= maxDays;
    });
  }, [pendingPayables, horizon, maxDays]);

  const visibleCollections = useMemo(() => {
    return collectionItems.filter((c) => {
      if (c.kind === 'peer') return true;
      const days = parseDaysAway(c.dueDateRaw || c.statusTag);
      if (days === null) return c.isUrgent || horizon === 'week';
      return days <= maxDays;
    });
  }, [collectionItems, horizon, maxDays]);

  const horizonCollectTotal = useMemo(
    () => visibleCollections.reduce((sum, item) => sum + item.amount, 0),
    [visibleCollections]
  );

  const horizonPayTotal = useMemo(
    () => visiblePayables.reduce((sum, p) => sum + p.amount, 0),
    [visiblePayables]
  );

  const horizonCovered = instantCashTotal >= horizonPayTotal;
  const horizonCoverageRatio =
    horizonPayTotal > 0 ? (instantCashTotal / horizonPayTotal).toFixed(1) : null;

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Desktop Header */}
      {!isMobileSheet && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <AppBreadcrumb
              className="mb-3"
              segments={[
                { label: 'Overview', tab: 'overview' },
                { label: 'Instant View' },
              ]}
            />
            <h1 className="text-2xl md:text-3xl font-serif font-bold text-slate-900 tracking-tight">
              Instant View
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-1.5">
              Today&apos;s Financial Pulse &amp; Urgent Actions across Dues, Installments, Cash &amp; Liquidity.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200/80 shadow-2xs self-start sm:self-auto">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '48h', label: 'Next 48h' },
                { id: 'week', label: 'This Week' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHorizon(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  horizon === opt.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top 3 KPI Summary Cards (Horizontal scroll carousel on mobile, 3-col grid on desktop) */}
      <div
        data-tour="instant-kpis"
        className={
          isMobileSheet
            ? 'flex overflow-x-auto gap-2.5 py-1 -mx-4 px-4 scroll-smooth snap-x snap-mandatory no-scrollbar'
            : 'flex overflow-x-auto gap-3 py-1 -mx-3.5 px-3.5 scroll-smooth snap-x snap-mandatory scroll-pl-3.5 scroll-pr-3.5 no-scrollbar md:mx-0 md:px-0 md:py-0 md:overflow-visible md:grid md:grid-cols-3 md:gap-4'
        }
        style={{ scrollbarWidth: 'none' }}
      >
        {/* To Collect */}
        <div
          onClick={() => navigateAndClose('lending')}
          className={`bg-white rounded-2xl border border-slate-200/80 ${
            isMobileSheet
              ? 'min-w-[180px] w-[56vw] max-w-[225px] shrink-0 snap-start p-3'
              : 'min-w-[225px] w-[70vw] max-w-[275px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none p-4 md:p-5'
          } shadow-2xs cursor-pointer hover:border-[#d4af37]/50 transition-all`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
              {isMobileSheet ? 'To Collect' : horizon === 'today' ? 'To Collect (Today)' : horizon === '48h' ? 'To Collect (48h)' : 'To Collect (Week)'}
            </span>
            <span className="w-2 h-2 rounded-full bg-slate-900 shrink-0" />
          </div>
          <div className={`${isMobileSheet ? 'text-base' : 'text-2xl'} font-serif font-bold text-slate-900 mt-1.5`}>
            {formatMoney(horizonCollectTotal)}
          </div>
          <p className="text-[10.5px] md:text-[11px] text-slate-500 mt-1 truncate">
            {visibleCollections.length} matching • {formatMoney(toCollectTotal)} total pending
          </p>
        </div>

        {/* To Pay */}
        <div
          onClick={() => navigateAndClose('payables')}
          className={`bg-white rounded-2xl border border-slate-200/80 ${
            isMobileSheet
              ? 'min-w-[180px] w-[56vw] max-w-[225px] shrink-0 snap-start p-3'
              : 'min-w-[225px] w-[70vw] max-w-[275px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none p-4 md:p-5'
          } shadow-2xs cursor-pointer hover:border-red-300 transition-all`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
              {isMobileSheet ? 'To Pay' : horizon === 'today' ? 'To Pay (Today)' : horizon === '48h' ? 'To Pay (48h)' : 'To Pay (Week)'}
            </span>
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
          </div>
          <div className={`${isMobileSheet ? 'text-base' : 'text-2xl'} font-serif font-bold text-red-600 mt-1.5`}>
            {formatMoney(horizonPayTotal)}
          </div>
          <p className="text-[10.5px] md:text-[11px] text-slate-500 mt-1 truncate">
            {visiblePayables.length} in window • {formatMoney(toPayTotal)} total bills
          </p>
        </div>

        {/* Instant Cash Available */}
        <div
          onClick={() => navigateAndClose('assets')}
          className={`bg-white rounded-2xl border border-[#d4af37]/50 ${
            isMobileSheet
              ? 'min-w-[180px] w-[56vw] max-w-[225px] shrink-0 snap-start p-3'
              : 'min-w-[225px] w-[70vw] max-w-[275px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none p-4 md:p-5'
          } shadow-2xs cursor-pointer hover:border-[#d4af37] transition-all`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
              {isMobileSheet ? 'Cash (T+0)' : 'Instant Cash (T+0)'}
            </span>
            {!isMobileSheet && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  horizonCovered
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {horizonCovered ? 'Covered' : 'Shortfall'}
              </span>
            )}
          </div>
          <div className={`${isMobileSheet ? 'text-base' : 'text-2xl'} font-serif font-bold text-slate-900 mt-1.5`}>
            {formatMoney(instantCashTotal)}
          </div>
          <p className="text-[10.5px] md:text-[11px] text-slate-500 mt-1 truncate">
            {isMobileSheet
              ? (horizonCovered ? '✓ Covered' : 'Shortfall')
              : `${horizonCoverageRatio ? `${horizonCoverageRatio}x window` : 'No dues in window'} • ${coverageRatio}x overall`}
          </p>
        </div>
      </div>

      {/* Section: Bills & Payables Due Soon */}
      <section data-tour="instant-payables" className="bg-white rounded-2xl border border-slate-200/80 p-4 md:p-5 shadow-2xs flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => navigateAndClose('payables')}
            className="font-serif text-base md:text-lg font-bold text-slate-900 hover:text-[#b48e28] transition-colors cursor-pointer text-left"
          >
            Bills &amp; Payables Due Soon
          </button>
          <span className="text-[11px] font-semibold text-slate-400">
            {visiblePayables.length} in window ({pendingPayables.length} total) • Money Going Out
          </span>
        </div>

        {visiblePayables.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500">
            {pendingPayables.length === 0
              ? 'All upcoming bills and dues are settled!'
              : `No bills due ${horizon === 'today' ? 'today' : 'within this window'} (${pendingPayables.length} scheduled later).`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visiblePayables.map((p) => (
              <div
                key={p.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {p.creditorName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        p.statusLabel === 'Due Soon' || p.urgencyBadge?.includes('3d')
                          ? 'bg-red-50 text-red-700 border border-red-200/70'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                      }`}
                    >
                      {p.dueDate}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {p.invoiceNote || p.category} • {p.disbursementRoute || 'Direct Wire'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm font-serif font-bold text-slate-900">
                    {formatMoney(p.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => settlePayable(p.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#f7d046] hover:text-slate-950 hover:border-[#d4af37] text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    Settle Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section: Collections & Interest Due Today */}
      <section data-tour="instant-collections" className="bg-white rounded-2xl border border-slate-200/80 p-4 md:p-5 shadow-2xs flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateAndClose('lending')}
              className="font-serif text-base md:text-lg font-bold text-slate-900 hover:text-[#b48e28] transition-colors cursor-pointer text-left"
            >
              Collections &amp; Interest Due Today
            </button>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
              {visibleCollections.length}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">Money Coming In</span>
        </div>

        {visibleCollections.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500">
            {collectionItems.length === 0
              ? 'No interest or advances pending collection today.'
              : `No collections due in this window (${collectionItems.length} total pending).`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleCollections.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-800 shrink-0">
                    {item.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {item.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {item.badge}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.isUrgent
                            ? 'bg-red-50 text-red-700 border border-red-200/70'
                            : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                        }`}
                      >
                        {item.statusTag}
                      </span>
                      {item.isCombined && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300/70">
                          {item.duesCount} Dues Combined
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {formatMoney(item.amount)} • {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {item.phone && (
                    <a
                      href={`tel:${item.phone}`}
                      title={`Call ${item.name}`}
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                    >
                      <span className="material-symbols-outlined text-sm">call</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateAndClose(item.kind === 'loan' ? 'lending' : 'overview')}
                    title="View details"
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">open_in_new</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSettleTarget({
                        kind: item.kind,
                        id: item.id,
                        ids: item.ids,
                        name: item.name,
                        totalAmount: item.amount,
                        oldestAmount: item.oldestAmount,
                        duesCount: item.duesCount,
                        breakdownLabel: item.breakdownLabel || item.subtitle,
                        itemLines: item.itemLines,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Mark Received
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section: Today's Cash Pulse */}
      <section data-tour="instant-pulse" className="bg-white rounded-2xl border border-slate-200/80 p-4 md:p-5 shadow-2xs flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-base md:text-lg font-bold text-slate-900">
            Today&apos;s Cash Pulse
          </h2>
          <button
            type="button"
            onClick={() => {
              if (onCloseSheet) onCloseSheet();
              openModal('expense');
            }}
            className="px-3 py-1.5 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs cursor-pointer"
          >
            + Log Expense
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <div>
            <span className="text-[11px] text-slate-500 font-medium">Expected Inflow</span>
            <div className="text-base md:text-lg font-serif font-bold text-emerald-700 mt-0.5">
              {formatMoney(toCollectTotal)}
            </div>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 font-medium">Today&apos;s Outflow</span>
            <div className="text-base md:text-lg font-serif font-bold text-slate-900 mt-0.5">
              {formatMoney(todayOutflow)}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Daily Spending Target</span>
            <span className="font-mono font-semibold text-slate-700">
              {formatMoney(todayOutflow)} / {formatMoney(dailyTarget)} used
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#d4af37] transition-all duration-300"
              style={{ width: `${targetPct}%` }}
            />
          </div>
        </div>

        {latestExpenses.length > 0 && (
          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
            {latestExpenses.map((exp) => (
              <div key={exp.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-400 shrink-0">{exp.dateTime}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold shrink-0">
                    {exp.category}
                  </span>
                  <span className="text-slate-700 font-medium truncate">{exp.title}</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 shrink-0">
                  -{formatMoney(exp.amount)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              if (onCloseSheet) onCloseSheet();
              if (onOpenDayLedger) {
                onOpenDayLedger(todayKey);
              } else {
                setActiveTab('expenses');
              }
            }}
            className="text-xs font-semibold text-[#9a761e] hover:text-slate-900 cursor-pointer"
          >
            View Full Day Ledger →
          </button>
        </div>
      </section>

      {/* Section: Upcoming 7-Day Radar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-4 md:p-5 shadow-2xs flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setRadarOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-lg text-[#b48e28]">radar</span>
            <h2 className="font-serif text-base md:text-lg font-bold text-slate-900">
              Upcoming 7-Day Radar
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
            <span>Next 7 Days Preview</span>
            <span
              className={`material-symbols-outlined text-base transition-transform ${
                radarOpen ? 'rotate-180' : ''
              }`}
            >
              expand_more
            </span>
          </span>
        </button>

        {radarOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Upcoming Loan Collections
              </div>
              {collectionItems
                .filter((c) => {
                  const days = parseDaysAway(c.dueDateRaw || c.statusTag);
                  return days === null ? c.isUrgent : days <= 7;
                })
                .slice(0, 3)
                .map((c) => (
                <div
                  key={`radar-c-${c.id}`}
                  onClick={() => navigateAndClose(c.kind === 'loan' ? 'lending' : 'overview')}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-100"
                >
                  <span className="font-medium text-slate-800 truncate">
                    {c.name} • {c.badge}
                  </span>
                  <span className="font-mono font-bold text-slate-900 shrink-0">
                    {formatMoney(c.amount)}
                  </span>
                </div>
              ))}
              {collectionItems.length === 0 && (
                <span className="text-xs text-slate-400">No upcoming collections</span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Upcoming Bills &amp; Payables
              </div>
              {pendingPayables
                .filter((p) => {
                  const days = parseDaysAway(p.fullDueDate || p.dueDate);
                  return days === null || days <= 7;
                })
                .slice(0, 3)
                .map((p) => (
                <div
                  key={`radar-p-${p.id}`}
                  onClick={() => navigateAndClose('payables')}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-100"
                >
                  <span className="font-medium text-slate-800 truncate">
                    {p.creditorName} • {p.dueDate}
                  </span>
                  <span className="font-mono font-bold text-red-600 shrink-0">
                    {formatMoney(p.amount)}
                  </span>
                </div>
              ))}
              {pendingPayables.length === 0 && (
                <span className="text-xs text-slate-400">No upcoming bills</span>
              )}
            </div>
          </div>
        )}
      </section>

      <CombinedSettleModal
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
        onConfirm={({ mode, paidAmount }) => {
          if (!settleTarget) return;
          if (settleTarget.kind === 'loan') {
            recordLoanRepayment(settleTarget.id, paidAmount, 'UPI', {
              mode,
              totalCombinedDue: settleTarget.totalAmount,
            });
          } else {
            settlePeerReceivables(settleTarget.ids || [settleTarget.id], {
              mode,
              paidAmount,
            });
          }
        }}
      />
    </div>
  );
}

export function InstantViewPage({ onOpenDayLedger }: { onOpenDayLedger?: (dateKey: string) => void }) {
  return (
    <div className="animate-fade-in">
      <InstantViewBody onOpenDayLedger={onOpenDayLedger} />
    </div>
  );
}

export function InstantViewMobileModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { privacyMode, togglePrivacyMode } = useFinance();

  if (!isOpen) return null;

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-60 bg-slate-950/50 backdrop-blur-xs flex items-end justify-center md:hidden animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative w-full max-h-[90vh] bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl flex flex-col z-10 overflow-hidden animate-in slide-in-from-bottom duration-200">
        {/* Drag Handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Sticky Sheet Header */}
        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-serif text-lg font-bold text-slate-900">Instant View</h2>
              <span className="w-2 h-2 rounded-full bg-[#f7d046]" />
            </div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              {todayStr} • Personal Tracker
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label="Toggle Privacy Mode"
              className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">
                {privacyMode ? 'visibility_off' : 'visibility'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Instant View"
              className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-8 bg-[#faf9f6]">
          <InstantViewBody isMobileSheet onCloseSheet={onClose} />
        </div>
      </div>
    </div>
  );
}
