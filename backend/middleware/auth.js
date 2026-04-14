const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'rbac-dashboard-super-secret-key-2024';
const JWT_EXPIRY = '8h';

/**
 * Middleware: Verify JWT token from Authorization header
 * Attaches decoded user payload to req.user
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('No token provided. Please login.');
    err.status = 401;
    return next(err);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      const error = new Error('Session expired. Please login again.');
      error.status = 401;
      return next(error);
    }
    const error = new Error('Invalid token. Please login.');
    error.status = 401;
    return next(error);
  }
};

/**
 * Middleware factory: Require specific role(s)
 * Usage: requireRole('admin') or requireRole(['admin', 'editor'])
 */
const requireRole = (...roles) => {
  // Flatten in case array is passed
  const allowedRoles = roles.flat();

  return (req, res, next) => {
    if (!req.user) {
      const err = new Error('Authentication required.');
      err.status = 401;
      return next(err);
    }

    if (!allowedRoles.includes(req.user.role)) {
      const err = new Error(
        `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}.`
      );
      err.status = 403;
      err.requiredRole = allowedRoles;
      return next(err);
    }

    next();
  };
};

/**
 * Middleware: Check if user has a specific permission
 * Usage: requirePermission('manage_users')
 */
const requirePermission = (permission) => {
  const { ROLE_PERMISSIONS } = require('../data/users');

  return (req, res, next) => {
    if (!req.user) {
      const err = new Error('Authentication required.');
      err.status = 401;
      return next(err);
    }

    const userPermissions = ROLE_PERMISSIONS[req.user.role] || [];

    if (!userPermissions.includes(permission)) {
      const err = new Error(
        `Access denied. You lack the '${permission}' permission. Your role '${req.user.role}' does not grant this access.`
      );
      err.status = 403;
      err.requiredPermission = permission;
      return next(err);
    }

    next();
  };
};

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      permissions: require('../data/users').getUserPermissions(user.role)
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
};

module.exports = { authenticate, requireRole, requirePermission, generateToken, JWT_SECRET };
