/* =============================================
   NEXUSPANEL — RBAC Dashboard Frontend Logic
   ============================================= */

const API = 'http://localhost:3001/api';

// ─── State ─────────────────────────────────────
let currentUser = null;
let currentToken = null;
let currentPage = 'overview';
let pendingRoleChange = { userId: null, role: null };
let pendingDelete = { type: null, id: null };

// ─── All possible permissions for display ─────
const ALL_PERMISSIONS = [
  'view_dashboard', 'view_analytics', 'edit_content',
  'delete_content', 'manage_users', 'view_reports',
  'export_data', 'system_settings'
];

const PERM_LABELS = {
  view_dashboard: '🏠 View Dashboard',
  view_analytics: '📊 View Analytics',
  edit_content: '✏️ Edit Content',
  delete_content: '🗑 Delete Content',
  manage_users: '👥 Manage Users',
  view_reports: '📋 View Reports',
  export_data: '📤 Export Data',
  system_settings: '⚙️ System Settings'
};

const ROLE_DESCRIPTIONS = {
  admin: 'You have full system access. You can manage users, change roles, access all analytics, and configure system settings.',
  editor: 'You can create and edit content, view analytics and reports, and export data. User management requires Admin access.',
  viewer: 'You have read-only access to the dashboard overview and basic reports. Upgrade to Editor or Admin for more features.'
};

const ACTIVITY_COLORS = {
  user: '#6366f1', export: '#3b82f6', content: '#10b981',
  admin: '#ef4444', revenue: '#f59e0b', delete: '#ef4444'
};

// ─── Init ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const savedToken = localStorage.getItem('nexus_token');
  const savedUser  = localStorage.getItem('nexus_user');

  if (savedToken && savedUser) {
    try {
      currentToken = savedToken;
      currentUser  = JSON.parse(savedUser);
      showDashboard();
      loadPage('overview');
    } catch {
      clearSession();
    }
  }
});

// ─── Auth ──────────────────────────────────────
function switchTab(tab) {
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
}

function fillDemo(email, password) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = password;
  document.getElementById('tab-login').click();
  switchTab('login');
}

function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  input.type = input.type === 'password' ? 'text' : 'password';
}

async function handleLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');
  const btn      = document.getElementById('login-submit-btn');

  setButtonLoading(btn, true);
  errEl.hidden = true;

  try {
    const res  = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Login failed');

    currentToken = data.token;
    currentUser  = data.user;
    localStorage.setItem('nexus_token', currentToken);
    localStorage.setItem('nexus_user', JSON.stringify(currentUser));

    showDashboard();
    loadPage('overview');
    showToast(`Welcome back, ${currentUser.name.split(' ')[0]}! 👋`, 'success');

  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name     = document.getElementById('reg-name').value;
  const email    = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;
  const errEl    = document.getElementById('register-error');
  const btn      = document.getElementById('register-submit-btn');

  setButtonLoading(btn, true);
  errEl.hidden = true;

  try {
    const res  = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Registration failed');

    currentToken = data.token;
    currentUser  = data.user;
    localStorage.setItem('nexus_token', currentToken);
    localStorage.setItem('nexus_user', JSON.stringify(currentUser));

    showDashboard();
    loadPage('overview');
    showToast(`Account created! You're now a Viewer. 🎉`, 'success');

  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  } finally {
    setButtonLoading(btn, false);
  }
}

function handleLogout() {
  clearSession();
  showToast('Signed out successfully.', 'info');
}

