import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Lock, Plus, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessStatusInfo, AllowedUserEntry } from '../types/studio';
import {
  fetchAllowedUsers,
  isValidEmailAddress,
  removeAllowedUser,
  upsertAllowedUser,
} from '../lib/firebase';

interface AccessControlPanelProps {
  user: User | null;
  accessStatus: AccessStatusInfo | null;
  onRefreshAccess: () => Promise<void>;
}

export const AccessControlPanel: React.FC<AccessControlPanelProps> = ({
  user,
  accessStatus,
  onRefreshAccess,
}) => {
  const [entries, setEntries] = useState<AllowedUserEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isOwner = Boolean(accessStatus?.isOwner);

  const loadAllowlist = async () => {
    if (!user || !isOwner) return;
    setLoadingList(true);
    try {
      const list = await fetchAllowedUsers();
      setEntries(list);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memuat daftar izin pengguna.',
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (user && isOwner) {
      loadAllowlist();
    } else {
      setEntries([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, isOwner]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setFeedback(null);

    const normalized = emailInput.trim().toLowerCase();
    if (!isValidEmailAddress(normalized)) {
      setFeedback({ type: 'err', text: 'Masukkan alamat email Google yang valid (contoh: nama@gmail.com).' });
      return;
    }

    setSaving(true);
    try {
      await upsertAllowedUser(user.uid, normalized, noteInput || 'Pengguna Terdaftar', true);
      setEmailInput('');
      setNoteInput('');
      setFeedback({ type: 'ok', text: `Email ${normalized} berhasil ditambahkan ke daftar izin AI.` });
      await loadAllowlist();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambahkan email ke daftar izin.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (entry: AllowedUserEntry) => {
    if (!user || !isOwner) return;
    setFeedback(null);
    try {
      await upsertAllowedUser(user.uid, entry.email, entry.note, !entry.active);
      setEntries((prev) =>
        prev.map((item) =>
          item.email === entry.email ? { ...item, active: !entry.active } : item,
        ),
      );
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah status akses.',
      });
    }
  };

  const handleRemove = async (email: string) => {
    if (!user || !isOwner) return;
    setFeedback(null);
    try {
      await removeAllowedUser(email);
      setEntries((prev) => prev.filter((item) => item.email !== email));
      setFeedback({ type: 'ok', text: `Akses untuk ${email} telah dicabut.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus email dari daftar izin.',
      });
    }
  };

  if (!user) return null;

  return (
    <section className="bg-[#141821] border border-white/8 rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
        <div className="flex items-center gap-2.5">
          {isOwner ? (
            <ShieldCheck className="w-5 h-5 text-[#E5A93C]" />
          ) : (
            <Lock className="w-5 h-5 text-neutral-400" />
          )}
          <div>
            <h3 className="text-base font-semibold text-white">
              Kontrol Akses AI & Perlindungan Kuota
            </h3>
            <p className="text-xs text-neutral-400">
              {isOwner
                ? 'Hanya email Google yang Anda izinkan di bawah ini yang dapat memakai Gemini AI.'
                : 'Status izin penggunaan fitur Gemini AI pada akun Google Anda.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshAccess}
          className="px-3 py-1.5 text-xs border border-white/15 rounded-lg text-neutral-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          Periksa Ulang Status
        </button>
      </div>

      {/* Caller status */}
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs ${
          accessStatus?.authorized
            ? 'bg-emerald-950/30 border-emerald-500/25 text-emerald-300'
            : 'bg-amber-950/30 border-amber-500/25 text-amber-300'
        }`}
      >
        {accessStatus?.authorized ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        ) : (
          <UserX className="w-4 h-4 shrink-0" />
        )}
        <span>
          {accessStatus?.isOwner
            ? `Masuk sebagai Pemilik Studio (${user.email}). Akses penuh & batas 300 permintaan AI/jam.`
            : accessStatus?.authorized
              ? `Akun Anda (${user.email}) terdaftar dalam daftar izin pemilik (batas 60 permintaan AI/jam).`
              : accessStatus?.reason ||
                `Akun ${user.email} belum terdaftar dalam daftar izin pemilik aplikasi.`}
        </span>
      </div>

      {/* Owner-only allowlist editor */}
      {isOwner && (
        <div className="space-y-4 pt-1">
          {feedback && (
            <div
              className={`rounded-lg px-3.5 py-2.5 text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-950/35 border-red-500/30 text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Email Google pengguna (misal: teman@gmail.com)"
              className="md:col-span-5 px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <input
              type="text"
              value={noteInput}
              maxLength={100}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Catatan peran (opsional, misal: Editor Tim)"
              className="md:col-span-4 px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <button
              type="submit"
              disabled={saving || !emailInput.trim()}
              className="md:col-span-3 flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Izinkan Email</span>
            </button>
          </form>

          <div className="border border-white/8 rounded-lg bg-[#0B0E14] divide-y divide-white/8">
            <div className="px-3.5 py-2 flex items-center justify-between text-[11px] text-neutral-400">
              <span>Daftar Email yang Diizinkan ({entries.length})</span>
              <span>Rate limit non-pemilik: 60 req/jam</span>
            </div>

            {loadingList ? (
              <div className="p-4 text-xs text-neutral-400 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Memuat daftar izin...</span>
              </div>
            ) : entries.length === 0 ? (
              <div className="p-4 text-xs text-neutral-500">
                Belum ada email tambahan. Saat ini hanya akun Anda sendiri yang dapat menggunakan Gemini AI.
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.email}
                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-neutral-100 font-medium truncate">{entry.email}</p>
                    {entry.note && (
                      <p className="text-[11px] text-neutral-500 truncate">{entry.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(entry)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                        entry.active
                          ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50'
                          : 'border-white/10 bg-white/5 text-neutral-400 hover:text-white'
                      }`}
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{entry.active ? 'Aktif' : 'Dijeda'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(entry.email)}
                      className="p-1.5 text-neutral-400 hover:text-red-400 rounded-md transition-colors cursor-pointer"
                      aria-label={`Hapus izin ${entry.email}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
};
