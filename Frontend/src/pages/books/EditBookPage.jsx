import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Pencil } from 'lucide-react';
import { BookForm } from '../../components/BookForm';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchBookById, updateBook } from '../../services/bookService';

/**
 * Page for loading and editing an existing book's metadata and copy counts.
 */
export function EditBookPage() {
  const { bookId } = useParams();
  const navigate = useNavigate();

  const [book, setBook] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');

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
          setLoadError(error.response?.data?.detail || 'Unable to load book details.');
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

  const handleUpdateBook = async (payload) => {
    setServerError('');
    try {
      const updated = await updateBook(bookId, payload);
      navigate(`/books/${bookId}`, {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: `Book "${updated.title}" updated successfully.`,
          },
        },
      });
    } catch (error) {
      const detail = error.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please review the entered fields.'
          : detail || 'Unable to update book.'
      );
    }
  };

  return (
    <DashboardLayout pageTitle="Edit Book">
      <div className="max-w-3xl space-y-5">
        <Link
          to={`/books/${bookId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Book Details</span>
        </Link>

        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
              <Loader2 className="w-6 h-6 animate-spin text-[#047857]" />
              <p className="text-sm">Loading book record...</p>
            </div>
          ) : loadError ? (
            <NotificationBanner type="error" message={loadError} />
          ) : (
            <>
              <div className="flex items-center gap-3 pb-5 mb-6 border-b border-[#E5E7EB]">
                <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-[#1F2937]">
                    Edit Book #{book.book_id}
                  </h2>
                  <p className="text-sm text-[#6B7280]">{book.title}</p>
                </div>
              </div>

              <BookForm
                initialData={book}
                isEditMode
                submitLabel="Save Changes"
                onSubmit={handleUpdateBook}
                onCancel={() => navigate(`/books/${bookId}`)}
                serverError={serverError}
                onClearServerError={() => setServerError('')}
              />
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
