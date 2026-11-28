const ExcelJS = require('exceljs');
const config = require('../config/config');

async function generateExcelReport(purchases, categories, { startDate, endDate, generatedBy = 'Administrator', site }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Construction Site Management System';
  workbook.lastModifiedBy = generatedBy;
  workbook.created = new Date();
  workbook.modified = new Date();

  const siteInfo = site || config.PROJECT_INFO;

  // Map category names
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  // Sheet 1: Detailed Purchases
  const sheet = workbook.addWorksheet('Expenses Detailed', {
    pageSetup: { paperSize: 9, orientation: 'landscape' },
    views: [{ showGridLines: true }]
  });

  // Sheet title styling
  sheet.mergeCells('A1:H1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'CONSTRUCTION SITE EXPENSE & AUDIT REPORT';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' } // Slate 800
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 36;

  // Metadata Subtitle
  sheet.mergeCells('A2:H2');
  const subCell = sheet.getCell('A2');
  const dateRangeStr = startDate && endDate ? `${startDate} to ${endDate}` : 'All Recorded Dates';
  const siteLocStr = siteInfo.location || siteInfo.address ? ` (${siteInfo.location || siteInfo.address})` : '';
  subCell.value = `Site: ${siteInfo.name}${siteLocStr}  |  Period: ${dateRangeStr}  |  Generated: ${new Date().toLocaleString()}  |  Admin: ${generatedBy}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(2).height = 20;

  // Empty row
  sheet.addRow([]);

  // KPI Summary Card Block
  const totalAmount = purchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const gpayTotal = purchases.filter(p => p.paymentMethod === 'GPay').reduce((s, p) => s + Number(p.amount || 0), 0);
  const cashTotal = purchases.filter(p => p.paymentMethod === 'Cash').reduce((s, p) => s + Number(p.amount || 0), 0);

  const kpiRow1 = sheet.addRow(['SUMMARY METRIC', 'VALUE', '', 'PAYMENT MODE', 'AMOUNT', '', 'RECORD COUNT', purchases.length]);
  kpiRow1.font = { bold: true };
  sheet.addRow(['Total Expenditure', totalAmount, '', 'GPay Online', gpayTotal, '', 'Average / Purchase', purchases.length ? Math.round(totalAmount / purchases.length) : 0]);
  sheet.addRow(['Cash Reserves Spent', cashTotal, '', 'Cash Ratio', totalAmount ? `${Math.round((cashTotal / totalAmount) * 100)}%` : '0%', '', '', '']);

  sheet.addRow([]); // Blank spacer

  // Table Headers
  const headerRow = sheet.addRow([
    'Date',
    'Invoice / Voucher',
    'Vendor Name',
    'Category',
    'Payment Method',
    'Payer Details',
    'Notes / Purpose',
    'Amount (₹)'
  ]);

  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF334155' } // Slate 700
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'medium' },
      right: { style: 'thin' }
    };
  });

  // Table Data
  purchases.forEach((p, idx) => {
    const cat = catMap[p.categoryId];
    const catName = cat ? cat.name : 'General';
    const payerStr = p.payerPhone ? `${p.payerName} (${p.payerPhone})` : p.payerName;

    const row = sheet.addRow([
      p.date,
      p.invoiceNo || 'N/A',
      p.vendor,
      catName,
      p.paymentMethod,
      payerStr,
      p.notes || '',
      Number(p.amount || 0)
    ]);

    row.height = 20;

    // Alternating zebra shading
    const isEven = idx % 2 === 0;
    const bgArgb = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

    row.eachCell((cell, colNumber) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: bgArgb }
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
      cell.font = { name: 'Calibri', size: 10 };

      if (colNumber === 8) {
        cell.numFmt = '₹ #,##0.00';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.font = { bold: true };
      } else if (colNumber === 1 || colNumber === 5) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      }
    });
  });

  // Total Footer Row
  const totalRowIndex = sheet.rowCount + 1;
  const totalRow = sheet.addRow([
    'TOTAL EXPENDITURE',
    '',
    '',
    '',
    '',
    '',
    `${purchases.length} Transactions`,
    totalAmount
  ]);
  totalRow.height = 24;
  sheet.mergeCells(`A${totalRowIndex}:F${totalRowIndex}`);
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' }
    };
    cell.border = {
      top: { style: 'double' },
      bottom: { style: 'double' }
    };
    if (colNumber === 8) {
      cell.numFmt = '₹ #,##0.00';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    }
  });

  // Set Column Widths
  sheet.columns = [
    { width: 14 }, // Date
    { width: 18 }, // Invoice
    { width: 32 }, // Vendor
    { width: 22 }, // Category
    { width: 16 }, // Payment Method
    { width: 28 }, // Payer
    { width: 35 }, // Notes
    { width: 18 }  // Amount
  ];

  // Sheet 2: Category Breakdown
  const catSheet = workbook.addWorksheet('Category Analytics');
  catSheet.addRow(['Category Name', 'Budget Allocation (₹)', 'Total Spent (₹)', 'Budget Status', '% of Total Spend']);
  catSheet.getRow(1).font = { bold: true };

  categories.forEach(cat => {
    const spent = purchases.filter(p => p.categoryId === cat.id).reduce((s, p) => s + Number(p.amount || 0), 0);
    const ratio = totalAmount > 0 ? (spent / totalAmount) * 100 : 0;
    const status = spent > cat.budgetCap ? 'OVER BUDGET' : (spent > cat.budgetCap * 0.8 ? 'NEAR BUDGET' : 'ON TRACK');
    catSheet.addRow([
      cat.name,
      cat.budgetCap,
      spent,
      status,
      `${ratio.toFixed(1)}%`
    ]);
  });

  catSheet.columns = [
    { width: 28 },
    { width: 22 },
    { width: 20 },
    { width: 18 },
    { width: 18 }
  ];

  return await workbook.xlsx.writeBuffer();
}

module.exports = { generateExcelReport };
