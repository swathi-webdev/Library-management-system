import { AlertTriangle, Loader2, X } from 'lucide-react';

/**
 * Reusable modal confirmation dialog shown before destructive actions such as deleting records.
 */
export function ConfirmDialog({
  isOpen,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isProcessing = false,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) {
    return null;
  }

  const confirmButtonClasses =
    variant === 'danger'
      ? 'bg-[#DC2626] hover:bg-red-700 text-white'
      : 'bg-[#047857] hover:bg-[#064E3B] text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden animate-modal-enter">
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg ${
                variant === 'danger'
                  ? 'bg-red-50 text-[#DC2626]'
                  : 'bg-[#D1FAE5] text-[#047857]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#1F2937]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            aria-label="Close dialog"
            className="p-1 rounded text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-2 text-sm text-[#6B7280] leading-relaxed">{message}</div>

        <div className="px-6 py-4 bg-[#F8F7F2] border-t border-[#E5E7EB] flex items-center justify-end gap-3 mt-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#1F2937] hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-60 transition-colors cursor-pointer ${confirmButtonClasses}`}
          >
            {isProcessing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
