const express = require('express');
const router = express.Router();
const { authenticate, requireRole, requirePermission } = require('../middleware/auth');

// Simulated data for dashboard
const generateMetrics = () => ({
  totalUsers: 1247,
  activeProjects: 38,
  revenue: 94520,
  conversion: 3.8,
  pageViews: 54320,
  newSignups: 182,
  churnRate: 2.1,
  mrr: 8240
});

const recentActivity = [
  { id: 1, action: 'User registered', user: 'john@example.com', time: '2m ago', type: 'user' },
  { id: 2, action: 'Report exported', user: 'sarah@example.com', time: '15m ago', type: 'export' },
  { id: 3, action: 'Content published', user: 'mike@example.com', time: '1h ago', type: 'content' },
  { id: 4, action: 'Role changed', user: 'admin@demo.com', time: '2h ago', type: 'admin' },
  { id: 5, action: 'New subscription', user: 'lisa@example.com', time: '3h ago', type: 'revenue' },
  { id: 6, action: 'Content deleted', user: 'mike@example.com', time: '4h ago', type: 'delete' },
];

const analyticsData = {
  weeklyRevenue: [12000, 15000, 11000, 18000, 14000, 22000, 19000],
  weeklyUsers: [120, 145, 132, 178, 156, 195, 182],
  conversionFunnel: { visits: 54320, signups: 2180, trials: 890, paid: 182 },
  topPages: [
    { page: '/dashboard', views: 12450, bounce: '32%' },
    { page: '/pricing', views: 8920, bounce: '45%' },
    { page: '/features', views: 6780, bounce: '38%' },
    { page: '/docs', views: 4560, bounce: '22%' },
    { page: '/blog', views: 3210, bounce: '55%' },
  ]
};

const contentItems = [
  { id: 1, title: 'Getting Started Guide', status: 'published', author: 'Eddie Editor', views: 4521, lastEdited: '2024-01-15' },
  { id: 2, title: 'API Documentation v2', status: 'draft', author: 'Eddie Editor', views: 0, lastEdited: '2024-01-14' },
  { id: 3, title: 'Pricing Page Copy', status: 'published', author: 'Alice Admin', views: 8920, lastEdited: '2024-01-13' },
  { id: 4, title: 'Feature Announcement', status: 'review', author: 'Eddie Editor', views: 0, lastEdited: '2024-01-12' },
];

const systemSettings = {
  maintenanceMode: false,
  emailNotifications: true,
  twoFactorRequired: false,
  sessionTimeout: 480,
  maxLoginAttempts: 5,
  apiRateLimit: 1000,
  version: '2.4.1',
  environment: 'production'
};

/**
 * GET /api/dashboard/overview
 * ALL authenticated roles - basic metrics
 */
router.get('/overview', authenticate, (req, res) => {
  const metrics = generateMetrics();

  // Viewer gets limited metrics
  if (req.user.role === 'viewer') {
    return res.json({
      role: req.user.role,
      metrics: {
        totalUsers: metrics.totalUsers,
        activeProjects: metrics.activeProjects,
        pageViews: metrics.pageViews,
        newSignups: metrics.newSignups
      },
      recentActivity: recentActivity.slice(0, 3),
      accessLevel: 'limited'
    });
  }

  // Editor & Admin get full metrics
  res.json({
    role: req.user.role,
    metrics,
    recentActivity,
    accessLevel: 'full'
  });
});

/**
 * GET /api/dashboard/analytics
 * EDITOR + ADMIN only
 */
router.get('/analytics', authenticate, requirePermission('view_analytics'), (req, res) => {
  res.json({
    role: req.user.role,
    analytics: analyticsData,
    generatedAt: new Date().toISOString()
  });
});

/**
 * GET /api/dashboard/content
 * EDITOR + ADMIN only
 */
router.get('/content', authenticate, requirePermission('edit_content'), (req, res) => {
  res.json({
    role: req.user.role,
    content: contentItems,
    total: contentItems.length,
    canDelete: req.user.role === 'admin'
  });
});

/**
 * POST /api/dashboard/content
 * EDITOR + ADMIN only - Create content
 */
