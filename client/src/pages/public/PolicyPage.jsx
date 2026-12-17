import { FileText } from 'lucide-react';
import { Card } from '../../components/ui/Card';

const POLICY_COPY = {
  terms: {
    title: 'Terms and Conditions',
    subtitle: 'Platform usage rules for Visitors, Participants, Organizers, and Volunteers',
    sections: [
      {
        heading: '1. Account Accuracy & Eligibility',
        body: 'Users must provide accurate identity, phone, and age/eligibility details. Creating multiple duplicate accounts to bypass event limits or bans is prohibited.',
      },
      {
        heading: '2. Event Conduct & Organizer Rules',
        body: 'All participants and volunteers must follow event-specific safety directives, BIB/QR verification checks, and published venue rules.',
      },
      {
        heading: '3. Platform Governance',
        body: 'KhelSetu reserves the right to unpublish non-compliant events or suspend accounts violating fair play and safety standards.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How KhelSetu collects, protects, and restricts personal participant information',
    sections: [
      {
        heading: '1. Data Minimization & Role Scoping',
        body: 'Personal phone numbers, emergency contacts, medical notes, and addresses are restricted strictly to authenticated account owners and authorized event staff.',
      },
      {
        heading: '2. Cookie & Session Security',
        body: 'Authentication relies on encrypted JWTs stored in HttpOnly, SameSite cookies with rotating refresh tokens.',
      },
      {
        heading: '3. Retention & Deactivation',
        body: 'Users can deactivate their accounts from Profile & Security settings while preserving necessary historical event and financial audit records.',
      },
    ],
  },
  cancellation: {
    title: 'Event Cancellation & Refund Policy',
    subtitle: 'Standard platform guidelines and event-specific cancellation disclosures',
    sections: [
      {
        heading: '1. Event-Specific Rules Take Precedence',
        body: 'Each published event displays its cancellation deadline, partial refund percentage, and BIB transfer window on its Event Details page prior to registration.',
      },
      {
        heading: '2. Organizer-Initiated Cancellations',
        body: 'If an approved event is cancelled by the organizer due to weather or safety directives, registered paid participants receive full refund processing according to gateway timelines.',
      },
      {
        heading: '3. Free Community Events',
        body: 'Participants registered for free events should cancel in advance via their dashboard so waitlisted athletes can claim open slots.',
      },
    ],
  },
};

export function PolicyPage({ type = 'terms' }) {
  const doc = POLICY_COPY[type] || POLICY_COPY.terms;

  return (
    <div className="mx-auto max-w-3xl py-4">
      <Card
        title={doc.title}
        subtitle={doc.subtitle}
        action={<FileText className="h-5 w-5 text-emerald-600" />}
      >
        <div className="space-y-5">
          {doc.sections.map((sec) => (
            <section key={sec.heading} className="space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">{sec.heading}</h2>
              <p className="text-sm leading-relaxed text-slate-600">{sec.body}</p>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}
