/**
 * ConstructSafe Pro - Dashboard 2: Purchase Management & Expense Logging
 */

let purchaseCurrentPage = 1;
const purchasePageLimit = 25;

window.loadPurchases = async function (page = 1) {
  purchaseCurrentPage = page;
  const tbody = document.getElementById('purchasesTableBody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;"><i class="fa-solid fa-spinner fa-spin"></i> Loading purchase logs...</td></tr>';

  // Build query params from filters
  const search = document.getElementById('purchaseSearchInput')?.value.trim() || '';
  const siteId = document.getElementById('purchaseSiteFilter')?.value || (window.AppState.activeSiteId !== 'all' ? window.AppState.activeSiteId : '');
  const categoryId = document.getElementById('purchaseCategoryFilter')?.value || '';
  const paymentMethod = document.getElementById('purchaseMethodFilter')?.value || '';
  const startDate = document.getElementById('purchaseStartDateFilter')?.value || '';
  const endDate = document.getElementById('purchaseEndDateFilter')?.value || '';

  const queryParams = new URLSearchParams({
    page: purchaseCurrentPage,
    limit: purchasePageLimit,
    sortBy: 'date',
    sortOrder: 'desc'
  });

  if (search) queryParams.set('search', search);
  if (siteId) queryParams.set('siteId', siteId);
  if (categoryId) queryParams.set('categoryId', categoryId);
  if (paymentMethod) queryParams.set('paymentMethod', paymentMethod);
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);

  try {
    const data = await apiFetch(`/api/purchases?${queryParams.toString()}`);
    if (!data || !data.success) return;

    const { purchases, pagination, summary } = data;

    // Update filter summary bar
    document.getElementById('filterResultCount').textContent = pagination.total;
    document.getElementById('filterResultTotal').textContent = formatCurrency(summary.totalAmount);
    document.getElementById('filterResultGPay').textContent = formatCurrency(summary.totalGPay);
    document.getElementById('filterResultCash').textContent = formatCurrency(summary.totalCash);

    // Update pagination controls
    const paginationEl = document.getElementById('paginationInfo');
    if (paginationEl) {
      paginationEl.textContent = `Showing page ${pagination.page} of ${pagination.totalPages || 1} (${pagination.total} total expenses)`;
    }

    const btnPrev = document.getElementById('btnPrevPage');
    const btnNext = document.getElementById('btnNextPage');
    if (btnPrev) btnPrev.disabled = pagination.page <= 1;
    if (btnNext) btnNext.disabled = pagination.page >= pagination.totalPages;

    // Render table
    if (purchases.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2.5rem;">
            <i class="fa-solid fa-receipt" style="font-size: 2rem; color: var(--border-light); margin-bottom: 0.5rem; display: block;"></i>
            No purchases match the selected filter criteria.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = purchases.map(p => {
      const isGPay = p.paymentMethod === 'GPay';
      const methodBadge = isGPay
        ? '<span class="badge badge-gpay"><i class="fa-solid fa-mobile-screen"></i> GPay</span>'
        : '<span class="badge badge-cash"><i class="fa-solid fa-money-bill-wave"></i> Cash</span>';

      const catBadge = `<span class="badge" style="background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-main);"><i class="fa-solid ${p.categoryIcon || 'fa-tag'}" style="color: ${p.categoryColor || '#0284c7'};"></i> ${p.categoryName}</span>`;
      const siteBadge = `<span class="badge badge-site"><i class="fa-solid fa-city"></i> ${p.siteName || 'Primary Site'}</span>`;

      const payerStr = p.payerPhone ? `<div>${p.payerName}</div><div style="font-size: 0.7rem; color: var(--text-dim);">${p.payerPhone}</div>` : p.payerName;

      const receiptBtn = p.receiptFile
        ? `<button type="button" class="btn btn-secondary btn-sm btn-view-receipt" data-receipt="${encodeURI(p.receiptFile)}" data-vendor="${encodeURIComponent(p.vendor)}" title="View Receipt File" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-paperclip"></i></button>`
        : '';

      return `
        <tr>
          <td style="font-size: 0.8125rem; white-space: nowrap;"><strong>${p.date}</strong></td>
          <td style="font-size: 0.75rem;">${siteBadge}</td>
          <td style="font-size: 0.8125rem;"><code style="color: var(--text-muted);">${p.invoiceNo || '-'}</code></td>
          <td><strong style="color: var(--text-main);">${p.vendor}</strong></td>
          <td>${catBadge}</td>
          <td>${methodBadge}</td>
          <td style="font-size: 0.8125rem;">${payerStr}</td>
          <td><strong style="color: var(--primary); font-size: 0.9375rem;">${formatCurrency(p.amount)}</strong></td>
          <td style="font-size: 0.75rem; color: var(--text-muted); max-width: 220px;" title="${p.notes || ''}">
            ${p.notes ? (p.notes.length > 40 ? p.notes.substring(0, 40) + '...' : p.notes) : '-'}
          </td>
          <td style="text-align: right; white-space: nowrap;">
            ${receiptBtn}
            <button type="button" class="btn btn-secondary btn-sm btn-edit-purchase" data-id="${p.id}" title="Edit" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-pen"></i></button>
            <button type="button" class="btn btn-danger btn-sm btn-delete-purchase" data-id="${p.id}" data-vendor="${encodeURIComponent(p.vendor)}" data-amount="${p.amount}" title="Delete" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `;
    }).join('');

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--danger); padding: 1.5rem;">Failed to load purchases: ${err.message}</td></tr>`;
  }
};

