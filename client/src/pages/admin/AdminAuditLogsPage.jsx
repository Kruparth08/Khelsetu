import { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { authService } from '../../services/authService';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authService.adminListAuditLogs({
        page: 1,
        limit: 30,
        action: actionFilter,
      });
      setLogs(res.data?.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <Card
      title="Security & Admin Audit Trail"
      subtitle="Tracks registrations, logins, password changes, and RBAC updates"
      action={<History className="h-5 w-5 text-indigo-600" />}
    >
      <div className="mb-4 flex gap-3">
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter by action (e.g. USER_LOGGED_IN, ADMIN_UPDATED)..."
          className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading audit logs...</p>
      ) : logs.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">No audit entries found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Actor</th>
                <th className="py-2.5 pr-4">Entity</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4">
                    <StatusPill variant="info" label={entry.action} />
                  </td>
                  <td className="py-2.5 pr-4">
                    {entry.actor ? (
                      <span>
                        {entry.actor.fullName}{' '}
                        <span className="text-slate-400">({entry.actor.email})</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">System</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {entry.entityType} #{entry.entityId || '—'}
                  </td>
                  <td className="py-2.5 font-mono text-[11px] text-slate-600">
                    {entry.details ? JSON.stringify(entry.details) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
