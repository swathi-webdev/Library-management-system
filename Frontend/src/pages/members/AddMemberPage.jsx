import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { MemberForm } from '../../components/MemberForm';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { createMember } from '../../services/memberService';

/**
 * Page for registering a new library patron via MemberForm.
 */
export function AddMemberPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const handleCreateMember = async (payload) => {
    setServerError('');
    try {
      const created = await createMember(payload);
      navigate('/members', {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: `Member "${created.full_name}" registered successfully.`,
          },
        },
      });
    } catch (error) {
      const detail = error.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please review the entered fields.'
          : detail || 'Unable to register member.'
      );
    }
  };

  return (
    <DashboardLayout pageTitle="Register Member">
      <div className="max-w-3xl space-y-5">
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Members</span>
        </Link>

        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-5 mb-6 border-b border-[#E5E7EB]">
            <div className="p-2.5 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#1F2937]">Register New Member</h2>
              <p className="text-sm text-[#6B7280]">
                Create a patron profile to enable book borrowing.
              </p>
            </div>
          </div>

          <MemberForm
            submitLabel="Register Member"
            onSubmit={handleCreateMember}
            onCancel={() => navigate('/members')}
            serverError={serverError}
            onClearServerError={() => setServerError('')}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
