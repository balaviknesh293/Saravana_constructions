/**
 * ConstructSafe Pro - Core App & Utility Framework
 */

// Global State
window.AppState = {
  user: null,
  project: null,
  activeTab: 'tab-overview',
  categories: [],
  token: null
};

// Global API Request Helper
async function apiFetch(endpoint, options = {}) {
  const defaultHeaders = {};
  if (!(options.body instanceof FormData)) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const token = localStorage.getItem('csm_token');
  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...(options.headers || {})
    },
    credentials: 'include' // include HttpOnly cookies
  };

  try {
    const res = await fetch(endpoint, config);

    // If Unauthorized, trigger re-login (skip noisy toast during silent initial auth check)
    if (res.status === 401 && !endpoint.includes('/api/auth/login')) {
      if (!options.silentAuth) {
        showToast('Session expired or logged out on another device. Please log in again.', 'warning');
      }
      window.handleUnauthenticated();
      throw new Error('UNAUTHORIZED');
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Request failed with status ${res.status}`);
      }
      return data;
    } else {
      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
      }
      return res; // Blob or text for exports
    }
  } catch (err) {
    if (err.message !== 'UNAUTHORIZED') {
      console.error(`API Error on ${endpoint}:`, err);
    }
    throw err;
  }
}

// Toast Notification System
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-triangle-exclamation';
  if (type === 'warning') icon = 'fa-circle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon}" style="font-size: 1.125rem; margin-top: 2px;"></i>
    <div style="flex: 1; font-size: 0.875rem;">${message}</div>
    <button type="button" class="toast-close-btn" aria-label="Dismiss notification" style="background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 1rem;">&times;</button>
  `;

  toast.querySelector('.toast-close-btn')?.addEventListener('click', () => toast.remove());

  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }
  }, duration);
}

// Modal Helpers
let lastFocusedElement = null;

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  lastFocusedElement = document.activeElement;
  el.classList.add('show');
  const firstFocusable = el.querySelector('input:not([type="hidden"]), select, textarea, button:not(.modal-close)');
  if (firstFocusable) {
    setTimeout(() => firstFocusable.focus(), 50);
  }
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.remove('show');
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
    lastFocusedElement = null;
  }
}

// Currency Formatter (Indian Rupee ₹)
function formatCurrency(num) {
  const n = Number(num || 0);
  return '₹ ' + n.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

// Global UI Error Tracker (Quality Assurance)
window.onerror = function (message, source, lineno, colno, error) {
  const errPayload = {
    message: String(message),
    source: String(source || window.location.href),
    lineno: lineno || 0,
    colno: colno || 0,
    stack: error ? error.stack : null,
    userAgent: navigator.userAgent
  };

  // Report quietly to server
  try {
    fetch('/api/logs/ui-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(errPayload)
    }).catch(() => {});
  } catch (e) {}

  // Update UI logs console if loaded
  if (window.appendUILog) {
    window.appendUILog(errPayload.message, 'ERROR');
  }
};

window.onunhandledrejection = function (event) {
  const reason = event.reason ? (event.reason.message || String(event.reason)) : 'Unhandled Promise Rejection';
  window.onerror(reason, 'Promise', 0, 0, event.reason);
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  // Setup Modal close listeners
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = e.currentTarget.getAttribute('data-close');
      closeModal(modalId);
    });
  });

  // Close modals on clicking backdrop
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
      }
    });
  });

  // Close open modal or mobile sidebar with Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const openModals = document.querySelectorAll('.modal-backdrop.show');
      if (openModals.length > 0) {
        closeModal(openModals[openModals.length - 1].id);
        return;
      }
      const sidebarEl = document.getElementById('appSidebar');
      const backdropEl = document.getElementById('sidebarBackdrop');
      if (sidebarEl?.classList.contains('open')) {
        sidebarEl.classList.remove('open');
        backdropEl?.classList.remove('show');
      }
    }
  });

  // Setup Tab Navigation
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetTab = e.currentTarget.getAttribute('data-tab');
      switchTab(targetTab);
    });
  });

  // Mobile Sidebar Toggle
  const btnToggle = document.getElementById('btnToggleSidebarMobile');
  const btnClose = document.getElementById('btnCloseSidebarMobile');
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  const closeSidebar = () => {
    sidebar?.classList.remove('open');
    backdrop?.classList.remove('show');
  };

  btnToggle?.addEventListener('click', () => {
    sidebar?.classList.add('open');
    backdrop?.classList.add('show');
  });

  btnClose?.addEventListener('click', closeSidebar);
  backdrop?.addEventListener('click', closeSidebar);

  document.querySelectorAll('.sidebar-nav .nav-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.innerWidth <= 900) closeSidebar();
    });
  });

  // Sidebar Shortcut Actions
  document.getElementById('sidebarBtnLogExpense')?.addEventListener('click', () => {
    if (window.innerWidth <= 900) closeSidebar();
    document.getElementById('btnOpenExpenseModal')?.click();
  });

  document.getElementById('sidebarBtnSyncGS')?.addEventListener('click', () => {
    if (window.innerWidth <= 900) closeSidebar();
    switchTab('tab-maintenance');
    setTimeout(() => {
      document.getElementById('btnSyncGoogleSheet')?.click();
    }, 200);
  });

  // Live Header Clock
  function updateClock() {
    const el = document.getElementById('headerClock');
    if (el) {
      const now = new Date();
      el.textContent = now.toLocaleTimeString('en-US', { hour12: false });
    }
  }
  setInterval(updateClock, 1000);
  updateClock();

  // Check user session
  window.checkAuthStatus();
});

// Tab Switcher
function switchTab(tabId) {
  window.AppState.activeTab = tabId;

  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    const isActive = btn.getAttribute('data-tab') === tabId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  document.querySelectorAll('.dashboard-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === tabId);
  });

  // Trigger tab-specific refresh
  if (tabId === 'tab-overview' && window.loadDashboardOverview) {
    window.loadDashboardOverview();
  } else if (tabId === 'tab-purchases' && window.loadPurchases) {
    window.loadPurchases();
  } else if (tabId === 'tab-categories' && window.loadCategories) {
    window.loadCategories();
  } else if (tabId === 'tab-export' && window.loadExportAnalytics) {
    window.loadExportAnalytics();
  } else if (tabId === 'tab-maintenance' && window.loadMaintenance) {
    window.loadMaintenance();
  }
}
