'use client';

import React, { useSyncExternalStore } from 'react';
import Image from 'next/image';
import { useFinance } from '@/components/context/finance-context';
import { useTheme } from '@/components/context/theme-context';

const emptySubscribe = () => () => {};

export function MobileHeader() {
  const {
    userProfile,
    openAuthModal,
    privacyMode,
    requestRevealPrivacy,
    openNotificationsDrawer,
    unreadNotificationsCount,
  } = useFinance();
  const { resolvedTheme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  return (
    <header className="fixed top-0 w-full z-40 bg-[#f7f9fb]/90 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.03)] border-b border-slate-200/40 md:hidden">
      <div className="h-16 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center shrink-0">
            <Image
              src="/brand-logo-light.png"
              alt="PR Logo"
              width={36}
              height={36}
              className="w-9 h-9 object-contain scale-125 block dark:hidden"
            />
            <Image
              src="/brand-logo-dark.png"
              alt="PR Logo"
              width={36}
              height={36}
              className="w-9 h-9 object-contain scale-125 hidden dark:block"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-sans text-[12px] text-slate-900 dark:text-white tracking-wide leading-tight uppercase font-bold">
              PERSONAL TRACKER
            </span>
            <span className="font-sans text-[9.5px] text-[#b48e28] dark:text-[#f7d046] leading-tight font-semibold">
              Wealth Command
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme Toggle Button for Mobile Navbar */}
          <button
            onClick={toggleTheme}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-slate-950 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
            title={mounted && resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle Dark Mode"
            type="button"
          >
            <span className="material-symbols-outlined text-xl">
              {mounted && resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {/* Privacy Mode Eye Toggle Button for Mobile Navbar */}
          <button
            onClick={requestRevealPrivacy}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer shadow-2xs ${
              privacyMode
                ? 'bg-amber-50/80 border-amber-300/80 text-[#b48e28]'
                : 'bg-white border-slate-200 text-slate-700 hover:text-slate-950'
            }`}
            title={privacyMode ? "Privacy Mode: Values Hidden (Click to enter password and reveal)" : "Privacy Mode: Values Visible (Click to hide)"}
            aria-label="Toggle Privacy Mode"
            type="button"
          >
            <span className="material-symbols-outlined text-xl">
              {privacyMode ? 'visibility_off' : 'visibility'}
            </span>
          </button>

          <button
            aria-label="Notifications"
            onClick={openNotificationsDrawer}
            title="Notifications"
            className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors relative cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-2xl">notifications</span>
            {mounted && unreadNotificationsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-slate-950 text-white font-extrabold text-[9px] flex items-center justify-center ring-2 ring-white shadow-xs pointer-events-none">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
          
          <button
            onClick={openAuthModal}
            className="p-0.5 rounded-full ring-1 ring-[#b48e28]/40 hover:ring-[#b48e28] transition-all cursor-pointer"
            type="button"
            title="Profile & Settings"
          >
            <Image
              alt={userProfile.name}
              width={32}
              height={32}
              className="w-8 h-8 rounded-full object-cover"
              src={userProfile.avatarUrl}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
