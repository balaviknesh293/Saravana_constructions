/**
 * ConstructSafe Pro - Authentication & Multi-Device Session Management
 */

window.checkAuthStatus = async function () {
  try {
    const hasToken = Boolean(localStorage.getItem('csm_token'));
    const data = await apiFetch('/api/auth/me', { silentAuth: !hasToken });
    if (data && data.success) {
      window.AppState.user = data.user;
      window.AppState.project = data.project;
      window.handleAuthenticated();
    } else {
      window.handleUnauthenticated();
    }
  } catch (err) {
    window.handleUnauthenticated();
  }
};

window.handleAuthenticated = async function () {
  document.getElementById('authView').style.display = 'none';
  document.getElementById('appView').style.display = 'flex';

  if (window.AppState.user) {
    document.getElementById('adminNameDisplay').textContent = window.AppState.user.fullName || window.AppState.user.username;
  }

  // Load sites and populate topbar switcher
  if (window.loadSites) {
    await window.loadSites();
  }

  // Load initial active tab data
  if (window.loadDashboardOverview) {
    window.loadDashboardOverview();
  }
  if (window.loadCategoriesDropdown) {
    window.loadCategoriesDropdown();
  }
  refreshSessionsCount();
};

window.handleUnauthenticated = function () {
  localStorage.removeItem('csm_token');
  window.AppState.user = null;
  document.getElementById('authView').style.display = 'flex';
  document.getElementById('appView').style.display = 'none';
};

// Password Visibility Toggle
document.getElementById('btnToggleLoginPassword')?.addEventListener('click', (e) => {
  const input = document.getElementById('loginPassword');
  const btn = e.currentTarget;
  if (!input) return;
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  btn.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
  btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
  const icon = btn.querySelector('i');
  if (icon) {
    icon.className = isPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
  }
});

// Login Form Submit
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btnSubmit = document.getElementById('btnLoginSubmit');

  btnSubmit.disabled = true;
  btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Login failed.');
    }

    if (data.token) {
      localStorage.setItem('csm_token', data.token);
    }
    window.AppState.user = data.user;

    showToast('Admin authenticated successfully. Welcome!', 'success');
    window.handleAuthenticated();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = '<i class="fa-solid fa-lock"></i> Secure Admin Login';
  }
});

// Logout Button
document.getElementById('btnLogout')?.addEventListener('click', async () => {
  if (!confirm('Are you sure you want to log out from this device?')) return;
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {}
  showToast('Logged out successfully.', 'info');
  window.handleUnauthenticated();
});

// Active Multi-Device Sessions
async function refreshSessionsCount() {
  try {
    const data = await apiFetch('/api/auth/sessions');
    if (data && data.success) {
      const badge = document.getElementById('activeSessionsCountBadge');
      if (badge) badge.textContent = data.totalActive;
    }
  } catch (e) {}
}

document.getElementById('btnOpenSessionsModal')?.addEventListener('click', async () => {
  openModal('modalSessions');
  await renderSessionsList();
});

async function renderSessionsList() {
  const tbody = document.getElementById('sessionsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Fetching active devices...</td></tr>';

  try {
    const data = await apiFetch('/api/auth/sessions');
    const sessions = data.sessions || [];

    const badge = document.getElementById('activeSessionsCountBadge');
    if (badge) badge.textContent = sessions.length;

    if (sessions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No active sessions found.</td></tr>';
      return;
    }

    tbody.innerHTML = sessions.map(s => {
      const createdStr = new Date(s.createdAt).toLocaleString();
      const lastActiveStr = new Date(s.lastActiveAt).toLocaleTimeString();
      const currentBadge = s.isCurrent
        ? '<span class="badge badge-completed"><i class="fa-solid fa-check"></i> This Device</span>'
        : '<span style="color: var(--text-muted);">Remote Device</span>';

      const actionBtn = s.isCurrent
        ? '<button class="btn btn-secondary btn-sm" disabled style="opacity: 0.5;">Current</button>'
        : `<button type="button" class="btn btn-danger btn-sm btn-revoke-session" data-id="${s.id}" data-device="${encodeURIComponent(s.device)}"><i class="fa-solid fa-ban"></i> Disconnect</button>`;

      return `
        <tr>
          <td>
            <div style="font-weight: 600;"><i class="fa-solid fa-laptop"></i> ${s.device}</div>
          </td>
          <td><code style="color: var(--info); font-weight: 600;">${s.ip}</code></td>
          <td style="font-size: 0.8125rem;">${createdStr}</td>
          <td style="font-size: 0.8125rem; color: var(--text-muted);">${lastActiveStr}</td>
          <td>${currentBadge}</td>
          <td style="text-align: right;">${actionBtn}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--danger);">Failed to load sessions: ${err.message}</td></tr>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('sessionsTableBody');
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-revoke-session');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        const device = decodeURIComponent(btn.getAttribute('data-device') || 'Device');
        window.revokeSingleSession(id, device);
      }
    });
  }
});

window.revokeSingleSession = async function (sessionId, deviceName) {
  if (!confirm(`Are you sure you want to terminate the session on "${deviceName}"?`)) return;

  try {
    const res = await apiFetch(`/api/auth/sessions/${sessionId}`, { method: 'DELETE' });
    showToast(res.message, 'success');
    await renderSessionsList();
  } catch (err) {
    showToast(`Error revoking session: ${err.message}`, 'error');
  }
};

document.getElementById('btnRevokeOtherSessions')?.addEventListener('click', async () => {
  if (!confirm('Are you sure you want to disconnect all other devices? Only this current browser will remain logged in.')) return;

  try {
    const res = await apiFetch('/api/auth/sessions/revoke-others', { method: 'POST' });
    showToast(res.message, 'success');
    await renderSessionsList();
  } catch (err) {
    showToast(`Failed: ${err.message}`, 'error');
  }
});

// Admin Password Change
document.getElementById('btnAdminProfile')?.addEventListener('click', () => {
  openModal('modalPassword');
});

document.getElementById('formChangePassword')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const currentPassword = document.getElementById('pwdCurrent').value;
  const newPassword = document.getElementById('pwdNew').value;
  const confirmPassword = document.getElementById('pwdConfirm').value;

  if (newPassword !== confirmPassword) {
    showToast('New passwords do not match.', 'error');
    return;
  }

  try {
    const res = await apiFetch('/api/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword })
    });
    showToast(res.message, 'success');
    closeModal('modalPassword');
    document.getElementById('formChangePassword').reset();
  } catch (err) {
    showToast(err.message, 'error');
  }
});
