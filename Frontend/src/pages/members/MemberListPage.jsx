import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, Filter, Loader2, Pencil, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NotificationBanner } from '../../components/NotificationBanner';
import { Pagination } from '../../components/Pagination';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { deleteMember, fetchMemberDepartments, fetchMembers } from '../../services/memberService';
import { fetchMasterDepartments } from '../../services/masterService';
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
 * Member directory supporting search, UG/PG program level & department filters,
 * membership status filters, active loan counts, and outstanding fine display.
 */
export function MemberListPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProgramLevel, setSelectedProgramLevel] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState(() =>
    location.state?.notification || null
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [memberToDelete, setMemberToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

    async function loadDepartments() {
      try {
        const masterLevelParam = ['UG', 'PG', 'PhD', 'Diploma'].includes(selectedProgramLevel)
          ? selectedProgramLevel
          : '';
        const [memberDepts, masterDepts] = await Promise.all([
          fetchMemberDepartments({
            program_level: selectedProgramLevel || undefined,
          }),
          fetchMasterDepartments(true, masterLevelParam),
        ]);
        if (!isCancelled) {
          const merged = Array.from(
            new Set([...masterDepts.map((d) => d.name), ...memberDepts])
          );
          setDepartments(merged);
        }
      } catch {
        // Ignore transient fetch errors for filter dropdown
      }
    }

    loadDepartments();
    return () => {
      isCancelled = true;
    };
  }, [selectedProgramLevel, reloadTick]);

  useEffect(() => {
    let isCancelled = false;

    async function loadMembers() {
      try {
        const data = await fetchMembers({
          search: debouncedSearch || undefined,
          program_level: selectedProgramLevel || undefined,
          department: selectedDepartment || undefined,
          membership_status: selectedStatus || undefined,
          page,
          page_size: pageSize,
        });
        if (!isCancelled) {
          setMembers(data.items);
          setTotal(data.total);
          setTotalPages(data.total_pages);
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load members from server.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadMembers();
    return () => {
      isCancelled = true;
    };
  }, [debouncedSearch, selectedProgramLevel, selectedDepartment, selectedStatus, page, reloadTick]);

  const handleProgramLevelChange = (value) => {
    setIsLoading(true);
    setSelectedProgramLevel(value);
    setSelectedDepartment('');
    setPage(1);
  };

  const handleResetFilters = () => {
    setIsLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedProgramLevel('');
    setSelectedDepartment('');
    setSelectedStatus('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!memberToDelete) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await deleteMember(memberToDelete.member_id);
      setNotification({
        type: 'success',
        message: response.message || `Deleted member "${memberToDelete.full_name}".`,
      });
      setMemberToDelete(null);
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || 'Unable to delete this member.',
      });
      setMemberToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(
    debouncedSearch || selectedProgramLevel || selectedDepartment || selectedStatus
  );

  return (
    <DashboardLayout pageTitle="Members">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Library Members</h2>
            <p className="text-sm text-[#374151] mt-0.5">
              Organize patrons by UG/PG program level and department, and track borrowing &amp; fines.
            </p>
          </div>

          <Link
            to="/members/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-sm font-semibold transition-colors shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register Member</span>
          </Link>
        </div>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {/* Search & Department Filters */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setIsLoading(true);
                  setSearchInput(e.target.value);
                }}
                placeholder="Search ID, name, email, or department..."
                aria-label="Search members"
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

            <div className="md:col-span-2">
              <select
                value={selectedProgramLevel}
                onChange={(e) => handleProgramLevelChange(e.target.value)}
                aria-label="Filter by program level"
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              >
                <option value="">All Levels</option>
                <option value="UG">UG</option>
                <option value="PG">PG</option>
                <option value="PhD">PhD</option>
                <option value="Diploma">Diploma</option>
                <option value="Faculty">Faculty</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="md:col-span-3 relative">
              <Filter className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedDepartment}
                onChange={(e) => {
                  setIsLoading(true);
                  setSelectedDepartment(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by department"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={selectedStatus}
                onChange={(e) => {
                  setIsLoading(true);
                  setSelectedStatus(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by membership status"
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div className="md:col-span-1 flex items-center justify-end">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-full md:w-auto px-3 py-2.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#374151] hover:text-[#111827] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Members Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#374151]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading members...</p>
            </div>
          ) : members.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#111827]">No members found</h3>
              <p className="text-sm text-[#374151] mt-1 max-w-md mx-auto">
                {hasActiveFilters
                  ? 'No member records match your search, level, department, or status filter.'
                  : 'No library members have been registered yet.'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#111827] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : (
                <Link
                  to="/members/new"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#064E3B]"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register Member</span>
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                      <th className="py-3.5 px-4">ID</th>
                      <th className="py-3.5 px-4">Member</th>
                      <th className="py-3.5 px-4">Program &amp; Department</th>
                      <th className="py-3.5 px-4">Phone</th>
                      <th className="py-3.5 px-4">Registered</th>
                      <th className="py-3.5 px-4">Active Loans</th>
                      <th className="py-3.5 px-4">Outstanding Fine</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-sm">
                    {members.map((member) => {
                      const hasFine = Number(member.outstanding_fine) > 0;
                      return (
                        <tr
                          key={member.member_id}
                          className="hover:bg-[#F8F7F2]/60 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-medium text-[#374151]">
                            #{member.member_id}
                          </td>
                          <td className="py-3.5 px-4">
                            <Link
                              to={`/members/${member.member_id}`}
                              className="font-semibold text-[#111827] hover:text-[#047857] block"
                            >
                              {member.full_name}
                            </Link>
                            <span className="text-xs text-[#374151]">{member.email}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-[#D1FAE5] text-[#064E3B] mr-1.5">
                              {member.program_level}
                            </span>
                            <span className="text-sm text-[#111827]">{member.department}</span>
                            {member.designation && (
                              <span className="block text-xs text-[#374151] mt-0.5">
                                {member.designation}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-[#111827]">{member.phone_number}</td>
                          <td className="py-3.5 px-4 text-[#374151]">
                            {formatDate(member.registration_date)}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#111827]">
                            {member.active_issues_count}
                          </td>
                          <td
                            className={`py-3.5 px-4 font-medium ${
                              hasFine ? 'text-[#DC2626]' : 'text-[#111827]'
                            }`}
                          >
                            {formatCurrency(member.outstanding_fine)}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusBadgeClasses(
                                member.membership_status
                              )}`}
                            >
                              {member.membership_status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/members/${member.member_id}`}
                                title="View Member Profile"
                                aria-label={`View ${member.full_name}`}
                                className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </Link>
                              <Link
                                to={`/members/${member.member_id}/edit`}
                                title="Edit Member"
                                aria-label={`Edit ${member.full_name}`}
                                className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setMemberToDelete(member)}
                                title="Delete Member"
                                aria-label={`Delete ${member.full_name}`}
                                className="p-2 rounded-lg text-[#374151] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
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

      <ConfirmDialog
        isOpen={Boolean(memberToDelete)}
        title="Delete Member"
        message={
          memberToDelete
            ? `Are you sure you want to delete "${memberToDelete.full_name}" (${memberToDelete.email})?`
            : ''
        }
        confirmLabel="Delete Member"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setMemberToDelete(null)}
      />
    </DashboardLayout>
  );
}
