'use client';

import React, { useState, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useFinance } from '@/components/context/finance-context';
import { BorrowerDetailView } from './borrower-detail-view';
import { AmountDisplay } from '@/components/ui/amount-display';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import { EditBorrowerModal } from '@/components/modals/edit-entry-modal';
import { computeBorrowerCombinedDue, parseDaysAway } from '@/lib/due-aggregator';
import type { BorrowerLoan } from '@/lib/types';
import { CombinedSettleModal, CombinedSettleTarget } from './combined-settle-modal';
import { downloadCsvFile } from '@/lib/csv-export';
import { toLocalIsoDate } from '@/lib/date-utils';
import {
  DateFilterDropdown,
  DateFilterValue,
  matchesDateFilter,
} from '@/components/ui/date-filter-dropdown';

export type { BorrowerLoan } from '@/lib/types';

export function LoansInterestView() {
  const { privacyMode, borrowers, recordLoanRepayment, openModal } = useFinance();

  // Selected Borrower for Dossier / Customer Profile View
  const [selectedBorrower, setSelectedBorrower] = useState<BorrowerLoan | null>(null);
  const [editingBorrower, setEditingBorrower] = useState<BorrowerLoan | null>(null);
  const [settleTarget, setSettleTarget] = useState<CombinedSettleTarget | null>(null);
  const [showLedgerDirectly, setShowLedgerDirectly] = useState(false);

  // View Mode: 'cards' or 'table'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'grace'>('all');
  const [upcomingFilter, setUpcomingFilter] = useState<'all' | 'critical' | 'week' | 'extended'>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ type: 'all' });
  const [loansPage, setLoansPage] = useState(1);
  const LOANS_PER_PAGE = 25;

  // Interactive Calculator State (starts clean and resets to default on reload)
  const [simPrincipal, setSimPrincipal] = useState<string>('');
  const [simRate, setSimRate] = useState<string>('');
  const [simInterestAmount, setSimInterestAmount] = useState<string>('');
  const [simTenure, setSimTenure] = useState<string>('');
  const [isCompound, setIsCompound] = useState<boolean>(false);
  const [isBulletInterestOnly, setIsBulletInterestOnly] = useState<boolean>(false);
  const [showSchedule, setShowSchedule] = useState<boolean>(false);
  const [lastEdited, setLastEdited] = useState<'rate' | 'amount'>('rate');

  // Parsed numeric values for calculation
  const parsedPrincipal = useMemo(() => {
    if (!simPrincipal.trim()) return 0;
    const clean = simPrincipal.replace(/[^0-9.]/g, '');
    return clean ? parseFloat(clean) : 0;
  }, [simPrincipal]);

  const parsedRate = useMemo(() => {
    if (!simRate.trim()) return 0;
    const clean = simRate.replace(/[^0-9.]/g, '');
    return clean ? parseFloat(clean) : 0;
  }, [simRate]);

  const parsedTenure = useMemo(() => {
    if (!simTenure.trim()) return 0;
    const clean = simTenure.replace(/[^0-9]/g, '');
    return clean ? parseInt(clean, 10) : 0;
  }, [simTenure]);

  // Synchronized Input Handlers
  const handlePrincipalChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setSimPrincipal(clean);
    const P = clean ? parseFloat(clean) : 0;

    if (P > 0) {
      if (lastEdited === 'amount') {
        const amt = simInterestAmount ? parseFloat(simInterestAmount) : 0;
        if (amt > 0) {
          const r = (amt / P) * 100;
          setSimRate(r % 1 === 0 ? r.toString() : parseFloat(r.toFixed(2)).toString());
        }
      } else {
        const r = simRate ? parseFloat(simRate) : 0;
        if (r > 0) {
          const amt = P * (r / 100);
          setSimInterestAmount(amt % 1 === 0 ? amt.toString() : parseFloat(amt.toFixed(2)).toString());
        }
      }
    }
  };

  const handleRateChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    setSimRate(clean);
    setLastEdited('rate');
    const r = clean ? parseFloat(clean) : 0;
    const P = parsedPrincipal;

    if (P > 0 && r > 0) {
      const amt = P * (r / 100);
      setSimInterestAmount(amt % 1 === 0 ? amt.toString() : parseFloat(amt.toFixed(2)).toString());
    } else if (!clean || r === 0) {
      setSimInterestAmount('');
    }
  };

  const handleInterestAmountChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    setSimInterestAmount(clean);
    setLastEdited('amount');
    const amt = clean ? parseFloat(clean) : 0;
    const P = parsedPrincipal;

    if (P > 0 && amt > 0) {
      const r = (amt / P) * 100;
      setSimRate(r % 1 === 0 ? r.toString() : parseFloat(r.toFixed(2)).toString());
    } else if (!clean || amt === 0) {
      setSimRate('');
    }
  };

  // Handle Reset Calculator (clears all calculator inputs & resets to Simple interest)
  const handleResetCalculator = () => {
    setSimPrincipal('');
    setSimRate('');
    setSimInterestAmount('');
    setSimTenure('');
    setIsCompound(false);
    setShowSchedule(false);
    setLastEdited('rate');
    showToast('Calculator reset to Simple Interest');
  };

  // Notification Toast
  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // Month-by-month Compounding & Schedule Breakdown
  const monthlySchedule = useMemo(() => {
    const P = parsedPrincipal;
    const r = parsedRate / 100;
    const m = Math.min(Math.max(parsedTenure, 0), 60);

    if (P === 0 || m === 0) {
      return {
        rows: [],
        firstMonthInterest: 0,
        lastMonthInterest: 0,
        lastMonthInterestOnInterest: 0,
        totalInterestOnInterest: 0,
        totalBaseInterest: 0,
      };
    }

    const schedule: Array<{
      month: number;
      opening: number;
      baseInterest: number;
      interestOnInterest: number;
      monthTotalInterest: number;
      closing: number;
    }> = [];

    let currentBalance = P;
    const baseInterest = P * r;

    for (let i = 1; i <= m; i++) {
      const opening = isCompound ? currentBalance : P;
      const accruedPreviousInterest = Math.max(0, currentBalance - P);
      const interestOnInterest = isCompound ? accruedPreviousInterest * r : 0;
      const monthTotalInterest = baseInterest + interestOnInterest;
      const closing = isCompound ? opening + monthTotalInterest : P + (baseInterest * i);
      currentBalance = closing;

      schedule.push({
        month: i,
        opening,
        baseInterest,
        interestOnInterest,
        monthTotalInterest,
        closing,
      });
    }

    const firstMonthInterest = schedule[0]?.monthTotalInterest || 0;
    const lastMonth = schedule[schedule.length - 1];
    const lastMonthInterest = lastMonth?.monthTotalInterest || 0;
    const lastMonthInterestOnInterest = lastMonth?.interestOnInterest || 0;
    const totalInterestOnInterest = schedule.reduce((sum, item) => sum + item.interestOnInterest, 0);
    const totalBaseInterest = baseInterest * m;

    return {
      rows: schedule,
      firstMonthInterest,
      lastMonthInterest,
      lastMonthInterestOnInterest,
      totalInterestOnInterest,
      totalBaseInterest,
    };
  }, [parsedPrincipal, parsedRate, parsedTenure, isCompound]);

  // Calculator Math
  const calcResults = useMemo(() => {
    const P = parsedPrincipal;
    const r = parsedRate / 100;
    const m = parsedTenure;

    if (P === 0 || m === 0) {
      return {
        monthly: 0,
        totalInterest: 0,
        gross: P,
      };
    }

    let monthly = 0;
    let totalInterest = 0;
    let gross = P;

    if (!isCompound) {
      monthly = P * r;
      totalInterest = monthly * m;
      gross = P + totalInterest;
    } else {
      gross = P * Math.pow(1 + r, m);
      totalInterest = Math.max(0, gross - P);
      monthly = totalInterest / m;
    }

    return {
      monthly,
      totalInterest,
      gross,
    };
  }, [parsedPrincipal, parsedRate, parsedTenure, isCompound]);

  // Download Month-by-Month Loan Schedule in PDF
  const handleDownloadPDF = async () => {
    if (isDownloadingPdf) return;
    if (parsedPrincipal <= 0 || parsedTenure <= 0) {
      showToast('Please enter Loan Amount and Duration first');
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const doc = new jsPDF();
      const P = parsedPrincipal;
      const m = parsedTenure;

      // Load and add brand logo in top right header
      try {
        const logoData = await new Promise<string | null>((resolve) => {
          const logoImg = new Image();
          logoImg.crossOrigin = 'anonymous';
          const timer = setTimeout(() => resolve(null), 1500);
          logoImg.onload = () => {
            clearTimeout(timer);
            try {
              const canvas = document.createElement('canvas');
              canvas.width = logoImg.width;
              canvas.height = logoImg.height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                const r = 50; // smooth rounded corners on brand emblem
                ctx.beginPath();
                ctx.moveTo(r, 0);
                ctx.lineTo(canvas.width - r, 0);
                ctx.quadraticCurveTo(canvas.width, 0, canvas.width, r);
                ctx.lineTo(canvas.width, canvas.height - r);
                ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - r, canvas.height);
                ctx.lineTo(r, canvas.height);
                ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - r);
                ctx.lineTo(0, r);
                ctx.quadraticCurveTo(0, 0, r, 0);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(logoImg, 0, 0);
                resolve(canvas.toDataURL('image/png'));
                return;
              }
            } catch { }
            resolve(null);
          };
          logoImg.onerror = () => {
            clearTimeout(timer);
            resolve(null);
          };
          logoImg.src = '/brand-logo.png';
        });

        if (logoData) {
          // Width 30mm, Height 20mm (aspect ratio 1.5), aligned to right margin (x: 166..196, y: 14..34)
          doc.addImage(logoData, 'PNG', 166, 14, 30, 20);
        }
      } catch (logoErr) {
        console.warn('Brand logo embed skipped:', logoErr);
      }

      // 1. Header & Brand Emblem
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text('PERSONAL TRACKER', 14, 18);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 142, 40); // gold
      doc.text('SOVEREIGN WEALTH & LENDING SUITE', 14, 23);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        isBulletInterestOnly
          ? 'INTEREST ONLY MODE REPAYMENT SCHEDULE'
          : `${isCompound ? 'COMPOUND' : 'SIMPLE'} INTEREST REPAYMENT SCHEDULE`,
        14,
        32
      );

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}  |  Official Borrower Audit Folio`, 14, 37);

      // 2. Summary Box
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, 42, 182, 26, 2.5, 2.5, 'FD');

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('LOAN PRINCIPAL', 20, 49);
      doc.text('INTEREST RATE', 80, 49);
      doc.text('DURATION', 140, 49);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`Rs. ${P.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 20, 54);
      doc.text(`${parsedRate.toFixed(2)}% / month`, 80, 54);
      doc.text(`${m} Months`, 140, 54);

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('CALCULATION MODE', 20, 60);
      doc.text('TOTAL INTEREST', 80, 60);
      doc.text('TOTAL MATURITY RETURN', 140, 60);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 142, 40);
      doc.text(isBulletInterestOnly ? 'Interest-Only' : isCompound ? 'Compound Interest' : 'Simple Interest', 20, 65);
      doc.setTextColor(15, 23, 42);
      doc.text(`Rs. ${calcResults.totalInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 80, 65);
      doc.text(`Rs. ${calcResults.gross.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 140, 65);

      // 3. Schedule Table
      const totalBackVal = Math.round(calcResults.gross);
      const simpleBaseInst = Math.round(totalBackVal / m);
      const simpleFinalInst = Math.max(0, totalBackVal - simpleBaseInst * (m - 1));
      const isSimpleMode = !isCompound && !isBulletInterestOnly;
      const tableHead = [['Month', 'Opening Principal', 'Base Int.', 'Compound Interest', 'Total Month Payout', 'Closing Balance']];
      const tableBody = monthlySchedule.rows.map((row) => {
        const isLastMonth = row.month === m;
        const isFinalBulletMonth = isBulletInterestOnly && isLastMonth;
        const monthLabel = isFinalBulletMonth ? `Month ${row.month} (Final)` : `Month ${row.month}`;
        const payoutVal = isSimpleMode
          ? isLastMonth
            ? simpleFinalInst
            : simpleBaseInst
          : isFinalBulletMonth
            ? row.monthTotalInterest + P
            : row.monthTotalInterest;
        const simpleRemainingBalance = isLastMonth
          ? 0
          : Math.max(0, totalBackVal - simpleBaseInst * row.month);
        const lastColVal = isBulletInterestOnly
          ? isFinalBulletMonth
            ? `Rs. ${Math.round(row.monthTotalInterest).toLocaleString('en-IN')} Interest + Rs. ${Math.round(P).toLocaleString('en-IN')} Principal`
            : 'Monthly Interest'
          : isSimpleMode
            ? isLastMonth
              ? `Rs. 0.00 (Final • Total = Rs. ${totalBackVal.toLocaleString('en-IN')})`
              : `Rs. ${simpleRemainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })} left`
            : `Rs. ${row.closing.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
        return [
          monthLabel,
          `Rs. ${row.opening.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `Rs. ${row.baseInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          row.interestOnInterest > 0
            ? `+Rs. ${row.interestOnInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
            : isCompound ? 'Rs. 0.00 (Base)' : 'Rs. 0.00',
          `Rs. ${payoutVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          lastColVal,
        ];
      });

      const runAutoTable =
        (autoTable as unknown as { default?: typeof autoTable }).default || autoTable;
      runAutoTable(doc, {
        startY: 72,
        head: tableHead,
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'center',
        },
        styles: {
          fontSize: 7.5,
          cellPadding: 3,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold' },
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right', textColor: isCompound ? [5, 150, 105] : [100, 116, 139] },
          4: { halign: 'right', fontStyle: 'bold', textColor: [180, 142, 40] },
          5: { halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
        },
      });

      const finalY =
        (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
          ? (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
          : 180;

      // Formula & Footnotes
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      if (isCompound) {
        doc.text(`Formula Applied: Rs. ${P.toLocaleString('en-IN')} * (1 + ${parsedRate}%)^${m}`, 14, finalY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(180, 142, 40);
        doc.text(`Extra Earned from Compounding: +Rs. ${monthlySchedule.totalInterestOnInterest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 14, finalY + 5);
      } else {
        doc.text(`Formula Applied: Rs. ${P.toLocaleString('en-IN')} + (Rs. ${P.toLocaleString('en-IN')} * ${parsedRate}% * ${m} Months)`, 14, finalY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(180, 142, 40);
        doc.text(`Fixed Monthly Income: Rs. ${(P * (parsedRate / 100)).toLocaleString('en-IN', { minimumFractionDigits: 2 })} / month`, 14, finalY + 5);
      }

      doc.setFontSize(7);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(148, 163, 184);
      doc.text('This repayment schedule is generated by Personal Tracker for private ledger documentation & borrower clarity.', 14, finalY + 13);

      const fileName = `${isBulletInterestOnly ? 'Interest_Only' : isCompound ? 'Compound' : 'Simple'}_Interest_Schedule_Rs${Math.round(P)}_${m}M.pdf`;
      doc.save(fileName);
      showToast(`Downloaded ${fileName}`);
    } catch (err: unknown) {
      console.error('PDF Generation Error:', err);
      showToast('Failed to generate PDF');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Aggregate Metrics
  const totalPrincipalLent = useMemo(() => {
    return borrowers.reduce((acc, b) => acc + b.principalAmount, 0);
  }, [borrowers]);

  const totalInterestExpected = useMemo(() => {
    return borrowers.reduce((acc, b) => acc + Math.max(0, b.totalReceivable - b.principalAmount), 0);
  }, [borrowers]);

  const totalExpectedBack = totalPrincipalLent + totalInterestExpected;
  const activeCount = borrowers.filter((b) => b.status === 'active').length;
  const graceCount = borrowers.filter((b) => b.status === 'grace').length;

  // Dynamically calculate monthly recurring interest from actual active loans
  const calculatedMonthlyInflow = useMemo(() => {
    return borrowers
      .filter((b) => b.status === 'active')
      .reduce((sum, b) => {
        const monthly =
          b.nextDueAmount ||
          Math.round((b.principalAmount * (b.interestRate / 100)) / (b.tenureMonths || 12));
        return sum + monthly;
      }, 0);
  }, [borrowers]);

  // Dynamically calculate repayment rate from active and settled loans
  const repaymentStats = useMemo(() => {
    if (borrowers.length === 0) {
      return { rate: '100%', label: 'No loans active', status: 'Optimal' };
    }
    const paidCount = borrowers.filter((b) => b.status === 'paid').length;
    const total = paidCount + activeCount;
    if (total === 0) return { rate: '100%', label: 'No dues pending', status: 'Optimal' };
    const pct = Math.round((paidCount / total) * 100);
    return {
      rate: `${pct}%`,
      label: pct >= 80 ? 'On-time track' : 'Review needed',
      status: pct >= 80 ? 'Good' : 'Action',
    };
  }, [borrowers, activeCount]);

  // Dynamically calculate average yield across all active borrowers
  const averageYield = useMemo(() => {
    if (borrowers.length === 0) return '0.0%';
    const sum = borrowers.reduce((acc, b) => acc + (b.interestRate || 0), 0);
    return `${(sum / borrowers.length).toFixed(1)}%`;
  }, [borrowers]);

  // Dynamically calculate Monthly Collection Health (Option 2: Collected vs Pending)
  const monthlyCollectionHealth = useMemo(() => {
    if (borrowers.length === 0) {
      return {
        expected: 0,
        received: 0,
        pending: 0,
        percent: 100,
        badgeText: 'No Active Dues',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        activeLoansCount: 0,
        settledLoansCount: 0,
      };
    }

    let totalExpected = 0;
    let totalReceived = 0;
    let activeLoansCount = 0;
    let settledLoansCount = 0;

    borrowers.forEach((b) => {
      // Monthly due for current cycle
      const monthlyDue =
        b.nextDueAmount ||
        Math.round((b.principalAmount * (b.interestRate / 100)) / (b.tenureMonths || 12)) ||
        Math.round(b.principalAmount * 0.1);

      totalExpected += monthlyDue;

      if (b.status === 'paid' || b.receivedAmount >= b.totalReceivable) {
        settledLoansCount++;
        totalReceived += monthlyDue;
      } else {
        activeLoansCount++;
        // Check for recent completed repayments in current cycle (local current or last month / today)
        const now = new Date();
        const curMonthShort = now.toLocaleDateString('en-US', { month: 'short' });
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevMonthShort = prevDate.toLocaleDateString('en-US', { month: 'short' });
        const completedCycleRepayments = (b.repayments || [])
          .filter(
            (r) =>
              r.status === 'Completed' &&
              (r.paymentDate === 'Today' || r.dueDate.includes(curMonthShort) || r.dueDate.includes(prevMonthShort))
          )
          .reduce((sum, r) => sum + r.amount, 0);

        if (completedCycleRepayments > 0) {
          totalReceived += Math.min(monthlyDue, completedCycleRepayments);
        } else if (b.progressPercent > 0) {
          // Proportion of current installment realized based on active loan pacing
          totalReceived += Math.round(monthlyDue * (b.progressPercent / 100));
        }
      }
    });

    const totalPending = Math.max(0, totalExpected - totalReceived);
    const percent = totalExpected > 0 ? Math.min(100, Math.round((totalReceived / totalExpected) * 100)) : 100;

    const badgeText = `${percent}% Collected`;
    let badgeClass = 'bg-amber-50 text-amber-800 border-amber-200';

    if (percent >= 80) {
      badgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    } else if (percent >= 50) {
      badgeClass = 'bg-[#fdf8ea] text-[#9a761e] border-[#d4af37]/40';
    }

    return {
      expected: totalExpected,
      received: totalReceived,
      pending: totalPending,
      percent,
      badgeText,
      badgeClass,
      activeLoansCount,
      settledLoansCount,
    };
  }, [borrowers]);

  // Filtered Borrowers List
  const filteredBorrowers = useMemo(() => {
    return borrowers.filter((b) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === '' ||
        b.name.toLowerCase().includes(q) ||
        b.contactOrNote.toLowerCase().includes(q) ||
        b.paymentMode.toLowerCase().includes(q) ||
        (b.contractType && b.contractType.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === 'all' ? true : statusFilter === 'active' ? b.status === 'active' : b.status === 'grace';

      const matchesDate = matchesDateFilter(b.dateGiven, dateFilter);

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [borrowers, searchQuery, statusFilter, dateFilter]);

  const totalLoanPages = Math.max(1, Math.ceil(filteredBorrowers.length / LOANS_PER_PAGE));
  const safeLoansPage = Math.min(loansPage, totalLoanPages);
  const paginatedBorrowers = useMemo(() => {
    const start = (safeLoansPage - 1) * LOANS_PER_PAGE;
    return filteredBorrowers.slice(start, start + LOANS_PER_PAGE);
  }, [filteredBorrowers, safeLoansPage]);

  // Handle Mark as Paid -> opens Full / Oldest / Partial / Extra Payment modal
  const handleMarkAsPaid = (b: BorrowerLoan) => {
    const combined = computeBorrowerCombinedDue(b);
    const maxOutstanding =
      b.outstandingBalance !== undefined
        ? Math.max(combined.combinedDueNow, b.outstandingBalance)
        : Math.max(combined.combinedDueNow, b.totalReceivable - b.receivedAmount);
    setSettleTarget({
      kind: 'loan',
      id: b.id,
      name: b.name,
      totalAmount: combined.combinedDueNow,
      maxAmount: maxOutstanding,
      oldestAmount: combined.oldestDueAmount,
      duesCount: combined.totalDuesCount,
      breakdownLabel:
        combined.breakdownLabel ||
        `Scheduled due: ₹${combined.combinedDueNow.toLocaleString('en-IN')}`,
    });
  };

  // Helper: check if payment date is within T-1, T, T+1 or due window
  const isPaymentDueWindow = (b: BorrowerLoan): boolean => {
    if (b.status === 'paid' || b.receivedAmount >= b.totalReceivable) return false;
    const text = (b.dueCountdownText || '').toLowerCase();
    if (
      text.includes('today') ||
      text.includes('tomorrow') ||
      text.includes('yesterday') ||
      text.includes('extra time') ||
      text.includes('overdue') ||
      b.status === 'grace'
    ) {
      return true;
    }
    // Matches 1, 2, or 3 days (e.g. "3 Days Remaining", "Due in 3 Days", "1 Day")
    if (/\b[123]\s*days?\b/i.test(text)) {
      return true;
    }
    return false;
  };

  // Unified Action Buttons for both Card View and Table View
  const renderActionButtons = (b: BorrowerLoan) => {
    const isPaid = b.status === 'paid' || b.receivedAmount >= b.totalReceivable;
    const isDueWindow = isPaymentDueWindow(b);

    return (
      <div className="flex items-center gap-2 self-start lg:self-center justify-start lg:justify-end shrink-0">
        {/* 1. Eye Symbol Button (View Profile & Dossier) */}
        <button
          type="button"
          onClick={() => {
            setShowLedgerDirectly(false);
            setSelectedBorrower(b);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 text-emerald-700 flex items-center justify-center transition shadow-2xs cursor-pointer shrink-0"
          title={`View ${b.name}'s Profile & Dossier`}
        >
          <span className="material-symbols-outlined text-base">visibility</span>
        </button>

        {/* 2. Edit Loan & Terms Button */}
        <button
          type="button"
          onClick={() => setEditingBorrower(b)}
          className="w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200/60 text-amber-800 flex items-center justify-center transition shadow-2xs cursor-pointer shrink-0"
          title={`Edit terms and details for ${b.name}`}
          aria-label={`Edit ${b.name}`}
        >
          <span className="material-symbols-outlined text-base">edit</span>
        </button>

        {/* 3. Conditional Action Button */}
        {isPaid ? (
          // Payments completed -> Show "View Payments"
          <button
            type="button"
            onClick={() => {
              setShowLedgerDirectly(true);
              setSelectedBorrower(b);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition-all cursor-pointer shrink-0 whitespace-nowrap"
            title={`View ${b.name}'s payments history`}
          >
            <span>View Payments</span>
          </button>
        ) : isDueWindow ? (
          // Date is T, T-1, T+1 (Due Window) -> Show "Mark as Paid"
          <button
            type="button"
            onClick={() => handleMarkAsPaid(b)}
            className="px-3.5 py-1.5 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs inline-flex items-center justify-center shadow-2xs transition-all cursor-pointer shrink-0 whitespace-nowrap"
            title={`Record full, partial, or extra payment for ${b.name}`}
          >
            <span>Mark as Paid</span>
          </button>
        ) : (
          // Future installment outside T-1..T+1 -> Show "View Payment"
          <button
            type="button"
            onClick={() => {
              setShowLedgerDirectly(true);
              setSelectedBorrower(b);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition-all cursor-pointer shrink-0 whitespace-nowrap"
            title={`View ${b.name}'s payment details`}
          >
            <span>View Payment</span>
          </button>
        )}
      </div>
    );
  };

  // Handle Export CSV (RFC-4180 + formula-safe + Blob download)
  const handleExportCSV = () => {
    const headers = [
      'Borrower Name',
      'Principal Amount',
      'Payment Mode',
      'Interest Rate',
      'Terms',
      'Next Due Date',
      'Next Due Amount',
      'Received Amount',
      'Total Receivable',
      'Status',
    ];
    const rows = borrowers.map((b) => [
      b.name,
      b.principalAmount,
      b.paymentMode,
      `${b.interestRate}%`,
      b.termLabel,
      b.nextDueDate,
      b.nextDueAmount,
      b.receivedAmount,
      b.totalReceivable,
      b.statusLabel,
    ]);

    downloadCsvFile(`Money_Lent_Ledger_${toLocalIsoDate()}.csv`, headers, rows);
    showToast('Exported loans & interest ledger to CSV');
  };

  if (selectedBorrower) {
    const currentSelectedBorrower = borrowers.find((b) => b.id === selectedBorrower.id) || selectedBorrower;
    return (
      <BorrowerDetailView
        borrower={currentSelectedBorrower}
        initialShowLedger={showLedgerDirectly}
        onBack={() => {
          setSelectedBorrower(null);
          setShowLedgerDirectly(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="flex flex-col w-full pb-4 md:pb-6 gap-6 animate-fade-in">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-20 right-4 z-60 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-top-3">
          <span className="material-symbols-outlined text-sm text-[#d4af37]">check_circle</span>
          <span>{notification}</span>
        </div>
      )}

      {/* Top Control Banner: Context, Date & Quick Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col">
          <AppBreadcrumb
            className="mb-3"
            segments={[
              { label: 'Overview', tab: 'overview' },
              { label: 'Loans & Interest Ledger' },
            ]}
          />
          <h1 className="font-serif text-2xl md:text-3xl text-[#0f172a] font-normal tracking-tight">
            Money Given &amp; Interest Tracker
          </h1>
          <p className="text-xs md:text-sm text-[#45464d] mt-1.5">
            Keep track of money you lent to people, interest rates, and when you get paid back.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className="w-[155px] h-10 rounded-xl bg-white border border-slate-200 shadow-2xs inline-flex items-center justify-center gap-2 select-none"
            title={`${activeCount} active loans currently yielding`}
          >
            <span className="w-2 h-2 rounded-full bg-[#d4af37] animate-pulse shrink-0" />
            <span className="text-xs text-[#0f172a] font-bold tracking-wide whitespace-nowrap">
              {activeCount} Active Loans
            </span>
          </div>

          <button
            type="button"
            onClick={() => openModal('loan')}
            className="w-[155px] h-10 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-[#0f172a] border border-[#d4af37]/40 text-xs font-bold inline-flex items-center justify-center gap-2 shadow-2xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            title="Create and record a new borrower loan agreement"
          >
            <span className="material-symbols-outlined text-[18px] leading-none shrink-0">add</span>
            <span className="tracking-wide">Give New Loan</span>
          </button>
        </div>
      </div>

      {/* Key Metrics Row (Horizontal scroll carousel on mobile, 5-col grid on desktop) */}
      <div
        data-tour="loan-summary"
        className="flex overflow-x-auto gap-3 py-1 -mx-3.5 px-3.5 scroll-smooth snap-x snap-mandatory scroll-pl-3.5 scroll-pr-3.5 no-scrollbar md:mx-0 md:px-0 md:py-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-5 md:gap-3.5"
        style={{ scrollbarWidth: 'none' }}
      >
        {/* Total Lent */}
        <div className="min-w-[220px] w-[68vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37]/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              Total Lent
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#faf9f6] border border-slate-200/70 flex items-center justify-center text-[#0f172a]">
              <span className="material-symbols-outlined text-base">payments</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline mt-1">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(totalPrincipalLent).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : `.${(totalPrincipalLent % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#fdf8ea] text-[#9a761e] border border-[#d4af37]/30">
                {borrowers.length} Loans
              </span>
            </div>
          </div>
        </div>

        {/* Interest to Earn */}
        <div className="min-w-[220px] w-[68vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37]/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              Interest to Earn
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e]">
              <span className="material-symbols-outlined text-base">trending_up</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline mt-1">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-[#0f172a] font-semibold tracking-tight">
                {privacyMode ? '••••••' : `+₹${Math.floor(totalInterestExpected).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : `.${(totalInterestExpected % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {averageYield} Net
              </span>
              <span className="text-xs text-[#76777d]">Avg Yield</span>
            </div>
          </div>
        </div>

        {/* Expected Back */}
        <div className="min-w-[220px] w-[68vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37]/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              Expected Back
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#faf9f6] border border-slate-200/70 flex items-center justify-center text-[#0f172a]">
              <span className="material-symbols-outlined text-base">account_balance</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline mt-1">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(totalExpectedBack).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : `.${(totalExpectedBack % 1).toFixed(2).split('.')[1] || '00'}`}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="text-xs text-[#76777d]">Principal + Interest</span>
            </div>
          </div>
        </div>

        {/* Monthly Inflow */}
        <div className="min-w-[220px] w-[68vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37]/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              Monthly Inflow
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e]">
              <span className="material-symbols-outlined text-base">savings</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline mt-1">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {privacyMode ? '••••••' : `₹${Math.floor(calculatedMonthlyInflow).toLocaleString('en-IN')}`}
              </span>
              <span className="font-label-numeric text-xs text-slate-400 font-medium">
                {privacyMode ? '' : '.00'}
              </span>
              <span className="text-xs text-slate-400 font-medium ml-1">/ mon</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="text-xs text-[#76777d]">Recurring interest</span>
            </div>
          </div>
        </div>

        {/* Repayment Rate */}
        <div className="min-w-[220px] w-[68vw] max-w-[265px] shrink-0 snap-start md:min-w-0 md:w-auto md:max-w-none bg-white p-4 md:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37]/40 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="font-label-caps text-[10px] md:text-[11px] uppercase text-slate-500 font-bold tracking-wider">
              Repayment Rate
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#faf9f6] border border-slate-200/70 flex items-center justify-center text-emerald-800">
              <span className="material-symbols-outlined text-base">verified</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline mt-1">
              <span className="font-headline-lg-mobile md:font-headline-lg font-serif text-slate-900 font-semibold tracking-tight">
                {repaymentStats.rate}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {repaymentStats.status}
              </span>
              <span className="text-xs text-[#76777d]">{repaymentStats.label}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive ROI Calculator Simulator & Visual Analytics Bento Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Interactive Calculator (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between min-w-0 max-w-full">
          <div className="flex items-start sm:items-center justify-between pb-3.5 border-b border-slate-100 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e]">
                <span className="material-symbols-outlined text-base">calculate</span>
              </div>
              <div>
                <span className="text-sm font-bold text-[#0f172a] block">Calculate Interest &amp; Return</span>
                <p className="text-xs text-[#76777d]">Estimate monthly interest and total repayment</p>
              </div>
            </div>

            {/* Actions: Reset, Simple vs Compound vs Interest-Only Mode & Download PDF */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleResetCalculator}
                className="h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                title="Reset calculator inputs"
              >
                <span className="material-symbols-outlined text-sm text-[#9a761e] dark:text-[#f7d046]">restart_alt</span>
                <span>Reset</span>
              </button>

              {/* Download PDF button if values entered */}
              {parsedPrincipal > 0 && parsedTenure > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={isDownloadingPdf}
                  className={`btn-shimmer ${isDownloadingPdf ? 'is-loading' : ''} h-8 px-2.5 rounded-xl border border-[#d4af37]/60 bg-[#f7d046] hover:bg-[#ecc135] active:bg-[#9e7c20] text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-2xs hover:shadow-xs active:scale-[0.98] transition-all cursor-pointer disabled:opacity-80`}
                  title="Download Month-by-Month Schedule in PDF"
                >
                  <span
                    className="material-symbols-outlined text-xs leading-none shrink-0 text-slate-950 select-none"
                    style={{ fontSize: '13px', lineHeight: 1 }}
                  >
                    picture_as_pdf
                  </span>
                  <span className="leading-none tracking-tight">{isDownloadingPdf ? 'Generating...' : 'PDF'}</span>
                </button>
              )}

              {/* Simple vs Compound vs Interest-Only Mode */}
              <div data-tour="loan-mode-toggle" className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800/90 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => {
                    setIsCompound(false);
                    setIsBulletInterestOnly(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${!isCompound && !isBulletInterestOnly
                      ? 'bg-[#0f172a] text-white dark:bg-[#f7d046] dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60'
                    }`}
                >
                  Simple
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCompound(true);
                    setIsBulletInterestOnly(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${isCompound && !isBulletInterestOnly
                      ? 'bg-[#0f172a] text-white dark:bg-[#f7d046] dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60'
                    }`}
                >
                  Compound
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCompound(false);
                    setIsBulletInterestOnly(true);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${isBulletInterestOnly
                      ? 'bg-[#0f172a] text-white dark:bg-[#f7d046] dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60'
                    }`}
                >
                  Interest-Only
                </button>
              </div>
            </div>
          </div>

          {/* Calculator Inputs Grid (Row 1: Loan Amount, Interest Rate, Interest Amount) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 mb-3">
            {/* 1. Loan Amount */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-[#45464d] uppercase font-semibold">Loan Amount</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#0f172a] font-bold">₹</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={simPrincipal}
                  onChange={(e) => handlePrincipalChange(e.target.value)}
                  className="w-full h-10 bg-[#faf9f6] border border-slate-200 pl-7 pr-3 rounded-xl text-xs md:text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-1 focus:ring-[#d4af37] focus:bg-white transition-all shadow-2xs"
                />
              </div>
              <span className="text-[11px] text-[#76777d]">Principal sum</span>
            </div>

            {/* 2. Interest Rate (%) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-[#45464d] uppercase font-semibold">Interest Rate</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={simRate}
                  onChange={(e) => handleRateChange(e.target.value)}
                  className="w-full h-10 bg-[#faf9f6] border border-slate-200 px-3 pr-14 rounded-xl text-xs md:text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-1 focus:ring-[#d4af37] focus:bg-white transition-all shadow-2xs"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#76777d] pointer-events-none font-medium">% / mo</span>
              </div>
              <span className="text-[11px] text-[#76777d]">Monthly rate</span>
            </div>

            {/* 3. Interest Amount (₹ in Number) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-[#45464d] uppercase font-semibold">Interest Amount</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#0f172a] font-bold">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={simInterestAmount}
                  onChange={(e) => handleInterestAmountChange(e.target.value)}
                  className="w-full h-10 bg-[#faf9f6] border border-slate-200 pl-7 pr-12 rounded-xl text-xs md:text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-1 focus:ring-[#d4af37] focus:bg-white transition-all shadow-2xs"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#76777d] pointer-events-none font-medium">/ mo</span>
              </div>
              <span className="text-[11px] text-[#76777d]">Monthly rupees</span>
            </div>
          </div>

          {/* Row 2: Duration & Quick Tenure Presets (Full Space & Responsive) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {/* 4. Duration Input (Col 1, aligned with Loan Amount) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-[#45464d] uppercase font-semibold">Duration</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={simTenure}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    setSimTenure(clean);
                  }}
                  className="w-full h-10 bg-[#faf9f6] border border-slate-200 px-3 pr-10 rounded-xl text-xs md:text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-1 focus:ring-[#d4af37] focus:bg-white transition-all shadow-2xs"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#76777d] pointer-events-none font-medium">Mo</span>
              </div>
              <span className="text-[11px] text-[#76777d]">Term period in months</span>
            </div>

            {/* Quick Tenure Presets (Cols 2 & 3, spanning the full remaining width across to the right border) */}
            <div className="md:col-span-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-[#45464d] uppercase font-semibold">Quick Select Tenure</label>
                {parsedTenure > 0 && (
                  <span className="text-[11px] text-[#9a761e] font-semibold">
                    {parsedTenure} Months {parsedTenure >= 12 ? `(${(parsedTenure / 12).toFixed(1).replace('.0', '')} Yr${parsedTenure >= 24 ? 's' : ''})` : ''}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 w-full">
                {[
                  { label: '3M', val: '3' },
                  { label: '6M', val: '6' },
                  { label: '9M', val: '9' },
                  { label: '12M', val: '12' },
                  { label: '18M', val: '18' },
                  { label: '24M', val: '24' },
                  { label: '36M', val: '36' },
                  { label: '60M', val: '60' },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setSimTenure(item.val)}
                    className={`h-10 rounded-xl text-xs font-semibold cursor-pointer transition-all flex items-center justify-center ${simTenure === item.val
                        ? 'bg-[#fdf8ea] border-2 border-[#d4af37] text-[#0f172a] font-bold shadow-2xs'
                        : 'bg-[#faf9f6] border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#76777d]">Popular agreement terms: 3 months to 5 years</span>
            </div>
          </div>

          {/* Results Boxes */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Monthly Interest Card */}
            <div className="bg-[#faf9f6] p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between h-5">
                  <span className="text-[10px] text-[#76777d] block uppercase tracking-wider font-semibold">
                    Monthly Interest
                  </span>
                  {isCompound && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
                      Grows monthly
                    </span>
                  )}
                </div>

                <div className="mt-1">
                  <AmountDisplay amount={monthlySchedule.firstMonthInterest} color="text-[#9a761e]" size="base" weight="bold" />
                </div>

                {isCompound && parsedTenure > 1 ? (
                  <div className="mt-1 flex flex-col gap-0.5 text-[10px]">
                    <span className="text-slate-600 inline-flex items-baseline gap-1">
                      <span>Month {parsedTenure}:</span>
                      <AmountDisplay amount={monthlySchedule.lastMonthInterest} color="text-[#0f172a]" size="xs" weight="semibold" />
                    </span>
                    <span className="text-emerald-700 font-bold inline-flex items-baseline gap-1">
                      <AmountDisplay amount={monthlySchedule.lastMonthInterestOnInterest} prefix="+₹" color="text-emerald-700" size="xs" suffix=" on interest" />
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#76777d] mt-1 block">
                    {isCompound ? 'Month 1 base rate' : 'Monthly income (Fixed)'}
                  </span>
                )}
              </div>

              <div className="mt-3 pt-1.5 border-t border-slate-200/60 text-[10px] text-slate-500 flex items-center justify-between">
                <span>
                  {isCompound && parsedTenure > 1 ? (
                    <span className="inline-flex items-baseline gap-1">
                      <span>Avg:</span>
                      <AmountDisplay amount={calcResults.monthly} color="text-slate-600" size="xs" suffix="/mo" />
                    </span>
                  ) : (
                    '1st Month Base'
                  )}
                </span>
                {isCompound && parsedTenure > 1 && (
                  <span className="text-emerald-700 font-medium text-[9px]">Compounding</span>
                )}
              </div>
            </div>

            {/* Total Interest Card */}
            <div className="bg-[#faf9f6] p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between h-5">
                  <span className="text-[10px] text-[#76777d] block uppercase tracking-wider font-semibold">
                    Total Interest
                  </span>
                </div>
                <div className="mt-1">
                  <AmountDisplay amount={calcResults.totalInterest} prefix="+₹" color="text-[#0f172a]" size="base" weight="bold" />
                </div>
                {isCompound && monthlySchedule.totalInterestOnInterest > 0 ? (
                  <div className="mt-1 flex flex-col gap-0.5 text-[10px]">
                    <span className="text-slate-600 inline-flex items-baseline gap-1">
                      <span>Base Interest:</span>
                      <AmountDisplay amount={monthlySchedule.totalBaseInterest} color="text-slate-600" size="xs" />
                    </span>
                    <span className="text-emerald-700 font-bold inline-flex items-baseline gap-1">
                      <AmountDisplay amount={monthlySchedule.totalInterestOnInterest} prefix="+₹" color="text-emerald-700" size="xs" suffix=" on interest" />
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#76777d] mt-1 block">Total interest earned</span>
                )}
              </div>
              <div className="mt-3 pt-1.5 border-t border-slate-200/60 text-[10px] text-slate-500 flex items-center justify-between">
                <span>Yield: {((calcResults.totalInterest / (parsedPrincipal || 1)) * 100).toFixed(1)}% total return</span>
              </div>
            </div>

            {/* Total You Get Back Card */}
            <div className="bg-[#faf9f6] p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between h-5">
                  <span className="text-[10px] text-[#76777d] block uppercase tracking-wider font-semibold">
                    Total You Get Back
                  </span>
                </div>
                <div className="mt-1">
                  <AmountDisplay amount={calcResults.gross} color="text-[#0f172a]" size="base" weight="bold" />
                </div>
                <span className="text-[11px] text-[#76777d] mt-1 block">
                  Principal (₹{parsedPrincipal.toLocaleString('en-IN')}) + Interest
                </span>
              </div>
              <div className="mt-3 pt-1.5 border-t border-slate-200/60 text-[10px] text-slate-500 flex items-center justify-between">
                <span>
                  {isBulletInterestOnly && parsedTenure > 1
                    ? `M1-M${parsedTenure - 1}: ₹${Math.round(calcResults.monthly).toLocaleString('en-IN')}/mo • M${parsedTenure}: ₹${Math.round(parsedPrincipal + calcResults.monthly).toLocaleString('en-IN')}`
                    : `Maturity in ${parsedTenure} months`}
                </span>
              </div>
            </div>
          </div>

          {/* Schedule Breakdown Toggle Bar */}
          {parsedTenure > 0 && (
            <div className="mt-3 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setShowSchedule(!showSchedule)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#8a6508] hover:text-[#6e4e04] bg-[#fdf8ea] hover:bg-[#fbf4dd] border border-[#d4af37]/40 rounded-lg shadow-2xs hover:shadow-xs active:scale-[0.99] transition-all cursor-pointer"
                title={showSchedule ? 'Hide month-by-month repayment schedule' : 'View month-by-month repayment schedule'}
              >
                <span>{showSchedule ? 'Hide Schedule Breakdown' : `View ${parsedTenure}-Month Schedule Breakdown`}</span>
                <span className="material-symbols-outlined text-[15px] text-[#9a761e]">
                  {showSchedule ? 'expand_less' : 'expand_more'}
                </span>
              </button>
            </div>
          )}

          {/* Month-by-Month Compounding / Repayment Schedule Table */}
          {showSchedule && parsedTenure > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-200 flex flex-col gap-2 animate-in fade-in duration-200 w-full min-w-0 max-w-full">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-[#9a761e]">table_rows</span>
                  <span className="text-xs font-bold text-[#0f172a]">
                    Month-by-Month {isCompound ? 'Compounding' : 'Repayment'} Breakdown ({parsedTenure} Months)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">
                    Base rate: {parsedRate}% on ₹{parsedPrincipal.toLocaleString('en-IN')} (₹{(parsedPrincipal * (parsedRate / 100)).toLocaleString('en-IN')}/mo)
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={isDownloadingPdf}
                    className={`btn-shimmer ${isDownloadingPdf ? 'is-loading' : ''} inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-xs font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:bg-[#9e7c20] border border-[#d4af37]/60 rounded-lg shadow-2xs hover:shadow-xs active:scale-[0.98] transition-all cursor-pointer shrink-0 disabled:opacity-80`}
                    title="Download schedule PDF to share with borrowers"
                  >
                    <span
                      className="material-symbols-outlined text-[13px] leading-none shrink-0 text-slate-950 select-none"
                      style={{ fontSize: '13px', lineHeight: 1 }}
                    >
                      picture_as_pdf
                    </span>
                    <span className="leading-none tracking-tight">{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-52 border border-slate-200 rounded-xl bg-white shadow-2xs w-full max-w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[#76777d] text-[10px] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-2 px-3 whitespace-nowrap">Month</th>
                      <th className="py-2 px-3 whitespace-nowrap">Opening Principal</th>
                      <th className="py-2 px-3 whitespace-nowrap">Base Int.</th>
                      <th className="py-2 px-3 text-emerald-800 whitespace-nowrap">Compound Interest</th>
                      <th className="py-2 px-3 whitespace-nowrap">Total Month Payout</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Closing Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {monthlySchedule.rows.map((row) => {
                      const isLastMonth = row.month === parsedTenure;
                      const isFinalBulletMonth = isBulletInterestOnly && isLastMonth;
                      const isSimpleMode = !isCompound && !isBulletInterestOnly;
                      const totalBackVal = Math.round(calcResults.gross);
                      const simpleBaseInst = Math.round(totalBackVal / Math.max(1, parsedTenure));
                      const simpleFinalInst = Math.max(0, totalBackVal - simpleBaseInst * (Math.max(1, parsedTenure) - 1));
                      const payoutAmount = isSimpleMode
                        ? isLastMonth
                          ? simpleFinalInst
                          : simpleBaseInst
                        : isFinalBulletMonth
                          ? row.monthTotalInterest + parsedPrincipal
                          : row.monthTotalInterest;
                      return (
                        <tr key={row.month} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-bold text-[#0f172a] whitespace-nowrap">
                            {isFinalBulletMonth ? `Month ${row.month} (Final)` : `Month ${row.month}`}
                          </td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            <AmountDisplay amount={row.opening} color="text-slate-600" size="xs" />
                          </td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                            <AmountDisplay amount={row.baseInterest} color="text-slate-700" size="xs" />
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {row.interestOnInterest > 0 ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/50">
                                <AmountDisplay amount={row.interestOnInterest} prefix="+₹" color="text-emerald-700" size="xs" />
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">₹0.00 {isCompound ? '(Base)' : ''}</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-bold whitespace-nowrap">
                            <AmountDisplay
                              amount={payoutAmount}
                              color="text-[#9a761e]"
                              size="xs"
                              weight="bold"
                            />
                          </td>
                          <td className="py-2 px-3 text-right font-bold whitespace-nowrap">
                            {isBulletInterestOnly ? (
                              isFinalBulletMonth ? (
                                <span className="text-[#9a761e] dark:text-[#f3d273]">
                                  ₹{Math.round(row.monthTotalInterest).toLocaleString('en-IN')} Interest + ₹{Math.round(parsedPrincipal).toLocaleString('en-IN')} Principal
                                </span>
                              ) : (
                                <span className="text-slate-700 dark:text-slate-200">
                                  Monthly Interest
                                </span>
                              )
                            ) : isSimpleMode ? (
                              isLastMonth ? (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  ₹0.00 <span className="text-[10px] font-medium text-[#9a761e] dark:text-[#f3d273]">(Final • Total = ₹{totalBackVal.toLocaleString('en-IN')})</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-baseline gap-1.5">
                                  <AmountDisplay
                                    amount={Math.max(0, totalBackVal - simpleBaseInst * row.month)}
                                    color="text-[#0f172a]"
                                    size="xs"
                                    weight="bold"
                                  />
                                  <span className="text-[10px] font-medium text-slate-400">left</span>
                                </span>
                              )
                            ) : (
                              <AmountDisplay amount={row.closing} color="text-[#0f172a]" size="xs" weight="bold" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg bg-[#fdf8ea] border border-[#d4af37]/30 text-[11px] text-[#0f172a] font-medium">
                {isCompound ? (
                  <>
                    <span>
                      Compound Formula: <code className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-[#d4af37]/30">₹{parsedPrincipal.toLocaleString('en-IN')} × (1 + {parsedRate}%)^{parsedTenure}</code>
                    </span>
                    <span className="font-bold text-[#9a761e]">
                      Extra Earned from Compounding: +₹{monthlySchedule.totalInterestOnInterest.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      Simple Interest Formula: <code className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-[#d4af37]/30">P × (R / 100) × T = ₹{parsedPrincipal.toLocaleString('en-IN')} × {parsedRate}% × {parsedTenure} Mo</code>
                    </span>
                    <span className="font-bold text-[#9a761e]">
                      Total Simple Interest: +₹{calcResults.totalInterest.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Visual Growth Trend & Monthly Collection Health (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col gap-3 min-w-0 max-w-full self-start">
          <div className="flex items-center justify-between mb-0.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0f172a] text-lg">trending_up</span>
              <span className="text-sm text-[#0f172a] font-bold">Monthly Interest Growth</span>
            </div>
            {borrowers.length > 0 ? (
              <span className="text-xs text-emerald-800 font-bold px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200">
                {averageYield} Active Yield
              </span>
            ) : (
              <span className="text-xs text-slate-500 font-medium px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200">
                0 Active Loans
              </span>
            )}
          </div>

          {/* SVG Glow Curve or Clean Baseline */}
          <div className="bg-[#faf9f6] p-3 rounded-xl border border-slate-200/80">
            {borrowers.length === 0 ? (
              <div className="h-20 flex flex-col items-center justify-center text-center text-slate-400">
                <span className="material-symbols-outlined text-2xl text-slate-300 mb-0.5">show_chart</span>
                <span className="text-xs font-medium text-slate-500">No active interest yield to plot</span>
                <span className="text-[10px] text-slate-400">Returns will chart automatically upon lending</span>
              </div>
            ) : (
              <>
                <svg className="w-full h-20 overflow-visible" fill="none" viewBox="0 0 360 85">
                  <defs>
                    <linearGradient id="curveGlowLight" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#d4af37" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="#d4af37" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path d="M 0 70 Q 50 65, 90 48 T 180 40 T 270 24 T 360 12 L 360 85 L 0 85 Z" fill="url(#curveGlowLight)" />
                  <path d="M 0 70 Q 50 65, 90 48 T 180 40 T 270 24 T 360 12" stroke="#d4af37" strokeLinecap="round" strokeWidth="2.5" />
                  <circle cx="90" cy="48" fill="#ffffff" r="4" stroke="#0f172a" strokeWidth="2" />
                  <circle cx="180" cy="40" fill="#ffffff" r="4" stroke="#0f172a" strokeWidth="2" />
                  <circle cx="270" cy="24" fill="#ffffff" r="4" stroke="#0f172a" strokeWidth="2" />
                  <circle cx="360" cy="12" fill="#d4af37" r="5" stroke="#0f172a" strokeWidth="2" />
                </svg>
                <div className="flex justify-between text-[11px] text-[#76777d] px-1 mt-1 font-semibold">
                  {(() => {
                    const now = new Date();
                    const labels = [-2, -1, 0, 1].map((offset) => {
                      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
                      const mon = d.toLocaleDateString('en-US', { month: 'short' });
                      return offset === 1 ? `${mon} (Proj)` : mon;
                    });
                    return (
                      <>
                        <span>{labels[0]}</span>
                        <span>{labels[1]}</span>
                        <span>{labels[2]}</span>
                        <span className="font-bold text-[#0f172a]">{labels[3]}</span>
                      </>
                    );
                  })()}
                </div>
              </>
            )}
          </div>

          {/* Option 2: Monthly Collection Health (Collected vs Pending) */}
          <div className="p-3.5 rounded-xl bg-[#faf9f6] border border-slate-200/80 flex flex-col gap-2.5">
            {/* Header: Title & Collection Status Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e]">
                  <span className="material-symbols-outlined text-base">account_balance_wallet</span>
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0f172a]">Monthly Collection Health</div>
                  <div className="text-[10px] text-[#76777d] font-medium">Current cycle collection tracking</div>
                </div>
              </div>

              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${monthlyCollectionHealth.badgeClass}`}>
                {monthlyCollectionHealth.badgeText}
              </span>
            </div>

            {/* Sleek Dual Progress Bar */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-[10px] font-semibold text-[#76777d]">
                <span>Realized Target</span>
                <span className="text-[#0f172a] font-bold">{monthlyCollectionHealth.percent}%</span>
              </div>
              <div className="w-full bg-slate-200/80 rounded-full h-2.5 overflow-hidden p-0.5 border border-slate-300/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#d4af37] via-amber-400 to-emerald-500 transition-all duration-500"
                  style={{ width: `${monthlyCollectionHealth.percent}%` }}
                />
              </div>
            </div>

            {/* 3 Metric Pillars: Expected, Received, Pending */}
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60">
              <div className="bg-white p-2 rounded-lg border border-slate-200/80 flex flex-col min-w-0">
                <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold truncate">Expected</span>
                <div className="font-bold text-xs text-[#0f172a] mt-0.5 truncate">
                  <AmountDisplay amount={monthlyCollectionHealth.expected} privacyMode={privacyMode} size="xs" weight="bold" color="text-[#0f172a]" />
                </div>
                <span className="text-[9px] text-slate-400 font-medium truncate">This month</span>
              </div>

              <div className="bg-white p-2 rounded-lg border border-emerald-200/80 bg-emerald-50/20 flex flex-col min-w-0">
                <span className="text-[9px] uppercase tracking-wider text-emerald-700 font-bold truncate">Received</span>
                <div className="font-bold text-xs text-emerald-700 mt-0.5 truncate">
                  <AmountDisplay amount={monthlyCollectionHealth.received} privacyMode={privacyMode} size="xs" weight="bold" color="text-emerald-700" prefix="₹" />
                </div>
                <span className="text-[9px] text-emerald-600 font-medium truncate">{monthlyCollectionHealth.percent}% realized</span>
              </div>

              <div className="bg-white p-2 rounded-lg border border-[#d4af37]/40 bg-[#fdf8ea]/30 flex flex-col min-w-0">
                <span className="text-[9px] uppercase tracking-wider text-[#9a761e] font-bold truncate">Pending</span>
                <div className="font-bold text-xs text-[#9a761e] mt-0.5 truncate">
                  <AmountDisplay amount={monthlyCollectionHealth.pending} privacyMode={privacyMode} size="xs" weight="bold" color="text-[#9a761e]" prefix="₹" />
                </div>
                <span className="text-[9px] text-[#9a761e] font-medium truncate">{monthlyCollectionHealth.activeLoansCount} awaiting</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Payments & Due Dates (Next 30 Days) Quick-Track Container */}
      {(() => {
        const activeUpcoming = borrowers
          .filter((b) => b.status !== 'paid')
          .map((b) => {
            const days = parseDaysAway(b.nextDueDate);
            const bucket: 'critical' | 'week' | 'extended' =
              b.dueCountdownType === 'critical' || b.status === 'grace' || (days !== null && days <= 2)
                ? 'critical'
                : b.dueCountdownType === 'warning' || (days !== null && days <= 7)
                  ? 'week'
                  : 'extended';
            return { b, days: days ?? 999, bucket };
          })
          .sort((a, b) => a.days - b.days);

        const visibleUpcoming =
          upcomingFilter === 'all'
            ? activeUpcoming
            : activeUpcoming.filter((item) => item.bucket === upcomingFilter);

        return (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 md:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e] shrink-0">
                  <span className="material-symbols-outlined text-xl">event_upcoming</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base md:text-lg font-serif font-medium text-[#0f172a] tracking-tight">
                      Upcoming Payments &amp; Due Dates
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold border border-slate-200/80">
                      Next 30 Days
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeUpcoming.length} scheduled {activeUpcoming.length === 1 ? 'tranche' : 'tranches'} • Sorted by nearest due date
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-50 border border-slate-200/80 flex-wrap self-start lg:self-auto">
                <button
                  type="button"
                  onClick={() => setUpcomingFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${upcomingFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  All ({activeUpcoming.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUpcomingFilter('critical')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${upcomingFilter === 'critical'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>Critical (&lt;48h)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUpcomingFilter('week')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${upcomingFilter === 'week'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>Next 7 Days</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUpcomingFilter('extended')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${upcomingFilter === 'extended'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span className="w-2 h-2 rounded-full bg-slate-400" />
                  <span>Extended Term</span>
                </button>
              </div>
            </div>

            {visibleUpcoming.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500 bg-[#faf9f6] rounded-xl border border-slate-200/80">
                <span className="material-symbols-outlined text-3xl text-slate-400 mb-1.5">event_available</span>
                <p className="text-sm font-semibold text-slate-800">No upcoming loan repayments in this window</p>
                <p className="text-xs text-slate-500 mt-0.5">Switch filter or create a new loan agreement to track scheduled returns here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {visibleUpcoming.slice(0, 4).map(({ b, bucket }, idx) => {
                  const pillStyles =
                    bucket === 'critical'
                      ? 'bg-rose-50 text-rose-700 border-rose-200/70'
                      : bucket === 'week'
                        ? 'bg-amber-50 text-amber-800 border-amber-200/70'
                        : 'bg-slate-100 text-slate-600 border-slate-200/80';
                  const dotColor =
                    bucket === 'critical'
                      ? 'bg-rose-500'
                      : bucket === 'week'
                        ? 'bg-amber-500'
                        : 'bg-slate-400';
                  const rateDisplay =
                    b.interestRate === 0
                      ? '0%'
                      : b.interestRatePeriod === '/ year'
                        ? `${b.interestRate}% p.a.`
                        : `${b.interestRate}%${b.interestRatePeriod === '/ month' ? '/mo' : ''}`;

                  return (
                    <div
                      key={b.id || idx}
                      onClick={() => setSelectedBorrower(b)}
                      className="bg-[#faf9f6] p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between hover:border-[#d4af37] hover:shadow-xs transition-all cursor-pointer group"
                      title={`Click to view ${b.name}'s Dossier`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${pillStyles}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                          <span>{b.nextDueDate || 'Active Term'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200/90 text-[11px] font-bold text-slate-800 shrink-0">
                          {rateDisplay}
                        </span>
                      </div>

                      <div className="my-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                          {b.contractType || 'PROMISSORY NOTE'}
                        </span>
                        <h3 className="font-semibold text-sm text-[#0f172a] leading-tight group-hover:text-[#9a761e] transition-colors flex items-center justify-between">
                          <span className="truncate">{b.name}</span>
                          <span className="material-symbols-outlined text-sm text-slate-400 group-hover:text-[#9a761e] shrink-0">
                            chevron_right
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 truncate mt-1">
                          {b.contactOrNote || b.phone || 'Promissory Note'}
                        </p>
                      </div>

                      <div className="pt-2.5 mt-3 border-t border-slate-200/80 flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                          PRINCIPAL
                        </span>
                        <AmountDisplay amount={b.principalAmount} privacyMode={privacyMode} size="sm" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* People You Lent Money To (Master Ledger Container) */}
      <div data-tour="loan-directory" className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        {/* Header Filter Bar */}
        <div className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200">
          <div>
            <h2 className="font-serif text-lg md:text-xl text-[#0f172a] font-bold tracking-tight">
              People You Lent Money To
            </h2>
            <div className="text-xs text-[#45464d] flex items-center gap-1 flex-wrap">
              <span>{filteredBorrowers.length} records •</span>
              <AmountDisplay amount={totalPrincipalLent} privacyMode={privacyMode} size="xs" />
              <span>total principal outstanding</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Switcher: Table vs Cards */}
            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl border border-slate-200 mr-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'table'
                    ? 'bg-white text-[#0f172a] shadow-2xs font-bold'
                    : 'text-[#45464d] hover:text-[#0f172a]'
                  }`}
                title="Table View"
              >
                <span className="material-symbols-outlined text-sm">table_chart</span>
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'cards'
                    ? 'bg-white text-[#0f172a] shadow-2xs font-bold'
                    : 'text-[#45464d] hover:text-[#0f172a]'
                  }`}
                title="List View (Cards)"
              >
                <span className="material-symbols-outlined text-sm">view_agenda</span>
                <span>Cards</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[200px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-base text-slate-400">
                search
              </span>
              <input
                type="text"
                placeholder="Search borrower..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full bg-[#faf9f6] border border-slate-200 pl-8 pr-3 rounded-xl text-xs text-[#0f172a] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
              />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${statusFilter === 'all'
                    ? 'bg-white text-[#0f172a] shadow-2xs'
                    : 'text-[#45464d] hover:text-[#0f172a]'
                  }`}
              >
                All ({borrowers.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${statusFilter === 'active'
                    ? 'bg-white text-[#0f172a] shadow-2xs'
                    : 'text-[#45464d] hover:text-[#0f172a]'
                  }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('grace')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${statusFilter === 'grace'
                    ? 'bg-white text-[#0f172a] shadow-2xs'
                    : 'text-[#45464d] hover:text-[#0f172a]'
                  }`}
              >
                Grace ({graceCount})
              </button>
            </div>

            {/* Universal Date Filter Dropdown with 7 Presets, Single Date, & Date Range */}
            <DateFilterDropdown value={dateFilter} onChange={setDateFilter} />

            {/* Export Button */}
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-[#0f172a] text-xs font-semibold flex items-center gap-1 hover:bg-[#faf9f6] transition-all cursor-pointer shadow-2xs"
            >
              <span className="material-symbols-outlined text-sm">download</span>
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* View 1: Table View */}
        {viewMode === 'table' && (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse table-fixed min-w-[850px]">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[18%]" />
                <col className="w-[16%]" />
                <col className="w-[14%]" />
                <col className="w-[15%]" />
                <col className="w-[15%]" />
              </colgroup>
              <thead>
                <tr className="bg-[#faf9f6] border-b border-slate-200 text-[#76777d] text-[11px] uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Borrower Name</th>
                  <th className="py-3 px-4">Amount &amp; Mode</th>
                  <th className="py-3 px-4">Rate &amp; Terms</th>
                  <th className="py-3 px-4">Next Due Date</th>
                  <th className="py-3 px-4">Received / Total</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-[#0f172a] bg-white">
                {filteredBorrowers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-slate-500">
                      No active promissory contracts found. Click &quot;Lend Money&quot; to log your first loan.
                    </td>
                  </tr>
                ) : (
                  paginatedBorrowers.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Borrower */}
                      <td className="py-3.5 px-4">
                        <div
                          onClick={() => setSelectedBorrower(b)}
                          className="flex items-center gap-2.5 cursor-pointer group"
                          title={`Click to view ${b.name}'s Dossier & Profile`}
                        >
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-transform group-hover:scale-105 shadow-2xs ${b.avatarBg} ${b.avatarText}`}
                          >
                            {b.initials}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-slate-900 truncate group-hover:text-[#9a761e] transition-colors flex items-center gap-1">
                              <span>{b.name}</span>
                              <span className="material-symbols-outlined text-[13px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                                chevron_right
                              </span>
                            </span>
                            <span className="text-[11px] text-[#76777d] truncate">{b.contactOrNote}</span>
                          </div>
                        </div>
                      </td>

                      {/* Amount & Payment Mode */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <AmountDisplay amount={b.principalAmount} privacyMode={privacyMode} size="sm" />
                          <div className="flex items-center gap-1 mt-0.5 text-[11px] text-[#45464d]">
                            <span className="material-symbols-outlined text-xs text-[#9a761e]">
                              {b.paymentModeIcon}
                            </span>
                            <span className="truncate">{b.paymentMode}</span>
                          </div>
                          <span className="text-[10px] text-[#76777d]">Given: {b.dateGiven}</span>
                        </div>
                      </td>

                      {/* Interest Rate & Terms */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-[#9a761e]">{b.interestRate}%</span>
                            <span className="text-[11px] text-[#45464d]">{b.interestRatePeriod}</span>
                          </div>
                          <span className="text-[11px] text-[#45464d] truncate">{b.payoutFrequency}</span>
                          <span className="text-[10px] text-[#76777d]">{b.termLabel}</span>
                        </div>
                      </td>

                      {/* Next Due Date */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900">{b.nextDueDate}</span>
                          <div className="inline-flex items-center gap-1 mt-0.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#fdf8ea] text-[#0f172a] border border-[#d4af37]/30 text-[10px] font-semibold">
                              <span className="material-symbols-outlined text-[11px] text-[#9a761e]">schedule</span>
                              <AmountDisplay amount={b.nextDueAmount} privacyMode={privacyMode} size="xs" suffix=" Due" />
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Received / Total */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col min-w-[130px]">
                          <div className="flex justify-between items-center mb-1 text-[11px]">
                            <AmountDisplay amount={b.receivedAmount} privacyMode={privacyMode} size="xs" />
                            <span className="text-[#76777d] inline-flex items-baseline gap-1">
                              <span>of</span>
                              <AmountDisplay amount={b.totalReceivable} privacyMode={privacyMode} size="xs" />
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-[#0f172a] h-full rounded-full transition-all duration-300"
                              style={{ width: `${b.progressPercent}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[#76777d] mt-1">
                            {b.progressPercent}% repaid
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        {renderActionButtons(b)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* View 2: Cards (List) View */}
        {viewMode === 'cards' && (
          <div className="flex flex-col gap-4 p-4 md:p-5 bg-slate-50/60">
            {filteredBorrowers.length === 0 ? (
              <div className="py-14 px-4 flex flex-col items-center justify-center text-center bg-white rounded-2xl border border-slate-200">
                <div className="w-16 h-16 rounded-2xl bg-[#fdf8ea] border border-[#d4af37]/30 flex items-center justify-center text-[#9a761e] mb-3">
                  <span className="material-symbols-outlined text-3xl">handshake</span>
                </div>
                <h3 className="font-headline-sm text-base font-semibold text-slate-900 mb-1">
                  No active promissory contracts
                </h3>
                <p className="font-body-sm text-xs text-slate-500 max-w-sm mb-4">
                  Log your first borrower contract or lending disbursal to begin automated interest tracking.
                </p>
                <button
                  type="button"
                  onClick={() => openModal('loan')}
                  className="px-4 py-2.5 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">add</span>
                  <span>Lend Money / New Borrower</span>
                </button>
              </div>
            ) : (
              paginatedBorrowers.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-2xs hover:border-[#d4af37]/40 transition-all flex flex-col gap-3.5"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3.2fr)_minmax(0,2.6fr)_minmax(0,2.1fr)_165px] items-center gap-4 lg:gap-6">
                    {/* Left: Avatar + Details */}
                    <div
                      onClick={() => setSelectedBorrower(b)}
                      className="flex items-start gap-3.5 cursor-pointer group min-w-0"
                      title={`Click to view ${b.name}'s Dossier & Profile`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-11 h-11 rounded-full font-bold flex items-center justify-center border border-slate-200 shadow-2xs text-sm transition-transform group-hover:scale-105 ${b.avatarBg} ${b.avatarText}`}
                        >
                          {b.initials}
                        </div>
                        {b.badgeNumber && (
                          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#d4af37] text-[#0f172a] font-bold text-[10px] flex items-center justify-center border border-white">
                            {b.badgeNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-[#0f172a] text-sm md:text-base leading-snug group-hover:text-[#9a761e] transition-colors flex items-center gap-1">
                            <span>{b.name}</span>
                            <span className="material-symbols-outlined text-sm text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                              arrow_forward
                            </span>
                          </span>
                        </div>
                        <span className="text-xs text-[#76777d] mt-0.5 truncate">{b.contactOrNote}</span>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {b.contractType && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-[#45464d] border border-slate-200">
                              {b.contractType}
                            </span>
                          )}
                          {b.priorityTag && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#fdf8ea] text-[#9a761e] border border-[#d4af37]/30">
                              {b.priorityTag}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Middle Left: Balance Due Progress */}
                    <div className="flex flex-col w-full min-w-0">
                      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                        <span className="text-[10px] text-[#76777d] uppercase font-semibold shrink-0">BALANCE DUE</span>
                        <AmountDisplay amount={b.nextDueAmount} privacyMode={privacyMode} size="base" />
                        <span className="text-xs text-[#76777d] inline-flex items-baseline gap-1">
                          <span>/</span>
                          <AmountDisplay amount={b.totalReceivable} privacyMode={privacyMode} size="sm" />
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden my-1">
                        <div
                          className="bg-[#eed885] h-full rounded-full transition-all duration-300"
                          style={{ width: `${b.progressPercent}%` }}
                        />
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-[#76777d] whitespace-nowrap gap-1">
                        <AmountDisplay amount={b.receivedAmount} privacyMode={privacyMode} size="xs" suffix="Paid to date" />
                        <span className="font-semibold text-[#0f172a]">{b.progressPercent}% cleared</span>
                      </div>
                    </div>

                    {/* Middle Right: Strict Due Date */}
                    <div className="flex flex-col text-xs text-[#45464d] w-full min-w-0">
                      <span className="text-[10px] uppercase font-semibold text-[#76777d]">STRICT DUE DATE</span>
                      <div className="flex items-center gap-1 font-semibold text-[#0f172a] mt-0.5 whitespace-nowrap">
                        <span className="material-symbols-outlined text-sm text-[#9a761e]">calendar_today</span>
                        <span>{b.nextDueDate}</span>
                        <span className="text-[11px] font-normal text-[#76777d]">({b.dueCountdownText})</span>
                      </div>
                    </div>

                    {/* Right Actions: Eye symbol (View Dossier) & View Payment/s / Mark as Paid */}
                    {renderActionButtons(b)}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Table Footer Meta & Summary */}
        <div className="p-4 bg-[#faf9f6] border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[#45464d] text-xs font-medium">
          <div className="flex items-center gap-2">
            <span>
              Showing {paginatedBorrowers.length} of {filteredBorrowers.length} matching ({borrowers.length} total)
            </span>
            <span className="text-[#76777d]">•</span>
            <span className="text-[#0f172a] font-semibold">
              Total Money Lent:{' '}
              <span className="text-[#9a761e] font-bold">
                {privacyMode ? '••••••' : `₹${totalPrincipalLent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeLoansPage <= 1}
              onClick={() => setLoansPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#45464d] hover:text-[#0f172a] hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs"
            >
              Previous
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded-lg bg-[#0f172a] text-white font-bold flex items-center justify-center text-xs"
            >
              {safeLoansPage}
            </button>
            <button
              type="button"
              disabled={safeLoansPage >= totalLoanPages}
              onClick={() => setLoansPage((p) => Math.min(totalLoanPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#45464d] hover:text-[#0f172a] hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-xs"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Edit Borrower & Terms Modal */}
      <EditBorrowerModal
        borrower={editingBorrower}
        onClose={() => setEditingBorrower(null)}
        onSaved={showToast}
      />

      {/* Full / Partial / Extra Payment Settlement Modal */}
      <CombinedSettleModal
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
        onConfirm={({ mode, paidAmount, remainingCarryForward }) => {
          if (!settleTarget) return;
          recordLoanRepayment(settleTarget.id, paidAmount, 'UPI', {
            mode,
            totalCombinedDue: settleTarget.totalAmount,
          });
          if (remainingCarryForward < 0) {
            showToast(
              `Recorded ₹${paidAmount.toLocaleString('en-IN')} from ${settleTarget.name}. Extra ₹${Math.abs(remainingCarryForward).toLocaleString('en-IN')} deducted from next due.`
            );
          } else if (remainingCarryForward > 0) {
            showToast(
              `Recorded ₹${paidAmount.toLocaleString('en-IN')} from ${settleTarget.name}. Remaining ₹${remainingCarryForward.toLocaleString('en-IN')} carried forward to next due.`
            );
          } else {
            showToast(`Recorded full payment of ₹${paidAmount.toLocaleString('en-IN')} from ${settleTarget.name}.`);
          }
        }}
      />
    </div>
  );
}
