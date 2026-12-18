import { useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { createMasterDepartment, updateMasterDepartment } from '../services/masterService';
import { NotificationBanner } from './NotificationBanner';

const PROGRAM_LEVEL_OPTIONS = [
  { value: 'UG', label: 'UG', hint: 'B.Sc, B.Com, BCA, B.A' },
  { value: 'PG', label: 'PG', hint: 'M.Sc, M.Com, MCA, M.A' },
  { value: 'PhD', label: 'PhD', hint: 'Ph.D Research' },
  { value: 'Diploma', label: 'Diploma', hint: 'DCA, PGDCA, Diploma' },
  { value: 'Faculty', label: 'Faculty', hint: 'Teaching & Staff' },
  { value: 'Other', label: 'Other', hint: 'General / Visiting' },
];

const COURSE_SUGGESTIONS_BY_LEVEL = {
  UG: [
    { name: 'B.Sc Computer Science', code: 'BSC-CS' },
    { name: 'B.Sc Mathematics', code: 'BSC-MAT' },
    { name: 'B.Sc Physics', code: 'BSC-PHY' },
    { name: 'B.Com', code: 'BCOM' },
    { name: 'BCA', code: 'BCA' },
    { name: 'BBA', code: 'BBA' },
    { name: 'B.A English', code: 'BA-ENG' },
  ],
  PG: [
    { name: 'M.Sc Computer Science', code: 'MSC-CS' },
    { name: 'M.Sc Mathematics', code: 'MSC-MAT' },
    { name: 'M.Sc Physics', code: 'MSC-PHY' },
    { name: 'M.Com', code: 'MCOM' },
    { name: 'MCA', code: 'MCA' },
    { name: 'MBA', code: 'MBA' },
    { name: 'M.A English', code: 'MA-ENG' },
  ],
  PhD: [
    { name: 'Ph.D Computer Science', code: 'PHD-CS' },
    { name: 'Ph.D Mathematics', code: 'PHD-MAT' },
    { name: 'Ph.D Physics', code: 'PHD-PHY' },
    { name: 'Ph.D Commerce', code: 'PHD-COM' },
    { name: 'Ph.D English', code: 'PHD-ENG' },
  ],
  Diploma: [
    { name: 'DCA', code: 'DCA' },
    { name: 'PGDCA', code: 'PGDCA' },
    { name: 'Diploma in Library Science', code: 'DLS' },
    { name: 'Diploma in Data Science', code: 'DDS' },
  ],
  Faculty: [
    { name: 'Teaching Faculty', code: 'FAC' },
    { name: 'Research & Development', code: 'RND' },
  ],
  Other: [
    { name: 'Administrative Staff', code: 'ADMIN-ST' },
    { name: 'Library & Information', code: 'LIB-INF' },
  ],
};

function buildAutoCode(courseName, level) {
  const words = courseName
    .replace(/\./g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) {
    return '';
  }
  if (words.length === 1) {
    return words[0].slice(0, 8).toUpperCase();
  }
  const prefix = words[0].slice(0, 3).toUpperCase();
  const suffix = words
    .slice(1)
    .map((w) => w.slice(0, 3).toUpperCase())
    .join('')
    .slice(0, 4);
  return `${prefix || level}-${suffix}`.slice(0, 16);
}

/**
 * Reusable modal for creating or editing a Department / Degree Course under
 * UG, PG, PhD, Diploma, Faculty, or Other with dynamic level-based course suggestions.
 */
export function DepartmentQuickModal({
  initialItem = null,
  defaultProgramLevel = 'UG',
  onSaved,
  onClose,
}) {
  const [programLevel, setProgramLevel] = useState(
    initialItem?.program_level || defaultProgramLevel || 'UG'
  );
  const [name, setName] = useState(initialItem?.name || '');
  const [code, setCode] = useState(initialItem?.code || '');
  const [description, setDescription] = useState(initialItem?.description || '');
  const [isActive, setIsActive] = useState(
    initialItem?.is_active !== undefined ? Boolean(initialItem.is_active) : true
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const suggestions = COURSE_SUGGESTIONS_BY_LEVEL[programLevel] || [];
  const levelMeta = PROGRAM_LEVEL_OPTIONS.find((item) => item.value === programLevel);

  const handleSelectSuggestion = (suggestion) => {
    setName(suggestion.name);
    if (!initialItem) {
      setCode(suggestion.code);
    }
    setErrorMsg('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Department / course name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const payload = {
        name: trimmedName,
        program_level: programLevel,
        code: code.trim() || buildAutoCode(trimmedName, programLevel) || null,
        description: description.trim() || null,
        is_active: isActive,
      };
      const saved = initialItem
        ? await updateMasterDepartment(initialItem.department_id, payload)
        : await createMasterDepartment(payload);
      onSaved(saved, Boolean(initialItem));
    } catch (error) {
      const detail = error.response?.data?.detail;
      setErrorMsg(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify the entered fields.'
          : detail || 'Unable to save department.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white rounded-xl border border-[#E5E7EB] shadow-xl overflow-hidden animate-modal-enter">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8F7F2]/60">
          <div>
            <h3 className="text-base font-bold text-[#111827]">
              {initialItem ? 'Edit Department / Course' : 'Add Department / Course'}
            </h3>
            <p className="text-xs text-[#374151] mt-0.5">
              Pick a program level first, then type or tap a course below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#374151] hover:text-[#111827] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <NotificationBanner
              type="error"
              message={errorMsg}
              onDismiss={() => setErrorMsg('')}
            />
          )}

          {/* Program Level Quick Selector */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#047857] mb-2">
              1. Program Level <span className="text-[#DC2626]">*</span>
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {PROGRAM_LEVEL_OPTIONS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => {
                    setProgramLevel(lvl.value);
                    setErrorMsg('');
                  }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer border ${
                    programLevel === lvl.value
                      ? 'bg-[#047857] text-white border-[#047857] shadow-xs scale-[1.02]'
                      : 'bg-white text-[#111827] border-[#E5E7EB] hover:border-[#047857]/50 hover:bg-[#D1FAE5]/30'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Course / Department Input + Level-Specific Clickable Suggestions */}
          <div>
            <label
              htmlFor="quick_dept_name"
              className="block text-sm font-medium text-[#111827] mb-1.5"
            >
              2. {programLevel} Department / Course Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="quick_dept_name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`e.g., ${levelMeta?.hint || 'Enter course or department name...'}`}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              autoFocus
            />

            {suggestions.length > 0 && (
              <div className="mt-2.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#374151] mb-1.5">
                  <Sparkles className="w-3 h-3 text-[#047857]" />
                  Quick {programLevel} suggestions (click to fill &amp; customize):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                        name === item.name
                          ? 'bg-[#D1FAE5] text-[#064E3B] border-[#047857]/40'
                          : 'bg-[#F8F7F2] text-[#111827] border-[#E5E7EB] hover:bg-[#D1FAE5]/40'
                      }`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="quick_dept_code"
                className="block text-sm font-medium text-[#111827] mb-1"
              >
                Short Code
              </label>
              <input
                id="quick_dept_code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Auto-generated if blank"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono uppercase focus:outline-none focus:border-[#047857]"
              />
            </div>

            <div>
              <label
                htmlFor="quick_dept_desc"
                className="block text-sm font-medium text-[#111827] mb-1"
              >
                Description
              </label>
              <input
                id="quick_dept_desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#111827] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#047857]"
            />
            <span>Active (available in Member &amp; Issue forms)</span>
          </label>

          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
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
              <span>{initialItem ? 'Update Course' : 'Save Course'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
