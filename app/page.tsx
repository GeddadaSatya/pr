'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FinanceProvider } from '@/components/context/finance-context';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { MobileHeader } from '@/components/layout/mobile-header';
import { MobileNav } from '@/components/layout/mobile-nav';
import { CommandStrip } from '@/components/dashboard/command-strip';
import { KpiCarousel } from '@/components/dashboard/kpi-carousel';
import { DailyFlowKpi } from '@/components/dashboard/daily-flow-kpi';
import { CategoryAnalytics } from '@/components/dashboard/category-analytics';
import { ExpenseTable } from '@/components/dashboard/expense-table';
import { PayablesLoansHub } from '@/components/dashboard/payables-loans-hub';
import { PayablesDuesView } from '@/components/dashboard/payables-dues-view';
import { LoansInterestView } from '@/components/dashboard/loans-interest-view';
import { ExpenseNotebookView } from '@/components/dashboard/expense-notebook-view';
import { DayLedgerView } from '@/components/dashboard/day-ledger-view';
import { AssetsHoldingsView } from '@/components/dashboard/assets-holdings-view';
import { VersionTrackingView } from '@/components/dashboard/version-tracking-view';
import { UserGuideView, HelpSupportView } from '@/components/dashboard/support-views';
import { InstantViewPage } from '@/components/dashboard/instant-view';
import { NotesView } from '@/components/dashboard/notes-view';
import { TransactionModal } from '@/components/modals/transaction-modal';
import { AuthModal } from '@/components/modals/auth-modal';
import { PrivacyUnlockModal } from '@/components/modals/privacy-unlock-modal';
import { SearchModal } from '@/components/modals/search-modal';
import { NotificationsDrawer } from '@/components/modals/notifications-drawer';
import { InteractiveTourOverlay } from '@/components/tour/interactive-tour-overlay';

import { useFinance } from '@/components/context/finance-context';
import { createClient } from '@/utils/supabase/client';
import { DashboardShimmer } from '@/components/ui/shimmer-skeleton';
import { toLocalIsoDate } from '@/lib/date-utils';

