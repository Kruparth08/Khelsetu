import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Database,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { z } from 'zod';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { useApiHealth } from '../../hooks/useApiHealth';
import { apiRequest } from '../../services/apiClient';

const echoSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Enter a test payload between 1 and 200 characters')
    .max(200, 'Payload cannot exceed 200 characters'),
});

const STACK_GROUPS = [
  {
    layer: 'Frontend',
    items: [
      'React 19 + Vite',
      'Tailwind CSS 4',
      'React Router DOM',
      'React Hook Form + Zod',
      'Recharts',
    ],
  },
  {
    layer: 'Backend & Security',
    items: [
      'Node.js + Express 5',
      'Helmet + CORS (Credentials)',
      'Zod Request Validation',
      'Standardized Envelope & Request IDs',
      'JWT + HttpOnly Cookie Foundation',
    ],
  },
  {
    layer: 'Data & Integrations',
    items: [
      'PostgreSQL + Prisma 6 ORM',
      'Idempotent Role & Category Seeds',
      'Cloudinary Media Config',
      'Nodemailer / Resend Mail Config',
      'Razorpay Signature & Webhook Config',
    ],
  },
];

const MILESTONE_READINESS = [
  { stage: '1. Foundation', ready: 100 },
  { stage: '2. Auth & RBAC', ready: 100 },
  { stage: '3. Public Web', ready: 100 },
  { stage: '4. Events/Reg', ready: 100 },
  { stage: '5. Volunteers', ready: 5 },
  { stage: '6. Admin KPI', ready: 100 },
];

/**
 * Phase 1 Section 1 verification & architecture overview page.
 */
export function FoundationLandingPage() {
  const {
    loading,
    apiConnected,
    dbConnected,
    dbReason,
    integrations,
    error,
    refresh,
  } = useApiHealth();

  const [echoResult, setEchoResult] = useState(null);
  const [echoError, setEchoError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(echoSchema),
    defaultValues: {
      message: 'KhelSetu Phase 1 API & Zod pipeline check',
    },
  });

  async function submitValidationCheck(payload) {
    setSubmitting(true);
    setEchoResult(null);
    setEchoError(null);
    try {
      const response = await apiRequest('/api/health/validate-test', {
        method: 'POST',
        body: payload,
      });
      setEchoResult(response);
    } catch (err) {
      setEchoError({
        message: err.message,
        code: err.code || 'REQUEST_FAILED',
        errors: err.errors || [],
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100">
              <Layers className="h-3.5 w-3.5" />
              Phase 1 · Section 1: Project Foundation &amp; Architecture
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              KhelSetu Sports Event Management Platform
            </h1>
            <p className="text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              Modular full-stack baseline connecting the React 19 client, Express 5 API
              pipeline, PostgreSQL + Prisma 6 schema foundation, Zod validation, and
              external service configurations.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-950 shadow-xs transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60 lg:self-center"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Checking Services...' : 'Refresh Health'}
          </button>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card
          title="Express API Server"
          subtitle="CORS, Helmet, Request IDs"
          action={
            <StatusPill
              variant={loading ? 'info' : apiConnected ? 'success' : 'error'}
              label={loading ? 'Checking' : apiConnected ? 'Connected' : 'Unreachable'}
            />
          }
        >
          <div className="flex items-start gap-3 text-sm text-slate-600">
            <Server className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p>
                Health endpoint:{' '}
                <code className="font-mono text-xs text-slate-800">GET /api/health</code>
              </p>
              {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
            </div>
          </div>
        </Card>

        <Card
          title="PostgreSQL + Prisma 6"
          subtitle="Foundation schema & seeds"
          action={
            <StatusPill
              variant={loading ? 'info' : dbConnected ? 'success' : 'warning'}
              label={loading ? 'Checking' : dbConnected ? 'Connected' : 'Not Ready'}
            />
          }
        >
          <div className="flex items-start gap-3 text-sm text-slate-600">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p>
                Probe:{' '}
                <code className="font-mono text-xs text-slate-800">GET /api/health/db</code>
              </p>
              {!dbConnected && dbReason && (
                <p className="mt-1 text-xs text-amber-700">{dbReason}</p>
              )}
              {dbConnected && (
                <p className="mt-1 text-xs text-emerald-700">
                  Prisma pool responded cleanly.
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card
          title="Service Providers"
          subtitle="Configured via environment"
          action={
            <StatusPill variant="info" label="Env Driven" />
          }
        >
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-center justify-between">
              <span>Cloudinary Storage</span>
              <StatusPill
                variant={integrations?.cloudinary ? 'success' : 'neutral'}
                label={integrations?.cloudinary ? 'Configured' : 'Pending Env'}
              />
            </li>
            <li className="flex items-center justify-between">
              <span>Email (SMTP / Resend)</span>
              <StatusPill
                variant={integrations?.email ? 'success' : 'neutral'}
                label={integrations?.email ? 'Configured' : 'Pending Env'}
              />
            </li>
            <li className="flex items-center justify-between">
              <span>Razorpay Payments</span>
              <StatusPill
                variant={integrations?.payments ? 'success' : 'neutral'}
                label={integrations?.payments ? 'Configured' : 'Pending Env'}
              />
            </li>
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="End-to-End Validation Check"
          subtitle="Tests React Hook Form + client Zod + Express validate() middleware"
          action={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
        >
          <form
            onSubmit={handleSubmit(submitValidationCheck)}
            className="space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="validation-message"
                className="block text-sm font-medium text-slate-700"
              >
                Payload Message
              </label>
              <input
                id="validation-message"
                type="text"
                {...register('message')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-xs focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
                placeholder="Enter test string for POST /api/health/validate-test"
              />
              {errors.message && (
                <p className="mt-1 text-xs text-rose-600">{errors.message.message}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send Valid Request'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitValidationCheck({ message: '' })}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Test Server 400 Envelope
              </button>
            </div>
          </form>

          {echoResult && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-emerald-300">
              {JSON.stringify(echoResult, null, 2)}
            </pre>
          )}
          {echoError && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-rose-950 p-3 font-mono text-xs text-rose-200">
              {JSON.stringify(echoError, null, 2)}
            </pre>
          )}
        </Card>

        <Card
          title="Phase 1 Milestone Foundation Readiness"
          subtitle="Section 1 architecture established; feature modules scaffolded for Sections 2+"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={MILESTONE_READINESS}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  unit="%"
                />
                <Tooltip formatter={(value) => [`${value}%`, 'Scaffolding']} />
                <Bar dataKey="ready" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {STACK_GROUPS.map((group) => (
          <Card key={group.layer} title={group.layer}>
            <ul className="space-y-2">
              {group.items.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-sm text-slate-700"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
