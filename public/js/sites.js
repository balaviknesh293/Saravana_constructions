/**
 * Saravana Construction Management - Construction Sites Management
 */

window.AppState.sites = [];
window.AppState.activeSiteId = localStorage.getItem('csm_active_site') || 'site-1';

// Load all construction sites and populate UI components
window.loadSites = async function () {
  try {
    const data = await apiFetch('/api/sites');
    if (!data || !data.success) return;

    window.AppState.sites = data.sites || [];

    // Ensure active site is valid
    if (window.AppState.activeSiteId !== 'all') {
      const exists = window.AppState.sites.some(s => s.id === window.AppState.activeSiteId);
      if (!exists && window.AppState.sites.length > 0) {
        window.AppState.activeSiteId = window.AppState.sites[0].id;
        localStorage.setItem('csm_active_site', window.AppState.activeSiteId);
      }
    }

    renderSiteDropdowns();
    updateTopbarSiteInfo();
    renderSiteModalList();

    // Update sidebar site count badge
    const badge = document.getElementById('sidebarSitesCountBadge');
    if (badge) {
      badge.textContent = window.AppState.sites.length;
    }
  } catch (err) {
    console.error('Failed to load construction sites:', err);
  }
};

// Populate the topbar site switcher & modals dropdowns
function renderSiteDropdowns() {
  const topSelect = document.getElementById('activeSiteSelect');
  const expenseSiteSelect = document.getElementById('purSiteId');
  const purchaseFilterSelect = document.getElementById('purchaseSiteFilter');

  const sites = window.AppState.sites;

  // 1. Topbar Active Site Switcher
  if (topSelect) {
    topSelect.innerHTML = `
      ${sites.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
      <option value="all">-- All Construction Sites (Consolidated View) --</option>
    `;
    topSelect.value = window.AppState.activeSiteId;
  }

  // 2. Expense Log Modal Site Selector
  if (expenseSiteSelect) {
    expenseSiteSelect.innerHTML = sites.map(s => `
      <option value="${s.id}">${s.name} (${s.code || 'SITE'})</option>
    `).join('');

    const defaultPick = (window.AppState.activeSiteId && window.AppState.activeSiteId !== 'all')
      ? window.AppState.activeSiteId
      : (sites[0] ? sites[0].id : '');
    if (defaultPick) expenseSiteSelect.value = defaultPick;
  }

  // 3. Purchases Dashboard Filter Selector
  if (purchaseFilterSelect) {
    const currentVal = purchaseFilterSelect.value;
    purchaseFilterSelect.innerHTML = `
      <option value="">All Sites</option>
      ${sites.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
    `;
    if (currentVal) purchaseFilterSelect.value = currentVal;
  }
}

// Update the topbar project address, code and manager
function updateTopbarSiteInfo() {
  const addressEl = document.getElementById('topSiteAddress');
  const codeEl = document.getElementById('topSiteCode');
  const managerBadge = document.getElementById('topSiteManagerBadge');

  if (window.AppState.activeSiteId === 'all') {
    if (addressEl) addressEl.textContent = 'All Registered Active Site Locations';
    if (codeEl) codeEl.textContent = 'Project Code: ALL-SITES-CONSOLIDATED';
    if (managerBadge) {
      managerBadge.innerHTML = '<i class="fa-solid fa-layer-group"></i> Consolidated';
      managerBadge.style.display = 'inline-flex';
    }
    return;
  }

  const currentSite = window.AppState.sites.find(s => s.id === window.AppState.activeSiteId) || window.AppState.sites[0];
  if (!currentSite) return;

  if (addressEl) {
    addressEl.textContent = currentSite.address;
  }
  if (codeEl) {
    codeEl.textContent = `Project Code: ${currentSite.code || 'SRV-SITE'}`;
  }
  if (managerBadge) {
    if (currentSite.manager) {
      managerBadge.innerHTML = `<i class="fa-solid fa-user-tie"></i> ${currentSite.manager}`;
      managerBadge.style.display = 'inline-flex';
    } else {
      managerBadge.style.display = 'none';
    }
  }
}

