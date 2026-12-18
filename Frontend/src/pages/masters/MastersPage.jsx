import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  FolderKanban,
  GraduationCap,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DepartmentQuickModal } from '../../components/DepartmentQuickModal';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  createMasterCategory,
  createMasterDesignation,
  deleteMasterCategory,
  deleteMasterDepartment,
  deleteMasterDesignation,
  fetchMastersOverview,
  updateMasterCategory,
  updateMasterDesignation,
} from '../../services/masterService';

const SUBPAGE_CONFIG = {
  departments: {
    pageTitle: 'Departments & Courses Master',
    heading: 'UG / PG Departments & Courses Master',
    subtitle:
      'Manage degree courses by program level (UG: B.Sc, B.Com, BCA · PG: M.Sc, M.Com, MCA) for member registration.',
  },
  designations: {
    pageTitle: 'Designations Master',
    heading: 'Designations Master',
    subtitle:
      'Manage patron designations (UG Student, PG Student, Professor) with default program levels and loan limits.',
  },
  categories: {
    pageTitle: 'Book Categories Master',
    heading: 'Book Categories Master',
    subtitle: 'Manage catalog subject categories and shelf prefixes used when adding books.',
  },
};

/**
 * Shared Master Module view powering the 3 dedicated Master subpages:
 * - /masters/departments (Departments Master)
 * - /masters/designations (Designations Master)
 * - /masters/categories (Book Categories Master)
 */
