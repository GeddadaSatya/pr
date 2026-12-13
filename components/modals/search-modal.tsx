'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { AmountDisplay } from '@/components/ui/amount-display';

type SearchFilter = 'all' | 'expenses' | 'payables' | 'loans' | 'assets' | 'notes';

interface UnifiedSearchItem {
  id: string;
  group: Exclude<SearchFilter, 'all'>;
  title: string;
  subtitle: string;
  amount?: number;
  icon: string;
  initials?: string;
  iconBgClass: string;
  targetTab: string;
}

const FILTER_TABS: { id: SearchFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'payables', label: 'Payables' },
  { id: 'loans', label: 'Loans' },
  { id: 'assets', label: 'Assets' },
  { id: 'notes', label: 'Notes' },
];

export function SearchModal() {
  const { isSearchModalOpen, openSearchModal, closeSearchModal } = useFinance();

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isSearchModalOpen) closeSearchModal();
        else openSearchModal();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isSearchModalOpen, openSearchModal, closeSearchModal]);

  if (!isSearchModalOpen) return null;
  return <SearchModalBody />;
}

function SearchModalBody() {
  const {
    closeSearchModal,
    expenses,
    payables,
    borrowers,
    assets,
    notes,
    setActiveTab,
    privacyMode,
  } = useFinance();

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SearchFilter>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on mount without calling setState synchronously inside effect
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, []);

  const handleSelect = useCallback(
    (tab: string) => {
      closeSearchModal();
      setActiveTab(tab);
    },
    [closeSearchModal, setActiveTab]
  );

  const q = query.trim().toLowerCase();

  // Build unified results list (Quick Jump when query is empty, filtered matches when typing)
  const visibleItems = useMemo<UnifiedSearchItem[]>(() => {
    const items: UnifiedSearchItem[] = [];

    const includeExpenses = activeFilter === 'all' || activeFilter === 'expenses';
    const includePayables = activeFilter === 'all' || activeFilter === 'payables';
    const includeLoans = activeFilter === 'all' || activeFilter === 'loans';
    const includeAssets = activeFilter === 'all' || activeFilter === 'assets';
    const includeNotes = activeFilter === 'all' || activeFilter === 'notes';

    if (!q) {
      if (includeAssets && assets.length > 0) {
        const a = assets[0];
        items.push({
          id: `qj-asset-${a.id}`,
          group: 'assets',
          title: a.name,
          subtitle: `Total Assets & Holdings • ${a.liquidityTier}`,
          amount: a.valuation,
          icon: 'account_balance_wallet',
          iconBgClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
          targetTab: 'assets',
        });
      }
      if (includeLoans && borrowers.length > 0) {
        const b = borrowers[0];
        items.push({
          id: `qj-loan-${b.id}`,
          group: 'loans',
          title: `${b.name}: Lending Ledger`,
          subtitle: `Loans & Interest Ledger • ${b.interestRate}% ${b.interestRatePeriod || 'p.a.'}`,
          amount: b.principalAmount,
          icon: 'person',
          initials: b.initials,
          iconBgClass: 'bg-[#fdf8ea] text-[#9a7611] border border-[#d4af37]/40',
          targetTab: 'lending',
        });
      }
      if (includePayables && payables.length > 0) {
        const p = payables[0];
        items.push({
          id: `qj-pay-${p.id}`,
          group: 'payables',
          title: p.creditorName,
          subtitle: `Payables & Dues • Due ${p.dueDate}`,
          amount: p.amount,
          icon: 'description',
          iconBgClass: 'bg-amber-50 text-[#b45309] border border-amber-200/80',
          targetTab: 'payables',
        });
      }
      if (includeExpenses && expenses.length > 0) {
        const e = expenses[0];
        items.push({
          id: `qj-exp-${e.id}`,
          group: 'expenses',
          title: e.title,
          subtitle: `Expense Notebook • ${e.category} • ${e.paidWith}`,
          amount: e.amount,
          icon: 'menu_book',
          iconBgClass: 'bg-slate-100 text-slate-700 border border-slate-200',
          targetTab: 'expenses',
        });
      }
      if (includeNotes && notes.length > 0) {
        const n = notes.find((x) => !x.isArchived) || notes[0];
        if (n) {
          items.push({
            id: `qj-note-${n.id}`,
            group: 'notes',
            title: n.title,
            subtitle: `Notes & Memos • ${n.linkedEntityLabel || 'Pinned Memo'}`,
            icon: 'sticky_note_2',
            iconBgClass: 'bg-amber-50 text-[#9a7611] border border-amber-200/80',
            targetTab: 'notes',
          });
        }
      }
      return items;
    }

    if (includeAssets) {
      assets
        .filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q) ||
            a.institution.toLowerCase().includes(q)
        )
        .slice(0, activeFilter === 'assets' ? 8 : 3)
        .forEach((a) =>
          items.push({
            id: `asset-${a.id}`,
            group: 'assets',
            title: a.name,
            subtitle: `Total Assets & Holdings • ${a.institution} • ${a.liquidityTier}`,
            amount: a.valuation,
            icon: 'account_balance_wallet',
            iconBgClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
            targetTab: 'assets',
          })
        );
    }

    if (includeLoans) {
      borrowers
        .filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            (b.phone && b.phone.toLowerCase().includes(q)) ||
            (b.contractType && b.contractType.toLowerCase().includes(q))
        )
        .slice(0, activeFilter === 'loans' ? 8 : 3)
        .forEach((b) =>
          items.push({
            id: `loan-${b.id}`,
            group: 'loans',
            title: `${b.name}: Lending Ledger`,
            subtitle: `Loans & Interest Ledger • ${b.contractType || 'Active Loan'}`,
            amount: b.principalAmount,
            icon: 'person',
            initials: b.initials,
            iconBgClass: 'bg-[#fdf8ea] text-[#9a7611] border border-[#d4af37]/40',
            targetTab: 'lending',
          })
        );
    }

    if (includePayables) {
      payables
        .filter(
          (p) =>
            p.creditorName.toLowerCase().includes(q) ||
            (p.category && p.category.toLowerCase().includes(q)) ||
            p.invoiceNote.toLowerCase().includes(q)
        )
        .slice(0, activeFilter === 'payables' ? 8 : 3)
        .forEach((p) =>
          items.push({
            id: `pay-${p.id}`,
            group: 'payables',
            title: p.creditorName,
            subtitle: `Payables & Dues • ${p.invoiceNote} • Due ${p.dueDate}`,
            amount: p.amount,
            icon: 'description',
            iconBgClass: 'bg-amber-50 text-[#b45309] border border-amber-200/80',
            targetTab: 'payables',
          })
        );
    }

    if (includeExpenses) {
      expenses
        .filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            (e.subtitle && e.subtitle.toLowerCase().includes(q))
        )
        .slice(0, activeFilter === 'expenses' ? 8 : 4)
        .forEach((e) =>
          items.push({
            id: `exp-${e.id}`,
            group: 'expenses',
            title: e.title,
            subtitle: `Expense Notebook • ${e.category} • ${e.paidWith}`,
            amount: e.amount,
            icon: 'menu_book',
            iconBgClass: 'bg-slate-100 text-slate-700 border border-slate-200',
            targetTab: 'expenses',
          })
        );
    }

    if (includeNotes) {
      notes
        .filter(
          (n) =>
            !n.isArchived &&
            (n.title.toLowerCase().includes(q) ||
              n.content.toLowerCase().includes(q) ||
              (n.linkedEntityLabel && n.linkedEntityLabel.toLowerCase().includes(q)))
        )
        .slice(0, activeFilter === 'notes' ? 8 : 3)
        .forEach((n) =>
          items.push({
            id: `note-${n.id}`,
            group: 'notes',
            title: n.title,
            subtitle: `Notes & Memos • ${n.linkedEntityLabel || n.content.slice(0, 48)}`,
            icon: 'sticky_note_2',
            iconBgClass: 'bg-amber-50 text-[#9a7611] border border-amber-200/80',
            targetTab: 'notes',
          })
        );
    }

    return items;
  }, [q, activeFilter, assets, borrowers, payables, expenses, notes]);

  // Arrow/Enter/Escape keyboard navigation inside active dialog
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearchModal();
      } else if (e.key === 'ArrowDown' && visibleItems.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % visibleItems.length);
      } else if (e.key === 'ArrowUp' && visibleItems.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
      } else if (e.key === 'Enter' && visibleItems[selectedIndex]) {
        e.preventDefault();
        handleSelect(visibleItems[selectedIndex].targetTab);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeSearchModal, visibleItems, selectedIndex, handleSelect]);

  return (
    <div className="fixed inset-0 z-60 bg-slate-950/45 backdrop-blur-sm flex items-start justify-center pt-14 md:pt-20 p-4 animate-in fade-in duration-150">
      <div className="fixed inset-0" onClick={closeSearchModal} />

      <div
        id="search-dialog-card"
        className="relative w-full max-w-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-[0_24px_64px_rgba(15,23,42,0.22)] overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-150"
      >
        {/* Top Search Bar */}
        <div className="flex items-center px-4 sm:px-5 py-3.5 border-b border-slate-200/80 gap-3">
          <span className="material-symbols-outlined text-[#b48e28] text-xl shrink-0">search</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search transactions, bills, loans, borrowers, assets, or notes..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="flex-1 bg-transparent text-sm font-medium text-slate-900 focus:outline-none placeholder:text-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
              }}
              className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-600 cursor-pointer"
            >
              Clear
            </button>
          )}
          <kbd
            onClick={closeSearchModal}
            className="px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-slate-100 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-200"
          >
            ESC
          </kbd>
        </div>

        {/* Filter Chips Row */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 bg-slate-50/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Filter:
          </span>
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveFilter(tab.id);
                  setSelectedIndex(0);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-[#fdf8ea] text-[#9a7611] border border-[#d4af37]/60 shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results Header */}
        <div className="px-4 sm:px-5 pt-3 pb-1 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {q ? 'Matching Results' : 'Quick Jump & Recent'}
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            {visibleItems.length} {visibleItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {/* Results List */}
        <div className="max-h-88 overflow-y-auto px-3 pb-3 pt-1 flex flex-col gap-1">
          {visibleItems.length === 0 ? (
            <div className="py-10 text-center text-slate-400 flex flex-col items-center gap-1.5">
              <span className="material-symbols-outlined text-3xl text-slate-300">search_off</span>
              <p className="text-xs font-semibold text-slate-600">
                {q ? `No results found for "${query}"` : 'No recent records in this category yet'}
              </p>
              <span className="text-[11px] text-slate-400">
                Try switching filters or searching by borrower, bill, asset, or memo.
              </span>
            </div>
          ) : (
            visibleItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-search-result
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleSelect(item.targetTab)}
                  className={`w-full text-left flex items-center justify-between px-3 py-2.5 rounded-xl transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-50/70 ring-1 ring-[#d4af37]/40'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                    >
                      {item.initials ? (
                        <span className="text-xs font-bold">{item.initials}</span>
                      ) : (
                        <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13px] font-semibold text-slate-900 truncate">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-3">
                    {item.amount !== undefined && (
                      <AmountDisplay
                        amount={item.amount}
                        privacyMode={privacyMode}
                        size="sm"
                        weight="semibold"
                      />
                    )}
                    <span className="material-symbols-outlined text-base text-slate-400">
                      chevron_right
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-50/90 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] text-slate-600">
                ↑↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] text-slate-600">
                ↵
              </kbd>
              <span>Open</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>Shortcut:</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] text-slate-700 font-semibold">
              Ctrl+K
            </kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