// Populate Category Dropdowns across forms & filters
window.loadCategoriesDropdown = async function () {
  try {
    const data = await apiFetch('/api/categories');
    if (!data || !data.success) return;

    window.AppState.categories = data.categories;

    // Filter dropdown
    const filterSelect = document.getElementById('purchaseCategoryFilter');
    if (filterSelect) {
      filterSelect.innerHTML = '<option value="">All Categories</option>' +
        data.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }

    // Modal dropdown
    const formSelect = document.getElementById('purCategory');
    if (formSelect) {
      formSelect.innerHTML = data.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }
  } catch (err) {
    console.error('Failed to load categories dropdown:', err);
  }
};

// Filter Event Listeners
document.getElementById('btnApplyPurchaseFilters')?.addEventListener('click', () => {
  window.loadPurchases(1);
});

document.getElementById('purchaseSearchInput')?.addEventListener('keyup', (e) => {
  if (e.key === 'Enter') window.loadPurchases(1);
});

document.getElementById('btnResetPurchaseFilters')?.addEventListener('click', () => {
  document.getElementById('purchaseSearchInput').value = '';
  document.getElementById('purchaseSiteFilter').value = '';
  document.getElementById('purchaseCategoryFilter').value = '';
  document.getElementById('purchaseMethodFilter').value = '';
  document.getElementById('purchaseStartDateFilter').value = '';
  document.getElementById('purchaseEndDateFilter').value = '';
  window.loadPurchases(1);
});

document.getElementById('btnPrevPage')?.addEventListener('click', () => {
  if (purchaseCurrentPage > 1) window.loadPurchases(purchaseCurrentPage - 1);
});

document.getElementById('btnNextPage')?.addEventListener('click', () => {
  window.loadPurchases(purchaseCurrentPage + 1);
});

// Modal triggers for New Purchase
document.getElementById('btnOpenExpenseModal')?.addEventListener('click', () => openNewPurchaseModal());
document.getElementById('btnNewPurchaseInline')?.addEventListener('click', () => openNewPurchaseModal());

