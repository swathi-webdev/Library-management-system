import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookCheck, BookOpen, CornerDownLeft, Loader2, Plus, Search, X } from 'lucide-react';
import { NotificationBanner } from '../../components/NotificationBanner';
import { Pagination } from '../../components/Pagination';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchIssues } from '../../services/issueService';
import { formatCurrency, formatDate } from '../../utils/formatters';

/**
 * Complete circulation ledger displaying issued, overdue, and returned books
 * with search, status tabs, and quick links to process returns.
 */
export function IssuedBooksPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [issues, setIssues] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'issued' | 'overdue' | 'returned'
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState(() =>
    location.state?.notification || null
  );

  useEffect(() => {
    if (location.state?.notification) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let isCancelled = false;

    async function loadIssues() {
      try {
        const params = {
          search: debouncedSearch || undefined,
          page,
          page_size: pageSize,
        };
        if (filterMode === 'issued') {
          params.status = 'issued';
        } else if (filterMode === 'returned') {
          params.status = 'returned';
        } else if (filterMode === 'overdue') {
          params.status = 'issued';
          params.overdue_only = true;
        }

        const data = await fetchIssues(params);
        if (!isCancelled) {
          setIssues(data.items);
          setTotal(data.total);
          setTotalPages(data.total_pages);
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load circulation records.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadIssues();
    return () => {
      isCancelled = true;
    };
  }, [debouncedSearch, filterMode, page]);

  const handleFilterChange = (nextMode) => {
    setIsLoading(true);
    setFilterMode(nextMode);
    setPage(1);
  };

  return (
    <DashboardLayout pageTitle="Issued Books">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#1F2937]">Circulation Ledger</h2>
            <p className="text-sm text-[#6B7280] mt-0.5">
              Track active loans, overdue books, and completed returns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/returns"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-sm font-medium text-[#1F2937]"
            >
              <CornerDownLeft className="w-4 h-4 text-[#047857]" />
              <span>Return Books</span>
            </Link>
            <Link
              to="/issues/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Book</span>
            </Link>
          </div>
        </div>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {/* Search & Status Tabs */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setIsLoading(true);
                setSearchInput(e.target.value);
              }}
              placeholder="Search by issue ID, member name, or book title..."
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

          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8F7F2] p-1 rounded-lg border border-[#E5E7EB]">
            {[
              { id: 'all', label: 'All' },
              { id: 'issued', label: 'Issued' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'returned', label: 'Returned' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-[#047857] text-white'
                    : 'text-[#6B7280] hover:text-[#1F2937]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ledger Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading issue records...</p>
            </div>
          ) : issues.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-[#1F2937]">No issue records found</h3>
              <p className="text-sm text-[#6B7280] mt-1">
                Issue a book to a registered member to start tracking circulation.
              </p>
              <Link
                to="/issues/new"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#064E3B]"
              >
                <BookCheck className="w-4 h-4" />
                <span>Issue Book</span>
              </Link>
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
                      <th className="py-3.5 px-4">Issued</th>
                      <th className="py-3.5 px-4">Due Date</th>
                      <th className="py-3.5 px-4">Returned</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Fine</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {issues.map((issue) => {
                      const isActive = issue.status === 'issued';
                      const isOverdue = isActive && issue.is_overdue;
                      return (
                        <tr key={issue.issue_id} className="hover:bg-[#F8F7F2]/60">
                          <td className="py-3.5 px-4 font-medium text-[#6B7280]">
                            #{issue.issue_id}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <Link
                              to={`/books/${issue.book_id}`}
                              className="font-semibold text-[#1F2937] hover:text-[#047857] block truncate"
                            >
                              {issue.book_title}
                            </Link>
                            <span className="text-xs font-mono text-[#6B7280]">
                              {issue.book_isbn}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <Link
                              to={`/members/${issue.member_id}`}
                              className="font-medium text-[#1F2937] hover:text-[#047857] block"
                            >
                              {issue.member_name}
                            </Link>
                            <span className="text-xs text-[#6B7280]">{issue.member_email}</span>
                          </td>
                          <td className="py-3.5 px-4 text-[#6B7280]">
                            {formatDate(issue.issue_date)}
                          </td>
                          <td className="py-3.5 px-4 text-[#6B7280]">
                            {formatDate(issue.return_due_date)}
                          </td>
                          <td className="py-3.5 px-4 text-[#6B7280]">
                            {formatDate(issue.actual_return_date)}
                          </td>
                          <td className="py-3.5 px-4">
                            {isOverdue ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-[#DC2626]">
                                Overdue ({issue.overdue_days}d)
                              </span>
                            ) : isActive ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-[#D97706]">
                                Issued
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D1FAE5] text-[#064E3B]">
                                Returned
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-3.5 px-4 font-medium ${
                              Number(issue.fine_amount) > 0 ? 'text-[#DC2626]' : 'text-[#1F2937]'
                            }`}
                          >
                            {formatCurrency(issue.fine_amount)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {isActive ? (
                              <Link
                                to={`/returns?issueId=${issue.issue_id}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-medium transition-colors"
                              >
                                <CornerDownLeft className="w-3.5 h-3.5" />
                                <span>Return</span>
                              </Link>
                            ) : (
                              <span className="text-xs text-[#6B7280]">Completed</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
    </DashboardLayout>
  );
}
