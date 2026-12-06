import React, { useState } from 'react';
import { Loader2, Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessStatusInfo } from '../types/studio';
import { GoogleSignInMode } from '../lib/firebase';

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
    <div className="min-h-screen bg-[#0B0E14] text-[#F3F4F6] relative flex items-center justify-center p-6 overflow-hidden">
      {/* Atmospheric Cinema Backdrop with deep scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center opacity-20 scale-105"
        style={{
          backgroundImage:
            "url('/src/assets/images/theme_nusantara_kingdom_1796569529136.jpg')",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0B0E14]/80 via-[#0B0E14]/90 to-[#0B0E14]"
      />

      <div className="relative z-10 w-full max-w-md bg-[#141821] border border-white/10 rounded-xl p-8 space-y-6 shadow-2xl">
        {/* Brand Wordmark */}
        <div className="space-y-2 border-b border-white/8 pb-5">
          <p className="text-xs font-medium tracking-wide text-[#E5A93C]">
            Studio Storytelling YouTube
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white font-display">
            KisahStudio
          </h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Produksi video storytelling sinematik 16:9 &amp; 9:16 lengkap dengan ilustrasi unik per adegan, sulih suara multi-bahasa, dan watermark channel.
          </p>
        </div>

        {/* Loading Session / Checking Allowlist */}
        {(!authReady || (user && checkingAccess)) && (
          <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-[#E5A93C] animate-spin" />
            <p className="text-xs text-neutral-300">
              {!authReady ? 'Memulihkan sesi login tersimpan...' : 'Memverifikasi izin akses akun...'}
            </p>
          </div>
        )}

        {/* First-time / Signed-out Login View */}
        {authReady && !user && (
          <div className="space-y-5">
            <div className="space-y-2 text-xs text-neutral-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#E5A93C] shrink-0 mt-0.5" />
                <span>Masuk sekali dengan akun Google Anda—sesi akan tersimpan otomatis di browser.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                <span>Proyek cerita, preset watermark, dan akses AI terlindungi per akun terdaftar.</span>
              </div>
            </div>

            {errorBanner && (
              <div className="rounded-lg border border-red-500/30 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-300">
                {errorBanner}
              </div>
            )}

            {/* Official Google Sign-In Button */}
            <button
              type="button"
              onClick={handleSignInClick}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white text-[#1F1F1F] hover:bg-neutral-100 disabled:opacity-60 rounded-lg font-medium text-sm transition-colors shadow-sm cursor-pointer"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-neutral-700" />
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
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
          </div>
        )}

        {/* Signed-in but Not in Owner Allowlist */}
        {authReady && user && !checkingAccess && !accessStatus?.authorized && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <Lock className="w-4 h-4 text-[#E5A93C] shrink-0" />
                <span>Menunggu Izin Pemilik</span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                Akun <span className="font-mono text-white">{user.email}</span> sudah masuk, namun belum terdaftar pada daftar izin akses aplikasi ini. Hubungi pemilik aplikasi untuk mengaktifkan akun Anda.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onRefreshAccess}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Periksa Ulang Izin</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-white/15 text-neutral-200 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Ganti Akun</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
