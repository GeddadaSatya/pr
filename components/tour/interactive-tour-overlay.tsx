'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useFinance } from '@/components/context/finance-context';
import { MODULE_TOURS, TOUR_UI_TEXT } from '@/lib/tour-data';

const TOUR_ORDER = [
  'overview',
  'instant-view',
  'expenses',
  'payables',
  'lending',
  'assets',
  'notes',
  'privacy',
  'help-support',
  'release-notes',
];

export function InteractiveTourOverlay() {
  const {
    activeTourId,
    tourLang,
    voiceEnabled,
    startTour,
    stopTour,
    setTourLang,
    toggleVoiceEnabled,
    markTourCompleted,
    setActiveTab,
  } = useFinance();

  const [stepIndex, setStepIndex] = useState(0);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; visible: boolean }>({
    top: 100,
    left: 100,
    visible: false,
  });
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'playing'>('idle');
  const [completionTourId, setCompletionTourId] = useState<string | null>(null);

  const activeTargetRef = useRef<HTMLElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechReqRef = useRef(0);
  const playNarrationRef = useRef<(url: string, text: string, lang: 'en' | 'te') => void>(() => {});

  const t = TOUR_UI_TEXT[tourLang];
  const currentTour = activeTourId ? MODULE_TOURS[activeTourId] : null;
  const currentStep = currentTour ? currentTour.steps[stepIndex] : null;

  const stopAudio = useCallback(() => {
    speechReqRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setVoiceStatus('idle');
  }, []);

  const speakWithFallback = useCallback((text: string, lang: 'en' | 'te', reqId: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceStatus('idle');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'te' ? 'te-IN' : 'en-US';
      utter.rate = 0.98;
      utter.onstart = () => {
        if (speechReqRef.current === reqId) setVoiceStatus('playing');
      };
      utter.onend = () => {
        if (speechReqRef.current === reqId) setVoiceStatus('idle');
      };
      utter.onerror = () => {
        if (speechReqRef.current === reqId) setVoiceStatus('idle');
      };
      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceStatus('idle');
    }
  }, []);

  const playNarration = useCallback(
    (audioUrl: string, fallbackText: string, lang: 'en' | 'te') => {
      stopAudio();
      if (!voiceEnabled) return;

      const reqId = speechReqRef.current;
      if (!audioUrl) {
        speakWithFallback(fallbackText, lang, reqId);
        return;
      }
      try {
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.onplay = () => {
          if (speechReqRef.current === reqId) setVoiceStatus('playing');
        };
        audio.onended = () => {
          if (speechReqRef.current === reqId) setVoiceStatus('idle');
        };
        audio.onerror = () => {
          if (speechReqRef.current === reqId) speakWithFallback(fallbackText, lang, reqId);
        };
        audio.play().catch(() => {
          if (speechReqRef.current === reqId) speakWithFallback(fallbackText, lang, reqId);
        });
      } catch {
        speakWithFallback(fallbackText, lang, reqId);
      }
    },
    [voiceEnabled, stopAudio, speakWithFallback]
  );

  useEffect(() => {
    playNarrationRef.current = playNarration;
  }, [playNarration]);

  const clearTargetHighlight = useCallback(() => {
    if (activeTargetRef.current) {
      activeTargetRef.current.classList.remove('tour-active-target', 'tour-ring-floating');
      activeTargetRef.current = null;
    }
  }, []);

  const positionPopoverBesideTarget = useCallback((target: HTMLElement) => {
    const rawZoom = parseFloat(getComputedStyle(document.documentElement).zoom || '1');
    const zoom = Number.isFinite(rawZoom) && rawZoom > 0 ? rawZoom : 1;

    const rawRect = target.getBoundingClientRect();
    const rect = {
      top: rawRect.top / zoom,
      bottom: rawRect.bottom / zoom,
      left: rawRect.left / zoom,
      right: rawRect.right / zoom,
      width: rawRect.width / zoom,
      height: rawRect.height / zoom,
    };

    const vw = window.innerWidth / zoom;
    const vh = window.innerHeight / zoom;
    const popWidth = Math.min(vw * 0.92, 430);
    const popHeight = popoverRef.current?.offsetHeight || 215;
    const gap = 16;

    // Prefer placing below target; if not enough room below, place above target
    let top = rect.bottom + gap;
    if (top + popHeight > vh - 16) {
      const aboveTop = rect.top - popHeight - gap;
      if (aboveTop >= 76) {
        top = aboveTop;
      } else {
        top = Math.max(76, Math.min(vh - popHeight - 16, rect.bottom + gap));
      }
    }

    let left = rect.left + rect.width / 2 - popWidth / 2;
    left = Math.max(16, Math.min(vw - popWidth - 16, left));

    setPopoverPos({
      top: Math.round(top),
      left: Math.round(left),
      visible: true,
    });
  }, []);

  // Reset step index and switch tab cleanly inside micro-timer when a tour changes
  useEffect(() => {
    const id = setTimeout(() => {
      if (!activeTourId) {
        clearTargetHighlight();
        stopAudio();
        setPopoverPos((p) => ({ ...p, visible: false }));
        return;
      }

      const tour = MODULE_TOURS[activeTourId];
      if (!tour) return;

      setCompletionTourId(null);
      setStepIndex(0);
      setActiveTab(tour.tab);
    }, 0);
    return () => clearTimeout(id);
  }, [activeTourId, setActiveTab, clearTargetHighlight, stopAudio]);

  // Highlight target element & play narration when step or language changes
  useEffect(() => {
    if (!activeTourId || !currentTour || !currentStep) return;

    clearTargetHighlight();
    const hideTimer = setTimeout(() => setPopoverPos((p) => ({ ...p, visible: false })), 0);

    let attempts = 0;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let posTimer: ReturnType<typeof setTimeout> | null = null;

    const locateAndHighlight = () => {
      const candidates = Array.from(document.querySelectorAll(currentStep.selector)) as HTMLElement[];
      const target = candidates.find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }) || null;

      if (!target) {
        if (attempts < 15) {
          attempts += 1;
          pollTimer = setTimeout(locateAndHighlight, 80);
        }
        return;
      }

      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      activeTargetRef.current = target;
      target.classList.add('tour-active-target', 'tour-ring-floating');

      playNarrationRef.current(
        currentStep.audio[tourLang],
        `${currentStep.title[tourLang]}. ${currentStep.body[tourLang]}`,
        tourLang
      );

      posTimer = setTimeout(() => {
        if (activeTargetRef.current === target) {
          positionPopoverBesideTarget(target);
        }
      }, 240);
    };

    locateAndHighlight();

    return () => {
      clearTimeout(hideTimer);
      if (pollTimer) clearTimeout(pollTimer);
      if (posTimer) clearTimeout(posTimer);
    };
  }, [
    activeTourId,
    currentTour,
    currentStep,
    stepIndex,
    tourLang,
    clearTargetHighlight,
    positionPopoverBesideTarget,
  ]);

  // Reposition on window resize / scroll
  useEffect(() => {
    if (!activeTourId) return;
    let rafId: number | null = null;

    const handleReposition = () => {
      if (!activeTargetRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (activeTargetRef.current) {
          positionPopoverBesideTarget(activeTargetRef.current);
        }
      });
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [activeTourId, positionPopoverBesideTarget]);

  const handleClose = useCallback(() => {
    stopAudio();
    clearTargetHighlight();
    stopTour();
  }, [stopAudio, clearTargetHighlight, stopTour]);

  const handleFinish = useCallback(() => {
    if (!currentTour) return;
    const finishedId = currentTour.id;
    markTourCompleted(finishedId);
    clearTargetHighlight();
    stopTour();
    setCompletionTourId(finishedId);
    playNarration(
      currentTour.completionAudio.en,
      TOUR_UI_TEXT.en.completionTitle(currentTour.name.en),
      'en'
    );
  }, [currentTour, markTourCompleted, clearTargetHighlight, stopTour, playNarration]);

  const handleNext = useCallback(() => {
    if (!currentTour) return;
    if (stepIndex < currentTour.steps.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      handleFinish();
    }
  }, [currentTour, stepIndex, handleFinish]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    }
  }, [stepIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeTourId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTourId, handleClose, handleNext, handlePrev]);

  const completedTour = completionTourId ? MODULE_TOURS[completionTourId] : null;

  return (
    <>
      {/* Dimmed Backdrop when Tour is Active */}
      {activeTourId && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-slate-900/50 z-[55] pointer-events-none transition-opacity duration-200"
        />
      )}

      {/* Floating Tour Popover */}
      {activeTourId && currentTour && currentStep && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-live="polite"
          style={{
            position: 'fixed',
            top: `${popoverPos.top}px`,
            left: `${popoverPos.left}px`,
            width: 'min(92vw, 430px)',
            zIndex: 80,
          }}
          className={popoverPos.visible ? 'block' : 'hidden'}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-[0_20px_45px_-10px_rgba(15,23,42,0.28)] p-4 sm:p-5 tour-pop-in">
            <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#fef9e7] border border-amber-200 text-[#b48e28] text-[11px] font-bold whitespace-nowrap">
                  {t.stepOf(stepIndex + 1, currentTour.steps.length)}
                </span>

                {/* Top Mute / Replay / Unmute Button (Vice-versa) */}
                <button
                  type="button"
                  onClick={() => {
                    if (voiceEnabled && voiceStatus === 'playing') {
                      stopAudio();
                      toggleVoiceEnabled();
                    } else if (!voiceEnabled) {
                      toggleVoiceEnabled();
                      // Play immediately without waiting for state re-render
                      const reqId = speechReqRef.current + 1;
                      speechReqRef.current = reqId;
                      try {
                        const audio = new Audio(currentStep.audio[tourLang]);
                        audioRef.current = audio;
                        audio.onplay = () => {
                          if (speechReqRef.current === reqId) setVoiceStatus('playing');
                        };
                        audio.onended = () => {
                          if (speechReqRef.current === reqId) setVoiceStatus('idle');
                        };
                        audio.onerror = () => {
                          if (speechReqRef.current === reqId) {
                            speakWithFallback(`${currentStep.title[tourLang]}. ${currentStep.body[tourLang]}`, tourLang, reqId);
                          }
                        };
                        audio.play().catch(() => {
                          if (speechReqRef.current === reqId) {
                            speakWithFallback(`${currentStep.title[tourLang]}. ${currentStep.body[tourLang]}`, tourLang, reqId);
                          }
                        });
                      } catch {
                        speakWithFallback(`${currentStep.title[tourLang]}. ${currentStep.body[tourLang]}`, tourLang, reqId);
                      }
                    } else {
                      playNarration(
                        currentStep.audio[tourLang],
                        `${currentStep.title[tourLang]}. ${currentStep.body[tourLang]}`,
                        tourLang
                      );
                    }
                  }}
                  title={
                    voiceEnabled && voiceStatus === 'playing'
                      ? 'Mute narration'
                      : !voiceEnabled
                      ? 'Unmute & play narration'
                      : 'Replay narration'
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    voiceEnabled && voiceStatus === 'playing'
                      ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                      : !voiceEnabled
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600'
                      : 'bg-[#fef9e7] hover:bg-[#faeeb8] border-amber-200 text-[#b48e28]'
                  }`}
                >
                  <span>{voiceEnabled && voiceStatus === 'playing' ? '🔇' : '🔊'}</span>
                  <span>
                    {voiceEnabled && voiceStatus === 'playing'
                      ? t.muteVoice
                      : !voiceEnabled
                      ? t.unmuteVoice
                      : t.replayVoice}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Inline Language Toggle (EN | తెలుగు) */}
                <div className="inline-flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setTourLang('en')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      tourLang === 'en' ? 'bg-slate-900 text-[#f7d046]' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setTourLang('te')}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      tourLang === 'te' ? 'bg-slate-900 text-[#f7d046]' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    తెలుగు
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close tour"
                  className="text-slate-400 hover:text-slate-700 text-xs font-bold px-1.5 py-0.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <h3 className="font-serif font-bold text-base text-slate-900 leading-snug">
              {currentStep.title[tourLang]}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed mt-1">
              {currentStep.body[tourLang]}
            </p>

            {/* Footer Controls: Voice Replay/Mute + Skip + Prev/Next */}
            <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {/* Bottom voice button removed - controlled from top header row */}

                <button
                  type="button"
                  onClick={handleClose}
                  className="text-[11px] font-medium text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {t.skip}
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={stepIndex === 0}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.prev}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-4 py-1.5 rounded-lg bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  {stepIndex === currentTour.steps.length - 1 ? t.finish : t.next}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tour Completion Modal (Always English, Executive UI/UX + Next Tour) */}
      {completedTour && (() => {
        const currentOrderIdx = TOUR_ORDER.indexOf(completedTour.id);
        const nextTourId =
          currentOrderIdx >= 0 && currentOrderIdx < TOUR_ORDER.length - 1
            ? TOUR_ORDER[currentOrderIdx + 1]
            : null;
        const nextTour = nextTourId ? MODULE_TOURS[nextTourId] : null;

        return (
          <div className="fixed inset-0 z-[95] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl border border-slate-200 shadow-[0_24px_55px_-12px_rgba(15,23,42,0.32)] max-w-lg w-full overflow-hidden tour-pop-in">
              {/* Top Gold Accent Bar */}
              <div className="h-[3px] w-full bg-[#f7d046]" />

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setCompletionTourId(null);
                }}
                aria-label="Close completion modal"
                className="absolute top-4 right-4 w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>

              <div className="p-6 sm:p-7 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#fef9e7] border border-[#f7d046]/40 text-[#b48e28] flex items-center justify-center mx-auto mb-3.5 text-xl font-bold shadow-2xs">
                  ✓
                </div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b48e28]">
                  Module Tour Completed
                </p>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-slate-900 mt-1.5 leading-snug">
                  You&apos;ve completed the {completedTour.name.en} tour!
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-500 mt-2 leading-relaxed max-w-md mx-auto">
                  You now know how to navigate and use this module with confidence.
                </p>

                {/* Primary Next Tour CTA */}
                {nextTour && (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        setCompletionTourId(null);
                        startTour(nextTour.id);
                      }}
                      className="w-full h-11 px-5 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs sm:text-[13px] shadow-xs hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Next Tour: {nextTour.name.en}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </button>
                  </div>
                )}

                {/* Secondary Actions Row */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const id = completedTour.id;
                      setCompletionTourId(null);
                      startTour(id);
                    }}
                    className="h-10 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ↺ Restart Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setCompletionTourId(null);
                      setActiveTab('user-guide');
                    }}
                    className="h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    User Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setCompletionTourId(null);
                    }}
                    className="h-10 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Explore App
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
