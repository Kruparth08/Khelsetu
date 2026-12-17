import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateCertificatePdfBuffer } from '../utils/certificatePdf.js';
import { generateOpaqueToken, toIdString } from '../utils/crypto.js';
import { computeTournamentPointsTable, serializeMatch } from './operations.service.js';
import { notificationService } from './notification.service.js';

function csvCell(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function assertResultsAccess(actorId, actorRoles = [], eventId) {
  const event = await prisma.event.findFirst({
    where: { id: BigInt(eventId), deletedAt: null },
    include: { category: { select: { id: true, name: true } } },
  });
  if (!event) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  if (actorRoles.includes('Admin') || event.organizerId === BigInt(actorId)) {
    return { event, roleScope: actorRoles.includes('Admin') ? 'Admin' : 'Organizer' };
  }
  throw new AppError('You do not have permission to manage results or certificates for this event', 403, {
    code: 'FORBIDDEN',
  });
}

function serializeResult(r) {
  const participantName = r.participant
    ? `${r.participant.firstName} ${r.participant.lastName}`
    : null;
  const competitorName = r.competitorLabel || r.team?.teamName || participantName || 'Competitor';
  return {
    id: toIdString(r.id),
    eventId: toIdString(r.eventId),
    participantId: toIdString(r.participantId),
    teamId: toIdString(r.teamId),
    competitorLabel: competitorName,
    participantName,
    teamName: r.team?.teamName || null,
    categoryLabel: r.categoryLabel,
    divisionLabel: r.divisionLabel,
    rank: r.rank,
    scoreOrTime: r.scoreOrTime,
    numericScore: r.numericScore !== null && r.numericScore !== undefined ? Number(r.numericScore) : null,
    medal: r.medal,
    remarks: r.remarks,
    isPublished: r.isPublished,
    publishedAt: r.publishedAt,
    updatedAt: r.updatedAt,
    editHistory: (r.editHistory || []).map((h) => ({
      id: toIdString(h.id),
      previousRank: h.previousRank,
      newRank: h.newRank,
      previousScore: h.previousScore,
      newScore: h.newScore,
      previousMedal: h.previousMedal,
      newMedal: h.newMedal,
      reason: h.reason,
      editorName: h.editor ? `${h.editor.firstName} ${h.editor.lastName}` : 'System',
      createdAt: h.createdAt,
    })),
  };
}

function serializeCertificate(c) {
  return {
    id: toIdString(c.id),
    certificateNo: c.certificateNo,
    verificationCode: c.verificationCode,
    eventId: toIdString(c.eventId),
    eventTitle: c.event?.title || null,
    participantId: toIdString(c.participantId),
    teamId: toIdString(c.teamId),
    templateId: toIdString(c.templateId),
    templateName: c.template?.name || null,
    type: c.type,
    recipientName:
      c.recipientName ||
      (c.participant ? `${c.participant.firstName} ${c.participant.lastName}` : 'Participant'),
    achievementText: c.achievementText,
    categoryLabel: c.categoryLabel,
    status: c.status,
    reissueCount: c.reissueCount,
    previousCertNo: c.previousCertNo,
    remarks: c.remarks,
    issuedAt: c.issuedAt,
  };
}

export const resultsCertificatesService = {
  // === 11.1 ORGANIZER / ADMIN RESULTS & CERTIFICATES WORKSPACE ===
  async getWorkspace(actorId, actorRoles, eventId) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);

    const [results, registrations, teams, matches, certificates, templates] = await Promise.all([
      prisma.eventResult.findMany({
        where: { eventId: event.id },
        orderBy: [{ rank: 'asc' }, { id: 'asc' }],
        include: {
          participant: { select: { id: true, firstName: true, lastName: true, email: true } },
          team: { select: { id: true, teamName: true } },
          editHistory: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: { editor: { select: { firstName: true, lastName: true } } },
          },
        },
      }),
      prisma.registration.findMany({
        where: { eventId: event.id, status: 'Confirmed' },
        include: {
          participant: { select: { id: true, firstName: true, lastName: true, email: true, gender: true } },
          team: { select: { id: true, teamName: true } },
        },
        orderBy: { registeredAt: 'asc' },
      }),
      prisma.eventTeam.findMany({
        where: { eventId: event.id, status: { not: 'Cancelled' } },
        include: { captain: { select: { id: true, firstName: true, lastName: true } } },
      }),
      prisma.tournamentMatch.findMany({
        where: { eventId: event.id, status: { in: ['Completed', 'Walkover'] } },
      }),
      prisma.certificate.findMany({
        where: { eventId: event.id },
        orderBy: { issuedAt: 'desc' },
        include: {
          event: { select: { title: true } },
          participant: { select: { id: true, firstName: true, lastName: true, email: true } },
          template: { select: { id: true, name: true } },
        },
      }),
      prisma.certificateTemplate.findMany({
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { id: 'asc' }],
      }),
    ]);

    const rule =
      event.certificateRuleJson && typeof event.certificateRuleJson === 'object'
        ? event.certificateRuleJson
        : { eligibleMode: 'Confirmed', defaultTemplateId: null };

    return {
      event: {
        id: toIdString(event.id),
        title: event.title,
        categoryName: event.category?.name || null,
        participationCategory: event.participationCategory,
        genderDivision: event.genderDivision,
        executionStatus: event.executionStatus,
      },
      certificateRule: rule,
      results: results.map(serializeResult),
      participants: registrations.map((r) => ({
        registrationId: toIdString(r.id),
        participantId: toIdString(r.participant.id),
        name: `${r.participant.firstName} ${r.participant.lastName}`,
        email: r.participant.email,
        bibNumber: r.bibNumber,
        attendanceStatus: r.attendanceStatus,
        teamId: r.team ? toIdString(r.team.id) : null,
        teamName: r.team?.teamName || null,
      })),
      teams: teams.map((t) => ({
        id: toIdString(t.id),
        teamName: t.teamName,
        captainId: toIdString(t.captainId),
        captainName: `${t.captain.firstName} ${t.captain.lastName}`,
      })),
      completedMatchesCount: matches.length,
      certificates: certificates.map(serializeCertificate),
      templates: templates.map((t) => ({
        id: toIdString(t.id),
        name: t.name,
        type: t.type,
        isDefault: t.isDefault,
      })),
    };
  },

  async upsertResult(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);

    const pid = payload.participantId ? BigInt(payload.participantId) : null;
    let resolvedTeamId = payload.teamId ? BigInt(payload.teamId) : null;
    let resolvedLabel = payload.competitorLabel || null;

    if (resolvedTeamId && !resolvedLabel) {
      const team = await prisma.eventTeam.findUnique({ where: { id: resolvedTeamId } });
      if (team) resolvedLabel = team.teamName;
    } else if (pid && !resolvedLabel) {
      const usr = await prisma.user.findUnique({
        where: { id: pid },
        select: { firstName: true, lastName: true },
      });
      if (usr) resolvedLabel = `${usr.firstName} ${usr.lastName}`;
    }

    let existing = null;
    if (payload.resultId) {
      existing = await prisma.eventResult.findFirst({
        where: { id: BigInt(payload.resultId), eventId: event.id },
      });
    } else if (pid) {
      existing = await prisma.eventResult.findUnique({
        where: { eventId_participantId: { eventId: event.id, participantId: pid } },
      });
    } else if (resolvedTeamId) {
      existing = await prisma.eventResult.findFirst({
        where: { eventId: event.id, teamId: resolvedTeamId },
      });
    }

    const cleanMedal = payload.medal === '' ? null : payload.medal ?? null;
    const saved = await prisma.$transaction(async (tx) => {
      let row;
      if (existing) {
        row = await tx.eventResult.update({
          where: { id: existing.id },
          data: {
            ...(resolvedLabel ? { competitorLabel: resolvedLabel } : {}),
            ...(payload.categoryLabel !== undefined ? { categoryLabel: payload.categoryLabel } : {}),
            ...(payload.divisionLabel !== undefined ? { divisionLabel: payload.divisionLabel } : {}),
            ...(payload.rank !== undefined ? { rank: payload.rank } : {}),
            ...(payload.scoreOrTime !== undefined ? { scoreOrTime: payload.scoreOrTime } : {}),
            ...(payload.numericScore !== undefined ? { numericScore: payload.numericScore } : {}),
            ...(payload.medal !== undefined ? { medal: cleanMedal } : {}),
            ...(payload.remarks !== undefined ? { remarks: payload.remarks } : {}),
            ...(payload.isPublished !== undefined ? { isPublished: payload.isPublished } : {}),
          },
        });
        await tx.resultEditHistory.create({
          data: {
            resultId: row.id,
            editorId: BigInt(actorId),
            previousRank: existing.rank,
            newRank: row.rank,
            previousScore: existing.scoreOrTime,
            newScore: row.scoreOrTime,
            previousMedal: existing.medal,
            newMedal: row.medal,
            reason: payload.editReason || 'Authorized result update',
          },
        });
      } else {
        row = await tx.eventResult.create({
          data: {
            eventId: event.id,
            participantId: pid,
            teamId: resolvedTeamId,
            competitorLabel: resolvedLabel,
            categoryLabel: payload.categoryLabel || event.participationCategory || event.category?.name || null,
            divisionLabel: payload.divisionLabel || event.genderDivision || null,
            rank: payload.rank ?? null,
            scoreOrTime: payload.scoreOrTime || null,
            numericScore: payload.numericScore ?? null,
            medal: cleanMedal,
            remarks: payload.remarks || null,
            isPublished: payload.isPublished ?? true,
            recordedById: BigInt(actorId),
          },
        });
        await tx.resultEditHistory.create({
          data: {
            resultId: row.id,
            editorId: BigInt(actorId),
            newRank: row.rank,
            newScore: row.scoreOrTime,
            newMedal: row.medal,
            reason: payload.editReason || 'Initial official result entry',
          },
        });
      }
      return tx.eventResult.findUnique({
        where: { id: row.id },
        include: {
          participant: { select: { id: true, firstName: true, lastName: true } },
          team: { select: { id: true, teamName: true } },
          editHistory: {
            orderBy: { createdAt: 'desc' },
            include: { editor: { select: { firstName: true, lastName: true } } },
          },
        },
      });
    });

    await recordAuditLog({
      actorId,
      action: existing ? 'RESULT_UPDATED' : 'RESULT_RECORDED',
      entityType: 'EventResult',
      entityId: saved.id,
      details: { eventId, rank: saved.rank, medal: saved.medal, isPublished: saved.isPublished },
      ipAddress,
    });

    return serializeResult(saved);
  },

  async importTournamentWinners(actorId, actorRoles, eventId, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);
    const rounds = await prisma.tournamentRound.findMany({
      where: { eventId: event.id },
      orderBy: [{ roundNumber: 'desc' }],
      include: { matches: true },
    });
    if (rounds.length === 0) {
      throw new AppError('No tournament rounds found for this event', 404, {
        code: 'NO_TOURNAMENT',
      });
    }

    const finalRound = rounds[0];
    const finalMatch = (finalRound.matches || []).find(
      (m) => ['Completed', 'Walkover'].includes(m.status) && (m.winnerSlot === 'A' || m.winnerSlot === 'B')
    );

    const standings = computeTournamentPointsTable(
      rounds.flatMap((r) => (r.matches || []).map(serializeMatch))
    );

    let importedCount = 0;
    if (finalMatch && rounds[0]?.format === 'Knockout') {
      const winnerSlot = finalMatch.winnerSlot;
      const entries = [
        {
          rank: 1,
          medal: 'Gold',
          label: winnerSlot === 'A' ? finalMatch.competitorALabel : finalMatch.competitorBLabel,
          participantId: winnerSlot === 'A' ? finalMatch.participantAId : finalMatch.participantBId,
          teamId: winnerSlot === 'A' ? finalMatch.teamAId : finalMatch.teamBId,
          scoreOrTime: `${finalMatch.scoreA}-${finalMatch.scoreB} (${finalRound.name} Champion)`,
        },
        {
          rank: 2,
          medal: 'Silver',
          label: winnerSlot === 'A' ? finalMatch.competitorBLabel : finalMatch.competitorALabel,
          participantId: winnerSlot === 'A' ? finalMatch.participantBId : finalMatch.participantAId,
          teamId: winnerSlot === 'A' ? finalMatch.teamBId : finalMatch.teamAId,
          scoreOrTime: `${finalMatch.scoreA}-${finalMatch.scoreB} (${finalRound.name} Runner-Up)`,
        },
      ];

      for (const e of entries) {
        await this.upsertResult(
          actorId,
          actorRoles,
          eventId,
          {
            participantId: e.participantId ? Number(e.participantId) : null,
            teamId: e.teamId ? Number(e.teamId) : null,
            competitorLabel: e.label,
            rank: e.rank,
            medal: e.medal,
            scoreOrTime: e.scoreOrTime,
            numericScore: e.rank === 1 ? 100 : 80,
            isPublished: true,
            editReason: 'Imported from Knockout Final outcome',
          },
          { ipAddress }
        );
        importedCount += 1;
      }
    } else if (standings.length > 0) {
      for (let i = 0; i < Math.min(standings.length, 3); i += 1) {
        const st = standings[i];
        const medal = i === 0 ? 'Gold' : i === 1 ? 'Silver' : 'Bronze';
        // Only insert team/participant if we can match or label cleanly via team name
        const matchingTeam = await prisma.eventTeam.findFirst({
          where: { eventId: event.id, teamName: st.competitor },
        });
        await this.upsertResult(
          actorId,
          actorRoles,
          eventId,
          {
            teamId: matchingTeam ? Number(matchingTeam.id) : null,
            participantId: matchingTeam ? Number(matchingTeam.captainId) : null,
            competitorLabel: st.competitor,
            rank: i + 1,
            medal,
            scoreOrTime: `${st.points} pts (W:${st.won} D:${st.draw} L:${st.lost})`,
            numericScore: st.points,
            isPublished: true,
            editReason: 'Imported from Tournament Standings',
          },
          { ipAddress }
        );
        importedCount += 1;
      }
    }

    return { importedCount };
  },

  async togglePublishResults(actorId, actorRoles, eventId, isPublished, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);
    const updated = await prisma.eventResult.updateMany({
      where: { eventId: event.id },
      data: {
        isPublished,
        ...(isPublished ? { publishedAt: new Date() } : {}),
      },
    });
    await recordAuditLog({
      actorId,
      action: isPublished ? 'RESULTS_PUBLISHED' : 'RESULTS_UNPUBLISHED',
      entityType: 'Event',
      entityId: event.id,
      details: { count: updated.count },
      ipAddress,
    });
    return { updatedCount: updated.count, isPublished };
  },

  async exportResultsCsv(actorId, actorRoles, eventId) {
    const ws = await this.getWorkspace(actorId, actorRoles, eventId);
    const header = [
      'Rank',
      'Competitor',
      'Category',
      'Division',
      'Score / Time',
      'Medal',
      'Published',
      'Remarks',
    ];
    const rows = ws.results.map((r) => [
      csvCell(r.rank ?? ''),
      csvCell(r.competitorLabel),
      csvCell(r.categoryLabel || ''),
      csvCell(r.divisionLabel || ''),
      csvCell(r.scoreOrTime || ''),
      csvCell(r.medal || ''),
      csvCell(r.isPublished ? 'Published' : 'Draft'),
      csvCell(r.remarks || ''),
    ]);
    return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },

  // === 11.3 CERTIFICATES ===
  async updateCertificateRules(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);
    await prisma.event.update({
      where: { id: event.id },
      data: { certificateRuleJson: payload },
    });
    await recordAuditLog({
      actorId,
      action: 'CERTIFICATE_ELIGIBILITY_UPDATED',
      entityType: 'Event',
      entityId: event.id,
      details: payload,
      ipAddress,
    });
    return payload;
  },

  async issueCertificates(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);
    const rule =
      event.certificateRuleJson && typeof event.certificateRuleJson === 'object'
        ? event.certificateRuleJson
        : { eligibleMode: 'Confirmed', defaultTemplateId: null };

    const templateId = payload.templateId || rule.defaultTemplateId || null;
    const regs = await prisma.registration.findMany({
      where: {
        eventId: event.id,
        status: 'Confirmed',
        ...(Array.isArray(payload.participantIds) && payload.participantIds.length > 0
          ? { participantId: { in: payload.participantIds.map((id) => BigInt(id)) } }
          : {}),
      },
      include: {
        participant: { select: { id: true, firstName: true, lastName: true } },
        team: { select: { id: true, teamName: true } },
      },
    });

    const results = await prisma.eventResult.findMany({
      where: { eventId: event.id, isPublished: true },
    });
    const resultByUser = new Map(
      results.filter((r) => r.participantId).map((r) => [toIdString(r.participantId), r])
    );

    const eligibleRegs = regs.filter((r) => {
      if (rule.eligibleMode === 'CheckedIn') {
        return r.attendanceStatus === 'CheckedIn';
      }
      if (rule.eligibleMode === 'ResultPublished') {
        return resultByUser.has(toIdString(r.participantId));
      }
      return true;
    });

    if (eligibleRegs.length === 0) {
      throw new AppError(
        `No eligible participants matched event rule ("${rule.eligibleMode}")`,
        400,
        { code: 'NO_ELIGIBLE_PARTICIPANTS' }
      );
    }

    const issuedList = [];
    const yr = new Date().getFullYear();
    for (const r of eligibleRegs) {
      const uid = r.participantId;
      const resRow = resultByUser.get(toIdString(uid));
      const fullName = `${r.participant.firstName} ${r.participant.lastName}`.trim();
      const achievement =
        payload.achievementText ||
        (resRow?.rank
          ? `Rank #${resRow.rank}${resRow.medal ? ` (${resRow.medal})` : ''}`
          : `${payload.type} Recognition`);

      const existing = await prisma.certificate.findUnique({
        where: { eventId_participantId_type: { eventId: event.id, participantId: uid, type: payload.type } },
      });
      if (existing) {
        issuedList.push(serializeCertificate({ ...existing, event, participant: r.participant }));
        continue;
      }

      const certNo = `CERT-KS-${yr}-${toIdString(event.id)}-${generateOpaqueToken(3).toUpperCase()}`;
      const verifyCode = `VRF-${generateOpaqueToken(4).toUpperCase()}`;
      const created = await prisma.certificate.create({
        data: {
          certificateNo: certNo,
          verificationCode: verifyCode,
          eventId: event.id,
          participantId: uid,
          teamId: r.teamId,
          templateId: templateId ? BigInt(templateId) : null,
          type: payload.type,
          recipientName: fullName,
          achievementText: achievement,
          categoryLabel:
            resRow?.categoryLabel || event.participationCategory || event.category?.name || null,
          status: 'Issued',
          issuedById: BigInt(actorId),
        },
        include: {
          event: { select: { title: true } },
          participant: { select: { id: true, firstName: true, lastName: true } },
          template: { select: { id: true, name: true } },
        },
      });
      issuedList.push(serializeCertificate(created));
      await notificationService
        .dispatch({
          userId: uid,
          eventId: event.id,
          actorId,
          triggerType: 'CertificateIssued',
          title: `Digital Certificate Issued: ${event.title}`,
          message: `Your ${payload.type} certificate (${certNo}) is ready to download. Verify code: ${verifyCode}`,
          linkUrl: '/participant',
        })
        .catch(() => null);
    }

    await recordAuditLog({
      actorId,
      action: 'CERTIFICATES_ISSUED',
      entityType: 'Event',
      entityId: event.id,
      details: { count: issuedList.length, type: payload.type, eligibleMode: rule.eligibleMode },
      ipAddress,
    });

    return { issuedCount: issuedList.length, certificates: issuedList };
  },

  async reissueCertificate(actorId, actorRoles, eventId, certId, payload, { ipAddress } = {}) {
    const { event } = await assertResultsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.certificate.findFirst({
      where: { id: BigInt(certId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Certificate record not found for this event', 404, {
        code: 'CERTIFICATE_NOT_FOUND',
      });
    }

    const newCertNo =
      payload.status === 'Revoked'
        ? existing.certificateNo
        : `${existing.certificateNo.split('-R')[0]}-R${existing.reissueCount + 1}`;

    const updated = await prisma.certificate.update({
      where: { id: existing.id },
      data: {
        ...(payload.recipientName !== undefined ? { recipientName: payload.recipientName } : {}),
        ...(payload.type !== undefined ? { type: payload.type } : {}),
        ...(payload.achievementText !== undefined
          ? { achievementText: payload.achievementText }
          : {}),
        ...(payload.categoryLabel !== undefined ? { categoryLabel: payload.categoryLabel } : {}),
        status: payload.status,
        certificateNo: newCertNo,
        previousCertNo: existing.certificateNo,
        reissueCount: existing.reissueCount + 1,
        remarks: payload.remarks,
        issuedAt: new Date(),
      },
      include: {
        event: { select: { title: true } },
        participant: { select: { id: true, firstName: true, lastName: true } },
        template: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog({
      actorId,
      action: 'CERTIFICATE_REISSUED',
      entityType: 'Certificate',
      entityId: updated.id,
      details: {
        previousCertNo: existing.certificateNo,
        newCertNo: updated.certificateNo,
        status: updated.status,
        remarks: payload.remarks,
      },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: updated.participantId,
        eventId: updated.eventId,
        actorId,
        triggerType: 'CertificateIssued',
        title: `Certificate Updated (${updated.status}): ${updated.event?.title || 'Event'}`,
        message: `Certificate ${updated.certificateNo} status updated to ${updated.status}.`,
        linkUrl: '/participant',
      })
      .catch(() => null);

    return serializeCertificate(updated);
  },

  async generateCertificatePdf(certId, actorId, actorRoles = [], { participantOnly = false } = {}) {
    const cert = await prisma.certificate.findUnique({
      where: { id: BigInt(certId) },
      include: {
        event: true,
        participant: { select: { id: true, firstName: true, lastName: true } },
        template: true,
      },
    });
    if (!cert) {
      throw new AppError('Certificate not found', 404, { code: 'CERTIFICATE_NOT_FOUND' });
    }
    if (cert.status === 'Revoked') {
      throw new AppError('This certificate has been revoked and cannot be downloaded', 403, {
        code: 'CERTIFICATE_REVOKED',
      });
    }

    const uid = BigInt(actorId);
    const isOwner = cert.participantId === uid;
    const isEventManager =
      !participantOnly &&
      (actorRoles.includes('Admin') ||
        (actorRoles.includes('Organizer') && cert.event?.organizerId === uid));

    if (!isOwner && !isEventManager) {
      throw new AppError('You do not have permission to download this certificate', 403, {
        code: 'FORBIDDEN',
      });
    }

    let tpl = cert.template;
    if (!tpl) {
      tpl = await prisma.certificateTemplate.findFirst({
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { id: 'asc' }],
      });
    }

    const recipientName =
      cert.recipientName ||
      `${cert.participant?.firstName || ''} ${cert.participant?.lastName || ''}`.trim();

    const pdfBuffer = await generateCertificatePdfBuffer({
      certificate: cert,
      template: tpl,
      event: cert.event,
      recipientName,
    });

    return {
      filename: `${cert.certificateNo}.pdf`,
      pdfBuffer,
    };
  },

  // === 11.2 & 11.3 PUBLIC LEADERBOARDS, PARTICIPANT ACHIEVEMENTS & PUBLIC VERIFY ===
  async getPublicLeaderboards({ eventId, categoryId, sport, division, limit = 50 } = {}) {
    const results = await prisma.eventResult.findMany({
      where: {
        isPublished: true,
        event: {
          deletedAt: null,
          approvalStatus: 'Approved',
          publicationStatus: 'Published',
          ...(eventId ? { id: BigInt(eventId) } : {}),
          ...(categoryId ? { categoryId: BigInt(categoryId) } : {}),
          ...(sport
            ? { category: { name: { equals: String(sport), mode: 'insensitive' } } }
            : {}),
        },
        ...(division
          ? { divisionLabel: { equals: String(division), mode: 'insensitive' } }
          : {}),
      },
      orderBy: [{ rank: 'asc' }, { numericScore: 'desc' }, { publishedAt: 'desc' }],
      take: Number(limit),
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            startDate: true,
            category: { select: { id: true, name: true } },
          },
        },
        participant: { select: { id: true, firstName: true, lastName: true } },
        team: { select: { id: true, teamName: true } },
      },
    });

    // Medal Tally computed across published results
    const medalMap = new Map();
    for (const r of results) {
      const name =
        r.competitorLabel ||
        r.team?.teamName ||
        (r.participant ? `${r.participant.firstName} ${r.participant.lastName}` : 'Competitor');
      if (!medalMap.has(name)) {
        medalMap.set(name, {
          competitor: name,
          gold: 0,
          silver: 0,
          bronze: 0,
          podiums: 0,
          totalEvents: 0,
        });
      }
      const row = medalMap.get(name);
      row.totalEvents += 1;
      if (r.medal === 'Gold' || r.rank === 1) {
        row.gold += 1;
        row.podiums += 1;
      } else if (r.medal === 'Silver' || r.rank === 2) {
        row.silver += 1;
        row.podiums += 1;
      } else if (r.medal === 'Bronze' || r.rank === 3) {
        row.bronze += 1;
        row.podiums += 1;
      }
    }

    const medalTable = Array.from(medalMap.values()).sort(
      (a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze
    );

    let teamStandings = [];
    if (eventId) {
      const matches = await prisma.tournamentMatch.findMany({
        where: { eventId: BigInt(eventId), status: { in: ['Completed', 'Walkover'] } },
      });
      teamStandings = computeTournamentPointsTable(matches.map(serializeMatch));
    }

    const [categories, events] = await Promise.all([
      prisma.eventCategory.findMany({ where: { isActive: true }, orderBy: { displayOrder: 'asc' } }),
      prisma.event.findMany({
        where: {
          deletedAt: null,
          approvalStatus: 'Approved',
          publicationStatus: 'Published',
        },
        select: { id: true, title: true, slug: true },
        orderBy: { startDate: 'desc' },
        take: 30,
      }),
    ]);

    return {
      leaderboard: results.map((r) => ({
        ...serializeResult(r),
        eventTitle: r.event?.title,
        eventSlug: r.event?.slug,
        sport: r.event?.category?.name || null,
      })),
      medalTable,
      teamStandings,
      categories: categories.map((c) => ({ id: toIdString(c.id), name: c.name })),
      events: events.map((e) => ({ id: toIdString(e.id), title: e.title, slug: e.slug })),
    };
  },

  async verifyCertificatePublic(codeOrNo) {
    const q = String(codeOrNo || '').trim();
    if (!q) {
      throw new AppError('Enter a verification code or certificate number', 400, {
        code: 'CODE_REQUIRED',
      });
    }

    const cert = await prisma.certificate.findFirst({
      where: {
        OR: [
          { verificationCode: { equals: q, mode: 'insensitive' } },
          { certificateNo: { equals: q, mode: 'insensitive' } },
        ],
      },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            startDate: true,
            category: { select: { name: true } },
            venue: { select: { name: true, city: true } },
          },
        },
        participant: { select: { firstName: true, lastName: true } },
        template: { select: { name: true, signatureName: true, signatureTitle: true } },
      },
    });

    if (!cert) {
      throw new AppError('No matching certificate found for that verification code', 404, {
        code: 'CERTIFICATE_NOT_FOUND',
      });
    }

    return {
      verified: cert.status !== 'Revoked',
      status: cert.status,
      certificateNo: cert.certificateNo,
      verificationCode: cert.verificationCode,
      type: cert.type,
      recipientName:
        cert.recipientName ||
        `${cert.participant?.firstName || ''} ${cert.participant?.lastName || ''}`.trim(),
      achievementText: cert.achievementText,
      categoryLabel: cert.categoryLabel,
      issuedAt: cert.issuedAt,
      reissueCount: cert.reissueCount,
      previousCertNo: cert.previousCertNo,
      signatory: cert.template?.signatureName || 'KhelSetu Organizing Committee',
      event: cert.event
        ? {
            id: toIdString(cert.event.id),
            title: cert.event.title,
            slug: cert.event.slug,
            startDate: cert.event.startDate,
            sport: cert.event.category?.name || null,
            venue: cert.event.venue ? `${cert.event.venue.name}, ${cert.event.venue.city}` : null,
          }
        : null,
    };
  },

  async getParticipantAchievements(participantId) {
    const uid = BigInt(participantId);
    const [results, certificates, completedRegistrations] = await Promise.all([
      prisma.eventResult.findMany({
        where: { participantId: uid, isPublished: true },
        orderBy: [{ rank: 'asc' }, { publishedAt: 'desc' }],
        include: {
          event: { select: { id: true, title: true, slug: true, startDate: true, category: { select: { name: true } } } },
        },
      }),
      prisma.certificate.findMany({
        where: { participantId: uid },
        orderBy: { issuedAt: 'desc' },
        include: {
          event: { select: { id: true, title: true, slug: true } },
          template: { select: { id: true, name: true } },
        },
      }),
      prisma.registration.findMany({
        where: { participantId: uid, status: 'Confirmed' },
        include: { event: { select: { id: true, title: true, executionStatus: true, startDate: true } } },
      }),
    ]);

    const firstPlaces = results.filter((r) => r.rank === 1 || r.medal === 'Gold').length;
    const secondPlaces = results.filter((r) => r.rank === 2 || r.medal === 'Silver').length;
    const thirdPlaces = results.filter((r) => r.rank === 3 || r.medal === 'Bronze').length;

    // Best rank & score per sport/category
    const bestBySport = new Map();
    for (const r of results) {
      const sport = r.event?.category?.name || r.categoryLabel || 'General';
      const cur = bestBySport.get(sport);
      if (
        !cur ||
        (r.rank && (!cur.bestRank || r.rank < cur.bestRank)) ||
        (r.numericScore !== null && (!cur.bestScore || Number(r.numericScore) > cur.bestScore))
      ) {
        bestBySport.set(sport, {
          sport,
          bestRank: r.rank ?? cur?.bestRank ?? null,
          bestScore:
            r.numericScore !== null ? Number(r.numericScore) : cur?.bestScore ?? null,
          scoreOrTime: r.scoreOrTime,
          eventTitle: r.event?.title,
        });
      }
    }

    return {
      summary: {
        totalCertificates: certificates.filter((c) => c.status !== 'Revoked').length,
        totalResults: results.length,
        completedEventsCount: completedRegistrations.filter(
          (r) => r.event?.executionStatus === 'Completed' || r.attendanceStatus === 'CheckedIn'
        ).length,
        firstPlaces,
        secondPlaces,
        thirdPlaces,
      },
      personalBests: Array.from(bestBySport.values()),
      results: results.map((r) => ({
        ...serializeResult(r),
        event: r.event ? { ...r.event, id: toIdString(r.event.id) } : null,
      })),
      certificates: certificates.map((c) => ({
        ...serializeCertificate(c),
        pdfUrl: `/api/participant/certificates/${toIdString(c.id)}/pdf`,
      })),
    };
  },
};
