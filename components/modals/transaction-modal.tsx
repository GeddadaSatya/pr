'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { useFinance } from '@/components/context/finance-context';
import { uploadReceiptImage } from '@/lib/supabase/storage';
import { LedgerType, BorrowerLoan } from '@/lib/types';
import { toLocalIsoDate } from '@/lib/date-utils';
import { parseDaysAway } from '@/lib/due-aggregator';

function getOneMonthFromTodayIso(): string {
  const now = new Date();
  const targetYear = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
  const targetMonth = (now.getMonth() + 1) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(now.getDate(), maxDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function TransactionModal() {
  const { isModalOpen, modalType, modalInitialData } = useFinance();
  if (!isModalOpen) return null;
  const modalKey = `${modalType}-${modalInitialData?.loanPrefill?.borrowerId || ''}-${modalInitialData?.title || ''}`;
  return <TransactionModalBody key={modalKey} />;
}

function TransactionModalBody() {
  const { modalType, closeModal, addExpense, addPayable, addBorrower, addAdvanceToBorrower, borrowers, addPeerReceivable, addNote, modalInitialData } = useFinance();
  const prefill = modalInitialData?.loanPrefill;

  const [title, setTitle] = useState(prefill?.borrowerName || modalInitialData?.title || '');
  const [amount, setAmount] = useState(modalInitialData?.amount || '');
  const [type, setType] = useState<LedgerType>(modalType);
  const [category, setCategory] = useState(modalInitialData?.category || 'Dining');
  const [paidWith, setPaidWith] = useState('HDFC Bank Regalia Gold');
  const [dueDate, setDueDate] = useState(modalType === 'loan' ? getOneMonthFromTodayIso() : '');
  const [loanContact, setLoanContact] = useState(prefill?.borrowerPhone || '');
  const [loanPaymentMode, setLoanPaymentMode] = useState('Bank / UPI Transfer');
  const [loanRate, setLoanRate] = useState('1.5');
  const [loanInterestType, setLoanInterestType] = useState('Simple Monthly');
  const [loanDuration, setLoanDuration] = useState('12');
  const [noteText, setNoteText] = useState('');
  const [pinToNotes, setPinToNotes] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [selectedBorrowerId, setSelectedBorrowerId] = useState<string | null>(prefill?.borrowerId || null);
  const [showBorrowerDropdown, setShowBorrowerDropdown] = useState(false);
  const [duplicateChoice, setDuplicateChoice] = useState<'unset' | 'club' | 'separate'>(prefill?.borrowerId ? 'club' : 'unset');
  const [showSubmitDuplicateConfirm, setShowSubmitDuplicateConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptPreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      // Upload to Supabase Storage receipts bucket
      try {
        const { url } = await uploadReceiptImage(file);
        if (url) {
          setReceiptPreview(url);
        }
      } catch {}
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (savedFeedback) return;
    const numAmount = parseFloat(amount) || 0;
    if (!title || numAmount <= 0) return;

    const today = new Date();
    const todayKey = toLocalIsoDate(today);
    const todayGroup = today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    const trimmedNote = noteText.trim();

    if (type === 'expense') {
      addExpense({
        title,
        subtitle: trimmedNote || 'Manual transaction entry',
        category,
        paidWith,
        amount: numAmount,
        receiptUrl: receiptPreview || undefined,
        dateTime: 'Today, Just now',
        dateKey: todayKey,
        dateGroup: todayGroup,
      });
    } else if (type === 'due') {
      const daysAway = parseDaysAway(dueDate);
      const isUrgentDue = daysAway !== null && daysAway <= 3;
      addPayable({
        creditorName: title,
        invoiceNote: trimmedNote || 'Pending bill / Due payment',
        amount: numAmount,
        dueDate: dueDate || 'Due soon',
        urgencyBadge:
          daysAway === null
            ? 'Manual Entry'
            : daysAway < 0
            ? 'Overdue'
            : daysAway === 0
            ? 'Due Today'
            : isUrgentDue
            ? `Due in ${daysAway}d`
            : 'Scheduled',
        statusLabel: isUrgentDue ? 'Due Soon' : 'Scheduled',
      });
    } else if (type === 'loan') {
      const words = title.trim().split(' ').filter(Boolean);
      const initials =
        words.length > 1
          ? `${words[0][0]}${words[1][0]}`.toUpperCase()
          : (words[0] || 'LN').slice(0, 2).toUpperCase();
      const parsedRate = parseFloat(loanRate);
      const rate = Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate : 1.5;
      const parsedDur = parseInt(loanDuration, 10);
      const duration = Number.isFinite(parsedDur) && parsedDur >= 1 ? parsedDur : 12;
      const monthlyInterest = numAmount * (rate / 100);
      const isCompound = loanInterestType === 'Compound Monthly';
      const totalExpected = isCompound
        ? Math.round(numAmount * Math.pow(1 + rate / 100, duration))
        : Math.round(numAmount + monthlyInterest * duration);
      const isBullet = loanInterestType === 'Interest-Only Monthly (Principal at End)';
      const firstDueAmount = isBullet
        ? duration === 1
          ? numAmount + monthlyInterest
          : monthlyInterest
        : Math.round(totalExpected / duration);

      const exactMatch = borrowers.find(
        (b) => b.name.trim().toLowerCase() === title.trim().toLowerCase()
      );

      // Submit-time duplicate gate if user typed an exact matching name without choosing
      if (!selectedBorrowerId && exactMatch && duplicateChoice === 'unset') {
        setShowSubmitDuplicateConfirm(true);
        return;
      }

      if (selectedBorrowerId) {
        addAdvanceToBorrower(selectedBorrowerId, {
          principalAmount: numAmount,
          interestRate: rate,
          interestRatePeriod: loanInterestType.includes('Yearly') ? '/ year' : '/ month',
          tenureMonths: duration,
          totalReceivable: totalExpected,
          nextDueAmount: Math.round(firstDueAmount),
          nextDueDate: dueDate || getOneMonthFromTodayIso(),
          paymentMode: loanPaymentMode,
          contractType: loanInterestType,
          noteText: trimmedNote || `${loanInterestType} loan at ${rate}% interest for ${duration} months.`,
        });
      } else {
        const newBorrower: BorrowerLoan = {
          id: `borrower-${Date.now()}`,
          name: title.trim(),
          initials: initials || 'LN',
          avatarBg: 'bg-[#0f172a]',
          avatarText: 'text-[#d4af37]',
          badgeNumber: borrowers.length + 1,
          contactOrNote: loanContact.trim() || 'Direct Personal Loan',
          phone: loanContact.trim() || undefined,
          principalAmount: numAmount,
          paymentMode: loanPaymentMode,
          paymentModeIcon: loanPaymentMode.includes('Cheque')
            ? 'history_edu'
            : loanPaymentMode.includes('Cash')
            ? 'handshake'
            : 'account_balance',
          dateGiven: 'Today, Just now',
          interestRate: rate,
          interestRatePeriod: loanInterestType.includes('Yearly') ? '/ year' : '/ month',
          payoutFrequency: loanInterestType,
          repaymentMode: isBullet ? 'interest_only_bullet' : 'equal_installments',
          tenureMonths: duration,
          termLabel: `${duration}-Month Term`,
          nextDueDate: dueDate || getOneMonthFromTodayIso(),
          nextDueAmount: Math.round(firstDueAmount),
          dueCountdownText: '30 Days Remaining',
          dueCountdownType: 'normal',
          receivedAmount: 0,
          totalReceivable: totalExpected,
          progressPercent: 0,
          status: 'active',
          statusLabel: 'Active & Paying',
          contractType: loanInterestType,
          priorityTag: 'Active Loan',
          settlementChannel: loanPaymentMode,
          noteTitle: 'Agreement Note',
          noteText: trimmedNote || `${loanInterestType} loan at ${rate}% interest for ${duration} months.`,
        };

        addBorrower(newBorrower);
      }
    } else if (type === 'receive') {
      addPeerReceivable({
        friendName: title,
        amount: numAmount,
        dateGiven: 'Today',
        paymentMethod: paidWith || 'UPI Transfer',
        note: trimmedNote || (category !== 'Dining' && category !== '' ? category : 'Friend advance'),
      });
    }

    if (trimmedNote || pinToNotes) {
      addNote({
        title: `${title}: ${type === 'due' ? 'Payable Note' : type === 'loan' ? 'Loan Follow-up' : type === 'receive' ? 'Friend Advance' : 'Expense Memo'}`,
        content: trimmedNote || `₹${numAmount.toLocaleString('en-IN')} logged under ${category}.`,
        category: type === 'due' ? 'bill_tax' : type === 'loan' || type === 'receive' ? 'loan_followup' : 'general',
        isPinned: pinToNotes,
        isAlertOn: false,
        isArchived: false,
        dueDate: dueDate || undefined,
        linkedEntityType: type === 'due' ? 'payable' : type === 'loan' || type === 'receive' ? 'borrower' : 'expense',
        linkedEntityLabel: `${title} • ${type === 'due' ? 'Payable' : type === 'loan' ? 'Loan' : type === 'receive' ? 'Friend Advance' : 'Expense'}`,
      });
    }

    setShowBorrowerDropdown(false);
    setShowSubmitDuplicateConfirm(false);
    setSavedFeedback(true);
    setTimeout(() => {
      closeModal();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg max-h-[90vh] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header (Fixed at Top) */}
        <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#b48e28] text-2xl">
              receipt_long
            </span>
            <span className="font-headline-sm text-slate-900 font-semibold">
              New Ledger Entry
            </span>
          </div>
          <button
            onClick={closeModal}
            className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 min-h-0 px-5 sm:px-6 py-4 flex flex-col gap-3">
        {/* Quick Add Context Notice */}
        {modalInitialData?.source === 'quick-add' && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-900 text-xs animate-in fade-in shrink-0">
            <span className="material-symbols-outlined text-amber-600 text-base">category</span>
            <span>
              <strong>Category Required:</strong> Please choose a category below to finish saving your quick entry.
            </span>
          </div>
        )}

        {/* Modal Form */}
        <form id="transaction-modal-form" onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="relative">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] text-slate-600 uppercase font-semibold">
                {type === 'receive' ? "Friend's Name" : type === 'due' ? 'Creditor / Bill Name' : type === 'loan' ? 'Borrower Full Name' : 'Entry Title / Person'}
              </label>
              {type === 'loan' && selectedBorrowerId && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-[#d4af37]/20 text-amber-900 dark:text-[#f3d273] text-[10px] font-bold">
                  Clubbing to Existing Member
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBorrowerId(null);
                      setDuplicateChoice('unset');
                    }}
                    className="ml-1 text-amber-800 dark:text-[#f3d273] hover:text-amber-950 cursor-pointer"
                    title="Clear linked member"
                  >
                    ×
                  </button>
                </span>
              )}
              {type === 'loan' && !selectedBorrowerId && duplicateChoice === 'separate' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 text-[10px] font-bold">
                  Creating Separate Member
                  <button
                    type="button"
                    onClick={() => setDuplicateChoice('unset')}
                    className="ml-1 hover:opacity-75 cursor-pointer"
                    title="Change member option"
                  >
                    ×
                  </button>
                </span>
              )}
              {type === 'loan' &&
                !selectedBorrowerId &&
                duplicateChoice === 'unset' &&
                title.trim().length > 0 &&
                !borrowers.some((b) => b.name.toLowerCase().includes(title.trim().toLowerCase())) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                    New Member
                  </span>
                )}
            </div>
            <input
              required
              value={title}
              onFocus={() => {
                if (type === 'loan' && !selectedBorrowerId && duplicateChoice !== 'separate') {
                  setShowBorrowerDropdown(true);
                }
              }}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                if (type === 'loan') {
                  setSelectedBorrowerId(null);
                  setDuplicateChoice('unset');
                  setShowSubmitDuplicateConfirm(false);
                  setShowBorrowerDropdown(true);
                }
              }}
              className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
              placeholder={
                type === 'expense'
                  ? 'e.g. Airline tickets or Executive dinner'
                  : type === 'due'
                  ? 'e.g. Marcus Vance (Vendor Equipment)'
                  : type === 'receive'
                  ? 'e.g. Rahul Sharma or Priya'
                  : 'Type to search existing borrower or enter new name...'
              }
              type="text"
            />

            {/* Type & Search Dropdown for Existing Borrowers */}
            {type === 'loan' && showBorrowerDropdown && !selectedBorrowerId && duplicateChoice !== 'separate' && (() => {
              const q = title.trim().toLowerCase();
              const matches = borrowers.filter(
                (b) =>
                  !q ||
                  b.name.toLowerCase().includes(q) ||
                  (b.phone || '').toLowerCase().includes(q) ||
                  (b.borrowerId || '').toLowerCase().includes(q)
              );
              if (matches.length === 0) return null;
              return (
                <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 z-30">
                  {matches.slice(0, 6).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBorrowerId(b.id);
                        setTitle(b.name);
                        if (b.phone) setLoanContact(b.phone);
                        setDuplicateChoice('club');
                        setShowBorrowerDropdown(false);
                        setShowSubmitDuplicateConfirm(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-amber-50/70 flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">{b.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {b.borrowerId || 'Member'} {b.phone ? `• ${b.phone}` : ''}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-semibold shrink-0">
                        Add Loan to Member
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Inline + Submit-time Duplicate Member Warning */}
            {type === 'loan' && !selectedBorrowerId && (() => {
              const exactMatch = borrowers.find(
                (b) => b.name.trim().toLowerCase() === title.trim().toLowerCase()
              );
              if (!exactMatch || duplicateChoice === 'separate') return null;
              return (
                <div
                  className={`mt-2 p-2.5 rounded-xl border text-xs ${
                    showSubmitDuplicateConfirm
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm">warning</span>
                    <span>
                      {showSubmitDuplicateConfirm
                        ? `Confirm before saving: "${exactMatch.name}" already exists!`
                        : `Member already exists: ${exactMatch.name} (${exactMatch.borrowerId || exactMatch.phone || 'Active'})`}
                    </span>
                  </p>
                  <p className="text-[11px] mt-0.5 opacity-90">
                    Club this as a new separate advance under {exactMatch.name}, or create a separate member card?
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBorrowerId(exactMatch.id);
                        if (exactMatch.phone) setLoanContact(exactMatch.phone);
                        setDuplicateChoice('club');
                        setShowBorrowerDropdown(false);
                        setShowSubmitDuplicateConfirm(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0f172a] text-white text-[11px] font-bold hover:bg-slate-800 cursor-pointer"
                    >
                      Club to Existing Member (Add ADV)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateChoice('separate');
                        setShowBorrowerDropdown(false);
                        setShowSubmitDuplicateConfirm(false);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      Create Separate Member
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                Amount (₹ INR)
              </label>
              <input
                required
                step="any"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all font-mono"
                placeholder="0.00"
                type="number"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                Ledger Type
              </label>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as LedgerType;
                  setType(nextType);
                  if (nextType === 'loan' && !dueDate) {
                    setDueDate(getOneMonthFromTodayIso());
                  }
                }}
                className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all cursor-pointer"
              >
                <option value="expense">Log Expense</option>
                <option value="due">Log Payable / Debt</option>
                <option value="receive">Log Friend Owes You</option>
                <option value="loan">Log Loan Given</option>
              </select>
            </div>
          </div>

          {type === 'expense' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all cursor-pointer"
                >
                  <option value="Dining">Dining</option>
                  <option value="Travel">Travel</option>
                  <option value="Hardware">Hardware</option>
                  <option value="Wellness">Wellness</option>
                  <option value="Travel & Logistics">Travel &amp; Logistics</option>
                  <option value="Tech & Infra">Tech &amp; Infra</option>
                  <option value="Executive Dining">Executive Dining</option>
                  <option value="Legal & Retainers">Legal &amp; Retainers</option>
                  <option value="Client Hosting">Client Hosting</option>
                  <option value="Utilities & Comm">Utilities &amp; Comm</option>
                  <option value="Miscellaneous">Miscellaneous</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                  Payment Method
                </label>
                <input
                  value={paidWith}
                  onChange={(e) => setPaidWith(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
                  placeholder="e.g. HDFC Regalia or UPI"
                />
              </div>
            </div>
          )}

          {type === 'receive' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                  Purpose / Note (Optional)
                </label>
                <input
                  value={category === 'Dining' ? '' : category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
                  placeholder="e.g. Lunch split, Cab, Advance"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                  How Given (Method)
                </label>
                <input
                  value={paidWith}
                  onChange={(e) => setPaidWith(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
                  placeholder="e.g. UPI, Cash, Card"
                />
              </div>
            </div>
          )}

          {type === 'loan' && (
            <div className="space-y-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                    Borrower Phone / Email
                  </label>
                  <input
                    value={loanContact}
                    onChange={(e) => setLoanContact(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] transition-all"
                    placeholder="+91 98765 43210"
                    type="text"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                    Payment Mode
                  </label>
                  <select
                    value={loanPaymentMode}
                    onChange={(e) => setLoanPaymentMode(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] transition-all cursor-pointer"
                  >
                    <option>Bank / UPI Transfer</option>
                    <option>Cheque</option>
                    <option>Cash in Hand (Witnessed)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                    Interest Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={loanRate}
                    onChange={(e) => setLoanRate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#d4af37] transition-all"
                    placeholder="1.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                    Interest Type
                  </label>
                  <select
                    value={loanInterestType}
                    onChange={(e) => setLoanInterestType(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] transition-all cursor-pointer"
                  >
                    <option>Simple Monthly</option>
                    <option>Compound Monthly</option>
                    <option value="Interest-Only Monthly (Principal at End)">
                      Interest-Only
                    </option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                    Duration (Months)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={loanDuration}
                    onChange={(e) => setLoanDuration(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#d4af37] transition-all"
                    placeholder="12"
                  />
                </div>
              </div>

              {(parseFloat(amount) || 0) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
                  <span className="text-slate-500 font-medium">
                    1st Month Interest:{' '}
                    <strong className="text-[#9a761e] dark:text-[#f3d273]">
                      ₹{Math.round((parseFloat(amount) || 0) * ((parseFloat(loanRate) || 0) / 100)).toLocaleString('en-IN')}/mo
                    </strong>
                  </span>
                  <span className="text-slate-500 font-medium">
                    Est. Total Back:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      ₹
                      {(loanInterestType === 'Compound Monthly'
                        ? Math.round((parseFloat(amount) || 0) * Math.pow(1 + (parseFloat(loanRate) || 0) / 100, parseInt(loanDuration, 10) || 12))
                        : Math.round((parseFloat(amount) || 0) + (parseFloat(amount) || 0) * ((parseFloat(loanRate) || 0) / 100) * (parseInt(loanDuration, 10) || 12))
                      ).toLocaleString('en-IN')}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {(type === 'due' || type === 'loan') && (
            <div>
              <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
                Due Date / Terms (Optional)
              </label>
              <input
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
                type="date"
              />
            </div>
          )}

          {/* Synced Note + Pin to Notes & Memos */}
          <div className="space-y-2">
            <label className="text-[11px] text-slate-600 uppercase block font-semibold">
              Note / Memo (Syncs to Notes &amp; Memos)
            </label>
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#d4af37] focus:bg-white transition-all"
              placeholder="e.g. Customer promised to pay next week..."
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pinToNotes}
                onChange={(e) => setPinToNotes(e.target.checked)}
                className="rounded border-slate-300 text-[#d4af37] focus:ring-[#d4af37]"
              />
              <span>Pin this note to Notes &amp; Memos</span>
            </label>
          </div>

          {/* Receipt / Camera Upload Component */}
          <div>
            <label className="text-[11px] text-slate-600 uppercase block mb-1 font-semibold">
              Receipt / Bill Photo (Free Upload)
            </label>

            {/* Hidden native inputs for mobile camera and desktop file browser */}
            <input
              type="file"
              ref={cameraInputRef}
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {!receiptPreview ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex-1 py-2.5 px-3 rounded-lg border border-dashed border-slate-300 hover:border-[#d4af37] bg-slate-50 hover:bg-[#fef9e7]/50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg text-[#b48e28]">
                    photo_camera
                  </span>
                  <span>Take Camera Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 px-3 rounded-lg border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg text-slate-500">
                    upload_file
                  </span>
                  <span>Upload File / Invoice</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3">
                  <Image
                    src={receiptPreview}
                    alt="Receipt preview"
                    width={48}
                    height={48}
                    className="w-12 h-12 object-cover rounded border border-slate-200"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-800">
                      Receipt Attached
                    </span>
                    <span className="text-[10px] text-emerald-600 font-medium">
                      Ready to store in Supabase
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptPreview(null)}
                  className="text-xs text-red-600 hover:text-red-800 font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

        </form>
        </div>

        {/* Sticky Modal Footer */}
        <div className="flex items-center justify-end gap-2 px-5 sm:px-6 py-3.5 border-t border-slate-100 bg-white dark:bg-[#0f172a] shrink-0">
          <button
            onClick={closeModal}
            className="px-4 py-2 rounded-lg text-slate-600 text-xs font-semibold hover:text-slate-900 cursor-pointer"
            type="button"
          >
            Cancel
          </button>
          <button
            form="transaction-modal-form"
            disabled={savedFeedback}
            className="px-5 py-2 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-60"
            type="submit"
          >
            {savedFeedback ? 'Saved ✓' : 'Save to Ledger'}
          </button>
        </div>
      </div>
    </div>
  );
}
