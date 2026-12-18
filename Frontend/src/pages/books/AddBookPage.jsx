import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookPlus } from 'lucide-react';
import { BookForm } from '../../components/BookForm';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { createBook } from '../../services/bookService';

/**
 * Page for adding a new book to the catalog via BookForm.
 * Pre-fills ISBN or barcode when opened from an unmatched barcode/QR scan.
 */
export function AddBookPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState('');

  const initialIsbn = searchParams.get('isbn') || '';
  const initialBarcode = searchParams.get('barcode') || '';
  const prefillData =
    initialIsbn || initialBarcode
      ? { isbn: initialIsbn, barcode: initialBarcode }
      : null;

  const handleCreateBook = async (payload) => {
    setServerError('');
    try {
      const created = await createBook(payload);
      navigate('/books', {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: `Book "${created.title}" added to the catalog.`,
          },
        },
      });
    } catch (error) {
      const detail = error.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please review the entered fields.'
          : detail || 'Unable to save book. Please try again.'
      );
    }
  };

  return (
    <DashboardLayout pageTitle="Add Book">
      <div className="max-w-3xl space-y-5">
        <Link
          to="/books"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Books</span>
        </Link>

        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-5 mb-6 border-b border-[#E5E7EB]">
            <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
              <BookPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111827]">Add New Book</h2>
              <p className="text-sm text-[#374151]">
                Register a book title, ISBN, shelf location, and copy quantity.
              </p>
            </div>
          </div>

          <BookForm
            initialData={prefillData}
            submitLabel="Add Book"
            onSubmit={handleCreateBook}
            onCancel={() => navigate('/books')}
            serverError={serverError}
            onClearServerError={() => setServerError('')}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
