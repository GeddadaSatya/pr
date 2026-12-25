'use client';

import React, { useMemo, useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { BorrowerLoan } from './loans-interest-view';
import { RepaymentsLedgerView } from './repayments-ledger-view';
import { MergeAuditView } from './merge-audit-view';
import { AmountDisplay } from '@/components/ui/amount-display';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import { EditBorrowerModal } from '@/components/modals/edit-entry-modal';

interface BorrowerDetailViewProps {
  borrower: BorrowerLoan;
  onBack: () => void;
  initialShowLedger?: boolean;
}

interface AdvanceRow {
  id: string;
  advanceId: string;
  agent: string;
  issueDate: string;
  issueAmount: number;
  outstandingTotal: number;
  total: number;
  originBorrowerName?: string;
  nextDueDate?: string;
  tenureMonths?: number;
}

interface RepaymentItem {
  id: string;
  advanceId: string;
  date: string;
  sortTime: number;
  installmentNumber: number;
  amount: number;
  paidAmount?: number;
  carryForwardAmount?: number;
  note?: string;
  status: 'Completed' | 'Partial' | 'Overdue' | 'Upcoming';
}

interface DocumentItem {
  id: string;
  title: string;
  type: string;
  size: string;
  uploadedBy: string;
  uploadDate: string;
  iconType: 'pdf' | 'image' | 'user' | 'bill';
}

export function BorrowerDetailView({
  borrower,
  onBack,
  initialShowLedger = false,
}: BorrowerDetailViewProps) {
  const { privacyMode, setActiveTab, recordLoanRepayment, addLoanDocument, borrowers, allBorrowers, mergeBorrowers, unmergeBorrower, openModal, notes, addNote, openNotesForEntity } = useFinance();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showMergeAudit, setShowMergeAudit] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [showUnmergeModal, setShowUnmergeModal] = useState(false);
  const [mergeSearch, setMergeSearch] = useState('');
  const [selectedMergeId, setSelectedMergeId] = useState<string | null>(null);
  const [newBorrowerNote, setNewBorrowerNote] = useState('');
  const [pinBorrowerNote, setPinBorrowerNote] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [selectedPayAdvanceId, setSelectedPayAdvanceId] = useState<string>('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadDocTitle, setUploadDocTitle] = useState('');
  const [showLedgerView, setShowLedgerView] = useState(initialShowLedger);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedAdvanceFilter, setSelectedAdvanceFilter] = useState<string>('all');

  const activeBorrower = borrowers.find((b) => b.id === borrower.id) || borrower;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Dynamic borrower metadata (never fabricate fake phone/address/multipliers for new borrowers)
  const borrowerIdCode = activeBorrower.borrowerId || `LN-${activeBorrower.id.slice(0, 6).toUpperCase()}`;
  const phoneNumber = activeBorrower.phone?.trim() || 'Not provided';
  const addressText = activeBorrower.address?.trim() || 'No address added yet';
  const totalSanctioned = activeBorrower.totalSanctioned ?? activeBorrower.principalAmount;
  const outstandingBalance =
    activeBorrower.outstandingBalance ??
    Math.max(0, (activeBorrower.totalReceivable || 0) - (activeBorrower.receivedAmount || 0));
  const computedProgress =
    activeBorrower.totalReceivable > 0
      ? Math.min(100, (activeBorrower.receivedAmount / activeBorrower.totalReceivable) * 100)
      : 0;
  const repaymentPacing = `${computedProgress.toFixed(1)}%`;
  const lifetimeCollected = activeBorrower.lifetimeCollected ?? (activeBorrower.receivedAmount || 0);

  // Distribution advances tailored dynamically to borrower
  const [advances] = useState<AdvanceRow[]>(() => [
    {
      id: `adv-${activeBorrower.id}-1`,
      advanceId: `ADV-${activeBorrower.badgeNumber || 1}01`,
      agent: activeBorrower.paymentMode || 'Direct Transfer',
      issueDate: activeBorrower.dateGiven || 'Today',
      issueAmount: activeBorrower.principalAmount,
      outstandingTotal: Math.max(0, activeBorrower.totalReceivable - activeBorrower.receivedAmount),
      total: activeBorrower.totalReceivable,
    },
  ]);

  // Combined active advances (live borrower advances fallback to default row)
  const displayAdvances: AdvanceRow[] = useMemo(() => {
    if (activeBorrower.advances && activeBorrower.advances.length > 0) {
      return activeBorrower.advances;
    }
    return advances;
  }, [activeBorrower.advances, advances]);

  // Dynamic Option 1 Repayments & History (Real Dates + Advance ID, zero "Cycle #")
  const allRepaymentItems: RepaymentItem[] = useMemo(() => {
    const addMonthsClamped = (base: Date, delta: number): Date => {
      const rawM = base.getMonth() + delta;
      const y = base.getFullYear() + Math.floor(rawM / 12);
      const m = ((rawM % 12) + 12) % 12;
      const maxD = new Date(y, m + 1, 0).getDate();
      return new Date(y, m, Math.min(base.getDate(), maxD));
    };
    const fmtDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const parseDateSafe = (str?: string, fallback?: Date): Date => {
      if (!str) return fallback || new Date();
      const lower = str.toLowerCase().trim();
      if (lower === 'next month' || lower === 'upcoming') return fallback || new Date();
      if (lower.includes('today')) return new Date();
      const iso = str.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      const d = new Date(/\d{4}/.test(str) ? str : `${str}, ${new Date().getFullYear()}`);
      return Number.isNaN(d.getTime()) ? (fallback || new Date()) : d;
    };

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const items: RepaymentItem[] = [];

    displayAdvances.forEach((adv, advIdx) => {
      const advId = adv.advanceId || activeBorrower.borrowerId || `ADV-${activeBorrower.badgeNumber || 1}01`;
      const tenure = Math.max(1, adv.tenureMonths || activeBorrower.tenureMonths || 10);
      const advSanctioned = Math.max(0, adv.issueAmount || activeBorrower.principalAmount || 0);
      const advTotalRec = Math.max(0, adv.total || adv.issueAmount || 0);
      const advRemaining = Math.max(0, adv.outstandingTotal ?? 0);
      const advCollected = Math.max(0, advTotalRec - advRemaining);

      const isBullet =
        advTotalRec > advSanctioned &&
        (activeBorrower.repaymentMode === 'interest_only_bullet' ||
          (activeBorrower.contractType || '').toLowerCase().includes('interest-only'));
      const monthlyInt = Math.round(advSanctioned * ((activeBorrower.interestRate || 0) / 100));
      const baseAmt = isBullet && monthlyInt > 0 ? monthlyInt : Math.round(advTotalRec / tenure);

      const allRecorded = activeBorrower.repayments || [];
      const advRecorded = allRecorded.filter((r) =>
        r.advanceId ? r.advanceId === advId : advIdx === displayAdvances.length - 1
      );
      const completedReps = advRecorded.filter((r) => r.status === 'Completed');
      const partialReps = advRecorded.filter((r) => r.status === 'Partial');
      const settledOrPartial = advRecorded.filter((r) => r.status === 'Completed' || r.status === 'Partial');
      const completedCount =
        completedReps.length > 0
          ? Math.min(tenure, completedReps.length)
          : partialReps.length > 0
          ? 0
          : advRemaining === 0
          ? tenure
          : baseAmt > 0 && advRecorded.length === 0 && displayAdvances.length === 1
          ? Math.min(tenure, Math.floor(advCollected / baseAmt))
          : 0;
      const overdueCount = Math.min(
        Math.max(0, tenure - completedCount - partialReps.length),
        advIdx === 0 ? activeBorrower.overdueCount || 0 : 0
      );

      const rawDue =
        adv.nextDueDate && adv.nextDueDate.toLowerCase() !== 'next month'
          ? adv.nextDueDate
          : advIdx === 0
          ? activeBorrower.nextDueDate
          : undefined;
      const issuedParsed = parseDateSafe(adv.issueDate, now);
      const defaultFirstDue = addMonthsClamped(issuedParsed, 1);
      const firstDueDate = parseDateSafe(rawDue, defaultFirstDue);
      let carryApplied = false;

      for (let idx = 0; idx < tenure; idx++) {
        const num = idx + 1;
        const repMatch = advRecorded.find((r) => r.installmentNum === num) || settledOrPartial[idx];
        const isLast = num === tenure;
        const instAmt = isLast ? Math.max(0, advTotalRec - baseAmt * (tenure - 1)) : baseAmt;
        const due = addMonthsClamped(firstDueDate, idx - completedCount - overdueCount);
        const dueStr = fmtDate(due);

        if (repMatch?.status === 'Partial') {
          const paid = repMatch.paidAmount ?? Math.max(0, instAmt - (repMatch.carryForwardAmount || 0));
          const cf = repMatch.carryForwardAmount ?? Math.max(0, instAmt - paid);
          const pd = repMatch.paymentDate || dueStr;
          items.push({
            id: `rep-${advId}-${num}`,
            advanceId: advId,
            date: pd,
            sortTime: parseDateSafe(pd, due).getTime(),
            installmentNumber: num,
            amount: paid,
            paidAmount: paid,
            carryForwardAmount: cf,
            note: `Paid ₹${paid.toLocaleString('en-IN')} • ₹${cf.toLocaleString('en-IN')} carried forward`,
            status: 'Partial',
          });
        } else if (idx < completedCount) {
          const pd = repMatch?.paymentDate || dueStr;
          items.push({
            id: `rep-${advId}-${num}`,
            advanceId: advId,
            date: pd,
            sortTime: parseDateSafe(pd, due).getTime(),
            installmentNumber: num,
            amount: repMatch?.amount || instAmt,
            status: 'Completed',
          });
        } else if (due.getTime() < startOfToday || idx < completedCount + overdueCount) {
          items.push({
            id: `rep-${advId}-${num}`,
            advanceId: advId,
            date: dueStr,
            sortTime: due.getTime(),
            installmentNumber: num,
            amount: instAmt,
            note: 'Overdue installment',
            status: 'Overdue',
          });
        } else {
          const carryFwd = !carryApplied && advIdx === 0 ? (activeBorrower.carryForwardAmount || 0) : 0;
          if (carryFwd > 0) carryApplied = true;
          items.push({
            id: `rep-${advId}-${num}`,
            advanceId: advId,
            date: dueStr,
            sortTime: due.getTime(),
            installmentNumber: num,
            amount: instAmt + carryFwd,
            carryForwardAmount: carryFwd > 0 ? carryFwd : undefined,
            note: carryFwd > 0 ? `Includes ₹${carryFwd.toLocaleString('en-IN')} carried forward` : undefined,
            status: 'Upcoming',
          });
        }
      }
    });

    return items;
  }, [displayAdvances, activeBorrower]);

  // Documents strictly backed by borrower record (empty for new real borrowers)
  const [uploadedLocalDocs, setUploadedLocalDocs] = useState<DocumentItem[]>(() => activeBorrower.documents || []);
  const documents = activeBorrower.documents && activeBorrower.documents.length > 0 ? activeBorrower.documents : uploadedLocalDocs;

  const openPaymentModal = () => {
    const firstOpen = displayAdvances.find((a) => a.outstandingTotal > 0) || displayAdvances[0];
    const defaultAdvId = firstOpen?.advanceId || '';
    const maxForTarget = firstOpen ? firstOpen.outstandingTotal : outstandingBalance;
    const defaultAmt = maxForTarget > 0 ? Math.min(maxForTarget, activeBorrower.nextDueAmount || maxForTarget) : 0;
    setSelectedPayAdvanceId(defaultAdvId);
    setPaymentAmount(defaultAmt > 0 ? String(Math.round(defaultAmt)) : '');
    setPaymentError(null);
    setIsSubmittingPayment(false);
    setShowPaymentModal(true);
  };

  const handleRecordPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingPayment) return;
    const amt = parseFloat(paymentAmount);
    const targetAdv = displayAdvances.find((a) => a.advanceId === selectedPayAdvanceId) || displayAdvances[0];
    const maxAllowed = targetAdv ? targetAdv.outstandingTotal : outstandingBalance;

    if (!Number.isFinite(amt) || amt <= 0) {
      setPaymentError('Please enter a valid payment amount greater than ₹0.');
      return;
    }
    if (maxAllowed <= 0) {
      setPaymentError('Selected advance has ₹0 remaining balance.');
      return;
    }
    if (amt > maxAllowed) {
      setPaymentError(`Payment cannot exceed remaining balance of ₹${maxAllowed.toLocaleString('en-IN')}.`);
      return;
    }

    setIsSubmittingPayment(true);
    setPaymentError(null);
    recordLoanRepayment(activeBorrower.id, amt, paymentNote.trim() || 'Direct Repayment', {
      advanceId: targetAdv?.advanceId,
    });
    setShowPaymentModal(false);
    setPaymentNote('');
    setIsSubmittingPayment(false);
    showToast(`Successfully recorded payment of ₹${amt.toLocaleString('en-IN')} for ${activeBorrower.name}`);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadDocTitle.trim()) return;

    const newDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      title: uploadDocTitle,
      type: 'PDF',
      size: '1.8 MB',
      uploadedBy: 'Current User (Manager)',
      uploadDate: 'Today',
      iconType: 'pdf',
    };

    addLoanDocument(activeBorrower.id, {
      ...newDoc,
      borrowerId: activeBorrower.id,
    });

    setUploadedLocalDocs((prev) => [newDoc, ...prev]);
    setUploadDocTitle('');
    setShowUploadModal(false);
    showToast(`Uploaded document "${uploadDocTitle}"`);
  };

  const handleDeleteDocument = (id: string, title: string) => {
    setUploadedLocalDocs((prev) => prev.filter((d) => d.id !== id));
    showToast(`Deleted "${title}"`);
  };

  if (showMergeAudit) {
    return (
      <MergeAuditView
        borrower={activeBorrower}
        onBackToDossier={() => {
          setShowMergeAudit(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBackToLoans={onBack}
      />
    );
  }

  if (showLedgerView) {
    return (
      <RepaymentsLedgerView
        borrower={activeBorrower}
        onBackToProfile={() => {
          setShowLedgerView(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBackToLoans={onBack}
      />
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 font-sans text-slate-800 antialiased animate-fadeIn">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-[#0f172a] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-[#d4af37]/40 animate-slideDown">
          <span className="material-symbols-outlined text-sm text-[#d4af37]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Breadcrumb Navigation (Unboxed) */}
      <AppBreadcrumb
        segments={[
          {
            label: 'Overview',
            onClick: () => {
              onBack();
              setActiveTab('overview');
            },
          },
          {
            label: 'Loans & Interest Ledger',
            onClick: () => {
              onBack();
              setActiveTab('lending');
            },
          },
          { label: 'Borrower Dossier', badge: borrowerIdCode },
        ]}
      />

      {/* Borrower Header Title Row with Action Buttons */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <h1 className="text-2xl md:text-3xl font-serif font-semibold text-slate-900 tracking-tight">
            {borrower.name}
          </h1>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              borrower.status === 'paid'
                ? 'bg-slate-100 text-slate-700 border-slate-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                borrower.status === 'paid' ? 'bg-slate-500' : 'bg-emerald-500'
              }`}
            />
            {borrower.status === 'paid' ? 'Fully Settled' : 'Active'}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() =>
              openModal('loan', {
                loanPrefill: {
                  borrowerId: activeBorrower.id,
                  borrowerName: activeBorrower.name,
                  borrowerPhone: activeBorrower.phone,
                  lockToExisting: true,
                },
              })
            }
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#0f172a] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px] text-[#f7d046]">add_card</span>
            <span>Give Loan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMergeSearch('');
              setSelectedMergeId(null);
              setShowMergeModal(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">call_merge</span>
            <span>Merge</span>
          </button>

          {allBorrowers.some((b) => b.mergedIntoBorrowerId === activeBorrower.id) && (
            <button
              type="button"
              onClick={() => setShowUnmergeModal(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-amber-300 rounded-lg text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 transition shadow-2xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">call_split</span>
              <span>
                Unmerge ({allBorrowers.filter((b) => b.mergedIntoBorrowerId === activeBorrower.id).length})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowMergeAudit(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px] text-slate-500">history</span>
            <span>Audit Trail</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-slate-500"
            >
              <path d="M12 20h9" />
              <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
            </svg>
            <span>Edit Profile</span>
          </button>

          <button
            type="button"
            onClick={openPaymentModal}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-[#f7d046] hover:bg-[#ecc135] text-[#0f172a] border border-[#d4af37]/30 rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-[0.98]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#0f172a]"
            >
              <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
              <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
              <path d="M12 17.5v-11" />
            </svg>
            <span>Record Payment</span>
          </button>

          <button
            type="button"
            onClick={() => showToast(`Dialing or texting ${borrower.name} at ${phoneNumber}`)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 transition shadow-2xs cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-slate-500"
            >
              <path d="M13 2a9 9 0 0 1 9 9" />
              <path d="M13 6a5 5 0 0 1 5 5" />
              <path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />
            </svg>
            <span>Call / Message</span>
          </button>
        </div>
      </section>

      {/* Bento Grid Top Section (Profile + Progress & Trend) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Bento: Customer Profile & Overview (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Profile &amp; Overview
            </h2>

            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div
                  className={`w-11 h-11 rounded-full border border-slate-200 flex items-center justify-center font-bold text-sm shrink-0 ${
                    borrower.avatarBg || 'bg-slate-100'
                  } ${borrower.avatarText || 'text-slate-700'}`}
                >
                  {borrower.initials}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{borrower.name}</h3>
                  <div className="flex items-center text-xs text-slate-500 mt-0.5">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="mr-1 text-slate-400"
                    >
                      <path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />
                    </svg>
                    <span>{phoneNumber}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Details List */}
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start text-slate-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mr-2 text-slate-400 flex-shrink-0 mt-0.5"
                >
                  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{addressText}</span>
              </div>

              <div className="flex items-center text-slate-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mr-2 text-slate-400 flex-shrink-0"
                >
                  <path d="M16 10h2" />
                  <path d="M16 14h2" />
                  <path d="M6.17 15a3 3 0 0 1 5.66 0" />
                  <circle cx="9" cy="11" r="2" />
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                </svg>
                <span className="font-medium text-slate-700 mr-1.5">Borrower ID:</span>
                <span className="font-mono text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                  {borrowerIdCode}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>{activeBorrower.phone ? 'Primary Contact Listed' : 'Contact Not Added'}</span>
            <span className={`${documents.length > 0 ? 'text-emerald-600' : 'text-amber-600'} font-semibold flex items-center gap-1`}>
              <span className={`w-1.5 h-1.5 rounded-full ${documents.length > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {documents.length > 0 ? `KYC Complete (${documents.length})` : 'KYC Pending'}
            </span>
          </div>
        </div>

        {/* Right Bento Column: Payment Progress & Trend (6 cols) */}
        <div className="lg:col-span-6 space-y-4 flex flex-col justify-between">
          {/* Repayment Progress Mini-Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Payment Progress &amp; Trend
              </h2>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-slate-400"
              >
                <path d="M7 7h10v10" />
                <path d="M7 17 17 7" />
              </svg>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">Repayment Progress</span>
                <span className="text-slate-400 text-[11px]">Total</span>
              </div>
              {/* Progress Bar */}
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-[#d4af37] h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.round(computedProgress)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-[#946c09]">
                {Math.round(computedProgress)}% Completed
              </div>
            </div>
          </div>

          {/* Payment History Trend Chart Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-700">Payment History</h3>
                <p className="text-[10px] text-slate-400">Historical vs expected timeline</p>
              </div>
            </div>

            {/* Vector Curved Trend Graphic */}
            <div className="relative w-full h-24 my-2">
              <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 400 90">
                {/* Grid guide lines */}
                <line stroke="#f1f5f9" strokeWidth="1" x1="0" x2="400" y1="80" y2="80" />
                <line stroke="#f8fafc" strokeWidth="1" x1="0" x2="400" y1="40" y2="40" />
                {/* Shaded Area Below Expected Collection Trend */}
                <path
                  d="M 0 80 Q 90 75, 180 60 T 360 25 L 400 20 L 400 85 L 0 85 Z"
                  fill="url(#goldGradientDetail)"
                  opacity="0.18"
                />
                {/* Linear Gradient Definition */}
                <defs>
                  <linearGradient id="goldGradientDetail" x1="0%" x2="0%" y1="0%" y2="100%">
                    <stop offset="0%" stopColor="#d4af37" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Expected Timeline (Dashed light grey) */}
                <path
                  d="M 0 70 Q 100 65, 200 55 T 400 35"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeDasharray="3,3"
                  strokeWidth="1.5"
                />
                {/* Historical Solid Timeline */}
                <path d="M 0 80 Q 90 75, 180 60 T 360 25 L 400 20" fill="none" stroke="#475569" strokeWidth="1.75" />
                {/* Trend Points & Collection Accent Curve */}
                <circle cx="180" cy="60" fill="#ffffff" r="3.5" stroke="#475569" strokeWidth="1.5" />
                <circle cx="360" cy="25" fill="#d4af37" r="3" />
                <circle cx="400" cy="20" fill="#d4af37" r="3" />
              </svg>
            </div>

            {/* Timeline Labels (dynamically derived from actual installment schedule dates) */}
            <div className="flex justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-1.5">
              {(() => {
                const sorted = [...allRepaymentItems].sort((a, b) => a.sortTime - b.sortTime);
                if (sorted.length === 0) {
                  return <span>No scheduled installments yet</span>;
                }
                const sampleIndices =
                  sorted.length <= 5
                    ? sorted.map((_, i) => i)
                    : [0, Math.floor((sorted.length - 1) * 0.25), Math.floor((sorted.length - 1) * 0.5), Math.floor((sorted.length - 1) * 0.75), sorted.length - 1];
                return sampleIndices.map((idx, pos) => (
                  <span key={`${idx}-${pos}`}>
                    {sorted[idx].date.replace(/,\s*\d{4}$/, '').replace(/\s+\d{4}$/, '')}
                  </span>
                ));
              })()}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center space-x-5 text-[10px] text-slate-500 pt-2 flex-wrap gap-y-1">
              <span className="flex items-center">
                <span className="w-2 h-2 rounded-full bg-slate-700 mr-1.5" />
                Historical timeline
              </span>
              <span className="flex items-center">
                <span className="w-2.5 h-0.5 border-t border-dashed border-slate-400 mr-1.5" />
                Expected
              </span>
              <span className="flex items-center">
                <span className="w-2 h-2 rounded-full bg-[#d4af37] mr-1.5" />
                Collection trend
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Metrics 4-Grid (Horizontal scroll carousel on mobile, 4-col grid on desktop) */}
      <section>
        <div
          className="flex overflow-x-auto gap-3 py-1 -mx-3.5 px-3.5 scroll-smooth snap-x snap-mandatory scroll-pl-3.5 scroll-pr-3.5 no-scrollbar md:mx-0 md:px-0 md:py-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4"
          style={{ scrollbarWidth: 'none' }}
        >
          {/* Metric 1: Total Sanctioned */}
          <div className="min-w-[220px] w-[70vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Total GIVEN</span>
              <span className="p-1 rounded bg-slate-50 text-sky-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                  <path d="M14 8H8" />
                  <path d="M16 12H8" />
                  <path d="M13 16H8" />
                </svg>
              </span>
            </div>
            <div className="mt-1">
              <AmountDisplay amount={totalSanctioned} privacyMode={privacyMode} size="xl" />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {displayAdvances.filter((a) => a.outstandingTotal === 0).length} Closed •{' '}
              <span className="text-slate-800 font-medium">
                {displayAdvances.filter((a) => a.outstandingTotal > 0).length} Active
              </span>{' '}
              ({displayAdvances.length} {displayAdvances.length === 1 ? 'Advance' : 'Advances'})
            </p>
          </div>

          {/* Metric 2: Outstanding Balance */}
          <div className="min-w-[220px] w-[70vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Outstanding Balance</span>
              <span className="p-1 rounded bg-amber-50 text-amber-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                  <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                  <path d="M7 21h10" />
                  <path d="M12 3v18" />
                  <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
                </svg>
              </span>
            </div>
            <div className="mt-1">
              <AmountDisplay amount={outstandingBalance} privacyMode={privacyMode} size="xl" />
            </div>
            <div className="text-[11px] text-slate-500 mt-1 truncate">
              {privacyMode ? (
                '•••••• of ••••••'
              ) : (
                <span className="inline-flex items-baseline gap-1">
                  <span>Paid</span>
                  <AmountDisplay amount={activeBorrower.receivedAmount} size="xs" />
                  <span>of</span>
                  <AmountDisplay amount={activeBorrower.totalReceivable} size="xs" />
                </span>
              )}
            </div>
          </div>

          {/* Metric 3: Repayment Pacing */}
          <div className="min-w-[220px] w-[70vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Repayment Pacing</span>
              <span className="p-1 rounded bg-indigo-50 text-indigo-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m12 14 4-4" />
                  <path d="M3.34 19a10 10 0 1 1 17.32 0" />
                </svg>
              </span>
            </div>
            <div className="text-xl font-semibold text-slate-900 tracking-tight font-serif">
              {repaymentPacing}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {allRepaymentItems.filter((r) => r.status === 'Completed' || r.status === 'Partial').length} of{' '}
              {allRepaymentItems.length} installments paid{' '}
              <span className="text-slate-700">
                ({allRepaymentItems.filter((r) => r.status === 'Overdue').length} Overdue)
              </span>
            </p>
          </div>

          {/* Metric 4: Lifetime Collected */}
          <div className="min-w-[220px] w-[70vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Lifetime Collected</span>
              <span className="p-1 rounded bg-emerald-50 text-emerald-600">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
                  <path d="m15 9-6 6" />
                  <path d="M9 9h.01" />
                  <path d="M15 15h.01" />
                </svg>
              </span>
            </div>
            <div className="mt-1">
              <AmountDisplay amount={lifetimeCollected} privacyMode={privacyMode} size="xl" />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeBorrower.contractType || 'Promissory Ledger'} •{' '}
              <span className={activeBorrower.status === 'grace' ? 'text-rose-600 font-medium' : 'text-emerald-600 font-medium'}>
                {activeBorrower.statusLabel || 'Active'}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Distribution Details Table Section */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Table Card Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-amber-50 rounded-lg text-[#946c09]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
                <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
                <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
              </svg>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  Distribution Details
                </h3>
                <span className="text-[11px] bg-amber-50 text-amber-800 border border-amber-200 font-medium px-2 py-0.5 rounded-full">
                  Active Advances ({activeBorrower.advances && activeBorrower.advances.length > 0 ? activeBorrower.advances.length : advances.length})
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Chronological ledger of principal advances, disbursements, and aggregate balance revisions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowLedgerView(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-900 hover:text-[#b8860b] transition cursor-pointer"
            title="Open Repayments Ledger & Summary Breakdown"
          >
            <span>View all &gt;</span>
          </button>
        </div>

        {/* Advances Data Table */}
        <div className="overflow-x-auto w-full max-w-full">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-5 tracking-wider uppercase text-[10px]">Advance ID</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px]">Distributed Agent</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px]">Issue Date</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px] text-right">Issue Amount</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px] text-right">Outstanding Total</th>
                <th className="py-2.5 px-5 tracking-wider uppercase text-[10px] text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {(activeBorrower.advances && activeBorrower.advances.length > 0 ? activeBorrower.advances : advances).map((adv) => (
                <tr key={adv.id} className="hover:bg-slate-50/50 transition">
                  <td className="py-3 px-5 font-mono font-medium text-slate-900">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>{adv.advanceId}</span>
                      {adv.originBorrowerName && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-amber-50 dark:bg-[#d4af37]/15 text-[#9a761e] dark:text-[#f3d273] border border-[#d4af37]/40">
                          <span className="material-symbols-outlined text-[11px]">call_merge</span>
                          <span>Merged from {adv.originBorrowerName}</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{adv.agent}</td>
                  <td className="py-3 px-4 text-slate-500">{adv.issueDate}</td>
                  <td className="py-3 px-4 text-right">
                    <AmountDisplay amount={adv.issueAmount} privacyMode={privacyMode} prefix="+₹" size="xs" color="text-emerald-700" />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <AmountDisplay amount={adv.outstandingTotal} privacyMode={privacyMode} size="xs" color="text-amber-700" />
                  </td>
                  <td className="py-3 px-5 text-right">
                    <AmountDisplay amount={adv.total} privacyMode={privacyMode} size="xs" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Ledger & Activities Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Repayments & History (8 cols) — Option 1: Advance Filter Pills + Past 2 + Live & Overdue + Upcoming */}
        {(() => {
          const validAdvFilter =
            selectedAdvanceFilter === 'all' ||
            displayAdvances.some((a) => a.advanceId === selectedAdvanceFilter)
              ? selectedAdvanceFilter
              : 'all';
          const scopedItems =
            validAdvFilter === 'all'
              ? allRepaymentItems
              : allRepaymentItems.filter((r) => r.advanceId === validAdvFilter);

          const pastTwoPayments = scopedItems
            .filter((r) => r.status === 'Completed' || r.status === 'Partial')
            .sort((a, b) => a.sortTime - b.sortTime || a.installmentNumber - b.installmentNumber)
            .slice(-2);

          const liveDueItems = scopedItems
            .filter((r) => r.status === 'Overdue')
            .sort((a, b) => a.sortTime - b.sortTime);

          const upcomingItems = scopedItems
            .filter((r) => r.status === 'Upcoming')
            .sort((a, b) => a.sortTime - b.sortTime)
            .slice(0, validAdvFilter === 'all' ? Math.max(1, displayAdvances.filter((a) => a.outstandingTotal > 0).length) : 1);

          const renderRow = (rep: RepaymentItem) => {
            const isOverdue = rep.status === 'Overdue';
            const isPartial = rep.status === 'Partial';
            const isUpcoming = rep.status === 'Upcoming';
            return (
              <div
                key={rep.id}
                className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                  isOverdue
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
                    : isPartial
                    ? 'bg-amber-50/50 dark:bg-[#d4af37]/10 border-amber-200/80 dark:border-[#d4af37]/30'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isOverdue
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                        : isPartial
                        ? 'bg-amber-100 text-amber-800 dark:bg-[#d4af37]/20 dark:text-[#f3d273]'
                        : isUpcoming
                        ? 'bg-sky-50 text-sky-600 dark:bg-sky-900/40 dark:text-sky-300'
                        : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {isOverdue ? 'warning' : isPartial ? 'timelapse' : isUpcoming ? 'event_upcoming' : 'event_available'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 flex items-center flex-wrap gap-1.5">
                      <span>{rep.date}</span>
                      <span className="text-slate-400">•</span>
                      <span>Installment #{rep.installmentNumber}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px] font-semibold border border-slate-200/80 dark:border-slate-700">
                        {rep.advanceId}
                      </span>
                      <span className="text-slate-400">•</span>
                      <AmountDisplay
                        amount={rep.amount}
                        privacyMode={privacyMode}
                        size="xs"
                        color={isOverdue ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-slate-100'}
                      />
                    </div>
                    {rep.note && (
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {rep.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                      isOverdue
                        ? 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/50 dark:text-rose-200 dark:border-rose-800'
                        : isPartial
                        ? 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-[#d4af37]/20 dark:text-[#f3d273] dark:border-[#d4af37]/40'
                        : isUpcoming
                        ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    {rep.status}
                  </span>
                  {isOverdue && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentAmount(String(rep.amount));
                        setShowPaymentModal(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold transition cursor-pointer"
                    >
                      Settle
                    </button>
                  )}
                </div>
              </div>
            );
          };

          return (
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-3">
            <div className="flex items-center flex-wrap gap-2">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mr-1">
                Repayments &amp; History
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAdvanceFilter('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer border ${
                  validAdvFilter === 'all'
                    ? 'bg-[#0f172a] dark:bg-[#f7d046] text-[#f7d046] dark:text-slate-950 border-[#0f172a] dark:border-[#d4af37]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                All Advances ({displayAdvances.length})
              </button>
              {displayAdvances.map((adv) => {
                const isClosed = adv.outstandingTotal === 0;
                const isSelected = validAdvFilter === adv.advanceId;
                return (
                  <button
                    key={adv.id}
                    type="button"
                    onClick={() => setSelectedAdvanceFilter(adv.advanceId)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer border font-mono ${
                      isSelected
                        ? 'bg-[#0f172a] dark:bg-[#f7d046] text-[#f7d046] dark:text-slate-950 border-[#0f172a] dark:border-[#d4af37]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {adv.advanceId} • {isClosed ? 'Closed' : 'Active'}
                    {adv.originBorrowerName ? ` • Merged (${adv.originBorrowerName})` : ''}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowLedgerView(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xs text-slate-500 hover:text-slate-900 font-semibold flex items-center cursor-pointer shrink-0"
              title="Open Repayments Ledger & Summary Breakdown"
            >
              <span>View all</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ml-0.5"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            {pastTwoPayments.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Past 2 Payments
                </div>
                {pastTwoPayments.map(renderRow)}
              </div>
            )}

            {liveDueItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Live &amp; Overdue (Due Now)
                </div>
                {liveDueItems.map(renderRow)}
              </div>
            )}

            {upcomingItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Upcoming Next Due
                </div>
                {upcomingItems.map(renderRow)}
              </div>
            )}

            {pastTwoPayments.length === 0 && liveDueItems.length === 0 && upcomingItems.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                All repayments settled for this advance.
              </div>
            )}
          </div>
        </div>
          );
        })()}

        {/* Right: Notes Section (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Notes &amp; Transcripts</h3>
              <button
                type="button"
                onClick={() => openNotesForEntity(activeBorrower.name, 'loan_followup')}
                className="text-[#946c09] hover:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                View all
              </button>
            </div>

            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {notes
                .filter(
                  (n) =>
                    !n.isArchived &&
                    (n.linkedEntityId === activeBorrower.id ||
                      n.linkedEntityLabel?.toLowerCase().includes(activeBorrower.name.toLowerCase()))
                )
                .map((n) => (
                  <div
                    key={n.id}
                    className="p-3 bg-amber-50/40 border-l-2 border-[#d4af37] rounded-r-lg flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-900">{n.title}</span>
                      {n.isPinned && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-[#946c09]">
                          Pinned
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{n.content}</p>
                  </div>
                ))}

              {notes.filter(
                (n) =>
                  !n.isArchived &&
                  (n.linkedEntityId === activeBorrower.id ||
                    n.linkedEntityLabel?.toLowerCase().includes(activeBorrower.name.toLowerCase()))
              ).length === 0 && (
                <div className="p-3 bg-amber-50/40 border-l-2 border-[#d4af37] rounded-r-lg">
                  <div className="text-xs text-slate-600 leading-relaxed">
                    {activeBorrower.noteText || 'No follow-up notes recorded yet for this borrower.'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick Add Note (Syncs directly to Notes & Memos) */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newBorrowerNote.trim()) return;
              await addNote({
                title: `${activeBorrower.name}: Follow-up`,
                content: newBorrowerNote.trim(),
                category: 'loan_followup',
                isPinned: pinBorrowerNote,
                isAlertOn: false,
                isArchived: false,
                dueDate: activeBorrower.nextDueDate,
                linkedEntityType: 'borrower',
                linkedEntityId: activeBorrower.id,
                linkedEntityLabel: `${activeBorrower.name} • Loan`,
              });
              setNewBorrowerNote('');
              setPinBorrowerNote(false);
              showToast('Note saved & synced to Notes & Memos');
            }}
            className="pt-3 border-t border-slate-100 flex flex-col gap-2"
          >
            <input
              value={newBorrowerNote}
              onChange={(e) => setNewBorrowerNote(e.target.value)}
              placeholder="Add note (e.g. Will pay next week)..."
              className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinBorrowerNote}
                  onChange={(e) => setPinBorrowerNote(e.target.checked)}
                />
                <span>Pin to Notes</span>
              </label>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Customer Documents & Uploads */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden mb-6">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-amber-50 rounded-lg text-[#946c09]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="15" cy="19" r="2" />
                <path d="M20.9 19.8A2 2 0 0 0 22 18V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h5.1" />
                <path d="M15 11v-1" />
                <path d="M15 17v-2" />
              </svg>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  Customer Documents &amp; Uploads
                </h3>
                <button
                  type="button"
                  onClick={() => showToast('Full document vault opened')}
                  className="text-[11px] text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                >
                  View all
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Manage identity proofs, loan agreement papers, premise photos, and promissory notes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#f7d046] hover:bg-[#ecc135] text-[#0f172a] border border-[#d4af37]/30 rounded-lg text-xs font-bold shadow-2xs transition cursor-pointer active:scale-[0.98]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 13v8" />
              <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
              <path d="m8 17 4-4 4 4" />
            </svg>
            <span>Upload Document</span>
          </button>
        </div>

        {/* Documents Table List */}
        <div className="overflow-x-auto w-full max-w-full">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-5 tracking-wider uppercase text-[10px]">Document</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px]">Uploaded By</th>
                <th className="py-2.5 px-4 tracking-wider uppercase text-[10px]">Upload Date</th>
                <th className="py-2.5 px-5 tracking-wider uppercase text-[10px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 px-5 text-center text-xs text-slate-400">
                    No KYC or collateral documents uploaded for this borrower yet.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/50 transition">
                  <td className="py-3 px-5">
                    <div className="flex items-center space-x-3">
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${
                          doc.iconType === 'pdf'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : doc.iconType === 'image'
                            ? 'bg-teal-50 text-teal-700 border-teal-200'
                            : doc.iconType === 'user'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-cyan-50 text-cyan-700 border-cyan-200'
                        }`}
                      >
                        {doc.iconType === 'pdf' ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                            <path d="m9 15 2 2 4-4" />
                          </svg>
                        ) : doc.iconType === 'image' ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                            <circle cx="9" cy="9" r="2" />
                            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                          </svg>
                        ) : doc.iconType === 'user' ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M18 21a6 6 0 0 0-12 0" />
                            <circle cx="12" cy="11" r="4" />
                            <rect width="18" height="18" x="3" y="3" rx="2" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                            <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
                            <path d="M12 17.5v-11" />
                          </svg>
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-slate-900">{doc.title}</div>
                        <div className="text-[10px] text-slate-400">
                          {doc.type} • {doc.size}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{doc.uploadedBy}</td>
                  <td className="py-3 px-4 text-slate-500">{doc.uploadDate}</td>
                  <td className="py-3 px-5 text-right">
                    <div className="inline-flex items-center space-x-2 text-slate-400">
                      <button
                        type="button"
                        onClick={() => showToast(`Previewing ${doc.title}`)}
                        className="p-1 hover:text-slate-800 transition cursor-pointer"
                        title="View Document"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => showToast(`Downloading ${doc.title}`)}
                        className="p-1 hover:text-slate-800 transition cursor-pointer"
                        title="Download"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 15V3" />
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <path d="m7 10 5 5 5-5" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDocument(doc.id, doc.title)}
                        className="p-1 hover:text-rose-600 transition cursor-pointer"
                        title="Delete"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          <line x1="10" x2="10" y1="11" y2="17" />
                          <line x1="14" x2="14" y1="11" y2="17" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#d4af37]">payments</span>
                <h3 className="font-bold text-slate-900 text-base">Record Payment</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Borrower</label>
                <div className="text-sm font-bold text-slate-900 mt-0.5">{activeBorrower.name}</div>
              </div>

              {displayAdvances.length > 1 && (
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 uppercase">Target Advance</label>
                  <select
                    value={selectedPayAdvanceId}
                    onChange={(e) => {
                      const advId = e.target.value;
                      setSelectedPayAdvanceId(advId);
                      setPaymentError(null);
                      const chosen = displayAdvances.find((a) => a.advanceId === advId);
                      if (chosen) {
                        setPaymentAmount(String(Math.round(chosen.outstandingTotal)));
                      }
                    }}
                    className="w-full h-10 mt-1 px-3 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  >
                    {displayAdvances.map((adv) => (
                      <option key={adv.id} value={adv.advanceId} disabled={adv.outstandingTotal <= 0}>
                        {adv.advanceId} (Remaining: ₹{adv.outstandingTotal.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Payment Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={paymentAmount}
                  onChange={(e) => {
                    setPaymentAmount(e.target.value);
                    setPaymentError(null);
                  }}
                  className="w-full h-10 mt-1 px-3 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  placeholder="Enter amount"
                  required
                />
              </div>

              {paymentError && (
                <div className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {paymentError}
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Note / Settlement Method</label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full h-10 mt-1 px-3 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  placeholder="e.g. Bank Transfer / UPI / Cash"
                />
              </div>

              <div className="flex items-center justify-end gap-2 mt-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPayment}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#f7d046] hover:bg-[#ecc135] text-[#0f172a] border border-[#d4af37]/30 shadow-xs transition cursor-pointer active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmittingPayment ? 'Recording...' : 'Confirm Payout Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#d4af37]">upload_file</span>
                <h3 className="font-bold text-slate-900 text-base">Upload Document</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Document Title</label>
                <input
                  type="text"
                  value={uploadDocTitle}
                  onChange={(e) => setUploadDocTitle(e.target.value)}
                  className="w-full h-10 mt-1 px-3 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  placeholder="e.g. Identity Proof / Rental Lease Agreement"
                  required
                />
              </div>

              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:border-[#d4af37] transition cursor-pointer bg-slate-50">
                <span className="material-symbols-outlined text-3xl text-slate-400">cloud_upload</span>
                <span className="text-xs font-semibold text-slate-700 mt-2">Click to select file</span>
                <span className="text-[10px] text-slate-400 mt-0.5">PDF, PNG, JPG up to 10MB</span>
              </div>

              <div className="flex items-center justify-end gap-2 mt-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#f7d046] hover:bg-[#ecc135] text-[#0f172a] border border-[#d4af37]/30 shadow-xs transition cursor-pointer active:scale-[0.98]"
                >
                  Upload &amp; Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Borrower & Terms Modal */}
      <EditBorrowerModal
        borrower={isEditModalOpen ? activeBorrower : null}
        onClose={() => setIsEditModalOpen(false)}
        onSaved={showToast}
      />

      {/* Merge People Modal */}
      {showMergeModal && (() => {
        const candidates = borrowers.filter(
          (b) =>
            b.id !== activeBorrower.id &&
            (!mergeSearch.trim() ||
              b.name.toLowerCase().includes(mergeSearch.toLowerCase().trim()) ||
              (b.phone || '').toLowerCase().includes(mergeSearch.toLowerCase().trim()) ||
              (b.borrowerId || '').toLowerCase().includes(mergeSearch.toLowerCase().trim()))
        );
        const selectedTarget = borrowers.find((b) => b.id === selectedMergeId) || null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">Merge Two People</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select a person to merge into <strong>{activeBorrower.name}</strong>. Both people&apos;s loans stay intact as separate advances.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMergeModal(false)}
                  className="text-slate-400 hover:text-slate-700 text-lg leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Primary Person (Keep)</span>
                  <span className="font-bold text-slate-900">{activeBorrower.name}</span>
                  <span className="text-slate-500 ml-2">{activeBorrower.borrowerId || activeBorrower.phone || ''}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  Primary
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1.5">
                  Search &amp; Select Person to Merge Into {activeBorrower.name}
                </label>
                <input
                  type="text"
                  value={mergeSearch}
                  onChange={(e) => setMergeSearch(e.target.value)}
                  placeholder="Type name, phone, or ID..."
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                />
                <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {candidates.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-400">No matching borrowers available to merge.</p>
                  ) : (
                    candidates.map((c) => {
                      const isSel = selectedMergeId === c.id;
                      const out = Math.max(0, c.totalReceivable - c.receivedAmount);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedMergeId(c.id)}
                          className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                            isSel ? 'bg-amber-50/90' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{c.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {c.borrowerId || 'Member'} {c.phone ? `• ${c.phone}` : ''} • {(c.advances?.length || 1)} loan(s)
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <AmountDisplay amount={out} privacyMode={privacyMode} size="xs" />
                            <span className="block text-[10px] text-slate-400">Outstanding</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {selectedTarget && (
                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">Merge Preview</p>
                  <p className="text-[11px]">
                    <strong>{selectedTarget.name}</strong> will be archived and their {(selectedTarget.advances?.length || 1)} loan(s) will be added under <strong>{activeBorrower.name}</strong>. You can Unmerge anytime.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowMergeModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedTarget}
                  onClick={() => {
                    if (!selectedTarget) return;
                    mergeBorrowers(activeBorrower.id, selectedTarget.id);
                    setShowMergeModal(false);
                    showToast(`Merged ${selectedTarget.name} into ${activeBorrower.name}`);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0f172a] hover:bg-slate-800 text-white disabled:opacity-40 cursor-pointer"
                >
                  Confirm Merge
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Unmerge People Modal (Option A: Undo Merge Only) */}
      {showUnmergeModal && (() => {
        const mergedPeople = allBorrowers.filter((b) => b.mergedIntoBorrowerId === activeBorrower.id);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">Unmerge People</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Restore a merged person back into their own separate borrower record with their loans.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUnmergeModal(false)}
                  className="text-slate-400 hover:text-slate-700 text-lg leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {mergedPeople.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-400">No merged people attached.</p>
                ) : (
                  mergedPeople.map((mp) => (
                    <div key={mp.id} className="p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{mp.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {mp.borrowerId || 'Member'} • Merged {mp.mergedAt ? new Date(mp.mergedAt).toLocaleDateString('en-IN') : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          unmergeBorrower(activeBorrower.id, mp.id);
                          setShowUnmergeModal(false);
                          showToast(`Unmerged ${mp.name} back into a separate borrower.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                      >
                        Unmerge
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
