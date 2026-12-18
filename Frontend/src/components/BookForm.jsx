import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Save, ScanBarcode } from 'lucide-react';
import { fetchMasterCategories } from '../services/masterService';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { CategoryQuickModal } from './CategoryQuickModal';
import { NotificationBanner } from './NotificationBanner';

const COMMON_CATEGORIES = [
  'Computer Science',
  'Mathematics',
  'Science',
  'History',
  'Literature',
  'Psychology',
  'Economics',
  'Reference',
];

/**
 * Reusable validated book form shared by AddBookPage and EditBookPage.
 * Supports ISBN/quantity validation and scanning a barcode into the form.
 */
export function BookForm({
  initialData = null,
  isEditMode = false,
  submitLabel = 'Save Book',
  onSubmit,
  onCancel,
  serverError = '',
  onClearServerError,
}) {
  const [formData, setFormData] = useState({
    isbn: initialData?.isbn ?? '',
    barcode: initialData?.barcode ?? '',
    title: initialData?.title ?? '',
    author: initialData?.author ?? '',
    category: initialData?.category ?? '',
    publisher: initialData?.publisher ?? '',
    published_year: initialData?.published_year ? String(initialData.published_year) : '',
    total_quantity: initialData?.total_quantity ? String(initialData.total_quantity) : '1',
    available_quantity:
      initialData?.available_quantity !== undefined && initialData?.available_quantity !== null
        ? String(initialData.available_quantity)
        : '1',
    shelf_location: initialData?.shelf_location ?? '',
    description: initialData?.description ?? '',
  });

  const [isAvailableManuallyEdited, setIsAvailableManuallyEdited] = useState(isEditMode);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [masterCategories, setMasterCategories] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadCategories() {
      try {
        const list = await fetchMasterCategories(true);
        if (!isCancelled) {
          setMasterCategories(list);
        }
      } catch {
        // Fall back to COMMON_CATEGORIES when master fetch fails
      }
    }

    loadCategories();
    return () => {
      isCancelled = true;
    };
  }, []);

  const activeIssuedCount = Number(initialData?.active_issued_count || 0);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      if (!isEditMode && field === 'total_quantity' && !isAvailableManuallyEdited) {
        updated.available_quantity = value;
      }
      return updated;
    });

    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    const cleanedIsbn = formData.isbn.replace(/[-\s]/g, '');

    if (!formData.isbn.trim()) {
      errors.isbn = 'ISBN is required.';
    } else if (cleanedIsbn.length !== 10 && cleanedIsbn.length !== 13) {
      errors.isbn = 'ISBN must be 10 or 13 characters (excluding hyphens).';
    } else if (!/^[0-9X]+$/i.test(cleanedIsbn)) {
      errors.isbn = 'ISBN may only contain digits, hyphens, or X.';
    }

    if (!formData.title.trim()) {
      errors.title = 'Book title is required.';
    }
    if (!formData.author.trim()) {
      errors.author = 'Author name is required.';
    }
    if (!formData.category.trim()) {
      errors.category = 'Category is required.';
    }

    if (formData.published_year.trim()) {
      const yearNum = Number(formData.published_year);
      if (!Number.isInteger(yearNum) || yearNum < 1450 || yearNum > 2100) {
        errors.published_year = 'Enter a valid year between 1450 and 2100.';
      }
    }

    const totalQty = Number(formData.total_quantity);
    if (!Number.isInteger(totalQty) || totalQty < 1) {
      errors.total_quantity = 'Total quantity must be at least 1.';
    } else if (isEditMode && totalQty < activeIssuedCount) {
      errors.total_quantity = `Total quantity cannot be less than currently issued copies (${activeIssuedCount}).`;
    }

    const availQty = Number(formData.available_quantity);
    if (formData.available_quantity === '' || !Number.isInteger(availQty) || availQty < 0) {
      errors.available_quantity = 'Available quantity must be 0 or greater.';
    } else if (Number.isInteger(totalQty) && availQty > totalQty) {
      errors.available_quantity = 'Available quantity cannot exceed total quantity.';
    } else if (isEditMode && Number.isInteger(totalQty) && availQty > totalQty - activeIssuedCount) {
      errors.available_quantity = `Available quantity cannot exceed ${totalQty - activeIssuedCount} (${activeIssuedCount} issued).`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) {
      return;
    }

    const payload = {
      isbn: formData.isbn.trim(),
      barcode: formData.barcode.trim() || null,
      title: formData.title.trim(),
      author: formData.author.trim(),
      category: formData.category.trim(),
      publisher: formData.publisher.trim() || null,
      published_year: formData.published_year.trim() ? Number(formData.published_year) : null,
      total_quantity: Number(formData.total_quantity),
      available_quantity: Number(formData.available_quantity),
      shelf_location: formData.shelf_location.trim() || null,
      description: formData.description.trim() || null,
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 rounded-lg border text-sm text-[#111827] bg-white focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-[#DC2626] focus:ring-red-200'
        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
    }`;

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {serverError && (
          <NotificationBanner type="error" message={serverError} onDismiss={onClearServerError} />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="isbn" className="block text-sm font-medium text-[#111827] mb-1.5">
              ISBN <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="isbn"
              type="text"
              value={formData.isbn}
              onChange={(e) => handleFieldChange('isbn', e.target.value)}
              placeholder="e.g., 9780132350884"
              className={inputClass(fieldErrors.isbn)}
            />
            {fieldErrors.isbn && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.isbn}</p>}
          </div>

          <div>
            <label htmlFor="barcode" className="block text-sm font-medium text-[#111827] mb-1.5">
              Library Barcode
            </label>
            <div className="flex gap-2">
              <input
                id="barcode"
                type="text"
                value={formData.barcode}
                onChange={(e) => handleFieldChange('barcode', e.target.value)}
                placeholder="Auto-generated if blank (LIB-XXXXXX)"
                className={`${inputClass(false)} font-mono`}
              />
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                title="Scan Barcode"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F8F7F2] hover:bg-[#D1FAE5]/40 text-xs font-semibold text-[#047857] shrink-0 cursor-pointer"
              >
                <ScanBarcode className="w-4 h-4" />
                <span>Scan</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="category" className="block text-sm font-medium text-[#111827]">
                Category (Master) <span className="text-[#DC2626]">*</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  title="Add new Book Category"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D1FAE5] hover:bg-[#6EE7B7]/60 text-[#064E3B] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
                <Link
                  to="/masters/categories"
                  className="text-xs font-medium text-[#047857] hover:underline"
                >
                  Manage
                </Link>
              </div>
            </div>
          <input
            id="category"
            type="text"
            list="book-category-suggestions"
            value={formData.category}
            onChange={(e) => handleFieldChange('category', e.target.value)}
            placeholder="e.g., Computer Science"
            className={inputClass(fieldErrors.category)}
          />
          <datalist id="book-category-suggestions">
            {(masterCategories.length > 0
              ? masterCategories.map((c) => c.name)
              : COMMON_CATEGORIES
            ).map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {fieldErrors.category && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.category}</p>
          )}
        </div>

        <div className="md:col-span-2">
          <label htmlFor="title" className="block text-sm font-medium text-[#111827] mb-1.5">
            Book Title <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="title"
            type="text"
            value={formData.title}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            placeholder="Enter full book title"
            className={inputClass(fieldErrors.title)}
          />
          {fieldErrors.title && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.title}</p>}
        </div>

        <div>
          <label htmlFor="author" className="block text-sm font-medium text-[#111827] mb-1.5">
            Author <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="author"
            type="text"
            value={formData.author}
            onChange={(e) => handleFieldChange('author', e.target.value)}
            placeholder="e.g., Robert C. Martin"
            className={inputClass(fieldErrors.author)}
          />
          {fieldErrors.author && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.author}</p>
          )}
        </div>

        <div>
          <label htmlFor="publisher" className="block text-sm font-medium text-[#111827] mb-1.5">
            Publisher
          </label>
          <input
            id="publisher"
            type="text"
            value={formData.publisher}
            onChange={(e) => handleFieldChange('publisher', e.target.value)}
            placeholder="e.g., Prentice Hall"
            className={inputClass(false)}
          />
        </div>

        <div>
          <label
            htmlFor="published_year"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Published Year
          </label>
          <input
            id="published_year"
            type="number"
            min="1450"
            max="2100"
            value={formData.published_year}
            onChange={(e) => handleFieldChange('published_year', e.target.value)}
            placeholder="e.g., 2008"
            className={inputClass(fieldErrors.published_year)}
          />
          {fieldErrors.published_year && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.published_year}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="shelf_location"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Shelf Location
          </label>
          <input
            id="shelf_location"
            type="text"
            value={formData.shelf_location}
            onChange={(e) => handleFieldChange('shelf_location', e.target.value)}
            placeholder="e.g., CS-A1"
            className={inputClass(false)}
          />
        </div>

        <div>
          <label
            htmlFor="total_quantity"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Total Quantity <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="total_quantity"
            type="number"
            min={isEditMode ? Math.max(1, activeIssuedCount) : 1}
            value={formData.total_quantity}
            onChange={(e) => handleFieldChange('total_quantity', e.target.value)}
            className={inputClass(fieldErrors.total_quantity)}
          />
          {fieldErrors.total_quantity && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.total_quantity}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="available_quantity"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Available Quantity <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="available_quantity"
            type="number"
            min="0"
            value={formData.available_quantity}
            onChange={(e) => {
              setIsAvailableManuallyEdited(true);
              handleFieldChange('available_quantity', e.target.value);
            }}
            className={inputClass(fieldErrors.available_quantity)}
          />
          {isEditMode && activeIssuedCount > 0 && (
            <p className="mt-1 text-xs text-[#374151]">
              {activeIssuedCount} copy/copies are currently issued to members.
            </p>
          )}
          {fieldErrors.available_quantity && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.available_quantity}</p>
          )}
        </div>

        <div className="md:col-span-2">
          <label htmlFor="description" className="block text-sm font-medium text-[#111827] mb-1.5">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            value={formData.description}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            placeholder="Brief synopsis or notes about this book..."
            className={inputClass(false)}
          />
        </div>
      </div>

      <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F8F7F2] disabled:opacity-60 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      </div>
      </form>

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        title="Scan Barcode into Book Form"
        onDetected={(code) => {
          handleFieldChange('barcode', code);
          setIsScannerOpen(false);
        }}
        onClose={() => setIsScannerOpen(false)}
      />

      {isCategoryModalOpen && (
        <CategoryQuickModal
          onSaved={(saved) => {
            setMasterCategories((prev) =>
              prev.some((c) => c.category_id === saved.category_id) ? prev : [...prev, saved]
            );
            handleFieldChange('category', saved.name);
            setIsCategoryModalOpen(false);
          }}
          onClose={() => setIsCategoryModalOpen(false)}
        />
      )}
    </>
  );
}
