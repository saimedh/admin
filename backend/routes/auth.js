const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();

const { findUserByEmail, createUser, updateUserLastLogin } = require('../data/users');
const { generateToken } = require('../middleware/auth');

/**
 * POST /api/auth/login
 * Authenticate user and return JWT with role embedded
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = findUserByEmail(email);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    // Update last login
    updateUserLastLogin(user.id);

    // Generate JWT with role embedded
    const token = generateToken(user);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        permissions: require('../data/users').getUserPermissions(user.role)
      }
    });

  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/register
 * Register a new user (default role: viewer)
 */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const newUser = createUser(name, email, password, 'viewer');
    const token = generateToken(newUser);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        avatar: newUser.avatar,
        permissions: require('../data/users').getUserPermissions(newUser.role)
      }
    });

  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Get current user info from token
 */
router.get('/me', require('../middleware/auth').authenticate, (req, res) => {
  res.json({
    user: req.user
  });
});

/**
 * POST /api/auth/logout
 * Client-side logout (JWT is stateless, just a response)
 */
router.post('/logout', (req, res) => {
  res.json({ message: 'Logged out successfully. Please clear your token.' });
});

module.exports = router;
