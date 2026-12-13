'use client';

import React from 'react';
import Image from 'next/image';
import { useFinance } from '@/components/context/finance-context';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const { privacyMode, togglePrivacyMode, openModal, isCollapsed, toggleSidebar, signOut } = useFinance();

  const renderNavIcon = (id: string) => {
    const common = {
      className: 'w-[18px] h-[18px] shrink-0',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.75,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
    };
    switch (id) {
      case 'overview':
        return (
          <svg {...common}>
            <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
          </svg>
        );
      case 'instant-view':
        return (
          <svg {...common}>
            <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
          </svg>
        );
      case 'expenses':
        return (
          <span
            className="material-symbols-outlined text-[18px] leading-none"
            style={{ fontVariationSettings: "'wght' 350" }}
          >
            menu_book
          </span>
        );
      case 'payables':
        return (
          <svg {...common}>
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
        );
      case 'lending':
        return (
          <svg {...common}>
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
          </svg>
        );
      case 'assets':
        return (
          <svg {...common}>
            <rect x="2" y="5" width="20" height="14" rx="2.5" />
            <line x1="2" y1="10" x2="22" y2="10" />
            <line x1="6" y1="15" x2="8" y2="15" />
            <line x1="11" y1="15" x2="12" y2="15" />
          </svg>
        );
      case 'notes':
      default:
        return (
          <svg {...common}>
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="16" y2="16" />
            <line x1="8" y1="20" x2="12" y2="20" />
          </svg>
        );
    }
  };

  const navItems = [
    { id: 'overview', label: 'Overview & Net Worth', icon: 'home' },
    { id: 'instant-view', label: 'Instant View', icon: 'bolt' },
    { id: 'expenses', label: 'Expense Notebook', icon: 'menu_book' },
    { id: 'payables', label: 'Payables & Dues', icon: 'description' },
    { id: 'lending', label: 'Loans & Interest Ledger', icon: 'trending_up' },
    { id: 'assets', label: 'Total Assets & Holdings', icon: 'credit_card' },
    { id: 'notes', label: 'Notes & Memos', icon: 'article' },
  ];

  return (
    <aside
      className={`fixed left-0 top-0 h-full bg-white border-r border-slate-200 z-50 hidden md:flex flex-col justify-between pb-5 overflow-hidden select-none transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20' : 'w-[273px]'
      }`}
    >
      <div className="flex flex-col w-full overflow-hidden">
        {/* Top Brand Header Pill */}
        <div
          className={`pt-4 pb-3 mb-2 flex items-center overflow-hidden shrink-0 transition-all duration-300 ${
            isCollapsed ? 'justify-center px-0' : 'px-5'
          }`}
        >
          <div
            className={`flex items-center justify-between w-full transition-all duration-300 ${
              isCollapsed
                ? 'justify-center'
                : 'rounded-lg bg-[#faf9f6] dark:bg-[#162238] border border-slate-200/90 dark:border-slate-700/80 px-2.5 py-2 shadow-2xs'
            }`}
          >
            <div className={`flex items-center min-w-0 ${isCollapsed ? 'justify-center' : ''}`}>
              {/* Logo Icon (black PNG on light pill in light mode, gold PNG on dark navy pill in dark mode) */}
              <div
                onClick={isCollapsed ? toggleSidebar : undefined}
                className={`w-12 h-12 flex items-center justify-center shrink-0 relative group transition-all duration-300 ${
                  isCollapsed ? 'cursor-pointer' : ''
                }`}
                title={isCollapsed ? 'Click to expand sidebar' : 'Personal Tracker'}
              >
                <Image
                  src="/brand-logo-light.png"
                  alt="Personal Tracker Logo"
                  width={48}
                  height={48}
                  className={`w-12 h-12 object-contain scale-125 block dark:hidden transition-all duration-200 select-none ${
                    isCollapsed ? 'group-hover:opacity-0 group-hover:scale-75' : 'opacity-100'
                  }`}
                />
                <Image
                  src="/brand-logo-dark.png"
                  alt="Personal Tracker Logo"
                  width={48}
                  height={48}
                  className={`w-12 h-12 object-contain scale-125 hidden dark:block transition-all duration-200 select-none ${
                    isCollapsed ? 'group-hover:opacity-0 group-hover:scale-75' : 'opacity-100'
                  }`}
                />

                {/* Reveal Expand Icon on Hover (Only when collapsed) */}
                {isCollapsed && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-hover:scale-100 scale-75 transition-all duration-200 text-black dark:text-[#f7d046]">
                    <svg
                      className="w-4.5 h-4.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 17 5-5-5-5" />
                      <path d="m13 17 5-5-5-5" />
                    </svg>
                  </div>
                )}
              </div>

              {/* Brand Title (when expanded) */}
              <div
                className={`flex flex-col overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                  isCollapsed
                    ? 'opacity-0 max-w-0 ml-0 -translate-x-3 pointer-events-none'
                    : 'opacity-100 max-w-[160px] ml-2.5 translate-x-0'
                }`}
              >
                <span className="font-sans text-[12.5px] text-slate-900 dark:text-white tracking-wide leading-tight font-bold uppercase">
                  PERSONAL TRACKER
                </span>
                <span className="font-sans text-[10.5px] text-[#b48e28] dark:text-[#f7d046] leading-tight font-semibold mt-0.5">
                  Wealth Command
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Butter-Smooth Add Transaction Button */}
        <div className={`mb-5 flex justify-center overflow-hidden ${isCollapsed ? 'px-0' : 'px-5'}`}>
          <button
            onClick={() => openModal('expense')}
            className={`h-10 rounded-lg flex items-center bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-semibold transition-all duration-300 ease-in-out cursor-pointer hover:shadow-xs active:scale-[0.98] overflow-hidden whitespace-nowrap shadow-2xs ${
              isCollapsed
                ? 'w-10 justify-center px-0'
                : 'w-full justify-center px-3 gap-1.5'
            }`}
            title="Add Transaction"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 leading-none">
              add
            </span>
            <span
              className={`text-[13.5px] font-semibold whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out ${
                isCollapsed
                  ? 'opacity-0 max-w-0 -translate-x-3 pointer-events-none'
                  : 'opacity-100 max-w-[140px] translate-x-0'
              }`}
            >
              Add Transaction
            </span>
          </button>
        </div>

        {/* Navigation Items List */}
        <nav className={`flex flex-col gap-1 w-full overflow-hidden ${isCollapsed ? 'px-0 items-center' : 'px-5'}`}>
          {navItems.map((item) => {
            const isActive = activeTab === item.id || (activeTab === 'day-ledger' && item.id === 'expenses');
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                type="button"
                className={`h-10 rounded-lg flex items-center transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap relative ${
                  isCollapsed ? 'w-11 justify-center px-0' : 'w-full justify-start px-3 gap-3'
                } ${
                  isActive
                    ? isCollapsed
                      ? 'bg-[#f6f4ee] text-[#b48e28] font-semibold border-l-[3px] border-[#f7d046] shadow-2xs'
                      : 'bg-[#f6f4ee] text-slate-900 font-semibold border-l-[3px] border-[#f7d046] shadow-2xs'
                    : 'text-slate-600 hover:bg-[#faf9f6] border-l-[3px] border-transparent font-medium'
                }`}
              >
                <span
                  className="w-5 h-5 shrink-0 flex items-center justify-center"
                  style={{
                    color: isActive ? '#b48e28' : 'rgb(100, 116, 139)',
                  }}
                >
                  {renderNavIcon(item.id)}
                </span>

                <span
                  className={`text-[13.5px] whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out ${
                    isCollapsed
                      ? 'opacity-0 max-w-0 -translate-x-3 pointer-events-none'
                      : 'opacity-100 max-w-[165px] translate-x-0'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Controls: User Guide, Help & Support, Privacy Mode, Log Out v2.4.1 */}
      <div className={`pt-3 border-t border-slate-100 flex flex-col gap-1 overflow-hidden w-full ${isCollapsed ? 'px-0 items-center' : 'px-5'}`}>
        <div className={`flex flex-col gap-1 w-full ${isCollapsed ? 'items-center' : ''}`}>
          <button
            type="button"
            onClick={() => setActiveTab('user-guide')}
            title="User Guide"
            className={`h-9 rounded-lg flex items-center transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap ${
              isCollapsed ? 'w-10 justify-center px-0' : 'w-full justify-start px-3 gap-3'
            } ${
              activeTab === 'user-guide'
                ? 'bg-[#f6f4ee] text-slate-900 font-semibold border-l-[3px] border-[#f7d046] shadow-2xs'
                : 'text-slate-600 hover:bg-[#faf9f6] border-l-[3px] border-transparent font-medium'
            }`}
          >
            <span
              className="w-5 h-5 shrink-0 flex items-center justify-center material-symbols-outlined text-[18px] leading-none"
              style={{
                color: activeTab === 'user-guide' ? '#b48e28' : 'rgb(100, 116, 139)',
                fontVariationSettings: "'wght' 350",
              }}
            >
              auto_stories
            </span>
            <span
              className={`text-[13px] transition-all duration-300 ${
                isCollapsed ? 'opacity-0 max-w-0 -translate-x-2 pointer-events-none' : 'opacity-100 max-w-[160px] translate-x-0'
              }`}
            >
              User Guide
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('help-support')}
            title="Help & Support"
            className={`h-9 rounded-lg flex items-center transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap ${
              isCollapsed ? 'w-10 justify-center px-0' : 'w-full justify-start px-3 gap-3'
            } ${
              activeTab === 'help-support'
                ? 'bg-[#f6f4ee] text-slate-900 font-semibold border-l-[3px] border-[#f7d046] shadow-2xs'
                : 'text-slate-600 hover:bg-[#faf9f6] border-l-[3px] border-transparent font-medium'
            }`}
          >
            <span
              className="w-5 h-5 shrink-0 flex items-center justify-center material-symbols-outlined text-[18px] leading-none"
              style={{
                color: activeTab === 'help-support' ? '#b48e28' : 'rgb(100, 116, 139)',
                fontVariationSettings: "'wght' 350",
              }}
            >
              help_outline
            </span>
            <span
              className={`text-[13px] transition-all duration-300 ${
                isCollapsed ? 'opacity-0 max-w-0 -translate-x-2 pointer-events-none' : 'opacity-100 max-w-[160px] translate-x-0'
              }`}
            >
              Help &amp; Support
            </span>
          </button>

          <button
            data-tour="sidebar-privacy-card"
            onClick={togglePrivacyMode}
            title={privacyMode ? 'Privacy Mode: Values Hidden (Click to show)' : 'Privacy Mode: Values Visible (Click to hide)'}
            type="button"
            className={`h-9 rounded-lg flex items-center transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap border-l-[3px] border-transparent ${
              isCollapsed ? 'w-10 justify-center px-0' : 'w-full justify-between px-3'
            } ${
              privacyMode
                ? 'bg-[#f6f4ee] text-slate-900 font-semibold'
                : 'text-slate-600 hover:bg-[#faf9f6] font-medium'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-5 h-5 shrink-0 flex items-center justify-center material-symbols-outlined text-[18px] leading-none"
                style={{
                  color: privacyMode ? '#b48e28' : 'rgb(100, 116, 139)',
                  fontVariationSettings: "'wght' 350",
                }}
              >
                {privacyMode ? 'visibility_off' : 'visibility'}
              </span>
              <span
                className={`text-[13px] transition-all duration-300 ${
                  isCollapsed ? 'opacity-0 max-w-0 -translate-x-2 pointer-events-none' : 'opacity-100 max-w-[140px] translate-x-0'
                }`}
              >
                Privacy Mode
              </span>
            </div>
            {!isCollapsed && (
              <span
                aria-hidden="true"
                className={`w-8 h-4.5 rounded-full relative inline-flex items-center transition-colors duration-200 shrink-0 ${
                  privacyMode ? 'bg-[#f7d046]' : 'bg-slate-200 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full bg-white shadow-xs transform transition-transform duration-200 ${
                    privacyMode ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </span>
            )}
          </button>

          <button
            onClick={signOut}
            type="button"
            title="Sign Out / Log Out"
            className={`h-9 rounded-lg flex items-center transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap border-l-[3px] border-transparent text-slate-600 hover:bg-[#faf9f6] hover:text-rose-600 font-medium group ${
              isCollapsed ? 'w-10 justify-center px-0' : 'w-full justify-start px-3 gap-3'
            }`}
          >
            <span
              className="w-5 h-5 shrink-0 flex items-center justify-center material-symbols-outlined text-[18px] leading-none text-slate-500 group-hover:text-rose-600 transition-colors"
              style={{ fontVariationSettings: "'wght' 350" }}
            >
              logout
            </span>
            {!isCollapsed && <span className="text-[13px]">Log Out</span>}
          </button>
        </div>

        {/* Bottom Version & Collapse Sidebar Pills */}
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2 pt-2 border-t border-slate-100 w-full">
            <button
              type="button"
              onClick={() => setActiveTab('release-notes')}
              title="v2.4.1 — What's new"
              className="w-10 h-8 rounded-xl border border-slate-200/80 bg-white flex items-center justify-center cursor-pointer hover:bg-slate-50"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              title="Expand sidebar"
              className="w-10 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 17 5-5-5-5" />
                <path d="m13 17 5-5-5-5" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-2.5 mt-1 border-t border-slate-100 w-full">
            <button
              type="button"
              onClick={() => setActiveTab('release-notes')}
              title="View Release Notes & Version Tracking"
              className="w-full h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 px-3 flex items-center justify-between transition-colors cursor-pointer group"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>v2.4.1</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 group-hover:text-slate-900">
                <span>What&apos;s new</span>
                <span className="material-symbols-outlined text-[15px]">swap_horiz</span>
              </span>
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              title="Collapse sidebar"
              className="w-full h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 px-3 flex items-center justify-between text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <span>Collapse sidebar</span>
              <svg
                className="w-3.5 h-3.5 text-slate-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m11 17-5-5 5-5" />
                <path d="m18 17-5-5 5-5" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
