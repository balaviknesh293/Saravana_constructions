const express = require('express');
const router = express.Router();
const db = require('../db/jsonDb');
const config = require('../config/config');
const { requireAdmin } = require('../middleware/auth');

// GET /api/overview (Daily and Monthly Financial & Progress Reports)
router.get('/', requireAdmin, (req, res) => {
  let purchases = db.getAll('purchases') || [];
  const categories = db.getAll('categories') || [];
  const milestones = db.getAll('milestones') || [];
  let maintenance = db.getAll('maintenance') || [];
  let sites = db.getAll('sites') || [];
  if (sites.length === 0) {
    db.init();
    sites = db.getAll('sites') || [];
  }

  const { siteId } = req.query;
  let activeSite = null;
  if (siteId && siteId !== 'all') {
    activeSite = sites.find(s => s.id === siteId) || sites[0];
    purchases = purchases.filter(p => (p.siteId || 'site-1') === activeSite.id);
    maintenance = maintenance.filter(m => (m.siteId || 'site-1') === activeSite.id);
  } else if (siteId === 'all') {
    activeSite = {
      id: 'all',
      name: 'All Construction Sites (Consolidated)',
      address: 'All Registered Active Sites',
      code: 'ALL-SITES',
      manager: 'All Site Engineers',
      budgetCap: sites.reduce((sum, s) => sum + Number(s.budgetCap || 0), 0)
    };
  } else {
    // Default to first site if available
    activeSite = sites[0] || {
      id: 'site-1',
      name: config.PROJECT_INFO.name,
      address: config.PROJECT_INFO.location,
      code: config.PROJECT_INFO.code,
      manager: config.PROJECT_INFO.manager,
      budgetCap: 1500000
    };
    purchases = purchases.filter(p => (p.siteId || 'site-1') === activeSite.id);
    maintenance = maintenance.filter(m => (m.siteId || 'site-1') === activeSite.id);
  }

  const projectInfo = {
    id: activeSite.id,
    name: activeSite.name,
    code: activeSite.code,
    location: activeSite.address,
    manager: activeSite.manager,
    budgetCap: activeSite.budgetCap,
    currency: '₹'
  };

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // 1. Daily Financials
  const todayPurchases = purchases.filter(p => p.date === todayStr);
  const todayTotal = todayPurchases.reduce((s, p) => s + Number(p.amount || 0), 0);
  const todayGPay = todayPurchases.filter(p => p.paymentMethod === 'GPay').reduce((s, p) => s + Number(p.amount || 0), 0);
  const todayCash = todayPurchases.filter(p => p.paymentMethod === 'Cash').reduce((s, p) => s + Number(p.amount || 0), 0);

  // 2. Monthly Financials
  const monthPurchases = purchases.filter(p => {
    const d = new Date(p.date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });
  const monthTotal = monthPurchases.reduce((s, p) => s + Number(p.amount || 0), 0);
  const monthGPay = monthPurchases.filter(p => p.paymentMethod === 'GPay').reduce((s, p) => s + Number(p.amount || 0), 0);
  const monthCash = monthPurchases.filter(p => p.paymentMethod === 'Cash').reduce((s, p) => s + Number(p.amount || 0), 0);

  // Total monthly budget across all categories
  const totalMonthlyBudget = categories.reduce((s, c) => s + Number(c.budgetCap || 0), 0);
  const monthlyBudgetPercent = totalMonthlyBudget > 0 ? Math.min(100, Math.round((monthTotal / totalMonthlyBudget) * 100)) : 0;

  // 3. Category Monthly Distribution
  const categoryStats = categories.map(cat => {
    const catSpent = monthPurchases.filter(p => p.categoryId === cat.id).reduce((s, p) => s + Number(p.amount || 0), 0);
    return {
      id: cat.id,
      name: cat.name,
      color: cat.color,
      icon: cat.icon,
      budgetCap: cat.budgetCap,
      spent: catSpent,
      percentage: totalMonthlyBudget > 0 ? ((catSpent / totalMonthlyBudget) * 100).toFixed(1) : 0,
      isExceeded: catSpent > cat.budgetCap
    };
  }).sort((a, b) => b.spent - a.spent);

  // 4. Progress Reports (Site Milestones)
  const totalMilestones = milestones.length;
  const overallProgressPercent = totalMilestones > 0
    ? Math.round(milestones.reduce((s, m) => s + Number(m.progressPercent || 0), 0) / totalMilestones)
    : 0;

  // 5. Recent 7 Days Expense Trend
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const dStr = dt.toISOString().split('T')[0];
    const dayTotal = purchases.filter(p => p.date === dStr).reduce((s, p) => s + Number(p.amount || 0), 0);
    last7Days.push({
      date: dStr,
      label: dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      amount: dayTotal
    });
  }

  // 6. Recent 5 Purchases
  const recentPurchases = purchases
    .slice()
    .sort((a, b) => new Date(b.date) - new Date(a.date) || new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)
    .map(p => ({
      ...p,
      categoryName: catMap[p.categoryId] ? catMap[p.categoryId].name : 'General',
      categoryColor: catMap[p.categoryId] ? catMap[p.categoryId].color : '#64748b'
    }));

  // 7. Site Operational Status
  const urgentMaintenance = maintenance.filter(m => m.status === 'Overdue' || m.status === 'In Progress');

  res.json({
    success: true,
    project: projectInfo,
    activeSiteId: activeSite.id,
    sites,
    financials: {
      today: {
        total: todayTotal,
        gpay: todayGPay,
        cash: todayCash,
        count: todayPurchases.length
      },
      month: {
        total: monthTotal,
        gpay: monthGPay,
        cash: monthCash,
        count: monthPurchases.length,
        budgetCap: totalMonthlyBudget,
        budgetPercent: monthlyBudgetPercent
      },
      last7DaysTrend: last7Days,
      categoryStats
    },
    progress: {
      overallProgressPercent,
      milestones,
      activePhase: milestones.find(m => m.status === 'In Progress') || milestones[0],
      siteWorkforce: {
        totalHeadcount: 58,
        civilEngineers: 3,
        siteSupervisors: 4,
        skilledMasons: 18,
        barBenders: 12,
        generalLaborers: 21
      },
      siteWeather: {
        condition: 'Clear / Optimal for Concreting',
        temperature: '29°C',
        wind: '8 km/h',
        shiftStatus: 'Day Shift Active (07:00 - 18:00)'
      }
    },
    alerts: {
      urgentMaintenanceCount: urgentMaintenance.length,
      urgentItems: urgentMaintenance
    },
    recentPurchases
  });
});

// PUT /api/overview/milestones/:id (Update milestone progress)
router.put('/milestones/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { progressPercent, status } = req.body;

  const milestone = db.getById('milestones', id);
  if (!milestone) {
    return res.status(404).json({
      success: false,
      errorCode: 'MILESTONE_NOT_FOUND',
      message: 'Milestone not found.'
    });
  }

  if (progressPercent !== undefined) {
    milestone.progressPercent = Math.min(100, Math.max(0, parseInt(progressPercent, 10) || 0));
    if (milestone.progressPercent === 100) milestone.status = 'Completed';
  }
  if (status) {
    milestone.status = status;
  }

  const updated = db.update('milestones', id, milestone);

  db.logEvent('MILESTONE_UPDATED', 'INFO', `Updated milestone ${milestone.phaseName} to ${milestone.progressPercent}%`, {
    id,
    phase: milestone.phaseName,
    progress: milestone.progressPercent
  });

  res.json({
    success: true,
    message: 'Milestone updated.',
    milestone: updated
  });
});

module.exports = router;
