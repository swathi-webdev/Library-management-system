import { AlertCircle, CheckCircle2, X } from 'lucide-react';

/**
 * Reusable dismissible feedback banner for success and error messages.
 */
export function NotificationBanner({ type = 'success', message, onDismiss }) {
  if (!message) {
    return null;
  }

  const isError = type === 'error';
  const containerClasses = isError
    ? 'bg-red-50 border-red-200 text-[#DC2626]'
    : 'bg-[#D1FAE5] border-[#6EE7B7] text-[#064E3B]';

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm animate-dropdown-enter ${containerClasses}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {isError ? (
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
        )}
        <p className="font-medium leading-5 break-words min-w-0">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
