import { ArrowLeft, QrCode } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EventBibAttendanceWorkspace } from '../../components/events/EventBibAttendanceWorkspace';
import { Card } from '../../components/ui/Card';

export function AdminEventBibPage() {
  const { id } = useParams();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Event Administration
        </Link>
      </div>

      <Card
        title="Admin BIB Allocation & QR Attendance Console"
        subtitle={`Event #${id} · Configure BIB formats, bulk allocate, override check-ins, and export attendance reports`}
        action={<QrCode className="h-5 w-5 text-indigo-600" />}
      />

      <EventBibAttendanceWorkspace basePrefix="/api/admin" eventId={id} />
    </div>
  );
}
