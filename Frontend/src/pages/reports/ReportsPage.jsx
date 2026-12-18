import { useEffect, useState } from 'react';
import { BarChart3, Download, Loader2, Search, X } from 'lucide-react';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  fetchBooksReport,
  fetchFineCollectionsReport,
  fetchIssuedBooksReport,
  fetchMemberHistoryReport,
  fetchOverdueBooksReport,
} from '../../services/reportService';
import { formatCurrency, formatDate } from '../../utils/formatters';

const REPORT_TABS = [
  { id: 'all_books', label: 'All Books' },
  { id: 'available_books', label: 'Available Books' },
  { id: 'issued_books', label: 'Issued Books' },
  { id: 'overdue_books', label: 'Overdue Books' },
  { id: 'member_history', label: 'Member Borrowing History' },
  { id: 'fine_collections', label: 'Fine Collections' },
];

function escapeCsvValue(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadReportCsv(filename, headers, rows) {
  const lines = [headers.map(escapeCsvValue).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvValue).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Library reports hub covering All Books, Available Books, Issued Books, Overdue Books,
 * Member Borrowing History, and Fine Collections with date/search filtering and CSV export.
 */
export function ReportsPage() {
  const [activeTab, setActiveTab] = useState('all_books');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const isDateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);

  useEffect(() => {
    if (isDateRangeInvalid) {
      return;
    }

    let isCancelled = false;

    async function loadReport() {
      const params = {
        search: debouncedSearch || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      };

      try {
        let data;
        if (activeTab === 'all_books') {
          data = await fetchBooksReport(params);
        } else if (activeTab === 'available_books') {
          data = await fetchBooksReport({ ...params, availability: 'available' });
        } else if (activeTab === 'issued_books') {
          data = await fetchIssuedBooksReport(params);
        } else if (activeTab === 'overdue_books') {
          data = await fetchOverdueBooksReport(params);
        } else if (activeTab === 'member_history') {
          data = await fetchMemberHistoryReport(params);
        } else {
          data = await fetchFineCollectionsReport(params);
        }

        if (!isCancelled) {
          setReportData(data);
          setErrorMessage('');
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error.response?.data?.detail || 'Failed to generate report.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadReport();
    return () => {
      isCancelled = true;
    };
  }, [activeTab, debouncedSearch, startDate, endDate, isDateRangeInvalid]);

  const handleTabChange = (nextTab) => {
    setIsLoading(true);
    setActiveTab(nextTab);
  };

  const handleResetFilters = () => {
    setIsLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
  };

  const items = reportData?.items || [];
  const isBookReport = activeTab === 'all_books' || activeTab === 'available_books';
  const isFineReport = activeTab === 'fine_collections';

  const handleExportCsv = () => {
    if (!items.length) {
      return;
    }

    if (isBookReport) {
      downloadReportCsv(
        `${activeTab}_report.csv`,
        ['Book ID', 'ISBN', 'Title', 'Author', 'Category', 'Publisher', 'Year', 'Total', 'Available', 'Shelf'],
        items.map((b) => [
          b.book_id,
          b.isbn,
          b.title,
          b.author,
          b.category,
          b.publisher || '',
          b.published_year || '',
          b.total_quantity,
          b.available_quantity,
          b.shelf_location || '',
        ])
      );
      return;
    }

    if (isFineReport) {
      downloadReportCsv(
        'fine_collections_report.csv',
        ['Payment ID', 'Issue ID', 'Member', 'Email', 'Book', 'Fine Amount', 'Amount Paid', 'Method', 'Status', 'Payment Date'],
        items.map((p) => [
          p.payment_id,
          p.issue_id,
          p.member_name,
          p.member_email,
          p.book_title,
          p.fine_amount,
          p.amount_paid,
          p.payment_method,
          p.payment_status,
          p.payment_date,
        ])
      );
      return;
    }

    downloadReportCsv(
      `${activeTab}_report.csv`,
      ['Issue ID', 'Book Title', 'ISBN', 'Member', 'Email', 'Issue Date', 'Due Date', 'Return Date', 'Status', 'Overdue Days', 'Fine Amount'],
      items.map((row) => [
        row.issue_id,
        row.book_title,
        row.book_isbn,
        row.member_name,
        row.member_email,
        row.issue_date,
        row.return_due_date,
        row.actual_return_date || '',
        row.status,
        row.overdue_days,
        row.fine_amount,
      ])
    );
  };

  return (
    <DashboardLayout pageTitle="Reports">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#1F2937]">Library Reports</h2>
            <p className="text-sm text-[#6B7280] mt-0.5">
              Filter catalog, circulation, overdue, and fine collection reports by date and search terms.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoading || items.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Report Type Tabs */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-2 flex flex-wrap gap-1.5">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#047857] text-white'
                  : 'text-[#6B7280] hover:bg-[#F8F7F2] hover:text-[#1F2937]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Date Filters */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label htmlFor="report_search" className="block text-xs font-medium text-[#6B7280] mb-1">
                Search Records
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="report_search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setIsLoading(true);
                    setSearchInput(e.target.value);
                  }}
                  placeholder="Search by title, author, ISBN, member, or issue ID..."
                  className="w-full pl-10 pr-9 py-2 rounded-lg border border-[#E5E7EB] text-sm text-[#1F2937] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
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
            </div>

            <div className="md:col-span-3">
              <label htmlFor="start_date" className="block text-xs font-medium text-[#6B7280] mb-1">
                From Date
              </label>
              <input
                id="start_date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setStartDate(nextStart);
                  if (!(nextStart && endDate && nextStart > endDate)) {
                    setIsLoading(true);
                  } else {
                    setIsLoading(false);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:border-[#047857]"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="end_date" className="block text-xs font-medium text-[#6B7280] mb-1">
                To Date
              </label>
              <input
                id="end_date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  const nextEnd = e.target.value;
                  setEndDate(nextEnd);
                  if (!(startDate && nextEnd && startDate > nextEnd)) {
                    setIsLoading(true);
                  } else {
                    setIsLoading(false);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:border-[#047857]"
              />
            </div>

            <div className="md:col-span-1">
              {(searchInput || startDate || endDate) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {isDateRangeInvalid && (
          <NotificationBanner
            type="error"
            message="From Date cannot be later than To Date. Please adjust the date range."
          />
        )}

        {errorMessage && <NotificationBanner type="error" message={errorMessage} />}

        {/* Report Summary Strip */}
        {!isLoading && reportData && (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex items-center gap-2 text-[#1F2937]">
              <BarChart3 className="w-4 h-4 text-[#047857]" />
              <span>
                Records matched: <strong>{reportData.total}</strong>
              </span>
            </div>

            {isBookReport ? (
              <div className="text-[#6B7280] flex gap-5">
                <span>
                  Total Copies: <strong className="text-[#1F2937]">{reportData.total_copies}</strong>
                </span>
                <span>
                  Available Copies:{' '}
                  <strong className="text-[#047857]">{reportData.available_copies}</strong>
                </span>
              </div>
            ) : isFineReport ? (
              <div className="text-[#6B7280]">
                Total Collected in Selection:{' '}
                <strong className="text-[#047857]">
                  {formatCurrency(reportData.total_collected)}
                </strong>
              </div>
            ) : (
              <div className="text-[#6B7280]">
                Total Assessed / Accrued Fines:{' '}
                <strong className="text-[#DC2626]">
                  {formatCurrency(reportData.total_fine_amount)}
                </strong>
              </div>
            )}
          </div>
        )}

        {/* Report Data Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Generating report...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 px-6 text-center text-sm text-[#6B7280]">
              No matching records found for the selected report and filters.
            </div>
          ) : isBookReport ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Author</th>
                    <th className="py-3 px-4">ISBN</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Shelf</th>
                    <th className="py-3 px-4">Available / Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {items.map((book) => (
                    <tr key={book.book_id} className="hover:bg-[#F8F7F2]/60">
                      <td className="py-3 px-4 text-[#6B7280]">#{book.book_id}</td>
                      <td className="py-3 px-4 font-medium text-[#1F2937]">{book.title}</td>
                      <td className="py-3 px-4 text-[#6B7280]">{book.author}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#1F2937]">{book.isbn}</td>
                      <td className="py-3 px-4 text-[#1F2937]">{book.category}</td>
                      <td className="py-3 px-4 text-[#6B7280]">{book.shelf_location || '-'}</td>
                      <td className="py-3 px-4 font-medium text-[#047857]">
                        {book.available_quantity} / {book.total_quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : isFineReport ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="py-3 px-4">Payment ID</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Book</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {items.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-[#F8F7F2]/60">
                      <td className="py-3 px-4 text-[#6B7280]">#{p.payment_id}</td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#1F2937] block">{p.member_name}</span>
                        <span className="text-xs text-[#6B7280]">{p.member_email}</span>
                      </td>
                      <td className="py-3 px-4 text-[#1F2937]">{p.book_title}</td>
                      <td className="py-3 px-4 uppercase text-xs font-medium text-[#6B7280]">
                        {p.payment_method.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-[#6B7280]">{formatDate(p.payment_date)}</td>
                      <td className="py-3 px-4 capitalize text-[#1F2937]">{p.payment_status}</td>
                      <td className="py-3 px-4 font-semibold text-[#047857]">
                        {formatCurrency(p.amount_paid)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="py-3 px-4">Issue ID</th>
                    <th className="py-3 px-4">Book</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Issued</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Returned</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Overdue Days</th>
                    <th className="py-3 px-4">Fine</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {items.map((row) => (
                    <tr key={row.issue_id} className="hover:bg-[#F8F7F2]/60">
                      <td className="py-3 px-4 text-[#6B7280]">#{row.issue_id}</td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#1F2937] block">{row.book_title}</span>
                        <span className="text-xs font-mono text-[#6B7280]">{row.book_isbn}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#1F2937] block">{row.member_name}</span>
                        <span className="text-xs text-[#6B7280]">{row.member_email}</span>
                      </td>
                      <td className="py-3 px-4 text-[#6B7280]">{formatDate(row.issue_date)}</td>
                      <td className="py-3 px-4 text-[#6B7280]">
                        {formatDate(row.return_due_date)}
                      </td>
                      <td className="py-3 px-4 text-[#6B7280]">
                        {formatDate(row.actual_return_date)}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#1F2937]">{row.status}</td>
                      <td className="py-3 px-4 text-[#6B7280]">{row.overdue_days}</td>
                      <td
                        className={`py-3 px-4 font-medium ${
                          Number(row.fine_amount) > 0 ? 'text-[#DC2626]' : 'text-[#1F2937]'
                        }`}
                      >
                        {formatCurrency(row.fine_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
