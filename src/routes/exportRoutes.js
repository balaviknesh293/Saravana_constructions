const express = require('express');
const router = express.Router();
const db = require('../db/jsonDb');
const config = require('../config/config');
const { requireAdmin } = require('../middleware/auth');
const { generateExcelReport } = require('../services/excelExport');
const { generateWordReport } = require('../services/wordExport');
const { generatePdfReport } = require('../services/pdfExport');
const logger = require('../utils/logger');

// Helper to filter purchases by date range & site
function getFilteredPurchases(startDate, endDate, siteId) {
  let purchases = db.getAll('purchases') || [];
  if (siteId && siteId !== 'all') {
    purchases = purchases.filter(p => (p.siteId || 'site-1') === siteId);
  }
  if (startDate) {
    purchases = purchases.filter(p => p.date >= startDate);
  }
  if (endDate) {
    purchases = purchases.filter(p => p.date <= endDate);
  }
  return purchases.sort((a, b) => new Date(a.date) - new Date(b.date));
}

// Helper to resolve site details
function resolveSiteInfo(siteId) {
  const sites = db.getAll('sites') || [];
  if (siteId && siteId !== 'all') {
    const s = sites.find(x => x.id === siteId);
    if (s) {
      return {
        name: s.name,
        location: s.address,
        code: s.code,
        manager: s.manager
      };
    }
  }
  if (siteId === 'all') {
    return {
      name: 'All Construction Sites (Consolidated)',
      location: 'All Active Project Locations',
      code: 'ALL-SITES',
      manager: 'Saravana Enterprise'
    };
  }
  return sites[0] ? { name: sites[0].name, location: sites[0].address, code: sites[0].code, manager: sites[0].manager } : config.PROJECT_INFO;
}

// GET /api/export/analytics
router.get('/analytics', requireAdmin, (req, res) => {
  const { startDate, endDate, siteId } = req.query;
  const purchases = getFilteredPurchases(startDate, endDate, siteId);
  const categories = db.getAll('categories');
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  const totalAmount = purchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalCount = purchases.length;
  const gpayTotal = purchases.filter(p => p.paymentMethod === 'GPay').reduce((s, p) => s + Number(p.amount || 0), 0);
  const cashTotal = purchases.filter(p => p.paymentMethod === 'Cash').reduce((s, p) => s + Number(p.amount || 0), 0);

  // Group by date for line/bar trend
  const dailyMap = {};
  purchases.forEach(p => {
    dailyMap[p.date] = (dailyMap[p.date] || 0) + Number(p.amount || 0);
  });
  const dailyTrend = Object.keys(dailyMap).sort().map(d => ({
    date: d,
    amount: dailyMap[d]
  }));

  // Group by category
  const categoryMap = {};
  purchases.forEach(p => {
    const cat = catMap[p.categoryId];
    const catName = cat ? cat.name : 'Other';
    const color = cat ? cat.color : '#94a3b8';
    if (!categoryMap[p.categoryId]) {
      categoryMap[p.categoryId] = { name: catName, color, amount: 0, count: 0 };
    }
    categoryMap[p.categoryId].amount += Number(p.amount || 0);
    categoryMap[p.categoryId].count += 1;
  });
  const categoryBreakdown = Object.values(categoryMap).sort((a, b) => b.amount - a.amount);

  // Top Vendors
  const vendorMap = {};
  purchases.forEach(p => {
    vendorMap[p.vendor] = (vendorMap[p.vendor] || 0) + Number(p.amount || 0);
  });
  const topVendors = Object.entries(vendorMap)
    .map(([vendor, amount]) => ({ vendor, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // Top Payers
  const payerMap = {};
  purchases.forEach(p => {
    payerMap[p.payerName] = (payerMap[p.payerName] || 0) + Number(p.amount || 0);
  });
  const topPayers = Object.entries(payerMap)
    .map(([payer, amount]) => ({ payer, amount }))
    .sort((a, b) => b.amount - a.amount);

  res.json({
    success: true,
    range: { startDate: startDate || 'All', endDate: endDate || 'All' },
    summary: {
      totalAmount,
      totalCount,
      gpayTotal,
      cashTotal,
      avgDailySpend: dailyTrend.length ? Math.round(totalAmount / dailyTrend.length) : 0
    },
    dailyTrend,
    categoryBreakdown,
    topVendors,
    topPayers
  });
});

// GET /api/export/excel
router.get('/excel', requireAdmin, async (req, res, next) => {
  try {
    const { startDate, endDate, siteId } = req.query;
    const purchases = getFilteredPurchases(startDate, endDate, siteId);
    const categories = db.getAll('categories');
    const siteInfo = resolveSiteInfo(siteId);

    const buffer = await generateExcelReport(purchases, categories, {
      startDate,
      endDate,
      generatedBy: req.user.fullName || req.user.username,
      site: siteInfo
    });

    const safeSite = siteInfo.name.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `Expenses_${safeSite}_${startDate || 'all'}_to_${endDate || 'all'}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);

    db.logEvent('EXPORT_EXCEL', 'INFO', `Admin exported Excel report (${purchases.length} rows for ${siteInfo.name})`, {
      startDate,
      endDate,
      siteId
    });

    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// GET /api/export/word
router.get('/word', requireAdmin, async (req, res, next) => {
  try {
    const { startDate, endDate, siteId } = req.query;
    const purchases = getFilteredPurchases(startDate, endDate, siteId);
    const categories = db.getAll('categories');
    const siteInfo = resolveSiteInfo(siteId);

    const buffer = await generateWordReport(purchases, categories, {
      startDate,
      endDate,
      generatedBy: req.user.fullName || req.user.username,
      site: siteInfo
    });

    const safeSite = siteInfo.name.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `Expenses_${safeSite}_${startDate || 'all'}_to_${endDate || 'all'}.docx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);

    db.logEvent('EXPORT_WORD', 'INFO', `Admin exported Word report (${purchases.length} rows for ${siteInfo.name})`, {
      startDate,
      endDate,
      siteId
    });

    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// GET /api/export/pdf
router.get('/pdf', requireAdmin, async (req, res, next) => {
  try {
    const { startDate, endDate, siteId } = req.query;
    const purchases = getFilteredPurchases(startDate, endDate, siteId);
    const categories = db.getAll('categories');
    const siteInfo = resolveSiteInfo(siteId);

    const buffer = await generatePdfReport(purchases, categories, {
      startDate,
      endDate,
      generatedBy: req.user.fullName || req.user.username,
      site: siteInfo
    });

    const safeSite = siteInfo.name.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `Expenses_${safeSite}_${startDate || 'all'}_to_${endDate || 'all'}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);

    db.logEvent('EXPORT_PDF', 'INFO', `Admin exported PDF report (${purchases.length} rows for ${siteInfo.name})`, {
      startDate,
      endDate,
      siteId
    });

    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
