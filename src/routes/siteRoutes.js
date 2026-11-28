const express = require('express');
const router = express.Router();
const db = require('../db/jsonDb');
const { requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// GET /api/sites (List all construction sites with expense aggregations)
router.get('/', (req, res) => {
  let sites = db.getAll('sites');
  if (!Array.isArray(sites) || sites.length === 0) {
    // Auto-seed fallback
    db.init();
    sites = db.getAll('sites');
  }

  const purchases = db.getAll('purchases') || [];
  const maintenance = db.getAll('maintenance') || [];

  // Augment each site with live stats
  const sitesWithStats = sites.map(site => {
    const sitePurchases = purchases.filter(p => (p.siteId || 'site-1') === site.id);
    const totalSpent = sitePurchases.reduce((s, p) => s + Number(p.amount || 0), 0);
    const siteMaint = maintenance.filter(m => (m.siteId || 'site-1') === site.id);

    return {
      ...site,
      stats: {
        totalPurchases: sitePurchases.length,
        totalSpent,
        activeMachinery: siteMaint.filter(m => m.status !== 'Completed').length
      }
    };
  });

  res.json({
    success: true,
    sites: sitesWithStats,
    count: sitesWithStats.length
  });
});

// GET /api/sites/:id (Get single construction site)
router.get('/:id', (req, res) => {
  const site = db.getById('sites', req.params.id);
  if (!site) {
    return res.status(404).json({
      success: false,
      errorCode: 'SITE_NOT_FOUND',
      message: 'Construction site not found.'
    });
  }

  const purchases = (db.getAll('purchases') || []).filter(p => (p.siteId || 'site-1') === site.id);
  const totalSpent = purchases.reduce((s, p) => s + Number(p.amount || 0), 0);

  res.json({
    success: true,
    site: {
      ...site,
      stats: {
        totalPurchases: purchases.length,
        totalSpent
      }
    }
  });
});

// POST /api/sites (Add new construction site)
router.post('/', requireAdmin, (req, res) => {
  const { name, address, code, manager, budgetCap, notes, status } = req.body;

  // Validation: Site Name
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_SITE_NAME',
      message: 'A valid Construction Site Name is required (minimum 2 characters).'
    });
  }

  // Validation: Address
  if (!address || typeof address !== 'string' || address.trim().length < 3) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_SITE_ADDRESS',
      message: 'A valid Site Address/Location is required.'
    });
  }

  const cleanName = name.trim();
  const cleanAddress = address.trim();

  // Generate clean site code if omitted
  let cleanCode = code ? String(code).trim().toUpperCase() : '';
  if (!cleanCode) {
    const acronym = cleanName
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .split(/\s+/)
      .map(w => w[0])
      .join('')
      .toUpperCase()
      .substring(0, 4) || 'SITE';
    cleanCode = `SRV-${acronym}-${new Date().getFullYear()}`;
  }

  const newSite = {
    id: `site-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    name: cleanName,
    address: cleanAddress,
    code: cleanCode,
    manager: manager ? String(manager).trim() : 'Chief Site Engineer',
    budgetCap: Number(budgetCap) > 0 ? Number(budgetCap) : 1000000,
    status: ['Active', 'On Hold', 'Completed'].includes(status) ? status : 'Active',
    notes: notes ? String(notes).trim() : '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.insert('sites', newSite);

  db.logEvent('SITE_CREATED', 'INFO', `Admin created new construction site: "${newSite.name}" (${newSite.code})`, {
    siteId: newSite.id,
    siteName: newSite.name,
    address: newSite.address,
    code: newSite.code
  });

  res.status(201).json({
    success: true,
    site: newSite,
    message: `Construction site "${newSite.name}" registered successfully.`
  });
});

// PUT /api/sites/:id (Update site name, address, manager, etc.)
router.put('/:id', requireAdmin, (req, res) => {
  const existing = db.getById('sites', req.params.id);
  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'SITE_NOT_FOUND',
      message: 'Construction site not found.'
    });
  }

  const { name, address, code, manager, budgetCap, notes, status } = req.body;

  const updates = {};
  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_SITE_NAME',
        message: 'Site name must be at least 2 characters.'
      });
    }
    updates.name = name.trim();
  }

  if (address !== undefined) {
    if (typeof address !== 'string' || address.trim().length < 3) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_SITE_ADDRESS',
        message: 'Site address must be at least 3 characters.'
      });
    }
    updates.address = address.trim();
  }

  if (code !== undefined) {
    updates.code = String(code).trim().toUpperCase();
  }

  if (manager !== undefined) {
    updates.manager = String(manager).trim();
  }

  if (budgetCap !== undefined) {
    const num = Number(budgetCap);
    if (!isNaN(num) && num > 0) {
      updates.budgetCap = num;
    }
  }

  if (status !== undefined && ['Active', 'On Hold', 'Completed'].includes(status)) {
    updates.status = status;
  }

  if (notes !== undefined) {
    updates.notes = String(notes).trim();
  }

  const updatedSite = db.update('sites', req.params.id, updates);

  db.logEvent('SITE_UPDATED', 'INFO', `Admin updated construction site: "${updatedSite.name}"`, {
    siteId: updatedSite.id,
    updates
  });

  res.json({
    success: true,
    site: updatedSite,
    message: `Construction site "${updatedSite.name}" updated successfully.`
  });
});

// DELETE /api/sites/:id (Delete site)
router.delete('/:id', requireAdmin, (req, res) => {
  const existing = db.getById('sites', req.params.id);
  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'SITE_NOT_FOUND',
      message: 'Construction site not found.'
    });
  }

  const allSites = db.getAll('sites');
  if (allSites.length <= 1) {
    return res.status(400).json({
      success: false,
      errorCode: 'CANNOT_DELETE_LAST_SITE',
      message: 'Cannot delete the only registered construction site. At least one active site must exist.'
    });
  }

  const purchases = (db.getAll('purchases') || []).filter(p => (p.siteId || 'site-1') === req.params.id);
  const force = req.query.force === 'true';

  if (purchases.length > 0 && !force) {
    return res.status(400).json({
      success: false,
      hasPurchases: true,
      purchaseCount: purchases.length,
      errorCode: 'SITE_HAS_LINKED_PURCHASES',
      message: `Cannot delete site "${existing.name}" because it has ${purchases.length} logged expense(s). Pass force=true to delete and detach.`
    });
  }

  // If force deleting with purchases, reassign them to the first alternative site
  if (purchases.length > 0 && force) {
    const fallbackSite = allSites.find(s => s.id !== req.params.id) || allSites[0];
    const allPurchases = db.getAll('purchases');
    let remapped = 0;
    allPurchases.forEach(p => {
      if ((p.siteId || 'site-1') === req.params.id) {
        p.siteId = fallbackSite.id;
        remapped++;
      }
    });
    db.write('purchases', allPurchases);
    logger.info(`Reassigned ${remapped} purchases to site ${fallbackSite.name}`);
  }

  db.remove('sites', req.params.id);

  db.logEvent('SITE_DELETED', 'WARN', `Admin deleted construction site: "${existing.name}" (${req.params.id})`, {
    siteId: req.params.id,
    siteName: existing.name
  });

  res.json({
    success: true,
    message: `Construction site "${existing.name}" removed successfully.`
  });
});

module.exports = router;
