import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookCheck,
  Building2,
  GraduationCap,
  Loader2,
  Plus,
  ScanBarcode,
  Search,
} from 'lucide-react';
import { BarcodeScannerModal } from '../../components/BarcodeScannerModal';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchBooks, lookupBookByBarcode } from '../../services/bookService';
import { issueBook } from '../../services/issueService';
import { fetchMasterDepartments, fetchMasterDesignations } from '../../services/masterService';
import { fetchMembers } from '../../services/memberService';
import { formatCurrency, formatDate } from '../../utils/formatters';

const PROGRAM_LEVEL_TABS = [
  { value: '', label: 'All Levels' },
  { value: 'UG', label: 'UG (B.Sc / B.Com / BCA)' },
  { value: 'PG', label: 'PG (M.Sc / M.Com / MCA)' },
  { value: 'PhD', label: 'PhD (Ph.D)' },
  { value: 'Diploma', label: 'Diploma' },
  { value: 'Faculty', label: 'Faculty' },
  { value: 'Other', label: 'Other' },
];

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso, days) {
  const dateObj = new Date(baseIso);
  dateObj.setDate(dateObj.getDate() + days);
  return dateObj.toISOString().slice(0, 10);
}

function buildAddBookRoute(scanCode) {
  const cleaned = String(scanCode || '').replace(/[-\s]/g, '');
  if (/^(97[89]\d{10}|\d{9}[\dXx])$/.test(cleaned)) {
    return `/books/new?isbn=${encodeURIComponent(cleaned)}`;
  }
  return `/books/new?barcode=${encodeURIComponent(String(scanCode || '').trim())}`;
}

/**
 * Full-screen Book Issue workspace with cascading Program Level (UG/PG/PhD/Diploma)
 * -> Department -> Member selection, barcode/QR book lookup, and automatic ₹5/day fine rule preview.
 */
