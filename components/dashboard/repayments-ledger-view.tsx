'use client';

import React, { useState, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useFinance } from '@/components/context/finance-context';
import { BorrowerLoan } from './loans-interest-view';
import { AmountDisplay } from '@/components/ui/amount-display';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import { CombinedSettleModal, CombinedSettleTarget } from './combined-settle-modal';
import { downloadCsvFile } from '@/lib/csv-export';

interface RepaymentsLedgerViewProps {
  borrower: BorrowerLoan;
  onBackToProfile: () => void;
  onBackToLoans?: () => void;
}

interface InstallmentRow {
  installmentNum: number;
  dueDate: string;
  amount: number;
  baseAmount?: number;
  paidAmount?: number;
  carryForwardAmount?: number;
  note?: string;
  paymentDate: string;
  method: string;
  referenceId: string;
  status: 'Completed' | 'Partial' | 'Overdue' | 'Upcoming';
}

interface AdvanceGroupData {
  advanceId: string;
  sanctionedAmount: number;
  statusTag: 'Active' | 'Completed / Closed';
  disbursedDate: string;
  agent: string;
  originBorrowerName?: string;
  mergedAt?: string;
  installmentSummary: string;
  collectedAmount: number;
  collectedRatio: string;
  remainingAmount: number;
  installments: InstallmentRow[];
}

