import { mediaSponsorService } from '../services/mediaSponsor.service.js';
import { resultsCertificatesService } from '../services/resultsCertificates.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const phase11And12Controller = {
  // === Phase 11: Results, Leaderboards & Certificates ===
  async getResultsWorkspace(req, res, next) {
    try {
      const data = await resultsCertificatesService.getWorkspace(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      return sendSuccess(res, { message: 'Results & certificates workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async upsertResult(req, res, next) {
    try {
      const result = await resultsCertificatesService.upsertResult(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Event result saved with edit history', data: { result } });
    } catch (err) {
      return next(err);
    }
  },

  async importWinners(req, res, next) {
    try {
      const data = await resultsCertificatesService.importTournamentWinners(
        req.user.id,
        req.user.roles,
        req.params.id,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Imported ${data.importedCount} tournament result(s)`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async togglePublishResults(req, res, next) {
    try {
      const data = await resultsCertificatesService.togglePublishResults(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body.isPublished,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: req.body.isPublished ? 'Results published publicly' : 'Results unpublished',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async exportResultsCsv(req, res, next) {
    try {
      const csv = await resultsCertificatesService.exportResultsCsv(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="event-${req.params.id}-results.csv"`);
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },

  async updateCertificateRules(req, res, next) {
    try {
      const rules = await resultsCertificatesService.updateCertificateRules(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Certificate eligibility rule saved', data: { rules } });
    } catch (err) {
      return next(err);
    }
  },

  async issueCertificates(req, res, next) {
    try {
      const data = await resultsCertificatesService.issueCertificates(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: `Issued ${data.issuedCount} certificate(s)`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async reissueCertificate(req, res, next) {
    try {
      const certificate = await resultsCertificatesService.reissueCertificate(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.certId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Certificate ${certificate.status.toLowerCase()} cleanly`,
        data: { certificate },
      });
    } catch (err) {
      return next(err);
    }
  },

  async downloadCertificatePdf(req, res, next) {
    try {
      const { filename, pdfBuffer } = await resultsCertificatesService.generateCertificatePdf(
        req.params.certId,
        req.user.id,
        req.user.roles
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(pdfBuffer);
    } catch (err) {
      return next(err);
    }
  },

  async getPublicLeaderboards(req, res, next) {
    try {
      const data = await resultsCertificatesService.getPublicLeaderboards(req.query);
      return sendSuccess(res, { message: 'Leaderboards loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async verifyCertificatePublic(req, res, next) {
    try {
      const data = await resultsCertificatesService.verifyCertificatePublic(req.params.code);
      return sendSuccess(res, { message: 'Certificate verification lookup completed', data });
    } catch (err) {
      return next(err);
    }
  },

  async getParticipantAchievements(req, res, next) {
    try {
      const data = await resultsCertificatesService.getParticipantAchievements(req.user.id);
      return sendSuccess(res, { message: 'Participant achievements loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  // === Phase 12: Event Sponsors & Gallery Media ===
  async getMediaSponsorWorkspace(req, res, next) {
    try {
      const data = await mediaSponsorService.getEventMediaAndSponsorWorkspace(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      return sendSuccess(res, { message: 'Event sponsor & gallery workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async linkEventSponsor(req, res, next) {
    try {
      const sponsorship = await mediaSponsorService.linkEventSponsor(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'Event sponsorship & agreement details saved',
        data: { sponsorship },
      });
    } catch (err) {
      return next(err);
    }
  },

  async getSponsorHistory(req, res, next) {
    try {
      const data = await mediaSponsorService.getSponsorHistory(req.params.sponsorId);
      return sendSuccess(res, { message: 'Sponsor association history loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async createEventAlbum(req, res, next) {
    try {
      const album = await mediaSponsorService.createEventAlbum(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Event photo album created', data: { album } });
    } catch (err) {
      return next(err);
    }
  },

  async addEventMedia(req, res, next) {
    try {
      const media = await mediaSponsorService.addEventMedia(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Event media item added', data: { media } });
    } catch (err) {
      return next(err);
    }
  },

  async bulkUploadEventMedia(req, res, next) {
    try {
      const tags = String(req.body.tags || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const data = await mediaSponsorService.bulkUploadEventMedia(
        req.user.id,
        req.user.roles,
        req.params.id,
        {
          albumId: req.body.albumId,
          files: req.files,
          participantConsentConfirmed:
            req.body.participantConsentConfirmed === true ||
            req.body.participantConsentConfirmed === 'true',
          tags,
        },
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: `Uploaded ${data.uploadedCount} gallery image(s)`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateEventMedia(req, res, next) {
    try {
      const media = await mediaSponsorService.updateEventMedia(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.mediaId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Gallery media updated', data: { media } });
    } catch (err) {
      return next(err);
    }
  },

  async deleteEventMedia(req, res, next) {
    try {
      const data = await mediaSponsorService.deleteEventMedia(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.mediaId,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Gallery media removed permanently', data });
    } catch (err) {
      return next(err);
    }
  },
};
