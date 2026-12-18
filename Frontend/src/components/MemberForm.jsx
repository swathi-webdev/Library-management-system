import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Save } from 'lucide-react';
import { fetchMasterDepartments, fetchMasterDesignations } from '../services/masterService';
import { DepartmentQuickModal } from './DepartmentQuickModal';
import { NotificationBanner } from './NotificationBanner';

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Reusable validated patron form shared by AddMemberPage and EditMemberPage.
 * Populates Departments and Designations directly from the MySQL Master tables.
 */
export function MemberForm({
  initialData = null,
  submitLabel = 'Save Member',
  onSubmit,
  onCancel,
  serverError = '',
  onClearServerError,
}) {
  const [formData, setFormData] = useState({
    full_name: initialData?.full_name ?? '',
    email: initialData?.email ?? '',
    phone_number: initialData?.phone_number ?? '',
    designation: initialData?.designation ?? '',
    program_level: initialData?.program_level ?? 'UG',
    department: initialData?.department ?? '',
    address: initialData?.address ?? '',
    registration_date: initialData?.registration_date ?? getTodayIsoDate(),
    membership_status: initialData?.membership_status ?? 'active',
  });

  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadMasters() {
      try {
        const [deptList, desigList] = await Promise.all([
          fetchMasterDepartments(true),
          fetchMasterDesignations(true),
        ]);
        if (!isCancelled) {
          setDepartments(deptList);
          setDesignations(desigList);
        }
      } catch {
        // Masters fall back gracefully if unavailable
      }
    }

    loadMasters();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleDesignationChange = (selectedName) => {
    const matched = designations.find((item) => item.name === selectedName);
    const nextLevel = matched ? matched.program_level : formData.program_level;
    const levelDepts = ['UG', 'PG', 'PhD', 'Diploma'].includes(nextLevel)
      ? departments.filter((d) => d.program_level === nextLevel)
      : departments;
    const stillValid = levelDepts.some((d) => d.name === formData.department);
    setFormData((prev) => ({
      ...prev,
      designation: selectedName,
      program_level: nextLevel,
      department: stillValid ? prev.department : '',
    }));
  };

  const handleProgramLevelChange = (nextLevel) => {
    const levelDepts = ['UG', 'PG', 'PhD', 'Diploma'].includes(nextLevel)
      ? departments.filter((d) => d.program_level === nextLevel)
      : departments;
    const stillValid = levelDepts.some((d) => d.name === formData.department);
    setFormData((prev) => ({
      ...prev,
      program_level: nextLevel,
      department: stillValid ? prev.department : '',
    }));
    if (fieldErrors.department && !stillValid) {
      setFieldErrors((prev) => ({ ...prev, department: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.full_name.trim() || formData.full_name.trim().length < 2) {
      errors.full_name = 'Full name must be at least 2 characters.';
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    const digits = formData.phone_number.replace(/\D/g, '');
    if (digits.length < 7) {
      errors.phone_number = 'Phone number must contain at least 7 digits.';
    }
    if (!formData.department.trim()) {
      errors.department = 'Department is required.';
    }
    if (!formData.registration_date) {
      errors.registration_date = 'Registration date is required.';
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
      full_name: formData.full_name.trim(),
      email: formData.email.trim().toLowerCase(),
      phone_number: formData.phone_number.trim(),
      designation: formData.designation.trim() || null,
      program_level: formData.program_level,
      department: formData.department.trim(),
      address: formData.address.trim() || null,
      registration_date: formData.registration_date,
      membership_status: formData.membership_status,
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

  // Filter active departments to match selected UG / PG / PhD / Diploma level
  const levelFilteredDepartments = ['UG', 'PG', 'PhD', 'Diploma'].includes(formData.program_level)
    ? departments.filter((d) => d.program_level === formData.program_level)
    : departments;

  // Ensure an existing custom department/designation remains selectable during edits
  const hasDepartmentOption =
    !formData.department || levelFilteredDepartments.some((d) => d.name === formData.department);
  const hasDesignationOption =
    !formData.designation || designations.some((d) => d.name === formData.designation);

  return (
    <>
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <NotificationBanner type="error" message={serverError} onDismiss={onClearServerError} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="md:col-span-2">
          <label htmlFor="full_name" className="block text-sm font-medium text-[#111827] mb-1.5">
            Full Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="full_name"
            type="text"
            value={formData.full_name}
            onChange={(e) => handleFieldChange('full_name', e.target.value)}
            placeholder="e.g., Aarav Sharma"
            className={inputClass(fieldErrors.full_name)}
          />
          {fieldErrors.full_name && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.full_name}</p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-[#111827] mb-1.5">
            Email Address <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            placeholder="e.g., member@college.edu"
            className={inputClass(fieldErrors.email)}
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>}
        </div>

        <div>
          <label
            htmlFor="phone_number"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Phone Number <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="phone_number"
            type="tel"
            value={formData.phone_number}
            onChange={(e) => handleFieldChange('phone_number', e.target.value)}
            placeholder="e.g., +91-9876543210"
            className={inputClass(fieldErrors.phone_number)}
          />
          {fieldErrors.phone_number && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone_number}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="designation" className="block text-sm font-medium text-[#111827]">
              Designation (Master)
            </label>
            <Link
              to="/masters/designations"
              className="text-xs font-medium text-[#047857] hover:underline"
            >
              Manage
            </Link>
          </div>
          <select
            id="designation"
            value={formData.designation}
            onChange={(e) => handleDesignationChange(e.target.value)}
            className={inputClass(false)}
          >
            <option value="">-- Select Designation --</option>
            {!hasDesignationOption && (
              <option value={formData.designation}>{formData.designation}</option>
            )}
            {designations.map((desig) => (
              <option key={desig.designation_id} value={desig.name}>
                {desig.name} ({desig.program_level} • {desig.max_books_allowed} books /{' '}
                {desig.loan_days}d)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="program_level"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Program Level <span className="text-[#DC2626]">*</span>
          </label>
          <select
            id="program_level"
            value={formData.program_level}
            onChange={(e) => handleProgramLevelChange(e.target.value)}
            className={inputClass(false)}
          >
            <option value="UG">UG (B.Sc / B.Com / BCA / B.A)</option>
            <option value="PG">PG (M.Sc / M.Com / MCA / M.A)</option>
            <option value="PhD">PhD (Doctoral Research)</option>
            <option value="Diploma">Diploma (DCA / PGDCA)</option>
            <option value="Faculty">Faculty</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="department" className="block text-sm font-medium text-[#111827]">
              Course / Department ({formData.program_level}) <span className="text-[#DC2626]">*</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDeptModalOpen(true)}
                title="Add new UG/PG/PhD/Diploma department"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D1FAE5] hover:bg-[#6EE7B7]/60 text-[#064E3B] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
              <Link
                to="/masters/departments"
                className="text-xs font-medium text-[#047857] hover:underline"
              >
                Manage
              </Link>
            </div>
          </div>
          <select
            id="department"
            value={formData.department}
            onChange={(e) => handleFieldChange('department', e.target.value)}
            className={inputClass(fieldErrors.department)}
          >
            <option value="">-- Select {formData.program_level} Course / Department --</option>
            {!hasDepartmentOption && (
              <option value={formData.department}>{formData.department}</option>
            )}
            {levelFilteredDepartments.map((dept) => (
              <option key={dept.department_id} value={dept.name}>
                {dept.name}
                {dept.code ? ` (${dept.code})` : ''}
              </option>
            ))}
          </select>
          {fieldErrors.department && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.department}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="registration_date"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Registration Date <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id="registration_date"
            type="date"
            value={formData.registration_date}
            onChange={(e) => handleFieldChange('registration_date', e.target.value)}
            className={inputClass(fieldErrors.registration_date)}
          />
          {fieldErrors.registration_date && (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.registration_date}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="membership_status"
            className="block text-sm font-medium text-[#111827] mb-1.5"
          >
            Membership Status <span className="text-[#DC2626]">*</span>
          </label>
          <select
            id="membership_status"
            value={formData.membership_status}
            onChange={(e) => handleFieldChange('membership_status', e.target.value)}
            className={inputClass(false)}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="address" className="block text-sm font-medium text-[#111827] mb-1.5">
            Address
          </label>
          <textarea
            id="address"
            rows={3}
            value={formData.address}
            onChange={(e) => handleFieldChange('address', e.target.value)}
            placeholder="Street address, city..."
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

    {isDeptModalOpen && (
      <DepartmentQuickModal
        defaultProgramLevel={formData.program_level || 'UG'}
        onSaved={(saved) => {
          setDepartments((prev) =>
            prev.some((d) => d.department_id === saved.department_id) ? prev : [...prev, saved]
          );
          setFormData((prev) => ({
            ...prev,
            program_level: saved.program_level || prev.program_level,
            department: saved.name,
          }));
          setFieldErrors((prev) => ({ ...prev, department: '' }));
          setIsDeptModalOpen(false);
        }}
        onClose={() => setIsDeptModalOpen(false)}
      />
    )}
    </>
  );
}