export function RepaymentsLedgerView({ borrower, onBackToProfile, onBackToLoans }: RepaymentsLedgerViewProps) {
  const { privacyMode, setActiveTab, recordLoanRepayment } = useFinance();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Completed' | 'Partial' | 'Overdue' | 'Upcoming'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [settleTarget, setSettleTarget] = useState<CombinedSettleTarget | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const toggleGroup = (advanceId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [advanceId]: !prev[advanceId] }));
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Dynamic Advance Group(s) derived directly from the active borrower (supports multi-advance borrowers like Priya)
  const advanceGroups: AdvanceGroupData[] = useMemo(() => {
    const buildGroup = (opts: {
      advanceId: string;
      sanctioned: number;
      totalReceivable: number;
      collected: number;
      tenure: number;
      disbursedDate: string;
      agent: string;
      originBorrowerName?: string;
      mergedAt?: string;
      advNextDueDate?: string;
      recordedReps: typeof borrower.repayments;
      overdueCountVal: number;
      carryForwardVal: number;
      useBorrowerNextDue?: boolean;
    }): AdvanceGroupData => {
      const tenure = Math.max(1, opts.tenure);
      const totalReceivable = Math.max(0, opts.totalReceivable);
      const collected = Math.max(0, opts.collected);
      const remaining = Math.max(0, totalReceivable - collected);
      const isBullet =
        borrower.repaymentMode === 'interest_only_bullet' ||
        (borrower.contractType || '').toLowerCase().includes('interest-only') ||
        (borrower.payoutFrequency || '').toLowerCase().includes('interest-only');
      const monthlyInt = Math.round(opts.sanctioned * ((borrower.interestRate || 0) / 100));
      const baseAmt = isBullet && monthlyInt > 0 ? monthlyInt : Math.round(totalReceivable / tenure);
      const recordedReps = opts.recordedReps || [];
      const completedRepsOnly = recordedReps.filter((r) => r.status === 'Completed');
      const settledOrPartialReps = recordedReps.filter((r) => r.status === 'Completed' || r.status === 'Partial');
      const partialRepsCount = recordedReps.filter((r) => r.status === 'Partial').length;
      const completedCount =
        completedRepsOnly.length > 0
          ? Math.min(tenure, completedRepsOnly.length)
          : partialRepsCount > 0
          ? 0
          : baseAmt > 0
          ? Math.min(tenure, Math.floor(collected / baseAmt))
          : 0;
      const overdueCount = Math.min(Math.max(0, tenure - completedCount), opts.overdueCountVal);

      const parseDateVal = (raw?: string): Date | null => {
        if (!raw) return null;
        const lower = raw.toLowerCase().trim();
        if (lower === 'next month' || lower === 'upcoming') return null;
        if (lower.includes('today')) return new Date();
        const iso = raw.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
        const parsed = new Date(/\d{4}/.test(raw) ? raw : `${raw}, ${new Date().getFullYear()}`);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
      };
      const addMonths = (d: Date, delta: number) => {
        const rawM = d.getMonth() + delta;
        const y = d.getFullYear() + Math.floor(rawM / 12);
        const m = ((rawM % 12) + 12) % 12;
        const maxD = new Date(y, m + 1, 0).getDate();
        return new Date(y, m, Math.min(d.getDate(), maxD));
      };
      const explicitDue = parseDateVal(opts.advNextDueDate || (opts.useBorrowerNextDue ? borrower.nextDueDate : undefined));
      const disbursedParsed = parseDateVal(opts.disbursedDate) || new Date();
      // If no explicit nextDueDate is stored, first installment defaults to initial/disbursed date + 1 month
      const baseDate = explicitDue || addMonths(disbursedParsed, 1);

      let carryApplied = false;
      const installments: InstallmentRow[] = Array.from({ length: tenure }, (_, idx) => {
        const num = idx + 1;
        const repMatch = recordedReps.find((r) => r.installmentNum === num) || settledOrPartialReps[idx];
        const isLast = num === tenure;
        const instAmt = isLast ? Math.max(0, totalReceivable - baseAmt * (tenure - 1)) : baseAmt;

        const due = addMonths(baseDate, idx - completedCount);
        const dueLabel = due.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

        if (repMatch?.status === 'Partial') {
          const paid = repMatch.paidAmount ?? Math.max(0, instAmt - (repMatch.carryForwardAmount || 0));
          const cf = repMatch.carryForwardAmount ?? Math.max(0, instAmt - paid);
          return {
            installmentNum: num,
            dueDate: repMatch.dueDate || dueLabel,
            amount: instAmt,
            baseAmount: instAmt,
            paidAmount: paid,
            carryForwardAmount: cf,
            note: repMatch.note || `Paid ₹${paid.toLocaleString('en-IN')} • ₹${cf.toLocaleString('en-IN')} carried forward`,
            paymentDate: repMatch.paymentDate || dueLabel,
            method: repMatch.method || borrower.paymentMode || 'UPI',
            referenceId: repMatch.referenceId || `REF-${borrower.badgeNumber || '1'}${String(num).padStart(3, '0')}`,
            status: 'Partial' as const,
          };
        }

        if (idx < completedCount) {
          return {
            installmentNum: num,
            dueDate: repMatch?.dueDate || dueLabel,
            amount: repMatch?.amount || instAmt,
            baseAmount: instAmt,
            paymentDate: repMatch?.paymentDate || dueLabel,
            method: repMatch?.method || borrower.paymentMode || 'UPI',
            referenceId: repMatch?.referenceId || `REF-${borrower.badgeNumber || '1'}${String(num).padStart(3, '0')}`,
            status: 'Completed' as const,
          };
        }

        if (idx < completedCount + overdueCount) {
          return {
            installmentNum: num,
            dueDate: repMatch?.dueDate || dueLabel,
            amount: repMatch?.amount || instAmt,
            baseAmount: instAmt,
            paymentDate: 'Overdue',
            method: borrower.paymentMode || 'UPI',
            referenceId: '—',
            status: 'Overdue' as const,
          };
        }

        const carryForward = !carryApplied ? opts.carryForwardVal : 0;
        if (carryForward > 0) carryApplied = true;
        return {
          installmentNum: num,
          dueDate:
            repMatch?.dueDate ||
            (idx === completedCount && opts.useBorrowerNextDue && borrower.nextDueDate ? borrower.nextDueDate : dueLabel),
          amount: instAmt + carryForward,
          baseAmount: instAmt,
          carryForwardAmount: carryForward > 0 ? carryForward : undefined,
          note: carryForward > 0 ? `Includes +₹${carryForward.toLocaleString('en-IN')} carried forward from partial payment` : undefined,
          paymentDate: '—',
          method: borrower.paymentMode || 'UPI',
          referenceId: '—',
          status: 'Upcoming' as const,
        };
      });

      const ratioPct = totalReceivable > 0 ? Math.round((collected / totalReceivable) * 100) : 0;
      return {
        advanceId: opts.advanceId,
        sanctionedAmount: opts.sanctioned,
        statusTag: remaining === 0 ? 'Completed / Closed' : 'Active',
        disbursedDate: opts.disbursedDate,
        agent: opts.agent,
        originBorrowerName: opts.originBorrowerName,
        mergedAt: opts.mergedAt,
        installmentSummary: isBullet
          ? tenure > 1
            ? `${tenure - 1} × ₹${baseAmt.toLocaleString('en-IN')} Interest + ₹${Math.max(0, totalReceivable - baseAmt * (tenure - 1)).toLocaleString('en-IN')} at Maturity`
            : `1 Maturity Payment of ₹${totalReceivable.toLocaleString('en-IN')}`
          : `${tenure} Installments of ₹${baseAmt.toLocaleString('en-IN')}`,
        collectedAmount: collected,
        collectedRatio: `${ratioPct}%`,
        remainingAmount: remaining,
        installments,
      };
    };

    if (borrower.advances && borrower.advances.length > 0) {
      return borrower.advances.map((adv, idx) => {
        const totalRec = Math.max(0, adv.total || adv.issueAmount);
        const rem = Math.max(0, adv.outstandingTotal);
        const col = Math.max(0, totalRec - rem);
        const reps =
          adv.repayments && adv.repayments.length > 0
            ? adv.repayments
            : (borrower.repayments || []).filter((r) =>
                r.advanceId ? r.advanceId === adv.advanceId || r.advanceId === adv.id : idx === 0
              );
        const ten = adv.tenureMonths || (idx === 0 ? borrower.tenureMonths || 12 : 8);
        return buildGroup({
          advanceId: adv.advanceId,
          sanctioned: adv.issueAmount,
          totalReceivable: totalRec,
          collected: col,
          tenure: ten,
          disbursedDate: adv.issueDate,
          agent: adv.agent,
          originBorrowerName: adv.originBorrowerName,
          mergedAt: adv.mergedAt,
          advNextDueDate: adv.nextDueDate,
          recordedReps: reps,
          overdueCountVal: adv.overdueCount || 0,
          carryForwardVal: adv.carryForwardAmount || 0,
          useBorrowerNextDue: idx === 0,
        });
      });
    }

    const totalReceivable = Math.max(0, borrower.totalReceivable || borrower.principalAmount || 0);
    const collected = Math.max(0, borrower.receivedAmount || 0);
    return [
      buildGroup({
        advanceId: borrower.borrowerId ? `ADV-${borrower.borrowerId}` : `ADV-${borrower.badgeNumber || 1}091`,
        sanctioned: borrower.principalAmount,
        totalReceivable,
        collected,
        tenure: borrower.tenureMonths || 12,
        disbursedDate: borrower.dateGiven || 'Today',
        agent: borrower.paymentMode || 'Direct Transfer',
        recordedReps: borrower.repayments,
        overdueCountVal: borrower.overdueCount || 0,
        carryForwardVal: borrower.carryForwardAmount || 0,
        useBorrowerNextDue: true,
      }),
    ];
  }, [borrower]);

  // Filtered Advances
  const filteredGroups = useMemo(() => {
    return advanceGroups
      .map((group) => {
        const matchingInstallments = group.installments.filter((inst) => {
          const matchesStatus = statusFilter === 'all' || inst.status === statusFilter;
          const q = searchQuery.toLowerCase().trim();
          const matchesQuery =
            !q ||
            inst.referenceId.toLowerCase().includes(q) ||
            inst.dueDate.toLowerCase().includes(q) ||
            inst.paymentDate.toLowerCase().includes(q) ||
            inst.method.toLowerCase().includes(q) ||
            inst.amount.toString().includes(q) ||
            group.advanceId.toLowerCase().includes(q);

          return matchesStatus && matchesQuery;
        });

        return {
          ...group,
          installments: matchingInstallments,
        };
      })
      .filter((g) => g.installments.length > 0);
  }, [advanceGroups, searchQuery, statusFilter]);

  const totalFilteredCount = filteredGroups.reduce((sum, g) => sum + g.installments.length, 0);

  // Export CSV (RFC-4180 + formula-safe + Blob download so # and special chars never truncate)
  const handleExportCSV = () => {
    const headers = [
      'Advance ID',
      'Installment #',
      'Due Date',
      'Amount',
      'Payment Date',
      'Method',
      'Reference ID',
      'Status',
    ];

    const rows: (string | number)[][] = [];
    advanceGroups.forEach((g) => {
      g.installments.forEach((inst) => {
        rows.push([
          g.advanceId,
          inst.installmentNum,
          inst.dueDate,
          inst.amount,
          inst.paymentDate,
          inst.method,
          inst.referenceId,
          inst.status,
        ]);
      });
    });

    downloadCsvFile(
      `repayments_ledger_${borrower.name.replace(/\s+/g, '_')}_audit.csv`,
      headers,
      rows
    );

    showToast(`Downloaded Repayments Ledger Audit CSV for ${borrower.name}`);
  };

  // Export Branded PDF with Logo Emblem
  const handleExportPDF = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const doc = new jsPDF();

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
                const r = 50;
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
            } catch {}
            resolve(null);
          };
          logoImg.onerror = () => {
            clearTimeout(timer);
            resolve(null);
          };
          logoImg.src = '/brand-logo.png';
        });

        if (logoData) {
          doc.addImage(logoData, 'PNG', 166, 14, 30, 20);
        }
      } catch (logoErr) {
        console.warn('Brand logo embed skipped:', logoErr);
      }

      // Header & Brand Emblem
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('PERSONAL TRACKER', 14, 18);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 142, 40);
      doc.text('SOVEREIGN WEALTH & LENDING SUITE', 14, 23);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('REPAYMENTS LEDGER & SUMMARY BREAKDOWN', 14, 32);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated on: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}  |  Borrower Audit Folio: ${borrower.name}`,
        14,
        37
      );

      // Borrower & Portfolio Summary Box
      const totalSanctioned = advanceGroups.reduce((s, g) => s + g.sanctionedAmount, 0);
      const collected = advanceGroups.reduce((s, g) => s + g.collectedAmount, 0);
      const remaining = advanceGroups.reduce((s, g) => s + g.remainingAmount, 0);
      const totalCollectible = collected + remaining;
      const recoveryPct = totalCollectible > 0 ? Math.round((collected / totalCollectible) * 100) : 0;
      const allInsts = advanceGroups.flatMap((g) => g.installments);
      const overdueInsts = allInsts.filter((i) => i.status === 'Overdue');
      const partialInsts = allInsts.filter((i) => i.status === 'Partial');
      const nextUpcoming = allInsts.find((i) => i.status === 'Upcoming');
      const overdueSum = overdueInsts.reduce((s, i) => s + i.amount, 0);
      const carryForward = borrower.carryForwardAmount || partialInsts.reduce((s, i) => s + (i.carryForwardAmount || 0), 0);
      const nextBase = nextUpcoming ? nextUpcoming.baseAmount ?? nextUpcoming.amount : 0;
      const combinedDueNow = overdueSum + nextBase + carryForward;

      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, 42, 182, 34, 2.5, 2.5, 'FD');

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('BORROWER', 20, 48);
      doc.text('CONTRACT / TENURE', 80, 48);
      doc.text('OVERDUE / PARTIAL', 140, 48);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(borrower.name, 20, 53);
      doc.text(`${borrower.contractType || 'Standard'} (${borrower.tenureMonths || 12}M)`, 80, 53);
      doc.setTextColor(overdueInsts.length > 0 ? 190 : 15, overdueInsts.length > 0 ? 18 : 23, overdueInsts.length > 0 ? 60 : 42);
      doc.text(`${overdueInsts.length} Overdue | ${partialInsts.length} Partial`, 140, 53);

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('TOTAL SANCTIONED', 20, 59);
      doc.text('COLLECTED TO DATE', 80, 59);
      doc.text('TOTAL OUTSTANDING', 140, 59);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`Rs. ${totalSanctioned.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 20, 64);
      doc.setTextColor(5, 150, 105);
      doc.text(`Rs. ${collected.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${recoveryPct}%)`, 80, 64);
      doc.setTextColor(remaining > 0 ? 190 : 15, remaining > 0 ? 18 : 23, remaining > 0 ? 60 : 42);
      doc.text(`Rs. ${remaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 140, 64);

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 142, 40);
      const advFormula = advanceGroups
        .map((g) => `${g.advanceId}: Rs. ${g.remainingAmount.toLocaleString('en-IN')}`)
        .join(' + ');
      doc.text(
        `TO COLLECT FORMULA: ${advFormula} = Total to Collect: Rs. ${remaining.toLocaleString('en-IN')}`,
        20,
        72
      );

      let tableStartY = 80;
      if (overdueSum > 0 || carryForward > 0) {
        doc.setDrawColor(253, 164, 175);
        doc.setFillColor(255, 241, 242);
        doc.roundedRect(14, 79, 182, 11, 2, 2, 'FD');
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(159, 18, 57);
        doc.text(
          `COMBINED DUE NOW: Rs. ${combinedDueNow.toLocaleString('en-IN')}  (Overdue: Rs. ${overdueSum.toLocaleString('en-IN')} + Next Due: Rs. ${nextBase.toLocaleString('en-IN')} + Partial Carry-Forward: Rs. ${carryForward.toLocaleString('en-IN')})`,
          18,
          86
        );
        tableStartY = 94;
      }

      // Installments Table
      const tableHead = [['Advance', '#', 'Due Date', 'Amount', 'Payment Date', 'Method', 'Reference / Notes', 'Status']];
      const tableBody: string[][] = [];
      filteredGroups.forEach((g) => {
        g.installments.forEach((inst) => {
          const amtText =
            inst.status === 'Partial' && inst.paidAmount !== undefined
              ? `Rs. ${inst.paidAmount.toLocaleString('en-IN')} / Rs. ${inst.amount.toLocaleString('en-IN')}`
              : inst.carryForwardAmount && inst.status === 'Upcoming'
              ? `Rs. ${inst.amount.toLocaleString('en-IN')} (+Rs. ${inst.carryForwardAmount.toLocaleString('en-IN')} CF)`
              : `Rs. ${inst.amount.toLocaleString('en-IN')}`;
          const refOrNote = inst.note ? `${inst.referenceId} (${inst.note.replace(/₹/g, 'Rs. ')})` : inst.referenceId;
          tableBody.push([
            g.originBorrowerName ? `${g.advanceId} (Merged: ${g.originBorrowerName})` : g.advanceId,
            `#${inst.installmentNum}`,
            inst.dueDate,
            amtText,
            inst.paymentDate,
            inst.method,
            refOrNote,
            inst.status,
          ]);
        });
      });

      const runAutoTable =
        (autoTable as unknown as { default?: typeof autoTable }).default || autoTable;
      runAutoTable(doc, {
        startY: tableStartY,
        head: tableHead,
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
        },
        styles: {
          fontSize: 7.5,
          cellPadding: 2.8,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold' },
          1: { halign: 'center' },
          3: { halign: 'right', fontStyle: 'bold' },
          7: { halign: 'center', fontStyle: 'bold' },
        },
      });

      const finalY =
        (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
          ? (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
          : 180;
      doc.setFontSize(7);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(148, 163, 184);
      doc.text(
        'This repayments ledger audit folio is generated by Personal Tracker for private ledger documentation & borrower clarity.',
        14,
        Math.min(finalY, 282)
      );

      const fileName = `Repayments_Ledger_${borrower.name.replace(/\s+/g, '_')}_Audit.pdf`;
      doc.save(fileName);
      showToast(`Downloaded ${fileName}`);
    } catch (err) {
      console.error('PDF Generation Error:', err);
      showToast('Failed to generate PDF');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex flex-col w-full space-y-6 font-sans text-slate-800 antialiased animate-fadeIn pb-12">
      {/* Toast Notification */}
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
              if (onBackToLoans) onBackToLoans();
              else onBackToProfile();
              setActiveTab('overview');
            },
          },
          {
            label: 'Loans & Interest Ledger',
            onClick: () => {
              if (onBackToLoans) onBackToLoans();
              else onBackToProfile();
              setActiveTab('lending');
            },
          },
          {
            label: 'Borrower Dossier',
            onClick: onBackToProfile,
            badge: borrower.borrowerId || (borrower.id ? `PD-${borrower.id.slice(0, 5)}` : 'PD-90803'),
          },
          { label: 'Repayments Ledger' },
        ]}
      />

      {/* Header Title Row with Action Button (Unboxed) */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-2xl md:text-3xl text-slate-900 tracking-tight font-semibold">
            Repayments Ledger &amp; Summary Breakdown
          </h1>
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            {(() => {
              const activeCnt = advanceGroups.filter((g) => g.statusTag === 'Active').length;
              const closedCnt = advanceGroups.filter((g) => g.statusTag !== 'Active').length;
              return (
                <>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{activeCnt} Active {activeCnt === 1 ? 'Advance' : 'Advances'}</span>
                  </span>
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span>{closedCnt} Closed {closedCnt === 1 ? 'Advance' : 'Advances'}</span>
                  </span>
                </>
              );
            })()}
          </div>
        </div>

        {/* Action Buttons: Download Branded PDF & Export Audit CSV */}
        <div className="flex items-center space-x-2.5 shrink-0 flex-wrap gap-y-2">
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={isDownloadingPdf}
            className={`btn-shimmer ${isDownloadingPdf ? 'is-loading' : ''} inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-[#d4af37]/60 bg-[#f7f2e2] hover:bg-[#efe6ca] text-[#8a6510] font-semibold text-xs shadow-xs transition cursor-pointer disabled:opacity-60`}
            title="Download branded Repayments Ledger PDF"
          >
            <span className="material-symbols-outlined text-[16px]">
              {isDownloadingPdf ? 'progress_activity' : 'picture_as_pdf'}
            </span>
            <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#0f172a] hover:bg-slate-800 text-white font-semibold text-xs shadow-xs transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">file_download</span>
            <span>Export Audit CSV</span>
          </button>
        </div>
      </section>

      {/* PORTFOLIO SUMMARY METRIC CARDS */}
      {(() => {
        const allInsts = advanceGroups.flatMap((g) => g.installments);
        const settledCount = allInsts.filter((i) => i.status === 'Completed').length;
        const partialInsts = allInsts.filter((i) => i.status === 'Partial');
        const overdueInsts = allInsts.filter((i) => i.status === 'Overdue');
        const overdueTotal = overdueInsts.reduce((s, i) => s + i.amount, 0);
        const carryForwardTotal = allInsts.reduce((s, i) => s + (i.carryForwardAmount || 0), 0) || borrower.carryForwardAmount || 0;
        const totalSanctioned = advanceGroups.reduce((s, g) => s + g.sanctionedAmount, 0);
        const totalCollectedAll = advanceGroups.reduce((s, g) => s + g.collectedAmount, 0);
        const totalOutstanding = advanceGroups.reduce((s, g) => s + g.remainingAmount, 0);
        const totalCollectibleAll = totalCollectedAll + totalOutstanding;
        const recoveryPctAll = totalCollectibleAll > 0 ? Math.round((totalCollectedAll / totalCollectibleAll) * 100) : 0;
        return (
        <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Metric 1: Total Sanctioned */}
        <div className="bg-white border border-slate-200/90 p-5 rounded-2xl shadow-2xs flex flex-col justify-between relative overflow-hidden group hover:border-[#d4af37]/40 transition-all">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Sanctioned ({borrower.name})
            </span>
            <div className="pt-1">
              <AmountDisplay amount={totalSanctioned} privacyMode={privacyMode} size="2xl" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-slate-500 text-xs">
            <span className="flex items-center space-x-1.5">
              <span className="material-symbols-outlined text-[16px] text-slate-400">account_balance_wallet</span>
              <span>{advanceGroups.length} {advanceGroups.length === 1 ? 'Advance' : 'Advances'} • {allInsts.length} Installments</span>
            </span>
            <span className="font-mono text-xs text-slate-800 font-semibold">100% Capitalized</span>
          </div>
        </div>

        {/* Metric 2: Total Collected to Date */}
        <div className="bg-white border border-slate-200/90 p-5 rounded-2xl shadow-2xs flex flex-col justify-between relative overflow-hidden group hover:border-[#d4af37]/40 transition-all">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Total Collected to Date
            </span>
            <div className="flex items-baseline space-x-2 pt-1">
              <AmountDisplay amount={totalCollectedAll} privacyMode={privacyMode} size="2xl" color="text-emerald-700" />
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                {recoveryPctAll}% Recovery
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-slate-500 text-xs">
            <span className="flex items-center space-x-1.5 text-emerald-700 font-medium">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              <span>
                {settledCount} settled{partialInsts.length > 0 ? ` + ${partialInsts.length} partial` : ''}
              </span>
            </span>
            <span className="font-mono text-xs text-slate-500">
              {carryForwardTotal > 0 ? `₹${carryForwardTotal.toLocaleString('en-IN')} carried fwd` : 'Run-rate: Normal'}
            </span>
          </div>
        </div>

        {/* Metric 3: Total Outstanding to Collect */}
        <div className="bg-white border border-slate-200/90 p-5 rounded-2xl shadow-2xs flex flex-col justify-between relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
              Total Outstanding to Collect
            </span>
            <div className="flex items-baseline space-x-2 pt-1">
              <AmountDisplay
                amount={totalOutstanding}
                privacyMode={privacyMode}
                size="2xl"
                color="text-rose-700"
              />
              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                {overdueInsts.length > 0 ? 'Overdue Risk' : carryForwardTotal > 0 ? 'Partial Carry' : 'Active Schedule'}
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-slate-500 text-xs">
            <span className="flex items-center space-x-1.5 text-rose-600 font-medium">
              <span className="material-symbols-outlined text-[16px]">
                {overdueInsts.length > 0 ? 'warning' : 'schedule'}
              </span>
              <span>
                {overdueInsts.length > 0
                  ? `Includes ${overdueInsts.length} overdue installment${overdueInsts.length > 1 ? 's' : ''}`
                  : '0 overdue installments'}
              </span>
            </span>
            <span className="text-xs text-slate-500">
              <AmountDisplay
                amount={overdueTotal}
                privacyMode={privacyMode}
                size="xs"
                color="text-slate-600"
                suffix="overdue"
              />
            </span>
          </div>
        </div>
      </div>

      {/* BREAKDOWN FORMULA BAR (Live Breakdown: Overdue + Next Due + Partial Carry-Forward) */}
      <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center space-x-2 text-slate-900">
          <span className="material-symbols-outlined text-[20px] text-[#9a761e]">functions</span>
          <span className="text-xs uppercase text-slate-900 font-bold tracking-wider">
            To Collect Breakdown Formula:
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {advanceGroups.map((g, idx) => (
            <React.Fragment key={g.advanceId}>
              {idx > 0 && <span className="text-slate-400 font-mono text-sm font-bold">+</span>}
              <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium">
                <span className="text-slate-500">{g.advanceId}:</span>
                <AmountDisplay amount={g.remainingAmount} privacyMode={privacyMode} size="xs" />
              </div>
            </React.Fragment>
          ))}
          <span className="text-slate-400 font-mono text-sm font-bold">=</span>
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-lg bg-[#eed885] text-[#0f172a] border border-[#d4af37]/30 text-xs font-bold shadow-xs">
            <span className="uppercase tracking-wider">Total to Collect:</span>
            <AmountDisplay amount={totalOutstanding} privacyMode={privacyMode} size="xs" />
          </div>
        </div>
      </div>
        </>
        );
      })()}

      {/* SEARCH & MULTI-FILTER BAR */}
      <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-[18px]">
            search
          </span>
          <input
            className="w-full pl-9 pr-4 py-2 bg-slate-50 text-slate-900 text-xs rounded-xl border border-slate-200 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#d4af37] transition placeholder:text-slate-400"
            id="ledgerSearch"
            placeholder="Search transactions by ID, date, or amount across all advances..."
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto justify-end flex-wrap gap-y-2">
          {/* Status Filter */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase hidden sm:inline">Status:</span>
            <select
              className="bg-slate-50 text-slate-800 text-xs py-2 px-3 rounded-xl border border-slate-200 focus:outline-none cursor-pointer focus:bg-white font-medium"
              id="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Completed' | 'Partial' | 'Overdue' | 'Upcoming')}
            >
              <option value="all">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Partial">Partial</option>
              <option value="Overdue">Overdue</option>
              <option value="Upcoming">Upcoming</option>
            </select>
          </div>

          {/* Date Range Filter Button */}
          <button
            type="button"
            onClick={() => showToast('Date range filter: Showing all active ledger dates')}
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-medium transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-slate-500">calendar_month</span>
            <span>Date: All Active</span>
            <span className="material-symbols-outlined text-[16px] text-slate-500">expand_more</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              showToast('Filters reset to default');
            }}
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition cursor-pointer"
            title="Reset Filters"
          >
            <span className="material-symbols-outlined text-[18px]">refresh</span>
          </button>
        </div>
      </div>

      {/* ADVANCE GROUPS (With Warm Luxury Sand Table Headers as in screenshot) */}
      <div className="space-y-6">
        {filteredGroups.length === 0 ? (
          <div className="bg-white border border-slate-200 p-8 rounded-2xl text-center text-slate-500 text-xs">
            No installments match your search or filter. Try clearing filters.
          </div>
        ) : (
          filteredGroups.map((group) => {
            const isCollapsed = !!collapsedGroups[group.advanceId];
            return (
            <div
              key={group.advanceId}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden"
            >
              {/* Header Summary Block (Envelope Open / Close) */}
              <div
                onClick={() => toggleGroup(group.advanceId)}
                className="p-5 bg-white hover:bg-slate-50/60 transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100"
              >
                <div className="space-y-1">
                  <div className="flex items-center space-x-3 flex-wrap">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#f7f2e2] border border-[#d4af37]/40 text-[#8a6510] shrink-0">
                      <span className="material-symbols-outlined text-[16px]">
                        {isCollapsed ? 'mail' : 'drafts'}
                      </span>
                    </span>
                    <h2 className="font-serif text-lg font-bold text-slate-900 tracking-tight flex items-baseline gap-1.5 flex-wrap">
                      <span>Advance {group.advanceId}</span>
                      <AmountDisplay amount={group.sanctionedAmount} privacyMode={privacyMode} size="base" />
                      <span>Sanctioned</span>
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        group.statusTag === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {group.statusTag}
                    </span>
                    {group.originBorrowerName && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 dark:bg-[#d4af37]/15 text-[#9a761e] dark:text-[#f3d273] border border-[#d4af37]/40">
                        <span className="material-symbols-outlined text-[13px]">call_merge</span>
                        <span>Merged from {group.originBorrowerName}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Disbursed: <span className="text-slate-900 font-semibold">{group.disbursedDate}</span> &nbsp;•&nbsp; Agent:{' '}
                    <span className="text-slate-900 font-semibold">{group.agent}</span> &nbsp;•&nbsp;{' '}
                    {group.installmentSummary}
                  </p>
                </div>

                <div className="flex items-center space-x-6 text-right">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Collected
                    </span>
                    <div className="mt-0.5">
                      <AmountDisplay amount={group.collectedAmount} privacyMode={privacyMode} size="sm" color="text-emerald-700" suffix={`(${group.collectedRatio})`} />
                    </div>
                  </div>
                  <div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider block ${
                        group.remainingAmount > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      Remaining to Collect
                    </span>
                    <div className="mt-0.5">
                      <AmountDisplay amount={group.remainingAmount} privacyMode={privacyMode} size="sm" color={group.remainingAmount > 0 ? 'text-rose-700' : 'text-slate-600'} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleGroup(group.advanceId);
                    }}
                    aria-expanded={!isCollapsed}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold transition cursor-pointer shrink-0"
                  >
                    <span>{isCollapsed ? 'Open' : 'Close'}</span>
                    <span
                      className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                        isCollapsed ? '' : 'rotate-180'
                      }`}
                    >
                      expand_more
                    </span>
                  </button>
                </div>
              </div>

              {/* Combined Overdue + Current Due Banner (Always visible even when table is collapsed) */}
              {(() => {
                const overdueInsts = group.installments.filter((i) => i.status === 'Overdue');
                const upcomingInsts = group.installments.filter((i) => i.status === 'Upcoming');
                const nextInst = upcomingInsts[0];
                const carryForward = borrower.carryForwardAmount || 0;
                if (overdueInsts.length === 0 && carryForward <= 0) return null;
                const overdueSum = overdueInsts.reduce((s, i) => s + i.amount, 0);
                const currentDueSum = (nextInst?.amount || 0) + carryForward;
                const combinedTotal = overdueSum + currentDueSum;
                const oldestAmt = overdueInsts[0]?.amount || currentDueSum;
                const duesCount = overdueInsts.length + (nextInst ? 1 : 0);
                return (
                  <div className="px-5 py-3 bg-rose-50/80 border-b border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className="material-symbols-outlined text-rose-600 text-lg mt-0.5">warning</span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-rose-900">
                            Combined Due Now: {privacyMode ? '••••••' : `₹${combinedTotal.toLocaleString('en-IN')}`}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                            {duesCount} Dues Combined
                          </span>
                        </div>
                        <p className="text-[11px] text-rose-700 mt-0.5">
                          {overdueSum > 0 ? `₹${overdueSum.toLocaleString('en-IN')} overdue (${overdueInsts.length})` : ''}
                          {overdueSum > 0 && currentDueSum > 0 ? ' + ' : ''}
                          {nextInst ? `₹${nextInst.amount.toLocaleString('en-IN')} next due (#${nextInst.installmentNum})` : ''}
                          {carryForward > 0 ? ` + ₹${carryForward.toLocaleString('en-IN')} carried forward` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettleTarget({
                          kind: 'loan',
                          id: borrower.id,
                          advanceId: group.advanceId,
                          name: borrower.name,
                          totalAmount: combinedTotal,
                          maxAmount: group.remainingAmount,
                          oldestAmount: oldestAmt,
                          duesCount,
                          breakdownLabel: `Advance ${group.advanceId}: ${overdueInsts.length} overdue + ${nextInst ? `1 current (#${nextInst.installmentNum})` : 'carry-forward'}`,
                          itemLines: [
                            ...overdueInsts.map((i) => ({
                              label: `Installment #${i.installmentNum} (Overdue)`,
                              amount: i.amount,
                              date: i.dueDate,
                            })),
                            ...(nextInst
                              ? [
                                  {
                                    label: `Installment #${nextInst.installmentNum} (Current Due)`,
                                    amount: nextInst.amount,
                                    date: nextInst.dueDate,
                                  },
                                ]
                              : []),
                          ],
                        })
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                    >
                      Settle Combined Due
                    </button>
                  </div>
                );
              })()}

              {!isCollapsed && (
              <>
              {/* Ledger Table with Warm Sand Table Header */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#fcf9f2] text-slate-700 border-b border-[#e8dcb8] text-[10px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-5">Installment #</th>
                      <th className="py-3 px-5">Due Date</th>
                      <th className="py-3 px-5">Amount (₹)</th>
                      <th className="py-3 px-5">Payment Date</th>
                      <th className="py-3 px-5">Method</th>
                      <th className="py-3 px-5">Reference / Tran ID</th>
                      <th className="py-3 px-5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {group.installments.map((inst) => (
                      <tr
                        key={inst.installmentNum}
                        className={`transition group ${
                          inst.status === 'Overdue'
                            ? 'bg-rose-50/40 hover:bg-rose-50/60'
                            : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <td className="py-3 px-5 font-mono text-slate-500">{inst.installmentNum}</td>
                        <td
                          className={`py-3 px-5 font-medium ${
                            inst.status === 'Overdue' ? 'text-rose-700 font-bold' : 'text-slate-900'
                          }`}
                        >
                          {inst.dueDate}
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex flex-col">
                            <AmountDisplay
                              amount={inst.status === 'Partial' && inst.paidAmount !== undefined ? inst.paidAmount : inst.amount}
                              privacyMode={privacyMode}
                              size="xs"
                              color={
                                inst.status === 'Overdue'
                                  ? 'text-rose-700'
                                  : inst.status === 'Partial'
                                  ? 'text-amber-800'
                                  : 'text-slate-900'
                              }
                            />
                            {inst.note && (
                              <span className="text-[10px] text-amber-700 font-medium mt-0.5">
                                {inst.note}
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-5 ${
                            inst.status === 'Overdue'
                              ? 'text-rose-600 font-bold'
                              : inst.paymentDate === '—'
                              ? 'text-slate-400'
                              : 'text-slate-600'
                          }`}
                        >
                          {inst.paymentDate}
                        </td>
                        <td className="py-3 px-5 text-slate-600">{inst.method}</td>
                        <td className="py-3 px-5 font-mono text-[11px] text-slate-400">
                          {inst.referenceId}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <span
                            className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold border ${
                              inst.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inst.status === 'Partial'
                                ? 'bg-amber-50 text-amber-800 border-amber-200 font-bold'
                                : inst.status === 'Overdue'
                                ? 'bg-rose-50 text-rose-700 border-rose-200 font-bold'
                                : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}
                          >
                            {inst.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
              )}
            </div>
            );
          })
        )}
      </div>

      {/* BOTTOM FOOTER & AUDIT PAGINATION */}
      <div className="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-slate-500">
          Showing all <span className="font-bold text-slate-900">{totalFilteredCount} installments</span> across{' '}
          {filteredGroups.length} {filteredGroups.length === 1 ? 'advance' : 'advances'} ({filteredGroups.map((g) => g.advanceId).join(', ') || 'None'})
        </div>
        <div className="flex items-center space-x-2">
          <button
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs cursor-not-allowed opacity-60 font-semibold"
            disabled
            type="button"
          >
            Previous
          </button>
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-mono text-xs font-semibold">
            Page 1 of 1
          </span>
          <button
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs cursor-not-allowed opacity-60 font-semibold"
            disabled
            type="button"
          >
            Next
          </button>
        </div>
      </div>
      <CombinedSettleModal
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
        onConfirm={({ mode, paidAmount, remainingCarryForward }) => {
          if (!settleTarget) return;
          recordLoanRepayment(settleTarget.id, paidAmount, 'UPI', {
            mode,
            totalCombinedDue: settleTarget.totalAmount,
            advanceId: settleTarget.advanceId,
          });
          showToast(
            remainingCarryForward > 0
              ? `Recorded ₹${paidAmount.toLocaleString('en-IN')}. Remaining ₹${remainingCarryForward.toLocaleString('en-IN')} carried forward to next due.`
              : `Recorded ₹${paidAmount.toLocaleString('en-IN')} repayment for ${settleTarget.name}.`
          );
        }}
      />
    </div>
  );
}
