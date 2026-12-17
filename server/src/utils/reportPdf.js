import PDFDocument from 'pdfkit';

/**
 * Generates a formatted multi-page PDF report with timestamp, filter summary, KPIs, and table rows.
 */
export async function buildTabularReportPdfBuffer({
  title,
  subtitle = 'KhelSetu Sports Management Platform',
  roleScope = 'Admin',
  generatedAt,
  filtersApplied = {},
  kpis = [],
  columns = [],
  rows = [],
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 36,
      info: {
        Title: title,
        Author: 'KhelSetu Analytics Engine',
      },
    });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const usableWidth = doc.page.width - 72;

    // Header band
    doc.rect(36, 32, usableWidth, 56).fill('#0f172a');
    doc
      .fillColor('#10b981')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(`KHELSETU ${roleScope.toUpperCase()} REPORT`, 48, 42);
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text(title, 48, 56, { width: usableWidth - 200 });
    doc
      .fillColor('#cbd5e1')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`Generated: ${new Date(generatedAt).toISOString()}`, doc.page.width - 250, 44, {
        width: 200,
        align: 'right',
      })
      .text(subtitle, doc.page.width - 250, 58, { width: 200, align: 'right' });

    // Filter summary line
    const filterEntries = Object.entries(filtersApplied).filter(
      ([, v]) => v !== undefined && v !== null && v !== ''
    );
    const filterText =
      filterEntries.length > 0
        ? filterEntries.map(([k, v]) => `${k}: ${v}`).join('  |  ')
        : 'All dates and events (no active filters)';

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`Filters: ${filterText}`, 36, 98, { width: usableWidth });

    let y = 116;

    // KPI summary row
    if (kpis.length > 0) {
      const boxW = Math.min(180, (usableWidth - (kpis.length - 1) * 8) / kpis.length);
      kpis.slice(0, 6).forEach((kpi, idx) => {
        const x = 36 + idx * (boxW + 8);
        doc.roundedRect(x, y, boxW, 38, 4).fill('#f1f5f9');
        doc
          .fillColor('#64748b')
          .font('Helvetica')
          .fontSize(7.5)
          .text(String(kpi.label).toUpperCase(), x + 8, y + 7, { width: boxW - 16, ellipsis: true });
        doc
          .fillColor('#0f172a')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(String(kpi.value), x + 8, y + 19, { width: boxW - 16, ellipsis: true });
      });
      y += 50;
    }

    // Table headers
    const colCount = Math.max(1, columns.length);
    const colWidth = usableWidth / colCount;

    const drawTableHeader = () => {
      doc.rect(36, y, usableWidth, 22).fill('#1e293b');
      columns.forEach((col, i) => {
        doc
          .fillColor('#ffffff')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text(String(col.label), 40 + i * colWidth, y + 7, {
            width: colWidth - 8,
            ellipsis: true,
          });
      });
      y += 22;
    };

    drawTableHeader();

    rows.slice(0, 250).forEach((row, rIdx) => {
      if (y > doc.page.height - 54) {
        doc.addPage();
        y = 40;
        drawTableHeader();
      }
      if (rIdx % 2 === 1) {
        doc.rect(36, y, usableWidth, 20).fill('#f8fafc');
      }
      columns.forEach((col, i) => {
        const val = row[col.key] ?? '—';
        doc
          .fillColor('#0f172a')
          .font('Helvetica')
          .fontSize(8)
          .text(String(val), 40 + i * colWidth, y + 6, {
            width: colWidth - 8,
            ellipsis: true,
            lineBreak: false,
          });
      });
      y += 20;
    });

    if (rows.length === 0) {
      doc
        .fillColor('#64748b')
        .font('Helvetica-Oblique')
        .fontSize(9.5)
        .text('No records matched the selected filters.', 36, y + 14);
    } else if (rows.length > 250) {
      doc
        .fillColor('#64748b')
        .font('Helvetica-Oblique')
        .fontSize(8)
        .text(`Showing first 250 of ${rows.length} rows. Use CSV export for complete dataset.`, 36, y + 8);
    }

    doc.end();
  });
}
