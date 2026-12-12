'use client';

import React, { useId } from 'react';

interface PRBrandLoaderProps {
  /** 'full' shows PR monogram + PERSONAL TRACKER title & tagline (Option A). 'compact' shows logo stroke+sheen only (Option B). */
  variant?: 'full' | 'compact';
  theme?: 'dark' | 'light';
  className?: string;
}

export function PRBrandLoader({
  variant = 'compact',
  theme = variant === 'full' ? 'dark' : 'light',
  className = '',
}: PRBrandLoaderProps) {
  const uid = useId().replace(/:/g, '');
  const fillGradId = `prFill_${uid}`;
  const strokeGradId = `prStroke_${uid}`;
  const sheenGradId = `prSheen_${uid}`;
  const clipId = `prClip_${uid}`;

  const isDark = theme === 'dark';

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center justify-center relative overflow-hidden ${
        isDark ? 'bg-[#06132b] text-[#F8F4E6]' : 'bg-[#fbfaf6] text-slate-900'
      } ${className}`}
      role="status"
      aria-label="Loading Personal Tracker"
    >
      <style>{`
        .pr-loader-stroke {
          fill: none;
          stroke: url(#${strokeGradId});
          stroke-width: 2.3;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 960;
          stroke-dashoffset: 960;
        }

        .pr-loader-loop .pr-loader-outer {
          animation: prDrawLoop_${uid} 2.6s cubic-bezier(0.35, 0, 0.15, 1) infinite;
        }

        .pr-loader-loop .pr-loader-inner {
          animation: prDrawLoop_${uid} 2.6s cubic-bezier(0.35, 0, 0.15, 1) 0.12s infinite;
        }

        .pr-loader-loop .pr-loader-fill {
          animation: prFillLoop_${uid} 2.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }

        .pr-loader-loop .pr-loader-sheen {
          animation: prSheenLoop_${uid} 2.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
        }

        @keyframes prDrawLoop_${uid} {
          0% { stroke-dashoffset: 960; opacity: 1; }
          38% { stroke-dashoffset: 0; opacity: 1; }
          48% { stroke-dashoffset: 0; opacity: 0; }
          100% { stroke-dashoffset: 0; opacity: 0; }
        }

        @keyframes prFillLoop_${uid} {
          0%, 26% { opacity: 0; }
          45%, 88% { opacity: 1; }
          100% { opacity: 0; }
        }

        @keyframes prSheenLoop_${uid} {
          0%, 38% { transform: translateX(-260px); opacity: 0; }
          46% { opacity: 0.9; }
          74% { transform: translateX(300px); opacity: 0; }
          100% { transform: translateX(300px); opacity: 0; }
        }

        @keyframes prTitleUp_${uid} {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .pr-loader-title {
          animation: prTitleUp_${uid} 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both;
        }

        .pr-loader-tagline {
          animation: prTitleUp_${uid} 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both;
        }
      `}</style>

      {/* Ambient radial gold glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[min(70vw,360px)] h-[min(70vw,360px)] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(217,167,65,0.14) 0%, rgba(217,167,65,0.03) 48%, rgba(6,19,43,0) 72%)'
            : 'radial-gradient(circle, rgba(217,167,65,0.12) 0%, rgba(217,167,65,0.02) 48%, rgba(251,250,246,0) 72%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center px-6 pr-loader-loop">
        <div className={variant === 'full' ? 'w-28 sm:w-36 mb-6' : 'w-16 sm:w-20'}>
          <svg
            viewBox="0 0 240 216"
            className={`w-full h-auto ${
              isDark ? 'drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]' : 'drop-shadow-[0_6px_16px_rgba(21,34,56,0.08)]'
            }`}
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="PR Monogram Logo"
          >
            <defs>
              <linearGradient id={fillGradId} x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#FCE38A" />
                <stop offset="28%" stopColor="#E3B54A" />
                <stop offset="52%" stopColor="#FCE592" />
                <stop offset="76%" stopColor="#C9922C" />
                <stop offset="100%" stopColor="#E6BA52" />
              </linearGradient>

              <linearGradient id={strokeGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FCE38A" />
                <stop offset="50%" stopColor="#D9A741" />
                <stop offset="100%" stopColor="#B68224" />
              </linearGradient>

              <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="45%" stopColor="#FFF7D6" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#FFF7D6" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>

              <clipPath id={clipId}>
                <path d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z" />
                <path
                  fillRule="evenodd"
                  d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
                />
              </clipPath>
            </defs>

            <g className="pr-loader-fill">
              <path
                fill={`url(#${fillGradId})`}
                d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z"
              />
              <path
                fill={`url(#${fillGradId})`}
                fillRule="evenodd"
                d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
              />
            </g>

            <g clipPath={`url(#${clipId})`}>
              <rect
                className="pr-loader-sheen"
                x="0"
                y="-40"
                width="92"
                height="300"
                fill={`url(#${sheenGradId})`}
                transform="skewX(-24)"
              />
            </g>

            <path
              className="pr-loader-stroke pr-loader-outer"
              d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z"
            />
            <path
              className="pr-loader-stroke pr-loader-inner"
              d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
            />
          </svg>
        </div>

        {variant === 'full' && (
          <>
            <h1
              className={`pr-loader-title font-serif text-xl sm:text-2xl font-medium tracking-[0.12em] uppercase ${
                isDark ? 'text-[#F8F4E6]' : 'text-slate-900'
              }`}
            >
              PERSONAL TRACKER
            </h1>
            <p className="pr-loader-tagline mt-2 text-xs sm:text-sm font-medium tracking-wide text-[#D9A741]">
              Track Today. Stay Ahead Tomorrow.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
