import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Loader2, Pencil, Trash2 } from 'lucide-react';
import { BarcodeDisplay } from '../../components/BarcodeDisplay';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { deleteBook, fetchBookById } from '../../services/bookService';

/**
 * Detailed view for a single book including inventory counts, printable Code128 barcode,
 * edit navigation, and safe delete confirmation.
 */
export function BookDetailsPage() {
  const { bookId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [book, setBook] = useState(null);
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

    async function loadBook() {
      try {
        const data = await fetchBookById(bookId);
        if (!isCancelled) {
          setBook(data);
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error.response?.data?.detail || 'Book not found.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadBook();
    return () => {
      isCancelled = true;
    };
  }, [bookId]);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await deleteBook(bookId);
      navigate('/books', {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: response.message || 'Book deleted successfully.',
          },
        },
      });
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || 'Unable to delete this book.',
      });
      setIsDeleteOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Book Details">
      <div className="max-w-4xl space-y-5">
        <Link
          to="/books"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Books</span>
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
            <p className="text-sm">Loading book details...</p>
          </div>
        ) : errorMessage ? (
          <NotificationBanner type="error" message={errorMessage} />
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-[#D1FAE5] text-[#064E3B] shrink-0">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-[#6B7280]">
                      Book ID #{book.book_id}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        book.available_quantity > 0
                          ? 'bg-[#D1FAE5] text-[#064E3B]'
                          : 'bg-red-50 text-[#DC2626]'
                      }`}
                    >
                      {book.available_quantity > 0 ? 'Available' : 'Out of Stock'}
                    </span>
                  </div>
                  <h2 className="text-2xl font-semibold text-[#1F2937]">{book.title}</h2>
                  <p className="text-sm text-[#6B7280] mt-1">by {book.author}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  to={`/books/${book.book_id}/edit`}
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

            <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">ISBN</p>
                <p className="mt-1 font-mono font-medium text-[#1F2937]">{book.isbn}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Library Barcode
                </p>
                <p className="mt-1 font-mono font-medium text-[#047857]">
                  {book.barcode || `LIB-${String(book.book_id).padStart(6, '0')}`}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Category
                </p>
                <p className="mt-1 font-medium text-[#1F2937]">{book.category}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Shelf Location
                </p>
                <p className="mt-1 font-medium text-[#1F2937]">
                  {book.shelf_location || 'Not assigned'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Publisher
                </p>
                <p className="mt-1 font-medium text-[#1F2937]">
                  {book.publisher || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Published Year
                </p>
                <p className="mt-1 font-medium text-[#1F2937]">
                  {book.published_year || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Inventory
                </p>
                <p className="mt-1 font-medium text-[#1F2937]">
                  {book.available_quantity} available of {book.total_quantity} total (
                  {book.active_issued_count} currently issued)
                </p>
              </div>
            </div>

            <div className="px-6 sm:px-8 pb-6 sm:pb-8 border-t border-[#E5E7EB] pt-5 space-y-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium mb-2.5">
                  Scannable Barcode &amp; QR Label
                </p>
                <BarcodeDisplay
                  code={book.barcode || book.isbn}
                  title={book.title}
                  author={book.author}
                  shelfLocation={book.shelf_location}
                />
              </div>

              <div>
                <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">
                  Description
                </p>
                <p className="mt-2 text-sm text-[#1F2937] leading-relaxed">
                  {book.description || 'No description provided for this book.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={isDeleteOpen}
        title="Delete Book"
        message={
          book
            ? `Are you sure you want to delete "${book.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Book"
        isProcessing={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </DashboardLayout>
  );
}
