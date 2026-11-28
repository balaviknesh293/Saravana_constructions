/**
 * ConstructSafe Pro - Dashboard 4: Export & Analytics
 */

let analyticsChartInstance = null;

window.loadExportAnalytics = async function () {
  // Set default dates if empty
  const startInput = document.getElementById('exportStartDate');
  const endInput = document.getElementById('exportEndDate');

  if (!startInput.value || !endInput.value) {
    setDatePreset('month');
    return;
  }

  const startDate = startInput.value;
  const endDate = endInput.value;
  const siteParam = (window.AppState.activeSiteId && window.AppState.activeSiteId !== 'all') ? `&siteId=${encodeURIComponent(window.AppState.activeSiteId)}` : '';

  try {
    const data = await apiFetch(`/api/export/analytics?startDate=${startDate}&endDate=${endDate}${siteParam}`);
    if (!data || !data.success) return;

    const { summary, dailyTrend, topVendors } = data;

    // Summary KPIs
    document.getElementById('analyticsTotalSpend').textContent = formatCurrency(summary.totalAmount);
    document.getElementById('analyticsTxnCount').textContent = `${summary.totalCount} Purchases`;
    document.getElementById('analyticsAvgDaily').textContent = `Avg: ${formatCurrency(summary.avgDailySpend)} / day`;

    document.getElementById('analyticsGPayTotal').textContent = formatCurrency(summary.gpayTotal);
    const gpayRatio = summary.totalAmount > 0 ? Math.round((summary.gpayTotal / summary.totalAmount) * 100) : 0;
    document.getElementById('analyticsGPayRatio').textContent = `${gpayRatio}% of period total`;

    document.getElementById('analyticsCashTotal').textContent = formatCurrency(summary.cashTotal);
    const cashRatio = summary.totalAmount > 0 ? Math.round((summary.cashTotal / summary.totalAmount) * 100) : 0;
    document.getElementById('analyticsCashRatio').textContent = `${cashRatio}% of period total`;

    // Render Timeline Chart
    renderAnalyticsTimelineChart(dailyTrend);

    // Render Top Vendors List
    const vendorContainer = document.getElementById('topVendorsList');
    if (vendorContainer) {
      if (topVendors && topVendors.length > 0) {
        vendorContainer.innerHTML = topVendors.map((v, i) => {
          const ratio = summary.totalAmount > 0 ? Math.round((v.amount / summary.totalAmount) * 100) : 0;
          return `
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.8125rem; margin-bottom: 0.25rem;">
                <span><strong>#${i + 1} ${v.vendor}</strong></span>
                <span style="font-weight: 700; color: var(--primary);">${formatCurrency(v.amount)} (${ratio}%)</span>
              </div>
              <div class="progress-bar-bg" style="height: 6px;">
                <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--secondary);"></div>
              </div>
            </div>
          `;
        }).join('');
      } else {
        vendorContainer.innerHTML = '<div style="color: var(--text-muted); font-size: 0.8125rem;">No vendor data in selected date range.</div>';
      }
    }

  } catch (err) {
    console.error('Failed to load analytics:', err);
  }
};

function renderAnalyticsTimelineChart(dailyTrend = []) {
  const canvas = document.getElementById('analyticsTimelineChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const labels = dailyTrend.map(d => d.date);
  const data = dailyTrend.map(d => d.amount);

  if (analyticsChartInstance) {
    analyticsChartInstance.destroy();
  }

  analyticsChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Daily Expenditure (₹)',
        data,
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.12)',
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointBackgroundColor: '#0284c7'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `Amount: ₹ ${Number(ctx.raw).toLocaleString('en-IN')}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(15, 23, 42, 0.06)' },
          ticks: { color: '#475569', font: { size: 10 } }
        },
        y: {
          grid: { color: 'rgba(15, 23, 42, 0.06)' },
          ticks: {
            color: '#475569',
            font: { size: 10 },
            callback: (val) => '₹ ' + (val >= 1000 ? (val / 1000) + 'k' : val)
          }
        }
      }
    }
  });
}

// Preset Handlers
function setDatePreset(preset) {
  const now = new Date();
  let start = new Date();
  let end = new Date();

  if (preset === 'today') {
    // start & end are today
  } else if (preset === 'week') {
    // Current week (Monday to Sunday)
    const day = now.getDay() || 7;
    start.setDate(now.getDate() - day + 1);
  } else if (preset === 'month') {
    // First day of current month to today
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (preset === 'last30') {
    start.setDate(now.getDate() - 30);
  } else if (preset === 'all') {
    start = new Date(2025, 0, 1);
  }

  document.getElementById('exportStartDate').value = start.toISOString().split('T')[0];
  document.getElementById('exportEndDate').value = end.toISOString().split('T')[0];

  document.querySelectorAll('.date-preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-preset') === preset);
  });

  window.loadExportAnalytics();
}

document.querySelectorAll('.date-preset-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const preset = e.currentTarget.getAttribute('data-preset');
    setDatePreset(preset);
  });
});

document.getElementById('btnRefreshAnalytics')?.addEventListener('click', () => {
  document.querySelectorAll('.date-preset-btn').forEach(b => b.classList.remove('active'));
  window.loadExportAnalytics();
});

// Binary Report Export Triggers
async function triggerFileDownload(url, defaultFilename) {
  try {
    showToast('Generating official report...', 'info');
    const token = localStorage.getItem('csm_token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(url, { headers, credentials: 'include' });
    if (!res.ok) {
      throw new Error(`Export failed with HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;

    // Get filename from header if present
    const disposition = res.headers.get('content-disposition');
    let filename = defaultFilename;
    if (disposition && disposition.indexOf('filename=') !== -1) {
      const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
      if (matches != null && matches[1]) {
        filename = matches[1].replace(/['"]/g, '');
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);

    showToast(`Successfully downloaded "${filename}"`, 'success');
  } catch (err) {
    showToast(`Export error: ${err.message}`, 'error');
  }
}

document.getElementById('btnExportExcel')?.addEventListener('click', () => {
  const start = document.getElementById('exportStartDate').value;
  const end = document.getElementById('exportEndDate').value;
  const siteId = window.AppState.activeSiteId || '';
  triggerFileDownload(`/api/export/excel?startDate=${start}&endDate=${end}&siteId=${encodeURIComponent(siteId)}`, `Construction_Expenses_${start}_to_${end}.xlsx`);
});

document.getElementById('btnExportWord')?.addEventListener('click', () => {
  const start = document.getElementById('exportStartDate').value;
  const end = document.getElementById('exportEndDate').value;
  const siteId = window.AppState.activeSiteId || '';
  triggerFileDownload(`/api/export/word?startDate=${start}&endDate=${end}&siteId=${encodeURIComponent(siteId)}`, `Construction_Expenses_${start}_to_${end}.docx`);
});

document.getElementById('btnExportPdf')?.addEventListener('click', () => {
  const start = document.getElementById('exportStartDate').value;
  const end = document.getElementById('exportEndDate').value;
  const siteId = window.AppState.activeSiteId || '';
  triggerFileDownload(`/api/export/pdf?startDate=${start}&endDate=${end}&siteId=${encodeURIComponent(siteId)}`, `Construction_Expenses_${start}_to_${end}.pdf`);
});
