const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db/jsonDb');
const { requireAdmin } = require('../middleware/auth');
const { syncWithGoogleSheet } = require('../services/googleSheetSync');
const { validators } = require('../middleware/sanitize');

// GET /api/maintenance (List maintenance records & summary)
router.get('/', requireAdmin, (req, res) => {
  const { status, search } = req.query;
  let items = db.getAll('maintenance');

  if (status && status !== 'All') {
    items = items.filter(m => m.status === status);
  }

  if (search && search.trim().length > 0) {
    const q = search.trim().toLowerCase();
    items = items.filter(m =>
      (m.equipmentName && m.equipmentName.toLowerCase().includes(q)) ||
      (m.assetCode && m.assetCode.toLowerCase().includes(q)) ||
      (m.serviceType && m.serviceType.toLowerCase().includes(q)) ||
      (m.technician && m.technician.toLowerCase().includes(q))
    );
  }

  // Summary KPIs
  const allItems = db.getAll('maintenance');
  const totalCost = allItems.reduce((s, m) => s + Number(m.cost || 0), 0);
  const scheduledCount = allItems.filter(m => m.status === 'Scheduled').length;
  const inProgressCount = allItems.filter(m => m.status === 'In Progress').length;
  const overdueCount = allItems.filter(m => m.status === 'Overdue').length;
  const completedCount = allItems.filter(m => m.status === 'Completed').length;

  const gsConfig = db.read('googleSheetConfig') || {};

  res.json({
    success: true,
    items,
    summary: {
      totalEquipment: allItems.length,
      scheduledCount,
      inProgressCount,
      overdueCount,
      completedCount,
      totalCost
    },
    googleSheetConfig: {
      sheetUrl: gsConfig.sheetUrl,
      lastSyncTime: gsConfig.lastSyncTime,
      lastSyncStatus: gsConfig.lastSyncStatus
    }
  });
});

