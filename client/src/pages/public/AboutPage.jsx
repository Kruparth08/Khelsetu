import { Award, CheckCircle2, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';

export function AboutPage() {
  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-slate-900 p-8 text-white">
        <span className="text-xs font-bold tracking-wider text-emerald-400 uppercase">
          About KhelSetu
        </span>
        <h1 className="mt-2 text-3xl font-extrabold">
          Bridging Grassroots Sports Organizers, Athletes &amp; Volunteers
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          KhelSetu replaces fragmented spreadsheets, manual cash collection, and unverified
          registrations with one unified sports event management platform. Every public event
          undergoes structured approval before publication.
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <Card
          title="Verified Event Governance"
          action={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
        >
          <p className="text-sm text-slate-600">
            Organizers submit full venue, capacity, rule, and safety details for review before
            events go live on the public catalogue.
          </p>
        </Card>
        <Card
          title="Unified Multi-Role Access"
          action={<Users className="h-5 w-5 text-emerald-600" />}
        >
          <p className="text-sm text-slate-600">
            Dedicated RBAC workspaces for Admins, Organizers, Participants, and Volunteers under
            one secure session system.
          </p>
        </Card>
        <Card
          title="Built for Community Scale"
          action={<Award className="h-5 w-5 text-emerald-600" />}
        >
          <p className="text-sm text-slate-600">
            Supports Athletics road runs, Cricket &amp; Football team leagues, and indoor
            championships with transparent fees and refund rules.
          </p>
        </Card>
      </div>

      <Card title="Phase 1 Core Principles">
        <ul className="grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
          {[
            'Public discovery available to Visitors without forced login',
            'Private participant details never leaked publicly',
            'Clear separation of event approval, publication & execution statuses',
            'Auditable administrative actions and transparent cancellation terms',
          ].map((point) => (
            <li key={point} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/events"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Explore Events
          </Link>
          <Link
            to="/contact"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Contact Us
          </Link>
        </div>
      </Card>
    </div>
  );
}