function clearSession() {
  currentToken = null;
  currentUser  = null;
  localStorage.removeItem('nexus_token');
  localStorage.removeItem('nexus_user');
  document.getElementById('auth-overlay').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

// ─── Dashboard Layout ─────────────────────────
function showDashboard() {
  document.getElementById('auth-overlay').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');

  // Populate user info
  const role = currentUser.role;
  document.getElementById('sidebar-avatar').textContent = currentUser.avatar;
  document.getElementById('sidebar-user-name').textContent = currentUser.name;
  document.getElementById('topbar-avatar').textContent = currentUser.avatar;
  document.getElementById('welcome-name').textContent = currentUser.name.split(' ')[0];

  // Set role badges
  document.querySelectorAll('#sidebar-role-badge, #topbar-role-badge').forEach(el => {
    el.textContent = role;
    el.className = `role-badge ${role}`;
  });

  // Apply role-based nav visibility
  applyNavPermissions(role);
}

function applyNavPermissions(role) {
  const permissions = currentUser.permissions || [];

  // Analytics nav — requires view_analytics
  const navAnalytics = document.getElementById('nav-analytics');
  if (!permissions.includes('view_analytics')) {
    navAnalytics.classList.add('disabled');
    navAnalytics.title = 'Requires Editor or Admin role';
  } else {
    navAnalytics.classList.remove('disabled');
    navAnalytics.querySelector('.nav-lock')?.remove();
  }

  // Content nav — requires edit_content
  const navContent = document.getElementById('nav-content');
  if (!permissions.includes('edit_content')) {
    navContent.classList.add('disabled');
    navContent.title = 'Requires Editor or Admin role';
  } else {
    navContent.classList.remove('disabled');
    navContent.querySelector('.nav-lock')?.remove();
  }

  // Admin-only sections
  const adminItems = document.querySelectorAll('.admin-only, .admin-only-label');
  adminItems.forEach(el => {
    el.style.display = role === 'admin' ? '' : 'none';
  });
}

// ─── Navigation ───────────────────────────────
function navigateTo(page, linkEl) {
  // Update nav active state
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  if (linkEl) linkEl.classList.add('active');

  // Update breadcrumb
  const titles = {
    overview: 'Overview', analytics: 'Analytics',
    content: 'Content', reports: 'Reports',
    users: 'User Management', settings: 'System Settings'
  };
  document.getElementById('breadcrumb-current').textContent = titles[page] || page;

  closeBanner();
  loadPage(page);
}

function loadPage(page) {
  // Hide all sections
  document.querySelectorAll('.page-section').forEach(el => el.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');
  currentPage = page;

  // Load data for the page
  const loaders = {
    overview: loadOverview,
    analytics: loadAnalytics,
    content: loadContent,
    reports: loadReports,
    users: loadUsers,
    settings: loadSettings
  };

  if (loaders[page]) loaders[page]();
}

// ─── API Helper ───────────────────────────────
async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${currentToken}`,
    ...options.headers
  };

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json();

  if (res.status === 401) {
    showToast('Session expired. Please login again.', 'error');
    setTimeout(clearSession, 2000);
    throw new Error('Unauthorized');
  }

  if (res.status === 403) {
    showPermissionBanner(
      'Access Denied',
      data.message || 'You do not have permission to perform this action.'
    );
    throw new Error('Forbidden');
  }

  if (!res.ok) throw new Error(data.error || 'Request failed');

  return data;
}

// ─── Page Loaders ─────────────────────────────

// OVERVIEW
async function loadOverview() {
  try {
    const data = await apiRequest('/dashboard/overview');
    renderMetrics(data.metrics, data.accessLevel);
    renderActivity(data.recentActivity);
    renderPermissions();
  } catch (err) {
    if (err.message !== 'Forbidden') console.error(err);
  }
}

function renderMetrics(metrics, accessLevel) {
  const grid = document.getElementById('metrics-grid');

  const configs = [
    { key: 'totalUsers',     label: 'Total Users',     icon: '👥', fmt: n => n.toLocaleString(), color: '#6366f1', colorBg: 'rgba(99,102,241,0.1)',  change: '+12%', dir: 'up' },
    { key: 'activeProjects', label: 'Active Projects', icon: '🚀', fmt: n => n,                  color: '#10b981', colorBg: 'rgba(16,185,129,0.1)', change: '+5%',  dir: 'up' },
    { key: 'pageViews',      label: 'Page Views',      icon: '👁',  fmt: n => (n/1000).toFixed(1)+'k', color: '#3b82f6', colorBg: 'rgba(59,130,246,0.1)', change: '+18%', dir: 'up' },
    { key: 'newSignups',     label: 'New Signups',     icon: '✨', fmt: n => n,                   color: '#f59e0b', colorBg: 'rgba(245,158,11,0.1)',  change: '+9%',  dir: 'up' },
    { key: 'revenue',        label: 'MRR ($)',         icon: '💰', fmt: n => '$' + n.toLocaleString(), color: '#10b981', colorBg: 'rgba(16,185,129,0.1)', change: '+23%', dir: 'up', editorPlus: true },
    { key: 'conversion',     label: 'Conversion Rate', icon: '📈', fmt: n => n + '%',             color: '#8b5cf6', colorBg: 'rgba(139,92,246,0.1)', change: '-0.2%', dir: 'down', editorPlus: true },
    { key: 'churnRate',      label: 'Churn Rate',      icon: '📉', fmt: n => n + '%',             color: '#ef4444', colorBg: 'rgba(239,68,68,0.1)',  change: '+0.1%', dir: 'down', editorPlus: true },
    { key: 'mrr',            label: 'ARR ($)',         icon: '🏆', fmt: n => '$' + (n*12).toLocaleString(), color: '#f59e0b', colorBg: 'rgba(245,158,11,0.1)', change: '+23%', dir: 'up', editorPlus: true },
  ];

  grid.innerHTML = '';

  configs.forEach((cfg, i) => {
    const val = metrics[cfg.key];
    const isLocked = cfg.editorPlus && accessLevel === 'limited';

    const card = document.createElement('div');
    card.className = 'metric-card';
    card.style.cssText = `--metric-color: ${cfg.color}; --metric-color-bg: ${cfg.colorBg}; animation-delay: ${i * 0.06}s;`;

    if (isLocked) {
      card.innerHTML = `
        <div class="metric-icon-wrap">🔒</div>
        <div class="metric-label">${cfg.label}</div>
        <div class="metric-value" style="font-size:1rem;color:var(--text-muted)">Editor+ only</div>
        <div class="metric-change" style="color:var(--text-muted);font-size:0.72rem">Upgrade your role to view</div>
      `;
    } else if (val !== undefined) {
      card.innerHTML = `
        <div class="metric-icon-wrap">${cfg.icon}</div>
        <div class="metric-label">${cfg.label}</div>
        <div class="metric-value">${cfg.fmt(val)}</div>
        <div class="metric-change ${cfg.dir}">
          ${cfg.dir === 'up' ? '↑' : '↓'} ${cfg.change} this month
        </div>
      `;
    }

    grid.appendChild(card);
  });
}

function renderActivity(activities) {
  const list = document.getElementById('activity-list');
  list.innerHTML = '';

  activities.forEach(item => {
    const el = document.createElement('div');
    el.className = 'activity-item';
    el.innerHTML = `
      <div class="activity-dot" style="background:${ACTIVITY_COLORS[item.type] || '#6366f1'}"></div>
      <span class="activity-action">${item.action}</span>
      <span class="activity-user">${item.user}</span>
      <span class="activity-time">${item.time}</span>
    `;
    list.appendChild(el);
  });
}

function renderPermissions() {
  const list = document.getElementById('permissions-list');
  const infoBox = document.getElementById('role-info-box');
  const role = currentUser.role;
  const permissions = currentUser.permissions || [];

  list.innerHTML = '';
  ALL_PERMISSIONS.forEach(perm => {
    const has = permissions.includes(perm);
    const tag = document.createElement('span');
    tag.className = `permission-tag ${has ? '' : 'denied'}`;
    tag.textContent = PERM_LABELS[perm] || perm;
    list.appendChild(tag);
  });

  infoBox.className = `role-info-box ${role}-box`;
  infoBox.innerHTML = `<strong style="text-transform:capitalize;color:var(--text-primary)">${role} Role</strong><br>${ROLE_DESCRIPTIONS[role]}`;
}

function refreshOverview() {
  const btn = document.getElementById('refresh-btn');
  btn.style.opacity = '0.5';
  btn.disabled = true;
  loadOverview().then(() => {
    btn.style.opacity = '';
    btn.disabled = false;
    showToast('Dashboard refreshed!', 'info');
  });
}

// ANALYTICS
async function loadAnalytics() {
  try {
    const data = await apiRequest('/dashboard/analytics');
    renderCharts(data.analytics);
  } catch (err) {
    if (err.message === 'Forbidden') {
      showAccessDenied('page-analytics', 'analytics', 'Editor');
    }
  }
}

function renderCharts(analytics) {
  renderBarChart('revenue-chart', analytics.weeklyRevenue, ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], '#6366f1', '$');
  renderBarChart('users-chart', analytics.weeklyUsers,   ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], '#10b981', '');
  renderFunnel(analytics.conversionFunnel);
  renderTopPages(analytics.topPages);
}

function renderBarChart(containerId, data, labels, color, prefix) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const max = Math.max(...data);

  container.innerHTML = '';
  data.forEach((val, i) => {
    const pct = Math.round((val / max) * 100);
    const wrap = document.createElement('div');
    wrap.className = 'chart-bar-wrap';
    wrap.innerHTML = `
      <div class="chart-bar" style="height:${pct}%;background:linear-gradient(0deg,${color}cc,${color});box-shadow:0 0 10px ${color}44" title="${prefix}${val.toLocaleString()}"></div>
      <span class="chart-bar-label">${labels[i]}</span>
    `;
    container.appendChild(wrap);
  });
}

function renderFunnel(funnel) {
  const container = document.getElementById('funnel-container');
  if (!container) return;
  const steps = [
    { label: 'Visits',   value: funnel.visits,   pct: 100,  color: '#6366f1' },
    { label: 'Signups',  value: funnel.signups,  pct: Math.round(funnel.signups/funnel.visits*100),  color: '#8b5cf6' },
    { label: 'Trials',   value: funnel.trials,   pct: Math.round(funnel.trials/funnel.visits*100),   color: '#3b82f6' },
    { label: 'Paid',     value: funnel.paid,     pct: Math.round(funnel.paid/funnel.visits*100),     color: '#10b981' },
  ];

  container.innerHTML = steps.map(s => `
    <div class="funnel-step">
      <span class="funnel-label">${s.label}</span>
      <div class="funnel-bar-bg">
        <div class="funnel-bar" style="width:${s.pct}%;background:linear-gradient(90deg,${s.color},${s.color}aa)">
          ${s.value.toLocaleString()}
        </div>
      </div>
      <span style="font-size:0.75rem;color:var(--text-muted);width:35px">${s.pct}%</span>
    </div>
  `).join('');
}

function renderTopPages(pages) {
  const body = document.getElementById('top-pages-body');
  if (!body) return;
  body.innerHTML = pages.map(p => `
    <tr>
      <td><code style="font-size:0.8rem;color:#818cf8">${p.page}</code></td>
      <td>${p.views.toLocaleString()}</td>
      <td><span class="status-badge ${parseFloat(p.bounce) < 40 ? 'published' : 'review'}">${p.bounce}</span></td>
    </tr>
  `).join('');
}

async function exportData() {
  try {
    // Actually download instead of JSON response
    const token = currentToken;
    const url = `${API}/dashboard/export/download`;
    
    const response = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    
    if (response.status === 403) throw new Error('Forbidden');
    if (!response.ok) throw new Error('Failed to export data');

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = 'dashboard_export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);

    showToast(`✅ Export complete.`, 'success');
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
  }
}

// CONTENT
async function loadContent() {
  try {
    const data = await apiRequest('/dashboard/content');
    renderContentTable(data.content, data.canDelete);
  } catch (err) {
    if (err.message === 'Forbidden') {
      showAccessDenied('page-content', 'edit_content', 'Editor');
    }
  }
}

function renderContentTable(items, canDelete) {
  const body = document.getElementById('content-table-body');
  if (!body) return;

  // Show/hide delete privilege
  document.getElementById('create-content-btn').style.display = '';

  body.innerHTML = items.map(item => `
    <tr>
      <td><strong>${item.title}</strong></td>
      <td><span class="status-badge ${item.status}">${item.status}</span></td>
      <td>${item.author}</td>
      <td>${item.views.toLocaleString()}</td>
      <td style="color:var(--text-muted);font-size:0.8rem">${item.lastEdited}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-sm btn-secondary" onclick="openEditContent(${item.id}, '${item.title.replace(/'/g, "\\'")}', '${item.status}')">Edit</button>
          ${canDelete ? `<button class="btn btn-sm btn-danger" onclick="openDeleteConfirm('content', ${item.id}, '${item.title}')">Delete</button>` : '<span style="font-size:0.75rem;color:var(--text-muted)">Admin only</span>'}
        </div>
      </td>
    </tr>
  `).join('');
}

function openCreateContent() {
  document.getElementById('content-title-input').value = '';
  document.getElementById('create-content-modal').classList.remove('hidden');
}

async function submitCreateContent() {
  const title = document.getElementById('content-title-input').value.trim();
  const status = document.getElementById('content-status-select').value;

  if (!title) { showToast('Title is required', 'error'); return; }

  try {
    await apiRequest('/dashboard/content', {
      method: 'POST',
      body: JSON.stringify({ title, status })
    });
    closeModal('create-content-modal');
    showToast(`Content "${title}" created!`, 'success');
    loadContent();
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
  }
}

function openEditContent(id, currentTitle, currentStatus) {
  document.getElementById('edit-content-id').value = id;
  document.getElementById('edit-content-title').value = currentTitle;
  document.getElementById('edit-content-status').value = currentStatus;
  document.getElementById('edit-content-modal').classList.remove('hidden');
}

async function submitEditContent() {
  const id = document.getElementById('edit-content-id').value;
  const title = document.getElementById('edit-content-title').value.trim();
  const status = document.getElementById('edit-content-status').value;

  if (!title) { showToast('Title is required', 'error'); return; }

  try {
    await apiRequest(`/dashboard/content/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title, status })
    });
    closeModal('edit-content-modal');
    showToast(`Content "${title}" updated!`, 'success');
    loadContent();
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
  }
}

