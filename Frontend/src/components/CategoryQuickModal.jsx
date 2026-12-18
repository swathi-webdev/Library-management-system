import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { createMasterCategory } from '../services/masterService';
import { NotificationBanner } from './NotificationBanner';

/**
 * Compact modal for adding a new Book Category Master directly from BookForm.
 */
export function CategoryQuickModal({ onSaved, onClose }) {
  const [name, setName] = useState('');
  const [shelfPrefix, setShelfPrefix] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Category name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const saved = await createMasterCategory({
        name: trimmedName,
        shelf_prefix: shelfPrefix.trim() || null,
        description: description.trim() || null,
        is_active: true,
      });
      onSaved(saved);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setErrorMsg(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify the entered fields.'
          : detail || 'Unable to save book category.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E7EB] shadow-xl overflow-hidden animate-modal-enter">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8F7F2]/60">
          <h3 className="text-base font-bold text-[#111827]">Add Book Category</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#374151] hover:text-[#111827] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <NotificationBanner
              type="error"
              message={errorMsg}
              onDismiss={() => setErrorMsg('')}
            />
          )}

          <div>
            <label
              htmlFor="quick_cat_name"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Category Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="quick_cat_name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Artificial Intelligence, Commerce, Fiction..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              autoFocus
            />
          </div>

          <div>
            <label
              htmlFor="quick_cat_prefix"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Shelf Prefix
            </label>
            <input
              id="quick_cat_prefix"
              type="text"
              value={shelfPrefix}
              onChange={(e) => setShelfPrefix(e.target.value)}
              placeholder="e.g., AI, CS, COM"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono uppercase focus:outline-none focus:border-[#047857]"
            />
          </div>

          <div>
            <label
              htmlFor="quick_cat_desc"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Description
            </label>
            <input
              id="quick_cat_desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857]"
            />
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F8F7F2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Category</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
