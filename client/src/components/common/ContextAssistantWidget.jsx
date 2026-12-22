import { useEffect, useState } from 'react';
import { Bot, Loader2, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { aiService } from '../../services/aiService';

const ROLE_PROMPTS = {
  Admin: [
    'Show pending approvals and refunds status',
    'How many published events are active?',
  ],
  Organizer: [
    'Summarize my events and active risk alerts',
    'How many drafts do I have?',
  ],
  Participant: [
    'Show my registrations and BIB status',
    'How do refunds work?',
  ],
  Volunteer: [
    'Show my assigned volunteer shifts and tasks',
    'Where can I update availability?',
  ],
  Visitor: [
    'What upcoming events are open now?',
    'How do I verify a certificate?',
  ],
};

export function ContextAssistantWidget() {
  const { primaryRole } = useAuth();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState(null);

  const effectiveRole = primaryRole || 'Visitor';
  const suggestions = ROLE_PROMPTS[effectiveRole] || ROLE_PROMPTS.Visitor;

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  async function submitQuestion(textToAsk) {
    const clean = String(textToAsk ?? question).trim();
    if (clean.length < 2) return;
    setLoading(true);
    setError('');
    try {
      const res = await aiService.askContextAssistant({ question: clean });
      setReply(res.data || null);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed right-5 bottom-5 z-40 print:hidden">
      {open ? (
        <div
          className="w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-96"
          role="dialog"
          aria-label="KhelSetu Context Assistant"
        >
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <div>
                <p className="text-xs font-bold">KhelSetu Context Assistant</p>
                <p className="text-[10px] text-slate-300">
                  Permission-aware · {effectiveRole} Scope
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto p-4 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitQuestion(prompt)}
                  disabled={loading}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {error}
              </div>
            )}

            {reply ? (
              <div className="space-y-2.5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{reply.scope}</span>
                </div>
                <p className="leading-relaxed text-slate-800">{reply.answer}</p>
                {reply.facts?.length > 0 && (
                  <ul className="space-y-1 border-t border-emerald-100 pt-2 text-[11px] text-slate-600">
                    {reply.facts.map((fact, idx) => (
                      <li key={idx}>• {fact}</li>
                    ))}
                  </ul>
                )}
                {reply.links?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {reply.links.map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        onClick={() => setOpen(false)}
                        className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
                      >
                        {link.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-3 text-slate-500">
                Ask about events, registrations, approvals, risk alerts, refunds, or certificates.
                Responses strictly follow your signed-in permission scope.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-2.5"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question..."
              aria-label="Ask KhelSetu assistant"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 2}
              aria-label="Send assistant question"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open KhelSetu Context Assistant"
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:bg-slate-800"
        >
          <Bot className="h-4 w-4 text-emerald-400" />
          <span>AI Assistant</span>
        </button>
      )}
    </div>
  );
}