// POST /api/maintenance (Add manual maintenance record)
router.post('/', requireAdmin, (req, res) => {
  const {
    equipmentName,
    assetCode,
    serviceType,
    scheduledDate,
    completedDate,
    status = 'Scheduled',
    cost = 0,
    technician,
    notes
  } = req.body;

  if (!equipmentName || typeof equipmentName !== 'string' || !equipmentName.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_EQUIPMENT_NAME',
      message: 'Equipment / Machine name is required.'
    });
  }

  const newRecord = {
    id: `maint-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    equipmentName: equipmentName.trim(),
    assetCode: (assetCode || `EQ-${Date.now().toString().slice(-4)}`).trim(),
    serviceType: (serviceType || 'Routine Maintenance').trim(),
    scheduledDate: scheduledDate || new Date().toISOString().split('T')[0],
    completedDate: completedDate || null,
    status: ['Scheduled', 'In Progress', 'Completed', 'Overdue'].includes(status) ? status : 'Scheduled',
    cost: Math.max(0, Number(cost) || 0),
    technician: (technician || 'Site In-house Mechanic').trim(),
    notes: (notes || '').trim(),
    googleSheetRowId: null,
    createdAt: new Date().toISOString()
  };

  db.insert('maintenance', newRecord);

  db.logEvent('MAINTENANCE_CREATED', 'INFO', `Added service entry for ${newRecord.equipmentName}`, {
    id: newRecord.id,
    equipment: newRecord.equipmentName
  });

  res.status(201).json({
    success: true,
    message: 'Equipment maintenance record added.',
    item: newRecord
  });
});

// PUT /api/maintenance/:id (Update maintenance record)
router.put('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('maintenance', id);

  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'RECORD_NOT_FOUND',
      message: 'Maintenance record not found.'
    });
  }

  const {
    equipmentName,
    assetCode,
    serviceType,
    scheduledDate,
    completedDate,
    status,
    cost,
    technician,
    notes
  } = req.body;

  if (equipmentName) existing.equipmentName = equipmentName.trim();
  if (assetCode) existing.assetCode = assetCode.trim();
  if (serviceType) existing.serviceType = serviceType.trim();
  if (scheduledDate) existing.scheduledDate = scheduledDate;
  if (completedDate !== undefined) existing.completedDate = completedDate;
  if (status && ['Scheduled', 'In Progress', 'Completed', 'Overdue'].includes(status)) {
    existing.status = status;
    if (status === 'Completed' && !existing.completedDate) {
      existing.completedDate = new Date().toISOString().split('T')[0];
    }
  }
  if (cost !== undefined) existing.cost = Math.max(0, Number(cost) || 0);
  if (technician) existing.technician = technician.trim();
  if (notes !== undefined) existing.notes = notes.trim();

  const updated = db.update('maintenance', id, existing);

  db.logEvent('MAINTENANCE_UPDATED', 'INFO', `Updated service record for ${updated.equipmentName}`, { id });

  res.json({
    success: true,
    message: 'Maintenance record updated.',
    item: updated
  });
});

// DELETE /api/maintenance/:id
router.delete('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('maintenance', id);

  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'RECORD_NOT_FOUND',
      message: 'Maintenance record not found.'
    });
  }

  db.remove('maintenance', id);

  db.logEvent('MAINTENANCE_DELETED', 'INFO', `Removed service entry for ${existing.equipmentName}`, { id });

  res.json({
    success: true,
    message: 'Maintenance record removed successfully.'
  });
});

// GET /api/maintenance/google-sheet-config
router.get('/google-sheet-config', requireAdmin, (req, res) => {
  const config = db.read('googleSheetConfig') || {};
  res.json({
    success: true,
    config
  });
});

// PUT /api/maintenance/google-sheet-config
router.put('/google-sheet-config', requireAdmin, (req, res) => {
  const { sheetUrl, autoSyncEnabled, syncIntervalMinutes } = req.body;
  const current = db.read('googleSheetConfig') || {};

  if (sheetUrl !== undefined) {
    current.sheetUrl = (sheetUrl || '').trim();
  }
  if (autoSyncEnabled !== undefined) {
    current.autoSyncEnabled = Boolean(autoSyncEnabled);
  }
  if (syncIntervalMinutes !== undefined) {
    current.syncIntervalMinutes = Math.max(5, parseInt(syncIntervalMinutes, 10) || 60);
  }

  db.write('googleSheetConfig', current);

  db.logEvent('GOOGLE_SHEET_CONFIG_UPDATE', 'INFO', 'Google Sheet configuration updated.', {
    sheetUrl: current.sheetUrl
  });

  res.json({
    success: true,
    message: 'Google Sheet configuration saved.',
    config: current
  });
});

// POST /api/maintenance/sync-google-sheet
router.post('/sync-google-sheet', requireAdmin, async (req, res, next) => {
  try {
    const { sheetUrl } = req.body;
    const result = await syncWithGoogleSheet(sheetUrl);

    res.json({
      success: true,
      message: `Google Sheet synchronization successful (${result.syncedCount} items synchronized).`,
      result
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/maintenance/export-csv
router.get('/export-csv', requireAdmin, (req, res) => {
  const items = db.getAll('maintenance');
  const headers = ['Equipment Name', 'Asset Code', 'Service Description', 'Schedule Date', 'Status', 'Estimated Cost (₹)', 'Technician / Vendor', 'Notes'];

  const rows = items.map(m => [
    `"${(m.equipmentName || '').replace(/"/g, '""')}"`,
    `"${(m.assetCode || '').replace(/"/g, '""')}"`,
    `"${(m.serviceType || '').replace(/"/g, '""')}"`,
    `"${m.scheduledDate || ''}"`,
    `"${m.status || ''}"`,
    m.cost || 0,
    `"${(m.technician || '').replace(/"/g, '""')}"`,
    `"${(m.notes || '').replace(/"/g, '""')}"`
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="Construction_Equipment_Service_List.csv"');
  res.send(csv);
});

module.exports = router;
