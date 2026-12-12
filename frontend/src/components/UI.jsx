import { CloseIcon } from './Icons.jsx';

export function StatCard({ label, value, subtext, accent = 'orange' }) {
  const accents = {
    orange: 'border-amber-200 bg-accent text-accent-foreground',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    sky: 'border-slate-200 bg-secondary text-secondary-foreground',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    violet: 'border-amber-200 bg-accent text-accent-foreground',
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold text-card-foreground">{value}</p>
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
    Upcoming: 'bg-accent text-accent-foreground border-amber-200',
    Ongoing: 'bg-amber-100 text-amber-900 border-amber-300',
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Free: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Registered: 'bg-secondary text-secondary-foreground border-border',
    Attended: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Pending: 'bg-amber-50 text-amber-800 border-amber-200',
    'Pending Approval': 'bg-amber-50 text-amber-800 border-amber-200',
    Requested: 'bg-amber-50 text-amber-800 border-amber-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] || 'bg-secondary text-secondary-foreground border-border'}`}>
      {status}
    </span>
  );
}

export function Alert({ type = 'info', message, onClose }) {
  if (!message) return null;
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    info: 'border-amber-200 bg-accent text-accent-foreground',
  };
  return (
    <div className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${styles[type]}`}>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-lg font-semibold text-card-foreground">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center gap-1 rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/60 p-10 text-center">
      <p className="text-base font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function FieldError({ error }) {
  if (!error) return null;
  return <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>;
}

export function DbOnlyToggle({ dbOnly, onToggle, dark = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dbOnly}
      onClick={onToggle}
      title={
        dbOnly
          ? 'Database Only is ON: showing only live PostgreSQL data (dummy data hidden)'
          : 'Database Only is OFF: showing sample dummy data when database is empty or in store preview'
      }
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold transition ${
        dbOnly
          ? 'border-emerald-500/40 bg-emerald-600 text-white shadow-sm hover:bg-emerald-500'
          : dark
            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <span
        className={`relative inline-flex h-4 w-7 items-center rounded-full transition ${
          dbOnly ? 'bg-emerald-900/50' : dark ? 'bg-slate-700' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
            dbOnly ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
      <span>DB Only: {dbOnly ? 'ON' : 'OFF'}</span>
    </button>
  );
}

export function BarChartCard({ title, items = [], formatValue = (v) => v }) {
  const max = Math.max(...items.map((i) => Number(i.value || 0)), 1);
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h4 className="mb-4 text-sm font-semibold text-card-foreground">{title}</h4>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">No data available yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const pct = Math.round((Number(item.value || 0) / max) * 100);
            return (
              <div key={`${item.label}-${idx}`}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="truncate font-medium text-foreground">{item.label}</span>
                  <span className="font-mono font-semibold text-accent-foreground">{formatValue(item.value)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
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
