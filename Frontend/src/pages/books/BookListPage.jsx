import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Eye, Filter, Loader2, Pencil, Plus, ScanBarcode, Search, Trash2, X } from 'lucide-react';
import { BarcodeScannerModal } from '../../components/BarcodeScannerModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NotificationBanner } from '../../components/NotificationBanner';
import { Pagination } from '../../components/Pagination';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  deleteBook,
  fetchBookCategories,
  fetchBooks,
  lookupBookByBarcode,
} from '../../services/bookService';

/**
 * Book catalog page with live search, category/availability filtering,
 * barcode scan lookup, pagination, and delete confirmation.
 */
export function BookListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSearchParam = searchParams.get('search') || '';

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState(initialSearchParam);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearchParam.trim());
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedAvailability, setSelectedAvailability] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [isLoading, setIsLoading] = useState(true);
  const [notification, setNotification] = useState(() =>
    location.state?.notification || null
  );
  const [reloadTick, setReloadTick] = useState(0);

  const [bookToDelete, setBookToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [unmatchedScanCode, setUnmatchedScanCode] = useState('');

  // Clear router state notification once read so browser refresh doesn't replay it
  useEffect(() => {
    if (location.state?.notification) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  // Debounce search input before hitting the API
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let isCancelled = false;

    async function loadCategories() {
      try {
        const list = await fetchBookCategories();
        if (!isCancelled) {
          setCategories(list);
        }
      } catch {
        // Categories dropdown falls back gracefully if fetch fails
      }
    }

    loadCategories();
    return () => {
      isCancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    let isCancelled = false;

    async function loadBooks() {
      try {
        const data = await fetchBooks({
          search: debouncedSearch || undefined,
          category: selectedCategory || undefined,
          availability: selectedAvailability || undefined,
          page,
          page_size: pageSize,
        });
        if (!isCancelled) {
          setBooks(data.items);
          setTotal(data.total);
          setTotalPages(data.total_pages);
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load books from server.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadBooks();
    return () => {
      isCancelled = true;
    };
  }, [debouncedSearch, selectedCategory, selectedAvailability, page, reloadTick]);

  const handleCategoryChange = (value) => {
    setIsLoading(true);
    setSelectedCategory(value);
    setPage(1);
  };

  const handleAvailabilityChange = (value) => {
    setIsLoading(true);
    setSelectedAvailability(value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setIsLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('');
    setSelectedAvailability('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!bookToDelete) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await deleteBook(bookToDelete.book_id);
      setNotification({
        type: 'success',
        message: response.message || `Deleted "${bookToDelete.title}".`,
      });
      setBookToDelete(null);
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || 'Unable to delete this book.',
      });
      setBookToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBarcodeLookup = async (scannedCode) => {
    setIsScannerOpen(false);
    setUnmatchedScanCode('');
    try {
      const matchedBook = await lookupBookByBarcode(scannedCode);
      navigate(`/books/${matchedBook.book_id}`);
    } catch (error) {
      if (error.response?.status === 404) {
        setUnmatchedScanCode(scannedCode);
        setNotification({
          type: 'error',
          message: `No book in your catalog yet matches '${scannedCode}'. Click "Add Book with '${scannedCode}'" below to register it.`,
        });
      } else {
        setNotification({
          type: 'error',
          message: error.response?.data?.detail || `Unable to look up code '${scannedCode}'.`,
        });
      }
    }
  };

  const hasActiveFilters = Boolean(debouncedSearch || selectedCategory || selectedAvailability);

  return (
    <DashboardLayout pageTitle="Books">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Book Catalog</h2>
            <p className="text-sm text-[#374151] mt-0.5">
              Search, filter, and manage all library books and copy inventory.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] text-[#111827] text-sm font-semibold transition-colors cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4 text-[#047857]" />
              <span>Scan Barcode</span>
            </button>
            <Link
              to="/books/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Book</span>
            </Link>
          </div>
        </div>

        {notification && (
          <div className="space-y-2">
            <NotificationBanner
              type={notification.type}
              message={notification.message}
              onDismiss={() => {
                setNotification(null);
                setUnmatchedScanCode('');
              }}
            />
            {unmatchedScanCode && (
              <div className="flex justify-end">
                <Link
                  to={
                    /^(97[89]\d{10}|\d{9}[\dXx])$/.test(unmatchedScanCode.replace(/[-\s]/g, ''))
                      ? `/books/new?isbn=${encodeURIComponent(unmatchedScanCode.replace(/[-\s]/g, ''))}`
                      : `/books/new?barcode=${encodeURIComponent(unmatchedScanCode)}`
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Book with &apos;{unmatchedScanCode}&apos;</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Search and Filters */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setIsLoading(true);
                  setSearchInput(e.target.value);
                }}
                placeholder="Search by title, author, ISBN, or category..."
                aria-label="Search books"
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

            <div className="md:col-span-3 relative">
              <Filter className="w-4 h-4 text-[#374151] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                aria-label="Filter by category"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              >
                <option value="">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedAvailability}
                onChange={(e) => handleAvailabilityChange(e.target.value)}
                aria-label="Filter by availability"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              >
                <option value="">All Availability</option>
                <option value="available">Available Only</option>
                <option value="unavailable">Out of Stock (0 Available)</option>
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

        {/* Books Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#374151]">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
              <p className="text-sm">Loading books...</p>
            </div>
          ) : books.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#111827]">No books found</h3>
              <p className="text-sm text-[#374151] mt-1 max-w-md mx-auto">
                {hasActiveFilters
                  ? 'No catalog entries match your current search or filters.'
                  : 'Your library catalog is empty. Add your first book to get started.'}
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
                  to="/books/new"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#064E3B]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Book</span>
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
                      <th className="py-3.5 px-4">Title & Author</th>
                      <th className="py-3.5 px-4">ISBN</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Shelf</th>
                      <th className="py-3.5 px-4">Copies</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-sm">
                    {books.map((book) => {
                      const isAvailable = book.available_quantity > 0;
                      return (
                        <tr key={book.book_id} className="hover:bg-[#F8F7F2]/60 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-[#374151]">
                            #{book.book_id}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <Link
                              to={`/books/${book.book_id}`}
                              className="font-semibold text-[#111827] hover:text-[#047857] block truncate"
                            >
                              {book.title}
                            </Link>
                            <span className="text-xs text-[#374151] block truncate">
                              {book.author}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#111827]">
                            <span className="block">{book.isbn}</span>
                            {book.barcode && (
                              <span className="block text-[11px] text-[#047857]">{book.barcode}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-[#111827]">{book.category}</td>
                          <td className="py-3.5 px-4 text-[#374151]">
                            {book.shelf_location || '-'}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#111827]">
                            {book.available_quantity} / {book.total_quantity}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                isAvailable
                                  ? 'bg-[#D1FAE5] text-[#064E3B]'
                                  : 'bg-red-50 text-[#DC2626]'
                              }`}
                            >
                              {isAvailable ? 'Available' : 'Unavailable'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/books/${book.book_id}`}
                                title="View Details"
                                aria-label={`View ${book.title}`}
                                className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </Link>
                              <Link
                                to={`/books/${book.book_id}/edit`}
                                title="Edit Book"
                                aria-label={`Edit ${book.title}`}
                                className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setBookToDelete(book)}
                                title="Delete Book"
                                aria-label={`Delete ${book.title}`}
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
        isOpen={Boolean(bookToDelete)}
        title="Delete Book"
        message={
          bookToDelete
            ? `Are you sure you want to delete "${bookToDelete.title}" (ISBN: ${bookToDelete.isbn})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Book"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setBookToDelete(null)}
      />

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        title="Find Book by Barcode"
        onDetected={handleBarcodeLookup}
        onClose={() => setIsScannerOpen(false)}
      />
    </DashboardLayout>
  );
}
