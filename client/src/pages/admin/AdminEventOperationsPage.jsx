import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EventOperationsWorkspace } from '../../components/events/EventOperationsWorkspace';
import { Card } from '../../components/ui/Card';

export function AdminEventOperationsPage() {
  const { id } = useParams();

  return (
    <div className="space-y-6">
      <Link
        to="/admin/events"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Event Administration
      </Link>

      <Card
        title="Admin Event Scheduling & Operations Control"
        subtitle={`Event #${id} · Schedule, Tournament Brackets, Venues, Readiness Checklist & Event-Day Control Panel`}
        action={<CalendarClock className="h-5 w-5 text-indigo-600" />}
      />

      <EventOperationsWorkspace basePrefix="/api/admin" eventId={id} />
    </div>
  );
}
