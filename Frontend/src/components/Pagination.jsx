import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable table pagination bar displaying record bounds and Previous/Next controls.
 */
export function Pagination({ page, pageSize, total, totalPages, onPageChange }) {
  if (total === 0) {
    return null;
  }

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-3.5 border-t border-[#E5E7EB] bg-[#F8F7F2]/60 text-sm">
      <p className="text-[#6B7280]">
        Showing <span className="font-medium text-[#1F2937]">{startItem}</span> to{' '}
        <span className="font-medium text-[#1F2937]">{endItem}</span> of{' '}
        <span className="font-medium text-[#1F2937]">{total}</span> records
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#1F2937] hover:bg-[#F8F7F2] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        <span className="text-xs font-medium text-[#6B7280] px-2">
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#1F2937] hover:bg-[#F8F7F2] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
