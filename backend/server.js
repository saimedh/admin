const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 403 handler
app.use((err, req, res, next) => {
  if (err.status === 403) {
    return res.status(403).json({
      error: 'Forbidden',
      message: err.message || 'You do not have permission to perform this action.',
      requiredRole: err.requiredRole || null
    });
  }
  if (err.status === 401) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: err.message || 'Authentication required.'
    });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// Catch-all: serve frontend for any non-API route
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 RBAC Dashboard Server running on http://localhost:${PORT}`);
  console.log(`📋 API endpoints available at http://localhost:${PORT}/api`);
  console.log('\n🔑 Demo Accounts:');
  console.log('   admin@demo.com   / admin123   → Admin');
  console.log('   editor@demo.com  / editor123  → Editor');
  console.log('   viewer@demo.com  / viewer123  → Viewer\n');
});