// REPORTS
async function loadReports() {
  try {
    const data = await apiRequest('/dashboard/reports');
    renderReports(data);
  } catch (err) {
    if (err.message === 'Forbidden') {
      showAccessDenied('page-reports', 'view_reports', 'Viewer');
    }
  }
}

function renderReports(data) {
  const container = document.getElementById('reports-content');
  const s = data.summary;

  let html = `
    <div class="report-stat-card" style="text-align:center">
      <div class="report-stat-value" style="color:#6366f1">${(s.totalUsers || 0).toLocaleString()}</div>
      <div class="report-stat-label">Total Users</div>
    </div>
    <div class="report-stat-card" style="text-align:center">
      <div class="report-stat-value" style="color:#10b981">${(s.activeProjects || 0)}</div>
      <div class="report-stat-label">Active Projects</div>
    </div>
  `;

  if (s.revenue) {
    html += `
      <div class="report-stat-card">
        <div class="report-stat-value" style="color:#f59e0b">$${s.revenue.toLocaleString()}</div>
        <div class="report-stat-label">Total Revenue</div>
      </div>
      <div class="report-stat-card">
        <div class="report-stat-value" style="color:#8b5cf6">${s.conversion}%</div>
        <div class="report-stat-label">Conversion Rate</div>
      </div>
    `;
  } else if (data.note) {
    html += `
      <div class="card" style="grid-column:span 2">
        <div style="display:flex;align-items:center;gap:1rem;padding:0.5rem">
          <span style="font-size:2rem">🔒</span>
          <div>
            <p style="font-weight:600;color:var(--text-primary)">Limited Access</p>
            <p style="font-size:0.85rem;color:var(--text-secondary)">${data.note}</p>
          </div>
        </div>
      </div>
    `;
  }

  if (data.canExport) {
    html += `
      <div class="card" style="grid-column:span 2;display:flex;align-items:center;justify-content:space-between">
        <div>
          <p style="font-weight:600">Export Report</p>
          <p style="font-size:0.82rem;color:var(--text-secondary)">Download a full CSV export of this report period</p>
        </div>
        <button class="btn btn-primary" onclick="exportData()">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
          Export CSV
        </button>
      </div>
    `;
  }

  container.innerHTML = html;
}

