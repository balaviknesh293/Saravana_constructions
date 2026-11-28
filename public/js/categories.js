/**
 * ConstructSafe Pro - Dashboard 3: Category Customization
 */

window.loadCategories = async function () {
  const container = document.getElementById('categoriesContainer');
  if (!container) return;

  container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 3rem;"><i class="fa-solid fa-spinner fa-spin"></i> Loading categories...</div>';

  try {
    const data = await apiFetch('/api/categories');
    if (!data || !data.success) return;

    const categories = data.categories || [];
    window.AppState.categories = categories;

    if (categories.length === 0) {
      container.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 3rem;">No expense categories found. Click "Add Custom Category" to begin.</div>';
      return;
    }

    container.innerHTML = categories.map(c => {
      const isExceeded = c.isExceeded;
      const percentUsed = c.percentUsed || 0;
      let progressColor = c.color || '#3b82f6';
      if (isExceeded) progressColor = 'var(--danger)';
      else if (percentUsed > 80) progressColor = 'var(--warning)';

      const alertBadge = isExceeded
        ? '<span class="badge badge-overdue"><i class="fa-solid fa-triangle-exclamation"></i> Over Budget</span>'
        : (percentUsed > 80
            ? '<span class="badge badge-in-progress"><i class="fa-solid fa-circle-exclamation"></i> Near Limit</span>'
            : '<span class="badge badge-completed"><i class="fa-solid fa-check"></i> On Track</span>');

      return `
        <div class="category-card" style="border-top: 3px solid ${c.color || '#3b82f6'};">
          <div class="cat-header">
            <div class="cat-icon-badge" style="background: ${c.color || '#3b82f6'};">
              <i class="fa-solid ${c.icon || 'fa-tag'}"></i>
            </div>
            <div style="flex: 1;">
              <div class="cat-title">${c.name}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${c.itemCount || 0} purchase entries</div>
            </div>
          </div>

          <p style="font-size: 0.8125rem; color: var(--text-muted); margin-bottom: 0.75rem; flex: 1;">
            ${c.description || 'No specific description provided.'}
          </p>

          <div class="cat-progress-container">
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem;">
              <span>Month Spend: <strong>${formatCurrency(c.monthSpent || 0)}</strong></span>
              <span>Cap: <strong>${formatCurrency(c.budgetCap || 0)}</strong></span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width: ${Math.min(100, percentUsed)}%; background: ${progressColor};"></div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; margin-top: 0.25rem;">
              <span>${percentUsed}% utilized</span>
              ${alertBadge}
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid var(--border-color);">
            <button type="button" class="btn btn-secondary btn-sm btn-edit-category" data-id="${c.id}">
              <i class="fa-solid fa-pen"></i> Edit
            </button>
            <button type="button" class="btn btn-danger btn-sm btn-delete-category" data-id="${c.id}">
              <i class="fa-solid fa-trash"></i> Remove
            </button>
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    container.innerHTML = `<div style="grid-column: 1 / -1; color: var(--danger); text-align: center; padding: 2rem;">Error loading categories: ${err.message}</div>`;
  }
};

// Event delegation for Edit and Remove buttons in categories container
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('categoriesContainer');
  if (container) {
    container.addEventListener('click', (e) => {
      const editBtn = e.target.closest('.btn-edit-category');
      if (editBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = editBtn.getAttribute('data-id');
        window.editCategoryModal(id);
        return;
      }

      const deleteBtn = e.target.closest('.btn-delete-category');
      if (deleteBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = deleteBtn.getAttribute('data-id');
        window.deleteCategory(id);
        return;
      }
    });
  }
});

// Open Add Category Modal
document.getElementById('btnOpenAddCategoryModal')?.addEventListener('click', () => {
  document.getElementById('formCategory').reset();
  document.getElementById('catEditId').value = '';
  document.getElementById('catModalTitle').innerHTML = '<i class="fa-solid fa-tags" style="color: var(--primary);"></i> Add Custom Expense Category';
  document.getElementById('catColor').value = '#3b82f6';
  document.getElementById('catIcon').value = 'fa-tag';
  openModal('modalCategory');
});

// Edit Category Modal
window.editCategoryModal = function (id) {
  const cat = (window.AppState.categories || []).find(c => c.id === id);
  if (!cat) {
    showToast('Category not found.', 'error');
    return;
  }

  document.getElementById('catEditId').value = cat.id;
  document.getElementById('catModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: var(--primary);"></i> Edit Category: ${cat.name}`;
  document.getElementById('catName').value = cat.name;
  document.getElementById('catBudgetCap').value = cat.budgetCap || 100000;
  document.getElementById('catColor').value = cat.color || '#3b82f6';
  document.getElementById('catIcon').value = cat.icon || 'fa-tag';
  document.getElementById('catDescription').value = cat.description || '';

  openModal('modalCategory');
};

// Save Category (Add or Edit)
document.getElementById('formCategory')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('catEditId').value;
  const isEdit = Boolean(id);
  const name = document.getElementById('catName').value.trim();
  const budgetCap = document.getElementById('catBudgetCap').value;
  const color = document.getElementById('catColor').value;
  const icon = document.getElementById('catIcon').value;
  const description = document.getElementById('catDescription').value.trim();

  const btn = document.getElementById('btnSaveCategory');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

  try {
    const endpoint = isEdit ? `/api/categories/${id}` : '/api/categories';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await apiFetch(endpoint, {
      method,
      body: JSON.stringify({ name, budgetCap, color, icon, description })
    });

    showToast(res.message, 'success');
    closeModal('modalCategory');
    window.loadCategories();
    if (window.loadCategoriesDropdown) window.loadCategoriesDropdown();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Save Category';
  }
});

// Delete Category with Relational Integrity Protection
window.deleteCategory = async function (id, name) {
  const cat = (window.AppState.categories || []).find(c => c.id === id);
  const categoryName = name || (cat ? cat.name : 'this category');

  if (!confirm(`Are you sure you want to delete category "${categoryName}"?`)) return;

  try {
    const res = await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
    showToast(res.message, 'success');
    window.loadCategories();
    if (window.loadCategoriesDropdown) window.loadCategoriesDropdown();
  } catch (err) {
    showToast(`Cannot remove: ${err.message}`, 'error');
  }
};
