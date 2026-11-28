/**
 * ConstructSafe Pro - Dashboard 5: Maintenance & Services (with Google Sheet Integration)
 */

let activeMaintStatusFilter = 'All';

window.loadMaintenance = async function () {
  const tbody = document.getElementById('maintenanceTableBody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;"><i class="fa-solid fa-spinner fa-spin"></i> Loading machinery service records...</td></tr>';

  const search = document.getElementById('maintSearchInput')?.value.trim() || '';
  const queryParams = new URLSearchParams({
    status: activeMaintStatusFilter
  });
  if (search) queryParams.set('search', search);

  try {
    const data = await apiFetch(`/api/maintenance?${queryParams.toString()}`);
    if (!data || !data.success) return;

    const { items, summary, googleSheetConfig } = data;

    // Update KPIs
    document.getElementById('maintKpiTotal').textContent = `${summary.totalEquipment} Units`;
    document.getElementById('maintKpiTotalCost').textContent = formatCurrency(summary.totalCost);
    document.getElementById('maintKpiScheduled').textContent = summary.scheduledCount;
    document.getElementById('maintKpiInProgress').textContent = summary.inProgressCount;
    document.getElementById('maintKpiOverdue').textContent = summary.overdueCount;

    // Update Google Sheet Status
    if (googleSheetConfig) {
      document.getElementById('gsStatusDisplay').textContent = googleSheetConfig.lastSyncStatus || 'Ready / Standby';
      document.getElementById('gsLastSyncTimeDisplay').textContent = googleSheetConfig.lastSyncTime ? new Date(googleSheetConfig.lastSyncTime).toLocaleString() : '--';
      if (document.getElementById('gsConfigUrl')) {
        document.getElementById('gsConfigUrl').value = googleSheetConfig.sheetUrl || '';
      }
    }

    // Render Table
    if (items.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2.5rem;">
            <i class="fa-solid fa-screwdriver-wrench" style="font-size: 2rem; color: var(--border-light); margin-bottom: 0.5rem; display: block;"></i>
            No equipment service records found.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = items.map(m => {
      let badgeClass = 'badge-scheduled';
      if (m.status === 'In Progress') badgeClass = 'badge-in-progress';
      if (m.status === 'Completed') badgeClass = 'badge-completed';
      if (m.status === 'Overdue') badgeClass = 'badge-overdue';

      const originBadge = m.googleSheetRowId
        ? '<span class="badge badge-completed"><i class="fa-brands fa-google-drive"></i> Synced</span>'
        : '<span style="font-size: 0.75rem; color: var(--text-dim);"><i class="fa-solid fa-pen-nib"></i> Manual</span>';

      const completeBtn = m.status !== 'Completed'
        ? `<button type="button" class="btn btn-success btn-sm btn-complete-maint" data-id="${m.id}" data-name="${encodeURIComponent(m.equipmentName)}" title="Mark Completed" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-check"></i></button>`
        : '';

      return `
        <tr>
          <td><code style="color: var(--info); font-weight: 600;">${m.assetCode || '-'}</code></td>
          <td><strong style="color: var(--text-main);">${m.equipmentName}</strong></td>
          <td style="font-size: 0.8125rem;">${m.serviceType}</td>
          <td style="font-size: 0.8125rem; white-space: nowrap;">${m.scheduledDate}</td>
          <td><span class="badge ${badgeClass} badge-status">${m.status}</span></td>
          <td><strong style="color: var(--primary);">${formatCurrency(m.cost || 0)}</strong></td>
          <td style="font-size: 0.8125rem;">${m.technician || 'In-House'}</td>
          <td>${originBadge}</td>
          <td style="text-align: right; white-space: nowrap;">
            ${completeBtn}
            <button type="button" class="btn btn-secondary btn-sm btn-edit-maint" data-id="${m.id}" title="Edit" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-pen"></i></button>
            <button type="button" class="btn btn-danger btn-sm btn-delete-maint" data-id="${m.id}" data-name="${encodeURIComponent(m.equipmentName)}" title="Delete" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `;
    }).join('');

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--danger); padding: 1.5rem;">Error loading maintenance records: ${err.message}</td></tr>`;
  }
};

// Event delegation for Maintenance table action buttons
document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('maintenanceTableBody');
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const compBtn = e.target.closest('.btn-complete-maint');
      if (compBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = compBtn.getAttribute('data-id');
        const name = decodeURIComponent(compBtn.getAttribute('data-name') || 'Equipment');
        window.markServiceCompleted(id, name);
        return;
      }

      const editBtn = e.target.closest('.btn-edit-maint');
      if (editBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = editBtn.getAttribute('data-id');
        window.editMaintenanceModal(id);
        return;
      }

      const delBtn = e.target.closest('.btn-delete-maint');
      if (delBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = delBtn.getAttribute('data-id');
        const name = decodeURIComponent(delBtn.getAttribute('data-name') || 'Equipment');
        window.deleteMaintenance(id, name);
        return;
      }
    });
  }
});