// USERS (Admin)
async function loadUsers() {
  if (currentUser.role !== 'admin') {
    showAccessDenied('page-users', 'manage_users', 'Admin');
    return;
  }

  try {
    const data = await apiRequest('/users');
    renderUsersTable(data.users);
  } catch (err) {
    if (err.message === 'Forbidden') {
      showAccessDenied('page-users', 'manage_users', 'Admin');
    }
  }
}

function renderUsersTable(users) {
  const body = document.getElementById('users-table-body');
  if (!body) return;

  body.innerHTML = users.map(u => `
    <tr>
      <td>
        <div class="user-cell">
          <div class="user-cell-avatar">${u.avatar}</div>
          <div>
            <div class="user-cell-name">${u.name}</div>
            ${u.id === currentUser.id ? '<span style="font-size:0.7rem;color:var(--accent)">(You)</span>' : ''}
          </div>
        </div>
      </td>
      <td style="color:var(--text-secondary);font-size:0.85rem">${u.email}</td>
      <td><span class="role-badge ${u.role}">${u.role}</span></td>
      <td style="color:var(--text-muted);font-size:0.8rem">${u.lastLogin ? new Date(u.lastLogin).toLocaleString() : 'Never'}</td>
      <td style="color:var(--text-muted);font-size:0.8rem">${new Date(u.createdAt).toLocaleDateString()}</td>
      <td>
        <div class="action-btns">
          ${u.id !== currentUser.id ? `
            <button class="btn btn-sm btn-secondary" onclick="openRoleModal('${u.id}', '${u.name}', '${u.role}', '${u.avatar}')">Change Role</button>
            <button class="btn btn-sm btn-danger" onclick="openDeleteConfirm('user', '${u.id}', '${u.name}')">Delete</button>
          ` : '<span style="font-size:0.75rem;color:var(--text-muted)">Your account</span>'}
        </div>
      </td>
    </tr>
  `).join('');
}

