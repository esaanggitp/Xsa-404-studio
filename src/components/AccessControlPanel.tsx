import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessStatusInfo, AllowedUserEntry, GeminiQuotaStatus } from '../types/studio';
import {
  clampRateLimitPerHour,
  DEFAULT_ALLOWED_USER_RATE_LIMIT,
  fetchAllowedUsers,
  isValidEmailAddress,
  removeAllowedUser,
  upsertAllowedUser,
} from '../lib/firebase';
import { GeminiQuotaMonitor } from './GeminiQuotaMonitor';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

interface AccessControlPanelProps {
  user: User | null;
  accessStatus: AccessStatusInfo | null;
  quotaStatus: GeminiQuotaStatus | null;
  loadingQuota?: boolean;
  onRefreshAccess: () => Promise<void>;
  onRefreshQuota: () => Promise<void>;
}

export const AccessControlPanel: React.FC<AccessControlPanelProps> = ({
  user,
  accessStatus,
  quotaStatus,
  loadingQuota = false,
  onRefreshAccess,
  onRefreshQuota,
}) => {
  const { t } = useAppPreferences();
  const [entries, setEntries] = useState<AllowedUserEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [rateLimitInput, setRateLimitInput] = useState<number>(DEFAULT_ALLOWED_USER_RATE_LIMIT);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editRateLimit, setEditRateLimit] = useState<number>(DEFAULT_ALLOWED_USER_RATE_LIMIT);
  const [savingEdit, setSavingEdit] = useState(false);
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

    const safeLimit = clampRateLimitPerHour(rateLimitInput);
    setSaving(true);
    try {
      await upsertAllowedUser(
        user.uid,
        normalized,
        noteInput || t.access.messages.defaultNote,
        true,
        safeLimit,
      );
      setEmailInput('');
      setNoteInput('');
      setRateLimitInput(DEFAULT_ALLOWED_USER_RATE_LIMIT);
      setFeedback({
        type: 'ok',
        text: formatMsg(t.access.messages.addedOk, { email: normalized, limit: safeLimit }),
      });
      await Promise.all([loadAllowlist(), onRefreshQuota()]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.access.messages.addErr,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (entry: AllowedUserEntry) => {
    setFeedback(null);
    setEditingEmail(entry.email);
    setEditNote(entry.note || '');
    setEditRateLimit(clampRateLimitPerHour(entry.rateLimitPerHour));
  };

  const handleSaveEdit = async (entry: AllowedUserEntry) => {
    if (!user || !isOwner) return;
    setFeedback(null);
    const safeLimit = clampRateLimitPerHour(editRateLimit);
    const cleanNote = editNote.trim().slice(0, 100);
    setSavingEdit(true);
    try {
      await upsertAllowedUser(user.uid, entry.email, cleanNote, entry.active, safeLimit);
      setEntries((prev) =>
        prev.map((item) =>
          item.email === entry.email
            ? { ...item, note: cleanNote, rateLimitPerHour: safeLimit }
            : item,
        ),
      );
      setEditingEmail(null);
      setFeedback({
        type: 'ok',
        text: formatMsg(t.access.messages.updatedOk, { email: entry.email, limit: safeLimit }),
      });
      await onRefreshQuota();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.access.messages.updateErr,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (entry: AllowedUserEntry) => {
    if (!user || !isOwner) return;
    setFeedback(null);
    const safeLimit = clampRateLimitPerHour(entry.rateLimitPerHour);
    try {
      await upsertAllowedUser(user.uid, entry.email, entry.note, !entry.active, safeLimit);
      setEntries((prev) =>
        prev.map((item) =>
          item.email === entry.email
            ? { ...item, active: !entry.active, rateLimitPerHour: safeLimit }
            : item,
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
      if (editingEmail === email) setEditingEmail(null);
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

  const myLimit = accessStatus?.rateLimitPerHour ?? quotaStatus?.user.limit ?? (isOwner ? 300 : DEFAULT_ALLOWED_USER_RATE_LIMIT);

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
          onClick={async () => {
            await Promise.all([onRefreshAccess(), onRefreshQuota()]);
          }}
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
            ? formatMsg(t.access.ownerStatus, { email: user.email || '', limit: myLimit })
            : accessStatus?.authorized
              ? formatMsg(t.access.authorizedStatus, { email: user.email || '', limit: myLimit })
              : accessStatus?.reason ||
                formatMsg(t.access.unauthorizedStatus, { email: user.email || '' })}
        </span>
      </div>

      {/* Live Gemini Quota & Rate-Limit Monitor */}
      <GeminiQuotaMonitor
        quota={quotaStatus}
        loading={loadingQuota}
        onRefresh={onRefreshQuota}
      />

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
              className="md:col-span-4 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <input
              type="text"
              value={noteInput}
              maxLength={100}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t.access.notePlaceholder}
              className="md:col-span-3 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <div className="md:col-span-2 flex items-center bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg px-2.5 focus-within:border-[#E5A93C]">
              <input
                type="number"
                min={5}
                max={1000}
                step={5}
                value={rateLimitInput}
                onChange={(e) => setRateLimitInput(Number(e.target.value) || 0)}
                aria-label={t.access.rateLimitLabel}
                title={t.access.rateLimitPlaceholder}
                className="w-full py-2 text-xs font-mono tabular-nums bg-transparent text-neutral-900 dark:text-white focus:outline-none"
              />
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0 pl-1">
                /jam
              </span>
            </div>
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
            <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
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
              entries.map((entry) => {
                const entryLimit = clampRateLimitPerHour(entry.rateLimitPerHour);
                const liveUsage = quotaStatus?.perEmailUsage?.[entry.email];
                const isEditing = editingEmail === entry.email;

                return (
                  <div key={entry.email} className="px-3.5 py-2.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-neutral-900 dark:text-neutral-100 font-medium truncate">
                            {entry.email}
                          </p>
                          <span className="px-2 py-0.5 rounded bg-neutral-200/80 dark:bg-white/8 text-[11px] font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                            {liveUsage
                              ? formatMsg(t.access.usageBadge, {
                                  used: liveUsage.used,
                                  limit: entryLimit,
                                })
                              : formatMsg(t.access.limitBadge, { limit: entryLimit })}
                          </span>
                        </div>
                        {entry.note && !isEditing && (
                          <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingEmail(null) : handleStartEdit(entry)
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-white/10 dark:bg-white/5 dark:text-neutral-300 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{t.access.editBtn}</span>
                        </button>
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

                    {isEditing && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 pl-1">
                        <input
                          type="text"
                          value={editNote}
                          maxLength={100}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder={t.access.notePlaceholder}
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#141821] border border-neutral-300 dark:border-white/15 rounded-md text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
                        />
                        <div className="flex items-center gap-1.5 bg-white dark:bg-[#141821] border border-neutral-300 dark:border-white/15 rounded-md px-2.5 focus-within:border-[#E5A93C]">
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {t.access.rateLimitLabel}:
                          </span>
                          <input
                            type="number"
                            min={5}
                            max={1000}
                            step={5}
                            value={editRateLimit}
                            onChange={(e) => setEditRateLimit(Number(e.target.value) || 0)}
                            className="w-20 py-1.5 text-xs font-mono tabular-nums bg-transparent text-neutral-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => handleSaveEdit(entry)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-md hover:bg-[#F0B84E] disabled:opacity-50 cursor-pointer"
                        >
                          {savingEdit ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          <span>{t.access.saveEditBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEmail(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-neutral-300 dark:border-white/15 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>{t.common.cancel}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
};
