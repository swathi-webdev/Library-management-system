import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Loader2,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { NotificationBanner } from '../../components/NotificationBanner';
import { Pagination } from '../../components/Pagination';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchFinePayments, fetchFines, recordFinePayment } from '../../services/fineService';
import { formatCurrency, formatDate } from '../../utils/formatters';

function getTodayDateTimeLocal() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

function getFineBadgeClasses(status) {
  if (status === 'paid') {
    return 'bg-[#D1FAE5] text-[#064E3B]';
  }
  if (status === 'partial') {
    return 'bg-amber-50 text-[#D97706]';
  }
  return 'bg-red-50 text-[#DC2626]';
}

/**
 * Fine management page showing summary totals, outstanding/paid fine tabs,
 * append-only payment history, and a modal supporting partial and full payments.
 */
export function FineManagementPage() {
  const [activeTab, setActiveTab] = useState('outstanding'); // 'outstanding' | 'paid' | 'history'
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [fineIssues, setFineIssues] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [summary, setSummary] = useState({
    total_fines_assessed: 0,
    total_collected: 0,
    total_outstanding: 0,
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [notification, setNotification] = useState(null);

  // Payment Modal State
  const [selectedFine, setSelectedFine] = useState(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentDate, setPaymentDate] = useState(getTodayDateTimeLocal);
  const [remarks, setRemarks] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let isCancelled = false;

    async function loadFineData() {
      try {
        if (activeTab === 'history') {
          const [paymentsRes, summaryRes] = await Promise.all([
            fetchFinePayments({
              search: debouncedSearch || undefined,
              page,
              page_size: pageSize,
            }),
            fetchFines({ status: 'all', page: 1, page_size: 1 }),
          ]);
          if (!isCancelled) {
            setPaymentHistory(paymentsRes.items);
            setTotal(paymentsRes.total);
            setTotalPages(paymentsRes.total_pages);
            setSummary(summaryRes.summary);
          }
        } else {
          const data = await fetchFines({
            search: debouncedSearch || undefined,
            status: activeTab,
            page,
            page_size: pageSize,
          });
          if (!isCancelled) {
            setFineIssues(data.items);
            setSummary(data.summary);
            setTotal(data.total);
            setTotalPages(data.total_pages);
          }
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load fine records.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadFineData();
    return () => {
      isCancelled = true;
    };
  }, [activeTab, debouncedSearch, page, reloadTick]);

  const handleTabChange = (nextTab) => {
    setIsLoading(true);
    setActiveTab(nextTab);
    setPage(1);
  };

  const openPaymentModal = (fineItem) => {
    setSelectedFine(fineItem);
    setAmountPaid(Number(fineItem.balance_due).toFixed(2));
    setPaymentMethod('cash');
    setPaymentDate(getTodayDateTimeLocal());
    setRemarks('');
    setModalError('');
  };

  const closePaymentModal = () => {
    setSelectedFine(null);
    setModalError('');
  };

  const handleRecordPayment = async (event) => {
    event.preventDefault();
    if (!selectedFine) {
      return;
    }

    const numericAmount = Number(amountPaid);
    const remainingBalance = Number(selectedFine.balance_due);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setModalError('Payment amount must be greater than ₹0.00.');
      return;
    }
    if (numericAmount > remainingBalance) {
      setModalError(
        `Payment amount cannot exceed the remaining balance (${formatCurrency(remainingBalance)}).`
      );
      return;
    }

    setIsSubmitting(true);
    setModalError('');
    try {
      const payment = await recordFinePayment({
        issue_id: selectedFine.issue_id,
        amount_paid: numericAmount.toFixed(2),
        payment_method: paymentMethod,
        payment_date: paymentDate ? new Date(paymentDate).toISOString() : undefined,
        remarks: remarks.trim() || null,
      });

      setNotification({
        type: 'success',
        message: `Recorded ${formatCurrency(payment.amount_paid)} (${payment.payment_status}) from ${payment.member_name} for Issue #${payment.issue_id}.`,
      });
      closePaymentModal();
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setModalError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Invalid payment entry.'
          : detail || 'Unable to record fine payment.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const parsedAmount = Number(amountPaid || 0);
  const currentBalance = selectedFine ? Number(selectedFine.balance_due) : 0;
  const isPartialPreview = parsedAmount > 0 && parsedAmount < currentBalance;

  return (
    <DashboardLayout pageTitle="Fine Management">
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">Fines &amp; Payment Ledger</h2>
          <p className="text-sm text-[#374151] mt-0.5">
            Track overdue fines, record full or partial payments, and audit complete payment history.
          </p>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#374151]">
                Total Fines Assessed
              </p>
              <p className="text-2xl font-semibold text-[#111827] mt-1">
                {formatCurrency(summary.total_fines_assessed)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F7F2] text-[#047857]">
              <Receipt className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#374151]">
                Total Collected
              </p>
              <p className="text-2xl font-semibold text-[#047857] mt-1">
                {formatCurrency(summary.total_collected)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#D1FAE5] text-[#064E3B]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#374151]">
                Outstanding Balance
              </p>
              <p
                className={`text-2xl font-semibold mt-1 ${
                  Number(summary.total_outstanding) > 0 ? 'text-[#DC2626]' : 'text-[#111827]'
                }`}
              >
                {formatCurrency(summary.total_outstanding)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 text-[#D97706]">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </div>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {/* Search & Tabs */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setIsLoading(true);
                setSearchInput(e.target.value);
              }}
              placeholder="Search by member name, email, book title, or issue ID..."
              className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  setSearchInput('');
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#374151] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8F7F2] p-1 rounded-lg border border-[#E5E7EB]">
            {[
              { id: 'outstanding', label: 'Outstanding Fines' },
              { id: 'paid', label: 'Paid Fines' },
              { id: 'history', label: 'Payment History' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#047857] text-white'
                    : 'text-[#374151] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#374151]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading fine records...</p>
            </div>
          ) : activeTab === 'history' ? (
            paymentHistory.length === 0 ? (
              <div className="py-16 px-6 text-center text-sm text-[#374151]">
                No fine payment transactions have been recorded yet.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                        <th className="py-3.5 px-4">Payment ID</th>
                        <th className="py-3.5 px-4">Member</th>
                        <th className="py-3.5 px-4">Issue / Book</th>
                        <th className="py-3.5 px-4">Total Fine</th>
                        <th className="py-3.5 px-4">Amount Paid</th>
                        <th className="py-3.5 px-4">Method</th>
                        <th className="py-3.5 px-4">Date</th>
                        <th className="py-3.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {paymentHistory.map((payment) => (
                        <tr key={payment.payment_id} className="hover:bg-[#F8F7F2]/60">
                          <td className="py-3.5 px-4 font-medium text-[#374151]">
                            #{payment.payment_id}
                          </td>
                          <td className="py-3.5 px-4">
                            <Link
                              to={`/members/${payment.member_id}`}
                              className="font-medium text-[#111827] hover:text-[#047857] block"
                            >
                              {payment.member_name}
                            </Link>
                            <span className="text-xs text-[#374151]">{payment.member_email}</span>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <span className="text-xs font-semibold text-[#374151]">
                              Issue #{payment.issue_id}
                            </span>
                            <p className="font-medium text-[#111827] truncate">
                              {payment.book_title}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-[#374151]">
                            {formatCurrency(payment.fine_amount)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#047857]">
                            {formatCurrency(payment.amount_paid)}
                          </td>
                          <td className="py-3.5 px-4 uppercase text-xs font-medium text-[#111827]">
                            {payment.payment_method.replace('_', ' ')}
                          </td>
                          <td className="py-3.5 px-4 text-[#374151]">
                            {formatDate(payment.payment_date)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getFineBadgeClasses(
                                payment.payment_status
                              )}`}
                            >
                              {payment.payment_status}
                            </span>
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
            )
          ) : fineIssues.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto mb-3">
                <IndianRupee className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#111827]">
                {activeTab === 'outstanding' ? 'No outstanding fines' : 'No paid fines found'}
              </h3>
              <p className="text-sm text-[#374151] mt-1">
                {activeTab === 'outstanding'
                  ? 'All assessed overdue fines are settled.'
                  : 'No settled fine records match your search.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                      <th className="py-3.5 px-4">Issue ID</th>
                      <th className="py-3.5 px-4">Member</th>
                      <th className="py-3.5 px-4">Book</th>
                      <th className="py-3.5 px-4">Returned On</th>
                      <th className="py-3.5 px-4">Fine Amount</th>
                      <th className="py-3.5 px-4">Paid</th>
                      <th className="py-3.5 px-4">Balance Due</th>
                      <th className="py-3.5 px-4">Status</th>
                      {activeTab === 'outstanding' && (
                        <th className="py-3.5 px-4 text-right">Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {fineIssues.map((fine) => (
                      <tr key={fine.issue_id} className="hover:bg-[#F8F7F2]/60">
                        <td className="py-3.5 px-4 font-medium text-[#374151]">
                          #{fine.issue_id}
                        </td>
                        <td className="py-3.5 px-4">
                          <Link
                            to={`/members/${fine.member_id}`}
                            className="font-semibold text-[#111827] hover:text-[#047857] block"
                          >
                            {fine.member_name}
                          </Link>
                          <span className="text-xs text-[#374151]">{fine.member_email}</span>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="font-medium text-[#111827] truncate">{fine.book_title}</p>
                          <p className="text-xs font-mono text-[#374151]">{fine.book_isbn}</p>
                        </td>
                        <td className="py-3.5 px-4 text-[#374151]">
                          {fine.actual_return_date ? (
                            formatDate(fine.actual_return_date)
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-[#D97706] text-xs font-medium">
                              Not returned ({fine.overdue_days}d overdue)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#111827]">
                          {formatCurrency(fine.fine_amount)}
                          {fine.status === 'issued' && (
                            <span className="block text-[11px] text-[#374151]">
                              Auto ₹5/day accruing
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[#047857] font-medium">
                          {formatCurrency(fine.amount_paid)}
                        </td>
                        <td
                          className={`py-3.5 px-4 font-semibold ${
                            Number(fine.balance_due) > 0 ? 'text-[#DC2626]' : 'text-[#047857]'
                          }`}
                        >
                          {formatCurrency(fine.balance_due)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getFineBadgeClasses(
                              fine.payment_status
                            )}`}
                          >
                            {fine.status === 'issued' ? 'accruing' : fine.payment_status}
                          </span>
                        </td>
                        {activeTab === 'outstanding' && (
                          <td className="py-3.5 px-4 text-right">
                            {fine.status === 'issued' ? (
                              <Link
                                to={`/returns?issueId=${fine.issue_id}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#047857] bg-[#D1FAE5]/50 hover:bg-[#D1FAE5] text-[#064E3B] text-xs font-semibold transition-colors"
                              >
                                <span>Return &amp; Settle</span>
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(fine)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Record Payment</span>
                              </button>
                            )}
                          </td>
                        )}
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

      {/* Record Payment Modal */}
      {selectedFine && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <div className="w-full max-w-lg bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden animate-modal-enter">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 id="payment-modal-title" className="text-base font-bold text-[#111827]">
                  Record Fine Payment — Issue #{selectedFine.issue_id}
                </h3>
                <p className="text-xs text-[#374151] mt-0.5">
                  {selectedFine.member_name} • {selectedFine.book_title}
                </p>
              </div>
              <button
                type="button"
                onClick={closePaymentModal}
                disabled={isSubmitting}
                aria-label="Close payment modal"
                className="p-1 rounded text-[#374151] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {modalError && (
                <NotificationBanner
                  type="error"
                  message={modalError}
                  onDismiss={() => setModalError('')}
                />
              )}

              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-[#F8F7F2] border border-[#E5E7EB] text-xs">
                <div>
                  <span className="text-[#374151] block">Total Fine</span>
                  <span className="font-semibold text-[#111827]">
                    {formatCurrency(selectedFine.fine_amount)}
                  </span>
                </div>
                <div>
                  <span className="text-[#374151] block">Already Paid</span>
                  <span className="font-semibold text-[#047857]">
                    {formatCurrency(selectedFine.amount_paid)}
                  </span>
                </div>
                <div>
                  <span className="text-[#374151] block">Balance Due</span>
                  <span className="font-semibold text-[#DC2626]">
                    {formatCurrency(selectedFine.balance_due)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="amount_paid"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    Amount Paid (₹) <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="amount_paid"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={currentBalance}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="payment_method"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    Payment Method <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    id="payment_method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="payment_date"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Payment Date &amp; Time
                </label>
                <input
                  id="payment_date"
                  type="datetime-local"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>

              <div>
                <label
                  htmlFor="payment_remarks"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Remarks (Optional)
                </label>
                <input
                  id="payment_remarks"
                  type="text"
                  maxLength={255}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Receipt number or notes..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>

              {parsedAmount > 0 && parsedAmount <= currentBalance && (
                <div
                  className={`p-3 rounded-lg border text-xs font-medium ${
                    isPartialPreview
                      ? 'bg-amber-50 border-amber-200 text-[#D97706]'
                      : 'bg-[#D1FAE5] border-[#6EE7B7] text-[#064E3B]'
                  }`}
                >
                  {isPartialPreview
                    ? `Partial payment: ${formatCurrency(currentBalance - parsedAmount)} will remain outstanding.`
                    : 'Full payment: this fine will be marked as Paid.'}
                </div>
              )}

              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closePaymentModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <span>Save Payment</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
