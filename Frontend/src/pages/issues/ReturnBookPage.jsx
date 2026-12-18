import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CornerDownLeft,
  Loader2,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import { BarcodeScannerModal } from '../../components/BarcodeScannerModal';
import { NotificationBanner } from '../../components/NotificationBanner';
import { Pagination } from '../../components/Pagination';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { lookupBookByBarcode } from '../../services/bookService';
import { fetchIssueById, fetchIssues, returnBook } from '../../services/issueService';
import { formatCurrency, formatDate } from '../../utils/formatters';

const DAILY_FINE_RATE = 5;

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function calculateOverdueDays(dueDateIso, returnDateIso) {
  if (!dueDateIso || !returnDateIso) {
    return 0;
  }
  const due = new Date(`${dueDateIso}T00:00:00`);
  const returned = new Date(`${returnDateIso}T00:00:00`);
  const diffMs = returned.getTime() - due.getTime();
  return Math.max(Math.floor(diffMs / (1000 * 60 * 60 * 24)), 0);
}

/**
 * Book return workflow listing active loans with overdue filtering, barcode scanning
 * for fast return lookup, and live ₹5/day overdue fine calculation preview.
 */
export function ReturnBookPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialIssueIdParam = searchParams.get('issueId');

  const [issues, setIssues] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [notification, setNotification] = useState(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Active return modal state
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [actualReturnDate, setActualReturnDate] = useState(getTodayIso);
  const [returnNotes, setReturnNotes] = useState('');
  const [modalError, setModalError] = useState('');
  const [isReturning, setIsReturning] = useState(false);

  // If navigated with ?issueId=..., preload that issue into the return modal
  useEffect(() => {
    if (!initialIssueIdParam) {
      return;
    }
    let isCancelled = false;

    async function loadPreselectedIssue() {
      try {
        const issue = await fetchIssueById(initialIssueIdParam);
        if (!isCancelled && issue.status === 'issued') {
          setSelectedIssue(issue);
          setActualReturnDate(getTodayIso());
          setReturnNotes(issue.notes || '');
          setModalError('');
        }
      } catch {
        // Ignore invalid preselected query parameter
      }
    }

    loadPreselectedIssue();
    return () => {
      isCancelled = true;
    };
  }, [initialIssueIdParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let isCancelled = false;

    async function loadActiveIssues() {
      try {
        const data = await fetchIssues({
          search: debouncedSearch || undefined,
          status: 'issued',
          overdue_only: overdueOnly,
          page,
          page_size: pageSize,
        });
        if (!isCancelled) {
          setIssues(data.items);
          setTotal(data.total);
          setTotalPages(data.total_pages);
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load currently issued books.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadActiveIssues();
    return () => {
      isCancelled = true;
    };
  }, [debouncedSearch, overdueOnly, page, reloadTick]);

  const previewOverdueDays = useMemo(() => {
    if (!selectedIssue) {
      return 0;
    }
    return calculateOverdueDays(selectedIssue.return_due_date, actualReturnDate);
  }, [selectedIssue, actualReturnDate]);

  const previewFineAmount = previewOverdueDays * DAILY_FINE_RATE;

  const openReturnModal = (issue) => {
    setSelectedIssue(issue);
    setActualReturnDate(getTodayIso());
    setReturnNotes(issue.notes || '');
    setModalError('');
  };

  const closeReturnModal = () => {
    setSelectedIssue(null);
    setModalError('');
    if (searchParams.has('issueId')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleReturnBarcodeDetected = async (scannedCode) => {
    setIsScannerOpen(false);
    try {
      const matchedBook = await lookupBookByBarcode(scannedCode);
      const searchCode = matchedBook.barcode || matchedBook.isbn;
      const activeRes = await fetchIssues({
        search: searchCode,
        status: 'issued',
        page: 1,
        page_size: 10,
      });

      if (activeRes.items.length === 0) {
        setNotification({
          type: 'error',
          message: `Book "${matchedBook.title}" has no active issued loans to return.`,
        });
        return;
      }

      if (activeRes.items.length === 1) {
        openReturnModal(activeRes.items[0]);
        return;
      }

      setIsLoading(true);
      setSearchInput(searchCode);
      setNotification({
        type: 'success',
        message: `Found ${activeRes.items.length} active loans for "${matchedBook.title}". Select the member below.`,
      });
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || `No book found for barcode '${scannedCode}'.`,
      });
    }
  };

  const handleConfirmReturn = async (event) => {
    event.preventDefault();
    if (!selectedIssue) {
      return;
    }

    if (!actualReturnDate) {
      setModalError('Please enter the actual return date.');
      return;
    }
    if (actualReturnDate < selectedIssue.issue_date) {
      setModalError(
        `Actual return date cannot be earlier than the issue date (${formatDate(selectedIssue.issue_date)}).`
      );
      return;
    }

    setIsReturning(true);
    setModalError('');
    try {
      const updated = await returnBook(selectedIssue.issue_id, {
        actual_return_date: actualReturnDate,
        notes: returnNotes.trim() || null,
      });

      const fineNote =
        Number(updated.fine_amount) > 0
          ? ` Overdue fine assessed: ${formatCurrency(updated.fine_amount)}.`
          : ' Returned on time with ₹0.00 fine.';

      setNotification({
        type: 'success',
        message: `Returned "${updated.book_title}" from ${updated.member_name}.${fineNote}`,
      });
      closeReturnModal();
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setModalError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Invalid return data.'
          : detail || 'Unable to process book return.'
      );
    } finally {
      setIsReturning(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Return Books">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#1F2937]">Process Book Returns</h2>
            <p className="text-sm text-[#6B7280] mt-0.5">
              Record book returns and calculate overdue fines automatically (₹5.00 per overdue day).
            </p>
          </div>

          <Link
            to="/issues"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-sm font-medium text-[#1F2937] shrink-0"
          >
            <span>View Full Ledger</span>
          </Link>
        </div>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {/* Search & Overdue Toggle */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setIsLoading(true);
                  setSearchInput(e.target.value);
                }}
                placeholder="Search by member name, book title, barcode, or issue ID..."
                className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#1F2937] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    setSearchInput('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F7F2] hover:bg-[#D1FAE5]/40 text-xs font-semibold text-[#047857] shrink-0 cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4" />
              <span className="hidden sm:inline">Scan Barcode</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#1F2937] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setIsLoading(true);
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
              className="w-4 h-4 rounded border-[#E5E7EB] accent-[#047857]"
            />
            <span>Overdue books only</span>
          </label>
        </div>

        {/* Active Issued Books Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading currently issued books...</p>
            </div>
          ) : issues.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-[#1F2937]">
                No pending returns found
              </h3>
              <p className="text-sm text-[#6B7280] mt-1">
                {overdueOnly
                  ? 'No currently issued books are overdue.'
                  : 'All issued books have been returned or none match your search.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                      <th className="py-3.5 px-4">Issue ID</th>
                      <th className="py-3.5 px-4">Book</th>
                      <th className="py-3.5 px-4">Member</th>
                      <th className="py-3.5 px-4">Issued On</th>
                      <th className="py-3.5 px-4">Due Date</th>
                      <th className="py-3.5 px-4">Accrued Fine</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {issues.map((issue) => (
                      <tr key={issue.issue_id} className="hover:bg-[#F8F7F2]/60">
                        <td className="py-3.5 px-4 font-medium text-[#6B7280]">
                          #{issue.issue_id}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-semibold text-[#1F2937] truncate">
                            {issue.book_title}
                          </p>
                          <p className="text-xs font-mono text-[#6B7280]">{issue.book_isbn}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#1F2937]">{issue.member_name}</p>
                          <p className="text-xs text-[#6B7280]">{issue.member_email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-[#6B7280]">
                          {formatDate(issue.issue_date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-[#1F2937] font-medium">
                            {formatDate(issue.return_due_date)}
                          </span>
                          {issue.is_overdue && (
                            <span className="block text-xs font-medium text-[#DC2626]">
                              {issue.overdue_days} day(s) overdue
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-3.5 px-4 font-semibold ${
                            issue.is_overdue ? 'text-[#DC2626]' : 'text-[#047857]'
                          }`}
                        >
                          {formatCurrency(issue.fine_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openReturnModal(issue)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CornerDownLeft className="w-3.5 h-3.5" />
                            <span>Process Return</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                pageSize={pageSize}
                total={total}
                totalPages={totalPages}
                onPageChange={(nextPage) => {
                  setIsLoading(true);
                  setPage(nextPage);
                }}
              />
            </>
          )}
        </div>
      </div>

      {/* Return Book Modal */}
      {selectedIssue && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
        >
          <div className="w-full max-w-lg bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden animate-modal-enter">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 id="return-modal-title" className="text-base font-semibold text-[#1F2937]">
                  Return Book — Issue #{selectedIssue.issue_id}
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">{selectedIssue.book_title}</p>
              </div>
              <button
                type="button"
                onClick={closeReturnModal}
                disabled={isReturning}
                aria-label="Close return dialog"
                className="p-1 rounded text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReturn} className="p-6 space-y-4">
              {modalError && (
                <NotificationBanner
                  type="error"
                  message={modalError}
                  onDismiss={() => setModalError('')}
                />
              )}

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] text-xs">
                <div>
                  <span className="text-[#6B7280] block">Member</span>
                  <span className="font-semibold text-[#1F2937]">{selectedIssue.member_name}</span>
                </div>
                <div>
                  <span className="text-[#6B7280] block">Due Date</span>
                  <span className="font-semibold text-[#1F2937]">
                    {formatDate(selectedIssue.return_due_date)}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="actual_return_date"
                  className="block text-sm font-medium text-[#1F2937] mb-1.5"
                >
                  Actual Return Date <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="actual_return_date"
                  type="date"
                  min={selectedIssue.issue_date}
                  value={actualReturnDate}
                  onChange={(e) => setActualReturnDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>

              <div
                className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
                  previewOverdueDays > 0
                    ? 'bg-amber-50 border-amber-200 text-[#D97706]'
                    : 'bg-[#D1FAE5] border-[#6EE7B7] text-[#064E3B]'
                }`}
              >
                {previewOverdueDays > 0 ? (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="font-semibold">
                    Calculated Fine: {formatCurrency(previewFineAmount)}
                  </p>
                  <p className="text-xs mt-0.5">
                    {previewOverdueDays > 0
                      ? `${previewOverdueDays} overdue day(s) × ₹5.00/day`
                      : 'Returned on or before the due date — no overdue fine.'}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="return_notes"
                  className="block text-sm font-medium text-[#1F2937] mb-1.5"
                >
                  Return Notes (Optional)
                </label>
                <input
                  id="return_notes"
                  type="text"
                  maxLength={255}
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  placeholder="Condition or return remarks..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeReturnModal}
                  disabled={isReturning}
                  className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#1F2937] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isReturning}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {isReturning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>Confirm Return</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        title="Scan Book to Return"
        onDetected={handleReturnBarcodeDetected}
        onClose={() => setIsScannerOpen(false)}
      />
    </DashboardLayout>
  );
}
