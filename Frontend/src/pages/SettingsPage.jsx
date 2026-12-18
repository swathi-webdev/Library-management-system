import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { NotificationBanner } from '../components/NotificationBanner';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { createAdminAccount, fetchAdminAccounts } from '../services/authService';
import { formatDate } from '../utils/formatters';

/**
 * Authenticated administrator settings page for creating new admin login
 * credentials securely (bcrypt) and viewing registered admin accounts.
 */
export function SettingsPage() {
  const [visibility, setVisibility] = useState({
    adminPass: false,
    adminConfirm: false,
  });

  const [admins, setAdmins] = useState([]);
  const [adminReloadTick, setAdminReloadTick] = useState(0);
  const [newAdminForm, setNewAdminForm] = useState({
    username: '',
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [adminErrors, setAdminErrors] = useState({});
  const [adminErrorNotice, setAdminErrorNotice] = useState('');
  const [createdAdminPopup, setCreatedAdminPopup] = useState(null);
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadAdmins() {
      try {
        const list = await fetchAdminAccounts();
        if (!isCancelled) {
          setAdmins(list);
        }
      } catch {
        // Ignore if list fails transiently
      }
    }

    loadAdmins();
    return () => {
      isCancelled = true;
    };
  }, [adminReloadTick]);

  const toggleVisibility = (key) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const validateNewAdmin = () => {
    const errors = {};
    const uname = newAdminForm.username.trim();
    if (!uname || uname.length < 3) {
      errors.username = 'Username must be at least 3 characters.';
    } else if (!/^[A-Za-z0-9_.-]+$/.test(uname)) {
      errors.username = 'Only letters, numbers, underscores, dots, and hyphens allowed.';
    }

    if (!newAdminForm.full_name.trim() || newAdminForm.full_name.trim().length < 2) {
      errors.full_name = 'Full name is required.';
    }
    if (!newAdminForm.password || newAdminForm.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (newAdminForm.confirm_password !== newAdminForm.password) {
      errors.confirm_password = 'Passwords do not match.';
    }

    setAdminErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateAdmin = async (event) => {
    event.preventDefault();
    setAdminErrorNotice('');

    if (!validateNewAdmin()) {
      return;
    }

    setIsCreatingAdmin(true);
    try {
      const created = await createAdminAccount({
        username: newAdminForm.username.trim(),
        full_name: newAdminForm.full_name.trim(),
        email: newAdminForm.email.trim() || null,
        password: newAdminForm.password,
        confirm_password: newAdminForm.confirm_password,
      });
      setCreatedAdminPopup(created);
      setNewAdminForm({
        username: '',
        full_name: '',
        email: '',
        password: '',
        confirm_password: '',
      });
      setAdminErrors({});
      setAdminReloadTick((prev) => prev + 1);
    } catch (error) {
      const detail = error.response?.data?.detail;
      setAdminErrorNotice(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify admin fields.'
          : detail || 'Unable to create admin account.'
      );
    } finally {
      setIsCreatingAdmin(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Settings & Admin Accounts">
      <div className="space-y-6">
        {/* Create New Admin Credentials */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-5 border-b border-[#E5E7EB]">
            <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111827]">Create New Admin Credentials</h2>
              <p className="text-sm text-[#374151]">
                Add another librarian or admin login account.
              </p>
            </div>
          </div>

          {adminErrorNotice && (
            <div className="mt-5">
              <NotificationBanner
                type="error"
                message={adminErrorNotice}
                onDismiss={() => setAdminErrorNotice('')}
              />
            </div>
          )}

          <form onSubmit={handleCreateAdmin} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="new_admin_username"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Username <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="new_admin_username"
                  type="text"
                  value={newAdminForm.username}
                  onChange={(e) => {
                    setNewAdminForm((prev) => ({ ...prev, username: e.target.value }));
                    if (adminErrors.username) {
                      setAdminErrors((prev) => ({ ...prev, username: '' }));
                    }
                  }}
                  placeholder="e.g., librarian2"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    adminErrors.username
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                {adminErrors.username && (
                  <p className="mt-1 text-xs text-[#DC2626]">{adminErrors.username}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="new_admin_full_name"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Full Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="new_admin_full_name"
                  type="text"
                  value={newAdminForm.full_name}
                  onChange={(e) => {
                    setNewAdminForm((prev) => ({ ...prev, full_name: e.target.value }));
                    if (adminErrors.full_name) {
                      setAdminErrors((prev) => ({ ...prev, full_name: '' }));
                    }
                  }}
                  placeholder="e.g., Assistant Librarian"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    adminErrors.full_name
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                {adminErrors.full_name && (
                  <p className="mt-1 text-xs text-[#DC2626]">{adminErrors.full_name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="new_admin_email"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Email (Optional)
                </label>
                <input
                  id="new_admin_email"
                  type="email"
                  value={newAdminForm.email}
                  onChange={(e) => setNewAdminForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="e.g., assistant@library.local"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="new_admin_password"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Password <span className="text-[#DC2626]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="new_admin_password"
                    type={visibility.adminPass ? 'text' : 'password'}
                    value={newAdminForm.password}
                    onChange={(e) => {
                      setNewAdminForm((prev) => ({ ...prev, password: e.target.value }));
                      if (adminErrors.password) {
                        setAdminErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    placeholder="Min 8 characters"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                      adminErrors.password
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => toggleVisibility('adminPass')}
                    aria-label={visibility.adminPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#374151] hover:text-[#111827] cursor-pointer"
                  >
                    {visibility.adminPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {adminErrors.password && (
                  <p className="mt-1 text-xs text-[#DC2626]">{adminErrors.password}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="new_admin_confirm"
                  className="block text-sm font-medium text-[#111827] mb-1.5"
                >
                  Confirm Password <span className="text-[#DC2626]">*</span>
                </label>
                <div className="relative">
                  <input
                    id="new_admin_confirm"
                    type={visibility.adminConfirm ? 'text' : 'password'}
                    value={newAdminForm.confirm_password}
                    onChange={(e) => {
                      setNewAdminForm((prev) => ({ ...prev, confirm_password: e.target.value }));
                      if (adminErrors.confirm_password) {
                        setAdminErrors((prev) => ({ ...prev, confirm_password: '' }));
                      }
                    }}
                    placeholder="Re-enter password"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                      adminErrors.confirm_password
                        ? 'border-[#DC2626] focus:ring-red-200'
                        : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => toggleVisibility('adminConfirm')}
                    aria-label={
                      visibility.adminConfirm ? 'Hide confirmation password' : 'Show confirmation password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#374151] hover:text-[#111827] cursor-pointer"
                  >
                    {visibility.adminConfirm ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {adminErrors.confirm_password && (
                  <p className="mt-1 text-xs text-[#DC2626]">{adminErrors.confirm_password}</p>
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isCreatingAdmin}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isCreatingAdmin ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Admin...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Create Admin Account</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Registered Admin Accounts Table */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center gap-2 bg-[#F8F7F2]/60">
            <ShieldCheck className="w-4 h-4 text-[#047857]" />
            <h3 className="text-sm font-bold text-[#111827]">
              Active Administrator Accounts ({admins.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F7F2] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-wider text-[#374151]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {admins.map((adm) => (
                  <tr key={adm.user_id} className="hover:bg-[#F8F7F2]/60">
                    <td className="py-3 px-4 text-[#374151]">#{adm.user_id}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#047857]">
                      @{adm.username}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#111827]">{adm.full_name}</td>
                    <td className="py-3 px-4 text-xs text-[#374151]">{adm.email || '-'}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D1FAE5] text-[#064E3B]">
                        {adm.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#374151]">
                      {formatDate(adm.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Admin Created Confirmation Popup */}
      {createdAdminPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-created-title"
        >
          <div className="w-full max-w-sm bg-white rounded-xl border border-[#E5E7EB] shadow-xl p-6 text-center space-y-4 animate-modal-enter">
            <div className="w-12 h-12 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 id="admin-created-title" className="text-lg font-bold text-[#111827]">
                Admin Account Created
              </h3>
              <p className="text-sm text-[#374151] mt-1">
                Admin account <span className="font-bold text-[#047857]">@{createdAdminPopup.username}</span>{' '}
                has been created.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedAdminPopup(null)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
