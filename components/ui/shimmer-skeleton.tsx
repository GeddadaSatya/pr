'use client';

import React from 'react';

export function DashboardShimmer() {
  return (
    <div className="flex flex-col gap-5 md:gap-6 animate-in fade-in duration-300" aria-busy="true" aria-label="Loading dashboard data">
      {/* Command Strip Shimmer */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded shimmer-gold" />
          <div className="h-6 w-56 rounded-lg shimmer-gold" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-28 rounded-xl shimmer-slate" />
          <div className="h-9 w-32 rounded-xl shimmer-gold" />
        </div>
      </div>

      {/* KPI Cards Row Shimmer */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <div className="h-3 w-24 rounded shimmer-gold" />
            <div className="h-7 w-36 rounded-lg shimmer-gold" />
            <div className="h-3 w-32 rounded shimmer-slate" />
          </div>
        ))}
      </div>

      {/* Chart + Table Shimmer */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 rounded shimmer-gold" />
          <div className="h-7 w-24 rounded-lg shimmer-slate" />
        </div>
        <div className="space-y-2.5 pt-1">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-11 w-full rounded-xl shimmer-slate" />
          ))}
        </div>
      </div>
    </div>
  );
}
