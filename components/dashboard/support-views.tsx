'use client';

import React, { useState } from 'react';
import { useFinance } from '@/components/context/finance-context';

interface GuideFaq {
  q: string;
  a: string;
}

interface GuideSection {
  id: string;
  icon: string;
  title: string;
  desc: string;
  intro: string;
  tab: string;
  faqs: GuideFaq[];
}

export function UserGuideView() {
  const { setActiveTab, startTour, completedTours } = useFinance();
  const [openId, setOpenId] = useState<string | null>('overview');

  const sections: GuideSection[] = [
    {
      id: 'overview',
      icon: 'home',
      title: 'Overview & Net Worth',
      desc: 'Track your total assets, liabilities, daily cash pulse, and category spending breakdown at a glance.',
      intro:
        'Your Overview is the command center for net worth, upcoming liabilities, today’s cash inflow/outflow, recoverable friend advances, and recent daily expenses.',
      tab: 'overview',
      faqs: [
        {
          q: 'What do the Key Wealth Indicators show?',
          a: 'They summarize your Total Property & Assets, Money You Owe (Debts) with due-soon alerts, and your Liquidity Reserve ratio.',
        },
        {
          q: 'How do I log a quick expense or recoverable advance?',
          a: 'Use the top-right Quick Actions (Add Expense, Debit/Credit, Lend Money) or click "+ Log Recoverable" in the Advances Pending banner.',
        },
        {
          q: 'How do I inspect a specific day’s cash flow?',
          a: 'Click "Day Ledger >" next to Net 24h Velocity to open the Day Ledger breakdown for any date.',
        },
      ],
    },
    {
      id: 'instant-view',
      icon: 'bolt',
      title: 'Instant View',
      desc: 'See today’s urgent dues, interest collections, cash pulse, and 7-day radar in one unified command screen.',
      intro:
        'Instant View brings together everything needing your attention today (expected loan & friend collections, upcoming bills, instant cash coverage, and today’s spending) so you can settle or mark received in one tap.',
      tab: 'instant-view',
      faqs: [
        {
          q: 'How is Instant Cash coverage calculated?',
          a: 'It compares your Instant (T+0) liquid holdings against your pending Payables & Dues to show whether obligations are Covered or in Shortfall.',
        },
        {
          q: 'Can I settle bills or record loan interest directly from Instant View?',
          a: 'Yes, click Settle Now on any payable or Mark Received on any borrower/friend collection without switching pages.',
        },
        {
          q: 'How do I open Instant View on mobile?',
          a: 'Tap the gold + button in the mobile bottom dock and select Instant View to open the full interactive bottom sheet.',
        },
      ],
    },
    {
      id: 'expenses',
      icon: 'menu_book',
      title: 'Expense Notebook',
      desc: 'Log daily expenses quickly using natural language or quick categories, and inspect your Day Ledger.',
      intro:
        'Record daily spending in seconds with natural language parsing, filter by category or date presets, edit entries inline, and export clean folios.',
      tab: 'expenses',
      faqs: [
        {
          q: 'How does Quick Add natural language entry work?',
          a: 'Type an entry like "₹420 at Cafe with friends via UPI", pick a suggested category if needed, and click Save Expense.',
        },
        {
          q: 'Can I filter or export my expense ledger?',
          a: 'Yes, use the search bar, category dropdown, and All Dates selector, or export via PDF Folio and CSV / Excel.',
        },
        {
          q: 'How do I edit an existing expense?',
          a: 'Click the pencil icon in the Action column on any row to update its title, amount, category, payment source, date, or note.',
        },
      ],
    },
    {
      id: 'payables',
      icon: 'schedule_send',
      title: 'Payables & Dues',
      desc: 'Monitor upcoming bills, vendor obligations, and scheduled disbursements so you never miss a due date.',
      intro:
        'Stay ahead of vendor invoices, retainers, and pre-authorized ACH releases with urgency highlights and one-click settlement.',
      tab: 'payables',
      faqs: [
        {
          q: 'How do I spot urgent bills before they are overdue?',
          a: 'The "Bills to Pay Soon" panel highlights items due within 7 days alongside scheduled ACH disbursements.',
        },
        {
          q: 'How do I mark a bill as paid or settled?',
          a: 'Click "Settle Now" on any pending payable in the Master Ledger (or "Record Payout") to settle it and move it to Paid History.',
        },
      ],
    },
    {
      id: 'lending',
      icon: 'trending_up',
      title: 'Loans & Interest Ledger',
      desc: 'Calculate simple or compound interest, download PDF schedules with our brand emblem, and track borrower repayments.',
      intro:
        'Model lending returns with the interactive Simple/Compound calculator, monitor collection health, and manage individual borrower dossiers.',
      tab: 'lending',
      faqs: [
        {
          q: 'How does the Interest Calculator work?',
          a: 'Switch between Simple and Compound interest, enter Principal, Monthly Rate, and Duration (or tap a quick tenure pill like 12M) to preview returns.',
        },
        {
          q: 'How do I view a borrower’s full history or export a PDF?',
          a: 'Click any borrower card under Upcoming Payments & Due Dates or the borrower list to open their Dossier and download a branded PDF schedule.',
        },
      ],
    },
    {
      id: 'assets',
      icon: 'account_balance_wallet',
      title: 'Total Assets & Holdings',
      desc: 'Organize liquid cash reserves, bullion vaults, and long-term holdings with live net worth sync.',
      intro:
        'Track diversified holdings across Liquid Cash, Gold Bullion, Bonds & Fixed Income, and Real Estate with automatic allocation percentages.',
      tab: 'assets',
      faqs: [
        {
          q: 'How is Asset Class Allocation calculated?',
          a: 'Your registered holdings are grouped automatically by asset class to show portfolio share, blended annual yield, and instant liquidity.',
        },
        {
          q: 'How do I add or update a holding?',
          a: 'Click "+ Register New Asset" at the top right to add a holding, or click "Edit Asset" on any card to update valuation or yield.',
        },
      ],
    },
    {
      id: 'notes',
      icon: 'sticky_note_2',
      title: 'Notes & Memos',
      desc: 'Pin borrower follow-up notes, reminders, and alert dates synced directly to ledger items.',
      intro:
        'Organize financial follow-ups, tax memos, and promissory reminders linked straight to borrowers, payables, expenses, or assets.',
      tab: 'notes',
      faqs: [
        {
          q: 'How do I link a note to a borrower or bill?',
          a: 'Inside the New Note composer, select the linked module (Borrower Loan, Payable Bill, Expense, or Asset) so it stays synced across views.',
        },
        {
          q: 'Can I set due-date alert reminders on notes?',
          a: 'Yes, toggle the alert bell in any note card to schedule recurring weekly or date-specific reminder badges.',
        },
      ],
    },
    {
      id: 'privacy',
      icon: 'visibility_off',
      title: 'Privacy Mode & Security',
      desc: 'Keep sensitive ₹ amounts masked by default and unlock temporarily with your Privacy PIN or account password.',
      intro:
        'Privacy Mode masks all sensitive Rupee figures across every dashboard view, drawer, and chart until you explicitly unlock them.',
      tab: 'overview',
      faqs: [
        {
          q: 'How do I reveal masked ₹ amounts?',
          a: 'Click the eye icon in the top bar or sidebar and enter your Privacy PIN (default 12345) or your account password.',
        },
        {
          q: 'Can I set a custom 5-digit Privacy PIN?',
          a: 'Yes, click "Set Custom PIN" inside the Unlock Privacy Mode dialog and authorize the change with your account password.',
        },
      ],
    },
    {
      id: 'help-support',
      icon: 'help_outline',
      title: 'Help & Support',
      desc: 'Get quick answers on Privacy PIN recovery, PDF & ledger exports, and direct concierge support.',
      intro:
        'Find quick recovery steps for Privacy Mode, guidance on branded PDF and CSV/Excel exports, and direct support contact details.',
      tab: 'help-support',
      faqs: [
        {
          q: 'What if I forget my Privacy PIN?',
          a: 'You can always unlock Privacy Mode with your account password, then configure a new custom 5-digit PIN.',
        },
        {
          q: 'How do I reach concierge support?',
          a: 'Email support@personaltracker.app or open the Help & Support page from the sidebar for account and export assistance.',
        },
      ],
    },
    {
      id: 'release-notes',
      icon: 'new_releases',
      title: "What's New",
      desc: 'Explore the latest version release notes, new features, security updates, and system improvements.',
      intro:
        'Browse versioned release notes, architectural highlights, and security enhancements shipped in v2.4.1 and earlier builds.',
      tab: 'release-notes',
      faqs: [
        {
          q: 'Where can I view recent updates and changelogs?',
          a: 'Click "What’s new in this version" at the bottom-left of the sidebar or click "Open Module" below.',
        },
        {
          q: 'Can I search through release notes?',
          a: 'Yes, use the "Search release notes..." box in the Release Notes view to filter by feature or version.',
        },
      ],
    },
  ];

  const toggleEnvelope = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      {/* Header Row (English only, clean Back to Overview button) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#b48e28]">
            Documentation
          </span>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-slate-900 mt-0.5">
            User Guide
          </h1>
          <p className="text-xs md:text-sm text-slate-500 mt-1">
            Open any module envelope below for quick questions, or launch its interactive tour from the top bar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Back to Overview
        </button>
      </div>

      {/* Single-Column Expandable Envelope Accordion */}
      <div className="flex flex-col gap-3">
        {sections.map((sec) => {
          const isCompleted = Boolean(completedTours[sec.id]);
          const isOpen = openId === sec.id;
          return (
            <div
              key={sec.id}
              className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden ${
                isOpen
                  ? 'border-[#f7d046] shadow-sm'
                  : 'border-slate-200/80 hover:border-[#f7d046]/70 shadow-2xs'
              }`}
            >
              {/* Top Row: Clean non-nested interactive controls */}
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => toggleEnvelope(sec.id)}
                  aria-expanded={isOpen}
                  className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#fef9e7] border border-[#fae3bf] text-[#b48e28] flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl">{sec.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-base font-bold text-slate-900">{sec.title}</h2>
                      {isCompleted && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                          ✓ Completed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{sec.desc}</p>
                  </div>
                </button>

                {/* Right Controls in Top Row: Start Tour + Envelope Toggle */}
                <div className="flex items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startTour(sec.id)}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-2xs transition-all cursor-pointer"
                  >
                    <span className="text-[10px] leading-none">▶</span>
                    <span>Start Interactive Tour</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleEnvelope(sec.id)}
                    aria-expanded={isOpen}
                    aria-label={isOpen ? `Collapse ${sec.title}` : `Expand ${sec.title}`}
                    className={`w-8 h-8 rounded-lg border border-slate-200/80 bg-slate-50 text-slate-500 flex items-center justify-center transition-transform duration-200 cursor-pointer ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  >
                    <span className="material-symbols-outlined text-lg">expand_more</span>
                  </button>
                </div>
              </div>

              {/* Expanded Envelope Body: Intro + Quick Questions + Open Module */}
              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-slate-100 flex flex-col gap-4 animate-in fade-in duration-200">
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {sec.intro}
                  </p>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#b48e28] mb-2.5">
                      Quick Questions
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {sec.faqs.map((faq) => (
                        <div
                          key={faq.q}
                          className="rounded-xl bg-slate-50/70 border border-slate-200/70 p-3.5 flex flex-col gap-1.5"
                        >
                          <div className="text-xs font-semibold text-slate-900 leading-snug">
                            {faq.q}
                          </div>
                          <p className="text-[11.5px] text-slate-600 leading-relaxed">
                            {faq.a}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab(sec.tab)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                      <span>Open {sec.title}</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HelpSupportView() {
  const { setActiveTab } = useFinance();
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('privacy-masking');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Bug');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  const faqs = [
    {
      id: 'privacy-masking',
      q: 'How does Privacy Mode protect my balances during screen sharing?',
      a: 'When Privacy Mode is active, all monetary figures across Overview, Expense Notebook, Payables, Loans, and Asset Holdings are masked in real time. Unlocking requires either your master account password or your custom 5-digit Privacy PIN.',
    },
    {
      id: 'pin-recovery',
      q: 'What should I do if I forget my custom 5-digit Privacy PIN?',
      a: 'Click the eye icon in the top bar or sidebar, then enter your account login password instead of the PIN. Once unlocked, you can open Set Custom PIN / Change PIN anytime with your password.',
    },
    {
      id: 'ledger-exports',
      q: 'Can I export my Expense Notebook and Payables for my tax advisor?',
      a: 'Yes, inside Expense Notebook and Payables & Dues, use the PDF Folio and CSV / Excel export buttons to download clean, date-filtered statements ready for accounting or tax filing.',
    },
    {
      id: 'loan-schedules',
      q: 'How are Loans & Interest repayment schedules calculated?',
      a: 'In Loans & Interest Ledger, you can switch between Simple and Compound interest, set principal, monthly rate, and duration, and download a branded PDF repayment schedule directly from the calculator or borrower dossier.',
    },
    {
      id: 'concierge-support',
      q: 'What is included in Private Tier concierge support?',
      a: 'Private Tier members receive priority assistance for ledger import mapping, Privacy Vault recovery, and data sync checks via the Direct Message form or support@personaltracker.app.',
    },
  ];

  const q = searchQuery.toLowerCase().trim();
  const filteredFaqs = faqs.filter((item) =>
    q ? item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q) : true
  );

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) return;
    const refId = `PT-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const existingRaw = localStorage.getItem('wt_support_drafts');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      localStorage.setItem(
        'wt_support_drafts',
        JSON.stringify([
          {
            id: refId,
            subject: ticketSubject.trim(),
            category: ticketCategory,
            message: ticketMessage.trim(),
            createdAt: new Date().toISOString(),
          },
          ...existing,
        ])
      );
    } catch {}
    setSubmittedTicketId(refId);
    setTicketSubject('');
    setTicketMessage('');
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#b48e28]">
            Concierge &amp; Assistance
          </span>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-slate-900 mt-0.5">
            Help &amp; Support
          </h1>
          <p className="text-xs md:text-sm text-slate-500 mt-1">
            Answers to common questions and direct support channels.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Back to Overview
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-2xl">
        <span className="material-symbols-outlined absolute left-3.5 top-2.5 text-slate-400 text-lg pointer-events-none">
          search
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSearchQuery('');
          }}
          placeholder="Search help articles, shortcuts, or topics..."
          className="w-full h-10 pl-10 pr-16 rounded-xl bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-2 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-500 cursor-pointer"
          >
            ESC
          </button>
        ) : (
          <span className="absolute right-3 top-2 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-400">
            ⌘ + K
          </span>
        )}
      </div>

      {/* 3 Quick Support Cards */}
      <div data-tour="help-cards" className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-lg bg-[#fef9e7] border border-[#fae3bf] text-[#b48e28] flex items-center justify-center">
            <span className="material-symbols-outlined text-lg">lock</span>
          </div>
          <h2 className="font-serif text-base font-bold text-slate-900">Privacy PIN Reset</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Unlock Privacy Mode anytime using your account password, or set a custom 5-digit PIN inside the Privacy Unlock dialog.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-lg bg-[#fef9e7] border border-[#fae3bf] text-[#b48e28] flex items-center justify-center">
            <span className="material-symbols-outlined text-lg">picture_as_pdf</span>
          </div>
          <h2 className="font-serif text-base font-bold text-slate-900">PDF &amp; Ledger Exports</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Generate branded PDF repayment schedules directly from the Loans &amp; Interest calculator or export CSV/Excel folios from Expense Notebook.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-lg bg-[#fef9e7] border border-[#fae3bf] text-[#b48e28] flex items-center justify-center">
            <span className="material-symbols-outlined text-lg">support_agent</span>
          </div>
          <h2 className="font-serif text-base font-bold text-slate-900">Direct Support</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Need help with your account or data sync? Reach out to support@personaltracker.app or inspect release updates in v2.4.1.
          </p>
        </div>
      </div>

      {/* Bottom 2-Column Split: Interactive FAQ Accordion + Direct Message Ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Knowledge Base Interactive FAQ Accordion */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#b48e28]">
                Knowledge Base
              </span>
              <h2 className="font-serif text-lg font-bold text-slate-900">
                Interactive FAQ Accordion
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600">
              {filteredFaqs.length} {filteredFaqs.length === 1 ? 'Article' : 'Articles'}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredFaqs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No matching help articles for &ldquo;{searchQuery}&rdquo;. Try clearing your search or send a direct message.
              </div>
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
                    >
                      <span className="text-xs sm:text-[13px] font-semibold text-slate-900 group-hover:text-[#b48e28] transition-colors leading-snug">
                        {faq.q}
                      </span>
                      <span
                        className={`material-symbols-outlined text-lg text-slate-400 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#b48e28]' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 text-xs text-slate-600 leading-relaxed pr-6 animate-in fade-in duration-150">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Priority Ticket / Send a Direct Message */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 border-t-2 border-t-[#f7d046] p-5 shadow-2xs">
          <div className="mb-4">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#b48e28]">
              Priority Ticket
            </span>
            <h2 className="font-serif text-lg font-bold text-slate-900">
              Send a Direct Message
            </h2>
          </div>

          {submittedTicketId ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col gap-2 text-xs text-emerald-800">
              <div className="flex items-center gap-2 font-bold">
                <span className="material-symbols-outlined text-base">check_circle</span>
                <span>Support Draft Saved Locally ({submittedTicketId})</span>
              </div>
              <p className="leading-relaxed">
                This local draft has been saved in your browser session (offline helpdesk mode). For urgent live assistance, email <a className="underline font-semibold" href="mailto:support@personaltracker.app">support@personaltracker.app</a> quoting reference <strong>{submittedTicketId}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedTicketId(null)}
                className="self-start mt-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleTicketSubmit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Subject</label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g., Custom CSV import mapping"
                  className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Category</label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#d4af37] cursor-pointer"
                >
                  <option value="Bug">Bug</option>
                  <option value="Feature Request">Feature Request</option>
                  <option value="Privacy & Security">Privacy &amp; Security</option>
                  <option value="Data & Exports">Data &amp; Exports</option>
                  <option value="Account Support">Account Support</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-700">Message</label>
                <textarea
                  required
                  rows={4}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Describe your request or include relevant ledger reference IDs..."
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#d4af37] resize-none"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-2xs transition-all cursor-pointer"
                >
                  <span>Submit Request</span>
                  <span className="material-symbols-outlined text-sm">send</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
