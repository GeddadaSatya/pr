'use client';

import React, { useState } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { AppBreadcrumb } from '@/components/ui/app-breadcrumb';

interface VersionRelease {
  version: string;
  tag: string;
  isLatest?: boolean;
  publishedDate: string;
  readTime: string;
  title: string;
  summary: string;
  subversionNotes: string;
  subsystems: {
    title: string;
    icon: string;
    iconColor: string;
    iconBg: string;
    modulePath: string;
    changes: {
      type: 'Feature' | 'Improvement' | 'Security' | 'Fix' | 'Currency';
      typeBg: string;
      typeText: string;
      label: string;
      description: string;
    }[];
  }[];
}

const RELEASES: VersionRelease[] = [
  {
    version: 'v2.4.1',
    tag: 'Latest: Universal In-Place Edit System & Security Refinements',
    isLatest: true,
    publishedDate: 'Nov 24, 2026',
    readTime: '3 minute read',
    title: 'Release Notes: Version 2.4.1 - Universal Entry Edit System & Security Refinements',
    summary:
      'Version 2.4.1 is a major capability release introducing universal in-place editing across every single transaction and all ledger categories (Expenses, Payables, Loans, and Assets). Furthermore, this patch fortifies Privacy Mode with generous cursor whitespace around key icons, mandatory account password authorization before configuring or updating custom PINs, and dynamic state-aware button labeling with instant re-authentication.',
    subversionNotes: 'v2.4.1-patch & v2.4.0-rc2 • Verified against Ledger Integrity Spec 2.0',
    subsystems: [
      {
        title: '1. Universal In-Place Entry Editing Across All Categories',
        icon: 'edit_note',
        iconColor: 'text-[#9a761e]',
        iconBg: 'bg-[#fef9e7]',
        modulePath: 'module/universal-edit-engine',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Expense Notebook & Table Editing:',
            description:
              'Clicking the edit pencil icon opens the dedicated editor for Merchant/Title, Subtitle/Note, Amount (₹), Category, Paid With, Date, and Time label.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Payables & Dues Editing:',
            description:
              'Full editing for Creditor/Vendor Name, Bill Amount, Due Date, Category, Invoice Note, Urgency Badge, and Status (Pending or Settled). Available both in the ledger table and directly inside the Settle dialog.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Promissory Loans & Borrower Terms:',
            description:
              'Borrower Name, Principal Amount, Annual Interest Rate (% p.a.), Contact Phone, Next Due Date, and Note are fully modifiable in-place and within the Dossier view, with dynamic recalculation of monthly yield.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Total Assets & Holdings Editing:',
            description:
              'Replaced legacy valuation-only prompt with universal editor modifying Asset Name, Category (Liquid Cash, Bullion, Bonds, Real Estate, Alternative), Verified Valuation, Annual Yield Rate, Custodian/Broker, and Account Reference.',
          },
        ],
      },
      {
        title: '2. Privacy Security & PIN Authorization Engine',
        icon: 'lock',
        iconColor: 'text-purple-700',
        iconBg: 'bg-purple-50',
        modulePath: 'module/privacy-vault-auth',
        changes: [
          {
            type: 'Security',
            typeBg: 'bg-purple-100',
            typeText: 'text-purple-800',
            label: 'Account Password Verification for PIN Setup:',
            description:
              'Users are required to confirm their real Supabase account password before setting or updating a custom PIN, preventing unauthorized PIN alterations.',
          },
          {
            type: 'Improvement',
            typeBg: 'bg-blue-100',
            typeText: 'text-blue-800',
            label: 'Generous Key Icon Cursor Spacing:',
            description:
              'Expanded input left padding to pl-12 (48px) with 16px+ whitespace, preventing the text cursor from colliding with the decorative key symbol.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Dynamic State-Aware Button Wording:',
            description:
              'Button dynamically indicates "Set Custom PIN" when default, and switches to "Change PIN" once active, enabling immediate direct PIN changes with password verification without needing the old PIN.',
          },
        ],
      },
      {
        title: '3. Authentication Form Password Visibility Toggles',
        icon: 'visibility',
        iconColor: 'text-sky-700',
        iconBg: 'bg-sky-50',
        modulePath: 'module/auth-eye-toggles',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Interactive Eye Symbols Across All Forms:',
            description:
              'Unified show/hide password toggle buttons across Login, Create Account (Password & Confirm), Forgot Password, and Reset Password views.',
          },
          {
            type: 'Fix',
            typeBg: 'bg-amber-100',
            typeText: 'text-amber-800',
            label: 'Right-Padding Collision Fix:',
            description:
              'Applied pr-11 padding on password input fields to prevent typed passwords and browser autofill icons from overlapping the eye toggle button.',
          },
        ],
      },
    ],
  },
  {
    version: 'v2.4.0',
    tag: 'Sovereign Core & Ledger Refinements',
    publishedDate: 'Nov 18, 2026',
    readTime: '3 minute read',
    title: 'Release Notes: Version 2.4.0 - Sovereign Core & Ledger Refinements',
    summary:
      'Version 2.4.0 introduces the comprehensive Sovereign Core engine update for PERSONAL Tracker. This release standardizes Indian Rupee (₹) baseline calculations across all vaults, delivers a zero-latency toggle between compact Table and immersive Card views for personal lending, embeds granular Day-by-Day ledger verification, and bolsters device-level cryptographic authentication.',
    subversionNotes: 'v2.4.0-rc2 & v2.3.9 • Verified against Ledger Integrity Spec 1.9',
    subsystems: [
      {
        title: '1. Lending & Interest Ledger Viewport Switcher',
        icon: 'payments',
        iconColor: 'text-amber-700',
        iconBg: 'bg-amber-50',
        modulePath: 'module/lending-ledger',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Dual Viewport Switcher:',
            description:
              'High-contrast toggle between dense accounting table view and responsive visual loan debtor cards with progressive interest status indicators.',
          },
          {
            type: 'Improvement',
            typeBg: 'bg-blue-100',
            typeText: 'text-blue-800',
            label: 'Compound vs Flat Interest Calculator:',
            description:
              'Streamlined interest accrual formulas; auto-generates month-by-month projection schedule for personal loans given to peers and family.',
          },
          {
            type: 'Currency',
            typeBg: 'bg-slate-100',
            typeText: 'text-slate-700',
            label: '₹ (INR) Currency Precision:',
            description:
              'Normalized Indian numeric format (Lakhs and Crores: 1,00,000.00) directly in principal summary cards.',
          },
        ],
      },
      {
        title: '2. Expense Notebook & 7-Preset Universal Date Filter',
        icon: 'calendar_month',
        iconColor: 'text-slate-700',
        iconBg: 'bg-slate-100',
        modulePath: 'module/expense-notebook',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Universal 7-Preset Date Filter:',
            description:
              'Quickly filter records by All Dates, Today, Yesterday, This Week, Last Week, This Month, and Last Month, plus Single Date and custom Date Range selection.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'One-Click Day Audit Navigation:',
            description:
              'Clicking any daily spend pill instantly loads full transaction breakdowns with verified receipt tags and daily velocity pulse.',
          },
        ],
      },
      {
        title: '3. Payables, Recurring Dues & Settlement Hub',
        icon: 'schedule_send',
        iconColor: 'text-rose-700',
        iconBg: 'bg-rose-50',
        modulePath: 'module/payables-dues',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Custom Due-Date Horizon:',
            description:
              'Added status filtering for Due Soon (3 days), Scheduled ACH, and Settled history with smart urgency badges.',
          },
          {
            type: 'Security',
            typeBg: 'bg-purple-100',
            typeText: 'text-purple-800',
            label: 'Two-Step Settlement Confirmation:',
            description:
              'Requires dedicated review modal before disbursing payment or clearing vendor invoices.',
          },
        ],
      },
    ],
  },
  {
    version: 'v2.3.2',
    tag: 'Maintenance & Mobile Viewport Patch',
    publishedDate: 'Oct 30, 2026',
    readTime: '2 minute read',
    title: 'Release Notes: Version 2.3.2 - Mobile Viewport & Formatting Patch',
    summary:
      'Version 2.3.2 resolved edge-case viewport rendering glitches on mobile devices, optimized table column widths to prevent button wrapping, and enhanced touch targets across executive cards.',
    subversionNotes: 'v2.3.2-patch • Maintenance Release',
    subsystems: [
      {
        title: 'Mobile Layout & Responsive Fixes',
        icon: 'phone_iphone',
        iconColor: 'text-blue-700',
        iconBg: 'bg-blue-50',
        modulePath: 'module/mobile-responsive',
        changes: [
          {
            type: 'Fix',
            typeBg: 'bg-amber-100',
            typeText: 'text-amber-800',
            label: 'Text Wrapping Glitch Resolved:',
            description:
              'Fixed text-wrapping on 390px viewports for amounts exceeding six digits with nowrap styling.',
          },
          {
            type: 'Improvement',
            typeBg: 'bg-blue-100',
            typeText: 'text-blue-800',
            label: 'Touch Targets:',
            description:
              'Expanded mobile button hitboxes to minimum 44px to satisfy WCAG AA accessibility standards.',
          },
        ],
      },
    ],
  },
  {
    version: 'v2.3.0',
    tag: 'Multi-Currency & CSV/PDF Folio Export Engine',
    publishedDate: 'Oct 14, 2026',
    readTime: '4 minute read',
    title: 'Release Notes: Version 2.3.0 - Multi-Currency & Export Engine',
    summary:
      'Version 2.3.0 introduced sovereign PDF Folio report generation with printable executive styling, CSV and Excel two-way export/import with schema validation, and real-time ledger synchronization across devices.',
    subversionNotes: 'v2.3.0 • Major Feature Release',
    subsystems: [
      {
        title: 'Export & Folio Generation Hub',
        icon: 'picture_as_pdf',
        iconColor: 'text-red-700',
        iconBg: 'bg-red-50',
        modulePath: 'module/folio-export',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Client-Side PDF Generation:',
            description:
              'Generate printable financial statements with executive gold headers, signature blocks, and verified balance seals.',
          },
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'CSV Data Portability:',
            description:
              'Full export and import compatibility for external spreadsheets with auto-mapping of dates, categories, and amounts.',
          },
        ],
      },
    ],
  },
  {
    version: 'v2.2.0',
    tag: 'Biometric Auth, Privacy Mode & Passkey Infrastructure',
    publishedDate: 'Sep 22, 2026',
    readTime: '3 minute read',
    title: 'Release Notes: Version 2.2.0 - Privacy Mode & Passkey Architecture',
    summary:
      'Version 2.2.0 delivered Privacy Mode with sovereign obfuscation masks (••••••), preventing shoulder-surfing in public environments, alongside WebAuthn hardware key support.',
    subversionNotes: 'v2.2.0 • Security Milestone',
    subsystems: [
      {
        title: 'Privacy Masking & Zero-Knowledge Security',
        icon: 'security',
        iconColor: 'text-emerald-700',
        iconBg: 'bg-emerald-50',
        modulePath: 'module/privacy-security',
        changes: [
          {
            type: 'Security',
            typeBg: 'bg-purple-100',
            typeText: 'text-purple-800',
            label: 'Sovereign Privacy Obfuscation:',
            description:
              'Toggle instant numerical masking across all balances, KPI tiles, transaction amounts, and interest yields.',
          },
          {
            type: 'Security',
            typeBg: 'bg-purple-100',
            typeText: 'text-purple-800',
            label: 'Local PIN & Passkey Vault:',
            description:
              'Biometric and PIN challenge gate required before revealing sensitive wealth numbers.',
          },
        ],
      },
    ],
  },
  {
    version: 'v2.0.0',
    tag: 'Major: Sovereign Engine Architecture Launch',
    publishedDate: 'Aug 01, 2026',
    readTime: '5 minute read',
    title: 'Release Notes: Version 2.0.0 - Sovereign Engine Architecture Launch',
    summary:
      'The initial sovereign foundation launch: Next.js 16 App Router, Turbopack, Tailwind CSS typography, Supabase Row-Level Security (RLS), and unified ledger tracking for personal expenses, debts, loans, and assets.',
    subversionNotes: 'v2.0.0 • Initial Sovereign Release',
    subsystems: [
      {
        title: 'Sovereign Core Ledger Foundation',
        icon: 'hub',
        iconColor: 'text-[#0f172a]',
        iconBg: 'bg-slate-100',
        modulePath: 'module/sovereign-core',
        changes: [
          {
            type: 'Feature',
            typeBg: 'bg-emerald-100',
            typeText: 'text-emerald-800',
            label: 'Next.js 16 & Turbopack Architecture:',
            description:
              'Ultra-fast client hydration, zero-delay rendering, and secure SSR cookie session management.',
          },
        ],
      },
    ],
  },
];

