import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Card } from '../../components/ui/Card';
import { publicService } from '../../services/publicService';

const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  phoneNo: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (v) => !v || /^[+]?[0-9\s()-]{10,18}$/.test(v),
      'Enter a valid phone number'
    ),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(180),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
  assignedRole: z.enum(['Admin', 'Organizer']).default('Admin'),
});

export function ContactPage() {
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get('eventId') || '';

  const [submittedMsg, setSubmittedMsg] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phoneNo: '',
      subject: eventId ? `Event Inquiry (Ref #${eventId})` : '',
      message: '',
      assignedRole: eventId ? 'Organizer' : 'Admin',
    },
  });

  async function onSubmit(data) {
    setServerError('');
    setSubmittedMsg('');
    try {
      const res = await publicService.submitContactInquiry({
        ...data,
        ...(eventId ? { eventId } : {}),
      });
      const ticketLabel = res.data?.inquiry?.ticketCode
        ? ` (Ticket: ${res.data.inquiry.ticketCode})`
        : '';
      setSubmittedMsg(`${res.message}${ticketLabel}`);
      reset();
    } catch (err) {
      setServerError(err.message || 'Could not submit inquiry');
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-4">
      <Card
        title="Contact & Event Inquiry"
        subtitle={
          eventId
            ? `Sending inquiry regarding Event #${eventId}`
            : 'Questions about events, organizer onboarding, sponsorships, or support'
        }
        action={<Mail className="h-5 w-5 text-emerald-600" />}
      >
        {submittedMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submittedMsg}</span>
          </div>
        )}

        {serverError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700">
                Your Name
              </label>
              <input
                id="contact-name"
                type="text"
                {...register('name')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                {...register('email')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-phone" className="block text-xs font-medium text-slate-700">
                Phone Number (Optional)
              </label>
              <input
                id="contact-phone"
                type="tel"
                {...register('phoneNo')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.phoneNo && (
                <p className="mt-1 text-xs text-rose-600">{errors.phoneNo.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-700">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                {...register('subject')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.subject && (
                <p className="mt-1 text-xs text-rose-600">{errors.subject.message}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="contact-recipient" className="block text-xs font-medium text-slate-700">
              Route Inquiry To
            </label>
            <select
              id="contact-recipient"
              {...register('assignedRole')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Admin">Platform Admin Support</option>
              {eventId && <option value="Organizer">Event Organizer Team</option>}
            </select>
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700">
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              {...register('message')}
              placeholder="Write your question or inquiry details..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.message && (
              <p className="mt-1 text-xs text-rose-600">{errors.message.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {isSubmitting ? 'Submitting...' : 'Submit Inquiry'}
          </button>
        </form>
      </Card>
    </div>
  );
}
