/**
 * ConstructSafe Pro - Dashboard 1: Overview & Reports
 */

let dailyChartInstance = null;
let categoryChartInstance = null;

window.loadDashboardOverview = async function () {
  try {
    const siteParam = window.AppState.activeSiteId ? `?siteId=${encodeURIComponent(window.AppState.activeSiteId)}` : '';
    const data = await apiFetch(`/api/overview${siteParam}`);
    if (!data || !data.success) return;

    const { financials, progress, alerts, recentPurchases } = data;

    // 1. Financial KPI Cards
    document.getElementById('kpiTodayTotal').textContent = formatCurrency(financials.today.total);
    document.getElementById('kpiTodayCount').textContent = `${financials.today.count} transactions today`;
    document.getElementById('kpiTodayGPay').textContent = formatCurrency(financials.today.gpay);
    document.getElementById('kpiTodayCash').textContent = formatCurrency(financials.today.cash);

    document.getElementById('kpiMonthTotal').textContent = formatCurrency(financials.month.total);
    document.getElementById('kpiMonthBudget').textContent = formatCurrency(financials.month.budgetCap);
    document.getElementById('kpiMonthBudgetPercent').textContent = `${financials.month.budgetPercent}% of budget`;
    document.getElementById('kpiMonthBudgetPercent').style.color = financials.month.budgetPercent > 90 ? 'var(--danger)' : 'var(--text-muted)';

    const elGPay = document.getElementById('kpiMonthGPay');
    if (elGPay) elGPay.textContent = formatCurrency(financials.month.gpay || 0);

    const elCash = document.getElementById('kpiMonthCash');
    if (elCash) elCash.textContent = formatCurrency(financials.month.cash || 0);

    // 2. Weather & Shift
    if (progress && progress.siteWeather) {
      const weatherEl = document.getElementById('siteWeatherInfo');
      if (weatherEl) {
        weatherEl.innerHTML = `
          <strong>${progress.siteWeather.condition}</strong> (${progress.siteWeather.temperature})<br>
          <span style="font-size: 0.75rem;">Wind: ${progress.siteWeather.wind} &bull; ${progress.siteWeather.shiftStatus}</span>
        `;
      }
    }

    // 3. Urgent Machinery Alerts
    const urgentEl = document.getElementById('urgentMaintenanceList');
    if (urgentEl) {
      if (alerts && alerts.urgentItems && alerts.urgentItems.length > 0) {
        urgentEl.innerHTML = alerts.urgentItems.map(m => `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.5rem; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 4px; margin-bottom: 0.35rem; font-size: 0.8125rem;">
            <div>
              <strong>${m.equipmentName}</strong>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${m.serviceType}</div>
            </div>
            <span class="badge badge-overdue">${m.status}</span>
          </div>
        `).join('');
      } else {
        urgentEl.innerHTML = '<div style="font-size: 0.8125rem; color: var(--success);"><i class="fa-solid fa-check-circle"></i> All machinery serviced and fully operational.</div>';
      }
    }

    // 4. Recent Purchases Feed Table
    const recentTbody = document.getElementById('recentPurchasesTableBody');
    if (recentTbody) {
      if (recentPurchases && recentPurchases.length > 0) {
        recentTbody.innerHTML = recentPurchases.map(p => {
          const methodBadge = p.paymentMethod === 'GPay'
            ? '<span class="badge badge-gpay"><i class="fa-solid fa-mobile-screen"></i> GPay</span>'
            : '<span class="badge badge-cash"><i class="fa-solid fa-money-bill-wave"></i> Cash</span>';

          const catBadge = `<span class="badge" style="background: var(--bg-card); border: 1px solid var(--border-color); color: var(--text-main);"><i class="fa-solid ${p.categoryIcon || 'fa-tag'}" style="color: ${p.categoryColor || '#0284c7'};"></i> ${p.categoryName}</span>`;

          return `
            <tr>
              <td style="font-size: 0.8125rem; white-space: nowrap;"><strong>${p.date}</strong></td>
              <td><strong style="color: var(--text-main);">${p.vendor}</strong></td>
              <td>${catBadge}</td>
              <td>${methodBadge}</td>
              <td><strong style="color: var(--primary); font-size: 0.9375rem;">${formatCurrency(p.amount)}</strong></td>
            </tr>
          `;
        }).join('');
      } else {
        recentTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No purchases logged yet.</td></tr>';
      }
    }

    // 5. Visual Charts
    renderDailyTrendChart(financials.last7DaysTrend);
    renderCategoryDistributionChart(financials.categoryStats);

  } catch (err) {
    console.error('Failed to load overview:', err);
  }
};

// Chart 1: Daily Trend
function renderDailyTrendChart(trendData = []) {
  const canvas = document.getElementById('dailyTrendChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const labels = trendData.map(d => d.label);
  const amounts = trendData.map(d => d.amount);

  if (dailyChartInstance) {
    dailyChartInstance.destroy();
  }

  dailyChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Daily Purchases (₹)',
        data: amounts,
        backgroundColor: 'rgba(37, 99, 235, 0.85)',
        borderColor: '#2563eb',
        borderWidth: 1.5,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `Spent: ₹ ${Number(ctx.raw).toLocaleString('en-IN')}`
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

// Chart 2: Category Distribution
function renderCategoryDistributionChart(catStats = []) {
  const canvas = document.getElementById('categoryDistributionChart');
  if (!canvas || typeof Chart === 'undefined') return;

  const topCats = (catStats || []).filter(c => c.spent > 0).slice(0, 6);
  if (topCats.length === 0) return;

  const labels = topCats.map(c => c.name);
  const data = topCats.map(c => c.spent);
  const colors = topCats.map(c => c.color || '#3b82f6');

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  categoryChartInstance = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#334155',
            font: { size: 10 },
            boxWidth: 12
          }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ₹ ${Number(ctx.raw).toLocaleString('en-IN')}`
          }
        }
      },
      cutout: '65%'
    }
  });
}