export function IssueBookPage() {
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [books, setBooks] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [masterDepartments, setMasterDepartments] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Cascading Member Selection: Program Level -> Department -> Member
  const [selectedProgramLevel, setSelectedProgramLevel] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [memberFilter, setMemberFilter] = useState('');
  const [bookFilter, setBookFilter] = useState('');

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayIso);
  const [returnDueDate, setReturnDueDate] = useState(() => addDaysIso(getTodayIso(), 14));
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [unmatchedScanCode, setUnmatchedScanCode] = useState('');
  const [scanNotice, setScanNotice] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadFormOptions() {
      const [membersResult, booksResult, desigResult, deptResult] = await Promise.allSettled([
        fetchMembers({ membership_status: 'active', page: 1, page_size: 100 }),
        fetchBooks({ availability: 'available', page: 1, page_size: 100 }),
        fetchMasterDesignations(true),
        fetchMasterDepartments(true),
      ]);

      if (isCancelled) {
        return;
      }

      if (membersResult.status === 'fulfilled') {
        setMembers(membersResult.value.items || []);
      }
      if (booksResult.status === 'fulfilled') {
        setBooks(booksResult.value.items || []);
      }
      if (desigResult.status === 'fulfilled') {
        setDesignations(desigResult.value || []);
      }
      if (deptResult.status === 'fulfilled') {
        setMasterDepartments(deptResult.value || []);
      }

      const criticalFailure =
        membersResult.status === 'rejected'
          ? membersResult.reason
          : booksResult.status === 'rejected'
            ? booksResult.reason
            : null;

      if (criticalFailure) {
        const apiDetail = criticalFailure?.response?.data?.detail;
        setLoadError(
          apiDetail ||
            'Unable to load active members or available books. Ensure FastAPI (port 8000) and MySQL are running.'
        );
      }

      setIsLoadingOptions(false);
    }

    loadFormOptions();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Available UG/PG/PhD/Diploma courses from Master Departments + active members
  const availableDepartments = useMemo(() => {
    const scopedMembers = selectedProgramLevel
      ? members.filter((m) => m.program_level === selectedProgramLevel)
      : members;
    const scopedMasters = ['UG', 'PG', 'PhD', 'Diploma'].includes(selectedProgramLevel)
      ? masterDepartments.filter((d) => d.program_level === selectedProgramLevel)
      : masterDepartments;

    const merged = [
      ...scopedMasters.map((d) => d.name),
      ...scopedMembers.map((m) => m.department),
    ].filter(Boolean);

    return Array.from(new Set(merged)).sort((a, b) => a.localeCompare(b));
  }, [members, masterDepartments, selectedProgramLevel]);

  // Members filtered by Program Level -> Department -> Optional Search
  const filteredMembers = useMemo(() => {
    const query = memberFilter.trim().toLowerCase();
    return members.filter((m) => {
      if (selectedProgramLevel && m.program_level !== selectedProgramLevel) {
        return false;
      }
      if (selectedDepartment && m.department !== selectedDepartment) {
        return false;
      }
      if (query) {
        return (
          m.full_name.toLowerCase().includes(query) ||
          m.email.toLowerCase().includes(query) ||
          String(m.member_id).includes(query)
        );
      }
      return true;
    });
  }, [members, selectedProgramLevel, selectedDepartment, memberFilter]);

  const filteredBooks = useMemo(() => {
    const query = bookFilter.trim().toLowerCase();
    if (!query) {
      return books;
    }
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(query) ||
        b.author.toLowerCase().includes(query) ||
        b.isbn.toLowerCase().includes(query) ||
        (b.barcode || '').toLowerCase().includes(query)
    );
  }, [books, bookFilter]);

  const todayIso = getTodayIso();
  const overdueDaysIfPastDue = useMemo(() => {
    if (!returnDueDate || returnDueDate >= todayIso) {
      return 0;
    }
    const diffMs = new Date(`${todayIso}T00:00:00`) - new Date(`${returnDueDate}T00:00:00`);
    return Math.max(0, Math.round(diffMs / 86400000));
  }, [returnDueDate, todayIso]);
  const accruedOverdueFine = overdueDaysIfPastDue * 5;

  const loanDurationDays = useMemo(() => {
    if (!issueDate || !returnDueDate || returnDueDate < issueDate) {
      return 0;
    }
    const diffMs = new Date(`${returnDueDate}T00:00:00`) - new Date(`${issueDate}T00:00:00`);
    return Math.max(0, Math.round(diffMs / 86400000));
  }, [issueDate, returnDueDate]);

  const handleMemberSelect = (memberIdValue) => {
    setSelectedMemberId(memberIdValue);
    if (fieldErrors.memberId) {
      setFieldErrors((prev) => ({ ...prev, memberId: '' }));
    }
    const memberObj = members.find((m) => String(m.member_id) === String(memberIdValue));
    const desigObj = memberObj?.designation
      ? designations.find((d) => d.name === memberObj.designation)
      : null;
    if (desigObj?.loan_days && issueDate) {
      setReturnDueDate(addDaysIso(issueDate, Number(desigObj.loan_days)));
    }
  };

  const handleProgramLevelChange = (level) => {
    setSelectedProgramLevel(level);
    setSelectedDepartment('');
    setSelectedMemberId('');
    if (fieldErrors.memberId) {
      setFieldErrors((prev) => ({ ...prev, memberId: '' }));
    }
  };

  const handleDepartmentChange = (dept) => {
    setSelectedDepartment(dept);
    setSelectedMemberId('');
    if (fieldErrors.memberId) {
      setFieldErrors((prev) => ({ ...prev, memberId: '' }));
    }
  };

  const handleBookBarcodeDetected = async (scannedCode) => {
    setIsScannerOpen(false);
    setServerError('');
    setUnmatchedScanCode('');
    setScanNotice('');
    try {
      const matchedBook = await lookupBookByBarcode(scannedCode);
      if (matchedBook.available_quantity <= 0) {
        setServerError(
          `Scanned "${matchedBook.title}" (${matchedBook.barcode || matchedBook.isbn}), but 0 copies are currently available.`
        );
        return;
      }

      setBooks((prev) =>
        prev.some((b) => b.book_id === matchedBook.book_id) ? prev : [matchedBook, ...prev]
      );
      setSelectedBookId(String(matchedBook.book_id));
      setFieldErrors((prev) => ({ ...prev, bookId: '' }));
      setScanNotice(
        `Scanned and selected "${matchedBook.title}" (${matchedBook.barcode || matchedBook.isbn}).`
      );
    } catch (error) {
      if (error.response?.status === 404) {
        setUnmatchedScanCode(scannedCode);
        setServerError(
          `No book in your catalog matches '${scannedCode}' yet. Register this book in the catalog first, then issue it.`
        );
      } else {
        setServerError(
          error.response?.data?.detail || `Unable to look up scanned code '${scannedCode}'.`
        );
      }
    }
  };

  const validate = () => {
    const errors = {};
    if (!selectedMemberId) {
      errors.memberId = 'Please select an active member.';
    }
    if (!selectedBookId) {
      errors.bookId = 'Please select an available book.';
    }
    if (!issueDate) {
      errors.issueDate = 'Issue date is required.';
    }
    if (!returnDueDate) {
      errors.returnDueDate = 'Return due date is required.';
    } else if (issueDate && returnDueDate < issueDate) {
      errors.returnDueDate = 'Return due date cannot be earlier than the issue date.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    setUnmatchedScanCode('');

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await issueBook({
        member_id: Number(selectedMemberId),
        book_id: Number(selectedBookId),
        issue_date: issueDate,
        return_due_date: returnDueDate,
        notes: notes.trim() || null,
      });

      navigate('/issues', {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: `Issued "${created.book_title}" to ${created.member_name} (Issue #${created.issue_id}).`,
          },
        },
      });
    } catch (error) {
      const detail = error.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please review the entered fields.'
          : detail || 'Unable to complete book issue.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Issue Book">
      <div className="w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/issues"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>View All Issued Books</span>
          </Link>
        </div>

        {loadError && <NotificationBanner type="error" message={loadError} />}

        <div className="w-full bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 mb-6 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
                <BookCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#111827]">Issue Book to Member</h2>
                <p className="text-sm text-[#374151]">
                  Select Program Level (UG / PG / PhD / Diploma), Course / Department, Member, and Book.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E5E7EB] bg-[#F8F7F2] hover:bg-[#D1FAE5]/40 text-xs font-semibold text-[#047857] cursor-pointer shrink-0"
            >
              <ScanBarcode className="w-4 h-4" />
              <span>Scan Book Barcode / QR</span>
            </button>
          </div>

          {serverError && (
            <div className="mb-5 space-y-2">
              <NotificationBanner
                type="error"
                message={serverError}
                onDismiss={() => {
                  setServerError('');
                  setUnmatchedScanCode('');
                }}
              />
              {unmatchedScanCode && (
                <div className="flex justify-end">
                  <Link
                    to={buildAddBookRoute(unmatchedScanCode)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Book with &apos;{unmatchedScanCode}&apos;</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {scanNotice && (
            <div className="mb-5">
              <NotificationBanner
                type="success"
                message={scanNotice}
                onDismiss={() => setScanNotice('')}
              />
            </div>
          )}

          {isLoadingOptions ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#374151]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading members and available books...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Step 1-3: Full-Width Patron Cascading Selection */}
              <div className="p-5 rounded-xl bg-[#F8F7F2] border border-[#E5E7EB] space-y-4">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#047857] mb-2">
                    <GraduationCap className="w-4 h-4" />
                    1. Select Program Level
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PROGRAM_LEVEL_TABS.map((tab) => (
                      <button
                        key={tab.value || 'all'}
                        type="button"
                        onClick={() => handleProgramLevelChange(tab.value)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          selectedProgramLevel === tab.value
                            ? 'bg-[#047857] text-white shadow-xs'
                            : 'bg-white border border-[#E5E7EB] text-[#111827] hover:bg-[#D1FAE5]/40'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="department_select"
                      className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#047857] mb-2"
                    >
                      <Building2 className="w-4 h-4" />
                      2. Select Course / Department
                    </label>
                    <select
                      id="department_select"
                      value={selectedDepartment}
                      onChange={(e) => handleDepartmentChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                    >
                      <option value="">
                        All Departments ({availableDepartments.length})
                      </option>
                      {availableDepartments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="member_search_filter"
                      className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#047857] mb-2"
                    >
                      <span>Search Member</span>
                      <span className="text-[11px] font-medium text-[#374151] normal-case">
                        {filteredMembers.length} active matching
                      </span>
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#374151] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="member_search_filter"
                        type="text"
                        value={memberFilter}
                        onChange={(e) => setMemberFilter(e.target.value)}
                        placeholder="Quick search member by name, email, or ID..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="member_select"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#047857] mb-2"
                  >
                    3. Select Member <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    id="member_select"
                    value={selectedMemberId}
                    onChange={(e) => handleMemberSelect(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.memberId
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  >
                    <option value="">
                      {filteredMembers.length === 0
                        ? '-- No active members in this department --'
                        : '-- Choose a member --'}
                    </option>
                    {filteredMembers.map((member) => (
                      <option key={member.member_id} value={member.member_id}>
                        #{member.member_id} — {member.full_name} ({member.program_level} ·{' '}
                        {member.department} · Active loans: {member.active_issues_count})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.memberId && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.memberId}</p>
                  )}
                </div>
              </div>

              {/* Step 4: Full-Width Book Search & Selection */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="book_search_filter"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    Filter Available Books
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#374151] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="book_search_filter"
                      type="text"
                      value={bookFilter}
                      onChange={(e) => setBookFilter(e.target.value)}
                      placeholder="Filter by title, author, ISBN, or barcode..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="book_select"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    4. Select Available Book <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    id="book_select"
                    value={selectedBookId}
                    onChange={(e) => {
                      setSelectedBookId(e.target.value);
                      if (fieldErrors.bookId) {
                        setFieldErrors((prev) => ({ ...prev, bookId: '' }));
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.bookId
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  >
                    <option value="">-- Choose an available book --</option>
                    {filteredBooks.map((book) => (
                      <option key={book.book_id} value={book.book_id}>
                        {book.title} — {book.author} ({book.barcode || book.isbn} ·{' '}
                        {book.available_quantity} available)
                      </option>
                    ))}
                  </select>
                  {fieldErrors.bookId && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.bookId}</p>
                  )}
                </div>
              </div>

              {/* Dates & Notes Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="issue_date"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    Issue Date <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="issue_date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => {
                      setIssueDate(e.target.value);
                      if (fieldErrors.issueDate) {
                        setFieldErrors((prev) => ({ ...prev, issueDate: '' }));
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.issueDate
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  />
                  {fieldErrors.issueDate && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.issueDate}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="return_due_date"
                    className="block text-sm font-medium text-[#111827] mb-1.5"
                  >
                    Return Due Date <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="return_due_date"
                    type="date"
                    value={returnDueDate}
                    min={issueDate}
                    onChange={(e) => {
                      setReturnDueDate(e.target.value);
                      if (fieldErrors.returnDueDate) {
                        setFieldErrors((prev) => ({ ...prev, returnDueDate: '' }));
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.returnDueDate
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  />
                  {fieldErrors.returnDueDate && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.returnDueDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-[#111827] mb-1.5">
                    Notes (Optional)
                  </label>
                  <input
                    id="notes"
                    type="text"
                    maxLength={255}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional circulation remarks..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                  />
                </div>
              </div>

              {/* Compact Automatic ₹5/day Fine Policy Notice + Actions */}
              <div className="pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div
                  className={`px-3.5 py-2 rounded-lg border text-xs ${
                    overdueDaysIfPastDue > 0
                      ? 'bg-red-50 border-red-200 text-[#DC2626]'
                      : 'bg-[#F8F7F2] border-[#E5E7EB] text-[#374151]'
                  }`}
                >
                  {overdueDaysIfPastDue > 0 ? (
                    <span className="font-semibold">
                      Due date passed ({overdueDaysIfPastDue}d overdue) → Auto Fine:{' '}
                      {formatCurrency(accruedOverdueFine)} (₹5.00/day)
                    </span>
                  ) : (
                    <span>
                      Loan period: <strong className="text-[#111827]">{loanDurationDays} days</strong>{' '}
                      (Due {formatDate(returnDueDate)}). Automatic overdue fine:{' '}
                      <strong className="text-[#111827]">₹5.00/day</strong> if not returned on time.
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 shrink-0">
                  <Link
                    to="/issues"
                    className="px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F8F7F2]"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Issuing...</span>
                      </>
                    ) : (
                      <>
                        <BookCheck className="w-4 h-4" />
                        <span>Confirm Book Issue</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        title="Scan Book to Issue"
        onDetected={handleBookBarcodeDetected}
        onClose={() => setIsScannerOpen(false)}
      />
    </DashboardLayout>
  );
}
