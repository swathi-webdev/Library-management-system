import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Pencil } from 'lucide-react';
import { MemberForm } from '../../components/MemberForm';
import { NotificationBanner } from '../../components/NotificationBanner';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchMemberById, updateMember } from '../../services/memberService';

/**
 * Page for loading and updating an existing member's details and membership status.
 */
export function EditMemberPage() {
  const { memberId } = useParams();
  const navigate = useNavigate();

  const [member, setMember] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    let isCancelled = false;

    async function loadMember() {
      try {
        const data = await fetchMemberById(memberId);
        if (!isCancelled) {
          setMember(data);
        }
      } catch (error) {
        if (!isCancelled) {
          setLoadError(error.response?.data?.detail || 'Unable to load member details.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadMember();
    return () => {
      isCancelled = true;
    };
  }, [memberId]);

  const handleUpdateMember = async (payload) => {
    setServerError('');
    try {
      const updated = await updateMember(memberId, payload);
      navigate(`/members/${memberId}`, {
        replace: true,
        state: {
          notification: {
            type: 'success',
            message: `Member "${updated.full_name}" updated successfully.`,
          },
        },
      });
    } catch (error) {
      const detail = error.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please review the entered fields.'
          : detail || 'Unable to update member.'
      );
    }
  };

  return (
    <DashboardLayout pageTitle="Edit Member">
      <div className="max-w-3xl space-y-5">
        <Link
          to={`/members/${memberId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:text-[#064E3B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Member Profile</span>
        </Link>

        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
              <Loader2 className="w-6 h-6 animate-spin text-[#047857]" />
              <p className="text-sm">Loading member record...</p>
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
                    Edit Member #{member.member_id}
                  </h2>
                  <p className="text-sm text-[#6B7280]">{member.full_name}</p>
                </div>
              </div>

              <MemberForm
                initialData={member}
                submitLabel="Save Changes"
                onSubmit={handleUpdateMember}
                onCancel={() => navigate(`/members/${memberId}`)}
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