function openCreateUser() {
  document.getElementById('new-user-name').value = '';
  document.getElementById('new-user-email').value = '';
  document.getElementById('new-user-password').value = '';
  document.getElementById('new-user-role').value = 'viewer';
  document.getElementById('create-user-error').hidden = true;
  document.getElementById('create-user-modal').classList.remove('hidden');
}

async function submitCreateUser() {
  const name     = document.getElementById('new-user-name').value.trim();
  const email    = document.getElementById('new-user-email').value.trim();
  const password = document.getElementById('new-user-password').value;
  const role     = document.getElementById('new-user-role').value;
  const errEl    = document.getElementById('create-user-error');

  errEl.hidden = true;

  if (!name || !email || !password) {
    errEl.textContent = 'All fields are required.';
    errEl.hidden = false;
    return;
  }

  try {
    await apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role })
    });
    closeModal('create-user-modal');
    showToast(`User "${name}" created as ${role}!`, 'success');
    loadUsers();
  } catch(err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
}

// SETTINGS (Admin)
async function loadSettings() {
  if (currentUser.role !== 'admin') {
    showAccessDenied('page-settings', 'system_settings', 'Admin');
    return;
  }

  try {
    const data = await apiRequest('/dashboard/settings');
    renderSettings(data.settings);
  } catch (err) {
    if (err.message === 'Forbidden') {
      showAccessDenied('page-settings', 'system_settings', 'Admin');
    }
  }
}