export function MastersPage({ section = 'departments' }) {
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [categories, setCategories] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [notification, setNotification] = useState(null);

  // Modal editor state shared across Departments, Designations, and Categories subpages
  const [deptLevelFilter, setDeptLevelFilter] = useState('');
  const [modalMode, setModalMode] = useState(null); // { type, item }
  const [formState, setFormState] = useState({});
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState(null); // { type, id, label }
  const [isDeleting, setIsDeleting] = useState(false);

  const meta = SUBPAGE_CONFIG[section] || SUBPAGE_CONFIG.departments;

  useEffect(() => {
    let isCancelled = false;

    async function loadMasters() {
      try {
        const data = await fetchMastersOverview();
        if (!isCancelled) {
          setDepartments(data.departments);
          setDesignations(data.designations);
          setCategories(data.categories);
        }
      } catch (error) {
        if (!isCancelled) {
          setNotification({
            type: 'error',
            message: error.response?.data?.detail || 'Failed to load Master records.',
          });
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadMasters();
    return () => {
      isCancelled = true;
    };
  }, [reloadTick]);

  const openCreateModal = (type) => {
    setModalError('');
    if (type === 'departments') {
      setFormState({ name: '', program_level: 'UG', code: '', description: '', is_active: true });
    } else if (type === 'designations') {
      setFormState({
        name: '',
        program_level: 'UG',
        max_books_allowed: '3',
        loan_days: '14',
        is_active: true,
      });
    } else {
      setFormState({ name: '', shelf_prefix: '', description: '', is_active: true });
    }
    setModalMode({ type, item: null });
  };

  const openEditModal = (type, item) => {
    setModalError('');
    if (type === 'departments') {
      setFormState({
        name: item.name,
        program_level: item.program_level || 'UG',
        code: item.code || '',
        description: item.description || '',
        is_active: item.is_active,
      });
    } else if (type === 'designations') {
      setFormState({
        name: item.name,
        program_level: item.program_level,
        max_books_allowed: String(item.max_books_allowed),
        loan_days: String(item.loan_days),
        is_active: item.is_active,
      });
    } else {
      setFormState({
        name: item.name,
        shelf_prefix: item.shelf_prefix || '',
        description: item.description || '',
        is_active: item.is_active,
      });
    }
    setModalMode({ type, item });
  };

  const handleSaveMaster = async (event) => {
    event.preventDefault();
    if (!modalMode) {
      return;
    }

    const trimmedName = (formState.name || '').trim();
    if (trimmedName.length < 2) {
      setModalError('Name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    setModalError('');
    try {
      const { type, item } = modalMode;
      if (type === 'departments') {
        const payload = {
          name: trimmedName,
          program_level: formState.program_level || 'UG',
          code: (formState.code || '').trim() || null,
          description: (formState.description || '').trim() || null,
          is_active: Boolean(formState.is_active),
        };
        if (item) {
          await updateMasterDepartment(item.department_id, payload);
        } else {
          await createMasterDepartment(payload);
        }
      } else if (type === 'designations') {
        const payload = {
          name: trimmedName,
          program_level: formState.program_level || 'UG',
          max_books_allowed: Number(formState.max_books_allowed) || 3,
          loan_days: Number(formState.loan_days) || 14,
          is_active: Boolean(formState.is_active),
        };
        if (item) {
          await updateMasterDesignation(item.designation_id, payload);
        } else {
          await createMasterDesignation(payload);
        }
      } else {
        const payload = {
          name: trimmedName,
          shelf_prefix: (formState.shelf_prefix || '').trim() || null,
          description: (formState.description || '').trim() || null,
          is_active: Boolean(formState.is_active),
        };
        if (item) {
          await updateMasterCategory(item.category_id, payload);
        } else {
          await createMasterCategory(payload);
        }
      }

      setNotification({
        type: 'success',
        message: `${item ? 'Updated' : 'Created'} "${trimmedName}" successfully.`,
      });
      setModalMode(null);
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setModalError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify the entered fields.'
          : detail || 'Unable to save master record.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'departments') {
        await deleteMasterDepartment(deleteTarget.id);
      } else if (deleteTarget.type === 'designations') {
        await deleteMasterDesignation(deleteTarget.id);
      } else {
        await deleteMasterCategory(deleteTarget.id);
      }
      setNotification({
        type: 'success',
        message: `Deleted "${deleteTarget.label}" from masters.`,
      });
      setDeleteTarget(null);
      setIsLoading(true);
      setReloadTick((prev) => prev + 1);
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.detail || 'Unable to delete this master record.',
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const subpageNavLinks = [
    {
      id: 'departments',
      label: 'Departments',
      count: departments.length,
      to: '/masters/departments',
      icon: Building2,
    },
    {
      id: 'designations',
      label: 'Designations',
      count: designations.length,
      to: '/masters/designations',
      icon: GraduationCap,
    },
    {
      id: 'categories',
      label: 'Book Categories',
      count: categories.length,
      to: '/masters/categories',
      icon: FolderKanban,
    },
  ];

  return (
    <DashboardLayout pageTitle={meta.pageTitle}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#047857]" />
              <h2 className="text-xl font-bold text-[#111827]">{meta.heading}</h2>
            </div>
            <p className="text-sm text-[#374151] mt-0.5">{meta.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(section)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>
              {section === 'departments'
                ? 'Add Department'
                : section === 'designations'
                  ? 'Add Designation'
                  : 'Add Category'}
            </span>
          </button>
        </div>

        {/* Master Subpage Navigation Tabs */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-2 flex flex-wrap gap-1.5">
          {subpageNavLinks.map((item) => {
            const TabIcon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  section === item.id
                    ? 'bg-[#047857] text-white'
                    : 'text-[#374151] hover:bg-[#F8F7F2] hover:text-[#111827]'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] ${
                    section === item.id ? 'bg-white/20 text-white' : 'bg-[#F8F7F2] text-[#111827]'
                  }`}
                >
                  {item.count}
                </span>
              </Link>
            );
          })}
        </div>

        {notification && (
          <NotificationBanner
            type={notification.type}
            message={notification.message}
            onDismiss={() => setNotification(null)}
          />
        )}

        {isLoading ? (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm py-16 flex flex-col items-center justify-center gap-3 text-[#374151]">
            <Loader2 className="w-7 h-7 animate-spin text-[#047857]" />
            <p className="text-sm">Loading master data...</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
            {section === 'departments' ? (
              <div>
                <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F8F7F2]/60 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#374151]">
                    Filter by Program Level:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { value: '', label: 'All Levels' },
                      { value: 'UG', label: 'UG (B.Sc / B.Com / BCA)' },
                      { value: 'PG', label: 'PG (M.Sc / M.Com / MCA)' },
                      { value: 'PhD', label: 'PhD (Ph.D)' },
                      { value: 'Diploma', label: 'Diploma (DCA / PGDCA)' },
                      { value: 'Faculty', label: 'Faculty' },
                      { value: 'Other', label: 'Other' },
                    ].map((lvl) => (
                      <button
                        key={lvl.value || 'all'}
                        type="button"
                        onClick={() => setDeptLevelFilter(lvl.value)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          deptLevelFilter === lvl.value
                            ? 'bg-[#047857] text-white'
                            : 'bg-white border border-[#E5E7EB] text-[#374151] hover:text-[#111827]'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                        <th className="py-3.5 px-4">Code</th>
                        <th className="py-3.5 px-4">Level</th>
                        <th className="py-3.5 px-4">Course / Department</th>
                        <th className="py-3.5 px-4">Description</th>
                        <th className="py-3.5 px-4">Members</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {departments
                        .filter(
                          (dept) => !deptLevelFilter || dept.program_level === deptLevelFilter
                        )
                        .map((dept) => (
                          <tr key={dept.department_id} className="hover:bg-[#F8F7F2]/60">
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#047857]">
                              {dept.code || '-'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-[#D1FAE5] text-[#064E3B]">
                                {dept.program_level || 'UG'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#111827]">{dept.name}</td>
                            <td className="py-3.5 px-4 text-xs text-[#374151]">
                              {dept.description || '-'}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#111827]">
                              {dept.member_count}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  dept.is_active
                                    ? 'bg-[#D1FAE5] text-[#064E3B]'
                                    : 'bg-gray-100 text-[#374151]'
                                }`}
                              >
                                {dept.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal('departments', dept)}
                                  className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 cursor-pointer"
                                  title="Edit Department"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'departments',
                                      id: dept.department_id,
                                      label: dept.name,
                                    })
                                  }
                                  className="p-2 rounded-lg text-[#374151] hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                                  title="Delete Department"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : section === 'designations' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                      <th className="py-3.5 px-4">Designation</th>
                      <th className="py-3.5 px-4">Program Level</th>
                      <th className="py-3.5 px-4">Max Books</th>
                      <th className="py-3.5 px-4">Loan Days</th>
                      <th className="py-3.5 px-4">Members</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {designations.map((desig) => (
                      <tr key={desig.designation_id} className="hover:bg-[#F8F7F2]/60">
                        <td className="py-3.5 px-4 font-semibold text-[#111827]">{desig.name}</td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex px-2.5 py-0.5 rounded text-xs font-semibold bg-[#D1FAE5] text-[#064E3B]">
                            {desig.program_level}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[#111827]">{desig.max_books_allowed}</td>
                        <td className="py-3.5 px-4 text-[#111827]">{desig.loan_days} days</td>
                        <td className="py-3.5 px-4 font-medium text-[#111827]">
                          {desig.member_count}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              desig.is_active
                                ? 'bg-[#D1FAE5] text-[#064E3B]'
                                : 'bg-gray-100 text-[#374151]'
                            }`}
                          >
                            {desig.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal('designations', desig)}
                              className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 cursor-pointer"
                              title="Edit Designation"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'designations',
                                  id: desig.designation_id,
                                  label: desig.name,
                                })
                              }
                              className="p-2 rounded-lg text-[#374151] hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                              title="Delete Designation"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                      <th className="py-3.5 px-4">Category Name</th>
                      <th className="py-3.5 px-4">Shelf Prefix</th>
                      <th className="py-3.5 px-4">Description</th>
                      <th className="py-3.5 px-4">Books</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {categories.map((cat) => (
                      <tr key={cat.category_id} className="hover:bg-[#F8F7F2]/60">
                        <td className="py-3.5 px-4 font-semibold text-[#111827]">
                          <span className="inline-flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-[#047857]" />
                            {cat.name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#047857]">
                          {cat.shelf_prefix || '-'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#374151]">
                          {cat.description || '-'}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#111827]">{cat.book_count}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              cat.is_active
                                ? 'bg-[#D1FAE5] text-[#064E3B]'
                                : 'bg-gray-100 text-[#374151]'
                            }`}
                          >
                            {cat.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal('categories', cat)}
                              className="p-2 rounded-lg text-[#374151] hover:text-[#047857] hover:bg-[#D1FAE5]/50 cursor-pointer"
                              title="Edit Category"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'categories',
                                  id: cat.category_id,
                                  label: cat.name,
                                })
                              }
                              className="p-2 rounded-lg text-[#374151] hover:text-[#DC2626] hover:bg-red-50 cursor-pointer"
                              title="Delete Category"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Department Add/Edit Modal with UG / PG / PhD / Diploma / Faculty / Other suggestions */}
      {modalMode && modalMode.type === 'departments' && (
        <DepartmentQuickModal
          initialItem={modalMode.item}
          defaultProgramLevel={deptLevelFilter || 'UG'}
          onSaved={(saved, isEdit) => {
            setNotification({
              type: 'success',
              message: `${isEdit ? 'Updated' : 'Created'} "${saved.name}" (${saved.program_level}) successfully.`,
            });
            setModalMode(null);
            setIsLoading(true);
            setReloadTick((prev) => prev + 1);
          }}
          onClose={() => setModalMode(null)}
        />
      )}

      {/* Designation / Category Add & Edit Modal */}
      {modalMode && modalMode.type !== 'departments' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden animate-modal-enter">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111827]">
                {modalMode.item ? 'Edit' : 'Add'}{' '}
                {modalMode.type === 'departments'
                  ? 'Department'
                  : modalMode.type === 'designations'
                    ? 'Designation'
                    : 'Book Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 rounded text-[#374151] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMaster} className="p-6 space-y-4">
              {modalError && (
                <NotificationBanner
                  type="error"
                  message={modalError}
                  onDismiss={() => setModalError('')}
                />
              )}

              <div>
                <label className="block text-sm font-medium text-[#111827] mb-1">
                  Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  value={formState.name || ''}
                  onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={
                    modalMode.type === 'departments'
                      ? 'e.g., B.Sc Computer Science or M.Sc Physics'
                      : modalMode.type === 'designations'
                        ? 'e.g., PG Student'
                        : 'e.g., Artificial Intelligence'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>

              {modalMode.type === 'departments' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-1">
                      Program Level
                    </label>
                    <select
                      value={formState.program_level || 'UG'}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, program_level: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:border-[#047857]"
                    >
                      <option value="UG">UG</option>
                      <option value="PG">PG</option>
                      <option value="PhD">PhD</option>
                      <option value="Diploma">Diploma</option>
                      <option value="Faculty">Faculty</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-1">
                      Short Code
                    </label>
                    <input
                      type="text"
                      value={formState.code || ''}
                      onChange={(e) => setFormState((prev) => ({ ...prev, code: e.target.value }))}
                      placeholder="e.g., BSC-CS"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono uppercase focus:outline-none focus:border-[#047857]"
                    />
                  </div>
                </div>
              )}

              {modalMode.type === 'designations' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#111827] mb-1">
                      Program Level
                    </label>
                    <select
                      value={formState.program_level || 'UG'}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, program_level: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm bg-white focus:outline-none focus:border-[#047857]"
                    >
                      <option value="UG">UG</option>
                      <option value="PG">PG</option>
                      <option value="PhD">PhD</option>
                      <option value="Diploma">Diploma</option>
                      <option value="Faculty">Faculty</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-[#111827] mb-1">
                        Max Books
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={formState.max_books_allowed || '3'}
                        onChange={(e) =>
                          setFormState((prev) => ({ ...prev, max_books_allowed: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#111827] mb-1">
                        Loan Days
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={formState.loan_days || '14'}
                        onChange={(e) =>
                          setFormState((prev) => ({ ...prev, loan_days: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857]"
                      />
                    </div>
                  </div>
                </>
              )}

              {modalMode.type === 'categories' && (
                <div>
                  <label className="block text-sm font-medium text-[#111827] mb-1">
                    Shelf Prefix
                  </label>
                  <input
                    type="text"
                    value={formState.shelf_prefix || ''}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, shelf_prefix: e.target.value }))
                    }
                    placeholder="e.g., CS"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono focus:outline-none focus:border-[#047857]"
                  />
                </div>
              )}

              {modalMode.type !== 'designations' && (
                <div>
                  <label className="block text-sm font-medium text-[#111827] mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={formState.description || ''}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Optional notes..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857]"
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-sm text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(formState.is_active)}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#047857]"
                />
                <span>Active (available in forms)</span>
              </label>

              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F8F7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Master Record"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.label}"? Records currently in use cannot be deleted.`
            : ''
        }
        confirmLabel="Delete"
        isProcessing={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
