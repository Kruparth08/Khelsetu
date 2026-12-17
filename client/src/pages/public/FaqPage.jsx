import { useEffect, useState } from 'react';
import { HelpCircle, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicService } from '../../services/publicService';

export function FaqPage() {
  const [faqs, setFaqs] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    publicService
      .listFaqs()
      .then((res) => setFaqs(res.data?.faqs || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = faqs.filter(
    (f) =>
      !query.trim() ||
      f.question.toLowerCase().includes(query.toLowerCase()) ||
      f.answer.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <HelpCircle className="h-6 w-6 text-emerald-600" />
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-slate-500">
          Quick answers about event discovery, registration, refunds, and volunteer roles
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading FAQs...</p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">No FAQs matched your search.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <details
              key={item.id}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              open
            >
              <summary className="cursor-pointer list-none text-sm font-bold text-slate-900">
                <span className="mr-2 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
                  {item.category}
                </span>
                {item.question}
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-slate-100 p-5 text-sm text-slate-700">
        Still have a question?{' '}
        <Link to="/contact" className="font-semibold text-emerald-700 hover:underline">
          Contact KhelSetu Support →
        </Link>
      </div>
    </div>
  );
}