function DashboardContent() {
  const { activeTab, setActiveTab, isCollapsed, isHydrating, signOut } = useFinance();
  const [previousTab, setPreviousTab] = useState<'overview' | 'expenses'>('expenses');
  const todayDateKey = toLocalIsoDate();
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);
  const [showBackLogoutModal, setShowBackLogoutModal] = useState(false);
  const [isBackLoggingOut, setIsBackLoggingOut] = useState(false);
  const isLoggingOutRef = useRef(false);

  // Recovery Interceptor: If user arrives at root with password recovery tokens, immediately forward to /reset-password
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const hash = window.location.hash;
    const search = window.location.search;

    if (hash.includes('type=recovery') || search.includes('type=recovery')) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/reset-password${hash || search}`;
      return;
    }

    try {
      const supabase = createClient();
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = '/reset-password';
        }
      });
      return () => subscription.unsubscribe();
    } catch {}
  }, []);

  // Block BFCache dashboard restoration after logout / external history navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const verifySessionOnRestore = async (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const hasDemoCookie = document.cookie.includes('sovereign_demo_session=true');
      if (hasDemoCookie) return;
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (data?.user?.email_confirmed_at) return;
      } catch {}
      window.location.replace('/login');
    };
    window.addEventListener('pageshow', verifySessionOnRestore);
    return () => window.removeEventListener('pageshow', verifySessionOnRestore);
  }, []);

  // Intercept browser Back arrow on the dashboard with a Logout confirmation dialog
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const armGuard = () => {
      try {
        if (!window.history.state?.dashboardGuard) {
          window.history.pushState({ dashboardGuard: true }, '', window.location.href);
        }
      } catch {}
    };
    armGuard();

    const handlePopState = () => {
      if (isLoggingOutRef.current) return;
      try {
        window.history.pushState({ dashboardGuard: true }, '', window.location.href);
      } catch {}
      setShowBackLogoutModal(true);
    };

    window.addEventListener('pointerdown', armGuard, { passive: true });
    window.addEventListener('keydown', armGuard, { passive: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('pointerdown', armGuard);
      window.removeEventListener('keydown', armGuard);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!showBackLogoutModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBackLoggingOut) {
        setShowBackLogoutModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showBackLogoutModal, isBackLoggingOut]);

  const handleConfirmBackLogout = async () => {
    isLoggingOutRef.current = true;
    setIsBackLoggingOut(true);
    await signOut();
  };

  const handleOpenDayLedger = (dateKey: string = todayDateKey) => {
    setPreviousTab(activeTab === 'expenses' ? 'expenses' : 'overview');
    setSelectedDateKey(dateKey);
    setActiveTab('day-ledger');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      {/* Mobile Top Header (< 780px) */}
      <MobileHeader />

      {/* Fixed Left Sidebar (>= 780px) */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <div className={`pl-0 transition-all duration-300 ease-in-out ${isCollapsed ? 'md:pl-20' : 'md:pl-[273px]'}`}>
        {/* Top Floating Glass Header (>= 780px) */}
        <Header />

        {/* Dashboard Main Canvas */}
        <main className="w-full pt-16 pb-22 md:pt-20 md:pb-12 bg-[#faf9f6] min-h-[calc(100vh-4rem)]">
          <div className="flex flex-col w-full px-3.5 md:px-0 md:w-[80%] mx-auto gap-3.5 md:gap-6">
            {isHydrating ? (
              <DashboardShimmer />
            ) : activeTab === 'instant-view' ? (
              <InstantViewPage onOpenDayLedger={handleOpenDayLedger} />
            ) : activeTab === 'expenses' ? (
              <ExpenseNotebookView onOpenDayLedger={handleOpenDayLedger} />
            ) : activeTab === 'day-ledger' ? (
              <DayLedgerView
                selectedDateKey={selectedDateKey}
                onBack={() => {
                  setActiveTab(previousTab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                previousTabTitle={previousTab === 'overview' ? 'Overview & Net Worth' : 'Expense Notebook'}
                onDateChange={(dateKey) => setSelectedDateKey(dateKey)}
              />
            ) : activeTab === 'payables' ? (
              <PayablesDuesView />
            ) : activeTab === 'lending' ? (
              <LoansInterestView />
            ) : activeTab === 'assets' ? (
              <AssetsHoldingsView />
            ) : activeTab === 'notes' ? (
              <NotesView />
            ) : activeTab === 'release-notes' || activeTab === 'version-tracking' ? (
              <VersionTrackingView />
            ) : activeTab === 'user-guide' ? (
              <UserGuideView />
            ) : activeTab === 'help-support' ? (
              <HelpSupportView />
            ) : (
              <>
                {/* Top Command Strip & Greeting */}
                <CommandStrip />

                {/* Key Wealth Indicators (Carousel of 4 KPI cards) */}
                <KpiCarousel />

                {/* Daily Inflow & Outflow Pulse */}
                <DailyFlowKpi onOpenDayLedger={() => handleOpenDayLedger(todayDateKey)} />

                {/* Recent Daily Expenses Table (Filterable & Exportable) */}
                <ExpenseTable />

                {/* Spending Breakdown by Category (Donut chart & Sector list) */}
                <CategoryAnalytics />

                {/* Operational Grid: Payables (Action Center) & Loans Ledger */}
                <PayablesLoansHub />
              </>
            )}
          </div>
        </main>
      </div>

      {/* Scooped Bottom Navigation Dock & Quick Action Modal (< 780px) */}
      <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Interactive Modals */}
      <TransactionModal />
      <AuthModal />
      <PrivacyUnlockModal />
      <SearchModal />
      <NotificationsDrawer />
      <InteractiveTourOverlay />

      {showBackLogoutModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="back-logout-title"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl max-w-sm w-full border border-slate-200 dark:border-slate-700 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[#b48e28] dark:text-[#f7d046] border border-[#d4af37]/30 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">logout</span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 id="back-logout-title" className="font-serif font-bold text-slate-900 dark:text-white text-base">
                  Log Out &amp; Leave Dashboard?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Navigating back will end your active Wealth Command session and lock your financial workspace.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isBackLoggingOut}
                onClick={() => setShowBackLogoutModal(false)}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Stay on Dashboard
              </button>
              <button
                type="button"
                disabled={isBackLoggingOut}
                onClick={handleConfirmBackLogout}
                className="h-9 px-4 rounded-xl bg-[#0f172a] hover:bg-slate-800 dark:bg-[#f7d046] dark:hover:bg-[#ecc135] text-white dark:text-slate-950 text-xs font-bold transition-colors cursor-pointer shadow-xs disabled:opacity-60"
              >
                {isBackLoggingOut ? 'Signing Out...' : 'Log Out & Leave'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <FinanceProvider>
      <DashboardContent />
    </FinanceProvider>
  );
}
