const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/jsonDb');
const config = require('../config/config');
const { requireAdmin } = require('../middleware/auth');
const { validators } = require('../middleware/sanitize');

// Setup secure receipt uploads
if (!fs.existsSync(config.UPLOAD_DIR)) {
  fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, config.UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `receipt-${Date.now()}-${uuidv4().substring(0, 8)}${ext}`;
    cb(null, safeName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, WEBP, and PDF receipts are permitted.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// GET /api/purchases (Filter, Search, Sort, Paginate)
router.get('/', requireAdmin, (req, res) => {
  const {
    siteId,
    categoryId,
    paymentMethod,
    startDate,
    endDate,
    search,
    sortBy = 'date',
    sortOrder = 'desc',
    page = 1,
    limit = 50
  } = req.query;

  let purchases = db.getAll('purchases');
  const categories = db.getAll('categories');
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  let sites = db.getAll('sites');
  if (!Array.isArray(sites) || sites.length === 0) {
    db.init();
    sites = db.getAll('sites');
  }
  const siteMap = Object.fromEntries(sites.map(s => [s.id, s]));

  // Attach category and site metadata
  let list = purchases.map(p => {
    const sId = p.siteId || (sites[0] ? sites[0].id : 'site-1');
    const s = siteMap[sId];
    return {
      ...p,
      siteId: sId,
      siteName: s ? s.name : 'Primary Site',
      siteCode: s ? s.code : 'SRV-SITE',
      categoryName: catMap[p.categoryId] ? catMap[p.categoryId].name : 'Uncategorized',
      categoryColor: catMap[p.categoryId] ? catMap[p.categoryId].color : '#64748b',
      categoryIcon: catMap[p.categoryId] ? catMap[p.categoryId].icon : 'fa-tag'
    };
  });

  // Filter by Site
  if (siteId && siteId !== 'all') {
    list = list.filter(p => p.siteId === siteId);
  }

  // Filtering
  if (categoryId) {
    list = list.filter(p => p.categoryId === categoryId);
  }

  if (paymentMethod && (paymentMethod === 'GPay' || paymentMethod === 'Cash')) {
    list = list.filter(p => p.paymentMethod === paymentMethod);
  }

  if (startDate) {
    list = list.filter(p => p.date >= startDate);
  }

  if (endDate) {
    list = list.filter(p => p.date <= endDate);
  }

  if (search && search.trim().length > 0) {
    const q = search.trim().toLowerCase();
    list = list.filter(p =>
      (p.vendor && p.vendor.toLowerCase().includes(q)) ||
      (p.payerName && p.payerName.toLowerCase().includes(q)) ||
      (p.invoiceNo && p.invoiceNo.toLowerCase().includes(q)) ||
      (p.notes && p.notes.toLowerCase().includes(q)) ||
      (p.categoryName && p.categoryName.toLowerCase().includes(q))
    );
  }

  // Calculate summaries before pagination
  const totalAmount = list.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalGPay = list.filter(p => p.paymentMethod === 'GPay').reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalCash = list.filter(p => p.paymentMethod === 'Cash').reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalCount = list.length;

  // Sorting
  list.sort((a, b) => {
    let comp = 0;
    if (sortBy === 'amount') {
      comp = Number(a.amount) - Number(b.amount);
    } else if (sortBy === 'vendor') {
      comp = (a.vendor || '').localeCompare(b.vendor || '');
    } else {
      // Default: date + created_at
      comp = new Date(a.date).getTime() - new Date(b.date).getTime();
    }
    return sortOrder === 'asc' ? comp : -comp;
  });

  // Pagination
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const startIndex = (pageNum - 1) * limitNum;
  const paginatedItems = list.slice(startIndex, startIndex + limitNum);

  res.json({
    success: true,
    purchases: paginatedItems,
    pagination: {
      total: totalCount,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(totalCount / limitNum)
    },
    summary: {
      totalAmount,
      totalGPay,
      totalCash,
      totalCount
    }
  });
});

// GET /api/purchases/:id (Single purchase)
router.get('/:id', requireAdmin, (req, res) => {
  const purchase = db.getById('purchases', req.params.id);
  if (!purchase) {
    return res.status(404).json({
      success: false,
      errorCode: 'PURCHASE_NOT_FOUND',
      message: 'Purchase record not found.'
    });
  }

  const category = db.getById('categories', purchase.categoryId);
  res.json({
    success: true,
    purchase: {
      ...purchase,
      categoryName: category ? category.name : 'Unknown Category',
      categoryColor: category ? category.color : '#64748b'
    }
  });
});

// POST /api/purchases (Manual entry system for daily purchases)
router.post('/', requireAdmin, upload.single('receipt'), (req, res) => {
  const {
    siteId,
    vendor,
    categoryId,
    amount,
    paymentMethod,
    payerName,
    payerPhone,
    date,
    invoiceNo,
    notes
  } = req.body;

  // Strict Validation
  if (!vendor || typeof vendor !== 'string' || vendor.trim().length === 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_VENDOR',
      message: 'Vendor name is required.'
    });
  }

  if (!categoryId || !db.getById('categories', categoryId)) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_CATEGORY',
      message: 'A valid expense category must be selected.'
    });
  }

  // Determine site
  const sites = db.getAll('sites') || [];
  let targetSiteId = siteId;
  if (!targetSiteId || !sites.some(s => s.id === targetSiteId)) {
    targetSiteId = sites.length > 0 ? sites[0].id : 'site-1';
  }

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_AMOUNT',
      message: 'Amount must be a valid positive number.'
    });
  }

  if (paymentMethod !== 'GPay' && paymentMethod !== 'Cash') {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_PAYMENT_METHOD',
      message: 'Payment method must be either "GPay" or "Cash".'
    });
  }

  if (!payerName || typeof payerName !== 'string' || payerName.trim().length === 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_PAYER',
      message: 'Payer name/details are required.'
    });
  }

  const purchaseDate = date ? date : new Date().toISOString().split('T')[0];
  if (!validators.isSafeDate(purchaseDate)) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DATE',
      message: 'Date format is invalid.'
    });
  }

  const newPurchase = {
    id: `pur-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    siteId: targetSiteId,
    vendor: vendor.trim(),
    categoryId,
    amount: Math.round(numAmount * 100) / 100,
    paymentMethod,
    payerName: payerName.trim(),
    payerPhone: (payerPhone || '').trim(),
    date: purchaseDate,
    invoiceNo: (invoiceNo || '').trim(),
    notes: (notes || '').trim(),
    receiptFile: req.file ? `/uploads/${req.file.filename}` : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.insert('purchases', newPurchase);

  db.logEvent('PURCHASE_LOGGED', 'INFO', `Logged purchase ₹${newPurchase.amount} to ${newPurchase.vendor} via ${newPurchase.paymentMethod}`, {
    purchaseId: newPurchase.id,
    vendor: newPurchase.vendor,
    amount: newPurchase.amount,
    paymentMethod: newPurchase.paymentMethod
  });

  const category = db.getById('categories', categoryId);

  res.status(201).json({
    success: true,
    message: 'Purchase recorded successfully.',
    purchase: {
      ...newPurchase,
      categoryName: category ? category.name : 'Unknown'
    }
  });
});

// PUT /api/purchases/:id (Update purchase)
router.put('/:id', requireAdmin, upload.single('receipt'), (req, res) => {
  const { id } = req.params;
  const existing = db.getById('purchases', id);

  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'PURCHASE_NOT_FOUND',
      message: 'Purchase record not found.'
    });
  }

  const {
    siteId,
    vendor,
    categoryId,
    amount,
    paymentMethod,
    payerName,
    payerPhone,
    date,
    invoiceNo,
    notes
  } = req.body;

  if (siteId) {
    if (db.getById('sites', siteId)) {
      existing.siteId = siteId;
    }
  }

  if (vendor) existing.vendor = vendor.trim();
  if (categoryId) {
    if (!db.getById('categories', categoryId)) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_CATEGORY',
        message: 'A valid expense category must be selected.'
      });
    }
    existing.categoryId = categoryId;
  }
  if (amount !== undefined) {
    const num = Number(amount);
    if (isNaN(num) || num <= 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_AMOUNT',
        message: 'Amount must be positive.'
      });
    }
    existing.amount = Math.round(num * 100) / 100;
  }
  if (paymentMethod) {
    if (paymentMethod !== 'GPay' && paymentMethod !== 'Cash') {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_PAYMENT_METHOD',
        message: 'Payment method must be "GPay" or "Cash".'
      });
    }
    existing.paymentMethod = paymentMethod;
  }
  if (payerName) existing.payerName = payerName.trim();
  if (payerPhone !== undefined) existing.payerPhone = payerPhone.trim();
  if (date) existing.date = date;
  if (invoiceNo !== undefined) existing.invoiceNo = invoiceNo.trim();
  if (notes !== undefined) existing.notes = notes.trim();

  if (req.file) {
    existing.receiptFile = `/uploads/${req.file.filename}`;
  }

  const updated = db.update('purchases', id, existing);

  db.logEvent('PURCHASE_UPDATED', 'INFO', `Updated purchase record ${id}`, { purchaseId: id });

  res.json({
    success: true,
    message: 'Purchase updated successfully.',
    purchase: updated
  });
});

// DELETE /api/purchases/:id (Delete purchase)
router.delete('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('purchases', id);

  if (!existing) {
    return res.status(404).json({
      success: false,
      errorCode: 'PURCHASE_NOT_FOUND',
      message: 'Purchase record not found.'
    });
  }

  // Delete physical receipt if exists
  if (existing.receiptFile) {
    const filePath = path.join(__dirname, '../../public', existing.receiptFile);
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) {}
    }
  }

  db.remove('purchases', id);

  db.logEvent('PURCHASE_DELETED', 'INFO', `Deleted purchase record ${id} (₹${existing.amount} - ${existing.vendor})`, {
    purchaseId: id,
    amount: existing.amount
  });

  res.json({
    success: true,
    message: 'Purchase record deleted successfully.'
  });
});

module.exports = router;
