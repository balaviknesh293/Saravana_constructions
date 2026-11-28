const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db/jsonDb');
const { requireAdmin } = require('../middleware/auth');
const { validators } = require('../middleware/sanitize');

// GET /api/categories (List all categories with monthly spend & budget stats)
router.get('/', requireAdmin, (req, res) => {
  const categories = db.getAll('categories');
  const purchases = db.getAll('purchases');

  // Calculate current month spend per category
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const currentMonthPurchases = purchases.filter(p => {
    const d = new Date(p.date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  const categoriesWithStats = categories.map(cat => {
    const catPurchases = purchases.filter(p => p.categoryId === cat.id);
    const catMonthPurchases = currentMonthPurchases.filter(p => p.categoryId === cat.id);

    const totalSpent = catPurchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const monthSpent = catMonthPurchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const budgetCap = Number(cat.budgetCap || 0);
    const percentUsed = budgetCap > 0 ? Math.min(100, Math.round((monthSpent / budgetCap) * 100)) : 0;
    const isExceeded = budgetCap > 0 && monthSpent > budgetCap;

    return {
      ...cat,
      itemCount: catPurchases.length,
      totalSpent,
      monthSpent,
      percentUsed,
      isExceeded
    };
  });

  res.json({
    success: true,
    categories: categoriesWithStats,
    totalCount: categories.length
  });
});

// POST /api/categories (Add new category)
router.post('/', requireAdmin, (req, res) => {
  const { name, description, budgetCap, color, icon } = req.body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_CATEGORY_NAME',
      message: 'Category name is required and cannot be empty.'
    });
  }

  const cleanName = name.trim();
  const categories = db.getAll('categories');

  // Check unique name
  const existing = categories.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) {
    return res.status(400).json({
      success: false,
      errorCode: 'CATEGORY_ALREADY_EXISTS',
      message: `A category named "${cleanName}" already exists.`
    });
  }

  const newCategory = {
    id: `cat-${uuidv4().substring(0, 8)}`,
    name: cleanName,
    description: (description || '').trim(),
    budgetCap: budgetCap !== undefined ? Math.max(0, Number(budgetCap)) : 100000,
    color: color || '#3b82f6',
    icon: icon || 'fa-tag',
    isDefault: false,
    createdAt: new Date().toISOString()
  };

  db.insert('categories', newCategory);

  db.logEvent('CATEGORY_CREATED', 'INFO', `Created custom category: ${newCategory.name}`, {
    categoryId: newCategory.id
  });

  res.status(201).json({
    success: true,
    message: `Category "${newCategory.name}" created successfully.`,
    category: newCategory
  });
});

// PUT /api/categories/:id (Update category)
router.put('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, description, budgetCap, color, icon } = req.body;

  const category = db.getById('categories', id);
  if (!category) {
    return res.status(404).json({
      success: false,
      errorCode: 'CATEGORY_NOT_FOUND',
      message: 'Category not found.'
    });
  }

  if (name) {
    const cleanName = name.trim();
    const categories = db.getAll('categories');
    const duplicate = categories.find(c => c.id !== id && c.name.toLowerCase() === cleanName.toLowerCase());
    if (duplicate) {
      return res.status(400).json({
        success: false,
        errorCode: 'DUPLICATE_CATEGORY_NAME',
        message: `Another category named "${cleanName}" already exists.`
      });
    }
    category.name = cleanName;
  }

  if (description !== undefined) category.description = description.trim();
  if (budgetCap !== undefined) category.budgetCap = Math.max(0, Number(budgetCap));
  if (color) category.color = color;
  if (icon) category.icon = icon;

  const updated = db.update('categories', id, category);

  db.logEvent('CATEGORY_UPDATED', 'INFO', `Updated category: ${updated.name}`, { categoryId: id });

  res.json({
    success: true,
    message: `Category "${updated.name}" updated successfully.`,
    category: updated
  });
});

// DELETE /api/categories/:id (Remove category with integrity check)
router.delete('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const category = db.getById('categories', id);

  if (!category) {
    return res.status(404).json({
      success: false,
      errorCode: 'CATEGORY_NOT_FOUND',
      message: 'Category not found.'
    });
  }

  // Integrity check: Are any purchases using this category?
  const purchases = db.getAll('purchases');
  const linkedPurchases = purchases.filter(p => p.categoryId === id);

  if (linkedPurchases.length > 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'CATEGORY_IN_USE',
      message: `Cannot delete category "${category.name}" because it is currently assigned to ${linkedPurchases.length} expense record(s). Please reassign those expenses before deleting.`
    });
  }

  db.remove('categories', id);

  db.logEvent('CATEGORY_DELETED', 'INFO', `Deleted category: ${category.name}`, { categoryId: id });

  res.json({
    success: true,
    message: `Category "${category.name}" removed successfully.`
  });
});

module.exports = router;