// Filter Buttons
document.querySelectorAll('.maint-filter-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.maint-filter-btn').forEach(b => b.classList.remove('active'));
    e.currentTarget.classList.add('active');
    activeMaintStatusFilter = e.currentTarget.getAttribute('data-status');
    window.loadMaintenance();
  });
});

document.getElementById('maintSearchInput')?.addEventListener('keyup', (e) => {
  if (e.key === 'Enter') window.loadMaintenance();
});

// Add Machinery Modal
document.getElementById('btnOpenAddMaintenanceModal')?.addEventListener('click', () => {
  document.getElementById('formMaintenance').reset();
  document.getElementById('maintEditId').value = '';
  document.getElementById('maintModalTitle').innerHTML = '<i class="fa-solid fa-screwdriver-wrench" style="color: var(--primary);"></i> Add Equipment Service Log';
  document.getElementById('maintDate').value = new Date().toISOString().split('T')[0];
  openModal('modalMaintenance');
});

// Edit Machinery Modal
window.editMaintenanceModal = async function (id) {
  try {
    const data = await apiFetch('/api/maintenance');
    const item = (data.items || []).find(m => m.id === id);
    if (!item) return;

    document.getElementById('maintEditId').value = item.id;
    document.getElementById('maintModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: var(--primary);"></i> Edit Service: ${item.equipmentName}`;
    document.getElementById('maintEquipName').value = item.equipmentName || '';
    document.getElementById('maintAssetCode').value = item.assetCode || '';
    document.getElementById('maintServiceType').value = item.serviceType || '';
    document.getElementById('maintDate').value = item.scheduledDate || '';
    document.getElementById('maintStatus').value = item.status || 'Scheduled';
    document.getElementById('maintCost').value = item.cost || 0;
    document.getElementById('maintTech').value = item.technician || '';
    document.getElementById('maintNotes').value = item.notes || '';

    openModal('modalMaintenance');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
};

// Form Save (Add or Update)
document.getElementById('formMaintenance')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('maintEditId').value;
  const isEdit = Boolean(id);

  const payload = {
    equipmentName: document.getElementById('maintEquipName').value.trim(),
    assetCode: document.getElementById('maintAssetCode').value.trim(),
    serviceType: document.getElementById('maintServiceType').value.trim(),
    scheduledDate: document.getElementById('maintDate').value,
    status: document.getElementById('maintStatus').value,
    cost: document.getElementById('maintCost').value,
    technician: document.getElementById('maintTech').value.trim(),
    notes: document.getElementById('maintNotes').value.trim()
  };

  try {
    const endpoint = isEdit ? `/api/maintenance/${id}` : '/api/maintenance';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await apiFetch(endpoint, {
      method,
      body: JSON.stringify(payload)
    });

    showToast(res.message, 'success');
    closeModal('modalMaintenance');
    window.loadMaintenance();
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
});

// Mark Service Completed
window.markServiceCompleted = async function (id, equipmentName) {
  try {
    const res = await apiFetch(`/api/maintenance/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Completed' })
    });
    showToast(`Service for ${equipmentName} marked Completed!`, 'success');
    window.loadMaintenance();
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
};

// Delete Service Record
window.deleteMaintenance = async function (id, equipmentName) {
  if (!confirm(`Are you sure you want to remove maintenance record for "${equipmentName}"?`)) return;

  try {
    const res = await apiFetch(`/api/maintenance/${id}`, { method: 'DELETE' });
    showToast(res.message, 'success');
    window.loadMaintenance();
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Error deleting: ${err.message}`, 'error');
  }
};

// Google Sheet Sync Trigger
document.getElementById('btnSyncGoogleSheet')?.addEventListener('click', async () => {
  const btn = document.getElementById('btnSyncGoogleSheet');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Syncing with Google Sheet...';

  try {
    const res = await apiFetch('/api/maintenance/sync-google-sheet', { method: 'POST', body: JSON.stringify({}) });
    showToast(res.message, 'success');
    window.loadMaintenance();
    if (window.loadDashboardOverview) window.loadDashboardOverview();
  } catch (err) {
    showToast(`Google Sheet Sync Error: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Sync with Google Sheet';
  }
});

// Google Sheet Configuration Modal
document.getElementById('btnOpenSheetUrlModal')?.addEventListener('click', () => {
  openModal('modalSheetUrl');
});

document.getElementById('btnSaveSheetUrl')?.addEventListener('click', async () => {
  const sheetUrl = document.getElementById('gsConfigUrl').value.trim();

  try {
    await apiFetch('/api/maintenance/google-sheet-config', {
      method: 'PUT',
      body: JSON.stringify({ sheetUrl })
    });

    showToast('Google Sheet URL saved. Initiating sync...', 'info');
    closeModal('modalSheetUrl');

    // Trigger sync immediately
    const res = await apiFetch('/api/maintenance/sync-google-sheet', {
      method: 'POST',
      body: JSON.stringify({ sheetUrl })
    });

    showToast(res.message, 'success');
    window.loadMaintenance();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
});

// Export CSV for Google Sheet template
document.getElementById('btnExportServiceCsv')?.addEventListener('click', () => {
  window.open('/api/maintenance/export-csv', '_blank');
});
