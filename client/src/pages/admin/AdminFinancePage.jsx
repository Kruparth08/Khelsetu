import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Download, RefreshCw, Search } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

const PAY_TONE = {
  Success: 'success',
  Pending: 'warning',
  Failed: 'error',
  Refunded: 'info',
};

export function AdminFinancePage() {
  const [tab, setTab] = useState('transactions');
  const [txData, setTxData] = useState({ transactions: [], totals: {} });
  const [refunds, setRefunds] = useState([]);
  const [filters, setFilters] = useState({ status: '', search: '' });
  const [remarksMap, setRemarksMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, rfRes] = await Promise.all([
        adminService.listFinanceTransactions(filters),
        adminService.listFinanceRefunds(),
      ]);
      setTxData(txRes.data || { transactions: [], totals: {} });
      setRefunds(rfRes.data?.refunds || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  async function decideRefund(refundId, status) {
    setMsg({ type: '', text: '' });
    try {
      const res = await adminService.decideFinanceRefund(refundId, {
        status,
        decisionRemarks: remarksMap[refundId] || '',
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  const t = txData.totals || {};

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Verified Revenue" action={<CreditCard className="h-4 w-4 text-emerald-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            ₹{Number(t.Success || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Pending Orders">
          <p className="text-2xl font-bold text-amber-700">
            ₹{Number(t.Pending || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Failed Attempts">
          <p className="text-2xl font-bold text-rose-700">
            ₹{Number(t.Failed || 0).toLocaleString('en-IN')}
          </p>
        </Card>
        <Card title="Processed Refunds">
          <p className="text-2xl font-bold text-sky-700">
            ₹{Number(t.Refunded || 0).toLocaleString('en-IN')}
          </p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'transactions'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Transactions ({txData.transactions?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('refunds')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'refunds'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Refund Requests ({refunds.length})
          </button>
        </div>

        <a
          href={adminService.exportFinanceCsvUrl()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export Finance CSV
        </a>
      </div>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {tab === 'transactions' && (
        <Card
          title="Registration Payment Transactions"
          subtitle="Immutable payment gateway orders, payment references, and verification states"
          action={
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          }
        >
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search order ID, payment ID, email, or event..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm"
              />
            </div>
            <select
              value={filters.status}
              onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              {['Success', 'Pending', 'Failed', 'Refunded'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading ledger...</p>
          ) : (txData.transactions || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No payment records found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                    <th className="py-2 pr-3">Participant</th>
                    <th className="py-2 pr-3">Event &amp; Reg Code</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Gateway References</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {txData.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900">{tx.user.name}</p>
                        <p className="text-slate-500">{tx.user.email}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900">{tx.event?.title}</p>
                        <p className="font-mono text-slate-500">{tx.registrationCode || '—'}</p>
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-slate-900">
                        ₹{tx.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusPill variant={PAY_TONE[tx.status] || 'neutral'} label={tx.status} />
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-slate-600">
                        <div>Order: {tx.gatewayOrderId || '—'}</div>
                        <div>Pay: {tx.gatewayPaymentId || '—'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'refunds' && (
        <Card title="Refund Decision & Processing Queue">
          {refunds.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No refund requests recorded.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {refunds.map((rf) => (
                <div key={rf.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {rf.user.name} · ₹{rf.amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-slate-500">
                        {rf.event?.title} · Order: {rf.payment?.gatewayOrderId || '—'}
                      </p>
                      {rf.reason && <p className="mt-1 text-slate-700">Reason: {rf.reason}</p>}
                      {rf.gatewayRefundId && (
                        <p className="mt-1 font-mono text-emerald-700">
                          Gateway Refund ID: {rf.gatewayRefundId}
                        </p>
                      )}
                    </div>
                    <StatusPill variant="info" label={rf.status} />
                  </div>

                  {['Requested', 'Approved'].includes(rf.status) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <input
                        type="text"
                        placeholder="Decision remarks..."
                        value={remarksMap[rf.id] ?? ''}
                        onChange={(e) =>
                          setRemarksMap((p) => ({ ...p, [rf.id]: e.target.value }))
                        }
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                      />
                      {rf.status === 'Requested' && (
                        <button
                          type="button"
                          onClick={() => decideRefund(rf.id, 'Approved')}
                          className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => decideRefund(rf.id, 'Processed')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        Process Gateway Refund
                      </button>
                      <button
                        type="button"
                        onClick={() => decideRefund(rf.id, 'Rejected')}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
