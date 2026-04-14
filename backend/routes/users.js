const express = require('express');
const router = express.Router();

const { getUsers, findUserById, updateUserRole, createUser, getUserPermissions } = require('../data/users');
const { authenticate, requireRole, requirePermission } = require('../middleware/auth');
const { generateToken } = require('../middleware/auth');

/**
 * GET /api/users
 * Admin & Editor can list users; Viewers get 403
 */
router.get('/', authenticate, requireRole('admin', 'editor'), (req, res) => {
  const users = getUsers().map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    avatar: u.avatar,
    createdAt: u.createdAt,
    lastLogin: u.lastLogin
  }));

  res.json({ users, total: users.length });
});

/**
 * GET /api/users/:id
 * Admin can view any user; others can only view themselves
 */
router.get('/:id', authenticate, (req, res, next) => {
  const { id } = req.params;

  // Non-admins can only view their own profile
  if (req.user.role !== 'admin' && req.user.id !== id) {
    const err = new Error('You can only view your own profile.');
    err.status = 403;
    return next(err);
  }

  const user = findUserById(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin,
      permissions: getUserPermissions(user.role)
    }
  });
});

/**
 * PATCH /api/users/:id/role
 * ADMIN ONLY - Update a user's role
 * Role changes take effect on next login (new JWT issued)
 */
router.patch('/:id/role', authenticate, requireRole('admin'), requirePermission('manage_users'), (req, res, next) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!role) {
    return res.status(400).json({ error: 'Role is required.' });
  }

  const allowedRoles = ['admin', 'editor', 'viewer'];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({
      error: `Invalid role. Allowed roles: ${allowedRoles.join(', ')}.`
    });
  }

  // Prevent admin from demoting themselves
  if (id === req.user.id) {
    return res.status(400).json({ error: 'You cannot change your own role.' });
  }

  const updatedUser = updateUserRole(id, role);
  if (!updatedUser) {
    return res.status(404).json({ error: 'User not found.' });
  }

  res.json({
    message: `Role updated to '${role}'. Changes take effect on the user's next login.`,
    user: {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      permissions: getUserPermissions(updatedUser.role)
    },
    notice: 'The user must log out and log back in for role changes to take effect in their JWT token.'
  });
});

/**
 * POST /api/users
 * ADMIN ONLY - Create a new user with a specific role
 */
router.post('/', authenticate, requireRole('admin'), requirePermission('manage_users'), (req, res, next) => {
  try {
    const { name, email, password, role = 'viewer' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const allowedRoles = ['admin', 'editor', 'viewer'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ error: `Invalid role. Allowed: ${allowedRoles.join(', ')}.` });
    }

    const { findUserByEmail } = require('../data/users');
    if (findUserByEmail(email)) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const newUser = createUser(name, email, password, role);

    res.status(201).json({
      message: 'User created successfully.',
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        avatar: newUser.avatar,
        permissions: getUserPermissions(newUser.role)
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/users/:id
 * ADMIN ONLY - Delete a user
 */
router.delete('/:id', authenticate, requireRole('admin'), requirePermission('manage_users'), (req, res) => {
  const { id } = req.params;

  if (id === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }

  const { getUsers } = require('../data/users');
  const users = getUsers();
  const index = users.findIndex(u => u.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const deleted = users.splice(index, 1)[0];

  res.json({
    message: 'User deleted successfully.',
    deletedUser: { id: deleted.id, name: deleted.name, email: deleted.email }
  });
});

module.exports = router;
