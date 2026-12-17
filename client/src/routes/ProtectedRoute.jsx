import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';

/**
 * Blocks unauthenticated visitors and enforces role-based permissions on client routes.
 */
export function ProtectedRoute({ allowedRoles = [], children }) {
  const { loading, isAuthenticated, hasRole, primaryRole, getDashboardPath } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          Verifying session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card
          title="Access Restricted (403)"
          subtitle="Your account role does not have permission for this workspace."
          action={<ShieldAlert className="h-5 w-5 text-rose-600" />}
        >
          <p className="mb-4 text-sm text-slate-600">
            Signed in as <strong className="text-slate-900">{primaryRole}</strong>. Allowed{' '}
            {allowedRoles.length > 1 ? 'roles' : 'role'}:{' '}
            <span className="font-medium text-slate-800">{allowedRoles.join(', ')}</span>.
          </p>
          <Link
            to={getDashboardPath()}
            className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Go to Your {primaryRole} Dashboard
          </Link>
        </Card>
      </div>
    );
  }

  return children;
}
