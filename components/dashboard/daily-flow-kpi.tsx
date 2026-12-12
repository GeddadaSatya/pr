'use client';

import React, { useState, useMemo } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { formatCurrency } from '@/lib/utils';
import { groupPeerReceivablesByFriend } from '@/lib/due-aggregator';
import { CombinedSettleModal, CombinedSettleTarget } from './combined-settle-modal';

interface DailyFlowKpiProps {
  onOpenDayLedger?: () => void;
}

export function DailyFlowKpi({ onOpenDayLedger }: DailyFlowKpiProps = {}) {
  const { expenses, privacyMode, peerReceivables, settlePeerReceivables, openModal, isDemoSession } = useFinance();
  const [isPendingExpanded, setIsPendingExpanded] = useState(false);
  const [expandedFriendKey, setExpandedFriendKey] = useState<string | null>(null);
  const [settleTarget, setSettleTarget] = useState<CombinedSettleTarget | null>(null);

  // Dynamic calculations based on active expenses
  const todayExpenses = expenses.filter(
    (e) =>
      (e.dateTime || '').toLowerCase().includes('today') ||
      (e.dateTime || '').toLowerCase().includes('just now') ||
      (isDemoSession && e.dateKey === '2026-10-28')
  );
  const todayOutflow = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const yesterdayExpenses = expenses.filter((e) =>
    (e.dateTime || '').toLowerCase().includes('yesterday') ||
    (isDemoSession && e.dateKey === '2026-10-27')
  );
  const yesterdayOutflow = yesterdayExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Peer Receivables (Advances given to friends awaiting return)
  const pendingReceivables = peerReceivables.filter((r) => r.status === 'pending');
  const totalPendingReceivables = pendingReceivables.reduce((sum, r) => sum + r.amount, 0);

  // When a friend repays today, it dynamically increments today's inflow
  const settledTodayInflow = peerReceivables
    .filter((r) => r.status === 'received' && r.settledDate === 'Today')
    .reduce((sum, r) => sum + r.amount, 0);

  // Inflow baseline: only demo sessions load synthetic mock income yields; real accounts reflect actual inflows
  const isZeroData = !isDemoSession || expenses.length === 0;
  const baseTodayInflow = isDemoSession ? 5200.0 : 0;
  const todayInflow = baseTodayInflow + settledTodayInflow;
  const yesterdayInflow = isDemoSession ? 3800.0 : 0;

  // Delta calculations
  const outflowDiff = todayOutflow - yesterdayOutflow;
  const outflowPercent =
    yesterdayOutflow > 0
      ? Math.round(((todayOutflow - yesterdayOutflow) / yesterdayOutflow) * 100)
      : 0;

  const inflowDiff = todayInflow - yesterdayInflow;
  const inflowPercent =
    yesterdayInflow > 0
      ? Math.round(((todayInflow - yesterdayInflow) / yesterdayInflow) * 100)
      : 0;

  const netDaily = todayInflow - todayOutflow;

  return (
    <div data-tour="ov-cash-pulse" className="w-full flex flex-col gap-2.5" id="daily-cash-pulse-section">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span className="font-label-caps text-xs text-slate-500 uppercase tracking-wider font-semibold">
            Daily Cash Pulse (Today vs Yesterday)
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          {!isZeroData && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 hidden md:inline">
                Net 24h Velocity:
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight shadow-xs transition-colors ${
                  netDaily >= 0
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                    : 'bg-red-50 text-red-700 border border-red-200/80'
                }`}
              >
                <span className="material-symbols-outlined text-xs">
                  {netDaily >= 0 ? 'trending_up' : 'trending_down'}
                </span>
                {privacyMode
                  ? '••••••'
                  : `${netDaily >= 0 ? '+' : '-'}₹${Math.abs(netDaily).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Net ${
                      netDaily >= 0 ? 'Surplus' : 'Deficit'
                    }`}
              </span>
            </div>
          )}

          {onOpenDayLedger && !isZeroData && (
            <button
              type="button"
              onClick={onOpenDayLedger}
              className="text-xs font-semibold text-[#b48e28] hover:text-[#8c6b12] flex items-center gap-0.5 transition-colors cursor-pointer ml-auto sm:ml-1"
              title="Open Day Ledger"
            >
              <span>Day Ledger</span>
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          )}
        </div>
      </div>

      {/* 2-Card Grid: Desktop (gap-6) & Mobile (gap-3) */}
      <div className="grid grid-cols-2 gap-3 md:gap-6 w-full">
        {/* CARD 1: TODAY'S CASH INFLOW */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between gap-3 relative overflow-hidden">
          {/* Emerald Top Accent Strip */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />

          {/* Top Label & Icon */}
          <div className="flex justify-between items-start">
            <div className="flex flex-col min-w-0">
              <span className="font-label-caps text-[10px] sm:text-[11px] uppercase text-slate-500 font-bold tracking-wider truncate">
                Today&apos;s Inflow
              </span>
              <div className="flex items-baseline mt-1">
                <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight text-lg sm:text-2xl md:text-3xl">
                  {privacyMode
                    ? '••••••'
                    : `₹${Math.floor(todayInflow).toLocaleString('en-IN')}`}
                </span>
                <span className="font-label-numeric text-xs text-slate-500 font-medium">
                  {privacyMode ? '' : `.${(todayInflow % 1).toFixed(2).split('.')[1] || '00'}`}
                </span>
              </div>
            </div>

            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-base sm:text-lg">
                arrow_downward
              </span>
            </div>
          </div>

          {/* Bottom Comparison vs Yesterday */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
            {isZeroData ? (
              <span className="text-[11px] text-slate-400 font-medium">
                No inflows recorded today
              </span>
            ) : (
              <>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {inflowDiff >= 0 ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/60 text-[10px] md:text-[11px] font-bold">
                      <span className="material-symbols-outlined text-xs">trending_up</span>
                      +{privacyMode ? '•••' : `₹${inflowDiff.toLocaleString('en-IN')}`} (+{inflowPercent}%)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200/60 text-[10px] md:text-[11px] font-bold">
                      <span className="material-symbols-outlined text-xs">trending_down</span>
                      -{privacyMode ? '•••' : `₹${Math.abs(inflowDiff).toLocaleString('en-IN')}`} ({inflowPercent}%)
                    </span>
                  )}
                </div>
                <span className="text-[10px] md:text-[11px] text-slate-500 font-medium inline-flex items-center gap-1 whitespace-nowrap">
                  <span>vs yesterday:</span>
                  <span className="font-semibold text-slate-700 font-label-numeric">
                    {privacyMode ? '••••' : `₹${yesterdayInflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* CARD 2: TODAY'S CASH OUTFLOW (MATCHING INFLOW LAYOUT - NO TARGET BAR) */}
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between gap-3 relative overflow-hidden">
          {/* Red Top Accent Strip */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-red-600" />

          {/* Top Label & Icon */}
          <div className="flex justify-between items-start">
            <div className="flex flex-col min-w-0">
              <span className="font-label-caps text-[10px] sm:text-[11px] uppercase text-slate-500 font-bold tracking-wider truncate">
                Today&apos;s Outflow
              </span>
              <div className="flex items-baseline mt-1">
                <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-red-600 font-semibold tracking-tight text-lg sm:text-2xl md:text-3xl">
                  {privacyMode
                    ? '••••••'
                    : `₹${Math.floor(todayOutflow).toLocaleString('en-IN')}`}
                </span>
                <span className="font-label-numeric text-xs text-red-400 font-medium">
                  {privacyMode ? '' : `.${(todayOutflow % 1).toFixed(2).split('.')[1] || '00'}`}
                </span>
              </div>
            </div>

            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-base sm:text-lg">
                arrow_upward
              </span>
            </div>
          </div>

          {/* Bottom Comparison vs Yesterday */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
            {isZeroData ? (
              <span className="text-[11px] text-slate-400 font-medium">
                0 outflows logged today
              </span>
            ) : (
              <>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {outflowDiff < 0 ? (
                    /* Favorable: Spent less today than yesterday (Down -> trending_down in red) */
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200/60 text-[10px] md:text-[11px] font-bold">
                      <span className="material-symbols-outlined text-xs">trending_down</span>
                      -{privacyMode ? '•••' : `₹${Math.abs(outflowDiff).toLocaleString('en-IN')}`} ({outflowPercent}%)
                    </span>
                  ) : outflowDiff > 0 ? (
                    /* Higher spend today than yesterday (Up -> trending_up in green) */
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/60 text-[10px] md:text-[11px] font-bold">
                      <span className="material-symbols-outlined text-xs">trending_up</span>
                      +{privacyMode ? '•••' : `₹${outflowDiff.toLocaleString('en-IN')}`} (+{outflowPercent}%)
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] md:text-[11px] font-semibold">
                      Equal to yesterday
                    </span>
                  )}
                </div>
                <span className="text-[10px] md:text-[11px] text-slate-500 font-medium inline-flex items-center gap-1 whitespace-nowrap">
                  <span>vs yesterday:</span>
                  <span className="font-semibold text-slate-700 font-label-numeric">
                    {privacyMode ? '••••' : `₹${yesterdayOutflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* PENDING FRIEND ADVANCES (LOCATED BELOW KPI CARDS) */}
      <div className="w-full bg-[#f0fdf4]/80 hover:bg-[#f0fdf4] border border-emerald-200/90 hover:border-emerald-300 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-col gap-2.5 transition-all">
        {/* Header Strip with Total Pending & Action Buttons */}
        <div
          onClick={() => {
            if (pendingReceivables.length > 0) {
              setIsPendingExpanded(!isPendingExpanded);
            }
          }}
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            pendingReceivables.length > 0 ? 'cursor-pointer select-none group/banner' : ''
          }`}
          title={pendingReceivables.length > 0 ? (isPendingExpanded ? 'Click to collapse advances' : 'Click to view all advances') : undefined}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (pendingReceivables.length > 0) {
                setIsPendingExpanded(!isPendingExpanded);
              }
            }
          }}
        >
          {/* Status Label & Amount */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover/banner:bg-emerald-200 transition-colors">
              <span className="material-symbols-outlined text-sm">schedule</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800 group-hover/banner:text-emerald-950 transition-colors">
                {pendingReceivables.length > 0
                  ? `Peer Receivables (${pendingReceivables.length})`
                  : 'Peer Receivables'}
              </span>
              {pendingReceivables.length > 0 && (
                <>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-600 font-medium">To get back:</span>
                  <span className="text-xs font-bold font-serif text-emerald-800 group-hover/banner:text-emerald-900 transition-colors">
                    {privacyMode
                      ? '••••••'
                      : `₹${totalPendingReceivables.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Action Buttons: On desktop they sit on top on the right; on mobile they are full width / side-by-side */}
          <div
            className="flex items-center justify-between sm:justify-end gap-2 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Quick "+ Log Recoverable" Button */}
            <button
              data-tour="ov-log-recoverable"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openModal('receive');
              }}
              className="h-8 px-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
              title="Record money given to a friend awaiting return"
            >
              <span className="material-symbols-outlined text-sm text-emerald-600">handshake</span>
              <span>+ Log Recoverable</span>
            </button>

            {/* Collapse / Expand Toggle: By default COLLAPSED */}
            {pendingReceivables.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPendingExpanded(!isPendingExpanded);
                }}
                className="h-8 text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1 px-3 rounded-xl bg-white border border-slate-200 shadow-2xs cursor-pointer transition-colors"
              >
                <span>{isPendingExpanded ? 'Collapse' : `View All (${pendingReceivables.length})`}</span>
                <span
                  className="material-symbols-outlined text-sm transition-transform duration-200"
                  style={{ transform: isPendingExpanded ? 'rotate(180deg)' : 'none' }}
                >
                  expand_more
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Detailed Advances List (Grouped by Friend so overdue + current dues show combined) */}
        {isPendingExpanded && pendingReceivables.length > 0 && (
          <div
            className="flex flex-col divide-y divide-emerald-100/80 pt-2 border-t border-emerald-100/80 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {groupPeerReceivablesByFriend(pendingReceivables).map((group) => {
              const isFriendExpanded = expandedFriendKey === group.friendKey;
              return (
                <div key={group.friendKey} className="py-2.5 first:pt-1 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs text-slate-900">{group.friendName}</span>
                          <span className="text-[11px] text-slate-400">•</span>
                          <span className="font-bold text-xs font-serif text-slate-900">
                            {privacyMode
                              ? '••••'
                              : `₹${group.combinedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                          </span>
                          {group.isCombined && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFriendKey(isFriendExpanded ? null : group.friendKey)
                              }
                              className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold cursor-pointer hover:bg-amber-200"
                            >
                              {group.duesCount} Dues Combined {isFriendExpanded ? '▲' : '▼'}
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 truncate">
                          {group.breakdownLabel}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSettleTarget({
                          kind: 'peer',
                          id: group.oldestItem.id,
                          ids: group.items.map((it) => it.id),
                          name: group.friendName,
                          totalAmount: group.combinedAmount,
                          oldestAmount: group.oldestAmount,
                          duesCount: group.duesCount,
                          breakdownLabel: group.breakdownLabel,
                          itemLines: group.items.map((it) => ({
                            label: it.note || `Via ${it.paymentMethod}`,
                            amount: it.amount,
                            date: it.dateGiven,
                          })),
                        });
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-all shrink-0 cursor-pointer"
                      title={`Mark ₹${group.combinedAmount} from ${group.friendName} as received`}
                    >
                      <span className="material-symbols-outlined text-sm">check</span>
                      <span>Received</span>
                    </button>
                  </div>

                  {group.isCombined && isFriendExpanded && (
                    <div className="ml-4 pl-3 border-l-2 border-emerald-200 space-y-1.5">
                      {group.items.map((sub) => (
                        <div key={sub.id} className="flex items-center justify-between text-[11px] text-slate-600">
                          <span className="truncate pr-2">
                            {sub.dateGiven} • {sub.note || sub.paymentMethod}
                          </span>
                          <span className="font-semibold text-slate-900 shrink-0">
                            {privacyMode ? '••••' : `₹${sub.amount.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CombinedSettleModal
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
        onConfirm={({ mode, paidAmount }) => {
          if (!settleTarget) return;
          settlePeerReceivables(settleTarget.ids || [settleTarget.id], {
            mode,
            paidAmount,
          });
        }}
      />
    </div>
  );
}
