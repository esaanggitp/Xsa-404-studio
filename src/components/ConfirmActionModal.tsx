import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfirmDialogState } from '../types/studio';
import { useAppPreferences } from '../contexts/AppPreferencesContext';

interface ConfirmActionModalProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({ dialog, onClose }) => {
  const { t } = useAppPreferences();
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!dialog || !dialog.open) return null;

  const handleConfirm = async () => {
    setBusy(true);
    setErrMsg(null);
    try {
      await dialog.onConfirm();
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.modal.operationFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/10 rounded-xl p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-[#E5A93C] shrink-0" />
            <h2 id="confirm-modal-title" className="text-lg font-semibold text-neutral-900 dark:text-white">
              {dialog.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t.modal.closeAria}
            className="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white p-1 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
          {dialog.description}
        </p>

        {dialog.details.length > 0 && (
          <ul className="space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/8 rounded-lg p-3">
            {dialog.details.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        )}

        {errMsg && (
          <p className="text-xs text-red-700 bg-red-50 border-red-200 dark:text-red-400 dark:bg-red-950/40 border dark:border-red-500/30 rounded-lg p-2.5">
            {errMsg}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium text-neutral-700 hover:text-neutral-950 border-neutral-300 dark:text-neutral-300 dark:hover:text-white border dark:border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium bg-[#E5A93C] text-[#0B0E14] hover:bg-[#F0B84E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {busy ? t.common.processing : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
