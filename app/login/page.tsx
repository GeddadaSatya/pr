'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { AuthIntroOverlay } from '@/components/auth/auth-intro-overlay';
import { PRBrandLoader } from '@/components/ui/pr-brand-loader';
import { useTheme } from '@/components/context/theme-context';

export type AuthMode = 'login' | 'forgot' | 'register' | 'invite' | 'reset';

export function UnifiedAuthContainer({ defaultMode = 'login' }: { defaultMode?: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode state: 'login' | 'forgot' | 'register' | 'invite' | 'reset'
  const [mode, setMode] = useState<AuthMode>(() => {
    const paramMode = searchParams.get('mode') as AuthMode | null;
    if (paramMode && ['login', 'forgot', 'register', 'invite', 'reset'].includes(paramMode)) {
      return paramMode;
    }
    return defaultMode;
  });

  // Inputs
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    const err = searchParams.get('error');
    if (err === 'email_not_confirmed') {
      return 'Your email address is not verified yet. Please verify your email before accessing your account.';
    }
    if (err === 'auth_callback_failed') {
      return 'The verification or authentication link has expired or is invalid. Please request a new link.';
    }
    if (err === 'custom') {
      return searchParams.get('message') || 'Authentication failed. Please try again.';
    }
    return null;
  });

  const [successMessage, setSuccessMessage] = useState<string | null>(() => {
    if (searchParams.get('verified') === 'true') {
      if (searchParams.get('note') === 'already_confirmed') {
        return 'Your email address is already verified! Please sign in using your registered Email & Password.';
      }
      return 'Email verified successfully! You can now log in with your email and password.';
    }
    if (searchParams.get('reset') === 'success') {
      return 'Your password was updated successfully. Please log in with your new password.';
    }
    if (searchParams.get('note') === 'invite_accepted') {
      return 'Your invitation was accepted and password set successfully! Please sign in.';
    }
    return null;
  });

  const [isEmailUnconfirmed, setIsEmailUnconfirmed] = useState(false);
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [registerSubmitted, setRegisterSubmitted] = useState(false);
  const [authScreenVisible, setAuthScreenVisible] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | 'security' | null>(null);
  const { resolvedTheme, toggleTheme } = useTheme();

  // Sync mode with hash fragment (#forgot, #register, #invite, #reset, #login)
  useEffect(() => {
    const handleHashSync = () => {
      const hash = window.location.hash.toLowerCase();
      if (defaultMode === 'reset') {
        setMode('reset');
        return;
      }
      if (hash.includes('type=recovery') || hash.includes('#reset')) {
        router.replace('/reset-password' + window.location.hash);
        return;
      }
      if (hash.includes('type=invite') || hash.includes('#invite')) {
        setMode('invite');
        return;
      }
      if (hash.includes('#forgot') || hash.includes('forgot-password')) {
        setMode('forgot');
        return;
      }
      if (hash.includes('#register') || hash.includes('create-account')) {
        setMode('register');
        return;
      }
      if (hash.includes('#login') || hash.includes('sign-in')) {
        setMode('login');
      }
    };

    handleHashSync();
    window.addEventListener('hashchange', handleHashSync);
    return () => window.removeEventListener('hashchange', handleHashSync);
  }, [defaultMode, router]);

  // Listen for Supabase recovery / session events
  useEffect(() => {
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.replace('/reset-password');
        return;
      }
      if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
          router.replace('/reset-password' + window.location.hash);
          return;
        }
        if (mode !== 'invite') {
          router.push('/');
          router.refresh();
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [router, mode]);

  // Mode Switcher that updates local state without page reload
  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    setForgotSubmitted(false);
    setRegisterSubmitted(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (typeof window !== 'undefined') {
      const newHash = newMode === 'login' ? '' : `#${newMode}`;
      window.history.replaceState(null, '', window.location.pathname + newHash);
    }
  };

  // 1. Login Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsEmailUnconfirmed(false);

    if (!email.trim() || !password) {
      setErrorMessage('Please provide both your registered email and password.');
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('email not confirmed') || msg.includes('not confirmed')) {
          setIsEmailUnconfirmed(true);
          setErrorMessage('Your email address has not been verified yet. Please check your inbox and verify your email before logging in.');
        } else if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
          setErrorMessage('Invalid email or password. Please verify your credentials and try again.');
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      if (data.session) {
        document.cookie = 'sovereign_demo_session=; path=/; max-age=0; SameSite=Lax';
        router.push('/');
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected authentication error occurred.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Forgot Password Handler
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!email.trim()) {
      setErrorMessage('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setForgotSubmitted(true);
    } catch {
      setForgotSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  // 3. Register Handler
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.');
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent('/login?verified=true')}`;

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            tier_label: 'Private Tier',
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          setErrorMessage('This email is already registered. Please sign in instead.');
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      if (data.session) {
        document.cookie = 'sovereign_demo_session=; path=/; max-age=0; SameSite=Lax';
        router.push('/');
        router.refresh();
        return;
      }

      setRegisterSubmitted(true);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred during account creation.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Accept Invitation Handler
  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      // If tokens are in hash fragment, initialize session
      if (typeof window !== 'undefined' && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
          await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
        }
      }

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSuccessMessage('Invitation accepted and password established successfully!');
      setTimeout(async () => {
        try {
          await supabase.auth.signOut();
        } catch {}
        switchMode('login');
      }, 1500);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to accept invitation.');
    } finally {
      setLoading(false);
    }
  };

  // 5. Reset Password Handler
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      if (typeof window !== 'undefined') {
        if (window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          }
        }
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
        }
      }

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSuccessMessage('Your security password was updated successfully! Please sign in with your new password.');
      setTimeout(async () => {
        try {
          await supabase.auth.signOut();
        } catch {}
        switchMode('login');
      }, 1500);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update security password.');
    } finally {
      setLoading(false);
    }
  };

  // Resend verification email
  const handleResendVerification = async () => {
    if (!email.trim() || resending) return;
    setResending(true);
    try {
      const supabase = createClient();
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/login?verified=true`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setSuccessMessage(`A fresh verification link has been sent to ${email.trim()}. Please check your email.`);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  // Demo Fallback Mode (session-only cookie so closing the browser clears preview access)
  const handleDemoAccess = () => {
    document.cookie = 'sovereign_demo_session=true; path=/; SameSite=Lax';
    // Full load guarantees proxy.ts sees the newly set demo cookie and mounts a clean session
    window.location.replace('/');
  };

  return (
    <div className="auth-viewport font-sans antialiased text-slate-800 bg-gradient-to-b from-[#fbf3db] via-[#fbfaf6] to-[#f8fafc] lg:bg-none lg:bg-[#fbfaf6] min-h-screen flex flex-col justify-between selection:bg-amber-100 selection:text-amber-900">
      <AuthIntroOverlay onRevealChange={setAuthScreenVisible} />
      {/* Floating Top-Right Theme Toggle on Auth Screens */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle Dark Mode"
        title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={`fixed top-4 right-4 z-30 w-9 h-9 rounded-xl border border-slate-200/80 bg-white/90 hover:bg-white text-slate-700 shadow-xs backdrop-blur-sm flex items-center justify-center transition-all cursor-pointer ${
          authScreenVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <span className="material-symbols-outlined text-lg">
          {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
        </span>
      </button>
      <style>{`
        @media (min-width: 975px) {
          html:not(.dark) {
            zoom: 1 !important;
            background-color: #fbfaf6 !important;
          }
          html.dark {
            zoom: 1 !important;
            background-color: #070d1a !important;
          }
          html:not(.dark) body {
            background-color: #fbfaf6 !important;
            min-height: 100vh !important;
          }
          html.dark body {
            background-color: #070d1a !important;
            min-height: 100vh !important;
          }
        }
      `}</style>
      {/* Main Container */}
      <div
        className={`flex-1 w-full flex flex-col lg:flex-row items-center justify-center px-5 pt-10 pb-8 sm:p-6 lg:p-12 relative overflow-hidden lg:ambient-glow transition-all duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          authScreenVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        {/* Mobile Brand Header (Shown only on < lg) */}
        <div className="lg:hidden w-full max-w-md mx-auto text-center mt-1 mb-6">
          <h1 className="font-sans text-lg font-extrabold tracking-tight text-slate-900 dark:text-white uppercase">
            PERSONAL TRACKER
          </h1>
          <p className="font-sans text-[11px] font-semibold text-[#9a761e] dark:text-[#f7d046] mt-1 tracking-tight">
            Track Today. Stay Ahead Tomorrow.
          </p>
        </div>

        {/* Center Layout Wrapper: Perfectly matched height and aligned baselines */}
        <main className="w-full max-w-md lg:max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-14 items-stretch">
          
          {/* Left Branding Section (Col-span 7, Desktop only): Aligned top-to-bottom with right card */}
          <section className="hidden lg:flex lg:col-span-7 flex-col justify-between" data-purpose="branding-panel">
            {/* Top & Main Copy Block */}
            <div>
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fdf9e7] border border-[#fae3bf] text-[#a36a14] text-xs font-bold tracking-wider uppercase mb-7 sm:mb-9">
                <span className="w-2 h-2 rounded-full bg-[#d4af37]" />
                <span>PERSONAL WEALTH &amp; EXPENSE TRACKER</span>
              </div>
              {/* Brand Title & Core Value Proposition */}
              <h1 className="font-sans text-3xl sm:text-[42px] font-extrabold tracking-tight text-slate-900 dark:text-white uppercase leading-tight mb-3">
                PERSONAL TRACKER
              </h1>
              <p className="font-sans text-xl sm:text-2xl font-bold text-[#b48e28] dark:text-[#f7d046] mb-5 tracking-tight">
                Track Today. Stay Ahead Tomorrow.
              </p>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-lg font-sans">
                Your all-in-one personal notebook for daily expenses, upcoming bills &amp; payables, and money lent with interest. Built for absolute clarity in Indian Rupees (₹).
              </p>

              {/* Live Ledger Verification Card (Shown on Login and Register to fill vertical gap) */}
              {(mode === 'login' || mode === 'register') && (
                <div className="mt-5 p-3.5 sm:p-4 rounded-xl bg-white/90 border border-[#ede7d8] shadow-xs backdrop-blur-xs flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#fdf9e7] border border-[#fae3bf] flex items-center justify-center text-[#b48e28] shrink-0">
                    <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-slate-800">
                      Verified Sovereign Ledger
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">Automated Indian Rupee (₹) ledger balance &amp; interest projection</p>
                  </div>
                </div>
              )}
            </div>

            {/* Three Bottom Pillars / Feature Cards: Perfectly aligned to the bottom boundary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-8 mt-auto">
              {/* Feature 1: Clarity */}
              <div className="p-3.5 rounded-xl bg-white/85 border border-[#ede7d8] shadow-xs backdrop-blur-xs flex flex-col justify-between h-full">
                <div className="flex items-center gap-1.5 text-[#b48e28] text-xs font-bold uppercase tracking-wider mb-1.5">
                  <svg aria-hidden="true" className="w-3.5 h-3.5 text-[#b48e28]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                    <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                  </svg>
                  <span>EXPENSE NOTEBOOK</span>
                </div>
                <p className="text-[12px] text-slate-600 leading-snug">
                  Log daily spending, receipts, and notes in seconds.
                </p>
              </div>

              {/* Feature 2: Control */}
              <div className="p-3.5 rounded-xl bg-white/85 border border-[#ede7d8] shadow-xs backdrop-blur-xs flex flex-col justify-between h-full">
                <div className="flex items-center gap-1.5 text-[#b48e28] text-xs font-bold uppercase tracking-wider mb-1.5">
                  <svg aria-hidden="true" className="w-3.5 h-3.5 text-[#b48e28]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                  </svg>
                  <span>PAYABLES &amp; DUES</span>
                </div>
                <p className="text-[12px] text-slate-600 leading-snug">
                  Never miss a bill, EMI, or payment due date.
                </p>
              </div>

              {/* Feature 3: Confidence */}
              <div className="p-3.5 rounded-xl bg-white/85 border border-[#ede7d8] shadow-xs backdrop-blur-xs flex flex-col justify-between h-full">
                <div className="flex items-center gap-1.5 text-[#b48e28] text-xs font-bold uppercase tracking-wider mb-1.5">
                  <svg aria-hidden="true" className="w-3.5 h-3.5 text-[#b48e28]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                  </svg>
                  <span>LENDING &amp; INTEREST</span>
                </div>
                <p className="text-[12px] text-slate-600 leading-snug">
                  Track money lent to people, interest rates, and repayments.
                </p>
              </div>
            </div>
          </section>

          {/* Right Auth Section (Col-span 5): Matches height and alignment perfectly */}
          <section className="lg:col-span-5 flex flex-col justify-between" data-purpose="auth-form-panel">
            <div className="w-full bg-white rounded-2xl border border-slate-200/75 lg:border-slate-100 shadow-[0_6px_28px_rgba(15,23,42,0.06)] lg:shadow-[0_4px_30px_rgba(0,0,0,0.03)] h-full flex flex-col justify-between overflow-hidden">
              {/* Subtle Gold Top Accent Bar (Mobile only) */}
              <div className="h-[2.5px] w-full bg-gradient-to-r from-[#f5e6b3] via-[#d4af37] to-[#f5e6b3] lg:hidden shrink-0" />
              <div className="px-6 py-7 sm:p-8 lg:p-10 flex-1 flex flex-col justify-between">
              
              {/* Dynamic Header according to selected mode */}
              <div className="flex-1 flex flex-col">
                <header className="mb-7">
                  <div className="flex items-start lg:items-center gap-3.5 lg:gap-2.5 mb-2">
                    <span className="w-11 h-11 lg:w-7 lg:h-7 rounded-xl lg:rounded-lg bg-slate-100/90 lg:bg-[#fdf9e7] text-[#9a761e] lg:text-[#b48e28] flex items-center justify-center shrink-0 border border-slate-200/70 lg:border-[#fae3bf]">
                      {mode === 'login' && (
                        <svg aria-hidden="true" className="w-5 h-5 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                        </svg>
                      )}
                      {mode === 'forgot' && (
                        <svg aria-hidden="true" className="w-5 h-5 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                        </svg>
                      )}
                      {mode === 'register' && (
                        <svg aria-hidden="true" className="w-5 h-5 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                        </svg>
                      )}
                      {(mode === 'invite' || mode === 'reset') && (
                        <svg aria-hidden="true" className="w-5 h-5 lg:w-4 lg:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <h2 className="font-sans text-xl lg:text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
                        {mode === 'login' && 'Sign In'}
                        {mode === 'forgot' && 'Forgot Password'}
                        {mode === 'register' && (registerSubmitted ? 'Check Your Email' : 'Create Account')}
                        {mode === 'invite' && 'Accept Invitation'}
                        {mode === 'reset' && 'Set New Password'}
                      </h2>
                      <p className="lg:hidden text-xs text-slate-500 mt-1 leading-relaxed font-sans">
                        {mode === 'login' && 'Enter your email and password to access your personal tracker.'}
                        {mode === 'forgot' && 'Enter your email to receive password reset instructions.'}
                        {mode === 'register' && (registerSubmitted ? 'Verify your email address to access your tracker.' : 'Sign up with your email and password to start tracking.')}
                        {mode === 'invite' && 'Establish your security password to activate your access.'}
                        {mode === 'reset' && 'Establish a fresh security password for your personal tracker account.'}
                      </p>
                    </div>
                  </div>
                  <p className="hidden lg:block text-xs text-slate-500 pl-9 leading-relaxed font-sans">
                    {mode === 'login' && 'Enter your email and password to access your personal tracker.'}
                    {mode === 'forgot' && 'Enter your email to receive password reset instructions.'}
                    {mode === 'register' && (registerSubmitted ? 'Verify your email address to access your tracker.' : 'Sign up with your email and password to start tracking.')}
                    {mode === 'invite' && 'Establish your security password to activate your access.'}
                    {mode === 'reset' && 'Establish a fresh security password for your personal tracker account.'}
                  </p>
                </header>

                {/* Success Notification Alert */}
                {successMessage && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
                    <svg aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path clipRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" fillRule="evenodd" />
                    </svg>
                    <span>{successMessage}</span>
                  </div>
                )}

                {/* Error Alert */}
                {errorMessage && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col gap-1.5 animate-in fade-in">
                    <div className="flex items-center gap-2">
                      <svg aria-hidden="true" className="w-4 h-4 text-red-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{errorMessage}</span>
                    </div>
                    {isEmailUnconfirmed && (
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={resending}
                        className="mt-1 self-start text-xs font-bold text-[#b87d22] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <span>{resending ? 'Resending...' : 'Click here to resend verification email'}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* FORM 1: Sign In Mode */}
                {mode === 'login' && (
                  <form onSubmit={handleLogin} className="space-y-5">
                    <div>
                      <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="work-email">
                        Email Address <span className="text-amber-600">*</span>
                      </label>
                      <div className="relative rounded-lg">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                          </svg>
                        </div>
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition duration-150 ease-in-out"
                          id="work-email"
                          name="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase" htmlFor="password">
                          Password <span className="text-amber-600">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-bold text-[#b48e28] hover:text-[#94721c] transition cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative rounded-lg">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                          </svg>
                        </div>
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition duration-150 ease-in-out"
                          id="password"
                          name="password"
                          autoComplete="current-password"
                          placeholder="••••••••••••"
                          required
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          aria-label="Toggle password visibility"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? (
                            <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                              <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col gap-3">
                      <button
                        className={`btn-shimmer ${loading ? 'is-loading' : ''} w-full inline-flex justify-center items-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#d4af37] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none`}
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            <span>Authenticating...</span>
                          </>
                        ) : (
                          <>
                            <span>Sign In to Tracker</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                            </svg>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDemoAccess}
                        className="inline-flex w-full justify-center items-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200/90 bg-[#fafafa] hover:bg-slate-100 text-xs font-bold text-slate-700 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
                      >
                        <svg className="w-4 h-4 text-[#b48e28]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10" strokeWidth="1.8" />
                          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" strokeWidth="1.8" />
                        </svg>
                        <span>Explore Demo Mode</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* FORM 2: Forgot Password Mode (In-place popup text change) */}
                {mode === 'forgot' && (
                  forgotSubmitted ? (
                    <div className="my-auto flex flex-col items-center justify-center py-4 gap-3 text-center animate-in fade-in">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                        <svg aria-hidden="true" className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                          <path clipRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" fillRule="evenodd" />
                        </svg>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">Reset Link Dispatched</h3>
                      <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                        If an account matches <strong className="text-slate-800">{email}</strong>, a password reset link has been dispatched to your inbox.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="mt-3 w-full py-2.5 px-4 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 font-bold text-xs shadow-xs hover:shadow transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Return to Sign In</span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleForgotPassword} className="my-auto space-y-5 animate-in fade-in">
                      <div>
                        <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="forgot-email">
                          Registered Email <span className="text-amber-600">*</span>
                        </label>
                        <div className="relative rounded-lg">
                          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          </div>
                          <input
                            className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition duration-150 ease-in-out"
                            id="forgot-email"
                            name="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            required
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          className={`btn-shimmer ${loading ? 'is-loading' : ''} w-full inline-flex justify-center items-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#d4af37] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none`}
                          type="submit"
                          disabled={loading}
                        >
                          {loading ? (
                            <>
                              <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                              <span>Dispatching Instructions...</span>
                            </>
                          ) : (
                            <>
                              <span>Send Reset Instructions</span>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                              </svg>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )
                )}

                {/* FORM 3: Account Creation Mode */}
                {mode === 'register' && (
                  registerSubmitted ? (
                    <div className="flex flex-col items-center text-center gap-3 py-2 animate-in fade-in">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-1">
                        <svg aria-hidden="true" className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                          <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                        </svg>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">Verification Link Sent</h3>
                      <p className="text-xs text-slate-600 leading-relaxed max-w-xs">
                        We sent a verification link to <strong className="text-slate-900">{email}</strong>. Please check your inbox and verify before logging in.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="mt-2 w-full py-2.5 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold shadow-xs hover:shadow transition-all cursor-pointer"
                      >
                        Proceed to Sign In
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleRegister} className="space-y-4 animate-in fade-in">
                      <div>
                        <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reg-name">
                          Full Name <span className="text-amber-600">*</span>
                        </label>
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="reg-name"
                          name="name"
                          autoComplete="name"
                          placeholder="Your Name"
                          required
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reg-email-input">
                          Email Address <span className="text-amber-600">*</span>
                        </label>
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="reg-email-input"
                          name="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reg-pass-input">
                            Password <span className="text-amber-600">*</span>
                          </label>
                          <div className="relative rounded-lg">
                            <input
                              className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                              id="reg-pass-input"
                              name="new-password"
                              autoComplete="new-password"
                              placeholder="Min 6 chars"
                              required
                              type={showPassword ? 'text' : 'password'}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                            />
                            <button
                              aria-label="Toggle password visibility"
                              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                            >
                              {showPassword ? (
                                <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                                </svg>
                              ) : (
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                                  <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                                </svg>
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reg-confirm-input">
                            Confirm <span className="text-amber-600">*</span>
                          </label>
                          <div className="relative rounded-lg">
                            <input
                              className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                              id="reg-confirm-input"
                              name="confirm-password"
                              autoComplete="new-password"
                              placeholder="Repeat"
                              required
                              type={showConfirmPassword ? 'text' : 'password'}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                            />
                            <button
                              aria-label="Toggle confirm password visibility"
                              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            >
                              {showConfirmPassword ? (
                                <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                                </svg>
                              ) : (
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                                  <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                                </svg>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          className={`btn-shimmer ${loading ? 'is-loading' : ''} w-full inline-flex justify-center items-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#d4af37] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none`}
                          type="submit"
                          disabled={loading}
                        >
                          {loading ? (
                            <>
                              <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                              <span>Creating Account...</span>
                            </>
                          ) : (
                            <>
                              <span>Create Personal Account</span>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                              </svg>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )
                )}

                {/* FORM 4: Accept Invitation Mode */}
                {mode === 'invite' && (
                  <form onSubmit={handleAcceptInvite} className="space-y-5 animate-in fade-in">
                    <div>
                      <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="invite-password">
                        New Security Password <span className="text-amber-600">*</span>
                      </label>
                      <div className="relative rounded-lg">
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="invite-password"
                          name="new-password"
                          autoComplete="new-password"
                          placeholder="Minimum 6 characters"
                          required
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          aria-label="Toggle password visibility"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? (
                            <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                              <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="invite-confirm">
                        Confirm New Password <span className="text-amber-600">*</span>
                      </label>
                      <div className="relative rounded-lg">
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="invite-confirm"
                          name="confirm-password"
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          required
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                        <button
                          aria-label="Toggle confirm password visibility"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                          {showConfirmPassword ? (
                            <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                              <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        className={`btn-shimmer ${loading ? 'is-loading' : ''} w-full inline-flex justify-center items-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#d4af37] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none`}
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            <span>Activating Account...</span>
                          </>
                        ) : (
                          <>
                            <span>Accept Invitation &amp; Set Password</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                            </svg>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* FORM 5: Reset Password Mode */}
                {mode === 'reset' && (
                  <form onSubmit={handleResetPassword} className="space-y-5 animate-in fade-in">
                    <div>
                      <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reset-password">
                        New Security Password <span className="text-amber-600">*</span>
                      </label>
                      <div className="relative rounded-lg">
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="reset-password"
                          name="new-password"
                          autoComplete="new-password"
                          placeholder="Minimum 6 characters"
                          required
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          aria-label="Toggle password visibility"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? (
                            <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                              <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold tracking-wider text-slate-700 uppercase mb-2" htmlFor="reset-confirm">
                        Confirm New Password <span className="text-amber-600">*</span>
                      </label>
                      <div className="relative rounded-lg">
                        <input
                          className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37] transition"
                          id="reset-confirm"
                          name="confirm-password"
                          autoComplete="new-password"
                          placeholder="Repeat new password"
                          required
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                        <button
                          aria-label="Toggle confirm password visibility"
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                          {showConfirmPassword ? (
                            <svg className="h-4 w-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                              <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        className={`btn-shimmer ${loading ? 'is-loading' : ''} w-full inline-flex justify-center items-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-slate-950 bg-[#f7d046] hover:bg-[#ecc135] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#d4af37] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none`}
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            <span>Updating Password...</span>
                          </>
                        ) : (
                          <>
                            <span>Save New Password &amp; Continue</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                            </svg>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Bottom Switch Links (Aligned cleanly at the card's base with soft divider) */}
              <div className="pt-5 mt-5 text-center border-t border-slate-200/50 dark:border-white/[0.06]">
                {mode === 'login' && (
                  <p className="text-xs text-slate-500">
                    New to Personal Tracker?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-bold text-[#b48e28] hover:text-[#94721c] hover:underline ml-1 cursor-pointer"
                    >
                      Create Account here
                    </button>
                  </p>
                )}

                {mode === 'forgot' && (
                  <p className="text-xs text-slate-500">
                    Remembered your password?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-bold text-[#b48e28] hover:text-[#94721c] hover:underline ml-1 cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </p>
                )}

                {mode === 'register' && (
                  <p className="text-xs text-slate-500">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-bold text-[#b48e28] hover:text-[#94721c] hover:underline ml-1 cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </p>
                )}

                {mode === 'invite' && (
                  <p className="text-xs text-slate-500">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-bold text-[#b48e28] hover:text-[#94721c] hover:underline ml-1 cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </p>
                )}

                {mode === 'reset' && (
                  <p className="text-xs text-slate-500">
                    Remember your password?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-bold text-[#b48e28] hover:text-[#94721c] hover:underline ml-1 cursor-pointer"
                    >
                      Sign In here
                    </button>
                  </p>
                )}
              </div>
              </div>
            </div>

            {/* Tablet Feature Strip (Hidden on mobile < 550px and desktop >= lg) */}
            <div className="hidden min-[550px]:grid lg:hidden grid-cols-3 gap-2.5 mt-4">
              <div className="rounded-xl bg-white border border-slate-200/75 py-3 px-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-col items-center justify-center gap-1.5 text-center">
                <svg aria-hidden="true" className="w-4 h-4 text-[#9a761e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                  <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                </svg>
                <span className="text-[11px] font-medium text-slate-700">Clarity</span>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/75 py-3 px-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-col items-center justify-center gap-1.5 text-center">
                <svg aria-hidden="true" className="w-4 h-4 text-[#9a761e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
                <span className="text-[11px] font-medium text-slate-700">Control</span>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/75 py-3 px-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex flex-col items-center justify-center gap-1.5 text-center">
                <svg aria-hidden="true" className="w-4 h-4 text-[#9a761e]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span className="text-[11px] font-medium text-slate-700">Confidence</span>
              </div>
            </div>
          </section>

        </main>
      </div>

      {/* Page Footer */}
      <footer
        className={`w-full py-7 px-4 text-center lg:shadow-[0_-1px_0_rgba(15,23,42,0.05),0_-4px_12px_rgba(15,23,42,0.02)] dark:lg:shadow-[0_-1px_0_rgba(255,255,255,0.045),0_-6px_16px_rgba(0,0,0,0.25)] bg-transparent transition-opacity duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          authScreenVisible ? 'opacity-100' : 'opacity-0'
        }`}
        data-purpose="site-footer"
      >
        <div className="max-w-xl mx-auto flex flex-col items-center justify-center space-y-3 lg:space-y-2.5">
          {/* Security Badge - Mobile Pill Style */}
          <div className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs text-[11px] font-medium text-slate-700">
            <svg aria-hidden="true" className="w-3.5 h-3.5 text-[#9a761e]" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>Private &amp; Secure Ledger</span>
          </div>
          {/* Security Badge - Desktop Style */}
          <div className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <svg aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
              <path clipRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" fillRule="evenodd" />
            </svg>
            <span>Private &amp; Secure Ledger</span>
          </div>
          {/* Copyright Notice */}
          <p className="text-[11px] lg:text-xs text-slate-500 font-normal">© 2026 Personal Tracker. All rights reserved.</p>
          {/* Legal Links */}
          <div className="flex items-center gap-2.5 lg:gap-3 text-[11px] lg:text-xs text-slate-500 font-medium">
            <button type="button" className="hover:text-slate-700 transition cursor-pointer" onClick={() => setLegalDoc('privacy')}>Privacy Policy</button>
            <span>•</span>
            <button type="button" className="hover:text-slate-700 transition cursor-pointer" onClick={() => setLegalDoc('terms')}>Terms of Service</button>
            <span>•</span>
            <button type="button" className="hover:text-slate-700 transition cursor-pointer" onClick={() => setLegalDoc('security')}>Security Status</button>
          </div>
        </div>
      </footer>

      {legalDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLegalDoc(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-lg font-bold text-slate-900">
                {legalDoc === 'privacy'
                  ? 'Privacy Policy'
                  : legalDoc === 'terms'
                  ? 'Terms of Service'
                  : 'Security & Ledger Isolation'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                aria-label="Close legal dialog"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                ×
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {legalDoc === 'privacy' &&
                'Personal Tracker (Wealth Command) isolates every authenticated ledger under user-scoped PostgreSQL Row Level Security policies. Demo Mode data remains strictly local inside your browser under wt_demo_* and never synchronizes with live financial records.'}
              {legalDoc === 'terms' &&
                'You retain full ownership of all personal financial entries, loan promissory notes, and attachments you record. Always verify independent tax or legal schedules before making financial settlements.'}
              {legalDoc === 'security' &&
                'All sessions use Supabase JWT authentication, HTTPS transport security headers (CSP, X-Frame-Options DENY, nosniff), private storage buckets, and Privacy Mode masking with 5-digit PIN authorization.'}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="px-4 py-2 rounded-xl bg-[#f7d046] hover:bg-[#ecc135] text-slate-950 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PRBrandLoader variant="compact" theme="light" />}>
      <UnifiedAuthContainer defaultMode="login" />
    </Suspense>
  );
}
