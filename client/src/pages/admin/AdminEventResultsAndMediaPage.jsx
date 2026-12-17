import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EventBudgetWorkspace } from '../../components/events/EventBudgetWorkspace';
import { EventResultsCertificatesWorkspace } from '../../components/events/EventResultsCertificatesWorkspace';
import { EventMediaSponsorWorkspace } from '../../components/events/EventMediaSponsorWorkspace';

export function AdminEventResultsAndMediaPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('results');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div>
          <Link to="/admin/events" className="text-xs font-semibold text-indigo-600 hover:underline">
            ← Back to Event Management
          </Link>
          <h1 className="mt-1 text-xl font-extrabold text-slate-900">
            Admin Event Results, Certificates, Sponsors, Gallery &amp; Budget
          </h1>
          <p className="text-xs text-slate-500">
            Manage published standings, certificate eligibility &amp; issuance, event sponsors, media albums, and event expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'results'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Results &amp; Certificates
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'media'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Sponsors &amp; Gallery
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('budget')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'budget'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Budget &amp; Expenses
          </button>
        </div>
      </div>

      {activeTab === 'results' && (
        <EventResultsCertificatesWorkspace basePrefix="/api/admin" eventId={id} />
      )}
      {activeTab === 'media' && (
        <EventMediaSponsorWorkspace basePrefix="/api/admin" eventId={id} />
      )}
      {activeTab === 'budget' && (
        <EventBudgetWorkspace basePrefix="/api/admin" eventId={id} />
      )}
    </div>
  );
}
