'use client';

import React, { useState } from 'react';
import { calculatePartialCarryForward } from '@/lib/due-aggregator';

export interface CombinedSettleTarget {
  kind: 'loan' | 'peer';
  id: string;
  advanceId?: string;
  ids?: string[];
  name: string;
  totalAmount: number;
  maxAmount?: number;
  oldestAmount: number;
  duesCount: number;
  breakdownLabel: string;
  itemLines?: Array<{ label: string; amount: number; date: string }>;
}

interface CombinedSettleModalProps {
  target: CombinedSettleTarget | null;
  onClose: () => void;
  onConfirm: (result: {
    mode: 'all' | 'oldest' | 'partial';
    paidAmount: number;
    remainingCarryForward: number;
  }) => void;
}

export function CombinedSettleModal({ target, onClose, onConfirm }: CombinedSettleModalProps) {
  if (!target) return null;
  return (
    <CombinedSettleModalBody
      key={`${target.kind}-${target.id}-${target.advanceId || ''}-${target.totalAmount}`}
      target={target}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function CombinedSettleModalBody({
  target,
  onClose,
  onConfirm,
}: {
  target: CombinedSettleTarget;
  onClose: () => void;
  onConfirm: CombinedSettleModalProps['onConfirm'];
}) {
  const [selectedMode, setSelectedMode] = useState<'all' | 'oldest' | 'partial'>('all');
  const [customAmount, setCustomAmount] = useState<string>(() =>
    String(Math.round(target.totalAmount / 2))
  );

  const parsedCustom = Math.max(0, Number(customAmount) || 0);
  const maxAllowed = target.maxAmount !== undefined ? Math.max(target.totalAmount, target.maxAmount) : undefined;
  const partialCalc = calculatePartialCarryForward(target.totalAmount, parsedCustom, maxAllowed);
  const halfAmount = Math.round(target.totalAmount / 2);

  const handleConfirm = () => {
    if (selectedMode === 'all') {
      onConfirm({
        mode: 'all',
        paidAmount: target.totalAmount,
        remainingCarryForward: 0,
      });
    } else if (selectedMode === 'oldest') {
      onConfirm({
        mode: 'oldest',
        paidAmount: target.oldestAmount,
        remainingCarryForward: Math.max(0, target.totalAmount - target.oldestAmount),
      });
    } else {
      if (partialCalc.paidAmount <= 0) return;
      onConfirm({
        mode: 'partial',
        paidAmount: partialCalc.paidAmount,
        remainingCarryForward: partialCalc.remainingCarryForward,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700/80 shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 mb-1.5">
              {target.duesCount > 1 ? `${target.duesCount} Dues Combined` : 'Settlement Options'}
            </span>
            <h3 className="text-lg font-serif font-bold text-slate-900 dark:text-white">
              Mark Received: {target.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {target.breakdownLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {target.itemLines && target.itemLines.length > 1 && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3 space-y-1.5 max-h-32 overflow-y-auto">
            {target.itemLines.map((line, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 truncate pr-2">
                  {line.date} • {line.label}
                </span>
                <span className="font-bold text-slate-900 dark:text-white shrink-0">
                  ₹{line.amount.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          {/* Option 1: Settle All Combined */}
          <button
            type="button"
            onClick={() => setSelectedMode('all')}
            className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
              selectedMode === 'all'
                ? 'border-[#d4af37] bg-[#fdf8ea] dark:bg-[#d4af37]/10 ring-1 ring-[#d4af37]'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {target.duesCount > 1 ? 'Settle All Combined Dues' : 'Settle Full Due'}
              </span>
              <span className="text-sm font-serif font-bold text-emerald-700 dark:text-emerald-400">
                ₹{target.totalAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Clears all overdue and current pending dues for {target.name}.
            </p>
          </button>

          {/* Option 2: Settle Oldest Due Only */}
          {target.duesCount > 1 && (
            <button
              type="button"
              onClick={() => setSelectedMode('oldest')}
              className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                selectedMode === 'oldest'
                  ? 'border-[#d4af37] bg-[#fdf8ea] dark:bg-[#d4af37]/10 ring-1 ring-[#d4af37]'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Settle Oldest Due Only
                </span>
                <span className="text-sm font-serif font-bold text-slate-900 dark:text-white">
                  ₹{target.oldestAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Marks only the earliest due as paid and keeps ₹
                {Math.max(0, target.totalAmount - target.oldestAmount).toLocaleString('en-IN')} pending.
              </p>
            </button>
          )}

          {/* Option 3: Partial or Extra Payment -> Carry Forward / Deduct from Next Due */}
          <div
            onClick={() => setSelectedMode('partial')}
            className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
              selectedMode === 'partial'
                ? 'border-[#d4af37] bg-[#fdf8ea] dark:bg-[#d4af37]/10 ring-1 ring-[#d4af37]'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Partial / Extra Payment
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedMode('partial');
                  setCustomAmount(String(halfAmount));
                }}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-900 text-white dark:bg-slate-700 hover:opacity-90 cursor-pointer"
              >
                Pay Half (₹{halfAmount.toLocaleString('en-IN')})
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Unpaid balance adds to next due; extra payment deducts from next due.
            </p>

            {selectedMode === 'partial' && (
              <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={maxAllowed}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full h-9 pl-7 pr-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                    placeholder="Enter amount paid"
                  />
                </div>
                <div
                  className={`flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg font-semibold ${
                    partialCalc.extraCredit > 0
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <span>Paid now: ₹{partialCalc.paidAmount.toLocaleString('en-IN')}</span>
                  <span>
                    {partialCalc.extraCredit > 0
                      ? `Extra deducted from next due: -₹${partialCalc.extraCredit.toLocaleString('en-IN')}`
                      : `Carry to next due: +₹${Math.max(0, partialCalc.remainingCarryForward).toLocaleString('en-IN')}`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedMode === 'partial' && partialCalc.paidAmount <= 0}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-[#d4af37] text-white dark:text-slate-950 text-xs font-bold hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            Confirm &amp; Record
          </button>
        </div>
      </div>
    </div>
  );
}
