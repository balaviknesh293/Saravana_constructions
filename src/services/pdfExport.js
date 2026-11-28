const PDFDocument = require('pdfkit');
const config = require('../config/config');

function generatePdfReport(purchases, categories, { startDate, endDate, generatedBy = 'Administrator', site }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 36,
        bufferPages: true
      });

      const siteInfo = site || config.PROJECT_INFO;

      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData);
      });
      doc.on('error', (err) => {
        reject(err);
      });

      const catMap = Object.fromEntries(categories.map(c => [c.id, c]));
      const totalAmount = purchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const gpayTotal = purchases.filter(p => p.paymentMethod === 'GPay').reduce((s, p) => s + Number(p.amount || 0), 0);
      const cashTotal = purchases.filter(p => p.paymentMethod === 'Cash').reduce((s, p) => s + Number(p.amount || 0), 0);
      const dateRangeStr = startDate && endDate ? `${startDate} to ${endDate}` : 'All Recorded Dates';

      // --- Header Banner ---
      doc.rect(36, 36, 523, 50).fill('#1E293B');

      doc.fillColor('#FFFFFF')
        .fontSize(16)
        .font('Helvetica-Bold')
        .text('CONSTRUCTION SITE EXPENSE & AUDIT REPORT', 46, 46, { align: 'center', width: 503 });

      doc.fillColor('#94A3B8')
        .fontSize(9)
        .font('Helvetica')
        .text(`${siteInfo.name}  |  Period: ${dateRangeStr}`, 46, 68, { align: 'center', width: 503 });

      let yPos = 98;

      // --- Executive KPI Summary Cards ---
      const cardWidth = 120;
      const cardHeight = 44;
      const startX = 36;
      const gap = 14;

      const kpiCards = [
        { label: 'Total Spend', val: `Rs. ${totalAmount.toLocaleString('en-IN')}`, color: '#0F172A', bg: '#F1F5F9' },
        { label: 'GPay Digital', val: `Rs. ${gpayTotal.toLocaleString('en-IN')}`, color: '#0284C7', bg: '#E0F2FE' },
        { label: 'Cash Payments', val: `Rs. ${cashTotal.toLocaleString('en-IN')}`, color: '#16A34A', bg: '#DCFCE7' },
        { label: 'Transactions', val: `${purchases.length} Items`, color: '#EA580C', bg: '#FFEDD5' }
      ];

      kpiCards.forEach((c, i) => {
        const x = startX + i * (cardWidth + gap);
        doc.roundedRect(x, yPos, cardWidth, cardHeight, 4).fill(c.bg);
        doc.fillColor('#64748B').fontSize(7.5).font('Helvetica-Bold').text(c.label.toUpperCase(), x + 6, yPos + 8);
        doc.fillColor(c.color).fontSize(11).font('Helvetica-Bold').text(c.val, x + 6, yPos + 22);
      });

      yPos += 56;

      // Table Header
      const drawTableHeader = (y) => {
        doc.rect(36, y, 523, 20).fill('#334155');
        doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
        doc.text('Date', 42, y + 6, { width: 55 });
        doc.text('Invoice #', 98, y + 6, { width: 65 });
        doc.text('Vendor', 165, y + 6, { width: 110 });
        doc.text('Category', 278, y + 6, { width: 85 });
        doc.text('Mode', 365, y + 6, { width: 45 });
        doc.text('Payer', 412, y + 6, { width: 75 });
        doc.text('Amount (Rs.)', 490, y + 6, { width: 60, align: 'right' });
      };

      drawTableHeader(yPos);
      yPos += 20;

      // Rows
      purchases.forEach((p, idx) => {
        // Page break check
        if (yPos > 740) {
          doc.addPage();
          yPos = 36;
          drawTableHeader(yPos);
          yPos += 20;
        }

        const cat = catMap[p.categoryId];
        const catName = cat ? cat.name : 'General';
        const isEven = idx % 2 === 0;

        doc.rect(36, yPos, 523, 19).fill(isEven ? '#FFFFFF' : '#F8FAFC');

        doc.fillColor('#0F172A').fontSize(7.5).font('Helvetica');
        doc.text(p.date, 42, yPos + 5, { width: 55 });
        doc.text((p.invoiceNo || '-').substring(0, 14), 98, yPos + 5, { width: 65 });
        doc.font('Helvetica-Bold').text((p.vendor || '').substring(0, 24), 165, yPos + 5, { width: 110 });
        doc.font('Helvetica').text(catName.substring(0, 18), 278, yPos + 5, { width: 85 });
        doc.text(p.paymentMethod, 365, yPos + 5, { width: 45 });
        doc.text((p.payerName || '').substring(0, 16), 412, yPos + 5, { width: 75 });
        doc.font('Helvetica-Bold').text(`Rs. ${Number(p.amount || 0).toLocaleString('en-IN')}`, 490, yPos + 5, { width: 60, align: 'right' });

        // Divider
        doc.strokeColor('#E2E8F0').lineWidth(0.5).moveTo(36, yPos + 19).lineTo(559, yPos + 19).stroke();

        yPos += 19;
      });

      // Total Row
      if (yPos > 740) {
        doc.addPage();
        yPos = 36;
      }
      doc.rect(36, yPos, 523, 22).fill('#E2E8F0');
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold');
      doc.text('TOTAL EXPENDITURE', 42, yPos + 6);
      doc.text(`${purchases.length} Records`, 278, yPos + 6);
      doc.text(`Rs. ${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 450, yPos + 6, { width: 100, align: 'right' });
      yPos += 28;

      // Page numbers on all pages
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.fillColor('#94A3B8').fontSize(7.5).font('Helvetica');
        doc.text(
          `Page ${i + 1} of ${range.count}  |  Official Document  |  Generated by ${generatedBy} on ${new Date().toLocaleString()}`,
          36,
          800,
          { align: 'center', width: 523 }
        );
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePdfReport };
