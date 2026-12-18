import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Loader2, Pencil, Trash2, User } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { deleteMember, fetchMemberById } from '../../services/memberService';
import { formatCurrency, formatDate } from '../../utils/formatters';

function getStatusBadgeClasses(status) {
  if (status === 'active') {
    return 'bg-[#D1FAE5] text-[#064E3B]';
  }
  if (status === 'suspended') {
    return 'bg-red-50 text-[#DC2626]';
  }
  return 'bg-amber-50 text-[#D97706]';
}

/**
 * Member profile page displaying contact details, UG/PG department badge,
 * fine summary, and full borrowing history table.
 */
export function MemberDetailsPage() {
  const { memberId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [member, setMember] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [notification, setNotification] = useState(() =>
    location.state?.notification || null
  );
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (location.state?.notification) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    let isCancelled = false;

    async function loadMember() {
      try {
        const data = await fetchMemberById(memberId);
        if (!isCancelled) {
          setMember(data);
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error.response?.data?.detail || 'Member not found.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadMember();
    return () => {
      isCancelled = true;
    };
  }, [memberId]);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await deleteMember(memberId);
      navigate('/members', {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: response.message || 'Member deleted successfully.',
          },
        },
      });
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || 'Unable to delete this member.',
      });
      setIsDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Member Profile">
      <div className="max-w-5xl space-y-6">
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Members</span>
        </Link>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {isLoading ? (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm py-16 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
            <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
            <p className="text-sm">Loading member profile...</p>
          </div>
        ) : errorMessage ? (
          <NotificationBanner type="error" message={errorMessage} />
        ) : (
          <>
            {/* Profile Summary Card */}
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
              <div className="p-6 sm:p-8 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-[#D1FAE5] text-[#064E3B] shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-[#6B7280]">
                        Member ID #{member.member_id}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F8F7F2] border border-[#E5E7EB] text-[#1F2937]">
                        {member.program_level} • {member.department}
                        {member.designation ? ` • ${member.designation}` : ''}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusBadgeClasses(
                          member.membership_status
                        )}`}
                      >
                        {member.membership_status}
                      </span>
                    </div>
                    <h2 className="text-2xl font-semibold text-[#1F2937]">{member.full_name}</h2>
                    <p className="text-sm text-[#6B7280] mt-1">{member.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Link
                    to={`/members/${member.member_id}/edit`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#1F2937] hover:bg-[#F8F7F2]"
                  >
                    <Pencil className="w-4 h-4 text-[#047857]" />
                    <span>Edit</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setIsDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-sm font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                    Phone Number
                  </p>
                  <p className="mt-1 font-medium text-[#1F2937]">{member.phone_number}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                    Registration Date
                  </p>
                  <p className="mt-1 font-medium text-[#1F2937]">
                    {formatDate(member.registration_date)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                    Active Issued Books
                  </p>
                  <p className="mt-1 font-semibold text-[#1F2937]">
                    {member.active_issues_count}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                    Outstanding Fines
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      Number(member.outstanding_fine) > 0 ? 'text-[#DC2626]' : 'text-[#047857]'
                    }`}
                  >
                    {formatCurrency(member.outstanding_fine)}
                  </p>
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                    Address
                  </p>
                  <p className="mt-1 text-[#1F2937]">{member.address || 'No address recorded.'}</p>
                </div>
              </div>
            </div>

            {/* Fine Summary & Borrowing History */}
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#047857]" />
                  <h3 className="text-base font-semibold text-[#1F2937]">Borrowing History</h3>
                </div>
                <div className="text-xs text-[#6B7280] flex flex-wrap items-center gap-4">
                  <span>
                    Total Fines Assessed:{' '}
                    <strong className="text-[#1F2937]">
                      {formatCurrency(member.total_fines_assessed)}
                    </strong>
                  </span>
                  <span>
                    Total Paid:{' '}
                    <strong className="text-[#047857]">
                      {formatCurrency(member.total_fines_paid)}
                    </strong>
                  </span>
                  {Number(member.outstanding_fine) > 0 && (
                    <Link
                      to="/fines"
                      className="text-xs font-semibold text-[#047857] hover:text-[#064E3B] underline"
                    >
                      Manage Fines →
                    </Link>
                  )}
                </div>
              </div>

              {member.borrowing_history.length === 0 ? (
                <div className="py-12 px-6 text-center text-sm text-[#6B7280]">
                  This member has not borrowed any books yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                        <th className="py-3 px-4">Issue ID</th>
                        <th className="py-3 px-4">Book</th>
                        <th className="py-3 px-4">Issue Date</th>
                        <th className="py-3 px-4">Due Date</th>
                        <th className="py-3 px-4">Returned</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Fine</th>
                        <th className="py-3 px-4">Balance Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {member.borrowing_history.map((record) => (
                        <tr key={record.issue_id} className="hover:bg-[#F8F7F2]/60">
                          <td className="py-3 px-4 font-medium text-[#6B7280]">
                            #{record.issue_id}
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              to={`/books/${record.book_id}`}
                              className="font-medium text-[#1F2937] hover:text-[#047857] block"
                            >
                              {record.book_title}
                            </Link>
                            <span className="text-xs font-mono text-[#6B7280]">
                              {record.book_isbn}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#6B7280]">
                            {formatDate(record.issue_date)}
                          </td>
                          <td className="py-3 px-4 text-[#6B7280]">
                            {formatDate(record.return_due_date)}
                          </td>
                          <td className="py-3 px-4 text-[#6B7280]">
                            {formatDate(record.actual_return_date)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                                record.status === 'returned'
                                  ? 'bg-[#D1FAE5] text-[#064E3B]'
                                  : 'bg-amber-50 text-[#D97706]'
                              }`}
                            >
                              {record.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#1F2937]">
                            {formatCurrency(record.fine_amount)}
                          </td>
                          <td
                            className={`py-3 px-4 font-medium ${
                              Number(record.balance_due) > 0 ? 'text-[#DC2626]' : 'text-[#047857]'
                            }`}
                          >
                            {formatCurrency(record.balance_due)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={isDeleteOpen}
        title="Delete Member"
        message={
          member
            ? `Are you sure you want to delete "${member.full_name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Member"
        isProcessing={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </DashboardLayout>
  );
}
