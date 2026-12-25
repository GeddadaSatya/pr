'use client';

import React, { useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { PayableItem } from '@/lib/types';
import { AmountDisplay } from '@/components/ui/amount-display';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import { EditPayableModal } from '@/components/modals/edit-entry-modal';
import { downloadCsvFile } from '@/lib/csv-export';
import { parseDaysAway } from '@/lib/due-aggregator';
import { toLocalIsoDate } from '@/lib/date-utils';
import {
  DateFilterDropdown,
  DateFilterValue,
  matchesDateFilter,
} from '@/components/ui/date-filter-dropdown';

export function PayablesDuesView() {
  const { payables, settlePayable, deletePayable, privacyMode, openModal } = useFinance();
  const [activeLedgerTab, setActiveLedgerTab] = useState<'all' | 'paid'>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ type: 'all' });
  const [pageSize, setPageSize] = useState('10');
  const [settleModalItem, setSettleModalItem] = useState<PayableItem | null>(null);
  const [editingPayable, setEditingPayable] = useState<PayableItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Settle action handler
  const handleSettle = (item: PayableItem) => {
    settlePayable(item.id);
    setSettleModalItem(null);
    showToast(`Successfully settled ₹${item.amount.toLocaleString('en-IN')} to ${item.creditorName}`);
  };

  const pendingPayables = payables.filter((p) => p.status === 'pending' && matchesDateFilter(p.dueDate || p.fullDueDate, dateFilter));
  const settledPayables = payables.filter((p) => p.status === 'paid' && matchesDateFilter(p.settledAt || p.dueDate, dateFilter));
  const displayedPayables = activeLedgerTab === 'all' ? pendingPayables : settledPayables;

  const totalOutstanding = pendingPayables.reduce((sum, p) => sum + p.amount, 0);
  const dueWithin7Days = pendingPayables
    .filter((p) => {
      const days = parseDaysAway(p.fullDueDate || p.dueDate);
      if (days !== null) return days <= 7;
      return Boolean(p.urgencyBadge?.includes('3d') || p.statusLabel === 'Due Soon');
    })
    .reduce((sum, p) => sum + p.amount, 0);
  const autoScheduledAch = pendingPayables
    .filter((p) => p.urgencyBadge?.includes('ACH') || p.statusLabel === 'Scheduled ACH')
    .reduce((sum, p) => sum + p.amount, 0);


  const handleExportCSV = () => {
    const headers = ['Vendor / Beneficiary', 'Category', 'Due Date', 'Disbursement Route', 'Status', 'Amount'];
    const rows = displayedPayables.map((p) => [
      p.creditorName,
      p.category || 'Vendor',
      p.fullDueDate || p.dueDate,
      p.disbursementRoute || 'Direct Wire',
      p.statusLabel || p.status,
      p.amount,
    ]);
    downloadCsvFile(`payables_ledger_${toLocalIsoDate()}.csv`, headers, rows);
  };

  const getVendorIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('marcus') || n.includes('vance') || n.includes('hardware')) return 'store';
    if (n.includes('elena') || n.includes('rostova') || n.includes('syndicate')) return 'account_balance';
    if (n.includes('sterling') || n.includes('law') || n.includes('cross')) return 'gavel';
    return 'receipt_long';
  };

  const getCategoryPill = (category?: string) => {
    const c = (category || '').toLowerCase();
    if (c.includes('equipment') || c.includes('capital')) {
      return 'bg-sky-50 text-sky-900 border border-sky-200/60';
    }
    if (c.includes('tranche') || c.includes('syndication')) {
      return 'bg-indigo-50 text-indigo-900 border border-indigo-200/60';
    }
    if (c.includes('legal') || c.includes('retainer') || c.includes('trust')) {
      return 'bg-slate-100 text-slate-700 border border-slate-200/80';
    }
    return 'bg-slate-100 text-slate-700 border border-slate-200';
  };

  return (
    <div className="flex flex-col w-full gap-5 md:gap-6 animate-fade-in" id="payables-dues-container">
      {/* Top Header Row with Export and Add Bill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <AppBreadcrumb
            className="mb-3"
            segments={[
              { label: 'Overview', tab: 'overview' },
              { label: 'Payables & Dues' },
            ]}
          />
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-slate-900 tracking-tight">
            Payables &amp; Dues
          </h1>
          <p className="text-xs md:text-sm text-slate-500 mt-1.5">
            Track pending invoices, upcoming vendor liabilities, and recurring commitments.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Export Ledger Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-slate-500">file_download</span>
            <span>Export Ledger</span>
          </button>

          {/* Add Bill Standardized Gold Button */}
          <button
            data-tour="pay-add-btn"
            type="button"
            onClick={() => openModal('due')}
            className="h-10 px-4 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-xs hover:shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">add</span>
            <span>Add Bill</span>
          </button>
        </div>
      </div>

      {/* 3 Top KPI Cards (Horizontal scroll carousel on mobile, 3-col grid on desktop) */}
      <div
        className="flex overflow-x-auto gap-3 py-1 -mx-3.5 px-3.5 scroll-smooth snap-x snap-mandatory scroll-pl-3.5 scroll-pr-3.5 no-scrollbar md:mx-0 md:px-0 md:py-0 md:overflow-visible md:grid md:grid-cols-3 md:gap-5 w-full"
        style={{ scrollbarWidth: 'none' }}
      >
        {/* Card 1: TOTAL OUTSTANDING PAYABLES */}
        <div className="min-w-[240px] w-[74vw] max-w-[290px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between min-h-[135px] md:min-h-[145px]">
          <div className="flex items-start justify-between">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              TOTAL OUTSTANDING PAYABLES
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef9e7] text-[#b48e28] border border-[#d4af37]/40">
              {pendingPayables.length} Bills Active
            </span>
          </div>
          <div className="my-1.5">
            <div className="flex items-baseline">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(totalOutstanding).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : `.${(totalOutstanding % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block shrink-0" />
            <span>Total committed liquidity due in next 30 days</span>
          </div>
        </div>

        {/* Card 2: DUE WITHIN 7 DAYS */}
        <div className="min-w-[240px] w-[74vw] max-w-[290px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between min-h-[135px] md:min-h-[145px]">
          <div className="flex items-start justify-between">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              DUE WITHIN 7 DAYS
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200/60">
              Action Required
            </span>
          </div>
          <div className="my-1.5">
            <div className="flex items-baseline">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-red-600 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(dueWithin7Days).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-red-400 font-medium">
                {privacyMode ? '' : `.${(dueWithin7Days % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
          </div>
          {pendingPayables.length > 0 ? (
            <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs text-red-700 font-medium">
              <span className="material-symbols-outlined text-sm text-red-500 shrink-0">schedule</span>
              <span className="truncate">{pendingPayables[0].creditorName} ({pendingPayables[0].dueDate}) requires settlement</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs text-emerald-700 font-medium">
              <span className="material-symbols-outlined text-sm text-emerald-500 shrink-0">check_circle</span>
              <span className="truncate">All dues cleared</span>
            </div>
          )}
        </div>

        {/* Card 3: AUTO-SCHEDULED ACH */}
        <div className="min-w-[240px] w-[74vw] max-w-[290px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between min-h-[135px] md:min-h-[145px]">
          <div className="flex items-start justify-between">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              AUTO-SCHEDULED ACH
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/60">
              Automated
            </span>
          </div>
          <div className="my-1.5">
            <div className="flex items-baseline">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(autoScheduledAch).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : `.${(autoScheduledAch % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
          </div>
          {pendingPayables.some((p) => p.urgencyBadge?.includes('ACH') || p.statusLabel === 'Scheduled ACH') ? (
            <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs text-emerald-800 font-medium">
              <span className="material-symbols-outlined text-sm text-emerald-600 shrink-0">check_circle</span>
              <span className="truncate">
                {pendingPayables.find((p) => p.urgencyBadge?.includes('ACH') || p.statusLabel === 'Scheduled ACH')?.creditorName} syndicate release on{' '}
                {pendingPayables.find((p) => p.urgencyBadge?.includes('ACH') || p.statusLabel === 'Scheduled ACH')?.dueDate}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
              <span className="material-symbols-outlined text-sm text-slate-400 shrink-0">check_circle</span>
              <span className="truncate">No recurring ACH debits scheduled</span>
            </div>
          )}
        </div>
      </div>

      {/* Card 1: Bills to Pay Soon */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 md:p-6 flex flex-col gap-4">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200/60 flex items-center justify-center text-red-600 shrink-0">
              <span className="material-symbols-outlined text-xl">flag</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-red-600 tracking-wider block">
                UPCOMING PAYMENTS
              </span>
              <h2 className="font-serif text-lg md:text-xl font-bold text-slate-900">
                Bills to Pay Soon
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Universal Date Filter Dropdown with 7 Presets, Single Date, & Date Range */}
            <DateFilterDropdown value={dateFilter} onChange={setDateFilter} />

            {/* Add Bill Standardized Gold Button */}
            <button
              type="button"
              onClick={() => openModal('due')}
              className="h-9 px-3.5 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">add</span>
              <span>Add Bill</span>
            </button>
          </div>
        </div>

        {/* List of Bills to Pay Soon */}
        <div className="flex flex-col gap-3">
          {pendingPayables.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No upcoming bills to pay. All liabilities are settled!
            </div>
          ) : (
            pendingPayables.map((item) => {
              const isUrgent = item.dueDate.includes('Oct 28') || item.urgencyBadge?.includes('3d') || item.statusLabel === 'Due Soon';
              const isAch = item.urgencyBadge?.includes('ACH') || item.statusLabel === 'Scheduled ACH';
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-red-50/80 border border-red-100 flex items-center justify-center text-red-600 shrink-0">
                      <span className="material-symbols-outlined text-lg">{getVendorIcon(item.creditorName)}</span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {item.creditorName}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        {item.invoiceNote}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end">
                    <AmountDisplay amount={item.amount} privacyMode={privacyMode} size="sm" />
                    {isUrgent ? (
                      <span className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-0.5">
                        <span className="material-symbols-outlined text-xs">schedule</span>
                        <span>{item.dueDate} (Due in 3d)</span>
                      </span>
                    ) : isAch ? (
                      <span className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {item.dueDate} (Scheduled ACH)
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {item.dueDate}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Card Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
          <span className="text-slate-500 italic">Pay on time to keep debt clear</span>
          {pendingPayables.length > 0 ? (
            <button
              type="button"
              onClick={() => setSettleModalItem(pendingPayables[0])}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              Record Payout ({pendingPayables[0].creditorName.split(' ')[0]})
            </button>
          ) : null}
        </div>
      </div>

      {/* Card 2: Accounts Payable Master Ledger */}
      <div data-tour="pay-list" className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 md:p-6 flex flex-col gap-4">
        {/* Header row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-serif text-lg md:text-xl font-bold text-slate-900">
              Accounts Payable Master Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete record of current liabilities, contracts, and scheduled disbursements
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            {/* Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveLedgerTab('all')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  activeLedgerTab === 'all'
                    ? 'bg-slate-900 text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Payables
              </button>
              <button
                type="button"
                onClick={() => setActiveLedgerTab('paid')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  activeLedgerTab === 'paid'
                    ? 'bg-slate-900 text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paid History
              </button>
            </div>

            {/* Date Filter */}
            <DateFilterDropdown value={dateFilter} onChange={setDateFilter} size="sm" />
          </div>
        </div>

        {/* Master Ledger Table */}
        <div className="rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-fixed min-w-[880px]">
              <colgroup>
                <col className="w-[19%]" />
                <col className="w-[19%]" />
                <col className="w-[13%]" />
                <col className="w-[13%]" />
                <col className="w-[13%]" />
                <col className="w-[10%]" />
                <col className="w-[13%]" />
              </colgroup>
              <thead>
                <tr className="text-slate-400 text-[11px] uppercase tracking-wider bg-slate-50 border-b border-slate-200/80 font-bold">
                  <th className="py-2.5 px-4 text-left">VENDOR / BENEFICIARY</th>
                  <th className="py-2.5 px-4 text-center">CATEGORY</th>
                  <th className="py-2.5 px-4 text-left">DUE DATE</th>
                  <th className="py-2.5 px-4 text-left">DISBURSEMENT ROUTE</th>
                  <th className="py-2.5 px-4 text-center">STATUS</th>
                  <th className="py-2.5 px-4 text-right">AMOUNT</th>
                  <th className="py-2.5 px-4 text-center">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {displayedPayables.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                      {activeLedgerTab === 'all'
                        ? 'No active payables found.'
                        : 'No settled history records yet.'}
                    </td>
                  </tr>
                ) : (
                  displayedPayables.map((item) => {
                    const isUrgent = item.dueDate.includes('Oct 28') || item.urgencyBadge?.includes('3d') || item.statusLabel === 'Due Soon';
                    const isPreAuth = item.dueDateUrgency?.includes('Pre-authorized') || item.statusLabel === 'Scheduled ACH';
                    const isPaid = item.status === 'paid';

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Vendor / Beneficiary */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs md:text-sm text-slate-900 truncate">
                              {item.creditorName}
                            </span>
                            <span className="text-[11px] text-slate-400 truncate">
                              {item.beneficiarySub || item.invoiceNote}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center text-center px-3 h-6.5 rounded-full text-[11px] font-semibold whitespace-nowrap max-w-full shadow-2xs ${getCategoryPill(
                              item.category
                            )}`}
                          >
                            {item.category || 'Vendor Capital'}
                          </span>
                        </td>

                        {/* Due Date */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className={`text-xs font-semibold ${isUrgent ? 'text-red-600' : 'text-slate-800'}`}>
                              {item.fullDueDate || item.dueDate}
                            </span>
                            <span
                              className={`text-[10px] font-medium ${
                                isUrgent
                                  ? 'text-red-500 font-semibold'
                                  : isPreAuth
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }`}
                            >
                              {item.dueDateUrgency ||
                                (() => {
                                  if (!isUrgent) return 'Regular Cycle';
                                  const d = parseDaysAway(item.fullDueDate || item.dueDate);
                                  if (d !== null) {
                                    if (d < 0) return 'Overdue';
                                    if (d === 0) return 'Due Today';
                                    if (d === 1) return 'Urgent (Tomorrow)';
                                    return `Urgent (in ${d} days)`;
                                  }
                                  return 'Urgent';
                                })()}
                            </span>
                          </div>
                        </td>

                        {/* Disbursement Route */}
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-600 truncate">
                          {item.disbursementRoute || 'Direct Wire (HDFC)'}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-[112px] h-7 rounded-lg text-xs font-bold whitespace-nowrap shadow-2xs border ${
                              isPaid
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                                : isUrgent
                                ? 'bg-red-50 text-red-700 border-red-200/80'
                                : isPreAuth
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                                : 'bg-amber-50 text-amber-800 border-amber-200/80'
                            }`}
                          >
                            {item.statusLabel || (isPaid ? 'Settled' : 'Pending')}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <AmountDisplay amount={item.amount} privacyMode={privacyMode} size="sm" />
                        </td>

                        {/* Action */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-center">
                            <button
                              type="button"
                              onClick={() => setEditingPayable(item)}
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                              title={`Edit bill for ${item.creditorName}`}
                              aria-label={`Edit ${item.creditorName}`}
                            >
                              <span className="material-symbols-outlined text-sm">edit</span>
                            </button>
                            {isPaid ? (
                              <span className="inline-flex items-center justify-center w-[84px] h-7 text-xs font-semibold text-emerald-600 bg-emerald-50 rounded-lg border border-emerald-200/60">Paid</span>
                            ) : item.actionLabel === 'Settle Now' || isUrgent ? (
                              <button
                                type="button"
                                onClick={() => setSettleModalItem(item)}
                                className="w-[84px] h-7 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-2xs transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                Settle Now
                              </button>
                            ) : item.actionLabel === 'Review ACH' ? (
                              <button
                                type="button"
                                onClick={() => setSettleModalItem(item)}
                                className="w-[84px] h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                Review ACH
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSettleModalItem(item)}
                                className="w-[84px] h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer inline-flex items-center justify-center"
                              >
                                {item.actionLabel || 'Manage'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer / Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 border-t border-slate-100 bg-slate-50/40 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span>Showing {displayedPayables.length} of {displayedPayables.length} ledgers</span>
              <div className="flex items-center gap-1">
                <span>Show:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(e.target.value)}
                  className="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-700 text-xs"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                </select>
                <span>rows</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 font-medium">
              <button
                type="button"
                disabled
                className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                className="w-7 h-7 rounded border border-slate-300 bg-white font-bold text-slate-900 shadow-2xs"
              >
                1
              </button>
              <button
                type="button"
                disabled
                className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Settle / Review Payable Modal */}
      {settleModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#b48e28] border border-amber-200/60 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-xl">payments</span>
                </div>
                <div>
                  <h3 className="font-serif font-medium text-slate-900 text-lg leading-snug">
                    Disburse Liability Settlement
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review and authorize payment disbursement
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettleModalItem(null)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* Payable Details Card */}
            <div className="bg-[#faf9f6] p-4 rounded-xl border border-slate-200/80 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500">Beneficiary / Vendor</span>
                <span className="text-xs font-bold text-slate-900">{settleModalItem.creditorName}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500">Invoice Note</span>
                <span className="text-xs text-slate-700 text-right">{settleModalItem.invoiceNote}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500">Disbursement Route</span>
                <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined !text-[13px] leading-none text-slate-500">account_balance</span>
                  <span>{settleModalItem.disbursementRoute || 'Direct Wire'}</span>
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 mt-0.5 border-t border-slate-200/70">
                <span className="text-xs font-bold text-slate-700">Settlement Amount</span>
                <AmountDisplay
                  amount={settleModalItem.amount}
                  privacyMode={privacyMode}
                  size="base"
                  color="text-slate-900"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
              {/* Secondary Utility Actions (Delete & Edit) */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    deletePayable(settleModalItem.id);
                    setSettleModalItem(null);
                    showToast(`Removed payable for ${settleModalItem.creditorName}`);
                  }}
                  className="h-9 px-3 rounded-xl border border-red-200/80 bg-red-50/50 hover:bg-red-100/80 text-red-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  title="Delete this payable from ledger"
                >
                  <span className="material-symbols-outlined !text-[12px] leading-none">delete</span>
                  <span>Delete Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = settleModalItem;
                    setSettleModalItem(null);
                    setEditingPayable(target);
                  }}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  title="Edit payable details"
                >
                  <span className="material-symbols-outlined !text-[12px] leading-none">edit</span>
                  <span>Edit Bill</span>
                </button>
              </div>

              {/* Primary Authorization Actions (Cancel & Settle) */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSettleModalItem(null)}
                  className="h-9 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSettle(settleModalItem)}
                  className="h-9 px-4 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold shadow-xs hover:shadow transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined !text-[14px] leading-none">check_circle</span>
                  <span>Authorize &amp; Settle</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Payable Modal */}
      <EditPayableModal
        payable={editingPayable}
        onClose={() => setEditingPayable(null)}
        onSaved={showToast}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-60 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <span className="material-symbols-outlined text-sm text-emerald-400">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
