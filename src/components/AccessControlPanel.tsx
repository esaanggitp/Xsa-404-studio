import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessStatusInfo, AllowedUserEntry } from '../types/studio';
import {
  fetchAllowedUsers,
  isValidEmailAddress,
  removeAllowedUser,
  upsertAllowedUser,
} from '../lib/firebase';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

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
  const { t } = useAppPreferences();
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
        text: err instanceof Error ? err.message : t.access.messages.loadErr,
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
      setFeedback({ type: 'err', text: t.access.messages.invalidEmail });
      return;
    }

    setSaving(true);
    try {
      await upsertAllowedUser(
        user.uid,
        normalized,
        noteInput || t.access.messages.defaultNote,
        true,
      );
      setEmailInput('');
      setNoteInput('');
      setFeedback({
        type: 'ok',
        text: formatMsg(t.access.messages.addedOk, { email: normalized }),
      });
      await loadAllowlist();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.access.messages.addErr,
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
        text: err instanceof Error ? err.message : t.access.messages.toggleErr,
      });
    }
  };

  const handleRemove = async (email: string) => {
    if (!user || !isOwner) return;
    setFeedback(null);
    try {
      await removeAllowedUser(email);
      setEntries((prev) => prev.filter((item) => item.email !== email));
      setFeedback({
        type: 'ok',
        text: formatMsg(t.access.messages.removedOk, { email }),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.access.messages.removeErr,
      });
    }
  };

  if (!user) return null;

  return (
    <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-4 shadow-xs dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-3">
        <div className="flex items-center gap-2.5">
          {isOwner ? (
            <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-[#E5A93C]" />
          ) : (
            <Lock className="w-5 h-5 text-neutral-500 dark:text-neutral-400" />
          )}
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
              {t.access.title}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {isOwner ? t.access.ownerSubtitle : t.access.memberSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshAccess}
          className="px-3 py-1.5 text-xs border border-neutral-300 text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:border-white/15 rounded-lg dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          {t.access.recheck}
        </button>
      </div>

      {/* Caller status */}
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs ${
          accessStatus?.authorized
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-500/25 dark:text-emerald-300'
            : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-500/25 dark:text-amber-300'
        }`}
      >
        {accessStatus?.authorized ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        ) : (
          <UserX className="w-4 h-4 shrink-0" />
        )}
        <span>
          {accessStatus?.isOwner
            ? formatMsg(t.access.ownerStatus, { email: user.email || '' })
            : accessStatus?.authorized
              ? formatMsg(t.access.authorizedStatus, { email: user.email || '' })
              : accessStatus?.reason ||
                formatMsg(t.access.unauthorizedStatus, { email: user.email || '' })}
        </span>
      </div>

      {/* Owner-only allowlist editor */}
      {isOwner && (
        <div className="space-y-4 pt-1">
          {feedback && (
            <div
              className={`rounded-lg px-3.5 py-2.5 text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/35 dark:border-emerald-500/30 dark:text-emerald-300'
                  : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/35 dark:border-red-500/30 dark:text-red-300'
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
              placeholder={t.access.emailPlaceholder}
              className="md:col-span-5 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <input
              type="text"
              value={noteInput}
              maxLength={100}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t.access.notePlaceholder}
              className="md:col-span-4 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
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
              <span>{t.access.allowEmailBtn}</span>
            </button>
          </form>

          <div className="border border-neutral-200 dark:border-white/8 rounded-lg bg-neutral-50 dark:bg-[#0B0E14] divide-y divide-neutral-200 dark:divide-white/8">
            <div className="px-3.5 py-2 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>{formatMsg(t.access.listHeader, { count: entries.length })}</span>
              <span>{t.access.rateLimitHint}</span>
            </div>

            {loadingList ? (
              <div className="p-4 text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.access.loadingList}</span>
              </div>
            ) : entries.length === 0 ? (
              <div className="p-4 text-xs text-neutral-500">{t.access.emptyList}</div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.email}
                  className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-neutral-900 dark:text-neutral-100 font-medium truncate">
                      {entry.email}
                    </p>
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
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
                          : 'border-neutral-300 bg-neutral-100 text-neutral-600 hover:text-neutral-900 dark:border-white/10 dark:bg-white/5 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{entry.active ? t.access.statusActive : t.access.statusPaused}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(entry.email)}
                      className="p-1.5 text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 rounded-md transition-colors cursor-pointer"
                      aria-label={`${t.access.removeAria} ${entry.email}`}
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
