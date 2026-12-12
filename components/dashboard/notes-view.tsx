'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';
import type {
  NoteAlertFrequency,
  NoteAlertType,
  NoteCategory,
  NoteItem,
  NoteLinkedEntityType,
} from '@/lib/types';

type FilterChip = 'all' | 'loan_followup' | 'bill_tax' | 'ledger_notes' | 'alerts';
type SubTab = 'memos' | 'auto_feed';
type ViewLayout = 'columns' | 'rows' | 'detail';

const CATEGORY_META: Record<
  NoteCategory,
  { label: string; badgeClass: string }
> = {
  loan_followup: {
    label: 'Loan Follow-up',
    badgeClass: 'bg-amber-50 text-[#9a7611] border border-amber-200/80',
  },
  bill_tax: {
    label: 'Bill / Tax',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
  asset: {
    label: 'Asset',
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200/80',
  },
  general: {
    label: 'General',
    badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
  },
};

const NOTE_SECTION_GROUPS: { category: NoteCategory; title: string; dot: string }[] = [
  { category: 'general', title: 'General Notes', dot: 'bg-slate-400' },
  { category: 'loan_followup', title: 'Loan Follow-up Notes', dot: 'bg-amber-500' },
  { category: 'bill_tax', title: 'Bill / Tax Notes', dot: 'bg-slate-800' },
  { category: 'asset', title: 'Asset Notes', dot: 'bg-sky-500' },
];

function groupNotesByCategory(items: NoteItem[]) {
  return NOTE_SECTION_GROUPS.map((grp) => ({
    ...grp,
    items: items
      .filter((n) => (n.category || 'general') === grp.category)
      .sort(
        (a, b) =>
          (b.isPinned ? 2 : 0) +
          (b.isAlertOn ? 1 : 0) -
          ((a.isPinned ? 2 : 0) + (a.isAlertOn ? 1 : 0))
      ),
  }));
}

const FILTER_CHIPS: { id: FilterChip; label: string; icon?: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'loan_followup', label: 'Loan Follow-ups' },
  { id: 'bill_tax', label: 'Bills & Tax' },
  { id: 'ledger_notes', label: 'Ledger Notes' },
  { id: 'alerts', label: 'Alerts', icon: 'notifications' },
];

interface AutoFeedNote {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  entityLabel: string;
  targetTab: string;
  dueDate?: string;
}

interface NotesBodyProps {
  isMobileSheet?: boolean;
  onCloseSheet?: () => void;
}