router.post('/content', authenticate, requirePermission('edit_content'), (req, res) => {
  const { title, status = 'draft' } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'Title is required.' });
  }

  const newItem = {
    id: contentItems.length + 1,
    title,
    status,
    author: req.user.name,
    views: 0,
    lastEdited: new Date().toISOString().split('T')[0]
  };
  contentItems.push(newItem);

  res.status(201).json({ message: 'Content created.', content: newItem });
});

/**
 * PATCH /api/dashboard/content/:id
 * EDITOR + ADMIN only - Edit content
 */
router.patch('/content/:id', authenticate, requirePermission('edit_content'), (req, res) => {
  const id = parseInt(req.params.id);
  const { title, status } = req.body;

  const item = contentItems.find(c => c.id === id);
  if (!item) return res.status(404).json({ error: 'Content not found.' });

  if (title) item.title = title;
  if (status) item.status = status;
  item.lastEdited = new Date().toISOString().split('T')[0];

  res.json({ message: 'Content updated.', content: item });
});

/**
 * DELETE /api/dashboard/content/:id
 * ADMIN ONLY - Delete content
 */
router.delete('/content/:id', authenticate, requirePermission('delete_content'), (req, res) => {
  const id = parseInt(req.params.id);
  const index = contentItems.findIndex(c => c.id === id);

  if (index === -1) return res.status(404).json({ error: 'Content not found.' });

  const deleted = contentItems.splice(index, 1)[0];
  res.json({ message: 'Content deleted.', deleted });
});

/**
 * GET /api/dashboard/reports
 * ALL roles - but different data per role
 */
router.get('/reports', authenticate, requirePermission('view_reports'), (req, res) => {
  const baseReport = {
    period: 'January 2024',
    role: req.user.role
  };

  if (req.user.role === 'viewer') {
    return res.json({
      ...baseReport,
      summary: { totalUsers: 1247, activeProjects: 38 },
      note: 'Detailed financial data requires Editor or Admin access.'
    });
  }

  res.json({
    ...baseReport,
    summary: generateMetrics(),
    breakdown: analyticsData.topPages,
    canExport: ['admin', 'editor'].includes(req.user.role)
  });
});

/**
 * GET /api/dashboard/export
 * EDITOR + ADMIN only - Export data
 */
router.get('/export', authenticate, requirePermission('export_data'), (req, res) => {
  res.json({
    message: 'Export initiated.',
    format: 'CSV',
    records: 1247,
    estimatedTime: '30 seconds',
    downloadUrl: '/api/dashboard/export/download',
    requestedBy: req.user.email,
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /api/dashboard/export/download
 * EDITOR + ADMIN only - Download real CSV
 */
router.get('/export/download', authenticate, requirePermission('export_data'), (req, res) => {
  const metrics = generateMetrics();
  
  const headers = ['Metric', 'Value'];
  const rows = [
    ['Total Users', metrics.totalUsers],
    ['Active Projects', metrics.activeProjects],
    ['Revenue', metrics.revenue],
    ['Conversion Rate', metrics.conversion],
    ['Page Views', metrics.pageViews],
    ['New Signups', metrics.newSignups],
    ['Churn Rate', metrics.churnRate],
    ['MRR', metrics.mrr]
  ];
  
  const csvContent = [headers.join(',')]
    .concat(rows.map(row => row.join(',')))
    .join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="dashboard_export.csv"');
  res.status(200).send(csvContent);
});

/**
 * GET /api/dashboard/settings
 * ADMIN ONLY - System settings
 */
router.get('/settings', authenticate, requireRole('admin'), requirePermission('system_settings'), (req, res) => {
  res.json({
    settings: systemSettings
  });
});

/**
 * PATCH /api/dashboard/settings
 * ADMIN ONLY - Update system settings
 */
router.patch('/settings', authenticate, requireRole('admin'), requirePermission('system_settings'), (req, res) => {
  const allowedFields = ['maintenanceMode', 'emailNotifications', 'twoFactorRequired', 'sessionTimeout', 'apiRateLimit'];
  const updates = {};

  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      systemSettings[field] = req.body[field];
      updates[field] = req.body[field];
    }
  });

  res.json({
    message: 'Settings updated.',
    updated: updates,
    settings: systemSettings
  });
});

module.exports = router;