function renderSettings(settings) {
  const container = document.getElementById('settings-content');

  container.innerHTML = `
    <div class="settings-card">
      <div class="settings-card-header">Application</div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Maintenance Mode</div>
          <div class="setting-desc">Temporarily disable access for all non-admin users</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" ${settings.maintenanceMode ? 'checked' : ''} onchange="updateSetting('maintenanceMode', this.checked)">
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Email Notifications</div>
          <div class="setting-desc">Send system emails to users</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" ${settings.emailNotifications ? 'checked' : ''} onchange="updateSetting('emailNotifications', this.checked)">
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Two-Factor Required</div>
          <div class="setting-desc">Enforce 2FA for all users</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" ${settings.twoFactorRequired ? 'checked' : ''} onchange="updateSetting('twoFactorRequired', this.checked)">
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-card-header">Security & Rate Limits</div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Session Timeout</div>
          <div class="setting-desc">Auto-logout after inactivity (minutes)</div>
        </div>
        <span style="font-size:0.9rem;font-weight:600;color:var(--accent)">${settings.sessionTimeout} min</span>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Max Login Attempts</div>
          <div class="setting-desc">Before account lockout</div>
        </div>
        <span style="font-size:0.9rem;font-weight:600;color:var(--accent)">${settings.maxLoginAttempts}</span>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">API Rate Limit</div>
          <div class="setting-desc">Requests per hour per user</div>
        </div>
        <span style="font-size:0.9rem;font-weight:600;color:var(--accent)">${settings.apiRateLimit}</span>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-card-header">System Info</div>
      <div class="setting-row">
        <div class="setting-label">Version</div>
        <span style="font-family:monospace;font-size:0.85rem;color:var(--green)">${settings.version}</span>
      </div>
      <div class="setting-row">
        <div class="setting-label">Environment</div>
        <span class="status-badge published">${settings.environment}</span>
      </div>
      <div class="setting-row">
        <div class="setting-label">JWT Algorithm</div>
        <span style="font-family:monospace;font-size:0.85rem;color:var(--accent)">HS256</span>
      </div>
    </div>

    <div class="settings-card">
      <div class="settings-card-header">Role Permissions Matrix</div>
      <table class="data-table" style="font-size:0.8rem">
        <thead>
          <tr>
            <th>Permission</th>
            <th style="text-align:center">Viewer</th>
            <th style="text-align:center">Editor</th>
            <th style="text-align:center">Admin</th>
          </tr>
        </thead>
        <tbody>
          ${ALL_PERMISSIONS.map(p => `
            <tr>
              <td>${PERM_LABELS[p]}</td>
              <td style="text-align:center">${['view_dashboard','view_reports'].includes(p) ? '✅' : '❌'}</td>
              <td style="text-align:center">${['view_dashboard','view_analytics','edit_content','view_reports','export_data'].includes(p) ? '✅' : '❌'}</td>
              <td style="text-align:center">✅</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function updateSetting(key, value) {
  try {
    await apiRequest('/dashboard/settings', {
      method: 'PATCH',
      body: JSON.stringify({ [key]: value })
    });
    showToast(`Setting "${key}" updated.`, 'success');
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
  }
}

// ─── Role Change Modal ─────────────────────────
function openRoleModal(userId, name, currentRole, avatar) {
  pendingRoleChange = { userId, role: null };

  document.getElementById('modal-user-info').innerHTML = `
    <div class="user-cell-avatar">${avatar}</div>
    <div>
      <div class="user-cell-name">${name}</div>
      <span class="role-badge ${currentRole}">${currentRole}</span>
    </div>
  `;

  document.getElementById('role-select').value = currentRole;
  document.getElementById('role-modal').classList.remove('hidden');
}

async function confirmRoleChange() {
  const newRole = document.getElementById('role-select').value;
  const { userId } = pendingRoleChange;

  try {
    const data = await apiRequest(`/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: newRole })
    });
    closeModal('role-modal');
    showToast(`✅ Role changed to "${newRole}". ${data.notice}`, 'success');
    loadUsers();
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
  }
}

// ─── Delete Confirm ────────────────────────────
function openDeleteConfirm(type, id, name) {
  pendingDelete = { type, id };
  document.getElementById('delete-modal-msg').textContent =
    `Are you sure you want to delete ${type === 'user' ? 'user' : 'content'} "${name}"?`;

  const btn = document.getElementById('confirm-delete-btn');
  btn.onclick = executeDelete;
  document.getElementById('delete-modal').classList.remove('hidden');
}

async function executeDelete() {
  const { type, id } = pendingDelete;

  try {
    if (type === 'content') {
      await apiRequest(`/dashboard/content/${id}`, { method: 'DELETE' });
      showToast('Content deleted.', 'success');
      closeModal('delete-modal');
      loadContent();
    } else if (type === 'user') {
      await apiRequest(`/users/${id}`, { method: 'DELETE' });
      showToast('User deleted.', 'success');
      closeModal('delete-modal');
      loadUsers();
    }
  } catch(err) {
    if (err.message !== 'Forbidden') showToast(err.message, 'error');
    closeModal('delete-modal');
  }
}

// ─── Modal Helpers ─────────────────────────────
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// ─── Permission Banner ─────────────────────────
function showPermissionBanner(title, msg) {
  const banner = document.getElementById('permission-banner');
  document.getElementById('permission-banner-title').textContent = title;
  document.getElementById('permission-banner-msg').textContent = msg;
  banner.classList.remove('hidden');
}

function closeBanner() {
  document.getElementById('permission-banner').classList.add('hidden');
}

function showAccessDenied(pageId, permission, requiredRole) {
  const pageEl = document.getElementById(pageId);
  const header = pageEl.querySelector('.page-header');

  // Remove existing access denied, keep header
  let existing = pageEl.querySelector('.access-denied-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'access-denied-overlay';
  overlay.innerHTML = `
    <div class="access-denied-icon">🔒</div>
    <div class="access-denied-title">Access Denied</div>
    <div class="access-denied-msg">
      This section requires the <strong style="color:var(--accent)">${requiredRole}</strong> role or higher.
      Your current role is <strong>${currentUser.role}</strong>.
      <br><br>
      Contact an Admin to update your permissions.
    </div>
    <div style="margin-top:0.5rem;padding:0.85rem 1.25rem;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.2);border-radius:8px;font-size:0.82rem;color:var(--text-secondary)">
      <strong style="color:#f87171">HTTP 403 Forbidden</strong> — The server denied the request because your role lacks the required permission: <code style="color:#818cf8">${permission}</code>
    </div>
  `;

  pageEl.appendChild(overlay);
}

// ─── Toast ─────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 4000);
}

// ─── Sidebar Toggle ───────────────────────────
function toggleSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebar-overlay');
  const isOpen   = sidebar.classList.contains('open');

  sidebar.classList.toggle('open', !isOpen);
  overlay.classList.toggle('hidden', isOpen);
}

// ─── Utility ───────────────────────────────────
function setButtonLoading(btn, loading) {
  const text   = btn.querySelector('.btn-text');
  const loader = btn.querySelector('.btn-loader');
  btn.disabled = loading;
  if (text)   text.style.display   = loading ? 'none' : '';
  if (loader) loader.hidden = !loading;
}

// Close modals on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => {
      m.classList.add('hidden');
    });
  }
});
