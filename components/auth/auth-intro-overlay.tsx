'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';

interface AuthIntroOverlayProps {
  onRevealChange: (visible: boolean) => void;
}

export function AuthIntroOverlay({ onRevealChange }: AuthIntroOverlayProps) {
  const [phase, setPhase] = useState<'playing' | 'hidden'>('playing');
  const [playKey, setPlayKey] = useState(0);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const skipIntro = useCallback(() => {
    clearTimers();
    setPhase('hidden');
    onRevealChange(true);
  }, [clearTimers, onRevealChange]);

  const playIntro = useCallback(() => {
    clearTimers();
    onRevealChange(false);
    setPhase('playing');
    setPlayKey((k) => k + 1);

    // Scene 4: Begin revealing the Auth Screen at 2.75s
    revealTimerRef.current = setTimeout(() => {
      setPhase('hidden');
      onRevealChange(true);
    }, 2750);

    // Clean up after full 3.35s sequence
    finishTimerRef.current = setTimeout(() => {
      setPhase('hidden');
    }, 3350);
  }, [clearTimers, onRevealChange]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const id = setTimeout(() => {
      if (prefersReducedMotion) {
        skipIntro();
      } else {
        playIntro();
      }
    }, 0);

    return () => {
      clearTimeout(id);
      clearTimers();
    };
  }, [playIntro, skipIntro, clearTimers]);

  return (
    <>
      <style>{`
        #intro-overlay {
          position: fixed;
          inset: 0;
          z-index: 50;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background-color: #06132b;
          overflow: hidden;
          will-change: opacity;
          transition: opacity 0.55s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.55s;
        }

        #intro-overlay.is-hidden {
          opacity: 0;
          pointer-events: none;
          visibility: hidden;
        }

        .intro-ambient-glow {
          position: absolute;
          width: min(76vw, 440px);
          height: min(76vw, 440px);
          border-radius: 9999px;
          background: radial-gradient(
            circle,
            rgba(217, 167, 65, 0.14) 0%,
            rgba(217, 167, 65, 0.04) 45%,
            rgba(6, 19, 43, 0) 72%
          );
          opacity: 0;
          transform: scale(0.85);
          pointer-events: none;
        }

        #intro-overlay.playing .intro-ambient-glow {
          animation: ambientPulse 2.3s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes ambientPulse {
          0% { opacity: 0; transform: scale(0.85); }
          45% { opacity: 1; transform: scale(1); }
          100% { opacity: 0.75; transform: scale(1.06); }
        }

        .pr-logo-wrap {
          position: relative;
          z-index: 10;
          width: clamp(128px, 34vw, 176px);
          height: auto;
          will-change: transform, opacity;
        }

        #intro-overlay.playing .pr-logo-wrap {
          animation: logoPresence 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes logoPresence {
          0% { transform: scale(0.96); opacity: 0.9; }
          50% { transform: scale(1); opacity: 1; }
          100% { transform: scale(1.015); opacity: 1; }
        }

        .pr-stroke-path {
          fill: none;
          stroke: url(#goldStrokeGrad);
          stroke-width: 2.2;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 960;
          stroke-dashoffset: 960;
        }

        #intro-overlay.playing .pr-stroke-outer {
          animation: drawStroke 1.05s cubic-bezier(0.35, 0, 0.15, 1) 0.08s forwards;
        }

        #intro-overlay.playing .pr-stroke-inner {
          animation: drawStroke 1.0s cubic-bezier(0.35, 0, 0.15, 1) 0.2s forwards;
        }

        @keyframes drawStroke {
          0% { stroke-dashoffset: 960; opacity: 1; }
          85% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0; }
        }

        .pr-fill-group {
          opacity: 0;
        }

        #intro-overlay.playing .pr-fill-group {
          animation: fillReveal 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.72s forwards;
        }

        @keyframes fillReveal {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }

        .pr-sheen-rect {
          transform: translateX(-260px);
          opacity: 0;
        }

        #intro-overlay.playing .pr-sheen-rect {
          animation: goldSheenSweep 0.95s cubic-bezier(0.25, 0.46, 0.45, 0.94) 1.02s forwards;
        }

        @keyframes goldSheenSweep {
          0% { transform: translateX(-260px); opacity: 0; }
          15% { opacity: 0.9; }
          85% { opacity: 0.9; }
          100% { transform: translateX(300px); opacity: 0; }
        }

        .intro-brand-title {
          opacity: 0;
          transform: translateY(12px);
          will-change: transform, opacity;
        }

        .intro-brand-tagline {
          opacity: 0;
          transform: translateY(10px);
          will-change: transform, opacity;
        }

        #intro-overlay.playing .intro-brand-title {
          animation: textRevealUp 0.68s cubic-bezier(0.22, 1, 0.36, 1) 1.25s forwards;
        }

        #intro-overlay.playing .intro-brand-tagline {
          animation: textRevealUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) 1.48s forwards;
        }

        @keyframes textRevealUp {
          0% { opacity: 0; transform: translateY(12px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        .intro-light-curtain {
          position: absolute;
          inset: 0;
          z-index: 20;
          pointer-events: none;
          opacity: 0;
          background: radial-gradient(
            circle at 50% 48%,
            #fcf7e8 0%,
            #f8e6b8 32%,
            #fcf7e8 68%,
            #faf9f5 100%
          );
          clip-path: circle(0% at 50% 48%);
          will-change: clip-path, opacity;
        }

        #intro-overlay.playing .intro-light-curtain {
          animation: curtainExpand 0.8s cubic-bezier(0.42, 0, 0.2, 1) 2.22s forwards;
        }

        @keyframes curtainExpand {
          0% { opacity: 0.2; clip-path: circle(0% at 50% 48%); }
          22% { opacity: 0.96; }
          100% { opacity: 1; clip-path: circle(150% at 50% 48%); }
        }

        @media (prefers-reduced-motion: reduce) {
          #intro-overlay,
          .pr-logo-wrap,
          .pr-stroke-path,
          .pr-fill-group,
          .pr-sheen-rect,
          .intro-brand-title,
          .intro-brand-tagline,
          .intro-light-curtain {
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* Cinematic Opening Intro Overlay (Scenes 1–3) */}
      <div
        key={playKey}
        id="intro-overlay"
        role="dialog"
        aria-label="Personal Tracker Brand Introduction"
        aria-modal={phase === 'playing'}
        className={phase === 'playing' ? 'playing' : 'is-hidden'}
      >
        <button
          id="skip-intro-btn"
          type="button"
          onClick={skipIntro}
          style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 30 }}
          className="px-3.5 py-1.5 rounded-full text-xs font-medium tracking-wide text-[#F8F4E6]/85 hover:text-[#FCE38A] bg-white/10 hover:bg-white/15 border border-white/15 backdrop-blur-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#D9A741]/60 cursor-pointer"
        >
          Skip Intro
        </button>

        <div className="intro-ambient-glow" aria-hidden="true" />

        <div className="relative z-10 flex flex-col items-center text-center px-6">
          {/* Exact Geometric PR Monogram Logo SVG */}
          <div className="pr-logo-wrap mb-7">
            <svg
              viewBox="0 0 240 216"
              className="w-full h-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="PR Monogram Logo"
            >
              <defs>
                <linearGradient id="goldFillGrad" x1="12%" y1="8%" x2="88%" y2="92%">
                  <stop offset="0%" stopColor="#FCE38A" />
                  <stop offset="28%" stopColor="#E3B54A" />
                  <stop offset="52%" stopColor="#FCE592" />
                  <stop offset="76%" stopColor="#C9922C" />
                  <stop offset="100%" stopColor="#E6BA52" />
                </linearGradient>

                <linearGradient id="goldStrokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FCE38A" />
                  <stop offset="50%" stopColor="#D9A741" />
                  <stop offset="100%" stopColor="#B68224" />
                </linearGradient>

                <linearGradient id="sheenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="45%" stopColor="#FFF7D6" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.88" />
                  <stop offset="55%" stopColor="#FFF7D6" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>

                <clipPath id="prLogoClip">
                  <path d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z" />
                  <path
                    fillRule="evenodd"
                    d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
                  />
                </clipPath>
              </defs>

              <g className="pr-fill-group">
                <path
                  fill="url(#goldFillGrad)"
                  d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z"
                />
                <path
                  fill="url(#goldFillGrad)"
                  fillRule="evenodd"
                  d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
                />
              </g>

              <g clipPath="url(#prLogoClip)">
                <rect
                  className="pr-sheen-rect"
                  x="0"
                  y="-40"
                  width="92"
                  height="300"
                  fill="url(#sheenGrad)"
                  transform="skewX(-24)"
                />
              </g>

              <path
                className="pr-stroke-path pr-stroke-outer"
                d="M 24 22 H 142 A 63 63 0 0 1 142 148 H 130 L 194 196 H 163 L 88 132 H 142 A 47 47 0 0 0 142 38 H 24 Z"
              />
              <path
                className="pr-stroke-path pr-stroke-inner"
                d="M 24 53 H 142 A 32 32 0 0 1 142 117 H 100 C 86 117 77 123 68 135 L 24 196 V 53 Z M 40 69 V 149 L 58 124 C 69 109 82 101 100 101 H 142 A 16 16 0 0 0 142 69 H 40 Z"
              />
            </svg>
          </div>

          <h1 className="intro-brand-title font-sans text-2xl sm:text-3xl font-bold tracking-[0.14em] text-[#F8F4E6] uppercase">
            PERSONAL TRACKER
          </h1>
          <p className="intro-brand-tagline mt-2.5 text-sm sm:text-base font-normal tracking-wide text-[#D9A741]">
            Track Today. Stay Ahead Tomorrow.
          </p>
        </div>

        <div className="intro-light-curtain" aria-hidden="true" />
      </div>
    </>
  );
}
