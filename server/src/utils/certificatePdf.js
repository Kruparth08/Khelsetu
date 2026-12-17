import PDFDocument from 'pdfkit';
import env from '../config/env.js';

function interpolateTemplate(bodyTemplate, vars) {
  let text = String(
    bodyTemplate ||
      'This is to certify that {{participantName}} successfully participated in {{eventTitle}} ({{achievement}}) on {{date}}.'
  );
  for (const [key, val] of Object.entries(vars)) {
    text = text.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi'), String(val ?? ''));
  }
  return text;
}

/**
 * Generates an official landscape A4 PDF certificate buffer using pdfkit.
 */
export function generateCertificatePdfBuffer({ certificate, template, event, recipientName }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 48,
      info: {
        Title: `KhelSetu Certificate - ${certificate.certificateNo}`,
        Author: 'KhelSetu Sports Platform',
      },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const w = doc.page.width;
    const h = doc.page.height;

    // Outer emerald border & inner gold frame
    doc.rect(24, 24, w - 48, h - 48).lineWidth(3).stroke('#047857');
    doc.rect(34, 34, w - 68, h - 68).lineWidth(1).stroke('#d97706');

    // Header badge
    doc
      .fillColor('#047857')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('KHELSETU · OFFICIAL SPORTS ACHIEVEMENT CREDENTIAL', 0, 62, { align: 'center' });

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(28)
      .text(template?.titleText || `Certificate of ${certificate.type}`, 60, 100, {
        align: 'center',
      });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(12)
      .text('PROUDLY PRESENTED TO', 0, 154, { align: 'center' });

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(26)
      .text(recipientName || certificate.recipientName || 'Participant', 60, 178, {
        align: 'center',
      });

    const dateStr = new Date(event?.startDate || certificate.issuedAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    const achievement =
      certificate.achievementText || `${certificate.type} Recognition`;

    const renderedBody = interpolateTemplate(template?.bodyTemplate, {
      participantName: recipientName || certificate.recipientName || 'Participant',
      eventTitle: event?.title || 'KhelSetu Sports Event',
      category: certificate.categoryLabel || event?.participationCategory || 'Open Division',
      achievement,
      date: dateStr,
    });

    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(13)
      .text(renderedBody, 90, 228, {
        align: 'center',
        width: w - 180,
        lineGap: 5,
      });

    doc
      .fillColor('#b45309')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(
        `${event?.title || 'Sports Event'}  ·  ${achievement}${
          certificate.categoryLabel ? `  ·  ${certificate.categoryLabel}` : ''
        }`,
        60,
        312,
        { align: 'center' }
      );

    // Signature block & verification metadata
    const baseY = h - 135;
    doc.moveTo(90, baseY).lineTo(270, baseY).lineWidth(1).stroke('#94a3b8');
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(template?.signatureName || 'KhelSetu Organizing Committee', 90, baseY + 8, {
        width: 180,
      });
    doc
      .fillColor('#64748b')
      .font('Helvetica')
      .fontSize(9)
      .text(template?.signatureTitle || 'Authorized Signatory', 90, baseY + 24, {
        width: 180,
      });

    const verifyUrl = `${env.CLIENT_URL.replace(/\/+$/, '')}/certificates/verify?code=${encodeURIComponent(
      certificate.verificationCode
    )}`;

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`Certificate No: ${certificate.certificateNo}`, w - 340, baseY - 4, {
        width: 260,
        align: 'right',
      });
    doc
      .fillColor('#047857')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`Verification Code: ${certificate.verificationCode}`, w - 340, baseY + 12, {
        width: 260,
        align: 'right',
      });
    doc
      .fillColor('#64748b')
      .font('Helvetica')
      .fontSize(8)
      .text(`Verify online: ${verifyUrl}`, w - 360, baseY + 28, {
        width: 280,
        align: 'right',
      });

    doc.end();
  });
}