export function VersionTrackingView() {
  const { setActiveTab } = useFinance();
  const [selectedVersion, setSelectedVersion] = useState<string>('v2.4.1');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedArchive, setExpandedArchive] = useState<string | null>(null);
  const [showSubsystemDetails, setShowSubsystemDetails] = useState<boolean>(false);
  const [copiedBanner, setCopiedBanner] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [bookmarked, setBookmarked] = useState<boolean>(false);
  const [feedbackVote, setFeedbackVote] = useState<'yes' | 'no' | null>(null);
  const [feedbackModalType, setFeedbackModalType] = useState<'feature' | 'issue' | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string>('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState<boolean>(false);

  const activeRelease = RELEASES.find((r) => r.version === selectedVersion) || RELEASES[0];

  const q = searchQuery.toLowerCase().trim();
  const filteredReleases = RELEASES.filter((r) => {
    if (!q) return true;
    return (
      r.version.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.summary.toLowerCase().includes(q) ||
      r.subsystems.some(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.changes.some(
            (c) => c.label.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
          )
      )
    );
  });

  const highlightCards = activeRelease.subsystems
    .flatMap((sub) =>
      sub.changes.map((c) => ({
        icon: sub.icon,
        iconBg: sub.iconBg,
        iconColor: sub.iconColor,
        badge: c.type,
        badgeBg: c.typeBg,
        badgeText: c.typeText,
        title: c.label.replace(/:$/, ''),
        description: c.description,
        ref: sub.modulePath,
      }))
    )
    .filter((item) =>
      q
        ? item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.ref.toLowerCase().includes(q)
        : true
    )
    .slice(0, 4);

  const archivedReleases = (q ? filteredReleases : RELEASES).filter(
    (r) => r.version !== activeRelease.version
  );

  const bannerCopy =
    activeRelease.version === 'v2.4.1'
      ? '"Update v2.4.1 is now live: You can now edit entries directly in your ledger rows. For extra safety, changing security PINs now requires your master login."'
      : `"Update ${activeRelease.version} (${activeRelease.publishedDate}): ${activeRelease.tag}."`;

  const handleCopyBanner = () => {
    navigator.clipboard?.writeText(bannerCopy.replace(/^"|"$/g, '')).catch(() => {});
    setCopiedBanner(true);
    setTimeout(() => setCopiedBanner(false), 1800);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  return (
    <div className="flex flex-col w-full gap-5 animate-fade-in">
      {/* 1. Top Hero Card */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 md:p-6 shadow-2xs flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
            {activeRelease.isLatest ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#fef8e7] text-[#946c00] border border-[#f5e4ab]">
                <span>★</span>
                <span>LATEST RELEASE</span>
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-slate-100 text-slate-700 border border-slate-200">
                STABLE ARCHIVE
              </span>
            )}
            <span className="font-medium text-slate-600">
              Published on {activeRelease.publishedDate}
            </span>
            <span className="text-slate-300">•</span>
            <span className="flex items-center gap-1 text-slate-500">
              <span className="material-symbols-outlined text-sm text-slate-400">schedule</span>
              <span>{activeRelease.readTime}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors font-semibold shadow-2xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm text-slate-500">dashboard</span>
              <span>Back to Dashboard</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors border border-slate-200 cursor-pointer"
              title={copiedShare ? 'Link copied!' : 'Share release link'}
            >
              <span className="material-symbols-outlined text-sm">
                {copiedShare ? 'check' : 'share'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBookmarked((b) => !b)}
              className={`p-1.5 rounded-lg transition-colors border cursor-pointer ${
                bookmarked
                  ? 'bg-[#fef9e7] text-[#b48e28] border-[#d4af37]/40'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border-slate-200'
              }`}
              title={bookmarked ? 'Bookmarked' : 'Bookmark release'}
            >
              <span className="material-symbols-outlined text-sm">bookmark</span>
            </button>
          </div>
        </div>

        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold tracking-tight text-slate-900">
            {activeRelease.title}
          </h1>
          <p className="mt-2 text-xs md:text-sm text-slate-600 leading-relaxed max-w-4xl">
            {activeRelease.summary}
          </p>
        </div>

        {/* Bottom Filter & Version Control Bar */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div data-tour="whats-new-versions" className="relative sm:w-64 shrink-0">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-sm text-[#b48e28] pointer-events-none">
              commit
            </span>
            <select
              aria-label="Select release version"
              value={selectedVersion}
              onChange={(e) => setSelectedVersion(e.target.value)}
              className="w-full h-9 pl-9 pr-8 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#d4af37] cursor-pointer appearance-none"
            >
              {RELEASES.map((rel) => (
                <option key={rel.version} value={rel.version}>
                  {rel.version} - {rel.isLatest ? `Latest (${rel.publishedDate})` : rel.publishedDate}
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-2.5 text-sm text-slate-400 pointer-events-none">
              expand_more
            </span>
          </div>

          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-base pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchQuery('');
              }}
              placeholder="Search release notes, commits, or modules..."
              className="w-full h-9 pl-9 pr-14 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#d4af37] placeholder:text-slate-400"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1.5 text-[10px] font-mono font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded cursor-pointer"
              >
                ESC
              </button>
            ) : (
              <span className="absolute right-2.5 top-1.5 text-[10px] font-mono text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                ESC
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 2. Key Release Highlights (4-Column Grid) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Key Release Highlights
          </span>
          <span className="text-xs font-medium text-slate-400">
            {highlightCards.length} Core Updates
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {highlightCards.map((card, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-8 h-8 rounded-lg ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0`}
                  >
                    <span className="material-symbols-outlined text-base">{card.icon}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[9.5px] font-bold uppercase ${card.badgeBg} ${card.badgeText}`}
                  >
                    {card.badge}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{card.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {card.description}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[10.5px] font-mono text-slate-400 truncate">
                {card.ref}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Two-Column Split: Core Ledger Modules & Important Vault Notice */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          data-tour="whats-new-focus"
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Core Ledger Modules &amp; Feature Artifacts
            </span>
            <span className="text-[11px] font-mono text-slate-400">Spec ID: SR-0241-LEDGER</span>
          </div>

          <div className="bg-slate-50/80 border border-slate-200/90 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-[#9a761e] shrink-0">
                  <span className="material-symbols-outlined text-xl">token</span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Universal Ledger Engine ({activeRelease.version})
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                      ✓ Released &amp; Active
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10.5px] font-medium">
                      Private Vault
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSubsystemDetails((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {showSubsystemDetails
                  ? 'Hide Subsystem Changelog'
                  : `View ${activeRelease.subsystems.length} Subsystems`}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeRelease.subsystems.map((sub) => (
                <code
                  key={sub.modulePath}
                  className="text-[11px] font-mono bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600"
                >
                  {sub.modulePath}
                </code>
              ))}
            </div>
          </div>

          {showSubsystemDetails && (
            <div className="space-y-3 pt-1">
              {activeRelease.subsystems.map((sub, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>{sub.title}</span>
                    <span className="font-mono text-[10.5px] font-normal text-slate-400">
                      {sub.modulePath}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {sub.changes.map((change, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold ${change.typeBg} ${change.typeText} uppercase shrink-0 mt-0.5`}
                        >
                          {change.type}
                        </span>
                        <span>
                          <strong className="text-slate-900 mr-1">{change.label}</strong>
                          {change.description}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-mono text-[11px]">
              Subversion: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{activeRelease.subversionNotes}</code>
            </span>
            <span className="text-[#9a761e] font-bold">100% Zero-Knowledge Verified</span>
          </div>
        </div>

        <div
          data-purpose="security-warning"
          className="lg:col-span-5 rounded-2xl p-5 bg-[#fdf2f2] border border-red-200/90 text-[#7f1d1d] flex flex-col justify-between gap-4 shadow-2xs"
        >
          <div className="space-y-2.5">
            <h3 className="font-bold text-sm text-[#991b1b] flex items-center gap-2 uppercase tracking-wide">
              <span className="material-symbols-outlined text-base text-red-600">warning</span>
              <span>Important Vault Notice</span>
            </h3>
            <p className="text-xs leading-relaxed">
              It is the <strong className="font-bold">account holder&apos;s responsibility</strong> to
              ensure that any local biometric keys are <strong className="font-bold">re-synchronized</strong>{' '}
              and sensitive financial recovery tokens are <strong className="font-bold">redacted and archived</strong>{' '}
              offline so no confidential ledger state is compromised during cloud backup sync.
            </p>
          </div>
          <div className="pt-3 border-t border-red-200/70 flex items-center justify-between text-[11px] font-mono">
            <span>sha256: 4f9b1e77a38e...</span>
            <span className="font-semibold">Ledger Integrity Spec 2.0</span>
          </div>
        </div>
      </section>

      {/* 4. Previous Releases (Expandable Accordion List) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-serif font-bold text-slate-900">Previous Releases</h2>
          <span className="text-xs text-slate-400">{archivedReleases.length} Archived Cuts</span>
        </div>

        <div className="flex flex-col gap-2">
          {archivedReleases.map((rel) => {
            const isOpen = expandedArchive === rel.version;
            return (
              <div
                key={rel.version}
                className="bg-white rounded-xl border border-slate-200/80 overflow-hidden transition-all"
              >
                <button
                  type="button"
                  onClick={() => setExpandedArchive(isOpen ? null : rel.version)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-mono font-bold text-slate-700 shrink-0">
                      {rel.version}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 truncate">{rel.tag}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs text-slate-400">
                    <span>{rel.publishedDate}</span>
                    <span
                      className={`material-symbols-outlined text-base transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    >
                      expand_more
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-600 leading-relaxed">{rel.summary}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVersion(rel.version);
                        setExpandedArchive(null);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Load {rel.version} →
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Bottom Feedback Footer */}
      <footer className="pt-2 pb-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          {feedbackVote === null ? (
            <>
              <span>Was this release note helpful?</span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeedbackVote('yes')}
                  className="px-3 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer bg-white hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 text-slate-700 border-slate-200"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackVote('no')}
                  className="px-3 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer bg-white hover:bg-red-50 hover:text-red-800 hover:border-red-300 text-slate-700 border-slate-200"
                >
                  No
                </button>
              </div>
            </>
          ) : feedbackVote === 'yes' ? (
            <>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {feedbackSubmitted
                  ? 'Thanks! Your feature request has been noted.'
                  : 'Thank you for your feedback! Glad this helped.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFeedbackMessage('');
                  setFeedbackModalType('feature');
                }}
                className="px-3 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer bg-white hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 text-slate-700 border-slate-200"
              >
                Request a Feature
              </button>
            </>
          ) : (
            <>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {feedbackSubmitted
                  ? 'Thank you for sharing — we will review this.'
                  : 'Sorry to hear that.'}
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackMessage('');
                    setFeedbackModalType('feature');
                  }}
                  className="px-3 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer bg-white hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 text-slate-700 border-slate-200"
                >
                  Request a Feature
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackMessage('');
                    setFeedbackModalType('issue');
                  }}
                  className="px-3 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer bg-white hover:bg-red-50 hover:text-red-800 hover:border-red-300 text-slate-700 border-slate-200"
                >
                  What happened?
                </button>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('user-guide')}
          className="font-semibold text-[#9a761e] hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
        >
          <span>Next: User Guide →</span>
        </button>
      </footer>

      {/* Feature Request / Issue Feedback Modal */}
      {feedbackModalType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => setFeedbackModalType(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!feedbackMessage.trim()) return;
              setFeedbackSubmitted(true);
              setFeedbackModalType(null);
            }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg font-medium text-slate-900">
                  {feedbackModalType === 'feature' ? 'Request a Feature' : 'What happened?'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {feedbackModalType === 'feature'
                    ? `Share what would make ${activeRelease.version} even more helpful.`
                    : `Tell us what went wrong or felt unclear in ${activeRelease.version}.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackModalType(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <textarea
              required
              rows={4}
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              placeholder={
                feedbackModalType === 'feature'
                  ? 'Describe the feature you would like to see...'
                  : 'Describe what happened or what was confusing...'
              }
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#f7d046]"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFeedbackModalType(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold cursor-pointer"
              >
                Submit Feedback
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
