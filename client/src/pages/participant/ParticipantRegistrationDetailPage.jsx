import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  QrCode,
  Star,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { QrPassVisual } from '../../components/common/QrPassVisual';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { participantService } from '../../services/participantService';

export function ParticipantRegistrationDetailPage() {
  const { id } = useParams();
  const [reg, setReg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [refundReason, setRefundReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [feedbackForm, setFeedbackForm] = useState({ rating: 5, comment: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await participantService.getRegistrationDetails(id);
      setReg(res.data?.registration || null);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleVerifyPayment(pendingPayment) {
    setMsg({ type: '', text: '' });
    try {
      const sandboxPaymentId = `pay_ks_verified_${Date.now()}`;
      const res = await participantService.verifyPayment(id, {
        gatewayOrderId: pendingPayment.gatewayOrderId,
        gatewayPaymentId: sandboxPaymentId,
        gatewaySignature: '',
      });
      setReg(res.data?.registration);
      setMsg({ type: 'success', text: res.message });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleRetryPayment() {
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.retryPayment(id);
      setReg(res.data?.registration);
      setMsg({ type: 'success', text: res.message });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleCancel() {
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.cancelRegistration(id, cancelReason || 'User cancelled');
      setReg(res.data?.registration);
      setCancelReason('');
      setMsg({ type: 'success', text: res.message });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleRefund(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.submitRefund(id, refundReason);
      setRefundReason('');
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleFeedback(e) {
    e.preventDefault();
    if (!reg?.event?.id) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.submitFeedback(reg.event.id, feedbackForm);
      setFeedbackForm({ rating: 5, comment: '' });
      setMsg({ type: 'success', text: res.message });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function downloadReceipt() {
    if (!reg) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.getReceipt(id);
      const r = res.data?.receipt;
      const lines = [
        'KHELSETU SPORTS EVENT REGISTRATION RECEIPT',
        '========================================',
        `Receipt Number: ${r.receiptNumber}`,
        `Registration Code: ${r.registrationCode}`,
        `Event: ${r.eventTitle}`,
        `Venue: ${r.venue || ''}`,
        `Mode: ${r.participationMode}${r.teamName ? ` (${r.teamName})` : ''}`,
        `BIB Number: ${r.bibNumber || 'Pending Allocation'}`,
        `QR Pass Ref: ${r.qrTokenPreview || 'N/A'}`,
        `Amount Paid: ${r.currency} ${r.amountPaid}`,
        `Gateway Order: ${r.gatewayOrderId}`,
        `Gateway Payment: ${r.gatewayPaymentId}`,
        `Verified At: ${new Date(r.paidAt).toISOString()}`,
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${r.receiptNumber}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-500">Loading registration pass...</p>;
  }

  if (!reg) {
    return (
      <Card title="Registration Not Found">
        <Link to="/participant" className="text-sm font-semibold text-sky-700 hover:underline">
          ← Back to Participant Dashboard
        </Link>
      </Card>
    );
  }

  const pendingPayment = reg.payments?.find((p) => p.status === 'Pending');
  const paidPayment = reg.payments?.find((p) => p.status === 'Success');
  const isConfirmed = reg.status === 'Confirmed';

  return (
    <div className="space-y-6">
      <Link
        to="/participant"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-sky-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Participant Dashboard
      </Link>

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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card
            title={reg.event?.title}
            subtitle={`Code: ${reg.registrationCode} · Mode: ${reg.participationMode}`}
            action={
              <StatusPill
                variant={isConfirmed ? 'success' : reg.status === 'Cancelled' ? 'error' : 'warning'}
                label={reg.status}
              />
            }
          >
            <div className="grid gap-4 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">Attendance Status</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{reg.attendanceStatus}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">BIB Number</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {reg.bibNumber || 'Pending Allocation'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">Fee Paid</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {reg.feeAmount === 0 ? 'Free' : `₹${reg.feeAmount.toLocaleString('en-IN')}`}
                </p>
              </div>
            </div>

            {pendingPayment && reg.status === 'Pending' && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
                <div>
                  <p className="font-bold text-amber-950">Payment Verification Pending</p>
                  <p className="text-amber-800">
                    Order: {pendingPayment.gatewayOrderId} · ₹
                    {pendingPayment.amount.toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleVerifyPayment(pendingPayment)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
                >
                  <CreditCard className="h-4 w-4" />
                  Complete &amp; Verify Payment
                </button>
              </div>
            )}

            {!pendingPayment && !paidPayment && reg.status === 'Pending' && reg.feeAmount > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs">
                <div>
                  <p className="font-bold text-rose-900">Previous Payment Attempt Failed</p>
                  <p className="text-rose-700">Create a new payment order to confirm your slot.</p>
                </div>
                <button
                  type="button"
                  onClick={handleRetryPayment}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700"
                >
                  <CreditCard className="h-4 w-4" />
                  Retry Payment
                </button>
              </div>
            )}

            {isConfirmed && (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={downloadReceipt}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Download Receipt
                </button>
              </div>
            )}
          </Card>

          {reg.teamRegistration && (
            <Card
              title={`Team Registration: ${reg.teamRegistration.teamName}`}
              subtitle={`Captain: ${reg.teamRegistration.captain?.fullName} (${reg.teamRegistration.captain?.email} · ${reg.teamRegistration.captain?.phoneNo})`}
            >
              <div className="space-y-1.5 text-xs">
                {(reg.teamRegistration.members || []).map((m) => (
                  <div
                    key={m.slot}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span>
                      <strong>#{m.slot} {m.fullName}</strong> · {m.roleLabel || 'Player'}
                    </span>
                    <span className="text-slate-500">
                      {m.email} · {m.phoneNo}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {reg.statusHistory?.length > 0 && (
            <Card title="Registration Status History">
              <div className="space-y-2 text-xs">
                {reg.statusHistory.map((h) => (
                  <div key={h.id} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <span className="font-bold text-slate-900">
                        {h.previousStatus ? `${h.previousStatus} → ` : ''}
                        {h.newStatus}
                      </span>
                      {h.remarks && <p className="mt-0.5 text-slate-600">{h.remarks}</p>}
                    </div>
                    <span className="shrink-0 text-slate-400">
                      {new Date(h.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Schedule & Announcements */}
          {reg.schedules?.length > 0 && (
            <Card title="Event Schedule">
              <div className="space-y-2 text-xs">
                {reg.schedules.map((s) => (
                  <div key={s.id} className="flex justify-between rounded-xl bg-slate-50 p-3">
                    <div>
                      <strong className="text-slate-900">{s.title}</strong>
                      {s.venueArea && <p className="text-slate-500">{s.venueArea}</p>}
                    </div>
                    <span className="font-medium text-slate-700">
                      {s.startTime} {s.endTime ? `– ${s.endTime}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {reg.announcements?.length > 0 && (
            <Card title="Organizer Announcements">
              <div className="space-y-2 text-xs">
                {reg.announcements.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 p-3">
                    <strong className="text-slate-900">{a.title}</strong>
                    <p className="mt-1 text-slate-600">{a.message}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* QR Pass & Cancellation/Refunds/Feedback */}
        <div className="space-y-6">
          <Card title="Digital Entry QR Pass" action={<QrCode className="h-5 w-5 text-emerald-600" />}>
            {isConfirmed && (reg.qrVerificationToken || reg.qrTokenPreview) ? (
              <div className="space-y-2 text-center">
                <QrPassVisual
                  token={reg.qrVerificationToken}
                  previewCode={reg.qrTokenPreview}
                  bibNumber={reg.bibNumber}
                />
                <p className="text-[11px] text-slate-500">
                  Present this QR pass at venue check-in checkpoints. Payload contains an encrypted
                  HMAC reference only (no sensitive personal data).
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                QR pass activates automatically once registration payment is verified.
              </p>
            )}
          </Card>

          {reg.status !== 'Cancelled' &&
            reg.event?.executionStatus === 'Upcoming' && (
              <Card
                title="Cancel Registration"
                action={<XCircle className="h-4 w-4 text-rose-600" />}
              >
                <div className="space-y-2.5 text-xs">
                  {reg.event?.cancellationPolicy && (
                    <p className="text-slate-600">
                      <strong>Policy:</strong> {reg.event.cancellationPolicy}
                    </p>
                  )}
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation (optional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="w-full rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Cancel This Registration
                  </button>
                </div>
              </Card>
            )}

          {paidPayment && (
            <Card title="Refund Request">
              <form onSubmit={handleRefund} className="space-y-2.5 text-xs">
                <textarea
                  rows={2}
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Describe why you are requesting a refund..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white"
                >
                  Submit Refund Request (₹{paidPayment.amount})
                </button>
              </form>
              {paidPayment.refundRequests?.length > 0 && (
                <div className="mt-3 space-y-1 text-xs">
                  {paidPayment.refundRequests.map((rf) => (
                    <div key={rf.id} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                      <span>₹{rf.amount}</span>
                      <StatusPill variant="info" label={rf.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {reg.event?.executionStatus === 'Completed' && isConfirmed && (
            <Card title="Submit Event Feedback" action={<Star className="h-4 w-4 text-amber-500" />}>
              <form onSubmit={handleFeedback} className="space-y-2.5 text-xs">
                <select
                  value={feedbackForm.rating}
                  onChange={(e) =>
                    setFeedbackForm((p) => ({ ...p, rating: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  required
                  value={feedbackForm.comment}
                  onChange={(e) =>
                    setFeedbackForm((p) => ({ ...p, comment: e.target.value }))
                  }
                  placeholder="Share your experience..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Submit Feedback
                </button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
