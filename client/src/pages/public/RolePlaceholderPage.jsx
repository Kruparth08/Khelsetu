import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';

/**
 * Clean workspace placeholder for role-specific Phase 1 dashboards built in later milestones.
 */
export function RolePlaceholderPage({ role, description, plannedModules }) {
  return (
    <div className="space-y-4">
      <Card
        title={`${role} Workspace`}
        subtitle={description}
        action={<StatusPill variant="info" label="Section 1 Placeholder" />}
      >
        <p className="mb-3 text-sm text-slate-600">
          This route slot is wired into the React Router foundation and ready for feature
          implementation in subsequent Phase 1 milestones:
        </p>
        <ul className="mb-5 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {plannedModules.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Link
          to="/"
          className="inline-flex rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Return to Foundation Overview
        </Link>
      </Card>
    </div>
  );
}
