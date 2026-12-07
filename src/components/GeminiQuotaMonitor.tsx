import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, Shield } from 'lucide-react';
import { GeminiQuotaStatus } from '../types/studio';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

interface GeminiQuotaMonitorProps {
  quota: GeminiQuotaStatus | null;
  loading?: boolean;
  compact?: boolean;
  onRefresh: () => void;
  onManageAccess?: () => void;
}

function formatResetDuration(sec: number): string {
  if (!sec || sec <= 0) return '0s';
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins <= 0) return `${remSec}s`;
  return `${mins}m ${String(remSec).padStart(2, '0')}s`;
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return String(tokens);
}

export const GeminiQuotaMonitor: React.FC<GeminiQuotaMonitorProps> = ({
  quota,
  loading = false,
  compact = false,
  onRefresh,
  onManageAccess,
}) => {
  const { t } = useAppPreferences();
  if (!quota) return null;

  const { user, upstream, global } = quota;
  const remainingPct =
    user.limit > 0 ? Math.min(100, Math.max(0, Math.round((user.remaining / user.limit) * 100))) : 0;

  const barColor =
    remainingPct <= 15
      ? 'bg-red-500'
      : remainingPct <= 35
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const isThrottled = upstream.health === 'throttled';
  const isHighDemand = upstream.health === 'high_demand';
  const hasUpstreamWarning = isThrottled || isHighDemand;
  const healthLabel = isThrottled
    ? formatMsg(t.quota.healthThrottled, { sec: upstream.cooldownRemainingSec })
    : isHighDemand
      ? formatMsg(t.quota.healthHighDemand, { sec: upstream.cooldownRemainingSec })
      : t.quota.healthHealthy;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] text-xs shadow-xs dark:shadow-none">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-600 dark:text-[#E5A93C] shrink-0" />
            <span className="font-medium text-neutral-800 dark:text-neutral-200">
              {t.quota.remainingLabel}:
            </span>
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {formatMsg(t.quota.remainingCount, {
                remaining: user.remaining,
                limit: user.limit,
              })}
            </span>
          </div>

          <div className="w-24 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden shrink-0">
            <div
              className={`h-full transition-all duration-300 ${barColor}`}
              style={{ width: `${remainingPct}%` }}
            />
          </div>

          <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            {user.resetInSec > 0
              ? formatMsg(t.quota.resetIn, { time: formatResetDuration(user.resetInSec) })
              : t.quota.resetReady}
          </span>

          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
              hasUpstreamWarning
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {hasUpstreamWarning ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{healthLabel}</span>
          </span>

          {global && (
            <span className="hidden xl:inline text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 border-l border-neutral-200 dark:border-white/10 pl-3">
              RPM {global.rpmLastMinute} · {t.quota.todayReqLabel}: {global.dayRequests.total} ·{' '}
              {formatCompactTokens(global.dayTokens.total)} tok
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title={t.quota.refreshBtn}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-neutral-300 text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:border-white/15 rounded-lg dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t.quota.refreshBtn}</span>
          </button>

          {onManageAccess && (
            <button
              type="button"
              onClick={onManageAccess}
              className="inline-flex items-center gap-1.5 px-3 py-1 border border-neutral-300 text-neutral-800 hover:bg-neutral-100 dark:border-white/15 rounded-lg dark:text-neutral-200 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <Shield className="w-3 h-3 text-amber-600 dark:text-[#E5A93C]" />
              <span>{t.quota.manageLimitsBtn}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-neutral-200 dark:border-white/8 bg-neutral-50 dark:bg-[#0B0E14] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-amber-600 dark:text-[#E5A93C]" />
          <h4 className="text-xs font-semibold text-neutral-900 dark:text-white">
            {t.quota.title}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
              hasUpstreamWarning
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {hasUpstreamWarning ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>{healthLabel}</span>
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-neutral-300 text-neutral-700 hover:bg-neutral-100 dark:border-white/15 dark:text-neutral-300 dark:hover:bg-white/5 rounded-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.quota.refreshBtn}</span>
          </button>
        </div>
      </div>

      {/* Personal hourly quota progress */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-neutral-600 dark:text-neutral-400">{t.quota.remainingLabel}</span>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="font-semibold text-neutral-900 dark:text-white">
              {formatMsg(t.quota.remainingCount, {
                remaining: user.remaining,
                limit: user.limit,
              })}
            </span>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              ({formatMsg(t.quota.usedCount, { used: user.used })})
            </span>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${barColor}`}
            style={{ width: `${remainingPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {user.resetInSec > 0
              ? formatMsg(t.quota.resetIn, { time: formatResetDuration(user.resetInSec) })
              : t.quota.resetReady}
          </span>
          <span>{remainingPct}%</span>
        </div>
      </div>

      {/* Owner global Gemini API metrics */}
      {global && (
        <div className="pt-2 border-t border-neutral-200 dark:border-white/8 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.rpmLabel}
              </p>
              <p className="text-sm font-semibold font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {global.rpmLastMinute}
              </p>
            </div>
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.rphLabel}
              </p>
              <p className="text-sm font-semibold font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {global.requestsLastHour}
              </p>
            </div>
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.todayReqLabel}
              </p>
              <p className="text-sm font-semibold font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {global.dayRequests.total}
              </p>
            </div>
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.todayTokenLabel}
              </p>
              <p className="text-sm font-semibold font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {formatCompactTokens(global.dayTokens.total)}
              </p>
            </div>
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.errors429Label}
              </p>
              <p
                className={`text-sm font-semibold font-mono tabular-nums mt-0.5 ${
                  global.dayErrors429 > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-neutral-900 dark:text-white'
                }`}
              >
                {global.dayErrors429}
              </p>
            </div>
            <div className="rounded-md border border-neutral-200 dark:border-white/8 bg-white dark:bg-[#141821] px-2.5 py-2">
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                {t.quota.activeUsersLabel}
              </p>
              <p className="text-sm font-semibold font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {global.activeUsersThisHour}
              </p>
            </div>
          </div>
          <p className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            {formatMsg(t.quota.breakdownLabel, {
              story: global.dayRequests.story,
              svg: global.dayRequests.svg,
              rewrite: global.dayRequests.rewrite,
              tts: global.dayRequests.tts,
            })}
          </p>
        </div>
      )}
    </div>
  );
};
