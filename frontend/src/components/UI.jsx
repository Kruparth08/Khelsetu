export function StatCard({ label, value, subtext, accent = 'orange' }) {
  const accents = {
    orange: 'border-orange-200 bg-orange-50 text-orange-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    sky: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
      {subtext && (
        <span className={`mt-2 inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${accents[accent] || accents.orange}`}>
          {subtext}
        </span>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Upcoming: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Ongoing: 'bg-orange-50 text-orange-700 border-orange-200',
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Free: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Registered: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Attended: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    'Pending Approval': 'bg-amber-50 text-amber-700 border-amber-200',
    Requested: 'bg-amber-50 text-amber-700 border-amber-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      {status}
    </span>
  );
}

export function Alert({ type = 'info', message, onClose }) {
  if (!message) return null;
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    info: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  };
  return (
    <div className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${styles[type]}`}>
      <span>{message}</span>
      {onClose && (
        <button onClick={onClose} className="ml-4 text-xs font-semibold underline opacity-80 hover:opacity-100">
          Dismiss
        </button>
      )}
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
    </div>
  );
}

export function BarChartCard({ title, items = [], formatValue = (v) => v }) {
  const max = Math.max(...items.map((i) => Number(i.value || 0)), 1);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h4 className="mb-4 text-sm font-bold text-slate-900">{title}</h4>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">No data available yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const pct = Math.round((Number(item.value || 0) / max) * 100);
            return (
              <div key={`${item.label}-${idx}`}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="truncate font-medium text-slate-700">{item.label}</span>
                  <span className="font-mono font-semibold text-orange-600">{formatValue(item.value)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
