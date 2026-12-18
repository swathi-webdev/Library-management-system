import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookCheck,
  BookOpen,
  BookPlus,
  CornerDownLeft,
  IndianRupee,
  Library,
  Loader2,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { DashboardMetricCard } from '../components/DashboardMetricCard';
import { MonthlyCirculationChart } from '../components/MonthlyCirculationChart';
import { NotificationBanner } from '../components/NotificationBanner';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { fetchDashboardData } from '../services/reportService';
import { formatCurrency, formatDate } from '../utils/formatters';

/**
 * Main Library Management Dashboard displaying live MySQL KPI cards,
 * quick operations, monthly circulation chart, most borrowed books, and recent activity.
 */
export function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isCancelled = false;

    async function loadDashboard() {
      try {
        const data = await fetchDashboardData();
        if (!isCancelled) {
          setDashboard(data);
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(
            error.response?.data?.detail || 'Failed to load live dashboard metrics.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      isCancelled = true;
    };
  }, []);

  const metrics = dashboard?.metrics;
  const maxBorrowCount = Math.max(
    1,
    ...(dashboard?.most_borrowed_books?.map((item) => item.borrow_count) || [1])
  );

  return (
    <DashboardLayout pageTitle="Dashboard">
      <div className="space-y-6">
        {/* Quick Actions Bar */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#1F2937]">Library Operations</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Live circulation, inventory, and fine collection overview.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/issues/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold transition-colors"
            >
              <BookCheck className="w-4 h-4" />
              <span>Issue Book</span>
            </Link>
            <Link
              to="/returns"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-[#1F2937] text-xs font-semibold transition-colors"
            >
              <CornerDownLeft className="w-4 h-4 text-[#047857]" />
              <span>Return Book</span>
            </Link>
            <Link
              to="/books/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-[#1F2937] text-xs font-semibold transition-colors"
            >
              <BookPlus className="w-4 h-4 text-[#047857]" />
              <span>Add Book</span>
            </Link>
            <Link
              to="/members/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-[#1F2937] text-xs font-semibold transition-colors"
            >
              <UserPlus className="w-4 h-4 text-[#047857]" />
              <span>Register Member</span>
            </Link>
            <Link
              to="/fines"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-[#1F2937] text-xs font-semibold transition-colors"
            >
              <IndianRupee className="w-4 h-4 text-[#047857]" />
              <span>Fine Payments</span>
            </Link>
          </div>
        </div>

        {errorMessage && <NotificationBanner type="error" message={errorMessage} />}

        {isLoading ? (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm py-20 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
            <Loader2 className="w-8 h-8 animate-spin text-[#047857]" />
            <p className="text-sm">Loading library analytics...</p>
          </div>
        ) : (
          <>
            {/* 6 KPI Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <DashboardMetricCard
                label="Total Books"
                value={metrics?.total_books ?? 0}
                subtitle={`${metrics?.distinct_titles ?? 0} unique catalog titles`}
                icon={Library}
                tone="emerald"
              />
              <DashboardMetricCard
                label="Available Books"
                value={metrics?.available_books ?? 0}
                subtitle="Copies ready on shelves"
                icon={BookOpen}
                tone="neutral"
              />
              <DashboardMetricCard
                label="Issued Books"
                value={metrics?.issued_books ?? 0}
                subtitle="Currently checked out"
                icon={BookCheck}
                tone="warning"
              />
              <DashboardMetricCard
                label="Total Members"
                value={metrics?.total_members ?? 0}
                subtitle={`${metrics?.active_members ?? 0} active memberships`}
                icon={Users}
                tone="emerald"
              />
              <DashboardMetricCard
                label="Overdue Books"
                value={metrics?.overdue_books ?? 0}
                subtitle="Past return due date"
                icon={AlertTriangle}
                tone={metrics?.overdue_books > 0 ? 'danger' : 'neutral'}
              />
              <DashboardMetricCard
                label="Total Fines Collected"
                value={formatCurrency(metrics?.total_fines_collected ?? 0)}
                subtitle="Recorded in payment ledger"
                icon={IndianRupee}
                tone="emerald"
              />
            </div>

            {/* Chart & Most Borrowed Books */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-semibold text-[#1F2937]">
                      Monthly Issues &amp; Returns
                    </h3>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      Circulation activity over the last 6 months
                    </p>
                  </div>
                  <Link
                    to="/reports"
                    className="text-xs font-semibold text-[#047857] hover:text-[#064E3B]"
                  >
                    View Reports →
                  </Link>
                </div>
                <MonthlyCirculationChart data={dashboard?.monthly_circulation || []} />
              </div>

              <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="w-4 h-4 text-[#047857]" />
                  <div>
                    <h3 className="text-base font-semibold text-[#1F2937]">Most Borrowed Books</h3>
                    <p className="text-xs text-[#6B7280]">Top titles by issue count</p>
                  </div>
                </div>

                {dashboard?.most_borrowed_books?.length ? (
                  <div className="space-y-4">
                    {dashboard.most_borrowed_books.map((book) => {
                      const widthPercent = Math.round((book.borrow_count / maxBorrowCount) * 100);
                      return (
                        <div key={book.book_id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <Link
                              to={`/books/${book.book_id}`}
                              className="font-medium text-[#1F2937] hover:text-[#047857] truncate"
                            >
                              {book.title}
                            </Link>
                            <span className="text-xs font-semibold text-[#064E3B] bg-[#D1FAE5] px-2 py-0.5 rounded-full shrink-0">
                              {book.borrow_count} {book.borrow_count === 1 ? 'loan' : 'loans'}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#F8F7F2] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#047857]"
                              style={{ width: `${widthPercent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center text-sm text-[#6B7280]">
                    Borrowing rankings will appear here once books are issued.
                  </div>
                )}
              </div>
            </div>

            {/* Recent Book Issues & Recent Book Returns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Issues */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1F2937]">
                    Recent Book Issue Activities
                  </h3>
                  <Link
                    to="/issues"
                    className="text-xs font-medium text-[#047857] hover:text-[#064E3B]"
                  >
                    View all
                  </Link>
                </div>

                {dashboard?.recent_issues?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-[#6B7280] uppercase">
                          <th className="py-2.5 px-4">Book</th>
                          <th className="py-2.5 px-4">Member</th>
                          <th className="py-2.5 px-4">Issued</th>
                          <th className="py-2.5 px-4">Due</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {dashboard.recent_issues.map((item) => (
                          <tr key={item.issue_id} className="hover:bg-[#F8F7F2]/60">
                            <td className="py-3 px-4 font-medium text-[#1F2937] max-w-[180px] truncate">
                              <Link
                                to={`/books/${item.book_id}`}
                                className="hover:text-[#047857]"
                              >
                                {item.book_title}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-[#6B7280]">
                              <Link
                                to={`/members/${item.member_id}`}
                                className="hover:text-[#047857]"
                              >
                                {item.member_name}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-[#6B7280]">
                              {formatDate(item.issue_date)}
                            </td>
                            <td className="py-3 px-4 text-[#6B7280]">
                              {formatDate(item.return_due_date)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-10 px-4 text-center text-xs text-[#6B7280]">
                    No recent book issue records found.
                  </div>
                )}
              </div>

              {/* Recent Returns */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1F2937]">Recent Book Returns</h3>
                  <Link
                    to="/returns"
                    className="text-xs font-medium text-[#047857] hover:text-[#064E3B]"
                  >
                    Process return
                  </Link>
                </div>

                {dashboard?.recent_returns?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-[#6B7280] uppercase">
                          <th className="py-2.5 px-4">Book</th>
                          <th className="py-2.5 px-4">Member</th>
                          <th className="py-2.5 px-4">Returned</th>
                          <th className="py-2.5 px-4">Fine</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {dashboard.recent_returns.map((item) => (
                          <tr key={item.issue_id} className="hover:bg-[#F8F7F2]/60">
                            <td className="py-3 px-4 font-medium text-[#1F2937] max-w-[180px] truncate">
                              <Link
                                to={`/books/${item.book_id}`}
                                className="hover:text-[#047857]"
                              >
                                {item.book_title}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-[#6B7280]">
                              <Link
                                to={`/members/${item.member_id}`}
                                className="hover:text-[#047857]"
                              >
                                {item.member_name}
                              </Link>
                            </td>
                            <td className="py-3 px-4 text-[#6B7280]">
                              {formatDate(item.actual_return_date)}
                            </td>
                            <td
                              className={`py-3 px-4 font-medium ${
                                Number(item.fine_amount) > 0 ? 'text-[#DC2626]' : 'text-[#047857]'
                              }`}
                            >
                              {formatCurrency(item.fine_amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-10 px-4 text-center text-xs text-[#6B7280]">
                    No recent book returns recorded yet.
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
