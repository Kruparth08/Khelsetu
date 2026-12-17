import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';

/**
 * Fallback view for unmatched client routes.
 */
export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-12">
      <Card
        title="Page Not Found"
        subtitle="The requested route does not exist in the Phase 1 foundation shell."
      >
        <p className="mb-4 text-sm text-slate-600">
          Return to the foundation overview to inspect API connectivity, database status,
          and Phase 1 architecture readiness.
        </p>
        <Link
          to="/"
          className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Back to Overview
        </Link>
      </Card>
    </div>
  );
}
