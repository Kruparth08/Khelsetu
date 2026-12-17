import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, Users, X } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { adminService } from '../../services/adminService';
import { authService } from '../../services/authService';

const ALL_ROLES = ['Admin', 'Organizer', 'Participant', 'Volunteer'];
const STATUS_TONE = {
  Active: 'success',
  Inactive: 'warning',
  Blocked: 'error',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', role: '', status: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phoneNo: '',
    city: '',
    state: '',
    isVerified: false,
    organizerApproved: false,
  });
  const [savingDetail, setSavingDetail] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authService.adminListUsers({
        page: filters.page,
        limit: 15,
        search: filters.search,
        role: filters.role,
        status: filters.status,
      });
      setUsers(res.data?.users || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleStatusChange(userId, nextStatus) {
    setFeedback({ type: '', text: '' });
    try {
      const res = await authService.adminUpdateUserStatus(userId, { status: nextStatus });
      setFeedback({ type: 'success', text: res.message });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleToggleRole(targetUser, roleName) {
    setFeedback({ type: '', text: '' });
    const has = targetUser.roles.includes(roleName);
    const nextRoles = has
      ? targetUser.roles.filter((r) => r !== roleName)
      : [...targetUser.roles, roleName];

    if (nextRoles.length === 0) {
      setFeedback({ type: 'error', text: 'Each user must keep at least one role.' });
      return;
    }

    try {
      const res = await authService.adminUpdateUserRoles(targetUser.id, { roles: nextRoles });
      setFeedback({ type: 'success', text: res.message });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function openUserInspector(userId) {
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.getUserActivity(userId);
      const data = res.data;
      setSelectedDetail(data);
      setEditForm({
        firstName: data.user.firstName || '',
        lastName: data.user.lastName || '',
        phoneNo: data.user.phoneNo || '',
        city: data.user.city || '',
        state: data.user.state || '',
        isVerified: Boolean(data.user.isVerified),
        organizerApproved: Boolean(data.user.organizerProfile?.isApproved),
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function saveUserDetails(e) {
    e.preventDefault();
    if (!selectedDetail) return;
    setSavingDetail(true);
    try {
      const res = await adminService.editUserDetails(selectedDetail.user.id, editForm);
      setSelectedDetail(res.data);
      setFeedback({ type: 'success', text: res.message });
      await loadUsers();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingDetail(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card
        title="User Management & RBAC"
        subtitle={`Total matching users: ${meta.total}`}
        action={
          <div className="flex items-center gap-2">
            <a
              href={adminService.exportUsersCsvUrl({ role: filters.role, status: filters.status })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <Users className="h-5 w-5 text-indigo-600" />
          </div>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, email, or phone..."
              value={filters.search}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
              }
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm"
            />
          </div>
          <select
            value={filters.role}
            onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value, page: 1 }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Roles</option>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Blocked">Blocked</option>
          </select>
        </div>

        {feedback.text && (
          <div
            className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No users matched the filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Verified</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Roles</th>
                  <th className="py-2.5 pr-4">Account State</th>
                  <th className="py-2.5">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = String(u.id) === String(currentUser?.id);
                  return (
                    <tr key={u.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {u.email} {u.phoneNo ? `· ${u.phoneNo}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusPill
                          variant={u.isVerified ? 'success' : 'warning'}
                          label={u.isVerified ? 'Verified' : 'Pending'}
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <StatusPill
                          variant={STATUS_TONE[u.status] || 'neutral'}
                          label={u.status}
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {ALL_ROLES.map((roleName) => {
                            const active = u.roles.includes(roleName);
                            return (
                              <button
                                key={roleName}
                                type="button"
                                disabled={isSelf && roleName === 'Admin'}
                                onClick={() => handleToggleRole(u, roleName)}
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                                  active
                                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                                } disabled:opacity-50`}
                              >
                                {roleName}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={u.status}
                          disabled={isSelf}
                          onChange={(e) => handleStatusChange(u.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:opacity-50"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="Blocked">Blocked</option>
                        </select>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => openUserInspector(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={filters.page <= 1}
                onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={filters.page >= meta.totalPages}
                onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>

      {selectedDetail && (
        <Card
          title={`User Inspector: ${selectedDetail.user.fullName}`}
          subtitle={`User #${selectedDetail.user.id} · ${selectedDetail.user.email}`}
          action={
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          }
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={saveUserDetails} className="space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase">Edit Details</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                  placeholder="First Name"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                  placeholder="Last Name"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={editForm.phoneNo}
                  onChange={(e) => setEditForm((p) => ({ ...p, phoneNo: e.target.value }))}
                  placeholder="Phone"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={editForm.city}
                  onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={editForm.isVerified}
                    onChange={(e) => setEditForm((p) => ({ ...p, isVerified: e.target.checked }))}
                  />
                  Email Verified
                </label>
                {selectedDetail.user.organizerProfile && (
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.organizerApproved}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, organizerApproved: e.target.checked }))
                      }
                    />
                    Organizer Approved
                  </label>
                )}
              </div>
              <button
                type="submit"
                disabled={savingDetail}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {savingDetail ? 'Saving...' : 'Save User Changes'}
              </button>
            </form>

            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-bold text-slate-500 uppercase">
                  Event Registrations ({selectedDetail.activity.registrations.length})
                </h3>
                {selectedDetail.activity.registrations.length === 0 ? (
                  <p className="mt-1 text-slate-500">No registrations recorded.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {selectedDetail.activity.registrations.map((r) => (
                      <li key={r.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <strong>{r.event?.title}</strong> · {r.registrationCode} ({r.status})
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-500 uppercase">
                  Organized Events ({selectedDetail.activity.organizedEvents.length})
                </h3>
                {selectedDetail.activity.organizedEvents.length === 0 ? (
                  <p className="mt-1 text-slate-500">No organized events.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {selectedDetail.activity.organizedEvents.map((ev) => (
                      <li key={ev.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <strong>{ev.title}</strong> · {ev.approvalStatus} / {ev.publicationStatus}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
