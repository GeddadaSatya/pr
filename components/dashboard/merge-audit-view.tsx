'use client';

import React, { useMemo, useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import { AmountDisplay } from '@/components/ui/amount-display';
import { BorrowerLoan } from './loans-interest-view';

interface MergeAuditViewProps {
  borrower: BorrowerLoan;
  onBackToDossier: () => void;
  onBackToLoans?: () => void;
}

export function MergeAuditView({ borrower, onBackToDossier, onBackToLoans }: MergeAuditViewProps) {
  const { mergeAuditLogs, unmergeBorrower, privacyMode, setActiveTab } = useFinance();
  const [filterAction, setFilterAction] = useState<'all' | 'MERGE' | 'UNMERGE'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return mergeAuditLogs.filter((log) => {
      const matchesAction = filterAction === 'all' || log.action === filterAction;
      const matchesSearch =
        !q ||
        log.primaryName.toLowerCase().includes(q) ||
        log.secondaryName.toLowerCase().includes(q) ||
        log.advanceCodes.some((c) => c.toLowerCase().includes(q));
      return matchesAction && matchesSearch;
    });
  }, [mergeAuditLogs, filterAction, searchQuery]);

  const totalMerges = mergeAuditLogs.filter((l) => l.action === 'MERGE').length;
  const totalUnmerges = mergeAuditLogs.filter((l) => l.action === 'UNMERGE').length;
  const activeMerges = mergeAuditLogs.filter((l) => l.action === 'MERGE' && l.isActiveMerge).length;

  return (
    <div className="flex flex-col w-full space-y-6 font-sans text-slate-800 antialiased animate-fadeIn pb-12">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 bg-[#0f172a] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-[#d4af37]/40 animate-slideDown">
          <span className="material-symbols-outlined text-sm text-[#d4af37]">check_circle</span>
          <span>{toastMsg}</span>
        </div>
      )}

      <AppBreadcrumb
        segments={[
          {
            label: 'Overview',
            onClick: () => {
              if (onBackToLoans) onBackToLoans();
              else onBackToDossier();
              setActiveTab('overview');
            },
          },
          {
            label: 'Loans & Interest Ledger',
            onClick: () => {
              if (onBackToLoans) onBackToLoans();
              else onBackToDossier();
              setActiveTab('lending');
            },
          },
          {
            label: 'Borrower Dossier',
            onClick: onBackToDossier,
            badge: borrower.borrowerId || (borrower.id ? `PD-${borrower.id.slice(0, 5)}` : 'PD-90803'),
          },
          { label: 'Merge Audit Trail' },
        ]}
      />

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl text-slate-900 tracking-tight font-semibold">
            People Merge &amp; Unmerge Audit Trail
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Immutable history of merged borrower records, moved advances, balance snapshots, and unmerge reversals.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToDossier}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to {borrower.name}</span>
        </button>
      </section>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Merges</span>
          <p className="text-2xl font-serif font-bold text-slate-900 mt-1">{totalMerges}</p>
        </div>
        <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Active Merged People</span>
          <p className="text-2xl font-serif font-bold text-amber-800 mt-1">{activeMerges}</p>
        </div>
        <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Unmerges</span>
          <p className="text-2xl font-serif font-bold text-slate-900 mt-1">{totalUnmerges}</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-[18px]">search</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by person name or ADV code..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 text-slate-900 text-xs rounded-xl border border-slate-200 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#d4af37]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'MERGE', 'UNMERGE'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterAction(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                filterAction === tab
                  ? 'bg-[#0f172a] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab === 'all' ? 'All Events' : tab === 'MERGE' ? 'Merged' : 'Unmerged'}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No merge or unmerge events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#fcf9f2] text-slate-700 border-b border-[#e8dcb8] text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Primary Person</th>
                  <th className="py-3 px-4">Merged / Restored Person</th>
                  <th className="py-3 px-4">Advances Moved</th>
                  <th className="py-3 px-4">Balance (Before → After)</th>
                  <th className="py-3 px-4 text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          log.action === 'MERGE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {log.action === 'MERGE' ? 'MERGED' : 'UNMERGED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{log.primaryName}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{log.secondaryName}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {log.advanceCodes.join(', ') || '1 Advance'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <AmountDisplay amount={log.beforeBalance} privacyMode={privacyMode} size="xs" />
                        <span className="text-slate-400">→</span>
                        <AmountDisplay amount={log.afterBalance} privacyMode={privacyMode} size="xs" color="text-emerald-700" />
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {log.action === 'MERGE' && log.isActiveMerge ? (
                        <button
                          type="button"
                          onClick={() => {
                            unmergeBorrower(log.primaryBorrowerId, log.secondaryBorrowerId);
                            showToast(`Unmerged ${log.secondaryName} back into a separate borrower.`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer transition"
                        >
                          Unmerge
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-medium">
                          {log.action === 'MERGE' ? 'Reversed' : 'Completed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
