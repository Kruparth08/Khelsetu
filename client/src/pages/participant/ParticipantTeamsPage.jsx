import { useEffect, useState } from 'react';
import { Check, MailPlus, Users, X } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { participantService } from '../../services/participantService';

export function ParticipantTeamsPage() {
  const [data, setData] = useState({
    teams: [],
    incomingInvitations: [],
    teamEligibleEvents: [],
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [newTeam, setNewTeam] = useState({ eventId: '', teamName: '' });
  const [inviteInputs, setInviteInputs] = useState({});

  async function load() {
    setLoading(true);
    try {
      const res = await participantService.listTeams();
      setData(res.data || { teams: [], incomingInvitations: [], teamEligibleEvents: [] });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreateTeam(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.createTeam({
        eventId: Number(newTeam.eventId),
        teamName: newTeam.teamName,
      });
      setNewTeam({ eventId: '', teamName: '' });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleInvite(teamId) {
    const email = (inviteInputs[teamId] || '').trim();
    if (!email) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.inviteMember(teamId, email);
      setInviteInputs((p) => ({ ...p, [teamId]: '' }));
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleRespond(invId, decision) {
    setMsg({ type: '', text: '' });
    try {
      const res = await participantService.respondInvitation(invId, decision);
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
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

      {/* Incoming Team Invitations */}
      {data.incomingInvitations.length > 0 && (
        <Card title="Incoming Team Invitations">
          <div className="space-y-2.5 text-xs">
            {data.incomingInvitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3.5"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {inv.teamName} — {inv.event.title}
                  </p>
                  <p className="text-slate-600">Captain: {inv.captainName}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespond(inv.id, 'Accepted')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(inv.id, 'Declined')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-700"
                  >
                    <X className="h-3.5 w-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Create Team */}
      <Card
        title="Create a New Event Team"
        subtitle="Create a squad for any upcoming Team or Hybrid event and invite players"
        action={<Users className="h-5 w-5 text-sky-600" />}
      >
        <form onSubmit={handleCreateTeam} className="grid gap-3 sm:grid-cols-3">
          <select
            required
            value={newTeam.eventId}
            onChange={(e) => setNewTeam((p) => ({ ...p, eventId: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select Team Event...</option>
            {data.teamEligibleEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
                {ev.minTeamSize && ev.maxTeamSize && ev.minTeamSize !== ev.maxTeamSize
                  ? ` (Team Size: ${ev.minTeamSize}–${ev.maxTeamSize})`
                  : ev.teamSize || ev.minTeamSize
                    ? ` (Team Size: ${ev.teamSize || ev.minTeamSize})`
                    : ''}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Team Name (e.g. Navrang United)"
            value={newTeam.teamName}
            onChange={(e) => setNewTeam((p) => ({ ...p, teamName: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Create Team as Captain
          </button>
        </form>
      </Card>

      {/* My Teams Roster */}
      <Card title={`My Teams (${data.teams.length})`}>
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading teams...</p>
        ) : data.teams.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            You haven’t joined or created any teams yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.teams.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{t.teamName}</p>
                    <p className="text-slate-500">{t.event.title}</p>
                  </div>
                  <StatusPill variant="info" label={t.isCaptain ? 'Captain' : t.myRole} />
                </div>

                <div className="mt-3 space-y-1">
                  <p className="font-semibold text-slate-600">
                    Roster ({t.members.length}
                    {t.event?.minTeamSize &&
                    t.event?.maxTeamSize &&
                    t.event.minTeamSize !== t.event.maxTeamSize
                      ? ` / ${t.event.minTeamSize}–${t.event.maxTeamSize} required`
                      : t.event?.teamSize || t.event?.minTeamSize
                        ? ` / ${t.event.teamSize || t.event.minTeamSize} required`
                        : ''}
                    ):
                  </p>
                  {t.members.map((m) => (
                    <div key={m.id} className="flex justify-between rounded bg-slate-50 px-2.5 py-1">
                      <span>{m.name}</span>
                      <span className="text-slate-500">{m.roleLabel}</span>
                    </div>
                  ))}
                </div>

                {t.invitations.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <p className="font-semibold text-slate-500">Invitations:</p>
                    {t.invitations.map((inv) => (
                      <div key={inv.id} className="flex justify-between text-[11px] text-slate-500">
                        <span>{inv.invitedEmail}</span>
                        <span>{inv.status}</span>
                      </div>
                    ))}
                  </div>
                )}

                {t.isCaptain && (
                  <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                    <input
                      type="email"
                      placeholder="Invite member by email..."
                      value={inviteInputs[t.id] || ''}
                      onChange={(e) =>
                        setInviteInputs((p) => ({ ...p, [t.id]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleInvite(t.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
                    >
                      <MailPlus className="h-3.5 w-3.5" /> Invite
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