function openNewPurchaseModal() {
  document.getElementById('formPurchase').reset();
  document.getElementById('purchaseEditId').value = '';
  document.getElementById('expenseModalTitle').innerHTML = '<i class="fa-solid fa-receipt" style="color: var(--primary);"></i> Log Daily Site Purchase';
  document.getElementById('purDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('receiptFilePreview').innerHTML = '';

  // Select active site by default
  const purSiteSelect = document.getElementById('purSiteId');
  if (purSiteSelect) {
    const activeId = window.AppState.activeSiteId !== 'all' ? window.AppState.activeSiteId : (window.AppState.sites[0]?.id || '');
    if (activeId) purSiteSelect.value = activeId;
  }

  openModal('modalExpense');
}

// Edit Purchase
window.editPurchaseModal = async function (id) {
  try {
    const data = await apiFetch(`/api/purchases/${id}`);
    if (!data || !data.success) return;

    const p = data.purchase;
    document.getElementById('purchaseEditId').value = p.id;
    document.getElementById('expenseModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: var(--primary);"></i> Edit Expense (#${p.id})`;

    const purSiteSelect = document.getElementById('purSiteId');
    if (purSiteSelect && p.siteId) {
      purSiteSelect.value = p.siteId;
    }

    document.getElementById('purVendor').value = p.vendor || '';
    document.getElementById('purCategory').value = p.categoryId || '';
    document.getElementById('purAmount').value = p.amount || '';
    document.getElementById('purDate').value = p.date || '';
    document.getElementById('purPayerName').value = p.payerName || '';
    document.getElementById('purPayerPhone').value = p.payerPhone || '';
    document.getElementById('purInvoiceNo').value = p.invoiceNo || '';
    document.getElementById('purNotes').value = p.notes || '';

    // Set payment radio
    const methodRadios = document.getElementsByName('purMethod');
    for (const r of methodRadios) {
      r.checked = r.value === p.paymentMethod;
    }

    // Receipt preview link
    const previewEl = document.getElementById('receiptFilePreview');
    if (p.receiptFile) {
      previewEl.innerHTML = `Current File: <a href="${p.receiptFile}" target="_blank" style="color: var(--info);">View Attached Document</a>`;
    } else {
      previewEl.innerHTML = '';
    }

    openModal('modalExpense');
  } catch (err) {
    showToast(`Error loading purchase details: ${err.message}`, 'error');
  }
};

// Save Purchase (Create or Update)
document.getElementById('formPurchase')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('purchaseEditId').value;
  const isEdit = Boolean(id);
  const btn = document.getElementById('btnSavePurchase');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

  try {
    const formData = new FormData();
    const siteVal = document.getElementById('purSiteId')?.value;
    if (siteVal) formData.append('siteId', siteVal);
    formData.append('vendor', document.getElementById('purVendor').value);
    formData.append('categoryId', document.getElementById('purCategory').value);
    formData.append('amount', document.getElementById('purAmount').value);
    formData.append('date', document.getElementById('purDate').value);
    formData.append('payerName', document.getElementById('purPayerName').value);
    formData.append('payerPhone', document.getElementById('purPayerPhone').value);
    formData.append('invoiceNo', document.getElementById('purInvoiceNo').value);
    formData.append('notes', document.getElementById('purNotes').value);

    const methodRadios = document.getElementsByName('purMethod');
    let selectedMethod = 'GPay';
    for (const r of methodRadios) {
      if (r.checked) selectedMethod = r.value;
    }
    formData.append('paymentMethod', selectedMethod);

    const fileInput = document.getElementById('purReceiptFile');
    if (fileInput.files.length > 0) {
      formData.append('receipt', fileInput.files[0]);
    }

    const endpoint = isEdit ? `/api/purchases/${id}` : '/api/purchases';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await apiFetch(endpoint, {
      method,
      body: formData
    });

    showToast(res.message || 'Purchase logged successfully.', 'success');
    closeModal('modalExpense');
    window.loadPurchases(purchaseCurrentPage);
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Failed to save: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-check"></i> Save Purchase';
  }
});

// Delete Purchase
window.deletePurchase = async function (id, vendor, amount) {
  if (!confirm(`Are you sure you want to delete purchase record for "${vendor}" (₹ ${amount})? This action is audited.`)) return;

  try {
    const res = await apiFetch(`/api/purchases/${id}`, { method: 'DELETE' });
    showToast(res.message, 'success');
    window.loadPurchases(purchaseCurrentPage);
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Error deleting: ${err.message}`, 'error');
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('purchasesTableBody');
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const editBtn = e.target.closest('.btn-edit-purchase');
      if (editBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = editBtn.getAttribute('data-id');
        window.editPurchaseModal(id);
        return;
      }

      const delBtn = e.target.closest('.btn-delete-purchase');
      if (delBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = delBtn.getAttribute('data-id');
        const vendor = decodeURIComponent(delBtn.getAttribute('data-vendor') || 'this vendor');
        const amount = delBtn.getAttribute('data-amount') || 0;
        window.deletePurchase(id, vendor, amount);
        return;
      }

      const viewBtn = e.target.closest('.btn-view-receipt');
      if (viewBtn) {
        e.preventDefault();
        e.stopPropagation();
        const receipt = decodeURI(viewBtn.getAttribute('data-receipt') || '');
        const vendor = decodeURIComponent(viewBtn.getAttribute('data-vendor') || '');
        window.viewReceipt(receipt, vendor);
        return;
      }
    });
  }
});

// View Receipt Modal
window.viewReceipt = function (receiptUrl, vendor) {
  const container = document.getElementById('receiptModalContent');
  if (!container) return;

  if (receiptUrl.endsWith('.pdf')) {
    container.innerHTML = `<iframe src="${receiptUrl}" style="width: 100%; height: 500px; border: none; border-radius: var(--radius-sm);"></iframe>`;
  } else {
    container.innerHTML = `<img src="${receiptUrl}" alt="${vendor} Receipt" style="max-width: 100%; max-height: 520px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">`;
  }

  openModal('modalReceipt');
};