function NotesBody({ isMobileSheet = false, onCloseSheet }: NotesBodyProps) {
  const {
    notes,
    borrowers,
    payables,
    expenses,
    assets,
    addNote,
    updateNote,
    deleteNote,
    notesPreFilter,
    setNotesPreFilter,
    setActiveTab,
  } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChip>('all');
  const [selectedEntity, setSelectedEntity] = useState<string>('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [subTab, setSubTab] = useState<SubTab>('memos');
  const [viewLayout, setViewLayout] = useState<ViewLayout>('columns');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [followUpDraft, setFollowUpDraft] = useState('');

  useEffect(() => {
    if (!notesPreFilter) return;
    if (notesPreFilter.category) {
      setActiveFilter(notesPreFilter.category);
    }
    if (notesPreFilter.entityName !== undefined) {
      setSelectedEntity(notesPreFilter.entityName);
    }
    setNotesPreFilter(null);
  }, [notesPreFilter, setNotesPreFilter]);

  // Composer Modal state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<NoteCategory>('general');
  const [dueDate, setDueDate] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isAlertOn, setIsAlertOn] = useState(false);
  const [alertType, setAlertType] = useState<NoteAlertType>('recurring');
  const [alertFrequency, setAlertFrequency] = useState<NoteAlertFrequency>('weekly');
  const [alertDate, setAlertDate] = useState('');
  const [linkedType, setLinkedType] = useState<'' | NoteLinkedEntityType>('');
  const [linkedId, setLinkedId] = useState('');

  // Quick Alert Config Modal state (when clicking Bell icon on a card)
  const [alertModalNote, setAlertModalNote] = useState<NoteItem | null>(null);
  const [quickAlertType, setQuickAlertType] = useState<NoteAlertType>('recurring');
  const [quickAlertFrequency, setQuickAlertFrequency] = useState<NoteAlertFrequency>('weekly');
  const [quickAlertDate, setQuickAlertDate] = useState('');

  const navigateTo = (tab: string) => {
    if (onCloseSheet) onCloseSheet();
    setActiveTab(tab);
  };

  // Auto-feed notes pulled live from Borrowers, Payables, Assets, and Expenses
  const autoFeedNotes = useMemo<AutoFeedNote[]>(() => {
    const items: AutoFeedNote[] = [];

    borrowers.forEach((b) => {
      const text = b.noteText || b.contactOrNote;
      if (!text) return;
      items.push({
        id: `auto-bor-${b.id}`,
        title: `${b.name}: ${b.noteTitle || b.contractType || 'Loan Memo'}`,
        content: text,
        category: 'loan_followup',
        entityLabel: `${b.name} • Loan`,
        targetTab: 'lending',
        dueDate: b.nextDueDate,
      });
    });

    payables.forEach((p) => {
      if (!p.invoiceNote) return;
      items.push({
        id: `auto-pay-${p.id}`,
        title: `${p.creditorName}: ${p.category || 'Payable Note'}`,
        content: p.invoiceNote,
        category: 'bill_tax',
        entityLabel: `${p.creditorName} • Payable`,
        targetTab: 'payables',
        dueDate: p.dueDate,
      });
    });

    assets.forEach((a) => {
      if (!a.notes) return;
      items.push({
        id: `auto-asset-${a.id}`,
        title: `${a.name}: Custody & Asset Note`,
        content: a.notes,
        category: 'asset',
        entityLabel: `${a.name} • Asset`,
        targetTab: 'assets',
      });
    });

    expenses.slice(0, 15).forEach((e) => {
      if (!e.subtitle) return;
      items.push({
        id: `auto-exp-${e.id}`,
        title: `${e.title}: Ledger Note`,
        content: e.subtitle,
        category: 'general',
        entityLabel: `${e.category} • Expense`,
        targetTab: 'expenses',
      });
    });

    return items;
  }, [borrowers, payables, assets, expenses]);

  const linkOptions = useMemo(() => {
    if (linkedType === 'borrower') return borrowers.map((b) => ({ id: b.id, label: `${b.name} • Loan` }));
    if (linkedType === 'payable') return payables.map((p) => ({ id: p.id, label: `${p.creditorName} • Payable` }));
    if (linkedType === 'asset') return assets.map((a) => ({ id: a.id, label: `${a.name} • Asset` }));
    if (linkedType === 'expense') return expenses.slice(0, 25).map((e) => ({ id: e.id, label: `${e.title} • Expense` }));
    return [];
  }, [linkedType, borrowers, payables, assets, expenses]);

  const entityOptions = useMemo(() => {
    const names = new Set<string>();
    if (activeFilter === 'loan_followup') {
      borrowers.forEach((b) => names.add(b.name));
      notes
        .filter((n) => !n.isArchived && n.category === 'loan_followup' && n.linkedEntityLabel)
        .forEach((n) => names.add(n.linkedEntityLabel!.split('•')[0].trim()));
    } else if (activeFilter === 'bill_tax') {
      payables.forEach((p) => names.add(p.creditorName));
      notes
        .filter((n) => !n.isArchived && n.category === 'bill_tax' && n.linkedEntityLabel)
        .forEach((n) => names.add(n.linkedEntityLabel!.split('•')[0].trim()));
    } else {
      borrowers.forEach((b) => names.add(b.name));
      payables.forEach((p) => names.add(p.creditorName));
      assets.forEach((a) => names.add(a.name));
      notes
        .filter((n) => !n.isArchived && n.linkedEntityLabel)
        .forEach((n) => names.add(n.linkedEntityLabel!.split('•')[0].trim()));
    }
    return Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [activeFilter, borrowers, payables, assets, notes]);

  const filteredMemos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const ent = selectedEntity.trim().toLowerCase();
    return [...notes]
      .filter((n) => !n.isArchived)
      .filter((n) => {
        if (pinnedOnly && !n.isPinned) return false;
        if (activeFilter === 'loan_followup') return n.category === 'loan_followup';
        if (activeFilter === 'bill_tax') return n.category === 'bill_tax';
        if (activeFilter === 'alerts') return n.isAlertOn;
        if (activeFilter === 'ledger_notes') return Boolean(n.linkedEntityLabel);
        return true;
      })
      .filter((n) => {
        if (!ent) return true;
        return (
          (n.linkedEntityLabel?.toLowerCase().includes(ent) ?? false) ||
          n.title.toLowerCase().includes(ent) ||
          n.content.toLowerCase().includes(ent)
        );
      })
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.linkedEntityLabel?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, activeFilter, selectedEntity, pinnedOnly, searchQuery]);

  const filteredAutoFeed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const ent = selectedEntity.trim().toLowerCase();
    const isItemPinned = (item: AutoFeedNote) =>
      notes.some(
        (n) =>
          !n.isArchived &&
          n.isPinned &&
          (n.linkedEntityLabel === item.entityLabel || n.title === item.title)
      );
    const isItemAlert = (item: AutoFeedNote) =>
      notes.some(
        (n) =>
          !n.isArchived &&
          n.isAlertOn &&
          (n.linkedEntityLabel === item.entityLabel || n.title === item.title)
      );

    return autoFeedNotes
      .filter((item) => {
        if (pinnedOnly && !isItemPinned(item)) return false;
        if (activeFilter === 'loan_followup' && item.category !== 'loan_followup') return false;
        if (activeFilter === 'bill_tax' && item.category !== 'bill_tax') return false;
        if (activeFilter === 'alerts' && !isItemAlert(item)) return false;
        if (ent) {
          const matchesEnt =
            item.entityLabel.toLowerCase().includes(ent) ||
            item.title.toLowerCase().includes(ent) ||
            item.content.toLowerCase().includes(ent);
          if (!matchesEnt) return false;
        }
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.entityLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(isItemPinned(b)) - Number(isItemPinned(a)));
  }, [autoFeedNotes, notes, activeFilter, selectedEntity, pinnedOnly, searchQuery]);

  const openNewComposer = () => {
    setEditingNote(null);
    setTitle('');
    setContent('');
    setCategory('general');
    setDueDate('');
    setIsPinned(false);
    setIsAlertOn(false);
    setAlertType('recurring');
    setAlertFrequency('weekly');
    setAlertDate('');
    setLinkedType('');
    setLinkedId('');
    setIsComposerOpen(true);
  };

  const openEditComposer = (note: NoteItem) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setDueDate(note.dueDate || '');
    setIsPinned(note.isPinned);
    setIsAlertOn(note.isAlertOn);
    setAlertType(note.alertType || 'recurring');
    setAlertFrequency(note.alertFrequency || 'weekly');
    setAlertDate(note.alertDate || '');
    setLinkedType(note.linkedEntityType || '');
    setLinkedId(note.linkedEntityId || '');
    setIsComposerOpen(true);
  };

  const openQuickAlertModal = (note: NoteItem) => {
    setAlertModalNote(note);
    setQuickAlertType(note.alertType || 'recurring');
    setQuickAlertFrequency(note.alertFrequency || 'weekly');
    setQuickAlertDate(
      note.alertDate || new Date().toISOString().slice(0, 10)
    );
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (isAlertOn && alertType === 'selected_date' && !alertDate) return;
    const selectedEntity = linkOptions.find((o) => o.id === linkedId);
    const payload = {
      title: title.trim(),
      content: content.trim(),
      category,
      isPinned,
      isAlertOn,
      alertType: isAlertOn ? alertType : undefined,
      alertFrequency: isAlertOn && alertType === 'recurring' ? alertFrequency : undefined,
      alertDate: isAlertOn && alertType === 'selected_date' ? alertDate : undefined,
      isArchived: false,
      dueDate: dueDate.trim() || undefined,
      linkedEntityType: linkedType || undefined,
      linkedEntityId: linkedId || undefined,
      linkedEntityLabel: selectedEntity?.label || editingNote?.linkedEntityLabel,
    };

    if (editingNote) {
      await updateNote(editingNote.id, payload);
    } else {
      await addNote(payload);
    }
    setIsComposerOpen(false);
  };

  const getTabForEntity = (type?: NoteLinkedEntityType) => {
    if (type === 'borrower') return 'lending';
    if (type === 'payable') return 'payables';
    if (type === 'asset') return 'assets';
    return 'expenses';
  };

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Header */}
      {isMobileSheet ? (
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-serif font-bold text-slate-900">Notes &amp; Memos</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openNewComposer}
              className="px-3.5 py-1.5 rounded-full bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">add</span>
              <span>New</span>
            </button>
            {onCloseSheet && (
              <button
                type="button"
                onClick={onCloseSheet}
                aria-label="Close Notes"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <AppBreadcrumb
              segments={[
                { label: 'Overview', tab: 'overview' },
                { label: 'Notes & Memos' },
              ]}
            />
            <h1 className="text-2xl md:text-3xl font-serif font-medium text-slate-900 tracking-tight">
              Notes &amp; Memos
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-1.5">
              Centralized financial memos, borrower follow-ups, and linked ledger notes.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewComposer}
            className="px-4 py-2.5 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer self-start"
          >
            <span className="material-symbols-outlined text-base">add</span>
            <span>New Note</span>
          </button>
        </div>
      )}

      {/* Filter Bar (Categories + Source + Columns/Rows Switcher) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 flex flex-col gap-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeFilter === 'all' && !pinnedOnly
                  ? 'bg-[#0f172a] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All <span className="opacity-75 ml-0.5">{notes.filter((n) => !n.isArchived).length}</span>
            </button>
            <button
              type="button"
              onClick={() => setPinnedOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1 transition cursor-pointer ${
                pinnedOnly
                  ? 'bg-[#fdf8ea] border border-[#d4af37] text-[#9a7611]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Pinned</span>
              <span className="opacity-75">{notes.filter((n) => !n.isArchived && n.isPinned).length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('loan_followup');
                setSubTab('memos');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeFilter === 'loan_followup'
                  ? 'bg-[#0f172a] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Loan Follow-ups
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('bill_tax');
                setSubTab('memos');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeFilter === 'bill_tax'
                  ? 'bg-[#0f172a] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Bills &amp; Tax
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('alerts')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeFilter === 'alerts'
                  ? 'bg-[#0f172a] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Alerts
            </button>

            <span className="h-4 w-px bg-slate-200 mx-0.5 shrink-0" />

            <select
              aria-label="Filter by specific borrower, bill, or item"
              value={selectedEntity}
              onChange={(e) => setSelectedEntity(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#f7d046] cursor-pointer max-w-[170px]"
            >
              <option value="">
                {activeFilter === 'loan_followup'
                  ? 'All Borrowers'
                  : activeFilter === 'bill_tax'
                  ? 'All Bills & Payables'
                  : 'All Items / People'}
              </option>
              {entityOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Right Side: Source Switcher + Columns / Rows / Detail View Switcher */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 text-xs">
              <span className="text-slate-400 mr-1 hidden sm:inline">Source:</span>
              <button
                type="button"
                onClick={() => setSubTab('memos')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                  subTab === 'memos'
                    ? 'bg-[#fdf8ea] border border-[#d4af37]/60 text-[#9a7611]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                My Memos ({filteredMemos.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('auto_feed')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                  subTab === 'auto_feed'
                    ? 'bg-[#fdf8ea] border border-[#d4af37]/60 text-[#9a7611]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Linked Auto-Feed ({filteredAutoFeed.length})
              </button>
            </div>

            {subTab === 'memos' && !isMobileSheet && (
              <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setViewLayout('columns')}
                  title="Columns View"
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    viewLayout === 'columns'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">view_week</span>
                  <span>Columns</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('rows')}
                  title="Rows View"
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    viewLayout === 'rows'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">view_agenda</span>
                  <span>Rows</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedNoteId && filteredMemos[0]) {
                      setSelectedNoteId(filteredMemos[0].id);
                    }
                    setViewLayout('detail');
                  }}
                  title="Detail View"
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    viewLayout === 'detail'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">vertical_split</span>
                  <span>Detail</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search Filtered Notes Input (Positioned below Filter Bar) */}
      <div className="relative">
        <span className="material-symbols-outlined text-base text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
          search
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search filtered notes, borrowers, bills, or tags..."
          className="w-full h-10 pl-10 pr-3 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-800 shadow-2xs focus:outline-none focus:ring-1 focus:ring-[#f7d046]"
        />
      </div>

      {/* Active Item Filter Chip */}
      {selectedEntity && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">Filtered by item:</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
            <span>{selectedEntity}</span>
            <button
              type="button"
              onClick={() => setSelectedEntity('')}
              className="hover:text-rose-600 cursor-pointer flex items-center"
              title="Clear item filter"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
            </button>
          </span>
        </div>
      )}

      {/* Cards Grid */}
      {subTab === 'memos' ? (
        filteredMemos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-3xl text-[#d4af37]">sticky_note_2</span>
            <p className="text-sm font-semibold text-slate-800">No memos found</p>
            <p className="text-xs text-slate-500 max-w-sm">
              Create your first note to track borrower follow-ups, tax reminders, or asset memos.
            </p>
          </div>
        ) : viewLayout === 'detail' && !isMobileSheet ? (
          /* SCREEN 3: Master-Detail Split View */
          (() => {
            const activeDetail =
              filteredMemos.find((n) => n.id === selectedNoteId) || filteredMemos[0];
            const detailCat = CATEGORY_META[activeDetail.category] || CATEGORY_META.general;
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left List */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>{filteredMemos.length} Active Memos</span>
                    <span>Sorted by Priority &amp; Due Date</span>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                    {filteredMemos.map((note) => {
                      const catMeta = CATEGORY_META[note.category] || CATEGORY_META.general;
                      const isSel = note.id === activeDetail.id;
                      return (
                        <button
                          key={note.id}
                          type="button"
                          onClick={() => setSelectedNoteId(note.id)}
                          className={`w-full text-left p-3.5 transition cursor-pointer ${
                            isSel
                              ? 'bg-[#fdf8ea] border-l-[3px] border-l-[#f7d046]'
                              : 'hover:bg-slate-50 border-l-[3px] border-l-transparent'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${catMeta.badgeClass}`}>
                                {catMeta.label}
                              </span>
                              {note.isAlertOn && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                  Alert On
                                </span>
                              )}
                              {note.isPinned && !note.isAlertOn && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-[#9a7611] text-[10px] font-semibold">
                                  Pinned
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                              {note.dueDate ? `Due ${note.dueDate}` : 'Scheduled'}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 truncate">{note.title}</div>
                          {note.content && (
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{note.content}</p>
                          )}
                          <div className="text-[10px] text-slate-400 mt-1">
                            {note.linkedEntityLabel || 'Internal Strategy Memo'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Detail Panel */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between min-h-[460px] gap-5">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${detailCat.badgeClass}`}>
                          {detailCat.label}
                        </span>
                        {activeDetail.dueDate && (
                          <span className="px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 text-[#9a7611] text-[11px] font-semibold">
                            Due {activeDetail.dueDate}
                          </span>
                        )}
                        {activeDetail.isAlertOn && (
                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                            {activeDetail.alertType === 'selected_date' && activeDetail.alertDate
                              ? `Alert • ${activeDetail.alertDate}`
                              : activeDetail.alertFrequency
                              ? `Alert • ${activeDetail.alertFrequency.charAt(0).toUpperCase() + activeDetail.alertFrequency.slice(1)}`
                              : 'Alert On'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openQuickAlertModal(activeDetail)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">notifications</span>
                          <span>Reminder</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditComposer(activeDetail)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateNote(activeDetail.id, { isPinned: !activeDetail.isPinned })}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">push_pin</span>
                          <span>{activeDetail.isPinned ? 'Unpin' : 'Pin'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteNote(activeDetail.id);
                            setSelectedNoteId(null);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete memo"
                        >
                          <span className="material-symbols-outlined text-[15px]">delete</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <h2 className="text-xl font-serif font-medium text-slate-900">
                        {activeDetail.title}
                      </h2>
                      <p className="text-xs md:text-sm text-slate-600 leading-relaxed whitespace-pre-line mt-2">
                        {activeDetail.content || 'No additional memo details recorded.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#faf9f6] border border-slate-200/80 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Linked Entity
                        </span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">
                          {activeDetail.linkedEntityLabel || 'Internal Strategy Memo'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Category
                        </span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">{detailCat.label}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Alert / Due Schedule
                        </span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">
                          {activeDetail.isAlertOn
                            ? activeDetail.alertType === 'selected_date' && activeDetail.alertDate
                              ? `Alert on ${activeDetail.alertDate}`
                              : `Recurring (${activeDetail.alertFrequency || 'weekly'})`
                            : activeDetail.dueDate
                            ? `Due ${activeDetail.dueDate}`
                            : 'No alert scheduled'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Append Follow-up Log */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!followUpDraft.trim()) return;
                      const stamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                      const nextContent = activeDetail.content
                        ? `${activeDetail.content}\n[${stamp}] ${followUpDraft.trim()}`
                        : `[${stamp}] ${followUpDraft.trim()}`;
                      await updateNote(activeDetail.id, { content: nextContent });
                      setFollowUpDraft('');
                    }}
                    className="pt-3 border-t border-slate-100 space-y-1.5"
                  >
                    <label className="text-[11px] font-bold text-slate-500 block">
                      Append Follow-up Log
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={followUpDraft}
                        onChange={(e) => setFollowUpDraft(e.target.value)}
                        placeholder="Add a quick update or call outcome..."
                        className="flex-1 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#f7d046]"
                      />
                      <button
                        type="submit"
                        className="px-4 h-9 rounded-xl bg-[#0f172a] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        Save Note
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            );
          })()
        ) : viewLayout === 'rows' && !isMobileSheet ? (
          /* SCREEN 2: Grouped Rows View */
          (() => {
            const sections = groupNotesByCategory(filteredMemos).filter((sec) => sec.items.length > 0);

            return (
              <div className="flex flex-col gap-4">
                {sections.map((sec) => (
                  <div key={sec.title} className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
                    <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${sec.dot}`} />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                          {sec.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {sec.items.length} {sec.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {sec.items.map((note) => {
                        const catMeta = CATEGORY_META[note.category] || CATEGORY_META.general;
                        return (
                          <div
                            key={note.id}
                            onClick={() => {
                              setSelectedNoteId(note.id);
                              setViewLayout('detail');
                            }}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#faf9f6] transition cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs md:text-sm font-bold text-slate-900">
                                  {note.title}
                                </span>
                                {note.isAlertOn && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                    Alert On
                                  </span>
                                )}
                                {note.isPinned && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#9a7611] text-[10px] font-semibold">
                                    Pinned
                                  </span>
                                )}
                              </div>
                              {note.content && (
                                <p className="text-xs text-slate-500 truncate mt-0.5">{note.content}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${catMeta.badgeClass}`}>
                                {catMeta.label}
                              </span>
                              <span className="text-xs text-slate-500 min-w-[120px] truncate">
                                {note.linkedEntityLabel || 'Internal Memo'}
                              </span>
                              <span className="text-xs font-semibold text-slate-700 min-w-[65px]">
                                {note.dueDate ? note.dueDate : 'Scheduled'}
                              </span>
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => openEditComposer(note)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateNote(note.id, { isPinned: !note.isPinned })}
                                  className={`p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer ${
                                    note.isPinned ? 'text-[#b48e28]' : 'text-slate-400'
                                  }`}
                                  title={note.isPinned ? 'Unpin' : 'Pin'}
                                >
                                  <span className="material-symbols-outlined text-[16px]">push_pin</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        ) : (
          /* SCREEN 1: 3-Column Grouped Cards View (also mobile default) */
          (() => {
            if (isMobileSheet) {
              return (
                <div className="grid grid-cols-1 gap-3.5">
                  {filteredMemos.map((note) => {
                    const catMeta = CATEGORY_META[note.category] || CATEGORY_META.general;
                    return (
                      <article
                        key={note.id}
                        onClick={() => openEditComposer(note)}
                        className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-2xs cursor-pointer ${
                          note.isPinned
                            ? 'border-slate-200 border-t-2 border-t-[#d4af37]'
                            : 'border-slate-200/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${catMeta.badgeClass}`}>
                            {catMeta.label}
                          </span>
                          <span className="text-[11px] font-semibold text-[#9a7611]">
                            {note.dueDate ? `Due ${note.dueDate}` : note.isPinned ? 'Pinned' : ''}
                          </span>
                        </div>
                        <h3 className="text-base font-serif font-medium text-slate-900">{note.title}</h3>
                        {note.content && <p className="text-xs text-slate-600 line-clamp-2">{note.content}</p>}
                      </article>
                    );
                  })}
                </div>
              );
            }

            const columns = groupNotesByCategory(filteredMemos);

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
                {columns.map((col) => (
                  <div
                    key={col.title}
                    className="bg-slate-50/70 rounded-2xl border border-slate-200/80 p-3 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                          {col.title}
                        </span>
                      </div>
                      <span className="w-5 h-5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center justify-center">
                        {col.items.length}
                      </span>
                    </div>

                    {col.items.length === 0 ? (
                      <div className="py-6 text-center text-[11px] text-slate-400 bg-white/60 rounded-xl border border-dashed border-slate-200">
                        No memos in this column
                      </div>
                    ) : (
                      col.items.map((note) => {
                        const catMeta = CATEGORY_META[note.category] || CATEGORY_META.general;
                        return (
                          <article
                            key={note.id}
                            onClick={() => {
                              setSelectedNoteId(note.id);
                              setViewLayout('detail');
                            }}
                            className="bg-white rounded-xl border border-slate-200/90 p-3.5 flex flex-col gap-2.5 shadow-2xs hover:border-[#d4af37] hover:shadow-xs transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${catMeta.badgeClass}`}>
                                {catMeta.label}
                              </span>
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                {note.isAlertOn && (
                                  <button
                                    type="button"
                                    onClick={() => openQuickAlertModal(note)}
                                    className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold cursor-pointer"
                                  >
                                    Alert On
                                  </button>
                                )}
                                {!note.isAlertOn && note.isPinned && (
                                  <span className="text-[11px] font-semibold text-[#9a7611]">Pinned</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    note.isAlertOn
                                      ? updateNote(note.id, { isAlertOn: false })
                                      : openQuickAlertModal(note)
                                  }
                                  className={`p-1 rounded hover:bg-slate-100 cursor-pointer ${
                                    note.isAlertOn ? 'text-[#b48e28]' : 'text-slate-400'
                                  }`}
                                  title={note.isAlertOn ? 'Disable alert' : 'Enable alert'}
                                >
                                  <span className="material-symbols-outlined text-[14px]">
                                    {note.isAlertOn ? 'notifications_active' : 'notifications'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditComposer(note)}
                                  className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                                  title="Edit"
                                >
                                  <span className="material-symbols-outlined text-[14px]">edit</span>
                                </button>
                              </div>
                            </div>

                            <div>
                              <h3 className="text-sm font-serif font-medium text-slate-900 leading-snug">
                                {note.title}
                              </h3>
                              {note.content && (
                                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 mt-1">
                                  {note.content}
                                </p>
                              )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                              <span className="text-slate-400 truncate pr-2">
                                {note.linkedEntityLabel || 'Internal Memo'}
                              </span>
                              <span className="font-semibold text-slate-700 shrink-0">
                                {note.dueDate ? `Due ${note.dueDate}` : 'Scheduled'}
                              </span>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                ))}
              </div>
            );
          })()
        )
      ) : filteredAutoFeed.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-500">
          No linked ledger notes match your filter. Add notes to Borrowers, Bills, or Assets to see them here automatically.
        </div>
      ) : (
        <div
          className={`grid gap-3.5 ${
            isMobileSheet ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filteredAutoFeed.map((item) => {
            const catMeta = CATEGORY_META[item.category] || CATEGORY_META.general;
            const syncedMemo = notes.find(
              (n) =>
                !n.isArchived &&
                (n.linkedEntityLabel === item.entityLabel || n.title === item.title)
            );
            const isPinnedAuto = syncedMemo?.isPinned ?? false;
            const isAlertAuto = syncedMemo?.isAlertOn ?? false;
            const linkedEntityType: NoteLinkedEntityType =
              item.targetTab === 'lending'
                ? 'borrower'
                : item.targetTab === 'payables'
                ? 'payable'
                : item.targetTab === 'assets'
                ? 'asset'
                : 'expense';

            const handleToggleAutoPin = async (e: React.MouseEvent) => {
              e.stopPropagation();
              if (syncedMemo) {
                await updateNote(syncedMemo.id, { isPinned: !syncedMemo.isPinned });
              } else {
                await addNote({
                  title: item.title,
                  content: item.content,
                  category: item.category,
                  isPinned: true,
                  isAlertOn: false,
                  isArchived: false,
                  dueDate: item.dueDate,
                  linkedEntityType,
                  linkedEntityLabel: item.entityLabel,
                });
              }
            };

            const handleToggleAutoAlert = async (e: React.MouseEvent) => {
              e.stopPropagation();
              if (syncedMemo) {
                await updateNote(syncedMemo.id, { isAlertOn: !syncedMemo.isAlertOn });
              } else {
                await addNote({
                  title: item.title,
                  content: item.content,
                  category: item.category,
                  isPinned: false,
                  isAlertOn: true,
                  isArchived: false,
                  dueDate: item.dueDate,
                  linkedEntityType,
                  linkedEntityLabel: item.entityLabel,
                });
              }
            };

            const handleEditAuto = (e: React.MouseEvent) => {
              e.stopPropagation();
              if (syncedMemo) {
                openEditComposer(syncedMemo);
              } else {
                setEditingNote(null);
                setTitle(item.title);
                setContent(item.content);
                setCategory(item.category);
                setDueDate(item.dueDate || '');
                setIsPinned(false);
                setIsAlertOn(false);
                setLinkedType(linkedEntityType);
                setLinkedId('');
                setIsComposerOpen(true);
              }
            };

            return (
              <article
                key={item.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-2xs transition hover:shadow-sm ${
                  isPinnedAuto
                    ? 'border-slate-200 border-t-2 border-t-[#d4af37]'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isPinnedAuto && (
                        <span className="material-symbols-outlined text-[15px] text-[#b48e28]">
                          push_pin
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold truncate ${catMeta.badgeClass}`}>
                        {catMeta.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={handleToggleAutoAlert}
                        title={isAlertAuto ? 'Disable alert' : 'Enable alert'}
                        className={`p-1 rounded-md hover:bg-slate-100 cursor-pointer ${
                          isAlertAuto ? 'text-[#b48e28]' : 'text-slate-400'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {isAlertAuto ? 'notifications_active' : 'notifications'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleEditAuto}
                        title="Edit / Save to My Memos"
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleAutoPin}
                        title={isPinnedAuto ? 'Unpin' : 'Pin to top'}
                        className={`p-1 rounded-md hover:bg-slate-100 cursor-pointer ${
                          isPinnedAuto ? 'text-[#b48e28]' : 'text-slate-400'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">push_pin</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo(item.targetTab)}
                        title="Open linked ledger"
                        className="p-1 rounded-md text-slate-400 hover:text-[#b48e28] hover:bg-amber-50/70 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                      </button>
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{item.content}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => navigateTo(item.targetTab)}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#b48e28]" />
                    <span>{item.entityLabel}</span>
                  </button>
                  {item.dueDate && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/70 text-[#9a7611] text-[11px] font-semibold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                      <span>Due {item.dueDate}</span>
                    </span>
                  )}
                  {isAlertAuto && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#9a7611] text-[11px] font-semibold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]">notifications_active</span>
                      <span>Alert On</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Note Modal */}
      {isComposerOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 shadow-xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-serif font-bold text-slate-900">
                {editingNote ? 'Edit Memo' : 'New Financial Memo'}
              </h3>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Priya Reddy Follow-up"
                className="h-10 px-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Memo Details</label>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write follow-up notes, invoice details, or reminder..."
                className="p-3 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase text-slate-500">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoteCategory)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                >
                  <option value="general">General</option>
                  <option value="loan_followup">Loan Follow-up</option>
                  <option value="bill_tax">Bill / Tax</option>
                  <option value="asset">Asset</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase text-slate-500">Due Date (Optional)</label>
                <input
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  placeholder="e.g., Dec 15"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={linkedType}
                onChange={(e) => {
                  setLinkedType(e.target.value as '' | NoteLinkedEntityType);
                  setLinkedId('');
                }}
                className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
              >
                <option value="">Link to Module (Optional)</option>
                <option value="borrower">Borrower / Loan</option>
                <option value="payable">Payable / Bill</option>
                <option value="asset">Asset</option>
                <option value="expense">Expense</option>
              </select>

              {linkedType ? (
                <select
                  value={linkedId}
                  onChange={(e) => setLinkedId(e.target.value)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                >
                  <option value="">Select record...</option>
                  {linkOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div />
              )}
            </div>

            <div className="flex items-center gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                <span>Pin to top</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAlertOn}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsAlertOn(checked);
                    if (checked && !alertDate) {
                      setAlertDate(new Date().toISOString().slice(0, 10));
                    }
                  }}
                />
                <span>Enable Alert</span>
              </label>
            </div>

            {isAlertOn && (
              <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                    Alert Schedule
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAlertType('recurring')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        alertType === 'recurring'
                          ? 'bg-[#0f172a] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Recurring
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertType('selected_date')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        alertType === 'selected_date'
                          ? 'bg-[#0f172a] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Selected date
                    </button>
                  </div>
                </div>

                {alertType === 'recurring' ? (
                  <div className="flex items-center gap-1.5">
                    {(['daily', 'weekly', 'monthly'] as const).map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => setAlertFrequency(freq)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                          alertFrequency === freq
                            ? 'bg-[#f7d046] text-slate-950 shadow-2xs'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Select Alert Date
                    </label>
                    <input
                      type="date"
                      required
                      value={alertDate}
                      onChange={(e) => setAlertDate(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#f7d046]"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold cursor-pointer"
              >
                {editingNote ? 'Save Changes' : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Enable Alert Modal (when clicking the Bell icon on a card) */}
      {alertModalNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setAlertModalNote(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-medium text-slate-900">Enable Alert</h3>
                <p className="text-xs text-slate-500 truncate max-w-[250px]">{alertModalNote.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setAlertModalNote(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuickAlertType('recurring')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  quickAlertType === 'recurring'
                    ? 'bg-[#0f172a] text-white border-[#0f172a]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Recurring
              </button>
              <button
                type="button"
                onClick={() => setQuickAlertType('selected_date')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  quickAlertType === 'selected_date'
                    ? 'bg-[#0f172a] text-white border-[#0f172a]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Selected date
              </button>
            </div>

            {quickAlertType === 'recurring' ? (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Frequency
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['daily', 'weekly', 'monthly'] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setQuickAlertFrequency(freq)}
                      className={`py-2 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                        quickAlertFrequency === freq
                          ? 'bg-[#f7d046] text-slate-950 shadow-2xs'
                          : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  Select Date
                </label>
                <input
                  type="date"
                  value={quickAlertDate}
                  onChange={(e) => setQuickAlertDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#f7d046]"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAlertModalNote(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={quickAlertType === 'selected_date' && !quickAlertDate}
                onClick={() => {
                  updateNote(alertModalNote.id, {
                    isAlertOn: true,
                    alertType: quickAlertType,
                    alertFrequency: quickAlertType === 'recurring' ? quickAlertFrequency : undefined,
                    alertDate: quickAlertType === 'selected_date' ? quickAlertDate : undefined,
                  });
                  setAlertModalNote(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Enable Alert
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function NotesView() {
  return <NotesBody isMobileSheet={false} />;
}

export function NotesMobileModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden flex items-end justify-center bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[88vh] bg-[#f8fafc] rounded-t-3xl border-t border-slate-200/80 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-1">
          <NotesBody isMobileSheet={true} onCloseSheet={onClose} />
        </div>
      </div>
    </div>
  );
}
