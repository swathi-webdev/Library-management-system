import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

/**
 * Route guard that waits for session verification and redirects unauthenticated
 * visitors to /login while preserving the requested destination.
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] flex flex-col items-center justify-center gap-3 text-[#064E3B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#047857]" />
        <p className="text-sm font-medium text-[#6B7280]">Verifying session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
