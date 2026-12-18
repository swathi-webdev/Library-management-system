import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { NotificationBanner } from '../components/NotificationBanner';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { changePassword } from '../services/authService';

/**
 * Authenticated administrator settings page for updating the current password.
 */
export function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [visibility, setVisibility] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [notification, setNotification] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleVisibility = (key) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const validateForm = () => {
    const errors = {};
    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters.';
    } else if (newPassword === currentPassword) {
      errors.newPassword = 'New password must differ from current password.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotification(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setNotification({
        type: 'success',
        message: response.message || 'Password updated successfully.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
    } catch (error) {
      const detail =
        error.response?.data?.detail ||
        'Unable to update password. Please verify your current password.';
      setNotification({
        type: 'error',
        message: Array.isArray(detail) ? detail[0]?.msg || 'Validation error.' : detail,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Settings">
      <div className="max-w-xl">
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-5 border-b border-[#E5E7EB]">
            <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#1F2937]">Change Password</h2>
              <p className="text-sm text-[#6B7280]">
                Update your administrator password. Use at least 8 characters.
              </p>
            </div>
          </div>

          {notification && (
            <div className="mt-5">
              <NotificationBanner
                type={notification.type}
                message={notification.message}
                onDismiss={() => setNotification(null)}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-[#1F2937] mb-1.5"
              >
                Current Password
              </label>
              <div className="relative">
                <input
                  id="currentPassword"
                  type={visibility.current ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
                    }
                  }}
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    fieldErrors.currentPassword
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility('current')}
                  aria-label={visibility.current ? 'Hide current password' : 'Show current password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                >
                  {visibility.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.currentPassword}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-[#1F2937] mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={visibility.next ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                    }
                  }}
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    fieldErrors.newPassword
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility('next')}
                  aria-label={visibility.next ? 'Hide new password' : 'Show new password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                >
                  {visibility.next ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.newPassword}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-[#1F2937] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={visibility.confirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                    }
                  }}
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    fieldErrors.confirmPassword
                      ? 'border-[#DC2626] focus:ring-red-200'
                      : 'border-[#E5E7EB] focus:border-[#047857] focus:ring-[#D1FAE5]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility('confirm')}
                  aria-label={
                    visibility.confirm ? 'Hide confirmation password' : 'Show confirmation password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                >
                  {visibility.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs text-[#DC2626]">{fieldErrors.confirmPassword}</p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
