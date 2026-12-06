import React, { useState } from 'react';
import { Loader2, Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessStatusInfo } from '../types/studio';
import { GoogleSignInMode } from '../lib/firebase';
import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { PreferencesControls } from './PreferencesControls';

interface LoginGateProps {
  authReady: boolean;
  user: User | null;
  checkingAccess: boolean;
  accessStatus: AccessStatusInfo | null;
  errorBanner: string | null;
  onGoogleLogin: (mode?: GoogleSignInMode) => Promise<void>;
  onRefreshAccess: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  authReady,
  user,
  checkingAccess,
  accessStatus,
  errorBanner,
  onGoogleLogin,
  onRefreshAccess,
  onSignOut,
}) => {
  const { t } = useAppPreferences();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignInClick = async () => {
    setSigningIn(true);
    try {
      await onGoogleLogin('basic');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-neutral-900 dark:bg-[#0B0E14] dark:text-[#F3F4F6] relative flex items-center justify-center p-6 overflow-hidden transition-colors">
      {/* Top-Right Language & Theme Switcher */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <PreferencesControls />
      </div>

      {/* Atmospheric Cinema Backdrop with deep scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center opacity-12 dark:opacity-20 scale-105"
        style={{
          backgroundImage:
            "url('/src/assets/images/theme_nusantara_kingdom_1796569529136.jpg')",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#F5F4F0]/80 via-[#F5F4F0]/92 to-[#F5F4F0] dark:from-[#0B0E14]/80 dark:via-[#0B0E14]/90 dark:to-[#0B0E14]"
      />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/10 rounded-xl p-8 space-y-6 shadow-xl dark:shadow-2xl">
        {/* Brand Wordmark */}
        <div className="space-y-2 border-b border-neutral-200 dark:border-white/8 pb-5">
          <p className="text-xs font-medium tracking-wide text-amber-700 dark:text-[#E5A93C]">
            {t.loginGate.kicker}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950 dark:text-white font-display">
            KisahStudio
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {t.loginGate.subtitle}
          </p>
        </div>

        {/* Loading Session / Checking Allowlist */}
        {(!authReady || (user && checkingAccess)) && (
          <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-[#E5A93C] animate-spin" />
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              {!authReady ? t.loginGate.restoringSession : t.loginGate.verifyingAccess}
            </p>
          </div>
        )}

        {/* First-time / Signed-out Login View */}
        {authReady && !user && (
          <div className="space-y-5">
            <div className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-[#E5A93C] shrink-0 mt-0.5" />
                <span>{t.loginGate.benefitSession}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0 mt-0.5" />
                <span>{t.loginGate.benefitProtection}</span>
              </div>
            </div>

            {errorBanner && (
              <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/35 px-3.5 py-2.5 text-xs dark:text-red-300">
                {errorBanner}
              </div>
            )}

            {/* Official Google Sign-In Button */}
            <button
              type="button"
              onClick={handleSignInClick}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#1F1F1F] dark:hover:bg-neutral-100 disabled:opacity-60 rounded-lg font-medium text-sm transition-colors shadow-sm cursor-pointer"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-neutral-300 dark:text-neutral-700" />
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>{signingIn ? t.loginGate.connecting : t.loginGate.signInButton}</span>
            </button>
          </div>
        )}

        {/* Signed-in but Not in Owner Allowlist */}
        {authReady && user && !checkingAccess && !accessStatus?.authorized && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-950/25 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                <Lock className="w-4 h-4 text-amber-600 dark:text-[#E5A93C] shrink-0" />
                <span>{t.loginGate.awaitingTitle}</span>
              </div>
              <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {t.loginGate.awaitingBodyPrefix}{' '}
                <span className="font-mono text-neutral-950 dark:text-white">{user.email}</span>{' '}
                {t.loginGate.awaitingBodySuffix}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onRefreshAccess}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.loginGate.recheckAccess}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-white/15 dark:text-neutral-200 rounded-lg dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.loginGate.switchAccount}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
