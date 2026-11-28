/**
 * ConstructSafe Pro - Quality Assurance: UI Error Logging & System Diagnostics
 */

let activeLogLevelFilter = 'ALL';

window.loadDiagnosticLogs = async function () {
  const container = document.getElementById('logConsoleOutput');
  if (!container) return;

  container.innerHTML = '<div style="color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Fetching audit & error logs...</div>';

  try {
    const data = await apiFetch(`/api/logs?level=${activeLogLevelFilter}&limit=150`);
    if (!data || !data.success) return;

    const { logs, counts } = data;

    // Update badge count
    const errBadge = document.getElementById('logErrorCount');
    if (errBadge) errBadge.textContent = counts.errors;

    if (logs.length === 0) {
      container.innerHTML = '<div style="color: var(--text-muted);">No log records found for the selected filter.</div>';
      return;
    }

    container.innerHTML = logs.map(l => {
      let levelClass = 'log-info';
      if (l.level === 'ERROR') levelClass = 'log-error';
      else if (l.level === 'WARN') levelClass = 'log-warn';

      const detailsStr = l.details && Object.keys(l.details).length ? ` | Details: ${JSON.stringify(l.details)}` : '';

      return `
        <div class="log-row ${levelClass}">
          <span style="color: #64748b;">[${new Date(l.timestamp).toLocaleTimeString()}]</span>
          <strong>[${l.level}]</strong>
          <span style="color: #94a3b8;">[${l.type}]</span>
          <span>${l.message}</span>
          <span style="color: #64748b; font-size: 0.7rem;">${detailsStr}</span>
        </div>
      `;
    }).join('');

    container.scrollTop = 0;
  } catch (err) {
    container.innerHTML = `<div style="color: var(--danger);">Failed to retrieve system logs: ${err.message}</div>`;
  }
};

window.appendUILog = function (msg, level = 'INFO') {
  const container = document.getElementById('logConsoleOutput');
  if (!container) return;

  const row = document.createElement('div');
  row.className = `log-row ${level === 'ERROR' ? 'log-error' : (level === 'WARN' ? 'log-warn' : 'log-info')}`;
  row.innerHTML = `
    <span style="color: #64748b;">[${new Date().toLocaleTimeString()}]</span>
    <strong>[${level}]</strong>
    <span style="color: #94a3b8;">[UI_LIVE]</span>
    <span>${msg}</span>
  `;
  container.prepend(row);
};

// Filter Buttons
document.querySelectorAll('.log-filter-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.log-filter-btn').forEach(b => b.classList.remove('active'));
    e.currentTarget.classList.add('active');
    activeLogLevelFilter = e.currentTarget.getAttribute('data-level');
    window.loadDiagnosticLogs();
  });
});

// Modal Open Listener
document.getElementById('btnOpenLogsModal')?.addEventListener('click', () => {
  openModal('modalLogs');
  window.loadDiagnosticLogs();
});

// Clear Logs
document.getElementById('btnClearLogs')?.addEventListener('click', async () => {
  if (!confirm('Are you sure you want to clear system and UI diagnostic logs?')) return;
  try {
    await apiFetch('/api/logs', { method: 'DELETE' });
    showToast('Logs cleared.', 'info');
    window.loadDiagnosticLogs();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
});

// Export Diagnostic Report
document.getElementById('btnExportLogs')?.addEventListener('click', () => {
  window.open('/api/logs/export', '_blank');
});
