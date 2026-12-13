'use client';

import React, { useState, useMemo } from 'react';
import { useFinance } from '@/components/context/finance-context';
import {
  DateFilterDropdown,
  DateFilterValue,
  matchesDateFilter,
} from '@/components/ui/date-filter-dropdown';

export function CategoryAnalytics() {
  const { expenses, privacyMode, openModal } = useFinance();
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ type: 'all' });
  const [hoveredSector, setHoveredSector] = useState<string | null>(null);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);

  // Filter expenses based on active date selection
  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => matchesDateFilter(exp.dateKey || exp.dateTime, dateFilter));
  }, [expenses, dateFilter]);

  const totalSpent = filteredExpenses.reduce((acc, exp) => acc + exp.amount, 0);

  // Dynamically calculate category stats from live filtered expenses
  const dynamicCategories = useMemo(() => {
    if (!filteredExpenses || filteredExpenses.length === 0) return [];
    const catMap: Record<string, number> = {};
    for (const exp of filteredExpenses) {
      const cat = exp.category || 'General';
      catMap[cat] = (catMap[cat] || 0) + exp.amount;
    }
    const total = Object.values(catMap).reduce((a, b) => a + b, 0) || 1;
    const colorPalette = ['#d4af37', '#0f172a', '#735c00', '#64748b', '#0284c7', '#10b981', '#f59e0b', '#8b5cf6'];

    const circumference = 389.56; // 2 * pi * 62
    let cumulativePercent = 0;
    return Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount], index) => {
        const percent = Math.max(1, Math.round((amount / total) * 100));
        const color = colorPalette[index % colorPalette.length];
        const dasharray = `${((percent / 100) * circumference).toFixed(2)} ${circumference}`;
        const dashoffset = `${(-(cumulativePercent / 100) * circumference).toFixed(2)}`;
        cumulativePercent += percent;
        return {
          name,
          amount,
          percent,
          color,
          dasharray,
          dashoffset,
        };
      });
  }, [filteredExpenses]);

  const topCategory = dynamicCategories[0];
  const topCategoryName = topCategory?.name || '';
  const topCategoryPercent = topCategory?.percent || 0;

  const effectiveSelectedSector = useMemo(
    () => (selectedSector && dynamicCategories.some((c) => c.name === selectedSector) ? selectedSector : null),
    [selectedSector, dynamicCategories]
  );

  const activeSectorName = hoveredSector || effectiveSelectedSector;
  const activeCategory = useMemo(
    () => (activeSectorName ? dynamicCategories.find((c) => c.name === activeSectorName) || null : null),
    [activeSectorName, dynamicCategories]
  );

  const visibleCategories = useMemo(
    () =>
      effectiveSelectedSector
        ? dynamicCategories.filter((c) => c.name === effectiveSelectedSector)
        : dynamicCategories,
    [dynamicCategories, effectiveSelectedSector]
  );

  const centerLabel = activeCategory ? activeCategory.name : 'Total Spent';
  const centerAmount = activeCategory ? activeCategory.amount : totalSpent;
  const centerSubLabel = activeCategory
    ? `${activeCategory.percent}% of total`
    : `${dynamicCategories.length} ${dynamicCategories.length === 1 ? 'Sector' : 'Sectors'}`;
  const centerTooltip = privacyMode
    ? `${centerLabel}: •••••• (${centerSubLabel})`
    : `${centerLabel}: ₹${centerAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${centerSubLabel})`;

  const toggleSector = (name: string) => {
    setSelectedSector((prev) => (prev === name ? null : name));
  };

  return (
    <div className="w-full">
      {/* Mobile View (< 780px) */}
      <div className="bg-white p-4 rounded-xl shadow-xs border border-slate-200/80 flex flex-col gap-4 md:hidden">
        {expenses.length === 0 ? (
          /* Empty State for Mobile Matching Reference Design */
          <>
            <div className="flex items-center justify-between">
              <span className="font-title-md text-base text-slate-900 font-semibold">
                Monthly Outflow Breakdown
              </span>
              <span className="text-xs font-medium text-slate-500">₹0 Spent</span>
            </div>

            {/* Circular Dotted Ring with Gold Pip */}
            <div className="flex items-center justify-center py-2">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                    strokeDasharray="3 3.5"
                  />
                  {/* Gold pip at 12 o'clock */}
                  <circle cx="88" cy="50" r="3.5" fill="#735c00" />
                </svg>

                {/* Ring Inner Metric */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="font-label-caps text-[10px] text-slate-400 tracking-wider uppercase font-bold">
                    Month Total
                  </span>
                  <span className="font-label-numeric text-2xl font-bold text-slate-900 my-0.5">
                    ₹0.00
                  </span>
                  <span className="font-label-caps text-[10px] text-slate-400 font-bold tracking-wider uppercase flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 inline-block" />
                    0 Outflows
                  </span>
                </div>
              </div>
            </div>

            {/* Explanation & Action */}
            <div className="flex flex-col items-center text-center px-1">
              <h3 className="font-headline-sm text-base font-semibold text-slate-900 mb-1">
                No Expenses Recorded This Month
              </h3>
              <p className="font-body-sm text-xs text-slate-500 max-w-xs mb-4">
                Your spending breakdown and category insights will appear here once you record your first daily expense.
              </p>

              <button
                onClick={() => openModal('expense')}
                type="button"
                className="w-full h-11 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs hover:shadow transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">add</span>
                <span>Record First Expense</span>
              </button>
            </div>
          </>
        ) : (
          /* Active Populated / Filtered State for Mobile */
          <>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex flex-col">
                <span className="font-label-caps text-[11px] uppercase text-slate-400 font-bold">Category Analytics</span>
                <span className="font-title-md text-base text-slate-900 font-semibold">Spending Breakdown</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-[#fef9e7] text-[#b48e28] border border-[#d4af37]/30 text-[10px] font-semibold whitespace-nowrap">
                  {dynamicCategories.length} Active
                </span>
                <DateFilterDropdown value={dateFilter} onChange={setDateFilter} align="right" size="sm" />
              </div>
            </div>

            {/* Donut Visualization & Center Metric */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-48 h-48 flex items-center justify-center">
                <svg className="w-48 h-48 -rotate-90 transform" viewBox="0 0 160 160">
                  <circle cx="80" cy="80" r="62" fill="none" stroke="#f1f5f9" strokeWidth="14" />
                  {dynamicCategories.map((cat, idx) => {
                    const isFocused = !activeSectorName || activeSectorName === cat.name;
                    const isActive = activeSectorName === cat.name;
                    return (
                      <circle
                        key={idx}
                        cx="80"
                        cy="80"
                        r="62"
                        fill="none"
                        stroke={cat.color}
                        strokeWidth={isActive ? '17' : '14'}
                        strokeDasharray={cat.dasharray}
                        strokeDashoffset={cat.dashoffset}
                        pointerEvents="stroke"
                        onClick={() => toggleSector(cat.name)}
                        onMouseEnter={() => setHoveredSector(cat.name)}
                        onMouseLeave={() => setHoveredSector(null)}
                        style={{ opacity: isFocused ? 1 : 0.28 }}
                        className="transition-all duration-200 cursor-pointer"
                      />
                    );
                  })}
                </svg>
                {/* Donut Center Content */}
                <div
                  title={centerTooltip}
                  className="absolute flex flex-col items-center justify-center text-center max-w-[106px] px-2 cursor-default"
                >
                  <span className="font-label-caps text-[9px] text-slate-400 dark:text-slate-400 tracking-wider uppercase font-semibold max-w-[96px] truncate block">
                    {centerLabel}
                  </span>
                  {privacyMode ? (
                    <span className="font-serif text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">••••••</span>
                  ) : (
                    <div className="max-w-[102px] truncate mt-0.5 text-slate-900 dark:text-slate-100">
                      <span className="font-serif text-sm font-bold tracking-tight">
                        ₹{Math.floor(centerAmount).toLocaleString('en-IN')}
                      </span>
                      <span className="font-label-numeric text-[10px] text-slate-400 dark:text-slate-400 font-medium">
                        .{(centerAmount % 1).toFixed(2).split('.')[1] || '00'}
                      </span>
                    </div>
                  )}
                  <span className="font-label-caps text-[9px] text-[#735c00] dark:text-[#f3d273] font-bold mt-0.5 max-w-[96px] truncate block">
                    {centerSubLabel}
                  </span>
                </div>
              </div>

              {effectiveSelectedSector ? (
                <button
                  type="button"
                  onClick={() => setSelectedSector(null)}
                  className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fef9e7] dark:bg-[#d4af37]/15 text-[#9a761e] dark:text-[#f3d273] border border-[#d4af37]/40 text-[11px] font-semibold cursor-pointer"
                >
                  <span>Showing: {effectiveSelectedSector}</span>
                  <span className="material-symbols-outlined text-xs">close</span>
                </button>
              ) : dynamicCategories.length > 0 ? (
                <span className="text-[11px] text-slate-500 mt-2 font-medium">
                  Top Sector: <strong className="text-slate-800 font-semibold">{topCategoryName} ({topCategoryPercent}%)</strong>
                </span>
              ) : (
                <span className="text-[11px] text-slate-400 mt-2 font-medium">
                  No sector data for this period
                </span>
              )}
            </div>

            {/* Dynamic Sector Breakdown List */}
            {visibleCategories.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400 bg-slate-50 rounded-lg border border-slate-200/80">
                <span className="material-symbols-outlined text-2xl mb-1 text-slate-300">category</span>
                <span className="text-xs font-semibold text-slate-600">No categories found</span>
                <span className="text-[11px] text-slate-400">No expenses recorded for this selected time filter.</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                {visibleCategories.map((cat) => (
                  <div
                    key={cat.name}
                    onClick={() => toggleSector(cat.name)}
                    className={`flex items-center justify-between text-xs p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      effectiveSelectedSector === cat.name
                        ? 'bg-[#fef9e7]/70 dark:bg-[#d4af37]/15 border-[#d4af37]/60 dark:border-[#d4af37]'
                        : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-100 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="font-body-md text-slate-800 truncate font-medium">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-label-numeric text-xs font-bold ${
                          cat.color === '#0f172a' ? 'text-slate-700 dark:text-blue-400' : ''
                        }`}
                        style={cat.color === '#0f172a' ? undefined : { color: cat.color }}
                      >
                        {cat.percent}%
                      </span>
                      {privacyMode ? (
                        <span className="font-serif font-bold text-xs text-slate-900">••••</span>
                      ) : (
                        <div className="flex items-baseline">
                          <span className="font-serif font-bold text-xs text-slate-900">
                            ₹{Math.floor(cat.amount).toLocaleString('en-IN')}
                          </span>
                          <span className="font-label-numeric text-[10px] text-slate-400 font-medium">
                            .{(cat.amount % 1).toFixed(2).split('.')[1] || '00'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Desktop View (>= 780px) */}
      <div className="hidden md:block rounded-xl bg-white border border-slate-200 p-6 shadow-xs">
        {expenses.length === 0 ? (
          /* Empty State for Desktop */
          <>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <div className="flex flex-col">
                <span className="text-[11px] text-slate-500 uppercase font-bold tracking-widest">
                  Category Analytics
                </span>
                <div className="font-headline-md text-slate-900 font-semibold">
                  Monthly Outflow Breakdown
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-500">₹0 Spent</span>
            </div>

            <div className="py-8 flex flex-col items-center justify-center text-center">
              <div className="relative w-48 h-48 flex items-center justify-center mb-4">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#cbd5e1"
                    strokeWidth="1.5"
                    strokeDasharray="3 3.5"
                  />
                  <circle cx="88" cy="50" r="3.5" fill="#735c00" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="font-label-caps text-[10px] text-slate-400 tracking-wider uppercase font-bold">
                    Month Total
                  </span>
                  <span className="font-label-numeric text-2xl font-bold text-slate-900 my-0.5">
                    ₹0.00
                  </span>
                  <span className="font-label-caps text-[10px] text-slate-400 font-bold tracking-wider uppercase flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 inline-block" />
                    0 Outflows
                  </span>
                </div>
              </div>

              <h3 className="font-headline-sm text-lg font-semibold text-slate-900 mb-1">
                No Expenses Recorded This Month
              </h3>
              <p className="font-body-sm text-xs text-slate-500 max-w-sm mb-6">
                Your spending breakdown and category insights will appear here once you record your first daily expense.
              </p>

              <button
                onClick={() => openModal('expense')}
                type="button"
                className="h-10 px-6 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-xs hover:shadow transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">add</span>
                <span>Record First Expense</span>
              </button>
            </div>
          </>
        ) : (
          /* Populated State for Desktop */
          <>
            {/* Card Header & Time Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-4">
              <div className="flex flex-col">
                <span className="text-[11px] text-slate-500 uppercase font-bold tracking-widest">
                  Category Analytics
                </span>
                <div className="font-headline-md text-slate-900 font-semibold">
                  Spending Breakdown by Category
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 relative">
                {effectiveSelectedSector && (
                  <button
                    type="button"
                    onClick={() => setSelectedSector(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0f172a] dark:bg-[#f7d046] text-white dark:text-slate-950 text-xs font-semibold cursor-pointer hover:bg-slate-800 dark:hover:bg-[#ecc135] transition-colors"
                  >
                    <span>Selected: {effectiveSelectedSector}</span>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                )}
                <span className="px-2.5 py-1 rounded-full bg-[#fef9e7] text-[#b48e28] border border-[#d4af37]/30 text-xs font-semibold">
                  {dynamicCategories.length} Active {dynamicCategories.length === 1 ? 'Category' : 'Categories'}
                </span>

                {/* Universal Date Filter Dropdown with 7 Presets, Single Date, & Date Range */}
                <DateFilterDropdown value={dateFilter} onChange={setDateFilter} align="right" />
              </div>
            </div>

            {/* Chart & Category List Flex Container */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6 p-4 bg-slate-50/50 rounded-xl border border-slate-200/60">
              {/* Left SVG Donut Chart */}
              <div className="w-full lg:w-72 shrink-0 flex flex-col items-center justify-center p-2 lg:border-r border-slate-200/80">
                <div className="relative w-48 h-48 flex items-center justify-center">
                  <svg className="w-48 h-48 -rotate-90 transform" viewBox="0 0 160 160">
                    <circle cx="80" cy="80" r="62" fill="none" stroke="#f1f5f9" strokeWidth="15" />
                    {dynamicCategories.map((cat, idx) => {
                      const isFocused = !activeSectorName || activeSectorName === cat.name;
                      const isActive = activeSectorName === cat.name;
                      return (
                        <circle
                          key={idx}
                          cx="80"
                          cy="80"
                          r="62"
                          fill="none"
                          stroke={cat.color}
                          strokeWidth={isActive ? '18' : '15'}
                          strokeDasharray={cat.dasharray}
                          strokeDashoffset={cat.dashoffset}
                          pointerEvents="stroke"
                          onMouseEnter={() => setHoveredSector(cat.name)}
                          onMouseLeave={() => setHoveredSector(null)}
                          onClick={() => toggleSector(cat.name)}
                          style={{ opacity: isFocused ? 1 : 0.28 }}
                          className="transition-all duration-200 cursor-pointer"
                        />
                      );
                    })}
                  </svg>
                  <div
                    title={centerTooltip}
                    className="absolute flex flex-col items-center justify-center text-center max-w-[106px] px-2 cursor-default"
                  >
                    <span className="text-[9px] text-slate-400 dark:text-slate-400 uppercase tracking-wider font-semibold max-w-[96px] truncate block">
                      {centerLabel}
                    </span>
                    {privacyMode ? (
                      <span className="font-serif text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">••••••</span>
                    ) : (
                      <div className="max-w-[102px] truncate mt-0.5 text-slate-900 dark:text-slate-100">
                        <span className="text-sm font-serif font-bold tracking-tight">
                          ₹{Math.floor(centerAmount).toLocaleString('en-IN')}
                        </span>
                        <span className="font-label-numeric text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                          .{(centerAmount % 1).toFixed(2).split('.')[1] || '00'}
                        </span>
                      </div>
                    )}
                    <span className="text-[9px] px-2 py-0.5 mt-0.5 rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium max-w-[96px] truncate block">
                      {centerSubLabel}
                    </span>
                  </div>
                </div>
                {effectiveSelectedSector ? (
                  <button
                    type="button"
                    onClick={() => setSelectedSector(null)}
                    className="text-[11px] text-[#9a761e] hover:underline mt-2 font-semibold cursor-pointer"
                  >
                    Showing {effectiveSelectedSector} • Click to show all
                  </button>
                ) : dynamicCategories.length > 0 ? (
                  <span className="text-[11px] text-slate-500 mt-2 font-medium">
                    Top Sector: <strong className="text-slate-800 font-semibold">{topCategoryName} ({topCategoryPercent}%)</strong>
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 mt-2 font-medium">
                    No sector data for this period
                  </span>
                )}
              </div>

              {/* Right Scrollable Category Grid */}
              <div className="flex-1 w-full lg:pl-3">
                {visibleCategories.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 bg-white rounded-lg border border-slate-200/80">
                    <span className="material-symbols-outlined text-3xl mb-1 text-slate-300">category</span>
                    <span className="text-xs font-semibold text-slate-600">No categories found</span>
                    <span className="text-[11px] text-slate-400">No expenses recorded for this selected time filter.</span>
                  </div>
                ) : (
                  <div
                    className={
                      visibleCategories.length === 1
                        ? 'flex justify-center items-center max-h-72 overflow-y-auto pr-1'
                        : 'grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1'
                    }
                  >
                    {visibleCategories.map((cat) => (
                      <div
                        key={cat.name}
                        onMouseEnter={() => setHoveredSector(cat.name)}
                        onMouseLeave={() => setHoveredSector(null)}
                        onClick={() => toggleSector(cat.name)}
                        className={`flex flex-col justify-between p-2.5 rounded-lg border shadow-xs transition-all cursor-pointer ${
                          effectiveSelectedSector === cat.name
                            ? 'bg-[#fef9e7]/70 dark:bg-[#d4af37]/15 border-[#d4af37] ring-1 ring-[#d4af37]/30'
                            : 'bg-white dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800'
                        } ${
                          visibleCategories.length === 1 ? 'w-full max-w-sm' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            ></span>
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {cat.name}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-bold shrink-0 ${
                              cat.color === '#0f172a' ? 'text-slate-700 dark:text-blue-400' : ''
                            }`}
                            style={cat.color === '#0f172a' ? undefined : { color: cat.color }}
                          >
                            {cat.percent}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden my-1.5">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${cat.percent}%`, backgroundColor: cat.color }}
                          ></div>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">Ledger Sum</span>
                          {privacyMode ? (
                            <span className="text-slate-900 font-bold font-serif text-xs">••••</span>
                          ) : (
                            <div className="flex items-baseline">
                              <span className="text-slate-900 font-bold font-serif text-xs">
                                ₹{Math.floor(cat.amount).toLocaleString('en-IN')}
                              </span>
                              <span className="font-label-numeric text-[10px] text-slate-400 font-medium">
                                .{(cat.amount % 1).toFixed(2).split('.')[1] || '00'}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