// Render existing sites list inside the Site Management Modal
function renderSiteModalList() {
  const container = document.getElementById('siteModalList');
  if (!container) return;

  const sites = window.AppState.sites;
  if (sites.length === 0) {
    container.innerHTML = '<div style="font-size: 0.8125rem; color: var(--text-muted);">No sites found.</div>';
    return;
  }

  container.innerHTML = sites.map(s => {
    const isActive = s.id === window.AppState.activeSiteId;
    const spentStr = s.stats ? formatCurrency(s.stats.totalSpent) : '';
    const purchasesCount = s.stats ? `${s.stats.totalPurchases} purchases` : '';

    return `
      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0.75rem; background: ${isActive ? 'rgba(245, 158, 11, 0.12)' : 'var(--bg-input)'}; border: 1px solid ${isActive ? 'var(--primary)' : 'var(--border-color)'}; border-radius: var(--radius-sm); font-size: 0.8125rem;">
        <div style="min-width: 0; flex: 1;">
          <div style="font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 0.5rem;">
            <span>${s.name}</span>
            ${isActive ? '<span class="badge badge-cash" style="font-size: 0.65rem;">Active</span>' : ''}
          </div>
          <div style="font-size: 0.75rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            <i class="fa-solid fa-location-dot" style="color: var(--primary); font-size: 0.7rem;"></i> ${s.address}
          </div>
          <div style="font-size: 0.7rem; color: var(--text-dim); margin-top: 2px;">
            ${s.code || ''} &bull; ${purchasesCount} &bull; Spent: ${spentStr}
          </div>
        </div>
        <div style="display: flex; gap: 0.35rem; margin-left: 0.75rem;">
          <button type="button" class="btn btn-secondary btn-sm btn-edit-site-row" data-site-id="${s.id}" title="Edit this Site" style="padding: 0.2rem 0.45rem;">
            <i class="fa-solid fa-pen"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// Open modal to add a new site
window.openAddSiteModal = function () {
  const form = document.getElementById('formSite');
  if (form) form.reset();

  document.getElementById('siteEditId').value = '';
  document.getElementById('siteModalTitle').innerHTML = '<i class="fa-solid fa-building-circle-check" style="color: var(--primary);"></i> Add New Construction Site';

  const deleteBtn = document.getElementById('btnDeleteSite');
  if (deleteBtn) deleteBtn.style.display = 'none';

  // Suggest a default code
  const codeInput = document.getElementById('siteCode');
  if (codeInput) {
    codeInput.value = `SRV-SITE-${Date.now().toString().slice(-4)}`;
  }

  const budgetInput = document.getElementById('siteBudgetCap');
  if (budgetInput) {
    budgetInput.value = '1500000';
  }

  renderSiteModalList();
  openModal('modalSite');
};

// Open modal to edit an existing site
window.openEditSiteModal = function (siteIdToEdit = null) {
  const siteId = siteIdToEdit || (window.AppState.activeSiteId !== 'all' ? window.AppState.activeSiteId : (window.AppState.sites[0]?.id));
  const site = window.AppState.sites.find(s => s.id === siteId);
  if (!site) {
    showToast('Please select a specific site to edit.', 'warning');
    return;
  }

  document.getElementById('siteEditId').value = site.id;
  document.getElementById('siteName').value = site.name || '';
  document.getElementById('siteAddress').value = site.address || '';
  document.getElementById('siteCode').value = site.code || '';
  document.getElementById('siteManager').value = site.manager || '';
  document.getElementById('siteBudgetCap').value = site.budgetCap || 1000000;
  document.getElementById('siteStatus').value = site.status || 'Active';
  document.getElementById('siteNotes').value = site.notes || '';

  document.getElementById('siteModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: var(--primary);"></i> Edit Site: ${site.name}`;

  const deleteBtn = document.getElementById('btnDeleteSite');
  if (deleteBtn) {
    deleteBtn.style.display = window.AppState.sites.length > 1 ? 'inline-flex' : 'none';
  }

  renderSiteModalList();
  openModal('modalSite');
};

// Switch active site programmatically or on dropdown change
window.switchActiveSite = function (newSiteId) {
  if (window.AppState.activeSiteId === newSiteId) return;

  window.AppState.activeSiteId = newSiteId;
  localStorage.setItem('csm_active_site', newSiteId);

  // Update topbar select value
  const topSelect = document.getElementById('activeSiteSelect');
  if (topSelect && topSelect.value !== newSiteId) {
    topSelect.value = newSiteId;
  }

  updateTopbarSiteInfo();
  renderSiteModalList();

  const site = window.AppState.sites.find(s => s.id === newSiteId);
  const siteName = site ? site.name : (newSiteId === 'all' ? 'All Construction Sites (Consolidated)' : 'Site');
  showToast(`Active site switched to "${siteName}"`, 'info', 2500);

  // Refresh current active dashboard
  const activeTab = window.AppState.activeTab;
  if (activeTab === 'tab-overview' && window.loadDashboardOverview) {
    window.loadDashboardOverview();
  } else if (activeTab === 'tab-purchases' && window.loadPurchases) {
    window.loadPurchases(1);
  } else if (activeTab === 'tab-export' && window.loadExportAnalytics) {
    window.loadExportAnalytics();
  } else if (activeTab === 'tab-maintenance' && window.loadMaintenance) {
    window.loadMaintenance();
  }
};

// DOM Event Listeners for Site Management
document.addEventListener('DOMContentLoaded', () => {
  // Topbar dropdown change listener
  document.getElementById('activeSiteSelect')?.addEventListener('change', (e) => {
    window.switchActiveSite(e.target.value);
  });

  // Topbar "New Site" button
  document.getElementById('btnOpenAddSiteModal')?.addEventListener('click', () => {
    window.openAddSiteModal();
  });

  // Topbar "Edit Site" button
  document.getElementById('btnOpenEditSiteModal')?.addEventListener('click', () => {
    window.openEditSiteModal();
  });

  // Sidebar shortcut "Manage Sites"
  document.getElementById('sidebarBtnManageSites')?.addEventListener('click', () => {
    window.openAddSiteModal();
  });

  // Event delegation for edit buttons inside modal list
  document.getElementById('siteModalList')?.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.btn-edit-site-row');
    if (editBtn) {
      const siteId = editBtn.getAttribute('data-site-id');
      window.openEditSiteModal(siteId);
    }
  });

  // Save Site Form Submit
  document.getElementById('formSite')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('siteEditId').value;
    const name = document.getElementById('siteName').value.trim();
    const address = document.getElementById('siteAddress').value.trim();
    const code = document.getElementById('siteCode').value.trim();
    const manager = document.getElementById('siteManager').value.trim();
    const budgetCap = document.getElementById('siteBudgetCap').value;
    const status = document.getElementById('siteStatus').value;
    const notes = document.getElementById('siteNotes').value.trim();

    const saveBtn = document.getElementById('btnSaveSite');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

    const payload = {
      name,
      address,
      code,
      manager,
      budgetCap: Number(budgetCap) || 1000000,
      status,
      notes
    };

    try {
      if (editId) {
        // PUT update
        const res = await apiFetch(`/api/sites/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast(res.message || 'Construction site updated successfully.', 'success');
      } else {
        // POST create
        const res = await apiFetch('/api/sites', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast(res.message || 'Construction site registered successfully.', 'success');
        if (res.site && res.site.id) {
          window.AppState.activeSiteId = res.site.id;
          localStorage.setItem('csm_active_site', res.site.id);
        }
      }

      closeModal('modalSite');
      await window.loadSites();

      // Refresh overview
      if (window.loadDashboardOverview) {
        window.loadDashboardOverview();
      }
    } catch (err) {
      showToast(err.message || 'Failed to save construction site.', 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="fa-solid fa-save"></i> Save Site';
    }
  });

  // Delete Site Button
  document.getElementById('btnDeleteSite')?.addEventListener('click', async () => {
    const editId = document.getElementById('siteEditId').value;
    if (!editId) return;

    const site = window.AppState.sites.find(s => s.id === editId);
    const siteName = site ? site.name : 'this site';

    if (!confirm(`Are you sure you want to permanently delete site "${siteName}"?`)) {
      return;
    }

    try {
      const res = await apiFetch(`/api/sites/${editId}`, {
        method: 'DELETE'
      });
      showToast(res.message || 'Site deleted successfully.', 'success');
      closeModal('modalSite');

      // Switch to first remaining site
      const remaining = window.AppState.sites.filter(s => s.id !== editId);
      window.AppState.activeSiteId = remaining[0] ? remaining[0].id : 'all';
      localStorage.setItem('csm_active_site', window.AppState.activeSiteId);

      await window.loadSites();
      if (window.loadDashboardOverview) {
        window.loadDashboardOverview();
      }
    } catch (err) {
      if (err.message && err.message.includes('force=true')) {
        if (confirm(`${err.message}\n\nDo you want to reassign all expenses to another site and proceed with deletion?`)) {
          try {
            const forceRes = await apiFetch(`/api/sites/${editId}?force=true`, { method: 'DELETE' });
            showToast(forceRes.message || 'Site deleted and expenses reassigned.', 'success');
            closeModal('modalSite');
            await window.loadSites();
            if (window.loadDashboardOverview) window.loadDashboardOverview();
          } catch (e2) {
            showToast(e2.message || 'Failed to force delete site.', 'error');
          }
        }
      } else {
        showToast(err.message || 'Failed to delete site.', 'error');
      }
    }
  });
});
