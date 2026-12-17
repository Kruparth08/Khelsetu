import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  FileText,
  IndianRupee,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createBudgetApi } from '../../services/phase13_14_15Service';

const PAYMENT_TONE = {
  Planned: 'neutral',
  Approved: 'info',
  Paid: 'success',
  Rejected: 'error',
};

export function EventBudgetWorkspace({ basePrefix = '/api/organizer', eventId }) {
  const api = useMemo(() => createBudgetApi(basePrefix), [basePrefix]);
  const [data, setData] = useState(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [budgetForm, setBudgetForm] = useState({
    targetBudget: 0,
    estimatedRevenue: 0,
    estimatedSponsorship: 0,
    expectedRegistrations: 0,
    notes: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    category: 'Venue',
    title: '',
    vendorName: '',
    expenseDate: '',
    quantity: 1,
    estimatedCost: '',
    actualCost: '',
    paymentStatus: 'Planned',
    remarks: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await api.getWorkspace(eventId, includeArchived);
      const ws = res.data;
      setData(ws);
      if (ws?.budget) {
        setBudgetForm({
          targetBudget: ws.budget.targetBudget ?? 0,
          estimatedRevenue: ws.budget.estimatedRevenue ?? 0,
          estimatedSponsorship: ws.budget.estimatedSponsorship ?? 0,
          expectedRegistrations: ws.budget.expectedRegistrations ?? 0,
          notes: ws.budget.notes || '',
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, [api, eventId, includeArchived]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveBudgetSettings(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.updateSettings(eventId, {
        targetBudget: Number(budgetForm.targetBudget || 0),
        estimatedRevenue: Number(budgetForm.estimatedRevenue || 0),
        estimatedSponsorship: Number(budgetForm.estimatedSponsorship || 0),
        expectedRegistrations: Number(budgetForm.expectedRegistrations || 0),
        notes: budgetForm.notes || null,
      });
      setMsg({ type: 'success', text: 'Budget & revenue forecast saved.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitExpense(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.createExpense(eventId, {
        ...expenseForm,
        quantity: Number(expenseForm.quantity || 1),
        estimatedCost: Number(expenseForm.estimatedCost || 0),
        actualCost: Number(expenseForm.actualCost || 0),
      });
      setExpenseForm({
        category: 'Venue',
        title: '',
        vendorName: '',
        expenseDate: '',
        quantity: 1,
        estimatedCost: '',
        actualCost: '',
        paymentStatus: 'Planned',
        remarks: '',
      });
      setMsg({ type: 'success', text: 'Expense line recorded cleanly.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleReceiptUpload(expenseId, file) {
    if (!file) return;
    setMsg({ type: '', text: '' });
    try {
      await api.uploadReceipt(eventId, expenseId, file);
      setMsg({ type: 'success', text: 'Invoice/receipt uploaded.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading budget and expense analytics...
      </div>
    );
  }

  const s = data.summary || {};
  const insights = data.aiInsights;

  return (
    <div className="space-y-6">
      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card title="Target Budget">
          <p className="text-xl font-bold text-slate-900">
            ₹{Number(s.targetBudget || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Est. Line Items: ₹{Number(s.totalEstimatedCost || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Actual Spend">
          <p className="text-xl font-bold text-slate-900">
            ₹{Number(s.totalActualExpenses || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700">
            Paid: ₹{Number(s.paidExpenses || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Remaining Budget">
          <p
            className={`text-xl font-bold ${
              Number(s.remainingBudget) >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            ₹{Number(s.remainingBudget || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">{s.activeExpenseCount || 0} active line(s)</p>
        </Card>
        <Card title="Actual vs Expected Income">
          <p className="text-xl font-bold text-slate-900">
            ₹{Number(s.totalActualIncome || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Expected: ₹{Number(s.totalExpectedIncome || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Sponsorship & Net Balance">
          <p
            className={`text-xl font-bold ${
              Number(s.actualSurplusDeficit) >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {Number(s.actualSurplusDeficit) >= 0 ? '+' : ''}₹
            {Number(s.actualSurplusDeficit || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-indigo-700">
            Sponsors: ₹{Number(s.actualSponsorshipRevenue || 0).toLocaleString('en-IN')}
          </p>
        </Card>
      </div>

      {/* Deterministic AI Budget Insights (13.4) */}
      {insights && (
        <Card
          title="AI Budget Insights & Risk Advisory"
          subtitle={insights.disclaimer}
          action={
            <StatusPill
              variant={
                insights.riskLevel === 'High'
                  ? 'error'
                  : insights.riskLevel === 'Moderate'
                    ? 'warning'
                    : 'success'
              }
              label={`${insights.riskLevel} Risk (${insights.targetUtilizationPct}% Utilized)`}
            />
          }
        >
          <div className="grid gap-4 lg:grid-cols-3 text-xs">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-indigo-900">
                <Sparkles className="h-4 w-4" />
                Sport &amp; City Cost Benchmark
              </div>
              <p className="mt-1.5 text-indigo-900 font-semibold">
                ₹{Number(insights.benchmarkContext?.benchmarkEstimatedCost || 0).toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-indigo-700">
                Estimated baseline for {insights.benchmarkContext?.sport} in{' '}
                {insights.benchmarkContext?.city} ({insights.benchmarkContext?.participantBaseline}{' '}
                participants · {insights.benchmarkContext?.durationDays} day(s)).
              </p>
              <p className="mt-2 font-medium text-slate-700">{insights.revenueSummary}</p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                Budget Alerts &amp; Over-Allocations
              </div>
              {insights.risks?.length === 0 ? (
                <p className="mt-2 text-emerald-700">No over-budget alerts detected.</p>
              ) : (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-900">
                  {insights.risks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                <IndianRupee className="h-4 w-4" />
                Cost-Saving Suggestions
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-emerald-900">
                {(insights.costSavingSuggestions || []).map((sug, i) => (
                  <li key={i}>{sug}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      {/* Target Budget Form + Add Expense Form */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="13.1 Budget Allocation & Revenue Projections">
          <form onSubmit={saveBudgetSettings} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="font-semibold text-slate-700">Target Budget (INR)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={budgetForm.targetBudget}
                  onChange={(e) => setBudgetForm((p) => ({ ...p, targetBudget: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Expected Participant Count</label>
                <input
                  type="number"
                  min={0}
                  value={budgetForm.expectedRegistrations}
                  onChange={(e) =>
                    setBudgetForm((p) => ({ ...p, expectedRegistrations: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Estimated Registration Revenue</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={budgetForm.estimatedRevenue}
                  onChange={(e) =>
                    setBudgetForm((p) => ({ ...p, estimatedRevenue: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Estimated Sponsorship &amp; Other</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={budgetForm.estimatedSponsorship}
                  onChange={(e) =>
                    setBudgetForm((p) => ({ ...p, estimatedSponsorship: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Budget assumptions / financial notes..."
              value={budgetForm.notes}
              onChange={(e) => setBudgetForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Save Budget &amp; Projections
            </button>
          </form>
        </Card>

        <Card title="13.3 Record Expense Line Item" action={<Plus className="h-4 w-4 text-emerald-600" />}>
          <form onSubmit={submitExpense} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={expenseForm.category}
                onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(data.categories || []).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Item Title (e.g. Ground Rent)"
                value={expenseForm.title}
                onChange={(e) => setExpenseForm((p) => ({ ...p, title: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Vendor Name (optional)"
                value={expenseForm.vendorName}
                onChange={(e) => setExpenseForm((p) => ({ ...p, vendorName: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={expenseForm.expenseDate}
                onChange={(e) => setExpenseForm((p) => ({ ...p, expenseDate: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                placeholder="Qty"
                value={expenseForm.quantity}
                onChange={(e) => setExpenseForm((p) => ({ ...p, quantity: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={expenseForm.paymentStatus}
                onChange={(e) => setExpenseForm((p) => ({ ...p, paymentStatus: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Planned">Planned</option>
                <option value="Approved">Approved</option>
                <option value="Paid">Paid</option>
                <option value="Rejected">Rejected</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Estimated Cost (INR)"
                value={expenseForm.estimatedCost}
                onChange={(e) => setExpenseForm((p) => ({ ...p, estimatedCost: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Actual Cost (INR)"
                value={expenseForm.actualCost}
                onChange={(e) => setExpenseForm((p) => ({ ...p, actualCost: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              placeholder="Remarks (optional)"
              value={expenseForm.remarks}
              onChange={(e) => setExpenseForm((p) => ({ ...p, remarks: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Add Expense Line
            </button>
          </form>
        </Card>
      </div>

      {/* Category Breakdown */}
      <Card title="13.2 Category Allocation Comparison">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Items</th>
                <th className="py-2 pr-3">Estimated (INR)</th>
                <th className="py-2 pr-3">Actual (INR)</th>
                <th className="py-2">Variance</th>
              </tr>
            </thead>
            <tbody>
              {(data.categoryBreakdown || [])
                .filter((c) => c.itemCount > 0 || c.actualCost > 0)
                .map((c) => (
                  <tr key={c.category} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold text-slate-900">{c.label}</td>
                    <td className="py-2 pr-3">{c.itemCount}</td>
                    <td className="py-2 pr-3">₹{c.estimatedCost.toLocaleString('en-IN')}</td>
                    <td className="py-2 pr-3">₹{c.actualCost.toLocaleString('en-IN')}</td>
                    <td className="py-2">
                      <StatusPill
                        variant={c.overAllocated ? 'error' : 'success'}
                        label={`${c.variance > 0 ? '+' : ''}₹${c.variance.toLocaleString('en-IN')}`}
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Expense Table */}
      <Card
        title={`Expense Ledger (${data.expenses?.length || 0})`}
        action={
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            Show Archived
          </label>
        }
      >
        {(data.expenses || []).length === 0 ? (
          <p className="py-4 text-xs text-slate-500">No expense items recorded for this event yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Category &amp; Item</th>
                  <th className="py-2 pr-3">Vendor</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Est / Actual</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Receipt</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.expenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className={`border-b border-slate-100 ${exp.isArchived ? 'bg-slate-50 opacity-70' : ''}`}
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-bold text-slate-900">{exp.title}</p>
                      <p className="text-[11px] text-slate-500">{exp.category}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{exp.vendorName || '—'}</td>
                    <td className="py-2.5 pr-3">{exp.quantity}</td>
                    <td className="py-2.5 pr-3">
                      <span>₹{exp.estimatedCost.toLocaleString('en-IN')}</span> /{' '}
                      <strong className="text-slate-900">
                        ₹{exp.actualCost.toLocaleString('en-IN')}
                      </strong>
                    </td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={exp.paymentStatus}
                        disabled={exp.isArchived}
                        onChange={(e) =>
                          api
                            .updateExpense(eventId, exp.id, { paymentStatus: e.target.value })
                            .then(load)
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                      >
                        <option value="Planned">Planned</option>
                        <option value="Approved">Approved</option>
                        <option value="Paid">Paid</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                      <div className="mt-1">
                        <StatusPill variant={PAYMENT_TONE[exp.paymentStatus]} label={exp.paymentStatus} />
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-col gap-1">
                        {exp.receiptUrl && (
                          <a
                            href={exp.receiptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                          >
                            <FileText className="h-3 w-3" />
                            View Invoice
                          </a>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-[11px] hover:bg-slate-50">
                          <Upload className="h-3 w-3" />
                          Upload
                          <input
                            type="file"
                            accept="application/pdf,image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => handleReceiptUpload(exp.id, e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .updateExpense(eventId, exp.id, { isArchived: !exp.isArchived })
                            .then(load)
                        }
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100"
                      >
                        {exp.isArchived ? (
                          <>
                            <RotateCcw className="h-3 w-3" /> Restore
                          </>
                        ) : (
                          <>
                            <Archive className="h-3 w-3" /> Archive
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
